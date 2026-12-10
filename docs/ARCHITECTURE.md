# Q Typing Booster: Architecture

How the app is built. The product rules are in SPEC.md. When a library version is given, use that major version or newer stable.

---

## 1. Why this stack

| Need | Choice | Why |
|---|---|---|
| One codebase for Windows, macOS, Linux, Android, iOS **and the website** | **TypeScript + React**, packaged by **Tauri 2** | The website is the same build. iPhone users depend on the website (DECISIONS Q4), so the web version must be first‑class |
| Race graphics (top‑down, 60 fps, particles) | **PixiJS 8** | Fast 2D WebGL/WebGPU that also runs well on cheap phones |
| Hosting a race on any installed device | **Rust** inside Tauri (axum + tokio) | Browsers can't open server sockets. Rust runs the same on all 5 app platforms |
| Keyboard detection, hotspot, multicast | Small **Kotlin** (Android) and **Swift** (iOS) Tauri plugins | These are OS features with no web API |
| Offline storage in browser and apps | **Dexie** (IndexedDB) | One storage layer everywhere. Tauri's webviews keep IndexedDB in the app data folder |

**The main design rule: Rust is the pipe, TypeScript is the brain.**
- All game rules (rooms, races, scoring, bots) are written **once in TypeScript**.
- Rust only accepts network connections, serves files and passes messages.

This way Solo races (in the browser) and LAN races use the same code.

---

## 2. Libraries

**Frontend:**
- React 19 + Vite + TypeScript (strict)
- React Router
- Zustand (state)
- Tailwind CSS 4 with CSS‑variable theme tokens (SPEC §13)
- `motion` (Framer Motion) for UI, hand and keyboard animation
- PixiJS 8 for the race
- Recharts for stats charts
- Dexie 4 for storage
- i18next + react‑i18next
- `qrcode` to generate QR codes
- `zod` to validate network messages and imported files

**Rust (`src-tauri`):**
- tauri 2
- axum + tokio + tokio‑tungstenite (via axum ws)
- `tower-http` to serve the bundled web build
- `mdns-sd` (discovery on desktop and Android)
- `if-addrs` (choosing the local IP)
- serde / serde_json

**Official Tauri plugins:**
- `fs` + `dialog` (CSV/.qtb save and open)
- `updater` (desktop updates from GitHub Releases)
- `barcode-scanner` (in‑app QR scan on mobile)
- `os`

**Tooling:**
- npm
- ESLint + Prettier
- Vitest
- Playwright
- `cargo clippy` / `rustfmt`
- GitHub Actions with `tauri-apps/tauri-action`

Don't add other dependencies without asking (CLAUDE.md).

---

## 3. Folder layout

```
/
├─ CLAUDE.md  README.md  LICENSE  CREDITS.md  CONTRIBUTING.md
├─ docs/                    DECISIONS, SPEC, ARCHITECTURE, CURRICULUM, PHASES, PROGRESS
├─ src/                     ← all TypeScript (shared by website and apps)
│  ├─ app/                  routes, layout, providers, error boundary
│  ├─ config/               tunable numbers (pass marks, XP, bot speeds, timings)
│  ├─ features/
│  │  ├─ profiles/          picker, create/edit, PIN, guest
│  │  ├─ home/
│  │  ├─ learn/             chapter map, lesson player, intro animations, results
│  │  ├─ practice/
│  │  ├─ race/              lobby, race screen, pixi scene, speedometer, results
│  │  ├─ teacher/           dashboard, CSV export
│  │  ├─ garage/
│  │  ├─ stats/
│  │  └─ settings/
│  ├─ engine/
│  │  ├─ typing/            input capture, Shift tracking, scoring, WPM, per-key stats
│  │  ├─ curriculum/        text generators, spaced repetition (Leitner), weak keys
│  │  ├─ race/              RoomHost, RaceClient, bots, ghost (pure TS, unit-tested)
│  │  ├─ net/               protocol types + zod schemas, transports
│  │  ├─ audio/             AudioEngine (Web Audio), packs, music, voice
│  │  ├─ progress/          XP, levels, unlocks, badges
│  │  └─ platform/          isTauri/isWeb, keyboard status, hotspot, host bridge
│  ├─ content/              curriculum JSON, word lists, sentences, tips, bot names
│  ├─ db/                   Dexie schema, migrations, export/import
│  ├─ i18n/                 en.json, bn.json
│  └─ ui/                   shared components, theme tokens, icons
├─ public/assets/           cars/ tracks/ keyboards/ sounds/<pack>/ music/ voice/en|bn/ avatars/ fonts/
├─ src-tauri/
│  ├─ src/                  lib.rs, host/ (axum server), discovery/ (mdns + udp), net_bridge.rs
│  ├─ plugins/
│  │  ├─ keyboard-detect/   android (Kotlin), ios (Swift), desktop stub
│  │  └─ hotspot/           android (Kotlin) LocalOnlyHotspot + multicast lock; others: open settings
│  └─ tauri.conf.json       identifier com.qudraty.typingbooster
└─ tests/e2e/               Playwright
```

---

## 4. Data model (Dexie, database `qtb`, versioned migrations)

| Table | Key | Fields |
|---|---|---|
| `profiles` | id (uuid) | name, avatarId, pinHash?, pinSalt?, createdAt, deletedAt?, xp, level, streakDays, lastPracticeDate, settings (JSON: theme, sounds, skin, …), equippedCarId, carPaint |
| `lessonProgress` | [profileId+lessonId] | stars, bestAcc, bestWpm, attempts, failsInRow, status (locked/open/passed/review/skipped), updatedAt |
| `keyStats` | [profileId+char] | attempts, errors, totalReactionMs, confusions ({typedChar: count}), masteryDays (date list), leitnerBox, nextReviewAt |
| `sessions` | id | profileId, mode (lesson/practice/race/test), refId, startedAt, durationMs, wpm, acc, wordAcc, wrongShiftPct, xpGained |
| `races` | id | profileId, roomType (solo/lan/teacher), textType, length, place, players, wpm, acc, timeMs, mistakes, carId, championshipId? |
| `ghosts` | [profileId+textType+length] | text, keystrokeTimes (number[]), wpm |
| `unlocks` | [profileId+itemId] | kind (car/version/paint/decal/skin/sound/badge), unlockedAt, seen |
| `hallOfFame` | id | textType, length, profileId, wpm, acc, date |

- **Export file `.qtb`:** `{ format: "qtb", version: 1, exportedAt, profiles: [ {profile, lessonProgress, keyStats, sessions, races, ghosts, unlocks} ] }`.
  - Validate with zod on import. Never trust it.
- **Storage:** ask for persistent storage (`navigator.storage.persist()`) on the website.

---

## 5. Local network play

### 5.1 Pieces

```
 Host device (installed app)
 ┌──────────────────────────────────────────────────────────────┐
 │ WebView (TypeScript)                Rust core                │
 │  RoomHost (game rules)  ⇄ IPC ⇄  axum server :7420           │
 │  RaceClient (host's own player)    ├─ GET /           web app │
 │                                    ├─ GET /api/info   JSON    │
 │                                    └─ GET /ws         WebSocket│
 │                                   mDNS + UDP beacon           │
 └──────────────────────────────────────────────────────────────┘
        ▲ WebSocket (JSON)                    ▲
  App player (RaceClient)          Browser player (RaceClient, page served by host)
```

- **`RoomHost` (TS):** transport‑agnostic. It has `onConnect(connId)`, `onMessage(connId, msg)`, `onDisconnect(connId)` and sends through a `HostTransport`.
  - `LocalHostTransport`: everything in memory (Solo with bots, and the host's own player).
  - `TauriHostTransport`: Rust relays sockets. Tauri event `net://msg {connId, text}` comes in; `invoke("net_send", {connId, text})` and `invoke("net_broadcast", {text})` go out.
- **`RaceClient` (TS):** used by every player. It has a `LocalClientTransport` or a `WebSocketClientTransport`.
- **Rust server:**
  - Binds `0.0.0.0:7420`. If that is busy it tries 7421–7430.
  - Serves the bundled web build (`dist/`) at `/`, so browsers can join.
  - `/api/info` returns `{app:"qtb", protocol:1, appVersion, roomName, hostName, players, maxPlayers, state}`.
  - `/ws` gives each socket a `connId` and passes text frames through.
  - Limits: 64 KB per message, 50 messages/s per connection (drop extras), 41 connections maximum.

### 5.2 Choosing the address to show

1. List IPv4 addresses that are not loopback.
2. Keep only private ranges: 10/8, 172.16/12, 192.168/16.
3. Skip virtual adapters by name: vEthernet, VirtualBox, VMware, WSL, Docker, Hyper‑V. Also skip 192.168.56.x.
4. Prefer the active hotspot interface, then Ethernet, then Wi‑Fi.
5. If more than one is left, the Join panel shows a small dropdown "Other addresses".

### 5.3 Discovery

The joiner's room list merges all of these, removes duplicates by host IP and port, and drops entries not seen for 5 s.

1. **mDNS:** service `_qtb._tcp.local`, TXT `room`, `host`, `players`, `max`, `proto`.
   - **Android:** a `WifiManager.MulticastLock` must be held while hosting or browsing (hotspot plugin).
   - **iOS:** use native Bonjour (`NWBrowser` / `NWListener`) in the Swift plugin. Raw multicast sockets on iOS need an Apple entitlement. Info.plist needs `NSLocalNetworkUsageDescription` and `NSBonjourServices = [_qtb._tcp]`.
2. **UDP beacon:** every 1 s the host sends `{"app":"qtb","proto":1,"room":…,"port":7420}` to `255.255.255.255:7421` and to each interface's broadcast address. Joiners listen on 7421 (not on iOS).
3. **QR code:** encodes `http://<ip>:<port>/?join=1`.
   - The apps register no custom scheme. When an app scans the QR, it reads the address and joins inside the app.
4. **Manual address:** an `ip` or `ip:port` field, checked with `/api/info`.

### 5.4 Protocol (JSON over WebSocket, `protocol: 1`)

Every message is `{ "t": "<type>", ... }` and is validated with zod on both sides.

**Client → Host**

| t | fields | notes |
|---|---|---|
| `hello` | protocol, appVersion, clientId (uuid saved per device), name, carId, paint, version (mk), device (desktop/phone/web) | must be the first message |
| `ping` | id, clientTime | 3× after `welcome`, then every 5 s |
| `ready` | ready: boolean | |
| `progress` | i (correct chars), typed (keystrokes), errors, t (ms since GO) | send when `i` changes, at most 20/s |
| `finish` | t, typed, errors | host checks `i == text.length` |
| `kbd` | connected: boolean | keyboard status (SPEC §2.1) |
| `leave` | | |

**Host → Client**

| t | fields |
|---|---|
| `welcome` | playerId, hostTime, room (RoomState) |
| `pong` | id, clientTime, hostTime |
| `room` | RoomState: settings, players[{id, name, carId, paint, mk, device, ready, connected, isHost}], state (lobby/countdown/racing/results), championship? |
| `countdown` | goAt (host clock ms), text, trackId, textType, length |
| `tick` | at, players[{id, i, wpm, acc, finished, place, kbd}] (10 Hz while racing) |
| `results` | rows[{id, place, wpm, acc, timeMs, mistakes, dnf}], standings? |
| `kicked` | reason |
| `error` | code (VERSION_MISMATCH / ROOM_FULL / ROOM_LOCKED / BAD_MESSAGE), message |

**Rules:**
- **Clock sync:** offset = hostTime + RTT/2 − clientTime. Take the median of 3 pings. Clients start the race at `goAt` converted to local time.
- **Host checks:**
  - `i` never goes down (correct text is locked, SPEC §8.3)
  - `i ≤ text.length`
  - no more than 250 WPM over any 3 s window
  - invalid progress is ignored and logged locally
- **Reconnect:** the same `clientId` within 30 s takes back the same player slot.
- **Versions:** a different `protocol` → `error VERSION_MISMATCH`. Different appVersion with the same protocol is fine.

### 5.5 Hotspot help (SPEC §11.1)

**Android (Kotlin plugin `hotspot`):**
- `startLocalHotspot()` uses `WifiManager.startLocalOnlyHotspot`. It returns `{ssid, password}`, and the local IP comes from `if-addrs`. The hotspot has no internet, so it uses no mobile data.
- Permissions:
  - Android 13+: `NEARBY_WIFI_DEVICES` (flag `neverForLocation`)
  - Android 8–12: `ACCESS_FINE_LOCATION`, and Location must be on
  - Explain the permission before asking.
- `stopLocalHotspot()` runs when the room closes.
- Wi‑Fi QR text: `WIFI:T:WPA;S:<ssid>;P:<password>;;`. Escape `\ ; , : "` with a backslash.

**Joining a hotspot:**
- The phone camera does it (Android 10+, iOS 11+), so there is no in‑app Wi‑Fi joining in v1.

**Other platforms:**
- **Windows:** open `ms-settings:network-mobilehotspot`.
- **macOS / iOS / Linux:** a picture guide only. Apps can't create hotspots there.

**Keeping the host alive:**
- Keep the screen awake.
- Android: a foreground service with the notification "Hosting a race".

### 5.6 Website limits

- **No hosting:** the GitHub Pages site is HTTPS. Browsers block an HTTPS page from opening `ws://192.168.x.x` (mixed content and local‑network rules).
- **Joining from a browser therefore always goes through the host's own page** at `http://<ip>:7420`.
- That page is plain HTTP. Don't rely on service workers or secure‑context‑only APIs there. Web Audio, IndexedDB and Fullscreen work.
- The website build hides Host and the hotspot features.

### 5.7 Firewalls and permissions

- **Windows:** the NSIS installer adds an inbound rule for the app on the *Private* profile, through an installer hook running `netsh advfirewall firewall add rule … profile=private`. The uninstaller removes it.
- **macOS:** the app asks for incoming connections the first time. Add `NSLocalNetworkUsageDescription`.
- **Android:** `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `CHANGE_WIFI_MULTICAST_STATE`, `FOREGROUND_SERVICE`, plus the hotspot permissions above.

---

## 6. Keyboard detection plugin (`keyboard-detect`)

The TypeScript API, the same on every platform:

```ts
type KeyboardStatus = {
  platform: 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'web';
  physical: 'connected' | 'none' | 'unknown';
  name?: string;
  connection?: 'usb' | 'bluetooth' | 'unknown';
  otgSupported?: boolean;   // Android only
  bluetoothOn?: boolean;    // Android only (undefined if not allowed to check)
};
getKeyboardStatus(): Promise<KeyboardStatus>;
onKeyboardChange(cb: (s: KeyboardStatus) => void): Unsubscribe;
openBluetoothSettings(): Promise<void>;   // Android; iOS opens app settings
```

**Android (Kotlin):**
- **Live changes:** `InputManager.registerInputDeviceListener`.
- **A device counts as a keyboard when:**
  - `!isVirtual`
  - `sources` has `SOURCE_KEYBOARD`
  - `keyboardType == KEYBOARD_TYPE_ALPHABETIC`
  - `isExternal` on API 29+
- **OTG support:** `PackageManager.FEATURE_USB_HOST`.
- **USB or Bluetooth:** USB if the vendor and product id match a device in `UsbManager.deviceList`. Otherwise Bluetooth if Bluetooth is on, else `unknown`.
- **`bluetoothOn`:** `BluetoothAdapter.isEnabled`. If this needs a permission the user refused, leave it undefined.

**iOS (Swift):**
- `GCKeyboard.coalesced` (GameController, iOS 14+).
- Notifications `GCKeyboardDidConnect` / `GCKeyboardDidDisconnect`.
- `connection` is always `unknown`.

**Desktop:** `physical: 'connected'`.

**Web:** `unknown` until the first key press heuristic (SPEC §2.2).

---

## 7. Typing input and audio

### Input

- One global `keydown`/`keyup` listener, active only while the typing area is focused.
- Keep a `Set` of pressed `code`s, which also mirrors the on‑screen keyboard.
- Ignore:
  - `event.repeat`
  - `isComposing`
  - keys pressed with Ctrl, Alt or Meta, except AltGr (not used by US QWERTY)
- Compare `event.key` with the target character. Check which Shift is held with the pressed‑codes Set.
- Use `performance.now()` for all timing. Never use `Date`.
- Block `paste`, `drop` and the context menu in typing areas.

### AudioEngine (Web Audio)

- **One `AudioContext`**, resumed on the first user gesture.
- **Gain nodes:** master → keys / effects / music / voice. The music gain ducks while voice plays.
- **Preloading:** short sounds are decoded at startup or when a pack is chosen. Key clicks are **WAV**, which avoids MP3 start delay. Music and voice are **MP3**.
- **On `keydown`:** play the next variation with a random playbackRate of 0.97–1.03. Limit to 16 voices at once.
- **Music:** streamed `<audio>` elements through `MediaElementSource`, crossfading over 1 s.
- **Text‑to‑speech fallback:** `speechSynthesis` with `lang = en-US / bn-BD`, used only if a matching voice exists.

### Race rendering

- A PixiJS `Application` inside a React component.
- **Each track** is a centre‑line spline plus 8 lane offsets. A car's position = the point on its lane path at `progress × laneLength`, plus the tangent for rotation.
- **Car motion:** cars ease toward the target progress (critically damped spring), so 10 Hz ticks look like 60 fps.
- **Low‑end mode** (automatic when FPS stays under 45 for 3 s): no particles or tyre marks, and 30 fps.

---

## 8. Builds, releases and distribution

### 8.1 Continuous integration (GitHub Actions, free for public repositories)

| Job | Output |
|---|---|
| test | lint, typecheck, Vitest, Playwright (web), cargo test |
| web | `dist/` → GitHub Pages |
| windows | NSIS `.exe` installer (and `.msi`) |
| macos | universal `.dmg` |
| linux | `.AppImage` and `.deb` |
| android | signed universal `.apk` (and per‑ABI `.apk`s) |
| ios | unsigned `.ipa` (DECISIONS Q4) |

Pushing a tag `v*` builds everything and creates a **draft GitHub Release**. The owner publishes it by hand.

### 8.2 Signing and the warnings users will see

| Platform | Without paid signing | Fix (optional) |
|---|---|---|
| Windows | SmartScreen: "Windows protected your PC" → *More info* → *Run anyway* | Apply to **SignPath Foundation**, which gives free code signing to open‑source projects |
| macOS | "Unidentified developer" → System Settings → Privacy & Security → *Open Anyway* | Apple Developer Program ($99/year) + notarization |
| Android | "Install unknown apps" must be allowed for the browser or file manager | Register with Google's **Android developer verification** (see 8.3) |
| iOS | Can't install without AltStore/SideStore (re‑sign every 7 days) | Apple Developer Program → TestFlight / App Store |

- **Android keystore:**
  - Make one keystore once and store it as GitHub Secrets.
  - **Back it up in two safe places.** If it is lost, nobody can ever install an update over the old app.
- **Tauri updater key:** a separate key that signs update files. It is free, and it is also kept in Secrets.

### 8.3 Android sideloading rules (important, changing)

Google now requires Android apps to come from **verified developers**, even outside the Play Store:
- In force in Brazil, Indonesia, Singapore and Thailand since 30 Sept 2026.
- Announced to roll out **globally from January 2027**.
- Unverified apps can still be installed through ADB or a new "advanced" install flow. That flow needs a developer option and a restart, so ordinary users won't manage it.

**Action before the first public Android release:** register the package name `com.qudraty.typingbooster` and the signing key through Google's Android developer verification, and check the current requirements and fees at developer.android.com.

### 8.4 Where to publish

1. **GitHub Releases:** every platform. The README has download buttons.
2. **Website:** Cloudflare Pages at `https://q-typing-booster.pages.dev` (main, redeploys on every push to `main`). GitHub Pages (`https://<user>.github.io/q-typing-booster/`) is the backup.
3. **Android extras:**
   - **IzzyOnDroid** (an F‑Droid‑compatible repo that takes APKs from GitHub Releases)
   - **Obtainium** (users update directly from GitHub)
   - **APKPure** and **Uptodown** (check each site's current developer upload process)
4. **Later, optional:** F‑Droid main repo (builds from source), Microsoft Store, Play Store, App Store.

### 8.5 Update check

- **Desktop:** the Tauri updater reads `latest.json` from GitHub Releases.
- **Android and web:** fetch the GitHub Releases API once a day and show "Version X is available".
- The Settings toggle turns both off (SPEC §15).

---

## 9. Testing

- **Unit tests (Vitest):**
  - scoring and WPM formulas (SPEC §7)
  - Shift side rules
  - text generators (only learned keys appear)
  - Leitner scheduling
  - XP and levels
  - RoomHost race flow, with fake transports and a fake clock (countdown, finish order, DNF, 60 s timeout, reconnect, championship points, validation)
  - protocol zod schemas
  - `.qtb` import/export round trip
- **E2E (Playwright, web):**
  - create a profile → finish lesson 1 by typing → stars saved
  - Solo race against bots → results
  - two browser contexts joining a test host
- **Rust:** server relays messages; `/api/info`; the port fallback.
- **Manual device matrix (each phase in PHASES.md):**
  - Windows PC
  - Android phone with an OTG keyboard
  - Android phone with a Bluetooth keyboard
  - a phone browser joining a PC host
  - a hotspot test
