# Q Typing Booster: Product Spec

Read with DECISIONS.md (decisions), CURRICULUM.md (lesson content) and ARCHITECTURE.md (how it is built).
Numbers in this file are starting values. Keep each one in `src/config/` so it is easy to tune.

---

## 1. Vision

Teach complete beginners, including people whose first language isn't English, to **touch‑type properly**: every finger on the right key, without looking. Then let them **race friends nearby** with what they learned.

- **Understandable:** short sentences, icons, animation and voice, in English and Bangla.
- **Repetition over rushing:** keys come back until they are really learned.
- **Fun:** stars, levels, keyboard skins, sound packs, cars, races and championships.
- **Private and free:** no accounts, ads or tracking. Works fully offline.

---

## 2. Platforms and the keyboard requirement

| Platform | Install | Lessons | Host race | Join race |
|---|---|---|---|---|
| Windows / macOS / Linux app | installer from GitHub | ✅ | ✅ | ✅ |
| Android app | APK | ✅ with keyboard | ✅ | ✅ |
| iOS app | unsigned .ipa (advanced users only) | ✅ with keyboard | ✅ | ✅ |
| Website (GitHub Pages, any browser) | none | ✅ | ❌ | ✅ via the host's address/QR (see §11) |

**A physical keyboard is required** for lessons, practice and races. Without one, a phone can still use Profiles, Stats, Garage and Settings.

### 2.1 Keyboard detection (Android / iOS apps)

Check when the app starts, when it returns to the foreground, and live while it runs.

| Situation | Message (EN; Bangla in bn.json) | Buttons |
|---|---|---|
| Keyboard connected | ✅ "Keyboard connected: {name} ({USB/Bluetooth}). Ready!" (toast, 3 s) | none |
| None, OTG supported (Android) | ⌨️ "Connect a keyboard to start. Plug in a USB keyboard with an OTG adapter, or pair a Bluetooth keyboard." | Bluetooth settings · How to connect |
| None, no OTG (Android) | "Your phone doesn't support USB keyboards. Pair a Bluetooth keyboard instead." | Bluetooth settings · How to connect |
| None, Bluetooth off (Android) | Add this line: "Bluetooth is off. Turn it on to pair a keyboard." | Turn on Bluetooth |
| None (iOS) | "Connect a keyboard to start. Pair a Bluetooth keyboard, or plug in a USB keyboard (older iPhones need Apple's USB camera adapter)." | How to connect |
| Disconnected during a lesson or race | **Pause immediately.** "Keyboard disconnected. Reconnect to continue." In a race, the car stops and others see "⚠ keyboard". | none (resumes by itself) |

"How to connect" opens a short illustrated guide: OTG adapter → plug in, or Bluetooth → pair.

### 2.2 Keyboard detection (website)

Browsers can't detect a keyboard in advance. On touch devices (`pointer: coarse`), check the **first key press**:
- A **physical key** has a real `event.code` (`KeyA`, `Space`, …).
- A **virtual keyboard** sends an empty `code`, `Unidentified`, or keyCode 229.

If it looks virtual, show: "This needs a physical keyboard. Connect a Bluetooth or USB keyboard." On desktop browsers, assume a keyboard is present.

---

## 3. App map

```
Start → Who's learning? (profiles) → Home
Home
 ├─ Learn          → Chapter map → Lesson player → Lesson result → (Chapter tip + reward)
 ├─ Practice       → Words · Sentences · Weak keys · Daily review · Timed test · Custom text
 ├─ Race           → Solo (bots / ghost) · Host · Join · Teacher mode
 ├─ Garage         → Cars · Paint · Versions (Mk) · Decals
 ├─ Stats          → Overview · Keys · Progress · Races · Badges · History
 └─ Settings       → Language · Theme · Sound · Voice · Display · Data · About
```

**Home** shows:
- **Header:** avatar, name, level with XP bar, streak 🔥.
- **"Continue" card:** next lesson, with its keys shown as small key caps.
- **"Daily review" card:** only when review items are due.
- **Tiles:** Race, Practice, Garage, Stats.

The app can be used with the **keyboard alone** (Tab, Arrows, Enter, Esc). Shortcuts: `Esc` pauses or goes back, `Enter` continues, `R` restarts (on result screens).

---

## 4. Profiles ("Who's learning?")

- A grid of profile cards: avatar, name, level, plus a **"+ Add person"** card and a **"Guest"** card.
- **New profile:** name (1–20 characters; Bangla allowed), one of 24 built‑in avatars, optional 4‑digit **PIN**.
- **PIN:** stored as a salted SHA‑256 hash. It is a "keep my progress mine" lock on a shared device, not real security.
  - *Forgot PIN:* type the profile name to confirm, and the PIN is removed.
- **Guest:** nothing is saved. At the end of a session, offer "Save as a new profile?".
- **Placement question** on a new profile's first start: "Can you already type?" → **[I'm new: start from zero]** · **[Take a 1‑minute test]** (see §5.10).
- **Delete profile:** confirm by typing its name. It goes to "Recently deleted" for 30 days, then is removed for good.
- **Export / Import:** Settings → Data → one profile or all → `.qtb` file. Importing never overwrites: a name clash creates a copy "Name (2)".
- Up to **20 profiles** per device.

---

## 5. Learn (lessons)

### 5.1 Lesson screen

```
[←]  Chapter 2 · Lesson 3: G and H     ▓▓▓▓░░░░ 45%      WPM 14   ACC 96%   [🔊]
──────────────────────────────────────────────────────────────────────────────────
 [finger icon]  Use your LEFT index finger for G. Stretch, then come back to F. [🔈]
──────────────────────────────────────────────────────────────────────────────────
                 f g f g · g f g g · h j h j
                     ▲ (current letter in a glowing box)
──────────────────────────────────────────────────────────────────────────────────
             [ on-screen keyboard: finger-colour zones, G glowing ]
             [ two semi-transparent hands; the left index finger points to G ]
```

- **WPM and accuracy are always visible** in the top bar. Both update after every keystroke, starting once 10 characters have been typed.
- Text font: large monospace (28–40 px, follows the text‑size setting). Up to 2 lines of about 40 characters.
- **Spaces** show as a faint `·` in Chapters 0–2 so beginners can see them. After that they are plain spaces.
- Typed letters dim to 50% opacity. The next letter is underlined.

### 5.2 Lesson steps

Every lesson has the same steps. Each step is 20–60 characters, and a lesson takes 2–4 minutes.

1. **Key pop‑up intro.** The new key **rises out of the on‑screen keyboard**, grows large in the middle with its letter and finger name, then sinks back into place.
   - The hand animation moves the correct finger from the home row to the key and back, twice.
   - The voice reads the instruction.
   - Then: "Press **G** to start". The learner must press it to continue.
2. **Drill:** the new key alone (`ggg g gg`), then paired with its home key (`fg fg gf`).
3. **Mix:** the new key mixed with every key learned so far.
4. **Words:** real English words that use **only learned keys**.
5. **Check:** a mixed text of about 1 minute with hints faded. This step decides the stars.

The CURRICULUM.md generator rules produce the drill text. It is random each time, so repeating a lesson never shows the same text.

### 5.3 Typing rules in lessons (stop on error)

- **Wrong key:**
  - Nothing is typed.
  - The target letter box **shakes**, or flashes when *Reduce motion* is on.
  - The pressed key flashes red with an **✕** on the on‑screen keyboard.
  - The target key pulses in its finger colour.
  - A soft "bump" sound plays (never harsh).
  - Each wrong press counts as **one error**.
- **Two wrong presses on the same letter:** show the hand hint even if hints have faded. The voice says the finger ("Left index finger"), at most once every 10 s.
- **Backspace** does nothing in lessons, because nothing wrong is ever typed.
- **Pause:** `Esc`, or the window losing focus, pauses the timer and dims the screen. "Press any key to continue."
- **Caps Lock on:** a banner reads "Caps Lock is on. Turn it off; use Shift for capitals." Keys typed while it's on are not counted.

### 5.4 On‑screen keyboard and hands

- US QWERTY drawn as SVG. Each key is coloured by finger (colours in §13), and every finger also has a **small finger icon** so colour isn't the only clue.
- **Live mirror:** an on‑screen key goes **down on `keydown` and up on `keyup`**, so learners see exactly what their hands are doing. This mirroring is what makes the Shift "hold" visible.
- The next key glows. Two semi‑transparent hands rest on the home row, and the finger that should move points to the next key.
- **Hint fading:** as a key's accuracy rises, its hints fade:

  | Key accuracy | Glow | Hand pointer |
  |---|---|---|
  | below 90% | full glow | hand pointer |
  | 90–95% | glow only | none |
  | above 95% over 3 sessions | nothing | none |

  The goal is to stop learners looking at the keyboard. Settings → Display → *Keyboard hints*: Auto (default) · Always · Never.
- The keyboard look follows the chosen **keyboard skin** (rewards).

### 5.5 Shift: the opposite‑hand rule and the "hold" animation

**Rule:** a capital or symbol typed with the **left** hand uses **Right Shift**. One typed with the **right** hand uses **Left Shift**. The finger map in CURRICULUM.md says which hand each key belongs to.

**Hold animation.** It runs in the Shift intro and whenever a hint shows for a shifted letter. Each stage lasts 600 ms, or is instant with *Reduce motion*.

1. The **opposite** hand's little finger slides to Shift. The Shift key **goes down and stays down**:
   - pressed shadow
   - a "HOLD" label above it
   - a ring slowly circling the key, for as long as it is held
   - the other fingers of that hand stay on the home row
2. The other hand's finger taps the letter. A capital letter appears, larger, with a small "pop".
3. The letter is released **first**. The text shows "Release".
4. **Then** Shift is released. The ring disappears.
5. The little finger returns to the home row.

Below the animation, show the order as three icons: **① Hold Shift → ② Tap letter → ③ Let go**.

**Checking the real keyboard.** Track `ShiftLeft` and `ShiftRight` down/up states separately. When a letter's `keydown` arrives, it is correct only if:
- the right letter was pressed, and
- the **correct side's** Shift is held. Having both Shifts held counts as wrong.

| Situation | In Chapter 5 (Shift) and its checks | Everywhere else |
|---|---|---|
| Wrong‑side Shift | Counts as an error. Message: "For letters on the LEFT side, hold the RIGHT Shift." (or the mirror) | The letter is accepted, but a tip appears at most once per session. The "Wrong Shift %" stat goes up |
| Shift forgotten (lowercase typed) | Error. The hold animation plays once | Error |
| Shift held but the letter is lowercase in the text | Error | Error |

- **Auto‑repeat** (`event.repeat`) never counts.
- Shift pressed and released without a letter in between is ignored.

### 5.6 Scoring, passing and stars

The owner wants a **low bar**: pass with **80% accuracy and no speed requirement**. Only the **Check** step is scored.

| Result | Needs |
|---|---|
| ❌ Try again | accuracy below 80% |
| ⭐ Pass | accuracy ≥ 80% (any speed) |
| ⭐⭐ | accuracy ≥ 90% |
| ⭐⭐⭐ | accuracy ≥ 95% **and** the chapter's speed goal (CURRICULUM.md) |

- **Pass unlocks the next lesson.** Stars only give XP and pride.
- **After 3 failed tries in a row:** offer **[Practice weak keys (1 min)]** · **[Try again]** · **[Continue anyway]**.
  - *Continue anyway* unlocks the next lesson but marks this one 🔁 "review", and puts its keys into the review queue at the highest priority.
  - The learner is never stuck.
- **Result screen:**
  - stars, with animation and sound
  - WPM, accuracy, time, and the hardest key in this lesson
  - XP gained
  - a friendly line ("Great job!" / "Getting better!" / "Keep going, you're learning!")
  - buttons: [Next] [Repeat] [Practice weak keys]

### 5.7 Repetition (learn properly, not just once)

- **Warm‑up:** every lesson starts with 30 s of earlier keys. Weak keys appear more often.
- **Key mastery:** a key is *learned* once its accuracy is ≥ 90% on **3 different days**. Until then it keeps appearing in warm‑ups and reviews.
- **Spaced review (Leitner boxes):** each newly passed key enters box 1.
  - Reviews are due after 1, 3, 7, 14 and 30 days (boxes 1–5).
  - Good review (≥ 90% on that key) → next box. Poor review → back to box 1.
- **Daily review card:** about 5 minutes of all due keys mixed into words. +15 XP.
- **Weak keys practice:** the 5 worst keys (§7), using only learned keys. Available from the stats page, lesson results and Practice.
- **Chapter review lesson:** the last lesson of every chapter mixes all of that chapter's keys.

### 5.8 Tips

- After each chapter: a **tip card** with an illustration, 1–2 short sentences and voice. CURRICULUM.md has the list.
- Shown again by tapping 💡 in the chapter map.
- Short random tips also appear on lesson result screens (20% chance) and while loading.

### 5.9 Voice

- Each instruction has an id. Its clip is at `assets/voice/{en|bn}/{id}.mp3`.
- **If a clip is missing:** use the device's text‑to‑speech when it has a voice for that language. Otherwise show the text only, with no error.
- **Settings:** Voice on/off (default on) · Voice language: *Same as app* / English / Bangla.
- Only one clip plays at a time; a new clip stops the old one. Music volume drops by 50% while the voice speaks.
- [🔈] next to every instruction replays it.

### 5.10 Placement test

- A 1‑minute sentence test, taken from the first‑start question or from Learn → "Test my level".
  - **≥ 15 WPM and ≥ 90%:** Chapters 0–4 (all letters) are marked *skipped*.
  - **≥ 30 WPM and ≥ 92%:** Chapters 0–8 are marked *skipped*.
- **Skipped** chapters are open but have no stars or rewards. Taking a chapter's final check earns its reward.
- The learner can always go back to any lesson.

---

## 6. Practice modes

| Mode | Unlocks after | Options |
|---|---|---|
| Weak keys | Chapter 1 | 1 / 2 / 5 min |
| Daily review | Chapter 1 (when items are due) | about 5 min |
| Words | Chapter 4 (all letters) | Top 100 / 300 / 1000 words, or "my weak keys" · 1 / 2 / 5 min or 50 words |
| Sentences | Chapter 5 (Shift) | Easy / Medium / Hard · 1 / 2 / 5 min |
| Timed test | Chapter 5 | 1 / 2 / 5 min. Saves personal bests |
| Custom text | Chapter 5 | Paste or type a text to practise (max 2000 characters). Pasting is allowed **into the setup box only**, never into the typing area |

Practice uses the lesson typing rules (§5.3). WPM and accuracy are always visible.

---

## 7. Metrics (exact definitions)

- **Keystroke:** a key that produces a character (letter, digit, punctuation, space). Shift, Backspace, arrows and Ctrl are not keystrokes.
- **Accuracy %** = correct keystrokes ÷ all keystrokes × 100, rounded.
- **WPM** = (correct characters ÷ 5) ÷ minutes from the first keystroke to the last correct character. Shown only after 10 characters.
- **Live WPM** (races, speedometer) = correct characters in the last 5 s × 12 ÷ 5. Before 5 s have passed, the real elapsed time is used.
- **Word accuracy** = words typed with zero mistakes ÷ all words.
- **Per key, saved for every target character:**
  - attempts
  - errors
  - average reaction time (ms from the previous correct key)
  - what was pressed instead (confusion pairs)
- **Problem score** (keys with ≥ 20 attempts) = 0.7 × error rate + 0.3 × slowness.
  - *slowness* = (the key's average time ÷ the learner's average time) − 1, clamped to 0…1.
  - The top 5 scores are the **problem keys**.
- **Wrong‑Shift %** = shifted characters typed with the wrong‑side Shift ÷ all shifted characters.

---

## 8. Race

### 8.1 Ways to race

| Mode | Who |
|---|---|
| **Solo** | You against 1–7 bots, or against your own **ghost** |
| **Host** | Your app hosts a room on the local network and you race too |
| **Join** | Join a room on the local network (app or browser) |
| **Teacher mode** | The host runs the room and watches. Up to 40 students (DECISIONS Q2) |

Races require the learner to have finished **Chapter 4 (all letters)**. Before that, Race shows "Finish Chapter 4 to unlock races" with a progress bar.

### 8.2 Lobby

- **Host settings:**
  - Room name (default "{name}'s room")
  - Max players: 2–8 (Teacher mode: up to 40)
  - Text: Easy words · Sentences · Numbers & symbols · Custom (host types or pastes up to 600 characters)
  - Length: Short (~100 characters) · Medium (~200) · Long (~400)
  - Track (§8.3)
  - Championship: off / 3 / 5 / 7 rounds
- **Players:** a name pre‑filled from the profile (editable, 1–16 characters; duplicates become "Name (2)"), plus car and paint (from their Garage).
  - Browser guests choose from the 3 free cars.
  - Then press **Ready**.
- **Player list:** avatar colour, name, car, ✓ Ready, and a device icon (💻 / 📱 / 🌐).
- **Join info panel** (host): QR code, address, and Wi‑Fi QR when a hotspot is in use (§11).
- **Starting:** the host presses **Start** (enabled when 2+ players are ready, or always in Solo). The host can **kick** players.

### 8.3 Race screen

**Desktop / landscape:**
```
┌──────────────────────────────────────────────────────┬───────────────┐
│                                                      │  POSITIONS    │
│           TOP-DOWN TRACK (whole track visible)       │ 1  Rafi   62  │
│                                                      │ 2  YOU    55  │
│                                                      │ 3  Mim    41  │
├────────────────┬─────────────────────────────────────┴───────────────┤
│  SPEEDOMETER   │  TEXT BOX (3 lines)                                 │
└────────────────┴─────────────────────────────────────────────────────┘
```

**Phone portrait (with keyboard):** track (45% of height) → thin positions strip (scrolls sideways) → speedometer and text box side by side.

**Track (top‑down, PixiJS):**
- A closed circuit with **8 lanes**, like a running track. **One lap = the whole text.**
- Each player has their own lane. Progress is normalised to that lane's length, so equal progress is always level on screen.
- **Your car:** glow plus a "YOU" tag. Others show a small name tag.
- Cars move smoothly (interpolated 60 fps from ~10 Hz updates). They lean on curves and leave tyre marks on tight turns.
- **v1 tracks:**
  1. **Neon City** (night, default)
  2. **Desert Canyon**
  3. **Snow Peak**

  Each has different curves and decoration, and they get the same lane system.
- **Teacher mode:** the track shows the top 8 plus your own car. Everyone appears in the list.

**Speedometer:**
- A half‑circle gauge from 0 to 150 WPM. It extends to 200 if someone goes past 150.
- The needle shows **live WPM** (§7) with 200 ms easing. A thin tick marks your peak this race.
- A big number in the centre is WPM, with **accuracy %** under it.
- **Colour zones:**

  | WPM | Zone |
  |---|---|
  | below 20 | grey |
  | 20–40 | blue |
  | 40–60 | green |
  | 60–80 | orange |
  | 80 and above | red |

- **Nitro bar:**
  - Each word typed with no mistake adds 1. At 10 it is full: the car gets flames for 3 s, with a whoosh sound.
  - Any mistake empties the bar.
  - Nitro is **visual only**. Speed always equals typing.

**Text box:**
- 3 lines visible. The active line stays in the middle and scrolls smoothly.
- Typed text is dimmed. The current word is underlined, and a blinking cursor sits on the current letter.
- **Mistakes:**
  - Wrong letters appear **red with a wavy underline** at the cursor, and must be removed with Backspace before the car moves again.
  - Backspace removes only wrong letters. Correctly typed text is locked, so progress never goes backwards.
  - After **8 wrong letters**, further keys are ignored (short buzz) until Backspace.
- **Toggles** (also in Settings):
  - Text size S / M / L / XL
  - *Show next finger* (default on below level 10): a small finger icon above the next letter
  - *Focus mode*: hides other cars and positions

**Live positions list:** rank, name, car icon, WPM and a progress bar. Your row is highlighted. Ranks change with a short slide animation.

### 8.4 Race rules

1. **Countdown:**
   - Start lights 3 – 2 – 1 – GO (beeps: 3 low, 1 high).
   - Keys before GO are ignored. There are no false‑start penalties.
   - Everyone starts at the same moment using the host's clock (ARCHITECTURE §5).
2. **Progress** = correctly typed characters ÷ text length.
3. **Finish** = the last character typed correctly. Finish order decides places.
4. **End of race:**
   - when everyone has finished,
   - **60 s after the first finisher** (a countdown is shown), or
   - when the host presses End.
   - Unfinished players are **DNF**, ranked by progress, then accuracy.
5. **Disconnects:**
   - The car turns grey with "disconnected".
   - Rejoining within 30 s (same device) continues the race.
   - Otherwise the player is DNF.
6. **Host leaves:** the race ends for everyone with "The host left the room". Results so far are saved on each device.
7. **Late joiners** watch as spectators and join the next race.
8. **Paste is blocked.** The host rejects impossible progress (above 250 WPM over 3 s, or progress going backwards).

### 8.5 Results and leaderboards

- **Podium animation** (3 s, skippable): the top 3 cars drive onto a podium, with confetti and a fanfare.
- **Results table:** Place, Player (name and car), WPM, Accuracy, Time, Mistakes. Your row is highlighted.
- **Badges for this race:**
  - 🏁 Fastest
  - 🎯 Most accurate
  - ✨ Zero mistakes
  - ⬆️ Personal best
- **Buttons:**
  - Host: **[Race again]** **[Change settings]** **[Close room]**
  - Players: **[Ready for next]** **[Leave]**
- **Saved per profile:** best race WPM per text type and length, races, wins, podiums.
- **Hall of Fame (per device):** top 10 results of this device's profiles, per text type and length, across Races and Timed tests.

### 8.6 Championship

- The host picks 3, 5 or 7 rounds. Each round uses a new random text of the same type and length.
- **Points:** 1st 10 · 2nd 8 · 3rd 6 · 4th 5 · 5th 4 · 6th 3 · 7th 2 · 8th 1 (9th and below: 0). DNF scores 0.
- **Between rounds:** a standings table with ↑↓ arrows for movement, then 10 s until "Next round" (the host can skip).
- **Ties:** broken by total WPM across rounds.
- **Final:** a champion podium, and the champion gets a badge.

### 8.7 Bots and ghost (Solo)

- **Bot levels:** Rookie 15 · Amateur 25 · Pro 40 · Expert 60 · Legend 85 WPM.
  - Speed per word varies by ±20%.
  - Bots make mistakes in 3–6% of words and take 300–800 ms to "fix" them.
  - Bots get fun names (EN/BN) and random cars.
- **Quick race:** 3 bots set around your average WPM (−15%, ±0%, +15%), so the race is always close.
- **Ghost:**
  - Your best run on the same text type and length is replayed from saved keystroke times.
  - A transparent car labelled "Your best".
  - Saving a ghost stores the text plus timestamps.

### 8.8 Teacher mode

- **Room:** the teacher hosts from the app and doesn't race (toggle "Race too", off by default).
- **Dashboard:**
  - a live table of students: name, progress, WPM, accuracy, status (typing / finished / ⚠ keyboard / disconnected)
  - the track view above it
- **Controls:**
  - choose the text or type a custom one
  - Start / End
  - **Lock room** (no new joins)
  - Kick
  - Championship
  - **Test mode:** students see only their own car, and no ranks until the end
- **Export:** "Save results" → **CSV**, one row per student per round: Date, Round, Name, Place, WPM, Accuracy %, Time, Mistakes. Saved to a folder the teacher chooses.

---

## 9. Garage and cars

- **v1 has 18 cars:** 9 classes × 2. Each car has **Mk I / Mk II / Mk III** versions:
  - Mk II adds a body kit and spoiler.
  - Mk III adds new wheels, exhaust flames and a light strip.
- **All names are invented.** Before release, check that none of them is a real car model.

| Class | Car | Unlock | | Car | Unlock |
|---|---|---|---|---|---|
| Street | Bimo | free | | Tikku S | Level 3 |
| Sports | Arrowline GT | free | | Swiftail RS | Level 6 |
| Electric | Sparkle E | free | | Amp Glide | Level 9 |
| Muscle | Brontos V8 | Level 4 | | Grizzline | Level 12 |
| Rally | Dustrunner | Level 5 | | Gravelhawk | Level 14 |
| Retro | Oldtown 64 | Level 7 | | Chromella | Level 16 |
| Supercar | Vortexa GT | Level 10 | | Zephyrion | Level 20 |
| Hypercar | Nebulon X | Level 25 | | Qudra Hyper | Level 32 |
| Concept | Neon Flux | Level 38 | | **Q‑Zero** (signature car) | Level 45 |

- **Mk II** unlocks at the car's level + 3, and **Mk III** at + 6. Free cars count as level 1.
- **Paint:** 12 colours, free from the start. Special finishes unlock by level: Matte (8), Metallic (15), Chrome (22), Neon glow (30).
- **Decals:** each badge unlocks a decal.
- **Underglow:** Level 12.
- **Garage screen:**
  - a large slowly rotating top‑down preview, with car class and version
  - tabs: Cars · Paint · Version · Decals
  - locked items show the lock and "Unlocks at Level 14"
- **Art:** layered SVG made in the project (body, paint mask, windows, lights, Mk add‑ons). Paint is a tint on the paint‑mask layer.

---

## 10. Progression and rewards

**XP:**

| Action | XP |
|---|---|
| Lesson passed for the first time | +10 |
| Each star (only new stars count on replays) | +10 |
| Daily review done | +15 |
| Practice | +5 per full minute (max 30 per day) |
| Race finished | +15 |
| Race place | 1st +15 · 2nd +10 · 3rd +5 |
| Personal best (any mode) | +10 |
| Championship win | +30 |
| Daily streak bonus (first session of the day) | +5 × streak days (max 35) |

**Levels:**
- XP needed from level *n* to *n+1* = 100 + 25 × (*n* − 1). The maximum is 50.
- **Level up** gets a full‑screen moment with a sound, plus the list of unlocks.

**Rewards:**

| Reward | How it is earned |
|---|---|
| **Keyboard skin + matching sound pack** | One for each chapter completed (CURRICULUM.md). The skin and the sound pack can be mixed and matched in Settings |
| **Cars, versions, finishes** | By level (§9) |
| **Badges** | See the list below |

**Badges:**
- First Lesson
- Home Row Hero
- Shift Master (0 wrong‑side Shifts in the Chapter 5 check)
- Number Ninja
- Symbol Sage
- 7‑Day Streak
- 30‑Day Streak
- 20 / 40 / 60 / 80 / 100 WPM Club
- Perfect (100% in a lesson check)
- First Win
- 10 Podiums
- Champion
- Teacher's Star (top 3 in a Teacher‑mode race)

**Unlock moment:** a gift box opens and shows the item, with [Use it now] [Later].

---

## 11. Connecting players (nearby play)

How it works technically is in ARCHITECTURE §5. This section covers what the user sees.

### 11.1 Host flow

1. **Race → Host.**
   - **First time only:** a 3‑card guide "How nearby play works":
     1. Everyone must be on the same Wi‑Fi or hotspot.
     2. Press **Allow** if your device asks about the network.
     3. Phones need a keyboard.
2. The app checks the network:
   - **Connected (Wi‑Fi or Ethernet):** the room starts, and the lobby shows the **Join info panel**:
     - a big QR code (game link)
     - the address `http://192.168.1.25:7420`
     - "Players with the app will see this room automatically."
   - **No network:** the app asks: "You're not connected to any Wi‑Fi. Friends must be on the same network. **Create a hotspot?**"
     - **Android:** [Create hotspot]. The app makes a private hotspot that has no internet and uses no mobile data. The panel then shows **two QR codes**:
       1. **Join Wi‑Fi** (also shows the network name and password)
       2. **Join game**
     - **Windows:** [Open hotspot settings] opens *Mobile hotspot*. When it is on, tap [I turned it on].
     - **iPhone / Mac:** a step‑by‑step picture guide for turning on Personal Hotspot / Internet Sharing.
     - Also offered on every platform: [Show me how] and [Cancel].
3. **While hosting:** the screen stays awake. A banner says "Keep this app open while hosting".
   - On Android, a small notification "Hosting a race" keeps the host running.

### 11.2 Join flow

- **App:** Race → Join → a **list of rooms found automatically** (refreshes every 2 s), showing room name, host, players (3/8) and [Join].
  - Below the list: [Scan QR] (mobile apps) · [Enter address].
  - No room found after 5 s → "Not seeing the room?" → Connection help.
- **Phone camera:**
  - scanning the **Wi‑Fi QR** joins the hotspot (Android 10+ and iPhone cameras support this)
  - scanning the **game QR** opens the game
- **Browser:** the game QR or address opens the host's own page, served by the host app. That page asks for a name and car, then shows the lobby.
- **Website (GitHub Pages):** Race → Join shows "Type the address shown on the host's screen" with an address field.
  - The page then opens `http://<address>:7420`. A public HTTPS page can't connect to the local network directly (ARCHITECTURE §5.6).
- **Version mismatch:** "This room uses a newer version. Update your app to join (host v1.2, you v1.0)."

### 11.3 Connection help screen

A checklist with pictures. Each item has an action button where possible.

1. **Same network?** Shows this device's network name and IP when known.
2. **Guest Wi‑Fi or "AP isolation"** (schools, offices, cafés) stops devices from seeing each other. → Use a hotspot.
3. **Windows:** allow the firewall prompt and set the network to *Private*. → [Open network settings]
4. **iPhone / Mac:** allow *Local Network* (Settings → Privacy → Local Network).
5. **Android:** turn off battery saver for the app while hosting.
6. **Try the address by hand.** → [Enter address] + [Test connection] (calls `/api/info`).

---

## 12. Sound and music

- **Volume channels:** Keys · Effects · Music · Voice, plus **Mute all**. Defaults: 70 / 70 / 30 / 90%.
- **Key sound packs:**
  - Normal (laptop), free at start
  - Silent, free at start
  - the rest are chapter rewards (CURRICULUM.md)
- **Key sound playback:**
  - Plays on `keydown` with no delay: samples are preloaded and played through Web Audio (ARCHITECTURE §7).
  - Each pack has **3–5 variations** per key type (letter, space, enter, backspace), with ±3% random pitch so it never sounds robotic.
- **"Good job" feedback:**

  | Moment | Feedback |
  |---|---|
  | Lessons: 10 correct in a row | small chime + "Nice!" |
  | Lessons: 25 correct in a row | chime + "Great!" |
  | Lessons: 50 correct in a row | chime + "Amazing!" (EN/BN) |
  | Star pop | 1–3 sounds |
  | Lesson complete | fanfare |
  | Level up | sting |
  | Gift opened | sparkle |

- **Race sounds:**
  - countdown beeps
  - a soft engine hum whose pitch follows WPM (toggle, default on)
  - nitro whoosh
  - finish horn
  - podium fanfare
- **Music:**

  | Where | Track |
  |---|---|
  | Menu | calm synthwave |
  | Lessons | soft lo‑fi at low volume (its own toggle, default on) |
  | Race | energetic synthwave |
  | Results | victory sting |

  - Music crossfades over 1 s between screens.
- **Licensing:** every sound and track must be **CC0 or CC‑BY** (or self‑recorded), and listed in CREDITS.md.

---

## 13. Visual style and themes

**Style:** modern neon and sleek. Rounded cards (16 px), soft glows (no glow with Reduce motion or low‑power mode), smooth 150–250 ms transitions.

| Token | Dark | Light |
|---|---|---|
| background | #0B0F1A | #F6F7FB |
| surface | #141A2A | #FFFFFF |
| text | #E8ECF5 | #0F172A |
| muted text | #94A3B8 | #475569 |
| accent (primary) | #22D3EE (cyan) | #0E7490 |
| accent 2 | #E879F9 (magenta) | #A21CAF |
| success | #A3E635 | #3F6212 |
| error | #F43F5E | #BE123C |

Every text/background pair must meet WCAG AA contrast. Theme setting: System (default) · Dark · Light.

**Finger colours:** each one comes with a finger icon so colour isn't the only clue.

| Finger | Colour |
|---|---|
| Pinky | violet #A78BFA |
| Ring | blue #60A5FA |
| Middle | green #34D399 |
| Index | amber #FBBF24 |
| Thumbs | grey #94A3B8 |

**Fonts (all OFL):**
- UI: **Inter** (Latin) + **Hind Siliguri** (Bangla)
- Typing text: **JetBrains Mono**
- Optional readable font: **Atkinson Hyperlegible**

**Bangla UI:** Bangla digits are optional (Settings → Language → "Use Bangla numbers"; default off). Typing text stays English.

---

## 14. Stats (profile page)

- **Overview cards:**
  - Best WPM
  - Average WPM (7 days)
  - Accuracy (7 days)
  - Streak 🔥
  - Total practice time
  - Level
- **Charts:** WPM and accuracy per day, for 7 days / 30 days / all time.
- **Keyboard heatmap:** every key coloured by error rate, with a toggle for slowness. Tap a key to see its numbers.
- **Problem keys:** the top 5, with a [Practice these] button.
- **Common mix‑ups:** "You often type **r** instead of **t**" (top 5 confusion pairs).
- **Fingers:** accuracy and speed per finger.
- **Wrong‑Shift %**, with a tip when it is above 10%.
- **Progress:** chapter map with stars, and the review keys due.
- **Races:** races, wins, podiums, best race WPM, favourite car, championship titles.
- **Personal bests:** per mode, text type and length.
- **Badges:** a grid; locked badges show how to earn them.
- **History:** the last 50 sessions, with date, mode, WPM and accuracy.

---

## 15. Settings

| Group | Settings |
|---|---|
| Language | App language: English / বাংলা · Bangla numbers |
| Look | Theme · Keyboard skin · Text size (100–200%) · Readable font · Reduce motion |
| Keyboard hints | Auto / Always / Never · Show next finger in races · Spaces as dots (auto) |
| Sound | Key sound pack · Volumes (4 channels) · Mute all · Lesson music · Engine sound |
| Voice | On/off · Voice language |
| Network | Default room name · Port (default 7420) · Connection help |
| Data | Export / Import (.qtb) · Reset this profile's progress (type the name to confirm) · Recently deleted profiles |
| Updates | Check for updates (default on; the only internet call, and it can be turned off) |
| About | Version · Credits and licenses (from CREDITS.md) · Source code link · Open‑source license |

---

## 16. Accessibility

- Every menu works with the keyboard alone, with a visible focus ring. Screen‑reader labels go on all controls.
- Text scales to 200% without breaking the layout. Minimum touch target 44 px.
- *Reduce motion* turns off shakes, confetti, glows and camera moves, and shortens animations to fades.
- Never use colour alone (§13). Error states always have an ✕ or an underline.

---

## 17. Not in version 1

- Bangla typing course (DECISIONS Q3)
- Internet / online play
- Cloud sync or accounts
- Bluetooth connections
- Play Store / App Store releases
- Other keyboard layouts
- Lobby chat
- User‑made tracks
