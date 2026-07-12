import React, { useEffect, useRef, useState } from "react";
import { playMatchStrike, playEmberPop, startCrackle, setMuted, CrackleHandle } from "./audio";
import "./App.css";

type Phase = "writing" | "burning" | "gone";

interface Ember {
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; size: number;
}
interface Smoke {
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; size: number;
}
interface AshFlake {
  x: number; y: number; vx: number; vy: number;
  rot: number; vr: number; size: number; sway: number;
}

const BURN_MS = 7000; // how long the flame takes to climb the page — unhurried, like a fireplace
const TAIL_MS = 3200; // extra time for embers/ash to settle afterwards
const EDGE_POINTS = 26; // segments in the jagged burn edge
const PILE_COLS = 72; // resolution of the ash pile heightmap

const smoothstep = (x: number) => x * x * (3 - 2 * x);

const PLACEHOLDER =
  "Write it all down — the anger, the worry, the words you never said.\n\n" +
  "This page is never saved and never sent. It only burns.";

const STRIKE_MS = 360; // match-strike moment before the paper catches

const App: React.FC = () => {
  const [phase, setPhase] = useState<Phase>("writing");
  const [text, setText] = useState("");
  const [striking, setStriking] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const charRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strikeTimer = useRef<number>();

  const burn = () => {
    if (!text.trim() || striking) return;
    playMatchStrike();
    setStriking(true);
    strikeTimer.current = window.setTimeout(() => {
      setStriking(false);
      setPhase("burning");
    }, STRIKE_MS);
  };

  useEffect(() => () => window.clearTimeout(strikeTimer.current), []);

  const toggleSound = () => {
    setSoundOn((on) => {
      setMuted(on);
      if (!on) playEmberPop(); // audible confirmation when turning sound on
      return !on;
    });
  };

  const reset = () => {
    const paper = paperRef.current;
    if (paper) {
      paper.style.clipPath = "";
      paper.style.visibility = "";
      paper.style.opacity = "";
    }
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setText("");
    setPhase("writing");
  };

  useEffect(() => {
    if (phase !== "burning") return;

    const stage = stageRef.current;
    const paper = paperRef.current;
    const canvas = canvasRef.current;
    const charEdge = charRef.current;
    const glowLine = glowRef.current;
    if (!stage || !paper || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const crackle: CrackleHandle = startCrackle();

    const dpr = window.devicePixelRatio || 1;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    canvas.width = sw * dpr;
    canvas.height = sh * dpr;
    ctx.scale(dpr, dpr);

    const srect = stage.getBoundingClientRect();
    const prect = paper.getBoundingClientRect();
    const px = prect.left - srect.left;
    const py = prect.top - srect.top;
    const pw = prect.width;
    const ph = prect.height;

    const jags = Array.from({ length: EDGE_POINTS + 1 }, () => Math.random());
    const embers: Ember[] = [];
    const smokes: Smoke[] = [];
    const flakes: AshFlake[] = [];
    const pile = new Array<number>(PILE_COLS).fill(0);
    const colW = sw / PILE_COLS;
    const baseline = sh - 16;

    let raf = 0;
    let start = 0;
    let last = 0;
    let finished = false;

    const spawn = (frontWorldY: number) => {
      const atFront = () => px + Math.random() * pw;
      const nE = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < nE && embers.length < 400; i++) {
        embers.push({
          x: atFront(), y: frontWorldY + (Math.random() * 8 - 4),
          vx: (Math.random() - 0.5) * 44, vy: -(40 + Math.random() * 95),
          age: 0, life: 0.5 + Math.random() * 0.9, size: 1 + Math.random() * 2.2,
        });
      }
      if (Math.random() < 0.4 && smokes.length < 80) {
        smokes.push({
          x: atFront(), y: frontWorldY - 6,
          vx: (Math.random() - 0.5) * 14, vy: -(30 + Math.random() * 34),
          age: 0, life: 1.1 + Math.random() * 1.0, size: 6 + Math.random() * 8,
        });
      }
      const nA = Math.random() < 0.7 ? 1 : 2;
      for (let i = 0; i < nA && flakes.length < 300; i++) {
        flakes.push({
          x: atFront(), y: frontWorldY + 4,
          vx: (Math.random() - 0.5) * 26, vy: 20 + Math.random() * 45,
          rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 6,
          size: 1.4 + Math.random() * 2.2, sway: Math.random() * Math.PI * 2,
        });
      }
    };

    // The pile only forms under the paper, with a little spill on each side.
    const pileLeft = Math.max(0, px - 18);
    const pileRight = Math.min(sw, px + pw + 18);
    const colStart = Math.floor(pileLeft / colW);
    const colEnd = Math.ceil(pileRight / colW);

    const drawPile = () => {
      const layer = (scale: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(pileLeft, baseline + 2);
        for (let c = colStart; c <= colEnd && c < PILE_COLS; c++) {
          ctx.lineTo(c * colW + colW / 2, baseline - pile[c] * scale);
        }
        ctx.lineTo(pileRight, baseline + 2);
        ctx.closePath();
        ctx.fill();
      };
      layer(1, "#57534d");
      layer(0.65, "#8f897f");
    };

    const frame = (now: number) => {
      if (finished) return;
      if (!start) { start = now; last = now; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now - start;
      const p = Math.min(1, t / BURN_MS);
      const prog = smoothstep(p);
      const frontY = ph * (1 - prog);
      const frontWorldY = py + frontY;

      if (reduced) {
        // Gentle fade instead of fire for users who prefer reduced motion.
        paper.style.opacity = String(1 - prog);
        if (t >= BURN_MS + 500) {
          finished = true;
          crackle.stop(1.2);
          setPhase("gone");
          return;
        }
        raf = requestAnimationFrame(frame);
        return;
      }

      // Carve the paper: everything below the jagged burn front is gone.
      if (prog >= 1) {
        paper.style.visibility = "hidden";
      } else {
        let pts = "0% 0%, 100% 0%";
        for (let i = EDGE_POINTS; i >= 0; i--) {
          const x = (i / EDGE_POINTS) * 100;
          const jitter = (jags[i] - 0.5) * 22 + Math.sin(t / 90 + i * 2.1) * 3;
          const y = ((frontY + jitter) / ph) * 100;
          pts += `, ${x.toFixed(2)}% ${y.toFixed(2)}%`;
        }
        paper.style.clipPath = `polygon(${pts})`;
        if (charEdge) charEdge.style.top = `${frontY - 64}px`;
        if (glowLine) glowLine.style.top = `${frontY - 5}px`;
      }

      if (prog < 1) spawn(frontWorldY);

      ctx.clearRect(0, 0, sw, sh);
      drawPile();

      // Smoke
      for (let i = smokes.length - 1; i >= 0; i--) {
        const s = smokes[i];
        s.age += dt;
        if (s.age >= s.life) { smokes.splice(i, 1); continue; }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const f = s.age / s.life;
        ctx.fillStyle = `rgba(126, 116, 128, ${(0.16 * (1 - f)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size + f * 26, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fire glow hugging the burn front, plus rising embers (additive blend)
      ctx.globalCompositeOperation = "lighter";
      if (prog < 1) {
        for (let k = 0; k < 9; k++) {
          const gx = px + ((k + Math.random() * 0.6) / 9) * pw;
          const r = 16 + Math.random() * 22;
          const g = ctx.createRadialGradient(gx, frontWorldY, 0, gx, frontWorldY, r);
          g.addColorStop(0, "rgba(255, 170, 60, 0.45)");
          g.addColorStop(0.5, "rgba(255, 100, 20, 0.18)");
          g.addColorStop(1, "rgba(255, 80, 0, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(gx, frontWorldY, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.age += dt;
        if (e.age >= e.life) { embers.splice(i, 1); continue; }
        e.x += e.vx * dt + Math.sin((e.age + e.size) * 9) * 12 * dt;
        e.y += e.vy * dt;
        e.vy += 14 * dt; // embers slow as they climb
        const f = e.age / e.life;
        const rC = 255;
        const gC = Math.round(210 - 160 * f);
        const bC = Math.round(110 - 110 * f);
        ctx.fillStyle = `rgba(${rC}, ${gC}, ${Math.max(0, bC)}, ${(1 - f).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * (1 - f * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      // Ash flakes drifting down into the pile
      for (let i = flakes.length - 1; i >= 0; i--) {
        const a = flakes[i];
        a.x += a.vx * dt + Math.sin(now / 300 + a.sway) * 20 * dt;
        a.y += a.vy * dt;
        a.vy = Math.min(a.vy + 30 * dt, 75);
        a.rot += a.vr * dt;
        const col = Math.max(colStart, Math.min(Math.min(colEnd, PILE_COLS - 1), Math.floor(a.x / colW)));
        if (a.y >= baseline - pile[col]) {
          pile[col] = Math.min(26, pile[col] + a.size * 0.55);
          if (col > 0) pile[col - 1] = Math.min(26, pile[col - 1] + a.size * 0.2);
          if (col < PILE_COLS - 1) pile[col + 1] = Math.min(26, pile[col + 1] + a.size * 0.2);
          flakes.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rot);
        ctx.fillStyle = "rgba(150, 144, 136, 0.85)";
        ctx.fillRect(-a.size, -a.size * 0.4, a.size * 2, a.size * 0.8);
        ctx.restore();
      }

      const allSettled = prog >= 1 && embers.length === 0 && smokes.length === 0 && flakes.length === 0;
      if (t >= BURN_MS + TAIL_MS || allSettled) {
        ctx.clearRect(0, 0, sw, sh);
        drawPile();
        finished = true;
        crackle.stop(1.6);
        setPhase("gone");
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      finished = true;
      crackle.stop(0.4);
      cancelAnimationFrame(raf);
    };
  }, [phase]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") burn();
  };

  return (
    <div className="app">
      <button
        className="sound-toggle"
        onClick={toggleSound}
        aria-label={soundOn ? "Mute sound" : "Unmute sound"}
        title={soundOn ? "Mute sound" : "Unmute sound"}
      >
        {soundOn ? "🔊" : "🔇"}
      </button>

      <header className="header">
        <h1>Ember</h1>
        <p>Write down what's weighing on you. Then let it burn.</p>
      </header>

      <div className={`stage ${phase === "burning" ? "burning" : ""}`} ref={stageRef}>
        <div className="paper" ref={paperRef}>
          {phase === "writing" ? (
            <textarea
              autoFocus
              value={text}
              placeholder={PLACEHOLDER}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Your note"
            />
          ) : (
            <div className="paper-text">{text}</div>
          )}
          {phase === "burning" && (
            <>
              <div className="char-edge" ref={charRef} style={{ top: "100%" }} />
              <div className="glow-line" ref={glowRef} style={{ top: "100%" }} />
            </>
          )}
        </div>

        <canvas className="fire-canvas" ref={canvasRef} />

        {phase === "gone" && (
          <div className="after-message">
            <span className="after-wisp" aria-hidden="true">🕊️</span>
            <h2>It's ash now.</h2>
            <p>Whatever that page carried, it isn't yours to hold anymore. Breathe out.</p>
            <button className="btn btn-ghost" onClick={reset}>
              Write another
            </button>
          </div>
        )}
      </div>

      <div className="actions">
        {phase === "writing" && (
          <>
            <button
              className={`btn btn-burn ${striking ? "striking" : ""}`}
              onClick={burn}
              disabled={!text.trim() || striking}
            >
              Burn it away
            </button>
            <p className="hint">Nothing is saved or sent anywhere. Ctrl + Enter also lights the match.</p>
          </>
        )}
        {phase === "burning" && <p className="hint burning-hint">Let it go…</p>}
      </div>
    </div>
  );
};

export default App;
