# Q Typing Booster: Curriculum

The lesson content and rules for generating it. Curriculum data lives in `src/content/curriculum/*.json`. The text generators live in `src/engine/curriculum/`. Lesson steps, scoring and repetition are in SPEC §5.

---

## 1. Finger map (US QWERTY)

| Finger | Keys | Home key |
|---|---|---|
| Left little finger (pinky) | `` ` `` 1 Q A Z · Tab · Caps Lock · **Left Shift** | A |
| Left ring | 2 W S X | S |
| Left middle | 3 E D C | D |
| Left index | 4 5 R T F G V B | F |
| Right index | 6 7 Y U H J N M | J |
| Right middle | 8 I K , | K |
| Right ring | 9 O L . | L |
| Right little finger (pinky) | 0 - = P [ ] \ ; ' / · Enter · Backspace · **Right Shift** | ; |
| Thumbs | Space (either thumb: pick one and keep it) | — |

**Hand of a key:** the left fingers' keys are left‑hand keys, and the right fingers' keys are right‑hand keys.

### Opposite‑hand Shift rule

The Shift key comes from the **other** hand:

| Characters (shifted key) | Typed with | Use |
|---|---|---|
| Capitals Q W E R T A S D F G Z X C V B · `~ ! @ # $ %` | left hand | **Right Shift** |
| Capitals Y U I O P H J K L N M · `^ & * ( ) _ + { } \| : " < > ?` | right hand | **Left Shift** |

### Names used in the app

| English | Bangla |
|---|---|
| index finger | তর্জনী |
| middle finger | মধ্যমা |
| ring finger | অনামিকা |
| little finger | কনিষ্ঠা |
| thumb | বৃদ্ধাঙ্গুলি |
| left / right | বাম / ডান |

---

## 2. Chapters

- **Goal** = the WPM needed for ⭐⭐⭐. Passing only needs **80% accuracy** (SPEC §5.6).
- Every chapter **ends with a review lesson** and gives **one keyboard skin + one matching sound pack** (the learner can mix them in Settings).

| Ch | Title | Lessons (new keys) | Goal | Reward: skin + sound | Unlocks |
|---|---|---|---|---|---|
| 0 | Welcome | 0.1 How to sit · 0.2 Home row and the F/J bumps · 0.3 Space bar with your thumb (no scoring) | — | — (free at start: *Classic* skin, *Normal* and *Silent* sounds) | |
| 1 | Home row | 1.1 F J · 1.2 D K · 1.3 S L · 1.4 A ; · 1.5 Home‑row words · 1.6 Review | 8 | *Midnight* + *Linear* | Weak keys, Daily review |
| 2 | Index stretch | 2.1 G H · 2.2 Words · 2.3 Review | 10 | *Retro Beige* + *Tactile* | |
| 3 | Top row | 3.1 E I · 3.2 R U · 3.3 T Y · 3.4 W O · 3.5 Q P · 3.6 Words · 3.7 Review | 12 | *Ocean* + *Clicky* | |
| 4 | Bottom row | 4.1 C , · 4.2 V M · 4.3 B N · 4.4 X . · 4.5 Z / · 4.6 All‑letter words · 4.7 Review | 14 | *Wooden* + *Thock* | **Races**, Words practice |
| 5 | Capitals with Shift | 5.1 Right Shift + left‑hand letters · 5.2 Left Shift + right‑hand letters · 5.3 Names and sentence starts · 5.4 Review | 15 | *Typewriter* + *Typewriter* | Sentences, Timed test, Custom text · badge *Shift Master* |
| 6 | Punctuation | 6.1 . and , in sentences · 6.2 ' and " · 6.3 ? and ! · 6.4 : and ; · 6.5 Review | 16 | *Sakura* + *Bubble* | |
| 7 | Numbers | 7.1 4 5 6 7 · 7.2 3 8 · 7.3 2 9 · 7.4 1 0 · 7.5 Numbers in text (dates, times, prices) · 7.6 Review | 16 | *Neon Grid* + *Arcade* | badge *Number Ninja* |
| 8 | Symbols | 8.1 - = · 8.2 ( ) · 8.3 @ # $ % · 8.4 & * + _ · 8.5 Rare symbols `[ ] { } \ \| / < > ~ ^ `` ` `` · 8.6 Review | 15 | *Transparent* + *Deep Thock* | badge *Symbol Sage* |
| 9 | Words | 9.1 Top 100 words · 9.2 Top 300 · 9.3 Top 1000 · 9.4 Common letter groups (th, ing, tion, er, ou) · 9.5 Review | 20 | *RGB Wave* + *Crystal* | |
| 10 | Sentences | 10.1 Short sentences · 10.2 Daily life · 10.3 Questions and answers · 10.4 Longer sentences · 10.5 A short paragraph | 25 | *Gold* + *Golden* | |
| 11 | Speed and rhythm | 11.1 Steady rhythm (optional metronome) · 11.2 Accuracy first · 11.3 Short sprints · 11.4 Endurance (3 min) · 11.5 Final exam | 30 | *Q Signature* + *Q Signature* | |

### Lesson details that need care

- **0.2:** the learner presses each home key once, guided by the hands. Show the **bumps on F and J** with a zoom animation.
- **5.1 / 5.2:** each new capital uses the full **hold animation** (SPEC §5.5). Drills alternate lowercase and capital: `f F f F`, `Fad Sad Dad`.
  - 5.1 uses only left‑hand capitals (Right Shift).
  - 5.2 uses only right‑hand capitals (Left Shift).
  - From 5.3 on, both are mixed.
- **6.1:** teaches **one space after `. , ? ! :`** and none before them.
- **7.x:** number keys are far away. The animation shows the **whole hand moving slightly** and coming back.
- **8.x:** symbols are shifted characters, so the opposite‑hand rule from Chapter 5 applies again (table §1). The intro repeats the rule.

---

## 3. Text generators

Each lesson JSON lists the lesson's new keys, its step lengths, and an optional fixed word list. Generators never use a key the learner hasn't learned yet.

```json
{ "id": "ch2.l1", "titleKey": "lesson.ch2.l1.title", "newKeys": ["g","h"],
  "introVoice": "ch2.l1.intro", "steps": { "drill": 40, "mix": 50, "words": 50, "check": "auto" } }
```

| Step | Rule |
|---|---|
| **Drill** | Patterns of the new key **X** with its finger's home key **H**: `XXX`, `X X`, `HX XH`, `HXH`, in groups of 2–5 characters separated by spaces |
| **Mix** | Random groups of 2–5 characters from the learned keys. Weights: new keys 40%, weak keys 30%, other learned keys 30%. Never more than 3 of the same character in a row |
| **Words** | Words from `words/en-common.json` that use **only learned characters**, preferring words with the new keys. If fewer than 15 words qualify, fill the gap with short pronounceable letter groups (`fasj`, `kald`). Run every word through `content/blocklist.json` |
| **Check** | 60% words (if ≥ 15 qualify) + 40% mixed groups. Length = chapter goal × 5 characters (min 40, max 150) |
| **Warm‑up** (30 s) | Mixed groups from earlier keys, weighted by problem score and due Leitner reviews |
| **Capitals** (from Ch 5) | Capitalise sentence starts and names. In 5.1 and 5.2, only capitals for that lesson's hand |
| **Sentences** (from Ch 10) | Taken from `sentences/en-{easy,medium,hard}.json` and joined up to the needed length |

Lowercase only until Chapter 5. Punctuation only from Chapter 6, numbers from Chapter 7, symbols from Chapter 8. Exception: `;` `,` `.` `/` are letters‑row keys and can appear once they have been learned in Chapters 1 and 4.

### Race texts

| Type | Source |
|---|---|
| Easy words | random words from the top 300 |
| Sentences | random easy and medium sentences |
| Numbers & symbols | generated dates, times, prices, simple sums, and made‑up codes such as `A7-42B` |
| Custom | the host's text |

Length: Short ~100, Medium ~200, Long ~400 characters, always cut at a word boundary.

---

## 4. Content to write (in `src/content/`)

All content is **written for this project**, never copied from another typing app, book or website.

| File | What | Size |
|---|---|---|
| `words/en-common.json` | Common, simple English words, ordered roughly by how common they are | ~1000 |
| `sentences/en-easy.json` | 4–8 words, present tense, everyday life | ~200 |
| `sentences/en-medium.json` | 8–14 words | ~200 |
| `sentences/en-hard.json` | 14–25 words, with commas, numbers and quotes | ~100 |
| `tips.json` | Chapter tips and short random tips (EN and BN) | ~40 |
| `bots.json` | Fun bot names | ~40 |
| `blocklist.json` | Words that must never appear | — |
| `curriculum/*.json` | Chapters, lessons and voice ids | — |

**Sentence style:**
- Friendly and neutral, so learners in Bangladesh and India recognise the settings: school, market, rain, cricket, rice, river, family, a bus ride.
- Names come from many places: Rafi, Mim, Anika, Tanvir, Sara, John, Priya, Omar.
- No politics, religion, violence, brands or real people.

---

## 5. Instruction writing rules (English and Bangla)

- At most **12 words per sentence**, one idea per sentence.
- Write "you", in the present tense, with concrete actions: "Use your LEFT index finger for G."
- **LEFT / RIGHT** are written in capitals (Bangla: **বাম / ডান** in bold).
- Use the same finger names everywhere (table §1). No idioms and no jokes that need English culture.
- Bangla should be natural, simple spoken Bangla, not a word‑for‑word translation. **The owner reviews every Bangla string** before release.
- **Voice ids:**

  | Id | Used for |
  |---|---|
  | `ch{n}.l{m}.intro` | lesson intros |
  | `tip.ch{n}` | chapter tips |
  | `fb.nice` / `fb.great` / `fb.amazing` | encouragement |
  | `hint.finger.{leftIndex…}` | finger hints |
  | `err.useRightShift` / `err.useLeftShift` / `err.capsLock` | mistakes |

  Clips are at `public/assets/voice/{en|bn}/{id}.mp3`.

---

## 6. Chapter tips

| After | Tip |
|---|---|
| Ch 0 | Sit up straight, feet flat. Keep your wrists light, not resting hard. Screen at eye level. |
| Ch 1 | Feel the small bumps on F and J. Your index fingers can find home without looking. |
| Ch 2 | After a stretch to G or H, always come back to F and J. |
| Ch 3 | Reach up, tap, come back. Only the typing finger moves. |
| Ch 4 | Don't look at your hands. Look at the screen and trust your fingers. |
| Ch 5 | Hold Shift with the OTHER hand's little finger. Don't use Caps Lock for capitals. |
| Ch 6 | Put one space after . , ? ! and never a space before them. |
| Ch 7 | Numbers are far away. Move your hand a little, then return home. |
| Ch 8 | Symbols are rare. Being correct matters more than being fast here. |
| Ch 9 | Correct first, fast later. Speed comes by itself. |
| Ch 10 | Read the next word while you type this one. |
| Ch 11 | Rest every 20–30 minutes. Stretch your fingers and look far away for 20 seconds. |
