#!/usr/bin/env python3
"""Assemble the story-cut demo video from the CDP screencast + narration."""
import json, os, subprocess, sys

V2 = '/tmp/opencode/video2'
IMG = '/home/lam/Documents/ergonomics_term_project/prototype/img'
FRAMES = f'{V2}/frames'
NARR = f'{V2}/narr'
CLIPS = f'{V2}/clips'
os.makedirs(CLIPS, exist_ok=True)
rec = json.load(open(f'{V2}/record.json'))
dur = json.load(open(f'{V2}/durations.json'))
marks = {name: t for name, t in rec['marks']}
END = rec['end']
FPS = rec['fps']

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr[-1200:]); sys.exit('ffmpeg failed: ' + ' '.join(cmd[:6]))

def ffprobe_dur(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                        '-of', 'csv=p=0', path], capture_output=True, text=True)
    return float(r.stdout.strip())

ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
       '-c:a', 'aac', '-b:a', '160k', '-ar', '48000']

# ---------- 1. raw recording ----------
print('— encoding raw recording at', round(FPS, 2), 'fps')
RAW = f'{V2}/raw.mp4'
if not os.path.exists(RAW):
    run(['ffmpeg', '-y', '-v', 'error', '-framerate', f'{FPS:.3f}',
         '-i', f'{FRAMES}/f%06d.jpg', '-c:v', 'libx264', '-preset', 'veryfast',
         '-crf', '19', '-g', '30', '-pix_fmt', 'yuv420p', RAW])
print('   raw:', round(ffprobe_dur(RAW), 1), 's')

GRADE = ("eq=saturation=0.88:contrast=1.07,"
         "curves=blue='0/0.05 0.5/0.53 1/0.96',"
         "vignette=PI/4.6,noise=alls=5:allf=t+u,"
         "crop=1920:804:0:138,pad=1920:1080:0:138:color=black")

def kenburns(png, secs, grade=False, zoom=0.12):
    frames = int(secs * 30)
    vf = (f"scale=2880:1620,"
          f"zoompan=z='min(1.0+{zoom}*on/{frames},1.0+{zoom})':"
          f"x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d={frames}:s=1920x1080:fps=30,"
          f"format=yuv420p")
    if grade:
        vf += ',' + GRADE
    return vf

def photo_clip(src, png, secs, grade=False, zoom=0.12):
    out = f'{CLIPS}/{src}.mp4'
    run(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-framerate', '30',
         '-t', str(secs), '-i', png, '-f', 'lavfi', '-t', str(secs),
         '-i', 'anoisesrc=color=pink:amplitude=0.006',
         '-filter_complex',
         f"[0:v]{kenburns(png, secs, grade, zoom)}[v];"
         f"[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.35[a]",
         '-map', '[v]', '-map', '[a]', '-t', str(secs)] + ENC + [out])
    return out

def card_clip(name, narr, secs, fade_out=True):
    png = f'{V2}/{name}.png'
    out = f'{CLIPS}/{name}.mp4'
    frames = int(secs * 30)
    vf = (f"scale=2880:1620,"
          f"zoompan=z='min(1.0+0.10*on/{frames},1.10)':"
          f"x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d={frames}:s=1920x1080:fps=30,"
          f"fade=t=in:st=0:d=0.30" + (f",fade=t=out:st={max(0, secs-0.4)}:d=0.40" if fade_out else '') +
          ",format=yuv420p")
    run(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-framerate', '30',
         '-t', str(secs), '-i', png, '-i', f'{NARR}/{narr}.wav',
         '-filter_complex',
         f"[0:v]{vf}[v];[1:a]aresample=48000,aformat=channel_layouts=stereo,apad[a]",
         '-map', '[v]', '-map', '[a]', '-t', str(secs)] + ENC + [out])
    return out

def live_clip(name, narr, start, target, skip=0.0):
    out = f'{CLIPS}/{name}.mp4'
    start += skip
    vf = "fps=30,format=yuv420p,fade=t=in:st=0:d=0.25"
    run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{start:.2f}', '-i', RAW,
         '-i', f'{NARR}/{narr}.wav',
         '-filter_complex',
         f"[0:v]tpad=stop_mode=clone:stop_duration={target + 5},{vf},"
         f"trim=duration={target:.2f},setpts=PTS-STARTPTS[v];"
         f"[1:a]aresample=48000,aformat=channel_layouts=stereo,apad[a]",
         '-map', '[v]', '-map', '[a]', '-t', f'{target:.2f}'] + ENC + [out])
    return out

# ---------- 2. cinematic hook (photos) + narration n01 ----------
print('— hook')
h1 = photo_clip('hook1', f'{IMG}/corridor.jpg', 4.3, grade=True, zoom=0.14)
h2 = photo_clip('hook2', f'{IMG}/care.jpg', 4.4, grade=True, zoom=0.10)
HOOK = f'{CLIPS}/00hook.mp4'
run(['ffmpeg', '-y', '-v', 'error', '-i', h1, '-i', h2, '-i', f'{NARR}/n01.wav',
     '-filter_complex',
     "[0:v][1:v]xfade=transition=fade:duration=1.0:offset=3.3[v];"
     "[2:a]aresample=48000,aformat=channel_layouts=stereo,apad[a]",
     '-map', '[v]', '-map', '[a]', '-t', str(dur['n01'] + 0.9)] + ENC + [HOOK])

# ---------- 3. cards ----------
print('— cards')
card_clip('problem', 'n02', dur['n02'] + 0.9)
card_clip('title', 'n03', dur['n03'] + 1.0, fade_out=False)
card_clip('outro', 'n15', dur['n15'] + 1.4)

# ---------- 4. live segments ----------
print('— live segments')
ORDER = [('home', 'n04'), ('form', 'n05'), ('verify', 'n06'), ('queue', 'n07'),
         ('tv', 'n08'), ('route', 'n09'), ('body', 'n10'), ('asst', 'n11'),
         ('bill', 'n12'), ('summary', 'n13')]
NEXT = {'home': 'form', 'form': 'verify', 'verify': 'queue', 'queue': 'tv',
        'tv': 'route', 'route': 'body', 'body': 'asst', 'asst': 'bill',
        'bill': 'summary', 'summary': 'kiosk'}
for seg, narr in ORDER:
    start = marks[seg]
    end = marks[NEXT[seg]] if NEXT[seg] in marks else END
    target = dur[narr] + 0.8
    print(f'   {seg}: {end-start:.1f}s slice -> {target:.1f}s')
    live_clip(seg, narr, start, target)

# ---------- 5. kiosk beat: elderly photo -> kiosk recording ----------
print('— kiosk beat')
el = photo_clip('elderly', f'{V2}/elderly.jpg', 2.9, grade=True, zoom=0.16)
KSEG = f'{CLIPS}/kioskseg.mp4'
k_start = marks['kiosk'] + 2.4
k_target = dur['n14'] + 0.9 - 2.9 + 0.5  # after xfade overlaps
run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{k_start:.2f}', '-i', RAW,
     '-filter_complex',
     f"[0:v]tpad=stop_mode=clone:stop_duration=10,fps=30,format=yuv420p,"
     f"trim=duration={k_target:.2f},setpts=PTS-STARTPTS[v]",
     '-map', '[v]', '-t', f'{k_target:.2f}', '-c:v', 'libx264', '-preset',
     'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', KSEG])
KIOSK = f'{CLIPS}/kioskbeat.mp4'
run(['ffmpeg', '-y', '-v', 'error', '-i', el, '-i', KSEG, '-i', f'{NARR}/n14.wav',
     '-filter_complex',
     "[0:v][1:v]xfade=transition=fade:duration=0.5:offset=2.4[v];"
     "[2:a]aresample=48000,aformat=channel_layouts=stereo,apad[a]",
     '-map', '[v]', '-map', '[a]', '-t', str(dur['n14'] + 0.9)] + ENC + [KIOSK])

# ---------- 6. concat + loudnorm ----------
print('— final concat')
FINAL = f'{V2}/demo2.mp4'
seq = ['00hook', 'problem', 'title', 'home', 'form', 'verify', 'queue', 'tv',
       'route', 'body', 'asst', 'bill', 'summary', 'kioskbeat', 'outro']
with open(f'{V2}/concat.txt', 'w') as f:
    for s in seq:
        f.write(f"file '{CLIPS}/{s}.mp4'\n")
run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0',
     '-i', f'{V2}/concat.txt', '-c', 'copy', f'{V2}/tmp.mp4'])
run(['ffmpeg', '-y', '-v', 'error', '-i', f'{V2}/tmp.mp4',
     '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'copy',
     '-movflags', '+faststart', FINAL])
total = ffprobe_dur(FINAL)
print(f'FINAL: {FINAL} — {total:.1f}s, {os.path.getsize(FINAL)/1e6:.1f} MB')
