# Q Typing Booster

A free, open-source typing tutor for complete beginners, in **English and বাংলা**.
Learn to touch-type step by step, then race your friends in a car-racing typing game on your local network.

- Lessons with an animated keyboard and hands that show which finger to use
- Stop-on-error typing, stars, XP, streaks and rewards
- Several people can share one device, each with their own profile
- No ads, no accounts, no tracking. Your data stays on your device.

> **Status:** early development. Chapters 0–4 of the course work in the browser.
> Races, the garage, stats and the Windows/Android apps come in later phases (see `docs/PHASES.md`).

## Try it (for developers)

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173 in your browser.

## Checks

```
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

`test:e2e` uses Microsoft Edge on Windows. On other systems run `npx playwright install chromium` first and set `PW_CHANNEL=chromium`.

## Documents

- `docs/SPEC.md`: what the app does
- `docs/ARCHITECTURE.md`: how it is built
- `docs/CURRICULUM.md`: the typing course
- `docs/PHASES.md`: build order
- `docs/PROGRESS.md`: what is done and what is next

## Licence

MIT, see `LICENSE`. Fonts, sounds and images are listed in `CREDITS.md`.
