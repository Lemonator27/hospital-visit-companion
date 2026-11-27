# Video project (HyperFrames) — the editable source of `demo-video.mp4`

This is a real [HyperFrames](https://github.com/heygen-com/hyperframes) project
(HTML rendered deterministically to MP4 via headless Chrome + FFmpeg) — the
third generation of the demo video, replacing the raw-ffmpeg cut.

```
demo-video.mp4      ← rendered output (88.6s, 1080p30, narration-only mix)
index.html          ← root composition: 15 narration clips (voice lane),
                      11 real-footage trims of the screen recording (data-media-start),
                      6 scene hosts, 1 captions track spanning the film
compositions/
  hook.html         ← 2 cinematic photo plates, Ken Burns, crossfade
  problem.html      ← 3 bilingual kinetic questions + dip-cut exit
  title.html        ← mark fill-rise + per-word blur-in wordmark
  kioskintro.html   ← elderly-patient plate, blur-swap into kiosk footage
  endcard.html      ← mark landing, per-word claim, CTA pill with glow
  captions.html     ← 16 bilingual caption groups timed to the narration
SPEC.md             ← the film's spec (numbers, not adjectives)
```

**Assets are not committed** (raw.mp4 ≈ 40MB, narration wavs, Noto Sans TC
woff2 subsets, photos). Regenerate them with the scripts in
[`../video-scripts/`](../video-scripts/): `screencast.py` captures `raw.mp4`
from the live app, `narr_gen.py` produces the Kokoro (GPU) narration, and the
Noto Sans TC subsets come from `assets/fonts/tc.css` (localized via
Google Fonts css2). Then:

```bash
cp <regenerated assets> assets/
npx hyperframes check    # 0 errors expected
npx hyperframes render   # ~52s on an RTX 4060 (hardware capture)
```

Timeline: hook 0–7.3 · problem 7.3–11.3 · title 11.3–15.2 · journey footage
15.2–76.5 (home, form, verify, queue, TV, route, body, assistant, bill,
summary) · kiosk 76.5–83.4 · end card 83.4–88.6.
