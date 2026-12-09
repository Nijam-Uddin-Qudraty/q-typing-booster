# Q Typing Booster: Build Phases

Build **one phase at a time**. A phase is done only when:
1. every **Check** below passes,
2. `npm run lint && npm run typecheck && npm test` pass (and `cargo clippy && cargo test` when Rust changed),
3. the owner has tried it and said OK,
4. `docs/PROGRESS.md` is updated.

**Prompt for the owner to start a phase in Fable 5:**

> Read CLAUDE.md and everything in docs/. Build Phase N from docs/PHASES.md. Work in small steps, run the checks, keep docs/PROGRESS.md updated, and ask me before changing any decision.

---

## Phase 0: Project setup

- Vite + React + TypeScript (strict) + Tailwind 4 + React Router + Zustand + i18next (en, bn) + Dexie.
- Tauri 2 added (`src-tauri`), with identifier `com.qudraty.typingbooster` and window title "Q Typing Booster".
- Theme tokens (SPEC §13): dark, light and system. Fonts bundled: Inter, Hind Siliguri, JetBrains Mono, Atkinson Hyperlegible.
- `src/engine/platform`: `isTauri()` and `isWeb()`, plus empty stubs for keyboard status and host.
- ESLint, Prettier, Vitest and Playwright set up, with one sample test each.
- GitHub Actions: lint, typecheck and tests on every push.
- Repository files: `README.md` (what it is, screenshots later), `LICENSE` (DECISIONS Q1), `CREDITS.md`, `CONTRIBUTING.md` (including how to add a translation), and `docs/PROGRESS.md`.

**Checks**
- [ ] `npm run dev` shows a placeholder Home in the browser. An EN ⇄ বাংলা switch changes all its text, and the Dark/Light switch works.
- [ ] `npm run tauri dev` opens the same screen as a Windows app.
- [ ] CI is green.

---

## Phase 1: Typing engine, profiles and first lessons (web + Windows)

- Profiles (SPEC §4): picker, create/edit, avatars, optional PIN, Guest, delete, Recently deleted.
- Typing engine (ARCHITECTURE §7): key capture, pressed‑keys Set, Shift side tracking, repeat/IME ignore, metrics exactly as SPEC §7, per‑key stats saved.
- On‑screen keyboard and hands (SPEC §5.4) with the live key mirror and finger colours.
- Lesson player (SPEC §5.1–5.3, 5.6): all steps, stop on error, pause, Caps Lock banner, scoring, stars, 3‑fails flow, result screen.
- Chapters 0–2 content and generators (CURRICULUM §2–3).
- Chapter map screen (road style, with stars and locks).
- AudioEngine with the *Normal* and *Silent* packs. Placeholder sounds are fine (listed in CREDITS.md).
- Home screen (SPEC §3) and Settings: language, theme, volume, text size, reduce motion.

**Checks**
- [ ] A new profile can finish lessons 0.1–2.3 with the keyboard only. Stars and progress survive a restart.
- [ ] Typing a wrong key never types anything, and the accuracy maths matches SPEC §7 (unit tests).
- [ ] Holding a key down (auto‑repeat) never counts.
- [ ] WPM and accuracy are always visible during lessons.
- [ ] The 3‑fails flow offers *Continue anyway* and marks the lesson 🔁.
- [ ] A Playwright test types lesson 1.1 to the end.
- [ ] Every screen works in Bangla, and nothing is cut off at 200% text size.

---

## Phase 2: Full curriculum, Shift, repetition, rewards and stats

- Chapters 3–11 content (CURRICULUM): words, sentences and tips written for this project.
- **Shift hold animation and opposite‑Shift checking** (SPEC §5.5), with the "wrong Shift" messages.
- Warm‑ups, key mastery, Leitner review, Daily review, Weak keys practice (SPEC §5.7).
- Placement test (SPEC §5.10). Practice modes (SPEC §6).
- Voice: clip player with text‑to‑speech fallback (SPEC §5.9). A few sample clips are fine.
- XP, levels, badges, keyboard skins + sound packs per chapter, and the gift‑box unlock moment (SPEC §10).
- Stats page (SPEC §14): charts, heatmap, problem keys, confusion pairs, fingers, bests and history.
- Export/import `.qtb` (ARCHITECTURE §4).

**Checks**
- [ ] In lesson 5.1, using Left Shift for "F" shows the RIGHT‑Shift message and counts an error. The hold animation shows Shift staying down until it is released.
- [ ] Keys missed often show up more in warm‑ups (unit test on generator weights).
- [ ] Finishing Chapter 1 unlocks the *Midnight* skin and *Linear* sound pack. They can be chosen separately in Settings.
- [ ] The stats heatmap and problem keys match the saved numbers.
- [ ] Exporting, deleting and importing a profile gives the same stats back.

---

## Phase 3: Racing, Solo (bots and ghost)

- Garage (SPEC §9): 18 layered SVG cars, Mk I–III, paints, finishes, decals, underglow, and unlocks by level.
- PixiJS race scene (ARCHITECTURE §7): 3 tracks with 8 lanes, smooth car motion, tyre marks, nitro flames, low‑end mode.
- Race UI (SPEC §8.3): speedometer, 3‑line text box with the fix‑before‑moving rule, live positions, toggles.
- `RoomHost` and `RaceClient` with **local transports** (ARCHITECTURE §5.1). Bots and ghost (SPEC §8.7).
- Countdown, finish, DNF, 60 s timeout, results, podium, Hall of Fame, championship (SPEC §8.4–8.6).
- Race sounds and music (SPEC §12).

**Checks**
- [ ] A Quick race against 3 bots works in the browser and the Windows app at 60 fps on a normal laptop.
- [ ] A wrong letter stops the car until it is fixed with Backspace.
- [ ] A ghost replays a previous best run exactly.
- [ ] Unit tests cover RoomHost: finish order, DNF ranking, timeout, championship points and ties.
- [ ] Race is locked until Chapter 4 is finished.

---

## Phase 4: Local network multiplayer (desktop first)

- Rust axum server: static web app, `/api/info`, `/ws`, port fallback, limits (ARCHITECTURE §5.1).
- `TauriHostTransport` and `WebSocketClientTransport`, the protocol with zod schemas, clock sync, reconnect, validation (ARCHITECTURE §5.4).
- Discovery: mDNS + UDP beacon + QR + manual address (ARCHITECTURE §5.3). Address choice (§5.2).
- Lobby, host/join flows, first‑time guide, connection help (SPEC §11).
- Browsers join through the host's page. Website Join explains this (ARCHITECTURE §5.6).
- Teacher mode with dashboard, test mode, lock room, kick and CSV export (SPEC §8.8).
- A Windows installer firewall rule (ARCHITECTURE §5.7).

**Checks**
- [ ] Two Windows PCs on the same router, one on a cable and one on Wi‑Fi, find each other automatically and race.
- [ ] A phone browser with a Bluetooth keyboard joins by scanning the QR code and races.
- [ ] Pulling a player's network for 10 s and reconnecting continues the race.
- [ ] Teacher mode with 10+ browser tabs works, and the CSV opens in Excel.
- [ ] A protocol mismatch shows the "update your app" message.

---

## Phase 5: Android

- `npm run tauri android` builds a signed APK (keystore created and backed up; see ARCHITECTURE §8.2).
- `keyboard-detect` plugin (Kotlin) and all keyboard messages (SPEC §2.1). Lessons and races pause when the keyboard disconnects.
- `hotspot` plugin (Kotlin): LocalOnlyHotspot, Wi‑Fi QR, multicast lock, foreground service, permission explanations (ARCHITECTURE §5.5).
- Hosting on Android, and in‑app QR scanning to join.
- A phone layout for every screen (portrait and landscape).

**Checks**
- [ ] An Android phone with an **OTG keyboard** shows "connected (USB)". Unplugging pauses the lesson.
- [ ] An Android phone with a **Bluetooth keyboard** shows "connected (Bluetooth)". With Bluetooth off and no keyboard, the right message appears.
- [ ] An Android host with no Wi‑Fi creates a hotspot. Another phone joins by scanning the Wi‑Fi QR and then the game QR, and they race.
- [ ] An Android host with a Windows player, and the reverse, work on a home router.

---

## Phase 6: macOS, Linux, iOS and the public website

- macOS `.dmg` and Linux `.AppImage`/`.deb` built in CI and tested if hardware is available.
- iOS: `keyboard-detect` (Swift, GameController) and Bonjour discovery (ARCHITECTURE §5.3). CI builds an unsigned `.ipa`.
- Website on GitHub Pages: install prompt (PWA), offline lessons, persistent storage.
- The full CI release pipeline on a `v*` tag creates a draft GitHub Release (ARCHITECTURE §8.1).

**Checks**
- [ ] The website works offline after the first visit and keeps progress after the browser restarts.
- [ ] An iPhone in Safari with a Bluetooth keyboard completes a lesson and joins a race hosted on a PC.
- [ ] A draft release contains every file in the ARCHITECTURE §8.1 table.

---

## Phase 7: Polish and v1.0 release

- Final art for cars, tracks and keyboards. Final CC0/CC‑BY sounds and music. Owner‑recorded voice clips in EN and BN (DECISIONS Q5).
- The owner reviews every Bangla string.
- Accessibility pass (SPEC §16) and a low‑end phone performance pass.
- README with screenshots, download buttons and install help for each platform (including the SmartScreen, Gatekeeper and "unknown apps" warnings).
- Android developer verification done (ARCHITECTURE §8.3). Submissions to IzzyOnDroid, APKPure and Uptodown.
- Tag `v1.0.0`.

**Checks**
- [ ] Every asset is listed in CREDITS.md with its license.
- [ ] A fresh user who doesn't speak English well (a Bangla speaker) can finish Chapter 1 without help.
- [ ] All earlier phase checks still pass.
