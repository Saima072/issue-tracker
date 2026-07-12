# Ember 🔥

**Write it. Burn it. Let it go.**

Ember is a tiny therapeutic note-burning app. Write down whatever is weighing on
you — the anger, the worry, the words you never said — and press **Burn it away**.
The page catches fire from the bottom, chars its way up with glowing embers and
smoke, and crumbles into a little pile of ash. Then it's gone.

Nothing you write is ever saved, stored, or sent anywhere. The note exists only
until it burns.

## The ritual

| Write it down | Strike the match |
| --- | --- |
| ![Writing a note](docs/writing.png) | ![Match-strike on the button](docs/match-strike.png) |

| Watch it burn | Let it go |
| --- | --- |
| ![The page burning](docs/burning.png) | ![Ash pile and release message](docs/ashes.png) |

## How it works

- The paper is a plain React component; the burn front is animated with a
  jagged `clip-path` polygon plus a charred-gradient band and a glowing edge line.
- Embers, smoke, and falling ash flakes are particles drawn on a `<canvas>`
  overlay. Ash accumulates into a pile using a small heightmap.
- Sound is generated procedurally with the Web Audio API — a match-strike
  scratch when you press the button, then a soft crackle while the page burns.
  No audio files, and a mute toggle in the corner.
- Users with `prefers-reduced-motion` get a gentle fade instead of fire.

## Running locally

```bash
npm install
npm start        # dev server on http://localhost:3000
npm test         # unit tests
npm run build    # production build
```

Built with Create React App + TypeScript. No other runtime dependencies.
