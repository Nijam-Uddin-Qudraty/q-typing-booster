# Q Typing Booster

A free, open-source typing tutor for complete beginners, in **English and বাংলা**.
Learn to touch-type step by step, then race your friends in a car-racing typing game on your local network.

- Lessons with an animated keyboard and hands that show which finger to use
- Stop-on-error typing, stars, XP, streaks and rewards
- Practice, daily review, stats and a garage of cars to unlock
- Solo races against bots, and **local-network races** with friends or a whole class (teacher mode)
- Several people can share one device, each with their own profile
- No ads, no accounts, no tracking. Your data stays on your device.

> **Status:** version 0.4 (before 1.0). Everything works, but it has not been tested on every kind of device yet.

## Download

**Use it in your browser:** https://q-typing-booster.pages.dev (no install needed).

All app files are on the [Releases page](https://github.com/Nijam-Uddin-Qudraty/q-typing-booster/releases/latest).

| Device | File | Notes |
|---|---|---|
| Windows 10/11 | `…_x64-setup.exe` | See "Windows" below |
| macOS (Intel and Apple silicon) | `….dmg` | See "macOS" below |
| Linux | `….AppImage` or `….deb` | See "Linux" below |
| Android 7+ | `…_android.apk` | See "Android" below |
| iPhone / iPad | use the website | The app can't be installed without the App Store |
| Any browser | the website | Lessons and joining races. Hosting a race needs an app |

The apps are free and not signed with paid certificates, so each system shows a warning the first time.

### Windows
1. Open the `.exe`.
2. If you see **"Windows protected your PC"**, click **More info**, then **Run anyway**.
3. The first time you host a race, Windows may ask to allow network access. Choose **Private networks** and click **Allow**.

### macOS
1. Open the `.dmg` and drag the app to **Applications**.
2. The first time, macOS says it is from an **unidentified developer**. Open **System Settings → Privacy & Security**, scroll down, and click **Open Anyway**.

### Linux
- **AppImage:** right-click the file → Properties → allow it to run as a program, then open it. Or run `chmod +x Q*.AppImage` and start it.
- **.deb** (Ubuntu, Debian, Mint): open it with your software installer, or run `sudo apt install ./Q*.deb`.

### Android
1. Download the `.apk` on the phone.
2. Open it. Android asks to allow **"Install unknown apps"** for your browser or file manager. Allow it, go back, and tap **Install**.
3. Connect a keyboard (USB OTG cable or Bluetooth). Typing lessons need a real keyboard.

### iPhone and iPad
Use the website in Safari with a Bluetooth keyboard. Tap the **Share** button, then **Add to Home Screen** to keep it like an app. It works offline after the first visit.

## Racing on a local network

1. One device opens **Race → Host** (Windows, macOS, Linux or Android app).
2. Everyone on the same Wi‑Fi opens **Race → Join**, or scans the QR code with the phone camera and opens the page in a browser.
3. No Wi‑Fi? An Android host can make its own hotspot, and a Windows PC can turn on its Mobile hotspot.

Races use only your local network. Nothing goes to the internet.

## Privacy

- No ads, no analytics, no accounts.
- Your progress is stored only on your device. Settings → Data lets you export and import a backup (`.qtb` file).
- The only internet use is an optional daily check for a new version, which you can turn off in Settings → Updates.

## For developers

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173 in your browser.

The desktop and phone apps are built with Tauri 2 by GitHub Actions (`.github/workflows/build-apps.yml`). Building them locally needs Rust (and the Android SDK or Xcode for phones).

### Checks

```
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

`test:e2e` uses Microsoft Edge on Windows. On other systems run `npx playwright install chromium` first and set `PW_CHANNEL=chromium`.

### Making a release

Push a tag like `v1.0.0`. GitHub Actions builds every app and creates a **draft** release. Check it, then publish it by hand.

The Android app is signed with the owner's release key. It is kept in four GitHub Secrets (Settings → Secrets and variables → Actions): `ANDROID_KEYSTORE_BASE64` (the key file as Base64 text), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Without them the build uses a throwaway test key, and the file name ends in `-TEST`. Keep the key file and its password backed up in two safe places. If the key is lost, phones can't update the app: people have to uninstall it and install it again.

### Website hosting

The website is a plain static site in `dist/`. **GitHub Pages:** the "Build apps" workflow publishes it on a `v*` tag, or when it is run by hand with "website" ticked. **Cloudflare Pages** (free): connect this repository, set the build command to `npm run build` and the output folder to `dist`. `.node-version` picks Node 22, and `public/_headers` sets the caching and security headers. Every push to `main` then updates the site.

### Documents

- `docs/SPEC.md`: what the app does
- `docs/ARCHITECTURE.md`: how it is built
- `docs/CURRICULUM.md`: the typing course
- `docs/PHASES.md`: build order
- `docs/PROGRESS.md`: what is done and what is next
- `docs/TESTING.md`: how to test each version by hand

## Licence

MIT, see `LICENSE`. Fonts, sounds and images are listed in `CREDITS.md`.
