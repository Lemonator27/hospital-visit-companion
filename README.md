# Hospital Visit Companion · 醫院就診好幫手

A bilingual (English / 繁體中文) hospital-visit companion prototype that guides a
first-time or foreign patient through a full outpatient visit — from appointment
reminder to medication pickup — with non-smartphone alternatives at every step.

**🔗 Live demo:** <https://lemonator27.github.io/hospital-visit-companion/>

**🎬 Demo video:** [`demo-video.mp4`](demo-video.mp4) — an ~90-second story cut
("Meet Alex — first hospital visit in Taiwan…"): real screen capture of the app
at full motion, bilingual kinetic captions, Kokoro GPU narration, rendered
deterministically with [HyperFrames](https://github.com/heygen-com/hyperframes).
Editable composition source: [`docs/video-project/`](docs/video-project/) ·
capture/TTS pipeline: [`docs/video-scripts/`](docs/video-scripts/).

Built for the ergonomics term project. See [`FEATURES.md`](FEATURES.md) for the
feature plan this prototype implements.

---

## Run it locally

No build step, no dependencies:

```bash
# option A: just open it (notifications need option B)
xdg-open prototype/index.html

# option B: serve it (recommended — behaves exactly like the deployed site)
cd prototype && python3 -m http.server 8080
```

## How to demo (2-minute script)

1. Open the site on a phone (or narrow the browser window — it's mobile-first).
2. Tap **Demo** in the top bar → **▶ Auto-play the whole visit** and watch the
   journey run itself, or step through it manually with the numbered buttons
   (each button simulates one "hospital backend" event: staff verification,
   queue advancing, billing, medication ready…).
3. Along the way, try:
   - **EN / 繁中** toggle and **Aa** in the top bar: three text sizes, easy view,
     avoid stairs, read aloud, voice calls, vibration
   - **Find a place** — Demo panel → *Scan a wall sign (Lobby)*, or **Help** → *Find a place*:
     say where you are, tap where you want to go (toilet, pharmacy, a room…) and get a route
     with a step-free option. Real QR codes for walls are on `signs.html`
   - **Your turn** — calling the number (Demo step 4) opens a full-screen alert
     that stays until the patient answers it
   - **Kiosk mode** (Demo panel; also in the top bar on wide screens) — switches the whole app into hospital-tablet mode: a
     welcome screen ("Start check-in 開始報到"), oversized touch buttons, and a
     permanent **🧑‍⚕️ call-for-assistance** button — the device returns itself
     to the welcome screen when the patient taps **Finish**
   - **Next-stop sign → Show directions / Step-free route** — animated
     routes on two schematic floor plans, zoomed to the route on phones
   - **📺 Waiting-room TV view** — what patients *without* a smartphone see;
     the display shows 繁中 and English together
   - **Help** (bottom bar) — bilingual cards to show staff (hearing, sight,
     wheelchair, Taiwanese, interpreter), then a rule-based assistant, LLM-ready
   - **Print summary** on the final screen
4. **↺ Reset demo** to start over.

## Design: hospital wayfinding

| Choice | Ergonomic reason |
| :-- | :-- |
| One colour per destination, shared by the next-stop sign, floor plan and visit line | Consistent coding; colour is always paired with a number, icon or words |
| Next stop first, with a very large room number and floor | The most urgent information is readable at a glance |
| Other language shown under key names | Patients can match the app to physical signs and show it to staff |
| Bottom navigation bar | Main actions sit within thumb reach and no longer cover content |
| Floor plans crop to the route on phones | Room labels stay legible; *Show whole floor* restores context |
| [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) typeface | Designed by the Braille Institute to keep similar characters distinct |
| Motion ends within 5 s, and switches off with *reduced motion* | No lasting distraction; respects the system setting |

## Find a place and wall signs

Idea from a hospital wayfinding study ([`ACCESSIBILITY.md`](ACCESSIBILITY.md) source 13): scan a QR code on the
wall to say where you are, then pick where to go. Open `…/#at=lobby` (or `reg`, `waitb`, `elev1`, `elev2`,
`test`, `pay`, `pharm`, `r205`). `prototype/signs.html` is a printable sheet with one code per spot.

The codes point at the GitHub Pages address. If the address changes, or to try it on your own Wi-Fi, regenerate them:

```
tools/make-signs.sh https://your-site.example/path/   # needs qrencode; address must end in /
```

## Tools in the Demo panel

- **Scan a wall sign (Lobby)** and **Printable wall-sign QR codes** — the Find a place flow.
- **Taiwanese recordings** — a Taiwanese speaker records the two queue calls;
  then switch on *Taiwanese voice calls* under **Aa**.
- **Usability test** (or add `#test` to the address) — timed tasks with taps,
  missed taps and CSV export. Plan: [`docs/usability-test.md`](docs/usability-test.md).
- **Kiosk mode** — try the **Voice guide** tile or press an arrow key.

Chinese wording still to be reviewed: [`docs/chinese-review.md`](docs/chinese-review.md).

## Feature coverage (maps to FEATURES.md phases)

| Phase | In this prototype |
| :-- | :-- |
| 1 · Before the visit | Bilingual appointment card (hospital, dept, date, entrance) + document checklist + QR code |
| 2 · Check-in & registration | QR-entry 3-step form (details → visit info → review) with examples, dropdowns, edit buttons; status pills *Form submitted → Under review → Checked in*; "Help me check in" assisted option |
| 3 · Waiting & queue | Hospital-style queue board (your number / now serving / ahead / estimate), approaching-notification, **voice call announcement** (speech synthesis), and the **waiting-room TV display** alternative, bilingual |
| 4 · Finding the next destination | Live 7-stage tracker; **next-action card** with destination, floor, what to bring; animated floor-plan routes with **standard / step-free** toggle and landmark steps matching physical signage |
| 5 · Communicating & requesting help | Tappable **body diagram** + symptom sentence builder with a full-screen "Show to staff" card; **medical-certificate checklist** with signature/fee/stamp steps; AI assistant |
| 6 · Payment & pharmacy | Itemized bill, where/how to pay, kiosk steps, **international payment guidance (Counter 5)**, pharmacy-ready alert with directions |
| 7 · After the visit | "Visit complete" confirmation, **printable summary** (diagnosis, medication schedule, follow-up), star feedback |
| Accessibility | **Two non-smartphone device modes: 🖥️ Kiosk mode** (hospital tablet/touchscreen — welcome screen, big touch targets, call-for-assistance, self-resetting) **and 📺 TV display** (bilingual queue signage); plus bilingual throughout, three text sizes, easy view, read aloud, turn alert, staff cards, step-free routes, keyboard and screen-reader support. Research and gaps: [`ACCESSIBILITY.md`](ACCESSIBILITY.md) |

## Project structure

```
prototype/
├── index.html          # screens, SVG floor plans, body diagram, overlays
├── css/styles.css      # wayfinding design system (zone colours, signs, ticket)
├── signs.html          # printable wall signs with QR codes (made by tools/make-signs.sh)
├── signs/              # the QR code images
├── sw.js               # queue notifications (no caching)
├── audio/nan/          # Taiwanese recordings shipped with the site
├── fonts/              # Atkinson Hyperlegible Next (SIL OFL 1.1)
├── js/
│   ├── icons.js        # line-icon set
│   ├── i18n.js         # EN / 繁中 strings + helpers
│   ├── data.js         # journey config: rooms, routes, map graph, bills, meds, checklists
│   ├── access.js       # preferences, help cards, turn alert, keyboard & dialogs
│   ├── taigi.js        # Taiwanese call recordings
│   ├── kiosk.js        # inactivity reset, voice guide
│   ├── usertest.js     # usability test mode
│   └── app.js          # state machine, rendering, queue sim, demo driver, assistant
└── img/                # photos (Pexels, free license)
```

All hospital-side events are simulated by the **Demo panel** — in production these
would be pushed from a hospital HIS / **Firebase Realtime Database** channel
(the panel buttons are exactly the DB writes a real backend would make).

## Where the real integrations plug in

- **Firebase Realtime Database** — replace `demoStep()` writes with DB listeners;
  the queue board and next-action card already render from a single state object.
- **Mappedin** — swap the schematic SVG floor plans in `index.html` for Mappedin
  venue maps; the route highlighting logic (`ROUTES` in `data.js`) maps 1:1 to
  Mappedin directions.
- **AI assistant** — `asstAnswer()` in `app.js` currently returns pre-written
  answers; point it at an LLM API to answer free-form procedure/direction
  questions (with a hospital-approved knowledge base).

## Deployment

- **GitHub Pages (current):** pushing to `main` auto-deploys `prototype/` via
  `.github/workflows/pages.yml`. The QR codes in `prototype/signs/` contain this site's address.
- **Vercel (alternative):** it's a plain static site —
  `cd prototype && npx vercel --prod`.

## Credits

Prototype photos from [Pexels](https://www.pexels.com) (free license): waiting
room, corridor, care, pharmacy, hallway imagery. Typeface: Atkinson
Hyperlegible Next, SIL Open Font License (`prototype/fonts/OFL.txt`).
