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
# option A: just open it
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
   - **EN / 繁中** toggle and **A+** (larger text) in the top bar
   - **🖥️ Kiosk chip** — switches the whole app into hospital-tablet mode: a
     welcome screen ("Start check-in 開始報到"), oversized touch buttons, and a
     permanent **🧑‍⚕️ call-for-assistance** button — the device returns itself
     to the welcome screen when the patient taps **Finish**
   - **Next-action card → Show directions / ♿ Step-free route** — animated
     routes on two schematic floor plans
   - **📺 Waiting-room TV view** — what patients *without* a smartphone see;
     the display cycles EN ↔ 繁中 every 5 s like real hospital signage
   - **💬 Visit assistant** (bottom-left) — rule-based chat, LLM-ready
   - **Print summary** on the final screen
4. **↺ Reset demo** to start over.

## Feature coverage (maps to FEATURES.md phases)

| Phase | In this prototype |
| :-- | :-- |
| 1 · Before the visit | Bilingual appointment card (hospital, dept, date, entrance) + document checklist + QR code |
| 2 · Check-in & registration | QR-entry 3-step form (details → visit info → review) with examples, dropdowns, edit buttons; status pills *Form submitted → Under review → Checked in*; "Help me check in" assisted option |
| 3 · Waiting & queue | Hospital-style queue board (your number / now serving / ahead / estimate), approaching-notification, **voice call announcement** (speech synthesis), and the **waiting-room TV display** alternative that cycles EN ↔ 繁中 |
| 4 · Finding the next destination | Live 7-stage tracker; **next-action card** with destination, floor, what to bring; animated floor-plan routes with **standard / step-free** toggle and landmark steps matching physical signage |
| 5 · Communicating & requesting help | Tappable **body diagram** + symptom sentence builder with a full-screen "Show to staff" card; **medical-certificate checklist** with signature/fee/stamp steps; AI assistant |
| 6 · Payment & pharmacy | Itemized bill, where/how to pay, kiosk steps, **international payment guidance (Counter 5)**, pharmacy-ready alert with directions |
| 7 · After the visit | "Visit complete" confirmation, **printable summary** (diagnosis, medication schedule, follow-up), star feedback |
| Accessibility | **Two non-smartphone device modes: 🖥️ Kiosk mode** (hospital tablet/touchscreen — welcome screen, big touch targets, call-for-assistance, self-resetting) **and 📺 TV display** (bilingual cycling queue signage); plus bilingual throughout, A+ text mode, voice announcements, step-free routes |

## Project structure

```
prototype/
├── index.html          # screens, SVG floor plans, body diagram, overlays
├── css/styles.css      # clinical signage design system
├── js/
│   ├── i18n.js         # EN / 繁中 strings + helpers
│   ├── data.js         # journey config: rooms, routes, bills, meds, checklists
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
  `.github/workflows/pages.yml`.
- **Vercel (alternative):** it's a plain static site —
  `cd prototype && npx vercel --prod`.

## Credits

Prototype photos from [Pexels](https://www.pexels.com) (free license): waiting
room, corridor, care, pharmacy, hallway imagery.
