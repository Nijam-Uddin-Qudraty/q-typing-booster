# Decisions

This file records the owner's decisions. The AI builder must never contradict it.
If something is missing or two documents disagree, **stop and ask the owner**.
When a decision changes, update this file first, then the other docs.

Owner: Qudraty · Last updated: 2026-12-09

## Product

| # | Topic | Decision |
|---|---|---|
| 1 | Platforms | **All at once:** Windows, macOS, Linux, Android, iOS and Web, from one codebase |
| 2 | Technology | **TypeScript + React + PixiJS**, packaged with **Tauri 2** (Rust core) for the apps. The same code is the website. See ARCHITECTURE.md |
| 3 | Website | Full lessons **and** joining races in the browser |
| 4 | Data | **Offline**. Everything is saved on the device, with export/import of profiles. No accounts, no cloud |
| 5 | Hosting races | **Any installed app** can host (PC, laptop or phone). The website cannot host |
| 6 | Players per race | **8** in normal rooms (Teacher mode: see open question Q2) |
| 7 | Connection | Wi‑Fi, Ethernet and phone/laptop **hotspot**. **No Bluetooth** connection. The app helps create and join a hotspot (see SPEC §11) |
| 8 | Keyboard | **A physical keyboard is required** for lessons and races. Phones need an OTG or Bluetooth keyboard |
| 9 | Teacher mode | **Yes** |
| 10 | Race look | **Top‑down track** |
| 11 | Car unlocks | **3 free cars**. The rest unlock by XP and level |
| 12 | Car stats | **Looks only**. Cars never change race speed |
| 13 | Race mistakes | **Must be fixed** (Backspace) before moving on |
| 14 | Keyboard layout | **US QWERTY** |
| 15 | Lesson mistakes | **Stop** until the correct key is pressed |
| 16 | Passing a lesson | **Low bar: 80% accuracy, no speed requirement.** After 3 failed tries the learner may continue anyway (see SPEC §5.6) |
| 17 | Interface languages | **English and Bangla (বাংলা)**. The typing content is English |
| 18 | Voice | **Yes.** Instructions are read aloud in English and Bangla |
| 19 | Users | **Everyone** (kids to adults) |
| 20 | Style | **Modern neon / sleek**, with **dark and light** themes |
| 21 | Rewards | Keyboard skins, sound packs, cars and badges. Nothing else |
| 22 | Music | **On by default** (soft). **Copyright‑free only** (CC0 or CC‑BY) |
| 23 | Money | **Free, no ads, no tracking** |
| 24 | Profile PIN | **Optional 4‑digit PIN** |
| 25 | Name | **Q Typing Booster** (package id `com.qudraty.typingbooster`) |

## Distribution

- **Open source.** The code is public on GitHub.
- **No Play Store or App Store for now.** The apps are given out as files:
  - GitHub Releases: the main download page for every platform
  - APK sites such as APKPure, Uptodown and IzzyOnDroid
  - the owner sharing files directly
- **Website:** GitHub Pages (free HTTPS).
- **iPhone/iPad:** can't be installed without the App Store in practice. iPhone users use the website for now (see Q4).

## Later decisions (owner accepted these on 2026-12-09)

| # | Question | Decision |
|---|---|---|
| Q1 | Code license | **MIT** for code, **CC BY 4.0** for self‑made art/sound. The name and logo stay the owner's (forks must rename) |
| Q2 | Teacher mode class size | Normal rooms: 8 cars. **Teacher mode: up to 40 players**, shown as a compact list plus the top 8 cars on the track |
| Q3 | Bangla typing lessons (Avro / Bijoy / Jatiyo layouts) | **Not in v1.** Lessons are data files, so a second course can be added later |
| Q4 | iOS | **Website for iPhone users now.** CI also builds an unsigned `.ipa` for advanced users (AltStore/SideStore). App Store later if wanted ($99/year) |
| Q5 | Who records the voice | **Owner records** the English and Bangla clips. Until then the device's own text‑to‑speech is used where available |
