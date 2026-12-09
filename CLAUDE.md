# Q Typing Booster: instructions for the AI builder

Read this first in every session.

## What this is

**Q Typing Booster** is a free, open‑source typing tutor for complete beginners. It has an English + Bangla interface and a **local‑network car‑racing typing game**. Windows, macOS, Linux, Android, iOS and the web all run from **one codebase**.

The owner (Qudraty) is not a programmer:
- Explain things in simple English.
- Give exact commands, one step at a time.
- Never assume they know a tool.

## Source of truth

| File | Contents |
|---|---|
| `docs/DECISIONS.md` | The owner's decisions and open questions. **Never contradict it.** Ask when something is missing |
| `docs/SPEC.md` | Features, screens, rules and numbers |
| `docs/ARCHITECTURE.md` | Stack, folders, data model, network protocol, native plugins, builds and releases |
| `docs/CURRICULUM.md` | Lesson order, drills, tips and rewards per chapter |
| `docs/PHASES.md` | Build order and the checks for each phase |
| `docs/PROGRESS.md` | **You keep this up to date:** done, in progress, next, known bugs, new dependencies |

If two documents disagree, DECISIONS.md wins. Then ask the owner and fix the other document.

## How to work

1. **Build one phase at a time** (docs/PHASES.md). Don't start the next phase until every check of the current one passes **and the owner has tried it**.
2. Inside a phase, work in small steps. Each step must be runnable before the next one starts.
3. Before saying anything is done, run:
   `npm run lint && npm run typecheck && npm test`
   Also run `cargo clippy && cargo test` when Rust changed. Report real results, including failures.
4. Keep the web build working at all times (`npm run dev`).
5. Update `docs/PROGRESS.md` at the end of every session and before any context reset.
6. Ask the owner before:
   - adding a dependency the docs don't name
   - changing a decision
   - deleting user data or files

## Rules that are easy to break

- **Text:** every user‑visible string goes through i18n (`t('key')`), in both `src/i18n/en.json` and `src/i18n/bn.json`. No hard‑coded UI text. Bangla must use proper Bangla script, not transliteration.
- **Assets:** every image, sound, music track and font must be **self‑made, CC0, CC‑BY or OFL**. Add it to `CREDITS.md` (file, author, source URL, license) **before** using it.
  - No real car brands, logos or recognisable real car designs.
  - No copyrighted quotes or song lyrics in typing texts. Write the texts yourself.
- **Keys:** use `KeyboardEvent.code` for physical keys, so `ShiftLeft` and `ShiftRight` are different. Ignore events where `event.repeat` is true. Never let IME/composition events count as keystrokes.
- **Fair races:** cars never change speed. Race progress = correctly typed characters only. Paste and drop are blocked in typing areas.
- **Website:** the website can't host races. Hide "Host" on the web build.
- **Motion:** respect `prefers-reduced-motion` and the in‑app *Reduce motion* setting.
- **Privacy:** no analytics, no ads, no remote logging. Network traffic is limited to:
  1. the local game connection
  2. the optional update check, which the user can turn off
- **Colour:** never use colour alone to signal right or wrong. Add a shape, underline or icon.
- **Device data:** all data stays on the device (IndexedDB through Dexie). Export/import uses a `.qtb` JSON file.

## Commands (create these in Phase 0)

```
npm install          # once
npm run dev              # website in the browser (http://localhost:5173)
npm run tauri dev        # desktop app (Windows/macOS/Linux)
npm run tauri android dev
npm test             # unit tests (Vitest)
npm run test:e2e         # browser tests (Playwright)
npm run lint && npm run typecheck
```
