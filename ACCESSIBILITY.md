# Accessibility for older and disabled patients · 高齡與身心障礙病人無障礙設計

What the research says, what we changed in the prototype, and what is still
untested. Research and automated checks: November 2026.

**This is not a conformance claim.** No older or disabled person has tried the
prototype yet. That is the most important gap; a test plan and measuring tool are
ready in [`docs/usability-test.md`](docs/usability-test.md).

## 1. Evidence and the decisions it led to

| Need | Evidence | What the prototype does |
| :-- | :-- | :-- |
| **Reading small text** | A review of 12 studies found older adults generally prefer larger text on phones, but bigger is not always better [3]. | Base text raised and now follows the browser's own size setting. Three sizes (Standard / Large / Largest). Smallest text measured: 15 px. |
| **Low contrast sensitivity** | WCAG AAA asks for 7:1 for normal text [1, 1.4.6]. | Text colours darkened to meet 7:1. |
| **Tapping accurately** | A W3C research summary relays recommendations of at least 11.43 mm buttons and 3.17–12.7 mm spacing for older users. Other studies it lists found about 20 mm better on larger touchscreens and for people with motor impairments [4]. WCAG's own thresholds are lower: 24 px (AA), 44 px (AAA) [1]. | Patient controls are at least 72 px (about 11.8 mm on a typical phone, our estimate) with about 19 px gaps; 84 px in Easy view and kiosk. On 320 px screens widths shrink, to no less than 56 px. Exceptions: body-diagram regions (a drop-down list does the same job), feedback stars (2 px apart) and the presenter's Demo button. |
| **Using a keyboard, switch or screen reader** | All functions must work from a keyboard; controls need a name, role and state [1, 2.1.1, 4.1.2]. | Body diagram regions are focusable, named buttons, plus a drop-down list. Pop-ups are real dialogs (Escape closes, focus returns). Screen changes move focus to the heading. |
| **Not missing the call** | Hearing a name called in a waiting room is a reported difficulty for patients with hearing loss; visual or tactile alerts are recommended [7, 8]. | A full-screen **Your turn** alert that stays until acknowledged, with vibration where the browser supports it (iPhone Safari does not [9]) and a repeat-aloud button. **Notify me** adds a system notification while the page is open in the background. |
| **Reading time** | Moving or blinking content longer than 5 s must be stoppable; time limits must be adjustable [1, 2.2.1, 2.2.2]. | Every animation ends within 5 s. One notification at a time, at least 8 s. The TV shows both languages at once instead of switching. |
| **Memory, attention, errors** | W3C cognitive guidance: avoid too much content, keep critical paths short, provide human help, design forms to prevent mistakes [2]. | Easy view hides secondary content. Required fields explain errors beside the field. |
| **Finding help** | Help should be in a consistent place [1, 3.2.6]; cognitive guidance asks for human help [2]. | **Help** is always in the bottom bar: staff cards first, assistant second. |
| **Speaking and being understood** | Most people aged 65+ in Taiwan mainly speak Taiwanese: **64.9% (Mandarin 27%)** in a paper citing the 2020 census [5], or **65.9% (Mandarin 28.5%)** in a search excerpt from the statistics office [6]. | Staff cards in large Chinese with English, including "I speak Taiwanese". Queue calls can play **Taiwanese recordings made by a speaker** (record in the app, or ship files in `prototype/audio/nan/`). **None are included yet**; without them calls use the device's Mandarin or English voice. |
| **Walking and stairs** | — | **Avoid stairs** makes the step-free route the default; a wheelchair request card. When a route changes floor, a plain sentence says whether it is by lift or escalator. |
| **Finding a place from where you stand** | An outpatient wayfinding web app study in India (41 surveyed, 54 testers) found 75.6% had never used indoor navigation, 56.1% asked staff or strangers, and QR scanning was the most requested feature (18 of 41). Of the 8 testers who had difficulty, 5 found its drop-down search "less intuitive". 6 of 9 older testers hesitated at first and were fine after being shown once [13]. | **Find a place**: a QR code on a wall sign opens the app with "You are here", then **big colour tiles** (no drop-down) lead to the toilet, desk, registration, waiting area, room, blood test, payment or pharmacy. Routes are computed from a small map graph, with a step-free option. Printable signs: `prototype/signs.html`. A person can also tap where they are. |
| **Shared kiosk** | US rules for operable parts give a reach range of about 380–1220 mm and require one-hand use [10]. Time limits need a warning of at least 20 s and a way to extend [1, 2.2.1]. | Language and text size also appear low on the welcome screen. *Finish* clears the previous patient's details and settings. After 2 minutes without input a 30 s warning appears; one tap keeps the session, as often as needed. |
| **Blind kiosk users** | Self-service machines are a known barrier for blind and low-vision people, and speech output is among the remedies under consideration in US rulemaking [11]. | **Voice guide**: three large buttons, or arrow keys and Enter, step through each screen and read it aloud. Personal details are not spoken. A real kiosk needs a headphone jack and keypad. |

## 2. Automated checks, before and after

"Before" is the redesigned prototype as it stood prior to the accessibility work.

| Check | Before | After |
| :-- | :-- | :-- |
| axe-core 4.10.3, WCAG A/AA and best-practice rules | 3 rule types failing (contrast, heading order, landmarks) | no violations |
| Text instances below 7:1, same 12 screens | 146 | 0 |
| Smallest text | 11.9 px | 15 px |
| Smallest patient control, 390 px wide | 44 px | 70 px or more (exceptions above) |
| Follows browser text-size setting | no | yes |
| Body regions reachable by keyboard | 0 of 9 | 9 of 9 |
| Escape closes pop-ups; dialog role | no | yes |
| Focus after changing screen | lost | on the heading |
| Animations that never stop | 4 | 0 |
| Empty required name accepted | yes | no |

The Find a place screens, the printed-sign page and the Help and Demo panels were also checked with axe-core (no violations), at 390 px and at 320 px with the largest text and Easy view.

Scripted behaviour checks cover the whole journey, keyboard use, the alert,
settings, no sideways scrolling at 320 and 390 px with the largest text,
background notification, recording and playing a clip (with a simulated
microphone), kiosk reset and voice guide, and the test mode's timing and CSV.
Automated tools find only some accessibility problems. They did not assess
floor-plan labels, text over the home photo, or whether wording is
understandable.

## 3. Still to do (needs people or hardware)

1. **Run the usability test** in [`docs/usability-test.md`](docs/usability-test.md).
2. **Record the Taiwanese calls** with a fluent speaker. Only the two demo
   sentences are supported; a real system must join numbers and rooms. Hakka is
   not supported.
3. **Native review** of the Chinese: [`docs/chinese-review.md`](docs/chinese-review.md).
4. **Real devices:** VoiceOver and TalkBack, Android vibration and
   notifications, iPhone speech, recording and notifications.
5. **Alerts when the app is closed or the phone is locked** need a push server or
   SMS. A loaner vibrating pager would cover patients without a phone.
6. **Kiosk hardware:** reach height, wheelchair knee space, headphone jack and
   keypad. The voice guide currently speaks through the loudspeaker and cannot
   take typed input.
7. **Printed signs on real walls:** the nine QR codes decode correctly from a
   browser screenshot, but nobody has scanned a printed one with a phone. Check
   print size, glare and mounting height (including for a seated person) with the
   hospital. The floor plan is a schematic, and its step text for the finder is
   generated from landmarks; a hospital would check each route on site.
8. **Taiwan's own web accessibility guidelines** (mandatory for public-sector
   sites, derived from WCAG 2.1 [12]) have not been checked item by item.

## Sources and how far to trust them

1. W3C, [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Wording of the criteria cited
   here was read on W3C pages.
2. W3C, [Making Content Usable for People with Cognitive and Learning
   Disabilities](https://www.w3.org/TR/coga-usable/), Working Group Note, 2021.
   Pattern names read directly; much of the body only in summary.
3. Hou, Anicetus & He (2022), [How to design font size for older adults: a
   systematic literature review](https://www.frontiersin.org/articles/10.3389/fpsyg.2022.931646/full),
   *Frontiers in Psychology* 13. Results read in summary.
4. W3C Mobile Accessibility Task Force, [research summary on target
   size](https://www.w3.org/WAI/GL/mobile-a11y-tf/wiki/Summary_of_Research_on_Touch/Pointer_Target_Size)
   (wiki, 2016). **11.43 mm is second-hand:** the original study (Jin, Plocher &
   Kiff, 2007) was not read (publisher requires a login), and another secondary
   source gave 19.05 mm.
5. [TaigiSpeech (arXiv 2603.21478)](https://arxiv.org/html/2603.21478v2), citing
   DGBAS, 2020 Population and Housing Census. Read directly.
6. DGBAS, [2020 census summary analysis](https://www.stat.gov.tw/public/Data/1112144316VT5YTOVB.pdf).
   **Search excerpt only**; the site refused automated reading, and the excerpt
   may come from this or its companion report. Open it and confirm the figure and
   page before citing. It differs by about one point from [5].
7. University of Cambridge (May 2025), [gaps in NHS care for deaf
   patients](https://www.cam.ac.uk/research/news/significant-gaps-in-nhs-care-for-patients-who-are-deaf-or-have-hearing-loss-study-finds):
   patients "fear missing their name being called"; recommends visual
   waiting-room alerts. Read directly.
8. [Primary-care study of patients with hearing
   loss](https://pmc.ncbi.nlm.nih.gov/articles/PMC8110317). **Search excerpt
   only**; automated reading was blocked.
9. [Can I use: Vibration API](https://caniuse.com/vibration). Read directly.
10. US Access Board, [ADA guide, operable parts and reach
    ranges](https://www.access-board.gov/ada/guides/chapter-3-operable-parts/)
    (15–48 in). A US rule for physical controls, used here as a design reference;
    it does not mention touchscreens and is not Taiwanese law.
11. US Access Board, [notice on self-service transaction
    machines](https://www.access-board.gov/news/2022/09/27/u-s-access-board-seeks-public-comment-on-accessibility-guidelines-for-self-service-transaction-machines/)
    (2022). **Search excerpt only.**
12. W3C WAI, [Taiwan accessibility
    policy](https://www.w3.org/WAI/policies/taiwan/): *Web Accessibility
    Guidelines (110.07)*, Ministry of Digital Affairs. Read directly.
13. Salins, Anandan, Ananda, Reshmi & Jathanna (2025), [Internet of Things-Based
    Wayfinding for Hospital Visitors](https://pmc.ncbi.nlm.nih.gov/articles/PMC12613019/),
    *Mayo Clinic Proceedings: Digital Health* 3(4):100293. Read directly, except
    the reference list. **How far it applies is limited:** one tertiary hospital in
    India; testers had a mean age of 38 and 83% held a bachelor's degree;
    visually impaired and illiterate people were excluded; time and stress
    results are self-reported; the "older users" finding rests on 9 people; the
    drop-down finding rests on 5. It says nothing about queues, check-in or
    kiosks. It supports the *approach* (QR entry, tap-to-choose, a lift prompt),
    not a claim that the approach works for older or disabled people.
