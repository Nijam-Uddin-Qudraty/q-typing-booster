# Contributing

Thank you for helping! Please read `CLAUDE.md` first: it lists the rules that are easy to break.

## Before you open a pull request

```
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

All four must pass.

## Rules in short

- Every text the user sees goes through `t('key')` and must exist in **both** `src/i18n/en.json` and `src/i18n/bn.json`.
- Every image, sound, music track or font must be self-made, CC0, CC-BY or OFL, and listed in `CREDITS.md` before you use it.
- Use `KeyboardEvent.code` for physical keys. Ignore `event.repeat` and IME composition.
- Never use colour alone to show right or wrong. Add a shape, underline or icon.
- No analytics, no ads, no remote logging.

## Adding a translation

1. Copy `src/i18n/en.json` to `src/i18n/<code>.json` (for example `hi.json`).
2. Translate the values. Keep the keys and the `{{placeholders}}` exactly as they are.
3. Register the language in `src/i18n/index.ts` and add it to the `Language` type in `src/db/db.ts`.
4. Add the language button to the profile picker and the Settings screen.
5. If the script needs a font, add an OFL font with `@fontsource` and list it in `CREDITS.md`.

## Adding words or typing texts

Write them yourself. Don't copy quotes, song lyrics or texts from books or websites.
New words must not be in `src/content/blocklist.json`.
