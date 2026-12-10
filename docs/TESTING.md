# How to test each version (for the owner)

Each time Claude finishes a change, GitHub builds every app automatically.
Test the versions you can. Write down anything wrong (a screenshot helps) and tell Claude.

## 1. Get the files

1. Open https://github.com/Nijam-Uddin-Qudraty/q-typing-booster/actions and sign in.
2. Click **Build apps**, then the newest run with a green ✓.
3. Scroll to **Artifacts** and download the one you need. It is a `.zip`: unzip it first.

| Version | Artifact | Install |
|---|---|---|
| Windows | Q-Typing-Booster-Windows | Double-click the `.exe`. If "Windows protected your PC" appears: **More info → Run anyway** |
| Android | Q-Typing-Booster-Android | Copy the `.apk` to the phone, tap it, allow "unknown apps", **Install** (Play Protect: **More details → Install anyway**) |
| macOS (needs a Mac) | Q-Typing-Booster-macOS | Open the `.dmg`, drag the app to Applications. First time: right-click the app → **Open** → **Open** |
| Linux (needs a Linux PC) | Q-Typing-Booster-Linux | Ubuntu: double-click the `.deb`. Others: right-click the `.AppImage` → Properties → allow running, then double-click |
| iPhone app | Q-Typing-Booster-iOS-unsigned | Needs AltStore or Sideloadly on a PC. Optional: most iPhone users will use the website |
| Website | (no download) | Once the website is switched on: open it in Chrome, Edge or Safari |

## 2. The same 10‑minute check on every version

Tick each one:

- [ ] The app opens. Make a profile with a name and an avatar.
- [ ] Switch the language to বাংলা and back to English. All text changes.
- [ ] **Learn:** finish lesson 0.1 and one normal lesson. Wrong keys show a mark (not only a colour). Stars appear at the end.
- [ ] **Practice:** one short test. The WPM and accuracy numbers look right.
- [ ] **Stats:** the lessons you just did are listed.
- [ ] **Race → Solo:** race the bots to the end. The car moves only when you type correctly.
- [ ] **Garage:** change the car colour.
- [ ] **Settings:** turn on *Reduce motion*, turn the sound off and on, then **Export** your data and **Import** it again.
- [ ] Close the app and open it again. Your profile and progress are still there.

## 3. Extra checks per version

**Android phone**
- [ ] With no keyboard plugged in: open a lesson. The "Connect a keyboard" warning must appear.
- [ ] Plug in a USB keyboard (OTG adapter) or pair a Bluetooth one. "Keyboard connected" appears and the lesson works.
- [ ] Unplug it in the middle of a lesson. The lesson pauses with "Keyboard disconnected".
- [ ] Turn the phone sideways and back. Nothing is cut off.

**Racing on a local network** (two devices on the same Wi‑Fi, e.g. this PC and the phone)
- [ ] On one device: **Race → Host a room**. On the other: **Join** (pick the room, or scan the QR code on the phone).
- [ ] Race to the end on both. Both see the same results.
- [ ] Android host with no Wi‑Fi: **Create hotspot**. The other device scans the Wi‑Fi QR, then joins.

**Windows / macOS / Linux**
- [ ] Left Shift and Right Shift lessons (chapter 4) accept only the correct Shift.
- [ ] Settings → Updates switch is there.

**Website** (when it is switched on)
- [ ] "Host" is hidden; Join and Solo work.
- [ ] Load the page once, turn off the internet, reload. It still opens (works offline).
- [ ] On an iPhone or Android phone browser: the warning asks for a real keyboard.

## 4. Telling Claude

Write: which version (e.g. "Android, Samsung A15"), what you did, what you expected, what happened. Add a screenshot if you can.
