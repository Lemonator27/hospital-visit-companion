# Usability test plan · 易用性測試計畫

**Questions.** Can older and disabled patients complete the main hospital-visit
tasks? Does *Easy view* help?

## Participants

- At least 5 adults aged 65 or over.
- If possible, 2–3 people each with low vision, hearing loss and limited hand
  movement, and some who prefer Taiwanese.
- A group this small finds problems. It does not support statistical claims.

## Before the first session

- Check whether the course or school requires ethics approval.
- Use only the demo data. Do not enter anyone's real name or ID.
- Label results with a code (P01, P02…), never a name.
- Pilot the whole session once with a teammate.

**Consent (read aloud).** "We are testing the app, not you. You can stop at any
time without giving a reason. We record times, taps and what you say. We do not
record your name."

「我們測試的是這個系統，不是您。您可以隨時停止，不需要說明原因。我們會記錄
時間、點按次數和您說的話，不會記錄您的姓名。」*(Needs native review.)*

## Setup

1. From the repository: `python3 -m http.server 8080 --directory prototype`
2. On the test device open `http://localhost:8080/#test` (for a second device,
   use the deployed site with `#test` added).
3. Set the language and view with the **Aa** button, then enter the code.
4. Each participant uses both *Standard* and *Easy view*. Odd codes start with
   Standard, even codes with Easy, to balance learning effects. Use a new code
   suffix per view, for example `P01-S` and `P01-E`.

Results stay in that browser until you press **Download CSV**. Download after
each session.

## Tasks

The app prepares each task, starts the clock and detects success.

| # | Instruction shown | Success is detected when |
| :-- | :-- | :-- |
| 1 | Check in for your appointment. | The form is submitted |
| 2 | Find the way to Room 205 without using stairs. | The step-free map to Room 205 is open |
| 3 | Let a staff member know that you cannot hear well. | The hearing card is on screen |
| 4 | Make the writing bigger. | A larger text size is chosen |
| 5 | Find out how much you have to pay. | The bill screen is open |
| 6 | You are in the main lobby. Find the way to the toilet. | The route to the toilet is open (starts as if the lobby sign was scanned) |

Press **Done** if the participant clearly succeeded another way (for task 5,
saying the correct amount, NT$260). Press **Give up** after 2 minutes, or when
they ask.

Before any session, also scan one printed wall sign (`prototype/signs.html`)
with the phone you will test on, to confirm the code opens the app.

## During the session

Read the instruction aloud if asked. Do not point or explain. Note hesitations,
wrong turns and comments.

| Code | Task | What happened | Quote | Severity (1 cosmetic – 4 blocks the task) |
| :-- | :-- | :-- | :-- | :-- |
|  |  |  |  |  |

## Measures

| Measure | Source |
| :-- | :-- |
| Outcome (`success`, `done-by-moderator`, `gave-up`) | CSV |
| Time on task, seconds | CSV |
| Taps, and taps that hit nothing (`missed_taps`) | CSV |
| Problems and severity | Observation sheet |
| Perceived usability | System Usability Scale, after each view |

## System Usability Scale

Brooke (1996). Rate each from 1 (strongly disagree) to 5 (strongly agree).
For Chinese-speaking participants use a **published Traditional Chinese
translation** and cite it; do not translate it yourself.

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

Score: odd items `rating − 1`, even items `5 − rating`; add the ten values and
multiply by 2.5 (0–100).

## Reporting

For each task and view: how many succeeded out of how many, median time, missed
taps as a share of taps, and the problems ranked by severity. State the sample
size beside every number.
