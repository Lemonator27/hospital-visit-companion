#!/usr/bin/env python3
"""Record the real app at full motion via CDP Page.startScreencast (headless).
Drives the story with visible tap ripples + typing; logs segment markers."""
import json, os, time, base64, subprocess, threading, sys, urllib.request
from websocket import create_connection

V2 = '/tmp/opencode/video2'
APP = 'file:///home/lam/Documents/ergonomics_term_project/prototype/index.html'
CARDS = {
    'problem': 'file:///tmp/opencode/video2/problem.html',
    'title':   'file:///tmp/opencode/video/title.html',
    'outro':   'file:///tmp/opencode/video/outro.html',
}
FRAMES = f'{V2}/frames'
PROFILE = f'{V2}/profile'
os.makedirs(FRAMES, exist_ok=True)
for f in os.listdir(FRAMES):
    os.remove(os.path.join(FRAMES, f))

durations = json.load(open(f'{V2}/durations.json'))

proc = subprocess.Popen(['chromium', '--headless=new', '--no-sandbox', '--hide-scrollbars',
                         '--remote-debugging-port=9223', '--user-data-dir=' + PROFILE,
                         '--window-size=1920,1080', 'about:blank'],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

ws_url = None
for _ in range(60):
    try:
        with urllib.request.urlopen('http://127.0.0.1:9223/json', timeout=2) as r:
            targets = json.loads(r.read().decode())
        pages = [t for t in targets if t['type'] == 'page']
        if pages:
            ws_url = pages[0]['webSocketDebuggerUrl']
            break
    except Exception:
        pass
    time.sleep(0.3)
if not ws_url:
    proc.terminate(); sys.exit('devtools not reachable')

ws = create_connection(ws_url, timeout=60)
send_lock = threading.Lock()
cond = threading.Condition()
results = {}
T0 = None
frame_times = []
marks = []
running = True

def raw_send(obj):
    with send_lock:
        ws.send(json.dumps(obj))

_id = [0]
def next_id():
    with send_lock:
        _id[0] += 1
        return _id[0]

def call(method, params, timeout=30):
    mid = next_id()
    raw_send({'id': mid, 'method': method, 'params': params})
    end = time.time() + timeout
    with cond:
        while mid not in results:
            if not cond.wait(end - time.time() if end > time.time() else 0):
                raise TimeoutError(method)
        r = results.pop(mid)
    if 'error' in r:
        raise RuntimeError(r['error'])
    return r.get('result', {})

def recv_loop():
    global running, T0
    while running:
        try:
            raw = ws.recv()
        except Exception:
            break
        msg = json.loads(raw)
        if 'id' in msg:
            with cond:
                results[msg['id']] = msg
                cond.notify_all()
        elif msg.get('method') == 'Page.screencastFrame':
            p = msg['params']
            t = time.monotonic()
            if T0 is None:
                T0 = t
            n = len(frame_times)
            with open(f'{FRAMES}/f{n:06d}.jpg', 'wb') as f:
                f.write(base64.b64decode(p['data']))
            frame_times.append(t - T0)
            raw_send({'id': next_id(), 'method': 'Page.screencastFrameAck',
                      'params': {'sessionId': p['sessionId']}})

threading.Thread(target=recv_loop, daemon=True).start()

def ev(expression, timeout=30):
    r = call('Runtime.evaluate', {'expression': expression, 'awaitPromise': True,
                                  'returnByValue': True}, timeout)
    if r.get('exceptionDetails'):
        raise RuntimeError('JS error: ' + json.dumps(r['exceptionDetails'])[:300])
    return r

def navigate(url):
    call('Page.enable', {})
    call('Emulation.setDeviceMetricsOverride',
         {'width': 1920, 'height': 1080, 'deviceScaleFactor': 1, 'mobile': False})
    call('Page.navigate', {'url': url})
    for _ in range(40):
        try:
            r = ev('document.readyState', 5)
            if r.get('result', {}).get('value') == 'complete':
                break
        except Exception:
            pass
        time.sleep(0.25)

# ---------- 1. capture the static cards ----------
for name, url in CARDS.items():
    navigate(url)
    time.sleep(0.6)
    shot = call('Page.captureScreenshot', {'format': 'png'})
    with open(f'{V2}/{name}.png', 'wb') as f:
        f.write(base64.b64decode(shot['data']))
    print('card:', name)

# ---------- 2. open the app ----------
navigate(APP)
time.sleep(0.8)

INJECT = r"""(function(){
  var st = document.createElement('style');
  st.textContent = 'html{font-size:20px} .screen{max-width:1240px}'
    + ' ::-webkit-scrollbar{width:0;height:0}'
    + ' .topbar .logo{animation:shimmer 2.2s ease-in-out infinite}'
    + ' @keyframes shimmer{0%,100%{filter:brightness(1)}50%{filter:brightness(1.04)}}'
    + ' .tapfx{position:fixed;width:16px;height:16px;border-radius:50%;background:rgba(37,99,235,.9);'
    + 'box-shadow:0 0 0 8px rgba(37,99,235,.22);transform:translate(-50%,-50%);z-index:9999;'
    + 'pointer-events:none;transition:transform .5s ease,opacity .5s ease}';
  document.head.appendChild(st);
  window.__do = function(el){
    return new Promise(function(resolve){
      var r0 = el.getBoundingClientRect();
      var off = r0.top < 0 || r0.bottom > window.innerHeight;
      el.scrollIntoView({block:'center', behavior:'smooth'});
      setTimeout(function(){
        var r = el.getBoundingClientRect();
        var x = r.left + r.width/2, y = r.top + r.height/2;
        var d = document.createElement('div'); d.className='tapfx';
        d.style.left = x+'px'; d.style.top = y+'px';
        document.body.appendChild(d);
        requestAnimationFrame(function(){
          d.style.transform='translate(-50%,-50%) scale(3)';
          d.style.opacity='0';
        });
        setTimeout(function(){ d.remove(); }, 600);
        if (el.click) { el.click(); }
        else { el.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, view:window})); }
        setTimeout(function(){ resolve('ok'); }, 150);
      }, off ? 400 : 50);
    });
  };
  window.tap  = function(sel){ var e=document.querySelector(sel); return e?window.__do(e):'MISS:'+sel; };
  window.tapN = function(sel,i){ var e=document.querySelectorAll(sel)[i]; return e?window.__do(e):'MISS:'+sel; };
  return 'injected';
})()"""
ev(INJECT)
ev("document.getElementById('asst-fab').style.display='none'")
ev("document.getElementById('demo-panel').hidden=true")
print('app ready')

# ---------- 3. start screencast ----------
call('Page.startScreencast', {'format': 'jpeg', 'quality': 88, 'maxWidth': 1920,
                              'maxHeight': 1080, 'everyFrame': True})
time.sleep(0.8)
T0 = time.monotonic()

def mark(name):
    marks.append((name, time.monotonic() - T0))
    print(f'>>> {name} @{marks[-1][1]:.1f}s')

def hold(name, extra=0.9):
    t = time.monotonic() - T0
    target = durations[name] + extra
    rem = target - (t - marks[-1][1])
    if rem > 0:
        time.sleep(rem)

def tap(sel, wait=0.55):
    ev(f"window.tap({json.dumps(sel)})")
    time.sleep(wait)

def tapN(sel, i, wait=0.55):
    ev(f"window.tapN({json.dumps(sel)}, {i})")
    time.sleep(wait)

def type_into(sel, text, cps=13):
    ev(f"var i=document.querySelector({json.dumps(sel)}); i.focus(); i.value=''; i.dispatchEvent(new Event('input'));")
    time.sleep(0.25)
    import json as _j
    for i in range(1, len(text) + 1):
        ev(f"var e=document.querySelector({json.dumps(sel)}); e.value={_j.dumps(text[:i])}; e.dispatchEvent(new Event('input'));")
        time.sleep(1.0 / cps)

# ---------- the story ----------
time.sleep(1.2)

mark('home')
ev("window.scrollTo({top:260,behavior:'smooth'})")
time.sleep(durations['n04'] * 0.45)
ev("window.scrollTo({top:0,behavior:'smooth'})")
hold('n04', extra=1.2)

mark('form')
tap("[data-action='start']", 0.7)
ev("var e=document.querySelector('[data-fv=\"name\"]'); e.value=''; e.dispatchEvent(new Event('input'));")
time.sleep(0.2)
type_into('[data-fv="name"]', 'ALEX CHEN')
tap("[data-action='form-next']", 0.8)
tap("[data-action='form-next']", 0.8)
tap("#form-consent", 0.5)
tap("[data-action='form-submit']", 0.9)
hold('n05', extra=0.8)

mark('verify')
tap("[data-action='demo-open']", 0.5)
tap("[data-action='demo-step'][data-id='verify']", 0.9)
ev("document.querySelector('.queue-card').scrollIntoView({block:'center',behavior:'smooth'})")
hold('n06', extra=0.8)

mark('queue')
for _ in range(5):
    tap("[data-action='demo-step'][data-id='q']", 0.85)
hold('n07', extra=0.7)

mark('tv')
tap("[data-action='tv-open']", 0.5)
time.sleep(durations['n08'] + 0.7)   # captures the EN -> zh cycle
tap("[data-action='tv-close']", 0.4)

mark('route')
ev("document.getElementById('demo-panel').hidden=true")
ev("demoStep('call')")
time.sleep(0.8)
tap(".na [data-action='showdir']", 1.0)
ev("document.getElementById('map-f1').scrollIntoView({block:'start'}); window.scrollBy(0,-230)")
time.sleep(durations['n09'] * 0.62)
tap("[data-action='map-mode'][data-mode='free']", 0.5)
hold('n09', extra=0.9)

mark('body')
tap("[data-action='nav-track']", 0.5)
tap(".quick [data-action='nav-comm']", 0.6)
tap("[data-region='abdomen']", 0.7)
tap("[data-action='showstaff']", 1.1)
tap("[data-action='staff-close']", 0.4)
hold('n10', extra=0.9)

mark('asst')
ev("document.getElementById('asst-fab').style.display='block'")
tap("[data-action='asst-open']", 0.5)
tapN("[data-action='asst-quick']", 2, 1.4)
tap("[data-action='asst-close']", 0.4)
ev("document.getElementById('asst-fab').style.display='none'")
hold('n11', extra=0.9)

mark('bill')
ev("demoStep('consult')")
ev("demoStep('test')")
time.sleep(0.5)
ev("demoStep('bill')")
time.sleep(0.5)
tap("[data-action='nav-pay']", 0.7)
ev("window.scrollTo({top:300,behavior:'smooth'})")
hold('n12', extra=0.9)

mark('summary')
tap("[data-action='nav-track']", 0.4)
ev("demoStep('pay'); demoStep('med'); demoStep('collect');")
time.sleep(1.0)
ev("window.scrollTo({top:240,behavior:'smooth'})")
hold('n13', extra=0.9)

mark('kiosk')
tap("#btn-kiosk", 0.8)
time.sleep(2.2)
tap("[data-action='kiosk-start']", 0.8)
time.sleep(2.2)

end = time.monotonic() - T0
call('Page.stopScreencast', {})
time.sleep(0.3)
running = False
proc.terminate()

json.dump({'marks': marks, 'end': end,
           'frames': len(frame_times),
           'fps': len(frame_times) / max(0.001, frame_times[-1] - frame_times[0])},
          open(f'{V2}/record.json', 'w'), indent=1)
print(f'captured {len(frame_times)} frames over {end:.1f}s (~{len(frame_times)/end:.1f} fps)')
