#!/usr/bin/env python3
"""Generate the story-cut narration with Kokoro on GPU; write wavs + durations.json"""
import os, json, torch, soundfile, subprocess

V2 = '/tmp/opencode/video2'
NARR = f'{V2}/narr'

TEXTS = {
  'n01': "It's Alex's first hospital visit in Taiwan, and every sign is in a language he can't read.",
  'n02': "Where to go. What to bring. What happens next.",
  'n03': "This is the Hospital Visit Companion.",
  'n04': "Before leaving home: the appointment, the right entrance, and what to bring — in English, or Traditional Chinese.",
  'n05': "One Q R code at the entrance, and the check-in form is already in his language.",
  'n06': "Staff verify his documents while he waits — no standing in line at the counter.",
  'n07': "His number. Now serving. How many people are ahead — and a voice call when his turn is close.",
  'n08': "No phone? The same numbers appear on the waiting-room TV — speaking both languages.",
  'n09': "When his turn comes: exactly where to go, what to bring, and the way there — with a step-free option.",
  'n10': "In the consultation room, one tap says what words can't.",
  'n11': "And questions get instant answers, from the A I visit assistant.",
  'n12': "Every fee explained. Where to pay. And a counter for international cards.",
  'n13': "The visit ends with instructions he can actually understand.",
  'n14': "The same journey runs on the hospital's own kiosk — for elderly patients who arrive alone.",
  'n15': "One journey. Every device. Every patient.",
}

def dur(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                        '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(r.stdout.strip())

from kokoro import KModel, KPipeline
model = KModel(repo_id='hexgrad/Kokoro-82M').to('cuda').eval()
pipe = KPipeline(lang_code='a', model=model)

durations = {}
for name, text in TEXTS.items():
    out = f'{NARR}/{name}.wav'
    gen = pipe(text, voice='af_heart', speed=1.0)
    audio = torch.cat([a for _, _, a in gen])
    soundfile.write(out, audio.cpu().numpy(), 24000)
    durations[name] = dur(out)
    print(f'{name}: {durations[name]:.1f}s')

with open(f'{V2}/durations.json', 'w') as f:
    json.dump(durations, f, indent=1)
print('wrote durations.json')
