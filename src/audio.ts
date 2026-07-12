// Procedural fire sounds via the Web Audio API — no audio assets, nothing
// downloaded or stored. Everything is shaped from generated noise.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;

const MASTER_LEVEL = 1.0;

const getCtx = (): AudioContext | null => {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL;
    // Filtered noise bursts carry little energy, so individual sounds are
    // mixed hot; the compressor keeps the sum smooth and clip-free.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.25;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
};

export const setMuted = (m: boolean) => {
  muted = m;
  if (ctx && master) {
    master.gain.setTargetAtTime(m ? 0 : MASTER_LEVEL, ctx.currentTime, 0.03);
  }
};

const getNoise = (c: AudioContext): AudioBuffer => {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
};

/** One shaped noise burst: noise -> filter -> gain envelope -> master. */
const burst = (
  c: AudioContext,
  opts: {
    at: number;
    dur: number;
    type: BiquadFilterType;
    freqFrom: number;
    freqTo?: number;
    q?: number;
    peak: number;
    attack: number;
  }
) => {
  if (!master) return;
  const src = c.createBufferSource();
  src.buffer = getNoise(c);
  src.loop = true;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;

  const filter = c.createBiquadFilter();
  filter.type = opts.type;
  filter.Q.value = opts.q ?? 1;
  filter.frequency.setValueAtTime(opts.freqFrom, opts.at);
  if (opts.freqTo) {
    filter.frequency.exponentialRampToValueAtTime(opts.freqTo, opts.at + opts.dur);
  }

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, opts.at);
  gain.gain.exponentialRampToValueAtTime(opts.peak, opts.at + opts.attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.at + opts.dur);

  src.connect(filter).connect(gain).connect(master);
  src.start(opts.at);
  src.stop(opts.at + opts.dur + 0.05);
};

/** The scratch of a match head, then a soft flare as it catches. */
export const playMatchStrike = () => {
  const c = getCtx();
  if (!c || !master) return;
  const t = c.currentTime;
  // "sshhk" — bright scratch sweeping upward
  burst(c, {
    at: t, dur: 0.22, type: "bandpass",
    freqFrom: 900, freqTo: 4200, q: 1.4,
    peak: 1.6, attack: 0.03,
  });
  // the flame catching — a soft low whoosh swelling in behind it
  burst(c, {
    at: t + 0.12, dur: 0.85, type: "lowpass",
    freqFrom: 450, freqTo: 1900, q: 0.7,
    peak: 0.9, attack: 0.2,
  });
};

/** A single little ember pop — used as audible feedback when unmuting. */
export const playEmberPop = () => {
  const c = getCtx();
  if (!c || !master) return;
  burst(c, {
    at: c.currentTime, dur: 0.09, type: "bandpass",
    freqFrom: 1800, q: 4,
    peak: 1.0, attack: 0.005,
  });
};

export interface CrackleHandle {
  stop: (fadeSeconds?: number) => void;
}

/**
 * A soft fire-crackle loop: a low rumbling noise bed plus little random pops.
 * Call stop() to fade it out; stop is idempotent.
 */
export const startCrackle = (): CrackleHandle => {
  const c = getCtx();
  if (!c || !master) return { stop: () => undefined };

  const t = c.currentTime;
  const bedSrc = c.createBufferSource();
  bedSrc.buffer = getNoise(c);
  bedSrc.loop = true;
  const bedFilter = c.createBiquadFilter();
  bedFilter.type = "lowpass";
  bedFilter.frequency.value = 550;
  const bedGain = c.createGain();
  bedGain.gain.setValueAtTime(0.0001, t);
  bedGain.gain.exponentialRampToValueAtTime(0.28, t + 0.9);
  bedSrc.connect(bedFilter).connect(bedGain).connect(master);
  bedSrc.start(t);

  let alive = true;
  let timer = 0;
  const pop = () => {
    if (!alive || !ctx) return;
    burst(ctx, {
      at: ctx.currentTime,
      dur: 0.04 + Math.random() * 0.09,
      type: "bandpass",
      freqFrom: 900 + Math.random() * 4300,
      q: 4,
      peak: 0.45 + Math.random() * 0.55,
      attack: 0.005,
    });
    timer = window.setTimeout(pop, 30 + Math.random() * 160);
  };
  timer = window.setTimeout(pop, 250);

  return {
    stop: (fadeSeconds = 0.8) => {
      if (!alive) return;
      alive = false;
      window.clearTimeout(timer);
      if (ctx) {
        const now = ctx.currentTime;
        bedGain.gain.cancelScheduledValues(now);
        bedGain.gain.setValueAtTime(Math.max(bedGain.gain.value, 0.0001), now);
        bedGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSeconds);
        bedSrc.stop(now + fadeSeconds + 0.1);
      }
    },
  };
};
