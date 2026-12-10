# Progress

The AI builder updates this file at the end of every session.

## Current phase
**Phase 4 code done, version 0.4.0.** The Rust part is checked in the cloud only (no Rust on this PC). The Phase 4 checks with real devices are still to do. Phase 5 (Android) is next.
On 2026-12-10 the owner said: "do it faster and then finish the whole software". So Claude builds every remaining phase (2–7) without stopping for an owner try‑out after each one. This replaces the per‑phase gate in CLAUDE.md for now.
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

- 2026-12-10: Windows app v0.1.1 built in the cloud (fits 768px screens, opens maximized). It was tested on this PC: typing, ✕ on wrong keys and accuracy all work.
- 2026-12-10: Phase 2 (web), version 0.2.0:
  - **Chapters 5–11 are playable:**
    - 5: capitals by hand, with the opposite‑hand Shift enforced and a "① Hold Shift → ② Tap → ③ Let go" animation (also shown when Shift is forgotten)
    - 6: punctuation
    - 7: numbers
    - 8: symbols
    - 9: top 100/300/1000 words and letter groups
    - 10: sentences
    - 11: rhythm, accuracy, sprints, endurance and the final test
  - Sentences are written by us: `src/content/sentences/en-easy|medium|hard.json`.
  - The on‑screen keyboard shows the needed Shift as held (dashed ring + HOLD label).
  - Leitner review (boxes 1–5 at 1/3/7/14/30 days). Passed keys go to box 1; "Continue anyway" makes them due now. Keys that are due show up more in warm‑ups. Home shows "N keys to review today".
  - **Practice screen** (`/practice`): daily review (+15 XP), weak keys, words (top 100/300/1000), sentences (easy/medium/hard), timed test (1/2/5 min, bests saved), own text (cleaned to typeable characters), placement test (skips chapters 0–4 or 0–8). Practice XP is 5 per minute, max 30 a day.
  - **Stats screen** (`/stats`): overview, speed and accuracy charts, error heatmap, problem keys, mix‑ups, accuracy by finger, wrong‑Shift %, badges, history.
  - **Rewards:** 12 keyboard skins and 13 synthesised key‑sound packs (one of each per chapter), 17 badges, and a gift‑box unlock moment with "Use it now". Settings lets you pick unlocked skins and sounds.
  - Settings also has: voice (device text‑to‑speech, with a fallback note), export/import `.qtb` (zod‑validated; a name clash makes "Name (2)"), and Reset progress (type the name to confirm).
  - Checks: lint, typecheck, 86 unit tests, and 5 e2e tests in Edge all pass.

- 2026-12-10: Phase 3 (web), version 0.3.0:
  - Race engine in `src/engine/race`:
    - `protocol.ts`: zod schemas for protocol 1. ARCHITECTURE's `progress.t` / `finish.t` clashed with the message type field `t`, so they are called `ms`.
    - `RoomHost.ts`: game rules — ready/start, countdown with `goAt`, host checks (never backwards, ≤ text length, ≤ 250 WPM over 3 s), finish order, 60 s after the first finisher, DNF ranked by progress then accuracy, 30 s reconnect, late joiners watch, kick, championship points and ties.
    - `RaceClient.ts`: clock offset from the median of 3 pings, progress at most 20/s. `LocalNetwork` gives the in-memory transports.
    - `bots.ts`: 5 bot levels with ±20% per word and 3–6% mistakes; the ghost replays saved keystroke times.
  - Race typing (`RaceTyping.ts`): wrong letters must be removed with Backspace before the car moves; correct text is locked; 8 wrong letters max; nitro after 10 clean words (looks only).
  - Race screen: 3 tracks (Neon City, Desert Canyon, Snow Peak) with 8 lanes, smooth cars, tyre marks, nitro flames, low-end mode. Also a speedometer with colour zones and labels, a 3-line text box, live positions, start lights, "race ends in", podium, results with race badges, and a championship table.
  - **The track is drawn with a 2D canvas, not PixiJS.** It needs no extra library and runs well with 8 cars. We can switch to PixiJS later if needed.
  - Solo: Quick race (3 bots near your speed, kept at 12–110 WPM), choose bots (1–7, 5 levels), or your ghost. Text type, length, track and championship (3/5/7) can be chosen. Hall of Fame. Races stay locked until Chapter 4 is done.
  - Garage: 18 invented cars drawn in code, Mk I–III, 12 paints, finishes by level, decals from badges, and underglow at level 12.
  - Race saving: XP, personal best, ghost, Hall of Fame, and the badges First win, 10 podiums and Champion.
  - Race sounds are made in code: countdown beeps, an engine hum that follows your speed, nitro whoosh, finish horn and fanfare. **Background music is not done yet**: no CC0 tracks have been chosen.
  - The app version now comes only from `package.json`, through `__APP_VERSION__` in `vite.config.ts`.
  - Checks: lint, typecheck, 101 unit tests and 7 e2e tests pass.

- 2026-12-10: Phase 4 (local network play), version 0.4.0:
  - Rust (`src-tauri/src/net/`):
    - axum server on port 7420 (or 7421–7430). It serves the bundled web app to browsers, plus `/api/info` (with CORS) and `/ws`.
    - Limits: 64 KB per message, 50 messages/s per connection, 41 connections.
    - Commands: `net_start/stop/send/broadcast/close/update_info/addresses`, `discovery_list/stop`, `save_text_file` (.csv/.qtb only) and `open_system_settings` (Windows hotspot/network pages).
    - Events: `net://open`, `net://msg` and `net://close`.
    - Address choice (§5.2) and discovery (§5.3): mDNS `_qtb._tcp.local.` plus a UDP beacon on 7421.
    - Rust unit tests: address choice, rate limit, beacon parsing, file types.
  - TypeScript (`src/engine/net/`):
    - `LanHost`: RoomHost plus the host's own player in memory, with other players reached through Rust.
    - `WebSocketClientTransport`: when the network drops, it reconnects for 30 s and sends `hello` again with the same clientId. While offline it queues messages, keeping only the newest progress message.
    - `discovery.ts`: address parsing, `/api/info` check, device clientId.
    - A reconnect during a race keeps your typing: RaceClient ignores the repeated countdown.
  - Screens:
    - Host: first-time 3-card guide → room name + Normal/Teacher (+ "Race too") → lobby. The lobby has a QR code, the address, other addresses, players (ready ✓ / ⏳ / ⚠ disconnected, kick), settings, lock room and Start. The screen stays awake.
    - No network: Windows gets an "Open hotspot settings" button; other platforms get a short guide.
    - Join: in the app, rooms found every 2 s, "Enter address" with "Test connection", and "Not seeing the room?" after 5 s. In a browser on the host's page (`?join=1`): name, car and colour, then the lobby. On the website: type the address, which opens the host's page.
    - Player lobby with Ready. Late joiners watch the race. The results screen has "Ready for next".
    - Connection help checklist (SPEC §11.3).
    - Teacher dashboard: track, a live table (progress, WPM, accuracy, status), Start/End, lock, test mode, kick, and "Save results (CSV)". The CSV is UTF‑8 with BOM so Excel shows Bangla, and it guards against formulas.
  - Windows installer hook (`src-tauri/windows/hooks.nsh`) adds or removes a firewall rule for Private networks. The app installs per user, so this only works when the installer runs as admin. Otherwise Windows shows its own "Allow access?" prompt the first time a room opens.
  - CSP now allows `ws:` and `http:` connections, so the app can reach hosts on the LAN.
  - Checks:
    - Locally: lint, typecheck, 108 unit tests and 9 e2e tests. The e2e tests include a browser joining a stand-in host on port 7420, and a teacher room with a stand-in Tauri IPC.
    - In the cloud: CI has a new `rust` job (clippy + cargo test).

## In progress
- Phase 4 checks that need real devices (PHASES.md): two PCs, a phone browser, pulling the network, 10+ tabs in teacher mode, and a version mismatch.
- Open question for the owner: races unlock after Chapter 4 (SPEC §8.1). That also hides Host for a teacher who never did the lessons. For now a teacher can pass the placement test (15 WPM skips chapters 0–4). Should teacher rooms always be open?

## Next steps
1. **Owner:** try it. Run `npm run dev`, open http://localhost:5173, make a profile and do lessons 0.1 to 2.3.
2. **Owner:** install the Windows app from the latest "Build apps" run's Artifacts and check that it opens. Because the app is unsigned, SmartScreen shows a warning: click More info → Run anyway.
3. **Owner:** try a LAN race. Install 0.4.0 on two PCs on the same Wi‑Fi. On one: Race → Host → Open the room. On the other: Race → Join, or open the address in a browser.
4. Phases 5–7: Android/macOS/Linux/iOS builds, website as a PWA, v1.0.

## Known issues
- Keys pressed in the first moment after opening a lesson are ignored while the profile loads (about 50 ms). Real people won't notice. Tests wait for the screen first.
- A route change briefly shows an empty frame while the profile loads from IndexedDB.
- The JS bundle is ~690 kB (225 kB gzipped). It's fine for an offline app; we can split it later.
- `npm install` warns that eslint 9 is deprecated, and esbuild's install script was skipped by npm's script policy. Neither stops anything from working.

## Dependencies added beyond ARCHITECTURE.md
- `fake-indexeddb` (dev only, for future DB tests)
- `@tauri-apps/cli` (dev only; Tauri 2 is named in ARCHITECTURE.md). Rust crate: `tauri` 2.13 only. The generated log plugin was removed (no logging).
- `@fontsource/*` packages for the four fonts named in SPEC §13
- `zod` (named in ARCHITECTURE.md), used for `.qtb` import now and for network messages later.
- npm is used instead of pnpm, because pnpm was not installed. The docs are updated.
- Phase 4 libraries, all named in ARCHITECTURE.md:
  - JS: `@tauri-apps/api`, `@tauri-apps/plugin-dialog`, `qrcode` (+ `@types/qrcode`)
  - Rust: `axum` (ws), `tokio`, `mdns-sd`, `if-addrs`, `serde`, `serde_json`, `tauri-plugin-dialog`
  - The fs plugin is not used: Rust writes the chosen file itself (`save_text_file`).
- The race track uses a 2D canvas instead of PixiJS (see Phase 3).
