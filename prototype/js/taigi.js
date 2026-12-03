'use strict';
/* Spoken Taiwanese (台語) for queue calls. Browsers cannot be relied on for a
   Taiwanese voice, so these are recordings of a real speaker, made here
   (kept on this device) or shipped in audio/nan/. */

const TAIGI_PHRASES = [
  { id: 'soon', label: { en: 'Your turn is coming', zh: '快輪到您' }, script: '快要輪到您了，請注意叫號。' },
  { id: 'call', label: { en: 'Call A028 to Room 205', zh: '呼叫 A028 到 205 診間' }, script: 'A028 號，請到二樓 205 診間。' },
];
const TAIGI = {};      /* phrase id -> playable URL */
const TAIGI_OWN = {};  /* phrase id -> recording made on this device */
let TAIGI_PLAYING = null;
let TAIGI_REC = null;

function taigiStore(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('hvc-taigi', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('clips');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('clips', mode);
      const req = run(tx.objectStore('clips'));
      tx.oncomplete = () => { open.result.close(); resolve(req.result); };
      tx.onerror = () => reject(tx.error);
    };
  });
}
function taigiUse(id, blob) {
  if (TAIGI_OWN[id]) URL.revokeObjectURL(TAIGI[id]);
  if (blob) { TAIGI_OWN[id] = blob; TAIGI[id] = URL.createObjectURL(blob); return; }
  delete TAIGI_OWN[id];
  if (TAIGI_FILES[id]) TAIGI[id] = 'audio/nan/' + TAIGI_FILES[id]; else delete TAIGI[id];
}
async function loadTaigi() {
  TAIGI_PHRASES.forEach((p) => taigiUse(p.id, null));
  try {
    for (const p of TAIGI_PHRASES) {
      const blob = await taigiStore('readonly', (s) => s.get(p.id));
      if (blob) taigiUse(p.id, blob);
    }
  } catch (e) { /* storage blocked: bundled files still work */ }
}

const taigiReady = () => !!TAIGI.call;
function playTaigi(id) {
  if (!TAIGI[id]) return false;
  if (TAIGI_PLAYING) TAIGI_PLAYING.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  TAIGI_PLAYING = new Audio(TAIGI[id]);
  TAIGI_PLAYING.play().catch(() => {});
  return true;
}
/* queue announcement: the Taiwanese recording if the patient chose it, else the device voice */
function announce(id, text, force) {
  if ((SOUND || force) && ACCESS.taigi && playTaigi(id)) return;
  speak(text, force);
}

/* ---------- recorder (staff / presenter tool) ---------- */
function renderTaigi() {
  const recording = TAIGI_REC && TAIGI_REC.id;
  const b = (action, id, ic, label, off) => `<button class="btn ghost" data-action="${action}" data-id="${id}" ${off ? 'disabled' : ''}>${icon(ic)}${L(label)}</button>`;
  keepFocus(() => {
    $('#taigi-body').innerHTML = `
      <p class="sheet-lead">${L({ en: 'Ask someone who speaks Taiwanese to say each line in Taiwanese. Recordings stay on this device.', zh: '請會說台語的人用台語唸出每一句。錄音只存在這台裝置。' })}</p>
      ${TAIGI_PHRASES.map((p) => `<section class="clip">
        <h3>${L(p.label)}</h3>
        <p class="clip-script" lang="zh-TW">${p.script}</p>
        <p class="clip-state">${recording === p.id ? L({ en: 'Recording… press Stop when finished.', zh: '錄音中……說完請按停止。' })
    : TAIGI_OWN[p.id] ? L({ en: 'Recorded on this device', zh: '已在此裝置錄音' })
      : TAIGI[p.id] ? L({ en: 'Included with the app', zh: '隨系統提供' }) : L({ en: 'No recording yet', zh: '尚未錄音' })}</p>
        <div class="row">
          ${recording === p.id ? b('taigi-stop', p.id, 'stop', { en: 'Stop', zh: '停止' }) : b('taigi-record', p.id, 'mic', { en: 'Record', zh: '錄音' }, !!recording)}
          ${b('taigi-play', p.id, 'play', { en: 'Play', zh: '播放' }, !TAIGI[p.id] || !!recording)}
          ${b('taigi-download', p.id, 'arrow', { en: 'Download', zh: '下載' }, !TAIGI_OWN[p.id])}
          ${b('taigi-delete', p.id, 'close', { en: 'Delete', zh: '刪除' }, !TAIGI_OWN[p.id])}
        </div></section>`).join('')}`;
  });
}

async function taigiRecord(id) {
  if (TAIGI_REC) return;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    toast(L({ en: 'The microphone is not available. Allow microphone access and try again.', zh: '無法使用麥克風。請允許麥克風權限後再試。' }), 0, 'alert');
    return;
  }
  const rec = new MediaRecorder(stream);
  const chunks = [];
  TAIGI_REC = { id, rec, discard: false, timer: setTimeout(() => taigiStop(), 15000) };
  const session = TAIGI_REC;
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = async () => {
    clearTimeout(session.timer);
    stream.getTracks().forEach((t) => t.stop());
    TAIGI_REC = null;
    if (!session.discard && chunks.length) {
      const blob = new Blob(chunks, { type: rec.mimeType });
      taigiUse(id, blob);
      try { await taigiStore('readwrite', (s) => s.put(blob, id)); } catch (e) {
        toast(L({ en: 'Recorded, but it could not be saved for next time.', zh: '已錄音，但無法儲存供下次使用。' }), 0, 'alert');
      }
    }
    renderTaigi();
  };
  rec.start();
  renderTaigi();
}
function taigiStop(discard) {
  if (!TAIGI_REC) return;
  TAIGI_REC.discard = !!discard;
  if (TAIGI_REC.rec.state !== 'inactive') TAIGI_REC.rec.stop();
}
function taigiDownload(id) {
  const blob = TAIGI_OWN[id];
  if (!blob) return;
  saveFile(blob, id + (/mp4/.test(blob.type) ? '.m4a' : /ogg/.test(blob.type) ? '.ogg' : '.webm'));
}
async function taigiDelete(id) {
  taigiUse(id, null);
  try { await taigiStore('readwrite', (s) => s.delete(id)); } catch (e) { /* nothing stored */ }
  if (!taigiReady() && ACCESS.taigi) setAccess({ taigi: false });
  renderTaigi();
}
