# Progress

The AI builder updates this file at the end of every session.

## Current phase
**Phase 0 + Phase 1, web part done.** Waiting for the owner to try it in the browser.
The Windows app is **built in the cloud** (GitHub Actions, `.github/workflows/build-apps.yml`), because the owner's C: drive has only ~14 GB free. Rust and the Visual Studio Build Tools are **not** installed locally.

## Where things live
- Public repository: https://github.com/Nijam-Uddin-Qudraty/q-typing-booster (branch `main`).
- Commits use the GitHub noreply email (repo-local git config) so the owner's real email stays private.
- Every push to `main` runs two jobs:
  - **CI**: lint, typecheck, unit tests, build, e2e in Chromium.
  - **Build apps**: makes the Windows installer (`Q Typing Booster_x.y.z_x64-setup.exe`, NSIS, per-user install) and attaches it to the run as an artifact.
- The `gh` CLI in the owner's own terminal is not signed in. Only Claude's shell is, and it has the `workflow` scope since 2026-12-09.

## Done
- 2026-12-09: Planning docs written (DECISIONS, SPEC, ARCHITECTURE, CURRICULUM, PHASES, CLAUDE.md).
- 2026-12-09: The owner has no Fable subscription, so Claude (Claude Code) builds the app directly.
- 2026-12-09: Phase 0 (web part):
  - Vite 7 + React 19 + TypeScript (strict) + Tailwind 4 + React Router 7 (hash routes) + Zustand + i18next (en, bn) + Dexie.
  - Dark, light and system themes. Bundled fonts: Inter, Hind Siliguri, JetBrains Mono and Atkinson Hyperlegible.
  - `src/engine/platform` (isTauri, isWeb, keyboardStatus and canHost stubs).
  - ESLint, Prettier, Vitest and Playwright (uses Microsoft Edge on Windows).
  - GitHub Actions CI (`.github/workflows/ci.yml`). It first ran on 2026-12-09 and passed.
  - Tauri 2 shell (`src-tauri`, identifier `com.qudraty.typingbooster`, our Q icon). The Windows installer was built in the cloud on 2026-12-09 and passed (run 48366470453). Nobody has installed or opened it yet.
  - README, LICENSE (MIT, Qudraty), CREDITS, CONTRIBUTING.
- 2026-12-09: Phase 1 (web part):
  - Profiles: picker, create/edit, 24 avatars, optional 4‑digit PIN (with a forgot‑PIN flow), Guest, delete with "type the name", and Recently deleted with restore (kept 30 days).
  - Typing engine (`TypingSession`): stop on error, Shift side tracking, repeat/IME ignored, pause/resume, per‑key stats, WPM/accuracy/stars as SPEC §7.
  - Text generators: drill, mix, words, check and warm‑up, with a seeded RNG and a blocklist.
  - On‑screen keyboard (SVG) with finger colours and shapes, a live key mirror, target glow, ✕ on wrong keys, F/J bumps, and animated hands. Hints fade as the learner gets better.
  - Lesson player: new keys pop up from the keyboard, "Press X to start", steps (warm‑up, practice, mix, words, check), WPM and accuracy always shown, pause (Esc or leaving the window), Caps Lock banner, combo toasts, sounds.
  - Result screen: stars, speed, accuracy, time, hardest key, XP, and a chapter tip. After 3 fails, "Continue anyway" marks the lesson 🔁.
  - Guided lessons 0.1–0.3. **Chapters 0–4 are playable** (Phase 1 only asked for 0–2).
  - Chapter map with stars, locks, ✓, 🔁, rewards and tips.
  - Home: level/XP bar, streak, Continue card, tiles (Practice, Garage and Stats say "coming soon"; Race unlocks after Chapter 4).
  - Settings: language, theme, text size (100–200%), readable font, reduce motion, hints, key sound (Normal/Silent), 4 volume sliders, mute, Recently deleted, About.
  - AudioEngine: all sounds are made in code with Web Audio (self‑made, so no licence issues).
- Checks run on 2026-12-09:
  - `npm run lint`, `npm run typecheck` and `npm test` (20 unit tests) pass, and `vite build` works.
  - `npm run test:e2e` passes 3 tests in Edge:
    1. a new profile finishes 0.1–0.3 and 1.1 with the keyboard only
    2. 3 fails → Continue anyway → 🔁
    3. paste types nothing
  - Checked by hand in the browser: Bangla, light theme, and 200% text size (nothing cut off).

## In progress
—

## Next steps
1. **Owner:** try it. Run `npm run dev`, open http://localhost:5173, make a profile and do lessons 0.1 to 2.3.
2. **Owner:** install the Windows app from the latest "Build apps" run's Artifacts and check that it opens. Because the app is unsigned, SmartScreen shows a warning: click More info → Run anyway.
3. Phase 2 (docs/PHASES.md): Shift chapter 5, chapters 6–11, practice modes, rewards and garage skins, stats screen, `.qtb` export/import.

## Known issues
- Keys pressed in the first moment after opening a lesson are ignored while the profile loads (about 50 ms). Real people won't notice. Tests wait for the screen first.
- A route change briefly shows an empty frame while the profile loads from IndexedDB.
- The JS bundle is ~690 kB (225 kB gzipped). It's fine for an offline app; we can split it later.
- `npm install` warns that eslint 9 is deprecated, and esbuild's install script was skipped by npm's script policy. Neither stops anything from working.

## Dependencies added beyond ARCHITECTURE.md
- `fake-indexeddb` (dev only, for future DB tests)
- `@tauri-apps/cli` (dev only; Tauri 2 is named in ARCHITECTURE.md). Rust crate: `tauri` 2.13 only. The generated log plugin was removed (no logging).
- `@fontsource/*` packages for the four fonts named in SPEC §13
- npm is used instead of pnpm, because pnpm was not installed. The docs are updated.
