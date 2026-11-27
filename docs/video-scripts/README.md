# Demo video pipeline

The `demo-video.mp4` at the repo root was produced with these three scripts,
in this order. They document the exact production pipeline (reproducible on
any machine with a CUDA GPU + ffmpeg + a headless Chromium).

1. `narr_gen.py` — story-driven English narration via **Kokoro-82M** neural
   TTS running locally on the GPU (voice `af_heart`), one WAV per scene,
   plus `durations.json` used to pace the recording.
2. `screencast.py` — captures the **real app at full motion** using the
   Chrome DevTools Protocol screencast stream (`Page.startScreencast`, ~46fps
   JPEG frames over WebSocket) while a script drives the whole patient
   journey with visible tap ripples and typing. Also screenshots the static
   title/problem/outro cards. Writes frames + segment markers.
3. `assemble.py` — encodes the raw frames, slices each journey segment at
   the logged markers, muxes the narration, adds a cinematic photo hook
   (teal grade + film grain + letterbox), the elderly→kiosk beat, card
   interstitials, then concatenates and loudness-normalizes the final cut.

Requirements: `uv`, a CUDA GPU (or edit the scripts to run Kokoro on CPU —
an 82M model is near-realtime even on CPU), `ffmpeg`, `chromium`,
`websocket-client`, `kokoro`, `soundfile`, `misaki[en]` + the
`en_core_web_sm` spaCy model.

Story cut (~87s): hook → problem → title → the journey (home, check-in,
verification, queue, waiting-room TV, directions, communication aid, AI
assistant, payment, summary) → kiosk beat → outro.
