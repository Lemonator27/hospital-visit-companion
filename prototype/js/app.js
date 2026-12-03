'use strict';
/* Hospital Visit Companion — prototype logic.
   All "hospital backend" events (verification, queue, billing…) are
   simulated through the Demo panel. In the real system these would be
   pushed from Firebase Realtime Database (see README). */

/* ---------- tiny helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- state ---------- */
const FRESH = () => ({
  screen: 'home', formStep: 1,
  formSubmitted: false, verified: false,
  queue: { current: CONFIG.queue.startCurrent, called: false, warned: false },
  consultationDone: false, needTest: true, testDone: false,
  cert: false, certDone: {},
  billIssued: false, paid: false, medReady: false, medCollected: false,
  mapDest: 'consult', mapMode: preferredRoute(), mapZoom: window.innerWidth < 640,
  here: null, mapFrom: null, /* set when someone scans a wall sign or says where they are */
  comm: { region: null, feeling: 'pain', since: 'today' },
  fb: 0, fbSent: false,
  formErrors: {}, consent: false,
  auto: false,
});
let S = FRESH();

const FORM_DEMO = {
  name: 'Alex Chen', idno: 'A12345678', dob: '1990-05-12', phone: '+886 912 345 678',
  dept: 'gm', first: 'yes', symptom: 'stomach', detail: '', interpreter: false,
};
let FORM = Object.assign({}, FORM_DEMO);
let SOUND = true;
let NOTIFY = false;
let KIOSK = false;
try { KIOSK = localStorage.getItem('hvc-kiosk') === '1'; } catch (e) {}

/* ---------- toasts / speech / notifications ---------- */
/* One message at a time, at least 8 s, tap to dismiss. The same facts stay
   on screen, so nothing is lost when it goes. */
function toast(html, ms, ic) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = icon(ic || 'check') + '<span>' + html + '</span>';
  el.onclick = () => el.remove();
  $('#toasts').replaceChildren(el);
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, Math.max(ms || 0, 8000));
}
/* force = the user asked to hear this, even with voice calls off */
function speak(text, force, lang) {
  if ((!SOUND && !force) || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = (lang || LANG) === 'zh' ? 'zh-TW' : 'en-US';
    u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}
/* Background alerts. Android only allows them through a service worker.
   The page must still be open; a closed app would need a push server. */
async function toggleNotify() {
  if (NOTIFY) { NOTIFY = false; return; }
  if (!('Notification' in window)) { toast(L({ en: 'This browser cannot show notifications.', zh: '此瀏覽器無法顯示通知。' }), 0, 'alert'); return; }
  let permission = Notification.permission;
  if (permission === 'default') { try { permission = await Notification.requestPermission(); } catch (e) {} }
  if (permission !== 'granted') {
    toast(L({ en: 'Notifications are blocked. Allow them in the browser settings.', zh: '通知已被封鎖，請在瀏覽器設定中允許。' }), 0, 'alert');
    return;
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { await navigator.serviceWorker.register('sw.js'); } catch (e) { /* fall back to page notifications */ }
  }
  NOTIFY = true;
  toast(L({ en: 'Notifications on. Keep this page open in the background.', zh: '通知已開啟。請讓本頁面保持在背景開啟。' }), 0, 'bell');
}
async function notify(title, body, urgent) {
  if (!NOTIFY || !('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body, tag: 'hvc-queue', renotify: true, requireInteraction: !!urgent, lang: LANG === 'zh' ? 'zh-TW' : 'en' };
  if (urgent && ACCESS.vibrate) options.vibrate = [600, 200, 600, 200, 600];
  try {
    if ('serviceWorker' in navigator && await navigator.serviceWorker.getRegistration()) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, options);
    } else new Notification(title, { body });
  } catch (e) { /* the on-screen alert still shows */ }
}

/* ---------- screens ---------- */
let BOOTED = false;
function showScreen(id) {
  S.screen = id;
  $$('.screen').forEach((s) => { s.hidden = s.id !== 'screen-' + id; });
  window.scrollTo(0, 0);
  render();
  /* tell screen readers where we are, unless a dialog or the demo panel has focus */
  if (BOOTED && !DIALOG_STACK.length && !document.activeElement.closest('#demo-panel')) focusHeading();
}

function render() {
  keepFocus(() => {
    applyI18n();
    const map = { home: renderHome, form: renderForm, track: renderTrack, map: renderMap, find: renderFind, comm: renderComm, pay: renderPay, done: renderDone, kiosk: renderKiosk };
    (map[S.screen] || renderHome)();
    renderChrome();
    renderDemo();
  });
  renderTestBar();
  if (!$('#tv-overlay').hidden) fillTv();
  if (!$('#turn-overlay').hidden) {
    if (S.queue.called && !S.consultationDone) renderTurn(); else closeTurnAlert();
  }
}

/* header buttons + which bottom-navigation tab is active */
function renderChrome() {
  $('#btn-lang').textContent = LANG === 'en' ? '繁中' : 'EN';
  const kiosk = KIOSK ? L({ en: 'Exit kiosk', zh: '退出機台' }) : L({ en: 'Kiosk', zh: '機台' });
  const kb = $('#btn-kiosk');
  kb.innerHTML = `${icon('kiosk')}<span>${kiosk}</span>`;
  kb.setAttribute('aria-label', kiosk);
  const tab = { map: 'map', find: 'map', comm: 'comm' }[S.screen] || 'visit';
  $$('.dock [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

/* The other language sits under key names so patients can match physical signs. */
const OTHER = () => (LANG === 'en' ? 'zh' : 'en');
const langTag = (l) => (l === 'zh' ? 'zh-TW' : 'en');
const altSpan = (o, cls, tag) => `<${tag || 'span'} class="${cls || 'alt'}" lang="${langTag(OTHER())}">${o[OTHER()]}</${tag || 'span'}>`;

const YOUR_NO = 28;
const ticketNo = (n) => 'A0' + (n < 10 ? '0' + n : n);

/* ---------- HOME ---------- */
function renderHome() {
  const a = CONFIG.appt;
  ['hospital', 'dept', 'doctor', 'entrance'].forEach((k) => {
    $('#appt-' + k).textContent = L(a[k]);
    const other = $('#appt-' + k + '-alt');
    other.textContent = a[k][OTHER()];
    other.lang = langTag(OTHER());
  });
  $('#appt-date').textContent = L(a.date);
  $('#appt-time').textContent = L(a.time);

  const pill = $('#home-status');
  pill.className = 'pill' + (S.verified ? ' ok' : '');
  pill.textContent = S.verified ? L({ en: 'Checked in', zh: '已報到' })
    : S.formSubmitted ? L({ en: 'Under review', zh: '審核中' })
      : L({ en: 'Reminder delivered', zh: '提醒已送達' });

  $('#home-actions').innerHTML = S.formSubmitted
    ? `<button class="btn primary wide" data-action="nav-track">${L({ en: 'View my progress', zh: '查看就診進度' })}${icon('arrow')}</button>`
    : `<button class="btn primary wide" data-action="start">${L({ en: 'Start check-in', zh: '開始報到' })}${icon('arrow')}</button>
       <button class="btn ghost wide" data-action="show-qr">${icon('qr')}${L({ en: 'Show my QR code', zh: '顯示我的 QR code' })}</button>`;

  $('#prep-list').innerHTML = [
    { icon: 'idcard', en: 'NHI card', zh: '健保卡' },
    { icon: 'passport', en: 'Passport or ARC', zh: '護照或居留證' },
    { icon: 'letter', en: 'Referral letter (if you have one)', zh: '轉診單（如有）' },
    { icon: 'cash', en: 'Cash or a Taiwan bank card for fees', zh: '現金或本國金融卡（繳費用）' },
  ].map((i) => `<li>${icon(i.icon)}<b>${L(i)}</b>${altSpan(i)}</li>`).join('');
}

/* ---------- KIOSK WELCOME (hospital tablet / touchscreen at the entrance) ---------- */
function renderKiosk() {
  const start = { en: 'Start check-in', zh: '開始報到' };
  $('#screen-kiosk').innerHTML = `
    <div class="kiosk-welcome">
      <span class="kiosk-logo">${icon('cross')}</span>
      <h1>${L(CONFIG.appt.hospital)}</h1>
      ${altSpan(CONFIG.appt.hospital, 'kiosk-alt', 'p')}
      <p class="kiosk-sub">${L({ en: 'Check in for your visit without a phone. This kiosk is bilingual and touch-friendly — every button is large, and you can call a staff member at any time.',
        zh: '不需手機即可完成報到。本機台提供雙語服務、大按鈕設計，並可隨時請人員協助。' })}</p>
      <button class="jumbo" data-action="kiosk-start"><span><b>${L(start)}</b>${altSpan(start)}</span>${icon('arrow')}</button>
    </div>
    <div class="tiles">
      <button class="tile" data-action="kiosk-queue">${icon('tv')}<b>${L({ en: 'View the queue', zh: '查看候診叫號' })}</b>${altSpan({ en: 'View the queue', zh: '查看候診叫號' })}</button>
      <button class="tile" data-action="assisted">${icon('person')}<b>${L({ en: 'I need help', zh: '我需要協助' })}</b>${altSpan({ en: 'I need help', zh: '我需要協助' })}</button>
      <button class="tile" data-action="lang">${icon('globe')}<b lang="${langTag(OTHER())}">${LANG === 'en' ? '中文' : 'English'}</b><span class="alt">${LANG === 'en' ? 'Change language' : '切換語言'}</span></button>
      <button class="tile" data-action="access-open">${icon('eye')}<b>${L({ en: 'Bigger text', zh: '放大字體' })}</b>${altSpan({ en: 'Bigger text', zh: '放大字體' })}</button>
      ${'speechSynthesis' in window ? `<button class="tile" data-action="vg-start">${icon('volume')}<b>${L({ en: 'Voice guide', zh: '語音導覽' })}</b>${altSpan({ en: 'Voice guide (or press an arrow key)', zh: '語音導覽（或按方向鍵）' })}</button>` : ''}
    </div>
    <p class="note">${icon('pin')}<span>${L({ en: 'Prefer a person? The information desk is behind you, to the left.', zh: '想找真人服務？服務台在您後方左側。' })}</span></p>`;
}

/* ---------- CHECK-IN FORM ---------- */
const DEPTS = [
  { id: 'gm', en: 'General Medicine', zh: '內科' },
  { id: 'sur', en: 'Surgery', zh: '外科' },
  { id: 'oph', en: 'Ophthalmology', zh: '眼科' },
  { id: 'der', en: 'Dermatology', zh: '皮膚科' },
];
const SYMPTOMS = [
  { id: 'stomach', en: 'Stomach pain', zh: '腹痛' },
  { id: 'fever', en: 'Fever', zh: '發燒' },
  { id: 'headache', en: 'Headache', zh: '頭痛' },
  { id: 'cough', en: 'Cough', zh: '咳嗽' },
  { id: 'other', en: 'Other', zh: '其他' },
];

function renderForm() {
  const step = S.formStep;
  const title = [{ en: 'About you', zh: '基本資料' }, { en: 'Your visit', zh: '就診資訊' }, { en: 'Check and submit', zh: '確認送出' }][step - 1];
  let body = '';

  if (step === 1) {
    body = `
      ${field('text', 'name', L({ en: 'Full name (as on ID)', zh: '姓名（依證件填寫）' }), FORM.name, L({ en: 'e.g. ALEX CHEN', zh: '例如：陳亞歷' }))}
      ${field('text', 'idno', L({ en: 'Passport or ARC number', zh: '護照或居留證號碼' }), FORM.idno, L({ en: 'Letter + digits', zh: '英文字母開頭 + 數字' }))}
      ${field('date', 'dob', L({ en: 'Date of birth', zh: '出生日期' }), FORM.dob, '')}
      ${field('tel', 'phone', L({ en: 'Mobile phone', zh: '手機號碼' }), FORM.phone, L({ en: 'So staff can reach you if needed', zh: '供人員必要時聯繫' }))}`;
  } else if (step === 2) {
    const deptOpts = DEPTS.map((d) => `<option value="${d.id}" ${FORM.dept === d.id ? 'selected' : ''}>${L(d)}</option>`).join('');
    const symOpts = SYMPTOMS.map((x) => `<option value="${x.id}" ${FORM.symptom === x.id ? 'selected' : ''}>${L(x)}</option>`).join('');
    body = `
      <label class="fld"><span class="fld-l">${L({ en: 'Department', zh: '科別' })} <em>${L({ en: '(from your appointment)', zh: '（依掛號科別）' })}</em></span>
        <select data-fv="dept">${deptOpts}</select></label>
      <fieldset class="fld"><span class="fld-l">${L({ en: 'Is this your first visit?', zh: '是否初診？' })}</span>
        <div class="radios">
          <label><input type="radio" name="first" value="yes" ${FORM.first === 'yes' ? 'checked' : ''} data-fv="first">${L({ en: 'Yes — first visit', zh: '是（初診）' })}</label>
          <label><input type="radio" name="first" value="no" ${FORM.first === 'no' ? 'checked' : ''} data-fv="first">${L({ en: 'No — follow-up', zh: '否（複診）' })}</label>
        </div></fieldset>
      <label class="fld"><span class="fld-l">${L({ en: 'Main symptom', zh: '主要症狀' })}</span>
        <select data-fv="symptom">${symOpts}</select></label>
      ${field('text', 'detail', L({ en: 'Describe your symptom (optional)', zh: '補充症狀說明（選填）' }), FORM.detail, L({ en: 'e.g. Stomach pain after meals for 2 days', zh: '例如：飯後腹痛，持續兩天' }))}
      <label class="fld check"><input type="checkbox" data-fv="interpreter" ${FORM.interpreter ? 'checked' : ''}><span>${L({ en: 'I would like an interpreter', zh: '我需要翻譯人員' })}</span></label>`;
  } else {
    const dept = DEPTS.find((d) => d.id === FORM.dept) || DEPTS[0];
    const sym = SYMPTOMS.find((x) => x.id === FORM.symptom) || SYMPTOMS[0];
    const rows = [
      [L({ en: 'Full name', zh: '姓名' }), FORM.name, 1],
      [L({ en: 'Passport / ARC', zh: '護照／居留證' }), FORM.idno, 1],
      [L({ en: 'Date of birth', zh: '出生日期' }), FORM.dob, 1],
      [L({ en: 'Mobile phone', zh: '手機號碼' }), FORM.phone, 1],
      [L({ en: 'Department', zh: '科別' }), L(dept), 2],
      [L({ en: 'First visit', zh: '初診' }), FORM.first === 'yes' ? L({ en: 'Yes', zh: '是' }) : L({ en: 'No', zh: '否' }), 2],
      [L({ en: 'Main symptom', zh: '主要症狀' }), L(sym) + (FORM.detail ? ' — ' + FORM.detail : ''), 2],
      [L({ en: 'Interpreter', zh: '翻譯人員' }), FORM.interpreter ? L({ en: 'Requested', zh: '需要' }) : L({ en: 'Not needed', zh: '不需要' }), 2],
    ];
    body = `
      <div class="review">${rows.map((r) => `
        <div class="rev-row"><span>${r[0]}</span><b>${esc(r[1])}</b>
          <button class="chip mini" data-action="form-edit" data-step="${r[2]}">${L({ en: 'Edit', zh: '修改' })}</button>
        </div>`).join('')}
      </div>
      <label class="fld check"><input type="checkbox" id="form-consent" ${S.consent ? 'checked' : ''} ${S.formErrors.consent ? 'aria-invalid="true" aria-describedby="err-consent"' : ''}><span>${L({ en: 'I confirm the information above is correct.', zh: '我確認以上資料正確無誤。' })}</span></label>
      ${errorText('consent')}`;
  }

  const nav = step < 3
    ? `<button class="btn primary" data-action="form-next">${L({ en: 'Next', zh: '下一步' })}</button>`
    : `<button class="btn primary" data-action="form-submit">${L({ en: 'Submit', zh: '送出' })}</button>`;
  const back = step > 1
    ? `<button class="btn ghost" data-action="form-back">${L({ en: 'Back', zh: '上一步' })}</button>` : '';

  $('#screen-form').innerHTML = `
    <div class="form-card">
      <header class="form-head z-checkin">
        <span class="eyebrow">${L({ en: 'Check-in', zh: '報到' })} · ${L({ en: `Step ${step} of 3`, zh: `步驟 ${step}／3` })}</span>
        <h1>${L(title)}</h1>
        ${altSpan(title, 'alt', 'p')}
        <span class="progress" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= step ? 'on' : ''}"></i>`).join('')}</span>
      </header>
      <div class="form-body">
        ${body}
        <div class="row form-nav">${back}${nav}</div>
        <button class="assist-link" data-action="assisted">${icon('person')}${L({ en: 'Help me check in — assisted option', zh: '協助我報到——真人協助' })}</button>
      </div>
    </div>`;
}

/* shared kiosks must not offer the previous person's details */
const AUTOFILL = { name: 'name', dob: 'bday', phone: 'tel' };
const REQUIRED = {
  name: { en: 'Please enter your name.', zh: '請輸入姓名。' },
  idno: { en: 'Please enter your passport or ARC number.', zh: '請輸入護照或居留證號碼。' },
  dob: { en: 'Please enter your date of birth.', zh: '請輸入出生日期。' },
  phone: { en: 'Please enter a phone number.', zh: '請輸入電話號碼。' },
  consent: { en: 'Please tick this box to confirm, then submit.', zh: '請先勾選確認，再送出。' },
};
function errorText(key) {
  return S.formErrors[key] ? `<span class="fld-err" id="err-${key}">${icon('alert')}${L(REQUIRED[key])}</span>` : '';
}
function field(type, key, label, value, hint) {
  const bad = S.formErrors[key];
  return `<label class="fld"><span class="fld-l">${label}</span>
    <input type="${type}" data-fv="${key}" value="${esc(value)}" autocomplete="${(!KIOSK && AUTOFILL[key]) || 'off'}" ${REQUIRED[key] ? 'required' : ''} ${bad ? `aria-invalid="true" aria-describedby="err-${key}"` : ''}>
    ${errorText(key)}
    ${hint ? `<span class="fld-h">${hint}</span>` : ''}</label>`;
}
function formStepValid() {
  S.formErrors = {};
  if (S.formStep === 1) ['name', 'idno', 'dob', 'phone'].forEach((k) => { if (!String(FORM[k]).trim()) S.formErrors[k] = true; });
  if (S.formStep === 3 && !S.consent) S.formErrors.consent = true;
  const first = Object.keys(S.formErrors)[0];
  if (!first) return true;
  render();
  $(first === 'consent' ? '#form-consent' : `[data-fv="${first}"]`).focus();
  return false;
}
function goToStep(n) {
  S.formStep = n; S.formErrors = {}; S.consent = false;
  render();
  window.scrollTo(0, 0);
  focusHeading();
}

/* ---------- TRACKER ---------- */
function stageState(id) {
  const d = S.formSubmitted, v = S.verified, c = S.queue.called;
  switch (id) {
    case 'prepare': return d ? 'done' : 'current';
    case 'checkin': return v ? 'done' : (d ? 'current' : 'todo');
    case 'wait': return c ? 'done' : (v ? 'current' : 'todo');
    case 'consult': return S.consultationDone ? 'done' : (c ? 'current' : 'todo');
    case 'test': return !S.needTest ? 'skip' : (S.testDone ? 'done' : (S.consultationDone ? 'current' : 'todo'));
    case 'pay':
      if (S.paid && S.medCollected) return 'done';
      if (S.billIssued) return 'current';
      if (S.testDone || (S.consultationDone && !S.needTest)) return 'hold';
      return 'todo';
    case 'done': return (S.paid && S.medCollected) ? 'done' : 'todo';
  }
  return 'todo';
}

function stageSub(id) {
  const n = (s) => 'A0' + (s < 10 ? '0' + s : s);
  switch (id) {
    case 'prepare': return L(CONFIG.appt.date) + ' · ' + L(CONFIG.appt.time);
    case 'checkin':
      if (!S.formSubmitted) return '';
      if (S.verified) return L({ en: 'Checked in ✓', zh: '已完成報到 ✓' });
      return L({ en: 'Form submitted — staff reviewing', zh: '表單已送出——櫃檯核對中' });
    case 'wait':
      if (S.queue.called) return L({ en: 'Your turn was called', zh: '已叫號' });
      if (!S.verified) return '';
      return L({ en: 'Now serving', zh: '現在叫號' }) + ' ' + n(S.queue.current) + ' · ' +
        L({ en: `${28 - S.queue.current} ahead of you`, zh: `前方 ${28 - S.queue.current} 位` });
    case 'consult': return S.consultationDone
      ? L(ROOMS.consult.name) + ' · ' + L(CONFIG.appt.doctor)
      : (S.queue.called ? L(ROOMS.consult.loc) : '');
    case 'test': return S.testDone ? L(ROOMS.test.name) : '';
    case 'pay': return S.paid && S.medCollected
      ? L({ en: 'Paid · medication collected', zh: '已繳費 · 已領藥' })
      : (S.billIssued ? L({ en: 'Bill ready', zh: '帳單已開立' })
        : (S.testDone || (S.consultationDone && !S.needTest) ? L({ en: 'Waiting for the hospital to issue the bill', zh: '等待帳單開立' }) : ''));
    case 'done': return (S.paid && S.medCollected) ? L({ en: 'See your visit summary', zh: '查看就診摘要' }) : '';
  }
  return '';
}

function nextAction() {
  if (!S.formSubmitted) return null;
  const TICKET = () => ({ en: 'Queue ticket (A028)', zh: '號碼單（A028）' });
  const NHI = () => ({ en: 'NHI card', zh: '健保卡' });
  if (!S.verified) {
    return { kind: 'review', zone: 'checkin', icon: 'pen', title: { en: 'Wait for staff review', zh: '等待櫃檯審核' },
      sub: { en: 'Your form was submitted. Staff at the registration counter will verify your documents. If anything needs correction, it will appear here — no need to queue at the counter.', zh: '表單已送出，報到櫃檯人員將核對您的證件文件；如需修正會直接顯示在此，您無需再排隊至櫃檯。' } };
  }
  if (!S.queue.called) {
    return { kind: 'route', route: 'waitb', calm: true, title: { en: 'Wait in Waiting Area B', zh: '請於 B 候診區等候' },
      bring: [NHI()], sub: { en: 'Watch this screen — you will be notified when your turn approaches.', zh: '請留意畫面——接近您的號碼時會主動通知。' } };
  }
  if (!S.consultationDone) {
    return { kind: 'route', route: 'consult', urgent: true, title: { en: 'Your turn — go to Room 205', zh: '輪到您了——請前往 205 診間' },
      bring: [TICKET(), NHI()] };
  }
  if (S.needTest && !S.testDone) {
    return { kind: 'route', route: 'test', title: { en: 'Go for your blood test', zh: '請前往抽血檢驗' },
      bring: [{ en: 'Test order form (given by the doctor)', zh: '檢驗單（醫師開立）' }] };
  }
  if (!S.billIssued) {
    return { kind: 'hold', zone: 'pay', icon: 'receipt', title: { en: 'Waiting for your bill', zh: '等待帳單開立' },
      sub: { en: 'The hospital is preparing your bill. It will appear here automatically.', zh: '醫院正在開立帳單，完成後會自動顯示在此。' } };
  }
  if (!S.paid) {
    return { kind: 'route', route: 'pay', bill: true, title: { en: 'Pay your bill', zh: '請前往繳費' },
      bring: [NHI(), { en: 'Bill (see details below)', zh: '帳單（詳見下方）' }] };
  }
  if (!S.medReady) {
    return { kind: 'hold', zone: 'pharm', icon: 'pill', title: { en: 'Medication being prepared', zh: '藥品調劑中' },
      sub: { en: 'The pharmacy is preparing your medication. You will be notified when it is ready.', zh: '藥局正在調劑您的藥品，完成後會通知您。' } };
  }
  if (!S.medCollected) {
    return { kind: 'route', route: 'pharm', title: { en: 'Collect your medication', zh: '請前往領藥' },
      bring: [{ en: 'Payment receipt', zh: '繳費收據' }] };
  }
  return null;
}

/* A sign without a room number: waiting, review, done, not yet checked in. */
function statusSign(o) {
  return `<div class="na sign ${o.cls}">
    <div class="sign-top"><span class="eyebrow">${L(o.eyebrow)}</span><span class="sign-ico">${icon(o.icon)}</span></div>
    <h2 class="na-title">${L(o.title)}</h2>
    ${altSpan(o.title, 'na-alt', 'p')}
    ${o.sub ? `<p class="na-sub">${L(o.sub)}</p>` : ''}
    ${o.extra || ''}
    ${listenButton()}
  </div>`;
}

function listenButton() {
  return 'speechSynthesis' in window
    ? `<button class="listen" data-action="listen">${icon('volume')}${L({ en: 'Read this to me', zh: '唸給我聽' })}</button>` : '';
}
/* what "Read this to me" says: the same facts as the sign */
function signSpeech() {
  if (!S.formSubmitted) return L({ en: 'You have not checked in yet. Tap start check-in, or ask at the information desk.', zh: '您尚未報到。請點選開始報到，或詢問服務台。' });
  const na = nextAction();
  if (!na) return L({ en: 'Visit complete. No more stops today.', zh: '就診完成，今天沒有其他行程。' });
  const parts = [L(na.title)];
  if (na.route) parts.push(L(ROUTES[na.route].dest.loc));
  if (na.bring) parts.push(L({ en: 'Have ready: ', zh: '請準備：' }) + na.bring.map((b) => L(b)).join(LANG === 'zh' ? '、' : ', '));
  if (na.sub) parts.push(L(na.sub));
  return parts.join(LANG === 'zh' ? '。' : '. ');
}

function naCard(na) {
  if (!na) {
    return statusSign({ cls: 'z-done', icon: 'check', eyebrow: { en: 'All done', zh: '全部完成' },
      title: { en: 'Visit complete — no more stops today', zh: '就診完成——今天沒有其他行程' },
      extra: `<div class="row"><button class="btn primary" data-action="nav-done">${L({ en: 'View my visit summary', zh: '查看就診摘要' })}${icon('arrow')}</button></div>` });
  }
  if (na.kind === 'review') {
    return statusSign({ cls: 'z-' + na.zone, icon: na.icon, eyebrow: { en: 'Please wait', zh: '請稍候' }, title: na.title, sub: na.sub,
      extra: `<ol class="stepper">
        <li class="done">${L({ en: 'Form submitted', zh: '表單已送出' })}</li>
        <li class="now" aria-current="step">${L({ en: 'Under review', zh: '審核中' })}</li>
        <li>${L({ en: 'Checked in', zh: '完成報到' })}</li>
      </ol>` });
  }
  if (na.kind === 'hold') {
    return statusSign({ cls: 'hold z-' + na.zone, icon: na.icon, eyebrow: { en: 'No need to move yet', zh: '暫時不需移動' }, title: na.title, sub: na.sub,
      extra: '<div class="working" aria-hidden="true"><i></i></div>' });
  }
  const d = ROUTES[na.route].dest;
  const eyebrow = na.urgent ? { en: 'Your turn now', zh: '輪到您了' }
    : na.calm ? { en: 'Wait here', zh: '請在此等候' } : { en: 'Next stop', zh: '下一站' };
  const total = billRows().reduce((sum, it) => sum + it.nt, 0);
  const routes = [['std', 'arrow', { en: 'Show directions', zh: '顯示路線' }], ['free', 'wheelchair', { en: 'Step-free route', zh: '無障礙路線' }]];
  if (ACCESS.stepFree) routes.reverse();
  return `<div class="na sign z-${d.zone} ${na.urgent ? 'urgent' : ''}">
    <div class="sign-top"><span class="eyebrow">${L(eyebrow)}</span><span class="sign-floor">${d.floor}</span></div>
    <div class="sign-main">
      <div class="sign-code"><small>${d.unit.en} · ${d.unit.zh}</small><b>${d.code}</b></div>
      <span class="sign-ico">${icon(d.icon)}</span>
    </div>
    <h2 class="na-title">${L(na.title)}</h2>
    ${altSpan(na.title, 'na-alt', 'p')}
    <p class="na-loc">${icon('pin')}<span><b>${L(d.name)}</b>${L(d.loc)}</span></p>
    ${na.bring ? `<div class="na-bring"><span>${L({ en: 'Have ready', zh: '請準備' })}</span>${na.bring.map((b) => `<b>${L(b)}</b>`).join('')}</div>` : ''}
    ${na.sub ? `<p class="na-sub">${L(na.sub)}</p>` : ''}
    <div class="row">
      ${routes.map(([mode, ic, label], i) => `<button class="btn ${i ? 'ghost' : 'primary'}" data-action="showdir" data-route="${na.route}" data-mode="${mode}">${mode === 'free' ? icon(ic) : ''}${L(label)}${mode === 'std' ? icon(ic) : ''}</button>`).join('')}
      ${na.bill ? `<button class="btn ghost wide" data-action="nav-pay">${icon('receipt')}${L({ en: 'Show bill breakdown', zh: '查看帳單明細' })} · NT$${total}</button>` : ''}
    </div>
    ${listenButton()}
  </div>`;
}

function queuePanel() {
  const ahead = S.queue.called ? 0 : YOUR_NO - S.queue.current;
  const est = ahead * 4;
  let line = '';
  for (let i = CONFIG.queue.startCurrent; i <= YOUR_NO; i++) {
    const cls = [i < S.queue.current ? 'gone' : '', i === S.queue.current ? 'now' : '', i === YOUR_NO ? 'you' : ''].join(' ');
    line += `<li class="${cls}">${i}</li>`;
  }
  const toggle = (action, on, ic, label) => `<button class="toggle" data-action="${action}" aria-pressed="${on}">${icon(ic)}<span>${L(label)}</span><i></i></button>`;
  return `<div class="queue-card ticket">
    <div class="ticket-head"><span>${L({ en: 'Queue ticket', zh: '號碼單' })}</span><span>${L(ROOMS.waitb.name)}</span></div>
    <div class="ticket-main">
      <div><span class="q-l">${L({ en: 'Your number', zh: '您的號碼' })}</span><span class="q-n mine">${ticketNo(YOUR_NO)}</span></div>
      <div class="ticket-now"><span class="q-l">${L({ en: 'Now serving', zh: '現在叫號' })}</span><span class="q-n">${ticketNo(S.queue.current)}</span></div>
    </div>
    <div class="tear" aria-hidden="true"></div>
    <ol class="q-line" aria-hidden="true">${line}</ol>
    <p class="q-est">${S.queue.called
      ? L({ en: 'It is your turn — head to Room 205.', zh: '已輪到您——請前往 205 診間。' })
      : (ahead <= 8
        ? L({ en: `<b>${ahead}</b> ahead of you · about ${est} min`, zh: `前方 <b>${ahead}</b> 位 · 約 ${est} 分鐘` })
        : L({ en: 'Estimated wait will show when the estimate is reliable.', zh: '預估時間將於可靠時顯示。' }))}</p>
    <p class="q-where">${L({ en: 'Waiting area B · Floor 1, beside Registration', zh: 'B 候診區 · 一樓報到櫃檯旁' })}</p>
    <div class="q-tools">
      ${toggle('sound', SOUND, 'volume', { en: 'Voice calls', zh: '語音叫號' })}
      ${toggle('notify', NOTIFY, 'bell', { en: 'Notify me', zh: '通知我' })}
    </div>
    <button class="btn ghost wide" data-action="tv-open">${icon('tv')}${L({ en: 'Waiting-room TV view', zh: '候診電視畫面' })}</button>
    <p class="hint">${L({ en: 'No phone? The same numbers show on the waiting-room TV, are called aloud, and appear on the lobby kiosk.',
      zh: '沒有手機？候診電視會顯示同樣號碼並語音叫號，大廳報到機也可查詢。' })}</p>
  </div>`;
}

function renderTrack() {
  const stages = STAGES.map((st) => ({ st, s: stageState(st.id) }));
  const stops = stages.filter((x) => x.s !== 'skip');
  const here = (x) => x.s === 'current' || x.s === 'hold';
  const pos = (S.paid && S.medCollected) ? stops.length : stops.findIndex(here) + 1;

  const line = stages.map(({ st, s }) => {
    const sub = s === 'skip' ? L({ en: 'Not needed today', zh: '今天不需要' }) : stageSub(st.id);
    return `<li class="tl ${s} z-${st.zone}"><span class="tl-ico">${icon(s === 'done' ? 'check' : st.icon)}</span>
      <div><div class="tl-label">${L(st.label)}${s === 'current' || s === 'hold' ? `<em>${L({ en: 'You are here', zh: '目前位置' })}</em>` : ''}</div>
      ${altSpan(st.label, 'tl-alt', 'div')}
      <div class="tl-sub">${esc(sub)}</div></div></li>`;
  }).join('');

  const naHTML = S.formSubmitted ? naCard(nextAction())
    : statusSign({ cls: 'z-checkin', icon: 'pen', eyebrow: { en: 'Start here', zh: '從這裡開始' },
      title: { en: 'You have not checked in yet', zh: '您尚未報到' },
      sub: { en: 'Tap below to check in — or use the lobby kiosk or the information desk.', zh: '請點下方按鈕報到——也可使用大廳報到機，或請服務台人員協助。' },
      extra: `<div class="row"><button class="btn primary" data-action="start">${L({ en: 'Start check-in', zh: '開始報到' })}${icon('arrow')}</button></div>` });

  const tile = (ic, title, sub) => `<button class="tile" data-action="nav-comm">${icon(ic)}<b>${L(title)}</b><small>${L(sub)}</small></button>`;

  $('#screen-track').innerHTML = `
    <div class="trip">
      <div class="page-head"><h1>${L({ en: 'Your visit', zh: '您的就診進度' })}</h1>
        <button class="chip" data-action="nav-home">${L({ en: 'Home', zh: '首頁' })}</button></div>
      <ol class="trip-bar" aria-hidden="true">${stops.map((x) => `<li class="z-${x.st.zone} ${x.s}"></li>`).join('')}</ol>
      <p class="trip-pos">${L({ en: `Stop ${pos} of ${stops.length}`, zh: `第 ${pos} 站，共 ${stops.length} 站` })}</p>
    </div>
    ${naHTML}
    ${S.verified && !S.consultationDone ? queuePanel() : ''}
    <div class="card route-card">
      <h2>${L({ en: 'Your route today', zh: '今天的就診路線' })}</h2>
      <ol class="timeline">${line}</ol>
    </div>
    <div class="tiles quick">
      ${tile('talk', { en: 'Communication aid', zh: '溝通輔助' }, { en: 'Show staff what hurts', zh: '向人員指出不適部位' })}
      ${tile('doc', { en: 'Medical certificate', zh: '診斷證明書' }, { en: 'Signatures and stamps', zh: '簽名與蓋章流程' })}
    </div>`;
  speakIfNew();
}

let LAST_SPOKEN = '';
function speakIfNew() {
  const na = S.formSubmitted ? nextAction() : null;
  const key = LANG + (na ? na.title.en : String(S.formSubmitted));
  if (!ACCESS.readAloud || key === LAST_SPOKEN) return;
  LAST_SPOKEN = key;
  if (!(na && na.urgent)) speak(signSpeech(), true); /* the call itself is already announced */
}

/* ---------- MAP / DIRECTIONS ---------- */
function setRouteSVG(floor, pts) {
  const g = $('#route-' + floor);
  if (!pts) { g.innerHTML = ''; return; }
  const line = pts.map((p) => p.join(',')).join(' ');
  const first = pts[0], last = pts[pts.length - 1];
  g.innerHTML = `<polyline class="casing" points="${line}"></polyline>
    <polyline class="path" points="${line}"></polyline>
    <polyline class="flow" points="${line}"></polyline>
    <circle class="start" cx="${first[0]}" cy="${first[1]}" r="11"></circle>
    <circle class="end-ring" cx="${last[0]}" cy="${last[1]}" r="12"></circle>
    <circle class="end" cx="${last[0]}" cy="${last[1]}" r="12"></circle>`;
}

/* Crop the plan to the route (plus the destination room) so labels stay
   readable on a phone. "Show whole floor" turns this off. */
function fitFloor(floor, pts, dest) {
  const svg = $('#map-' + floor);
  if (!pts || !S.mapZoom) { svg.setAttribute('viewBox', '0 0 800 512'); return; }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  if (dest && svg.contains(dest)) {
    const b = dest.getBBox();
    if (b.width) { xs.push(b.x, b.x + b.width); ys.push(b.y, b.y + b.height); }
  }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = 40, aspect = 1.15;
  let w = Math.max(x1 - x0 + pad * 2, 440);
  const h = Math.min(Math.max(y1 - y0 + pad * 2, w / aspect), 512);
  w = Math.min(Math.max(w, h * aspect), 800);
  const clamp = (v, max) => Math.max(0, Math.min(v, max));
  svg.setAttribute('viewBox', `${clamp((x0 + x1 - w) / 2, 800 - w)} ${clamp((y0 + y1 - h) / 2, 512 - h)} ${w} ${h}`);
}

/* the floor change, as one plain sentence (or none) */
function floorChange(r, mode) {
  if (r.change) return r.change[mode] || null;
  if (!(r.f1 && r.f2)) return null;
  const up = r.dest.floor === '2F';
  return { kind: mode === 'free' ? 'lift' : 'esc', up, to: up ? 2 : 1 };
}

function renderMap() {
  const here = S.mapFrom && HERE[S.mapFrom], mode = S.mapMode;
  if (!here && !ROUTES[S.mapDest]) S.mapDest = 'consult';
  const r = here && PLACES[S.mapDest] ? planRoute(S.mapFrom, S.mapDest) : ROUTES[S.mapDest];
  const d = r.dest;
  const has = (f) => !!(r[f] && r[f][mode]);
  $('#map-f1-wrap').hidden = !has('f1');
  $('#map-f2-wrap').hidden = !has('f2');
  /* list the floor you start on first */
  const startsUp = here ? PLAN.nodes[here.node][2] === 2 : d.floor === '1F';
  $('#map-f2-wrap').style.order = has('f2') && startsUp ? -1 : 0;

  $$('.fp-room, .fp-sub').forEach((g) => g.classList.remove('dest'));
  const dest = $('#' + d.gid);
  if (dest) dest.classList.add('dest');

  ['f1', 'f2'].forEach((f) => {
    const pts = r[f] ? r[f][mode] : null;
    setRouteSVG(f, pts);
    fitFloor(f, pts, dest);
  });

  $('#map-head').className = 'map-head z-' + d.zone;
  $('#map-dest-code').textContent = d.code;
  $('#map-dest-name').textContent = L(d.name);
  $('#map-dest-alt').textContent = d.name[OTHER()];
  $('#map-dest-alt').lang = langTag(OTHER());
  $('#map-dest-loc').textContent = L(d.loc);
  $('#map-from').hidden = !here;
  if (here) $('#map-from').textContent = `${L({ en: 'From: ', zh: '起點：' })}${L(here.name)} · ${L(here.floor)}`;
  $('#dir-list').innerHTML = r.steps[mode].map((s, i) => `<li><span class="dir-n">${i + 1}</span><span>${L(s)}</span></li>`).join('');

  const fc = floorChange(r, mode), note = $('#map-change');
  note.hidden = !fc;
  if (fc) {
    const to = fc.to, zh = FLOOR_ZH[to];
    const text = fc.kind === 'lift'
      ? { en: `This route changes floor: take Elevator B ${fc.up ? 'up' : 'down'} to Floor ${to}.`, zh: `此路線需要換樓層：搭乘電梯 B${fc.up ? '上' : '下'}${zh}樓。` }
      : { en: 'This route changes floor on the escalator. If you need a lift, choose “Step-free route” above.', zh: '此路線需搭電扶梯換樓層。如需電梯，請選上方的「無障礙路線」。' };
    note.innerHTML = `${icon(fc.kind === 'lift' ? 'wheelchair' : 'route')}<span>${L(text)}</span>`;
  }
  $('#btn-zoom').textContent = S.mapZoom ? L({ en: 'Show whole floor', zh: '顯示整層' }) : L({ en: 'Zoom to route', zh: '放大路線' });
  $$('#screen-map .mode-btn').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === mode);
    b.setAttribute('aria-pressed', b.dataset.mode === mode);
  });
}

/* ---------- FIND A PLACE: say where you are, then where to go ----------
   Big colour tiles, no drop-down list: in the hospital wayfinding study this
   follows (ACCESSIBILITY.md) the drop-down search was the part people found
   least intuitive. A wall-sign QR code (#at=lobby) fills in "where you are". */
function renderFind() {
  const here = S.here && HERE[S.here];
  const tile = (action, id, o, sub) => `<button class="spot ${action === 'find-here' ? 'light ' : ''}z-${o.zone}" data-action="${action}" data-id="${id}">
    ${icon(o.icon)}<span><b>${L(o.name)}</b>${altSpan(o.name, 'alt', 'small')}<small>${L(sub)}</small></span></button>`;
  const same = { r205: 'consult' };
  keepFocus(() => {
    if (!here) {
      $('#find-body').innerHTML = `
        <h2 id="find-h" class="find-h" tabindex="-1">${L({ en: 'Where are you now?', zh: '您現在在哪裡？' })}</h2>
        <p class="sheet-lead">${L({ en: 'Tap the place nearest to you. Or scan the QR code on a wall sign.', zh: '請點選離您最近的地點，或掃描牆上標示的 QR code。' })}</p>
        <div class="spots">${Object.keys(HERE).map((id) => tile('find-here', id, HERE[id], HERE[id].floor)).join('')}</div>`;
      return;
    }
    $('#find-body').innerHTML = `
      <div class="here-card z-${here.zone}">
        ${icon('pin')}<div><span class="here-k">${L({ en: 'You are here', zh: '您在這裡' })}</span>
        <b>${L(here.name)}</b><small>${L(here.floor)}</small></div>
        <button class="chip" data-action="find-change">${L({ en: 'Change', zh: '更改' })}</button>
      </div>
      <h2 id="find-h" class="find-h" tabindex="-1">${L({ en: 'Where do you want to go?', zh: '您想去哪裡？' })}</h2>
      ${ACCESS.stepFree ? `<p class="note">${icon('wheelchair')}<span>${L({ en: 'Step-free routes are shown first.', zh: '優先顯示無障礙路線。' })}</span></p>` : ''}
      <div class="spots">${PLACE_ORDER.filter((id) => id !== (same[S.here] || S.here)).map((id) => tile('find-go', id, PLACES[id], PLACES[id].loc)).join('')}</div>`;
  });
}
function focusFind() { const h = $('#find-h'); if (h) h.focus({ preventScroll: false }); }

/* a wall-sign QR code opens  …/#at=lobby  */
function openFromHash() {
  const m = /^#at=([a-z0-9]+)$/.exec(location.hash);
  if (!m || !HERE[m[1]]) return false;
  S.here = m[1];
  showScreen('find');
  return true;
}
window.addEventListener('hashchange', openFromHash);

/* ---------- COMMUNICATION AID ---------- */
function commSentence(lang) {
  const c = S.comm;
  if (!c.region) return '';
  const reg = REGIONS[c.region];
  const feel = FEELINGS.find((f) => f.id === c.feeling) || FEELINGS[0];
  const dur = DURATIONS.find((d) => d.id === c.since) || DURATIONS[0];
  return (lang || LANG) === 'zh'
    ? `我的${reg.zh}會${feel.zh}，${dur.zh}。`
    : `I feel ${feel.en} in my ${reg.en} ${dur.en}.`;
}

function renderComm() {
  const cap = (v) => v.charAt(0).toUpperCase() + v.slice(1);
  $$('#body-svg .bd-region').forEach((g) => {
    const on = g.dataset.region === S.comm.region;
    g.classList.toggle('sel', on);
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', '0');
    g.setAttribute('aria-label', cap(L(REGIONS[g.dataset.region])));
    g.setAttribute('aria-pressed', on);
  });
  $('#comm-region').innerHTML = `<option value="">${L({ en: 'Choose a body part', zh: '請選擇部位' })}</option>` +
    Object.keys(REGIONS).map((id) => `<option value="${id}" ${S.comm.region === id ? 'selected' : ''}>${cap(L(REGIONS[id]))}</option>`).join('');
  $$('#screen-comm .body-wrap .btn').forEach((b) => b.classList.toggle('on', S.comm.region === 'back'));
  $('#comm-feeling').innerHTML = FEELINGS.map((f) => `<option value="${f.id}" ${S.comm.feeling === f.id ? 'selected' : ''}>${L(f)}</option>`).join('');
  $('#comm-since').innerHTML = DURATIONS.map((d) => `<option value="${d.id}" ${S.comm.since === d.id ? 'selected' : ''}>${L(d)}</option>`).join('');
  $('#comm-preview').innerHTML = S.comm.region
    ? `<div class="sentence"><b>${commSentence()}</b><span lang="${langTag(OTHER())}">${commSentence(OTHER())}</span></div>
       <button class="btn primary wide" data-action="showstaff">${L({ en: 'Show to staff', zh: '顯示給醫護人員' })}${icon('arrow')}</button>`
    : `<p class="note">${icon('person')}<span>${L({ en: 'Tap the body diagram (or the Back button for your back).', zh: '請點選身體圖（背部請點「背部」按鈕）。' })}</span></p>`;

  $('#cert-list').innerHTML = CERT_STEPS.map((cst, i) => `
    <li><label class="fld check"><input type="checkbox" data-cert-step="${i}" ${S.certDone[i] ? 'checked' : ''}>
    <span>${L(cst)}</span></label></li>`).join('');
  $('#cert-need-btn').classList.toggle('on', S.cert);
  $('#cert-need-btn').setAttribute('aria-pressed', S.cert);
}

/* ---------- PAYMENT ---------- */
function billRows() {
  return BILL_ITEMS.filter((it) => !it.onlyIfCert || S.cert);
}

function renderPay() {
  if (!S.billIssued) { showScreen('track'); return; }
  const rows = billRows();
  const total = rows.reduce((s, it) => s + it.nt, 0);
  const pharmAlert = S.medReady && !S.medCollected
    ? `<div class="banner z-pharm">${icon('pill')}<span>${L({ en: 'Medication ready — collect at Pharmacy Window 2 (Floor 1).', zh: '藥品已備妥——請至一樓藥局 2 號窗口領取。' })}</span>
       <button class="btn ghost wide" data-action="showdir" data-route="pharm" data-mode="${preferredRoute()}">${L({ en: 'Show directions', zh: '顯示路線' })}${icon('arrow')}</button></div>` : '';

  $('#screen-pay').innerHTML = `
    <div class="page-head"><h1>${L({ en: 'Your bill', zh: '您的帳單' })}</h1>
      <button class="chip" data-action="nav-track">${L({ en: 'Back', zh: '返回' })}</button></div>
    <div class="receipt">
      <div class="receipt-total z-pay"><span>${S.paid ? L({ en: 'Paid — thank you', zh: '已繳費——謝謝' }) : L({ en: 'Total due', zh: '應繳總額' })}</span><b>NT$${total}</b></div>
      <table class="bill">
        <thead><tr><th>${L({ en: 'Item', zh: '項目' })}</th><th class="nt">${L({ en: 'Amount', zh: '金額' })}</th></tr></thead>
        <tbody>${rows.map((it) => `<tr><td>${L(it)}</td><td class="nt">NT$${it.nt}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    ${pharmAlert}
    <div class="card">
      <h2>${L({ en: 'Where & how to pay', zh: '繳費地點與方式' })}</h2>
      <div class="place z-pay"><b>${ROOMS.pay.code}</b><div><span>${L(ROOMS.pay.name)}</span><small>${L(ROOMS.pay.loc)}</small></div></div>
      <ul class="methods">
        <li>${icon('cash')}${L({ en: 'Cash', zh: '現金' })}</li>
        <li>${icon('card')}${L({ en: 'Taiwan bank cards', zh: '本國金融卡' })}</li>
      </ul>
      <h3>${L({ en: 'Paying at the kiosk', zh: '櫃員機繳費步驟' })}</h3>
      <ol class="how">
        <li>${L({ en: 'Insert your NHI card', zh: '插入健保卡' })}</li>
        <li>${L({ en: 'Confirm the amount on screen', zh: '確認畫面金額' })}</li>
        <li>${L({ en: 'Pay by cash or card, take the receipt', zh: '以現金或卡片付款並取回收據' })}</li>
      </ol>
      <p class="note">${icon('globe')}<span>${L({ en: 'International payment: Counter 5 staff can assist with foreign cards or cash in major currencies.', zh: '國際支付：5 號櫃檯可協助使用外國卡片或主要貨幣現金。' })}</span></p>
      <p class="hint">${L({ en: 'Prefer a person? Payment Counter C3 also accepts cash with staff assistance.', zh: '想找真人服務？C3 繳費櫃檯也有專人協助收現。' })}</p>
      ${S.paid ? '' : `<button class="btn primary wide" data-action="pay-done">${icon('check')}${L({ en: 'I have paid', zh: '我已繳費' })}</button>`}
    </div>`;
}

/* ---------- DONE ---------- */
function renderDone() {
  const a = CONFIG.appt;
  const complete = { en: 'Visit complete', zh: '就診完成' };
  $('#screen-done').innerHTML = `
    <div class="sign done-hero z-done">
      <span class="done-ico">${icon('check')}</span>
      <h1>${L(complete)}</h1>
      ${altSpan(complete, 'na-alt', 'p')}
      <p>${L({ en: 'No more stops today. Get well soon!', zh: '今天已沒有其他行程，祝早日康復！' })}</p>
      <div class="row">
        <button class="btn primary" data-action="print">${icon('printer')}${L({ en: 'Print summary', zh: '列印就診摘要' })}</button>
        <button class="btn ghost" data-action="nav-home">${L({ en: 'Home', zh: '首頁' })}</button>
        ${KIOSK ? `<button class="btn ghost" data-action="kiosk-finish">${icon('kiosk')}${L({ en: 'Finish', zh: '結束' })}</button>` : ''}
      </div>
    </div>

    <div class="card" id="summary-print">
      <h2>${L({ en: 'Visit summary', zh: '就診摘要' })}</h2>
      <dl class="appt">
        <div><dt>${L({ en: 'Date', zh: '日期' })}</dt><dd>${L(a.date)}</dd></div>
        <div><dt>${L({ en: 'Department', zh: '科別' })}</dt><dd>${L(a.dept)}</dd></div>
        <div><dt>${L({ en: 'Doctor', zh: '看診醫師' })}</dt><dd>${L(a.doctor)}</dd></div>
        <div><dt>${L({ en: 'Diagnosis', zh: '診斷' })}</dt><dd>${L(a.diagnosis)}</dd></div>
      </dl>
      <h3>${L({ en: 'Medication instructions', zh: '服藥說明' })}</h3>
      <ul class="meds">${MEDS.map((m) => `<li>${icon('pill')}<div><b>${L(m.name)}</b>${altSpan(m.name)}<span class="use">${L(m.use)}</span></div></li>`).join('')}</ul>
      <h3>${L({ en: 'Follow-up', zh: '回診安排' })}</h3>
      <p class="note">${icon('calendar')}<span>${L({ en: 'Book a follow-up in 2 weeks if symptoms continue — via this app or any registration counter.', zh: '若症狀持續，請於兩週後回診——可透過本系統或任一掛號櫃檯預約。' })}</span></p>
      <div class="warning">${icon('alert')}<div><b>${L({ en: 'Go back to the ER immediately', zh: '請立即返回急診' })}</b>
        <span>${L({ en: 'if you have severe pain, vomiting, or black stools.', zh: '若出現劇烈疼痛、嘔吐或解黑便。' })}</span></div></div>
    </div>

    <div class="card center">
      <h2>${L({ en: 'How was your visit?', zh: '這次就診體驗如何？' })}</h2>
      <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button class="star ${n <= S.fb ? 'on' : ''}" data-action="fb-star" data-n="${n}" aria-label="${L({ en: `${n} of 5 stars`, zh: `${n} 顆星（滿分 5 顆）` })}" aria-pressed="${n === S.fb}">${icon('star')}</button>`).join('')}</div>
      <textarea id="fb-text" rows="3" aria-label="${L({ en: 'Your comments', zh: '您的意見' })}" placeholder="${L({ en: 'Anything to tell us? (optional)', zh: '任何想告訴我們的（選填）' })}"></textarea>
      ${S.fbSent ? `<div class="banner z-done">${icon('check')}<span>${L({ en: 'Thank you for your feedback!', zh: '謝謝您的回饋！' })}</span></div>`
        : `<button class="btn primary wide" data-action="fb-send" ${S.fb ? '' : 'disabled'}>${L({ en: 'Send feedback', zh: '送出回饋' })}</button>`}
    </div>`;
}

/* ---------- WAITING-ROOM TV ---------- */
function fillTv() {
  const cur = S.queue.called ? YOUR_NO : S.queue.current;
  const left = YOUR_NO - cur;
  const both = (o) => `<span lang="zh-TW">${o.zh}</span> <span lang="en">${o.en}</span>`;
  $('#tv-overlay').classList.toggle('called', left <= 0);
  $('#tv-title').innerHTML = both({ en: 'Waiting-room display', zh: '候診顯示幕' });
  $('#tv-dest').innerHTML = both({ en: 'Room 205 · General Medicine', zh: '205 診間 · 內科' });
  $('#tv-servinglab').innerHTML = both({ en: 'Now serving', zh: '現在叫號' });
  $('#tv-now').textContent = ticketNo(cur);
  $('#tv-nextlab').innerHTML = both({ en: 'Next numbers', zh: '下一位號碼' });
  $('#tv-nexts').innerHTML = [1, 2, 3].map((i) => `<span class="${cur + i === YOUR_NO ? 'you' : ''}">${ticketNo(cur + i)}</span>`).join('');
  $('#tv-mine').innerHTML = both(left <= 0
    ? { en: 'A028: please go to Room 205.', zh: 'A028 請前往 205 診間' }
    : { en: `A028: ${left} ${left === 1 ? 'person' : 'people'} ahead of you.`, zh: `A028 前方還有 ${left} 位` });
}

/* ---------- QUEUE EVENTS ---------- */
function queueAdvance() {
  if (S.queue.called || S.queue.current >= 27) return;
  S.queue.current += 1;
  queueCheck();
  render();
}
function queueCheck() {
  if (!S.queue.warned && S.queue.current >= 26 && !S.queue.called) {
    S.queue.warned = true;
    const msg = L({ en: 'Your turn is approaching — please listen for your number.', zh: '即將輪到您，請留意叫號。' });
    toast(esc(msg), 6000, 'bell');
    notify(L({ en: 'Almost your turn', zh: '即將輪到您' }), msg);
    if (SOUND && ACCESS.taigi) playTaigi('soon');
  }
}
function queueCall() {
  S.queue.current = 28;
  S.queue.called = true;
  const msg = L({ en: 'Now serving A028 — please go to Room 205.', zh: '現在叫號 A028，請前往 205 診間。' });
  notify(L({ en: 'Your turn', zh: '輪到您了' }), msg, true);
  announce('call', msg);
  render();
  if (!showTurnAlert()) toast('<b>' + esc(msg) + '</b>', 10000, 'volume');
}

/* ---------- DEMO PANEL (simulated hospital backend) ---------- */
const T_TOOLS = { taigi: { en: 'Taiwanese recordings', zh: '台語錄音' }, test: { en: 'Usability test', zh: '易用性測試' },
  sign: { en: 'Scan a wall sign (Lobby)', zh: '掃描牆上標示（大廳）' }, signs: { en: 'Printable wall-sign QR codes', zh: '可列印的牆上標示 QR code' } };
const DEMO_STEPS = [
  { id: 'submit', label: { en: '1 · Form submitted', zh: '1 · 表單已送出' },
    can: () => !S.formSubmitted,
    run() { S.formSubmitted = true; showScreen('track'); toast(L({ en: 'Form submitted — staff will review your details.', zh: '表單已送出——櫃檯將核對您的資料。' })); } },
  { id: 'verify', label: { en: '2 · Staff verified → Checked in', zh: '2 · 櫃檯核對 → 完成報到' },
    can: () => S.formSubmitted && !S.verified,
    run() { S.verified = true; toast(L({ en: 'Checked in! Your ticket is A028 — Waiting Area B, Floor 1.', zh: '已完成報到！您的號碼是 A028，請至一樓 B 候診區。' })); } },
  { id: 'q', label: { en: '3 · Queue advances +1', zh: '3 · 叫號 +1' },
    can: () => S.verified && !S.queue.called,
    run() { queueAdvance(); } },
  { id: 'call', label: { en: '4 · Your turn is called', zh: '4 · 呼叫您的號碼' },
    can: () => S.verified && !S.queue.called,
    run() { queueCall(); } },
  { id: 'consult', label: { en: '5 · Consultation finished', zh: '5 · 看診結束' },
    can: () => S.queue.called && !S.consultationDone,
    run() { S.consultationDone = true; toast(L({ en: 'Consultation finished. Next: blood test, Room 110.', zh: '看診結束。下一步：抽血檢驗（110 室）。' })); } },
  { id: 'test', label: { en: '6 · Blood test finished', zh: '6 · 抽血檢驗完成' },
    can: () => S.needTest && S.consultationDone && !S.testDone,
    run() { S.testDone = true; toast(L({ en: 'Blood test done — waiting for your bill.', zh: '抽血完成——等待帳單開立。' })); } },
  { id: 'bill', label: { en: '7 · Bill issued', zh: '7 · 帳單已開立' },
    can: () => !S.billIssued && S.consultationDone && (!S.needTest || S.testDone),
    run() { S.billIssued = true; toast(L({ en: 'Your bill is ready — see your next stop.', zh: '帳單已開立——請見「下一站」。' }), 0, 'receipt'); } },
  { id: 'pay', label: { en: '8 · Payment completed', zh: '8 · 繳費完成' },
    can: () => S.billIssued && !S.paid,
    run() { S.paid = true; toast(L({ en: 'Payment received. Medication is being prepared.', zh: '繳費完成，藥品調劑中。' })); } },
  { id: 'med', label: { en: '9 · Medication ready', zh: '9 · 藥品已備妥' },
    can: () => S.paid && !S.medReady,
    run() { S.medReady = true; toast(L({ en: 'Medication ready — collect at Pharmacy Window 2.', zh: '藥品已備妥——請到藥局 2 號窗口領取。' }), 0, 'pill'); } },
  { id: 'collect', label: { en: '10 · Medication collected → Visit complete', zh: '10 · 已領藥 → 就診完成' },
    can: () => S.medReady && !S.medCollected,
    run() { S.medCollected = true; toast(L({ en: 'Visit complete!', zh: '就診完成！' })); showScreen('done'); } },
];

function demoStep(id) {
  const st = DEMO_STEPS.find((x) => x.id === id);
  if (!st || !st.can()) return;
  st.run();
  render();
}

async function autoplay() {
  if (S.auto) { S.auto = false; renderDemo(); return; }
  S = FRESH(); showScreen('home'); renderDemo();
  S.auto = true; renderDemo();
  const chain = ['submit', 'verify', 'q', 'q', 'q', 'q', 'q', 'call', 'consult', 'test', 'bill', 'pay', 'med', 'collect'];
  const waits = { submit: 1500, verify: 1800, q: 1000, call: 1200, consult: 2800, test: 2400, bill: 1800, pay: 2400, med: 2000, collect: 2400 };
  for (const id of chain) {
    if (!S.auto) break;
    await sleep(waits[id] || 1200);
    if (!S.auto) break;
    demoStep(id);
  }
  S.auto = false;
  renderDemo();
}

function renderDemo() {
  const body = $('#demo-body');
  if (!body) return;
  body.innerHTML = `
    <button class="btn primary wide ${S.auto ? 'stop' : ''}" data-action="demo-auto">${S.auto ? icon('stop') + L({ en: 'Stop auto-play', zh: '停止自動播放' }) : icon('play') + L({ en: 'Auto-play the whole visit', zh: '自動播放整個流程' })}</button>
    <div class="demo-flags">
      <label class="fld check"><input type="checkbox" data-demo-flag="needTest" ${S.needTest ? 'checked' : ''}><span>${L({ en: 'Blood test needed', zh: '需要抽血檢驗' })}</span></label>
      <label class="fld check"><input type="checkbox" data-demo-flag="cert" ${S.cert ? 'checked' : ''}><span>${L({ en: 'Medical certificate requested', zh: '需要診斷證明書' })}</span></label>
    </div>
    <div class="demo-steps">${DEMO_STEPS.map((st) => `<button class="demo-step" data-action="demo-step" data-id="${st.id}" ${st.can() ? '' : 'disabled'}>${L(st.label)}</button>`).join('')}</div>
    <button class="btn ghost wide" data-action="demo-reset">${icon('reset')}${L({ en: 'Reset demo', zh: '重置示範' })}</button>
    <div class="demo-tools">
      <button class="btn ghost wide" data-action="kiosk">${icon('kiosk')}${KIOSK ? L({ en: 'Exit kiosk mode', zh: '退出機台模式' }) : L({ en: 'Kiosk mode', zh: '機台模式' })}</button>
      <button class="btn ghost wide" data-action="demo-sign">${icon('qr')}${L(T_TOOLS.sign)}</button>
      <a class="btn ghost wide" href="signs.html" target="_blank" rel="noopener">${icon('printer')}${L(T_TOOLS.signs)}</a>
      <button class="btn ghost wide" data-action="taigi-open">${icon('mic')}${L(T_TOOLS.taigi)}</button>
      <button class="btn ghost wide" data-action="test-open">${icon('doc')}${L(T_TOOLS.test)}</button>
    </div>`;
}

/* ---------- ASSISTANT (rule-based; LLM-ready) ---------- */
const ASST_QA = [
  { q: { en: 'Where do I get a medical certificate?', zh: '診斷證明書要怎麼辦？' },
    match: ['certificate', '證明', '診斷'],
    a: { en: 'Ask the doctor during your consultation — they complete and sign it. Then pay the NT$50 fee at Payment Counter C3 (1F) and get the hospital stamp at the Medical Records Office (1F, Room 120).',
      zh: '看診時向醫師提出，由醫師開立並簽名；再到一樓 C3 繳費櫃檯繳 NT$50，最後至一樓 120 室病歷室蓋院章即可領取。' } },
  { q: { en: 'How do I pay?', zh: '我要怎麼繳費？' },
    match: ['pay', '繳', '付', 'bill', '帳單'],
    a: { en: 'Once your bill is issued, pay at the kiosk (insert NHI card → confirm → pay) or at Payment Counter C3, Floor 1. Cash and Taiwan bank cards are accepted; for international cards, Counter 5 staff can assist.',
      zh: '帳單開立後，可至櫃員機（插健保卡 → 確認 → 付款）或一樓 C3 繳費櫃檯。接受現金與本國金融卡；國際卡請至 5 號櫃檯由人員協助。' } },
  { q: { en: 'Where is the pharmacy?', zh: '藥局在哪裡？' },
    match: ['pharmacy', '藥', '領藥'],
    a: { en: 'The pharmacy is on Floor 1, at the east end of the main corridor — collect at Window 2. Tap "Show directions" on your next-stop sign for a highlighted map.',
      zh: '藥局在一樓主走廊東側底端，請至 2 號窗口領藥。可在「下一步」卡片點「顯示路線」查看路線圖。' } },
  { q: { en: 'What should I bring to the doctor?', zh: '看診要帶什麼？' },
    match: ['bring', '帶', '準備', 'doctor', '醫師'],
    a: { en: 'Bring your NHI card. Keep your queue ticket (A028) — it is checked at the consultation room door.',
      zh: '請攜帶健保卡，並保留號碼單（A028）——進入診間時會核對。' } },
  { q: { en: 'Where is the toilet?', zh: '廁所在哪裡？' },
    match: ['toilet', 'wc', '廁所', '化妝'],
    a: { en: 'Restrooms are on every floor next to Elevator B. The nearest one from Waiting Area B is beside the elevator, on your left.',
      zh: '各樓層電梯 B 旁均設有洗手間；B 候診區最近的洗手間在電梯左側。' } },
];

function asstAnswer(text) {
  const lower = (text || '').toLowerCase();
  for (const qa of ASST_QA) if (qa.match.some((m) => lower.includes(m))) return L(qa.a);
  return L({ en: 'I can help with hospital procedures and directions. For anything else, the information desk in the main lobby (Floor 1) can assist you in person.',
    zh: '我可以協助解答醫院流程與路線問題。其他需求請至一樓大廳服務台，由人員現場協助。' });
}

function asstPush(html, who) {
  const box = $('#asst-msgs');
  const el = document.createElement('div');
  el.className = 'msg ' + who;
  el.innerHTML = html;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function asstAsk(text) {
  asstPush(esc(text), 'me');
  setTimeout(() => asstPush(esc(asstAnswer(text)), 'bot'), 500);
}

function renderAsstQuick() {
  $('#asst-quick').innerHTML = ASST_QA.map((qa, i) => `<button class="chip mini" data-action="asst-quick" data-i="${i}">${L(qa.q)}</button>`).join('');
}

/* ---------- STAFF / ASSISTED OVERLAYS ---------- */
let STAFF_SAY = '';
function showStaffBig(html, sayZh) {
  STAFF_SAY = sayZh || '';
  $('#staff-text').innerHTML = html;
  $('#staff-speak').hidden = !STAFF_SAY || !('speechSynthesis' in window);
  $('#staff-overlay').hidden = false;
}
/* a shared kiosk keeps nothing from the previous patient */
function resetSession() {
  stopVoiceGuide();
  setAccess(ACCESS_DEFAULT);
  SOUND = true;
  NOTIFY = false;
  S = FRESH();
  FORM = Object.assign({}, FORM_DEMO);
  $$('#asst-msgs .msg').slice(1).forEach((m) => m.remove());
  $('#asst').hidden = true;
}
function buildQr() {
  const seed = [1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1];
  const n = 8;
  let cells = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const inFinder = (x < 3 && y < 3) || (x >= 5 && y < 3) || (x < 3 && y >= 5);
    if (!inFinder && seed[(y * n + x) % seed.length]) cells += `<i style="grid-area:${y + 1}/${x + 1}"></i>`;
  }
  const finder = (gx, gy) => `<b style="grid-area:${gy}/${gx}/span 3/span 3"></b>`;
  $('#qr-box').innerHTML = cells + finder(1, 1) + finder(6, 1) + finder(1, 6);
}

/* ---------- GLOBAL EVENTS ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const act = b.dataset.action;
  switch (act) {
    case 'access-lang':
      if (b.dataset.lang === LANG) break;
      /* falls through */
    case 'lang':
      LANG = LANG === 'en' ? 'zh' : 'en';
      try { localStorage.setItem('hvc-lang', LANG); } catch (err) {}
      document.documentElement.lang = LANG === 'zh' ? 'zh-TW' : 'en';
      renderAsstQuick();
      render();
      if (!$('#access-overlay').hidden) renderAccess();
      break;
    case 'access-open': renderAccess(); $('#access-overlay').hidden = false; break;
    case 'access-close': $('#access-overlay').hidden = true; break;
    case 'access-size': setAccess({ text: +b.dataset.size }); renderAccess(); break;
    case 'access-toggle': {
      const key = b.dataset.key;
      if (key === 'notify') { toggleNotify().then(() => { render(); renderAccess(); }); break; }
      if (key === 'sound') SOUND = !SOUND;
      else setAccess({ [key]: !ACCESS[key] });
      if (key === 'taigi' && ACCESS.taigi) playTaigi('call');
      if (key === 'stepFree') S.mapMode = preferredRoute();
      if (key === 'readAloud') { LAST_SPOKEN = ''; if (ACCESS.readAloud) speak(signSpeech(), true); }
      render(); renderAccess();
      break;
    }
    case 'help-open': renderHelp(); $('#help-overlay').hidden = false; break;
    case 'help-close': $('#help-overlay').hidden = true; break;
    case 'help-card': {
      const c = STAFF_CARDS[+b.dataset.i];
      showStaffBig(`<span class="staff-ico">${icon(c.icon)}</span><p class="staff-big" lang="zh-TW">${c.zh}</p><p class="staff-small" lang="en">${c.en}</p>`, c.zh);
      break;
    }
    case 'staff-speak': speak(STAFF_SAY, true, 'zh'); break;
    case 'listen': speak(signSpeech(), true); break;
    case 'turn-listen': announce('call', L({ en: 'Now serving A028. Please go to Room 205 on Floor 2.', zh: '現在叫號 A028，請到二樓 205 診間。' }), true); break;
    case 'taigi-open': $('#demo-panel').hidden = true; renderTaigi(); $('#taigi-overlay').hidden = false; break;
    case 'taigi-close': taigiStop(true); $('#taigi-overlay').hidden = true; break;
    case 'taigi-record': taigiRecord(b.dataset.id); break;
    case 'taigi-stop': taigiStop(); break;
    case 'taigi-play': playTaigi(b.dataset.id); break;
    case 'taigi-download': taigiDownload(b.dataset.id); break;
    case 'taigi-delete': taigiDelete(b.dataset.id); break;
    case 'test-open': openTestPanel(); break;
    case 'test-close': $('#test-overlay').hidden = true; break;
    case 'test-start': startTask(+b.dataset.i); break;
    case 'test-finish': finishTask(b.dataset.outcome); break;
    case 'test-export': saveFile(new Blob(['\ufeff' + testCsv()], { type: 'text/csv;charset=utf-8' }), 'usability-results.csv'); break;
    case 'test-clear':
      if (TEST_CLEAR_ARMED) { TEST_ROWS = []; saveRows(); }
      TEST_CLEAR_ARMED = !TEST_CLEAR_ARMED;
      renderTestPanel();
      break;
    case 'vg-start': startVoiceGuide(); break;
    case 'idle-stay': stillHere(); break;
    case 'turn-close': closeTurnAlert(); break;
    case 'turn-go': closeTurnAlert(); S.mapFrom = null; S.mapDest = 'consult'; S.mapMode = preferredRoute(); showScreen('map'); break;
    case 'demo-open': $('#demo-panel').hidden = false; break;
    case 'demo-close': $('#demo-panel').hidden = true; break;
    case 'start': showScreen('form'); break;
    case 'show-qr': buildQr(); $('#qr-overlay').hidden = false; break;
    case 'qr-close': $('#qr-overlay').hidden = true; break;
    case 'nav-home': showScreen(KIOSK ? 'kiosk' : 'home'); break;
    case 'kiosk':
      KIOSK = !KIOSK;
      try { KIOSK ? localStorage.setItem('hvc-kiosk', '1') : localStorage.removeItem('hvc-kiosk'); } catch (err) {}
      document.documentElement.classList.toggle('kiosk', KIOSK);
      resetSession();
      $('#demo-panel').hidden = true;
      showScreen(KIOSK ? 'kiosk' : 'home');
      armIdle();
      break;
    case 'kiosk-start': showScreen('form'); break;
    case 'kiosk-queue': showScreen('track'); break;
    case 'kiosk-finish':
      resetSession();
      showScreen('kiosk');
      toast(L({ en: 'Thank you! The kiosk is ready for the next patient.', zh: '謝謝您！機台已回到歡迎畫面。' }));
      break;
    case 'nav-track': showScreen('track'); break;
    case 'nav-visit': showScreen(S.formSubmitted ? 'track' : (KIOSK ? 'kiosk' : 'home')); break;
    case 'nav-map': {
      S.mapFrom = null;
      const na = nextAction();
      if (na && na.route) S.mapDest = na.route;
      else if (!S.verified) S.mapDest = 'waitb';
      if (ACCESS.stepFree) S.mapMode = 'free';
      showScreen('map');
      break;
    }
    case 'nav-find': showScreen('find'); break;
    case 'find-here': S.here = b.dataset.id; render(); focusFind(); break;
    case 'find-change': S.here = null; render(); focusFind(); break;
    case 'find-go': S.mapFrom = S.here; S.mapDest = b.dataset.id; S.mapMode = preferredRoute(); showScreen('map'); break;
    case 'help-find': $('#help-overlay').hidden = true; showScreen('find'); break;
    case 'demo-sign': $('#demo-panel').hidden = true; S.here = 'lobby'; showScreen('find'); break;
    case 'map-zoom': S.mapZoom = !S.mapZoom; render(); break;
    case 'nav-done': showScreen('done'); break;
    case 'form-next': if (formStepValid()) goToStep(Math.min(3, S.formStep + 1)); break;
    case 'form-back': goToStep(Math.max(1, S.formStep - 1)); break;
    case 'form-edit': goToStep(+b.dataset.step || 1); break;
    case 'form-submit':
      if (!formStepValid()) break;
      S.formSubmitted = true;
      showScreen('track');
      toast(L({ en: 'Form submitted — staff will review your details.', zh: '表單已送出——櫃檯將核對您的資料。' }));
      break;
    case 'assisted': {
      const msg = { en: 'Staff at the information desk (main lobby, Floor 1) or any Registration counter can check you in with a paper form — just show your passport or ARC.',
        zh: '一樓大廳服務台或任一報到櫃檯皆可協助您以紙本表單報到——出示護照或居留證即可。' };
      showStaffBig(`<span class="staff-ico">${icon('person')}</span><p class="staff-mid">${L(msg)}</p>${altSpan(msg, 'staff-small', 'p')}`, '我需要協助報到。');
      break;
    }
    case 'staff-close': $('#staff-overlay').hidden = true; break;
    case 'showdir':
      S.mapFrom = null;
      S.mapDest = b.dataset.route || 'consult';
      S.mapMode = b.dataset.mode || 'std';
      showScreen('map');
      break;
    case 'map-mode': S.mapMode = b.dataset.mode; render(); break;
    case 'nav-comm': showScreen('comm'); break;
    case 'nav-pay': showScreen('pay'); break;
    case 'pay-done':
      S.paid = true;
      toast(L({ en: 'Payment recorded. Medication is being prepared.', zh: '已記錄繳費，藥品調劑中。' }));
      showScreen('track');
      break;
    case 'print': window.print(); break;
    case 'fb-star': S.fb = +b.dataset.n || 0; render(); break;
    case 'fb-send': S.fbSent = true; render(); toast(L({ en: 'Thank you for your feedback!', zh: '謝謝您的回饋！' })); break;
    case 'tv-open': fillTv(); $('#tv-overlay').hidden = false; break;
    case 'tv-close': $('#tv-overlay').hidden = true; break;
    case 'sound':
      SOUND = !SOUND;
      if (SOUND) speak(L({ en: 'Voice calls are on.', zh: '語音叫號已開啟。' }));
      render();
      break;
    case 'notify': toggleNotify().then(render); break;
    case 'region':
      S.comm.region = S.comm.region === b.dataset.region ? null : b.dataset.region;
      render();
      break;
    case 'showstaff':
      /* staff read Chinese, the patient may not — always show both */
      if (S.comm.region) showStaffBig(`<p class="staff-tag">病人自述 · Patient-reported</p>
        <p class="staff-big" lang="zh-TW">${commSentence('zh')}</p>
        <p class="staff-small" lang="en">${commSentence('en')}</p>
        <p class="hint">${t('comm.private')}</p>`, commSentence('zh'));
      break;
    case 'cert-need':
      S.cert = !S.cert;
      if (S.cert) showStaffBig(`<p class="staff-big" lang="zh-TW">我需要診斷證明書。</p><p class="staff-small" lang="en">I need a medical certificate.</p>`, '我需要診斷證明書。');
      render();
      break;
    case 'demo-step': demoStep(b.dataset.id); break;
    case 'demo-auto': autoplay(); break;
    case 'demo-reset':
      S = FRESH();
      showScreen('home');
      toast(L({ en: 'Demo reset.', zh: '已重置示範。' }));
      break;
    case 'asst-open': $('#help-overlay').hidden = true; $('#asst').hidden = false; renderAsstQuick(); setTimeout(() => $('#asst [data-dismiss]').focus()); break;
    case 'asst-close': $('#asst').hidden = true; break;
    case 'asst-quick': asstAsk(L(ASST_QA[+b.dataset.i].q)); break;
    case 'asst-send': {
      const inp = $('#asst-input');
      const v = (inp.value || '').trim();
      if (v) { asstAsk(v); inp.value = ''; }
      break;
    }
  }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.fv) {
    FORM[t.dataset.fv] = t.type === 'checkbox' ? t.checked : t.value;
    if (S.formErrors[t.dataset.fv] && t.value.trim()) { /* clear the error without rebuilding the field */
      delete S.formErrors[t.dataset.fv];
      t.removeAttribute('aria-invalid');
      const err = $('#err-' + t.dataset.fv); if (err) err.remove();
    }
    if (S.screen === 'form' && S.formStep === 3) renderForm();
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.fv && t.type === 'checkbox') {
    FORM[t.dataset.fv] = t.checked;
    return;
  }
  if (t.dataset.fv && (t.tagName === 'SELECT' || t.type === 'radio')) {
    FORM[t.dataset.fv] = t.value;
    return;
  }
  if (t.dataset.certStep != null) { S.certDone[t.dataset.certStep] = t.checked; return; }
  if (t.dataset.demoFlag) { S[t.dataset.demoFlag] = t.checked; render(); }
  if (t.id === 'form-consent') { S.consent = t.checked; if (t.checked && S.formErrors.consent) { delete S.formErrors.consent; render(); } }
  if (t.id === 'comm-feeling') { S.comm.feeling = t.value; render(); }
  if (t.id === 'comm-since') { S.comm.since = t.value; render(); }
  if (t.id === 'comm-region') { S.comm.region = t.value || null; render(); }
});

/* ---------- INIT ---------- */
(function init() {
  applyAccess();
  if (KIOSK) document.documentElement.classList.add('kiosk');
  document.documentElement.lang = LANG === 'zh' ? 'zh-TW' : 'en';
  hydrateIcons();
  renderAsstQuick();
  watchDialogs();
  if (!openFromHash()) showScreen(KIOSK ? 'kiosk' : 'home');
  BOOTED = true;
  loadTaigi();
  armIdle();
  if (location.hash === '#test') openTestPanel();
})();

/* Smoke-test hook: open with #smoke to run the whole journey instantly (headless testing). */
if (location.hash === '#smoke') {
  ['submit', 'verify', 'q', 'q', 'q', 'q', 'q', 'call', 'consult', 'test', 'bill', 'pay', 'med', 'collect'].forEach((id) => demoStep(id));
  S.mapDest = 'consult'; S.mapMode = 'free'; renderMap();
  S.comm.region = 'abdomen'; renderComm();
  renderPay();
  renderKiosk();
  showScreen('done');
}
