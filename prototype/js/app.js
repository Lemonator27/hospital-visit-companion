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
  mapDest: 'consult', mapMode: 'std',
  comm: { region: null, feeling: 'pain', since: 'today' },
  fb: 0, fbSent: false,
  auto: false,
});
let S = FRESH();

let FORM = {
  name: 'Alex Chen', idno: 'A12345678', dob: '1990-05-12', phone: '+886 912 345 678',
  dept: 'gm', first: 'yes', symptom: 'stomach', detail: '', interpreter: false,
};
let SOUND = true;
let NOTIFY = false;
let KIOSK = false;
try { KIOSK = localStorage.getItem('hvc-kiosk') === '1'; } catch (e) {}

/* TV overlay language cycling (real signage alternates EN / 繁中) */
let TVLANG = LANG;
let TV_TIMER = null;
const LT = (o) => (TVLANG === 'zh' ? o.zh : o.en);

/* ---------- toasts / speech / notifications ---------- */
function toast(html, ms) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = html;
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 400); }, ms || 4200);
}
function speak(text) {
  if (!SOUND || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG === 'zh' ? 'zh-TW' : 'en-US';
    u.rate = 0.95;
    speechSynthesis.speak(u);
  } catch (e) { /* ignore */ }
}
function notify(title, body) {
  if (!NOTIFY) return;
  try {
    if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body });
  } catch (e) { /* ignore */ }
}

/* ---------- screens ---------- */
function showScreen(id) {
  S.screen = id;
  $$('.screen').forEach((s) => { s.hidden = s.id !== 'screen-' + id; });
  window.scrollTo(0, 0);
  render();
}

function render() {
  applyI18n();
  const map = { home: renderHome, form: renderForm, track: renderTrack, map: renderMap, comm: renderComm, pay: renderPay, done: renderDone, kiosk: renderKiosk };
  (map[S.screen] || renderHome)();
  renderDemo();
  if (!$('#tv-overlay').hidden) fillTv();
  $('#btn-lang').textContent = LANG === 'en' ? '繁中' : 'EN';
  $('#btn-kiosk').textContent = KIOSK ? '🖥️ ' + L({ en: 'Exit kiosk', zh: '退出機台' }) : '🖥️ ' + L({ en: 'Kiosk', zh: '機台' });
}

/* ---------- HOME ---------- */
function renderHome() {
  const a = CONFIG.appt;
  $('#appt-hospital').textContent = L(a.hospital);
  $('#appt-dept').textContent = L(a.dept);
  $('#appt-date').textContent = L(a.date);
  $('#appt-time').textContent = L(a.time);
  $('#appt-entrance').textContent = L(a.entrance);

  const pill = $('#home-status');
  if (S.formSubmitted) {
    pill.className = 'pill ok';
    pill.textContent = L({ en: 'Checked in', zh: '已報到' });
  } else {
    pill.className = 'pill info';
    pill.textContent = L({ en: 'Reminder delivered', zh: '提醒已送達' });
  }

  $('#home-actions').innerHTML = S.formSubmitted
    ? `<button class="btn primary" data-action="nav-track">${L({ en: 'View my progress', zh: '查看就診進度' })}</button>`
    : `<button class="btn primary" data-action="start">${L({ en: 'Start check-in', zh: '開始報到' })}</button>
       <button class="btn ghost" data-action="show-qr">${L({ en: 'Show my QR code', zh: '顯示我的 QR code' })}</button>`;

  $('#prep-list').innerHTML = [
    { en: 'NHI card', zh: '健保卡' },
    { en: 'Passport or ARC', zh: '護照或居留證' },
    { en: 'Referral letter (if you have one)', zh: '轉診單（如有）' },
    { en: 'Cash or a Taiwan bank card for fees', zh: '現金或本國金融卡（繳費用）' },
  ].map((i) => `<li><span class="tick">✓</span>${L(i)}</li>`).join('');
}

/* ---------- KIOSK WELCOME (hospital tablet / touchscreen at the entrance) ---------- */
function renderKiosk() {
  $('#screen-kiosk').innerHTML = `
    <div class="card kiosk-welcome">
      <div class="kiosk-logo">✚</div>
      <h1>${L(CONFIG.appt.hospital)}</h1>
      <p class="kiosk-sub">${L({ en: 'Check in for your visit without a phone. This kiosk is bilingual and touch-friendly — every button is large, and you can call a staff member at any time.',
        zh: '不需手機即可完成報到。本機台提供雙語服務、大按鈕設計，並可隨時請人員協助。' })}</p>
      <button class="btn primary jumbo" data-action="kiosk-start">${L({ en: 'Start check-in', zh: '開始報到' })} · ${LANG === 'en' ? '開始報到' : 'Start check-in'}</button>
      <div class="row center-row">
        <button class="btn ghost slim" data-action="kiosk-queue">📺 ${L({ en: 'View the queue', zh: '查看候診叫號' })}</button>
        <button class="btn ghost slim" data-action="assisted">🧑‍⚕️ ${L({ en: 'I need help', zh: '我需要協助' })}</button>
      </div>
      <p class="hint">${L({ en: 'Prefer a person? The information desk is behind you, to the left.', zh: '想找真人服務？服務台在您後方左側。' })}</p>
    </div>`;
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
  const head = `${L({ en: 'Check-in form', zh: '報到表單' })} <span class="steps-dots">${[1, 2, 3].map((n) => `<i class="${n <= step ? 'on' : ''}"></i>`).join('')}</span>`;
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
      [L({ en: 'Main symptom', zh: '主要症狀' }), L(sym) + (FORM.detail ? ' — ' + esc(FORM.detail) : ''), 2],
      [L({ en: 'Interpreter', zh: '翻譯人員' }), FORM.interpreter ? L({ en: 'Requested', zh: '需要' }) : L({ en: 'Not needed', zh: '不需要' }), 2],
    ];
    body = `
      <div class="review">${rows.map((r) => `
        <div class="rev-row"><span>${r[0]}</span><b>${esc(r[1])}</b>
          <button class="chip mini" data-action="form-edit" data-step="${r[2]}">${L({ en: 'Edit', zh: '修改' })}</button>
        </div>`).join('')}
      </div>
      <label class="fld check"><input type="checkbox" id="form-consent"><span>${L({ en: 'I confirm the information above is correct.', zh: '我確認以上資料正確無誤。' })}</span></label>`;
  }

  const nav = step < 3
    ? `<button class="btn primary" data-action="form-next">${L({ en: 'Next', zh: '下一步' })}</button>`
    : `<button class="btn primary" data-action="form-submit">${L({ en: 'Submit', zh: '送出' })}</button>`;
  const back = step > 1
    ? `<button class="btn ghost" data-action="form-back">${L({ en: 'Back', zh: '上一步' })}</button>` : '';

  $('#screen-form').innerHTML = `
    <div class="card form-card">
      <div class="card-head"><h2>${head}</h2><span class="chip">${L({ en: 'English / 繁體中文', zh: 'English / 繁體中文' })}</span></div>
      ${body}
      <div class="row">${back}${nav}</div>
      <button class="assist-link" data-action="assisted">♿ ${L({ en: 'Help me check in — assisted option', zh: '協助我報到——真人協助' })}</button>
    </div>`;
}

function field(type, key, label, value, hint) {
  return `<label class="fld"><span class="fld-l">${label}</span>
    <input type="${type}" data-fv="${key}" value="${esc(value)}" autocomplete="off">
    ${hint ? `<span class="fld-h">${hint}</span>` : ''}</label>`;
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
      if (S.verified) return L({ en: 'Checked in ✓', zh: '已完成報到 ✓' });
      return L({ en: 'Form submitted — staff reviewing', zh: '表單已送出——櫃檯核對中' });
    case 'wait':
      if (S.queue.called) return L({ en: 'Your turn was called', zh: '已叫號' });
      return L({ en: 'Now serving', zh: '現在叫號' }) + ' ' + n(S.queue.current) +
        (S.queue.called ? '' : ' · ' + L({ en: 'ahead of you', zh: '前方' }) + ' ' + (28 - S.queue.current));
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
    return { kind: 'review', title: { en: 'Wait for staff review', zh: '等待櫃檯審核' },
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
    return { kind: 'hold', title: { en: 'Waiting for your bill', zh: '等待帳單開立' },
      sub: { en: 'The hospital is preparing your bill. It will appear here automatically.', zh: '醫院正在開立帳單，完成後會自動顯示在此。' } };
  }
  if (!S.paid) {
    return { kind: 'route', route: 'pay', bill: true, title: { en: 'Pay your bill', zh: '請前往繳費' },
      bring: [NHI(), { en: 'Bill (see details below)', zh: '帳單（詳見下方）' }] };
  }
  if (!S.medReady) {
    return { kind: 'hold', title: { en: 'Medication being prepared', zh: '藥品調劑中' },
      sub: { en: 'The pharmacy is preparing your medication. You will be notified when it is ready.', zh: '藥局正在調劑您的藥品，完成後會通知您。' } };
  }
  if (!S.medCollected) {
    return { kind: 'route', route: 'pharm', title: { en: 'Collect your medication', zh: '請前往領藥' },
      bring: [{ en: 'Payment receipt', zh: '繳費收據' }] };
  }
  return null;
}

function naCard(na) {
  if (!na) {
    return `<div class="na done"><div class="na-title">✅ ${L({ en: 'Visit complete — no more stops today', zh: '就診完成——今天沒有其他行程' })}</div>
      <button class="btn primary" data-action="nav-done">${L({ en: 'View my visit summary', zh: '查看就診摘要' })}</button></div>`;
  }
  if (na.kind === 'review') {
    return `<div class="na"><div class="na-title">${L(na.title)}</div><p class="na-sub">${L(na.sub)}</p>
      <div class="pills">
        <span class="pill ok">${L({ en: '1 · Form submitted ✓', zh: '1 · 表單已送出 ✓' })}</span>
        <span class="pill now">${L({ en: '2 · Under review', zh: '2 · 審核中' })}</span>
        <span class="pill">${L({ en: '3 · Checked in', zh: '3 · 完成報到' })}</span>
      </div></div>`;
  }
  if (na.kind === 'hold') {
    return `<div class="na"><div class="na-title">${L(na.title)}</div><p class="na-sub">${L(na.sub)}</p></div>`;
  }
  const r = ROUTES[na.route], dest = r.dest;
  return `<div class="na ${na.urgent ? 'urgent' : ''} ${na.calm ? 'calm' : ''}">
    <div class="na-title">${L(na.title)}</div>
    <div class="na-dest"><span class="na-ico">📍</span>${L(dest.name)}</div>
    <div class="na-loc"><span class="na-ico">🏢</span>${L(dest.loc)}</div>
    ${na.bring ? `<div class="na-bring"><span class="na-ico">🎒</span>${L({ en: 'Have ready', zh: '請準備' })}: ${na.bring.map((b) => `<span class="chip mini">${L(b)}</span>`).join('')}</div>` : ''}
    ${na.sub ? `<p class="na-sub">${L(na.sub)}</p>` : ''}
    ${na.bill ? `<button class="btn ghost slim" data-action="nav-pay">🧾 ${L({ en: 'Show bill breakdown', zh: '查看帳單明細' })}</button>` : ''}
    <div class="row">
      <button class="btn primary" data-action="showdir" data-route="${na.route}" data-mode="std">${L({ en: 'Show directions', zh: '顯示路線' })}</button>
      <button class="btn ghost" data-action="showdir" data-route="${na.route}" data-mode="free">♿ ${L({ en: 'Step-free route', zh: '無障礙路線' })}</button>
    </div></div>`;
}

function queuePanel() {
  const n = (s) => 'A0' + (s < 10 ? '0' + s : s);
  const ahead = 28 - S.queue.current;
  const est = ahead * 4;
  return `<div class="card queue-card">
    <div class="card-head"><h2>⏳ ${L({ en: 'Queue', zh: '候診叫號' })}</h2><span class="area-chip">B</span></div>
    <div class="queue-board">
      <div><span class="q-l">${L({ en: 'Your number', zh: '您的號碼' })}</span><span class="q-n mine">A028</span></div>
      <div><span class="q-l">${L({ en: 'Now serving', zh: '現在叫號' })}</span><span class="q-n">${n(S.queue.current)}</span></div>
      <div><span class="q-l">${L({ en: 'Ahead of you', zh: '前方' })}</span><span class="q-n">${S.queue.called ? 0 : ahead}</span></div>
    </div>
    <p class="q-est">${S.queue.called
      ? L({ en: 'It is your turn — head to Room 205.', zh: '已輪到您——請前往 205 診間。' })
      : (ahead <= 8 ? L({ en: 'Estimated wait', zh: '預估等候' }) + ' ~' + est + L({ en: ' min', zh: ' 分鐘' }) : L({ en: 'Estimated wait will show when the estimate is reliable.', zh: '預估時間將於可靠時顯示。' }))}</p>
    <div class="q-where">${L({ en: 'Waiting area B · Floor 1, beside Registration', zh: 'B 候診區 · 一樓報到櫃檯旁' })}</div>
    <div class="row wrap">
      <button class="btn ghost slim ${SOUND ? '' : 'off'}" data-action="sound">${L({ en: '🔊 Voice calls', zh: '🔊 語音叫號' })}</button>
      <button class="btn ghost slim ${NOTIFY ? '' : 'off'}" data-action="notify">${L({ en: '🔔 Notify me', zh: '🔔 通知我' })}</button>
      <button class="btn ghost slim" data-action="tv-open">📺 ${L({ en: 'Waiting-room TV view', zh: '候診電視畫面' })}</button>
    </div>
    <p class="hint">${L({ en: 'No phone? The same numbers show on the waiting-room TV, are called aloud, and appear on the lobby kiosk.',
      zh: '沒有手機？候診電視會顯示同樣號碼並語音叫號，大廳報到機也可查詢。' })}</p>
  </div>`;
}

function renderTrack() {
  const tl = STAGES.map((st) => {
    const s = stageState(st.id);
    return `<div class="tl ${s}"><span class="tl-ico">${st.icon}</span>
      <div><div class="tl-label">${L(st.label)}${st.optional && !S.needTest ? '' : ''}</div>
      <div class="tl-sub">${esc(stageSub(st.id))}</div></div></div>`;
  }).join('');

  let naHTML;
  if (!S.formSubmitted) {
    naHTML = `<div class="na calm"><div class="na-title">${L({ en: 'You have not checked in yet', zh: '您尚未報到' })}</div>
      <p class="na-sub">${L({ en: 'Tap below to check in — or use the lobby kiosk or the information desk.', zh: '請點下方按鈕報到——也可使用大廳報到機，或請服務台人員協助。' })}</p>
      <div class="row"><button class="btn primary" data-action="start">${L({ en: 'Start check-in', zh: '開始報到' })}</button></div></div>`;
  } else {
    naHTML = naCard(nextAction());
  }
  const quick = `
    <button class="btn ghost slim" data-action="nav-comm">💬 ${L({ en: 'Communication aid', zh: '溝通輔助' })}</button>
    <button class="btn ghost slim" data-action="nav-comm">📄 ${L({ en: 'Medical certificate', zh: '診斷證明書' })}</button>`;

  $('#screen-track').innerHTML = `
    <div class="card">
      <div class="card-head"><h2>${L({ en: 'Your visit', zh: '您的就診進度' })}</h2>
        <button class="chip" data-action="nav-home">${L({ en: 'Home', zh: '首頁' })}</button></div>
      <div class="timeline">${tl}</div>
    </div>
    <div class="card">
      <div class="card-head"><h2>${L({ en: 'Next action', zh: '下一步' })}</h2></div>
      ${naHTML}
    </div>
    ${S.verified && !S.consultationDone ? queuePanel() : ''}
    <div class="row wrap quick">${quick}</div>`;
}

/* ---------- MAP / DIRECTIONS ---------- */
function setRouteSVG(floor, pts) {
  const g = $('#route-' + floor);
  if (!pts) { g.innerHTML = ''; return; }
  const line = pts.map((p) => p.join(',')).join(' ');
  const last = pts[pts.length - 1];
  g.innerHTML = `<polyline points="${line}"></polyline>
    <circle class="start" cx="${pts[0][0]}" cy="${pts[0][1]}" r="9"></circle>
    <circle class="end" cx="${last[0]}" cy="${last[1]}" r="8"></circle>`;
}

function renderMap() {
  const r = ROUTES[S.mapDest] || ROUTES.consult;
  const mode = S.mapMode;
  setRouteSVG('f1', r.f1 ? r.f1[mode] : null);
  setRouteSVG('f2', r.f2 ? r.f2[mode] : null);
  $('#map-f2-wrap').hidden = !r.f2;

  $$('.fp-room').forEach((g) => g.classList.remove('dest'));
  const dest = $(r.dest.gid);
  if (dest) dest.classList.add('dest');

  $('#map-dest-name').textContent = L(r.dest.name);
  $('#map-dest-loc').textContent = L(r.dest.loc);
  $('#dir-list').innerHTML = r.steps[mode].map((s, i) => `<li><span class="dir-n">${i + 1}</span>${L(s)}</li>`).join('');
  $$('#screen-map .mode-btn').forEach((b) => { b.classList.toggle('on', b.dataset.mode === mode); });
}

/* ---------- COMMUNICATION AID ---------- */
function commSentence() {
  const c = S.comm;
  if (!c.region) return '';
  const reg = REGIONS[c.region];
  const feel = FEELINGS.find((f) => f.id === c.feeling) || FEELINGS[0];
  const dur = DURATIONS.find((d) => d.id === c.since) || DURATIONS[0];
  return LANG === 'zh'
    ? `我的${reg.zh}會${feel.zh}，持續${dur.zh}。`
    : `I feel ${feel.en} in my ${reg.en} ${dur.en}.`;
}

function renderComm() {
  $$('#body-svg .bd-region').forEach((g) => g.classList.toggle('sel', g.dataset.region === S.comm.region));
  $('#comm-feeling').innerHTML = FEELINGS.map((f) => `<option value="${f.id}" ${S.comm.feeling === f.id ? 'selected' : ''}>${L(f)}</option>`).join('');
  $('#comm-since').innerHTML = DURATIONS.map((d) => `<option value="${d.id}" ${S.comm.since === d.id ? 'selected' : ''}>${L(d)}</option>`).join('');
  const sentence = commSentence();
  $('#comm-preview').innerHTML = sentence
    ? `<div class="sentence">${sentence}</div><button class="btn primary" data-action="showstaff">${L({ en: 'Show to staff', zh: '顯示給醫護人員' })}</button>`
    : `<p class="hint">${L({ en: 'Tap the body diagram (or the Back button for your back).', zh: '請點選身體圖（背部請點「背部」按鈕）。' })}</p>`;

  $('#cert-list').innerHTML = CERT_STEPS.map((cst, i) => `
    <li><label class="fld check"><input type="checkbox" data-cert-step="${i}" ${S.certDone[i] ? 'checked' : ''}>
    <span>${L(cst)}</span></label></li>`).join('');
  $('#cert-need-btn').classList.toggle('on', S.cert);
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
    ? `<div class="banner ok">💊 ${L({ en: 'Medication ready — collect at Pharmacy Window 2 (Floor 1).', zh: '藥品已備妥——請至一樓藥局 2 號窗口領取。' })}
       <button class="btn ghost slim" data-action="showdir" data-route="pharm" data-mode="std">${L({ en: 'Show directions', zh: '顯示路線' })}</button></div>` : '';

  $('#screen-pay').innerHTML = `
    <div class="card">
      <div class="card-head"><h2>🧾 ${L({ en: 'Your bill', zh: '您的帳單' })}</h2>
        <button class="chip" data-action="nav-track">${L({ en: 'Back', zh: '返回' })}</button></div>
      <table class="bill">
        <thead><tr><th>${L({ en: 'Item', zh: '項目' })}</th><th>${L({ en: 'Amount', zh: '金額' })}</th></tr></thead>
        <tbody>${rows.map((it) => `<tr><td>${L(it)}</td><td class="nt">NT$${it.nt}</td></tr>`).join('')}
        <tr class="total"><td>${L({ en: 'Total due', zh: '應繳總額' })}</td><td class="nt">NT$${total}</td></tr></tbody>
      </table>
      ${S.paid ? `<div class="banner ok">${L({ en: 'Paid ✓ Thank you!', zh: '已繳費 ✓ 謝謝！' })}</div>` : ''}
    </div>
    ${pharmAlert}
    <div class="card">
      <div class="card-head"><h2>💳 ${L({ en: 'Where & how to pay', zh: '繳費地點與方式' })}</h2></div>
      <img class="strip" src="img/pharmacy.jpg" alt="">
      <p><b>${L({ en: 'Where:', zh: '地點：' })}</b> ${L(ROOMS.pay.loc)} — ${L(ROOMS.pay.name)}</p>
      <p><b>${L({ en: 'Accepted:', zh: '可用方式：' })}</b> ${L({ en: 'Cash · Taiwan bank cards', zh: '現金 · 本國金融卡' })}</p>
      <div class="steps-mini">
        <div class="mini-t">${L({ en: 'Paying at the kiosk', zh: '櫃員機繳費步驟' })}</div>
        <ol><li>${L({ en: 'Insert your NHI card', zh: '插入健保卡' })}</li>
        <li>${L({ en: 'Confirm the amount on screen', zh: '確認畫面金額' })}</li>
        <li>${L({ en: 'Pay by cash or card, take the receipt', zh: '以現金或卡片付款並取回收據' })}</li></ol>
      </div>
      <div class="banner info">🌍 ${L({ en: 'International payment: Counter 5 staff can assist with foreign cards or cash in major currencies.', zh: '國際支付：5 號櫃檯可協助使用外國卡片或主要貨幣現金。' })}</div>
      <p class="hint">${L({ en: 'Prefer a person? Payment Counter C3 also accepts cash with staff assistance.', zh: '想找真人服務？C3 繳費櫃檯也有專人協助收現。' })}</p>
      ${S.paid ? '' : `<button class="btn primary" data-action="pay-done">${L({ en: 'I have paid', zh: '我已繳費' })}</button>`}
    </div>`;
}

/* ---------- DONE ---------- */
function renderDone() {
  const a = CONFIG.appt;
  $('#screen-done').innerHTML = `
    <div class="card center">
      <div class="done-ico">✅</div>
      <h2>${L({ en: 'Visit complete', zh: '就診完成' })}</h2>
      <p>${L({ en: 'No more stops today. Get well soon!', zh: '今天已沒有其他行程，祝早日康復！' })}</p>
      <div class="row center-row">
        <button class="btn primary" data-action="print">🖨️ ${L({ en: 'Print summary', zh: '列印就診摘要' })}</button>
        <button class="btn ghost" data-action="nav-home">${L({ en: 'Home', zh: '首頁' })}</button>
        ${KIOSK ? `<button class="btn ghost" data-action="kiosk-finish">🖥️ ${L({ en: 'Finish', zh: '結束' })}</button>` : ''}
      </div>
    </div>

    <div class="card" id="summary-print">
      <div class="card-head"><h2>${L({ en: 'Visit summary', zh: '就診摘要' })}</h2></div>
      <dl class="appt">
        <div><dt>${L({ en: 'Date', zh: '日期' })}</dt><dd>${L(a.date)}</dd></div>
        <div><dt>${L({ en: 'Department', zh: '科別' })}</dt><dd>${L(a.dept)}</dd></div>
        <div><dt>${L({ en: 'Doctor', zh: '看診醫師' })}</dt><dd>${L(a.doctor)}</dd></div>
        <div><dt>${L({ en: 'Diagnosis', zh: '診斷' })}</dt><dd>${L(a.diagnosis)}</dd></div>
      </dl>
      <h3 class="mini-t">💊 ${L({ en: 'Medication instructions', zh: '服藥說明' })}</h3>
      <ul class="meds">${MEDS.map((m) => `<li><b>${L(m.name)}</b><span>${L(m.use)}</span></li>`).join('')}</ul>
      <h3 class="mini-t">📅 ${L({ en: 'Follow-up', zh: '回診安排' })}</h3>
      <p>${L({ en: 'Book a follow-up in 2 weeks if symptoms continue — via this app or any registration counter.', zh: '若症狀持續，請於兩週後回診——可透過本系統或任一掛號櫃檯預約。' })}</p>
      <p class="hint">${L({ en: 'Warning signs: severe pain, vomiting, or black stools → return to the ER immediately.', zh: '警訊：劇烈疼痛、嘔吐或解黑便，請立即返回急診。' })}</p>
    </div>

    <div class="card">
      <div class="card-head"><h2>${L({ en: 'How was your visit?', zh: '這次就診體驗如何？' })}</h2></div>
      <div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button class="star ${n <= S.fb ? 'on' : ''}" data-action="fb-star" data-n="${n}" aria-label="${n}">★</button>`).join('')}</div>
      <textarea id="fb-text" rows="3" placeholder="${L({ en: 'Anything to tell us? (optional)', zh: '任何想告訴我們的（選填）' })}"></textarea>
      ${S.fbSent ? `<div class="banner ok">${L({ en: 'Thank you for your feedback!', zh: '謝謝您的回饋！' })}</div>`
        : `<button class="btn primary" data-action="fb-send" ${S.fb ? '' : 'disabled'}>${L({ en: 'Send feedback', zh: '送出回饋' })}</button>`}
    </div>`;
}

/* ---------- WAITING-ROOM TV ---------- */
function fillTv() {
  const n = (s) => 'A0' + (s < 10 ? '0' + s : s);
  const cur = S.queue.called ? 28 : S.queue.current;
  $('#tv-now').textContent = n(cur);
  $('#tv-dest').textContent = LT({ en: 'Room 205 · General Medicine', zh: '205 診間 · 內科' });
  $('#tv-nextlab').textContent = LT({ en: 'Next numbers', zh: '下一位號碼' });
  $('#tv-nexts').innerHTML = [1, 2, 3].map((i) => `<span>${n(cur + i)}</span>`).join('');
  $('#tv-mine').innerHTML = cur >= 28
    ? `<b>A028</b> ${LT({ en: '— called. Please go to Room 205.', zh: '——已叫號，請前往 205 診間。' })}`
    : LT({
        en: `A028 — ${28 - cur} ${28 - cur === 1 ? 'person' : 'people'} ahead of you.`,
        zh: `A028 ——前方還有 ${28 - cur} 位。`,
      });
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
    toast('🔔 ' + esc(msg), 6000);
    notify(L({ en: 'Almost your turn', zh: '即將輪到您' }), msg);
  }
}
function queueCall() {
  S.queue.current = 28;
  S.queue.called = true;
  const msg = L({ en: 'Now serving A028 — please go to Room 205.', zh: '現在叫號 A028，請前往 205 診間。' });
  toast('📢 <b>' + esc(msg) + '</b>', 7000);
  notify(L({ en: 'Your turn', zh: '輪到您了' }), msg);
  speak(msg);
  render();
}

/* ---------- DEMO PANEL (simulated hospital backend) ---------- */
const DEMO_STEPS = [
  { id: 'submit', label: { en: '1 · Form submitted', zh: '1 · 表單已送出' },
    can: () => !S.formSubmitted,
    run() { S.formSubmitted = true; showScreen('track'); toast(L({ en: 'Form submitted — staff will review your details.', zh: '表單已送出——櫃檯將核對您的資料。' })); } },
  { id: 'verify', label: { en: '2 · Staff verified → Checked in', zh: '2 · 櫃檯核對 → 完成報到' },
    can: () => S.formSubmitted && !S.verified,
    run() { S.verified = true; toast('✅ ' + L({ en: 'Checked in! Your ticket is A028 — Waiting Area B, Floor 1.', zh: '已完成報到！您的號碼是 A028，請至一樓 B 候診區。' })); } },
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
    run() { S.billIssued = true; toast('🧾 ' + L({ en: 'Your bill is ready — see "Next action".', zh: '帳單已開立——請見「下一步」。' })); } },
  { id: 'pay', label: { en: '8 · Payment completed', zh: '8 · 繳費完成' },
    can: () => S.billIssued && !S.paid,
    run() { S.paid = true; toast(L({ en: 'Payment received. Medication is being prepared.', zh: '繳費完成，藥品調劑中。' })); } },
  { id: 'med', label: { en: '9 · Medication ready', zh: '9 · 藥品已備妥' },
    can: () => S.paid && !S.medReady,
    run() { S.medReady = true; toast('💊 ' + L({ en: 'Medication ready — collect at Pharmacy Window 2.', zh: '藥品已備妥——請到藥局 2 號窗口領取。' })); } },
  { id: 'collect', label: { en: '10 · Medication collected → Visit complete', zh: '10 · 已領藥 → 就診完成' },
    can: () => S.medReady && !S.medCollected,
    run() { S.medCollected = true; toast('🎉 ' + L({ en: 'Visit complete!', zh: '就診完成！' })); showScreen('done'); } },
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
    <button class="btn primary wide ${S.auto ? 'stop' : ''}" data-action="demo-auto">${S.auto ? '■ ' + L({ en: 'Stop auto-play', zh: '■ 停止自動播放' }) : '▶ ' + L({ en: 'Auto-play the whole visit', zh: '▶ 自動播放整個流程' })}</button>
    <div class="demo-flags">
      <label class="fld check"><input type="checkbox" data-demo-flag="needTest" ${S.needTest ? 'checked' : ''}><span>${L({ en: 'Blood test needed', zh: '需要抽血檢驗' })}</span></label>
      <label class="fld check"><input type="checkbox" data-demo-flag="cert" ${S.cert ? 'checked' : ''}><span>${L({ en: 'Medical certificate requested', zh: '需要診斷證明書' })}</span></label>
    </div>
    <div class="demo-steps">${DEMO_STEPS.map((st) => `<button class="demo-step" data-action="demo-step" data-id="${st.id}" ${st.can() ? '' : 'disabled'}>${L(st.label)}</button>`).join('')}</div>
    <button class="btn ghost wide" data-action="demo-reset">↺ ${L({ en: 'Reset demo', zh: '重置示範' })}</button>`;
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
    a: { en: 'The pharmacy is on Floor 1, at the east end of the main corridor — collect at Window 2. Tap "Show directions" on your next-action card for a highlighted map.',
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
function showStaffBig(html) {
  $('#staff-text').innerHTML = html;
  $('#staff-overlay').hidden = false;
}
function buildQr() {
  const seed = [1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1];
  const n = 8;
  let cells = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (seed[(y * n + x) % seed.length]) cells += `<i style="grid-area:${y + 1}/${x + 1}"></i>`;
  }
  const finder = (gx, gy) => `<b style="grid-area:${gy}/${gx}/span 3/${3}"></b>`;
  $('#qr-box').innerHTML = cells + finder(1, 1) + finder(6, 1) + finder(1, 6);
}

/* ---------- GLOBAL EVENTS ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const act = b.dataset.action;
  switch (act) {
    case 'lang':
      LANG = LANG === 'en' ? 'zh' : 'en';
      try { localStorage.setItem('hvc-lang', LANG); } catch (err) {}
      document.documentElement.lang = LANG === 'zh' ? 'zh-TW' : 'en';
      renderAsstQuick();
      render();
      break;
    case 'big':
      document.documentElement.classList.toggle('big');
      try { document.documentElement.classList.contains('big') ? localStorage.setItem('hvc-big', '1') : localStorage.removeItem('hvc-big'); } catch (err) {}
      break;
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
      S = FRESH();
      showScreen(KIOSK ? 'kiosk' : 'home');
      break;
    case 'kiosk-start': showScreen('form'); break;
    case 'kiosk-queue': showScreen('track'); break;
    case 'kiosk-finish':
      S = FRESH();
      showScreen('kiosk');
      toast('🙏 ' + L({ en: 'Thank you! The kiosk is ready for the next patient.', zh: '謝謝您！機台已回到歡迎畫面。' }));
      break;
    case 'nav-track': showScreen('track'); break;
    case 'nav-done': showScreen('done'); break;
    case 'form-next': S.formStep = Math.min(3, S.formStep + 1); renderForm(); break;
    case 'form-back': S.formStep = Math.max(1, S.formStep - 1); renderForm(); break;
    case 'form-edit': S.formStep = +b.dataset.step || 1; renderForm(); break;
    case 'form-submit':
      if (!$('#form-consent') || !$('#form-consent').checked) {
        toast('⚠️ ' + L({ en: 'Please confirm the information first.', zh: '請先勾選確認資料正確。' }));
        return;
      }
      S.formSubmitted = true;
      showScreen('track');
      toast(L({ en: 'Form submitted — staff will review your details.', zh: '表單已送出——櫃檯將核對您的資料。' }));
      break;
    case 'assisted':
      showStaffBig(`<div class="staff-big">${L({ en: 'Staff at the information desk (main lobby, Floor 1) or any Registration counter can check you in with a paper form — just show your passport or ARC.', zh: '一樓大廳服務台或任一報到櫃檯皆可協助您以紙本表單報到——出示護照或居留證即可。' })}</div>`);
      break;
    case 'staff-close': $('#staff-overlay').hidden = true; break;
    case 'showdir':
      S.mapDest = b.dataset.route || 'consult';
      S.mapMode = b.dataset.mode || 'std';
      showScreen('map');
      break;
    case 'map-mode': S.mapMode = b.dataset.mode; renderMap(); break;
    case 'nav-comm': showScreen('comm'); break;
    case 'nav-pay': showScreen('pay'); break;
    case 'pay-done':
      S.paid = true;
      toast(L({ en: 'Payment recorded. Medication is being prepared.', zh: '已記錄繳費，藥品調劑中。' }));
      showScreen('track');
      break;
    case 'print': window.print(); break;
    case 'fb-star': S.fb = +b.dataset.n || 0; renderDone(); break;
    case 'fb-send': S.fbSent = true; renderDone(); toast('💛 ' + L({ en: 'Thank you for your feedback!', zh: '謝謝您的回饋！' })); break;
    case 'tv-open':
      TVLANG = LANG;
      fillTv();
      $('#tv-overlay').hidden = false;
      clearInterval(TV_TIMER);
      TV_TIMER = setInterval(() => { TVLANG = TVLANG === 'zh' ? 'en' : 'zh'; fillTv(); }, 5000);
      break;
    case 'tv-close':
      $('#tv-overlay').hidden = true;
      clearInterval(TV_TIMER);
      TV_TIMER = null;
      break;
    case 'sound':
      SOUND = !SOUND;
      if (SOUND) speak(L({ en: 'Voice calls are on.', zh: '語音叫號已開啟。' }));
      render();
      break;
    case 'notify':
      NOTIFY = !NOTIFY;
      if (NOTIFY && 'Notification' in window && Notification.permission === 'default') {
        try { Notification.requestPermission(); } catch (err) {}
      }
      render();
      break;
    case 'region':
      S.comm.region = S.comm.region === b.dataset.region ? null : b.dataset.region;
      renderComm();
      break;
    case 'showstaff': {
      const s = commSentence();
      if (s) showStaffBig(`<div class="staff-big">${s}</div><div class="staff-chips"><span class="chip">${L({ en: 'Patient-reported', zh: '病人自述' })}</span></div>`);
      break;
    }
    case 'cert-need':
      S.cert = !S.cert;
      if (S.cert) showStaffBig(`<div class="staff-big">${L({ en: 'I need a medical certificate.', zh: '我需要診斷證明書。' })}</div>`);
      renderComm(); renderDemo();
      break;
    case 'demo-step': demoStep(b.dataset.id); break;
    case 'demo-auto': autoplay(); break;
    case 'demo-reset':
      S = FRESH();
      showScreen('home');
      toast(L({ en: 'Demo reset.', zh: '已重置示範。' }));
      break;
    case 'asst-open': $('#asst').hidden = false; renderAsstQuick(); break;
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
  if (t.id === 'comm-feeling') { S.comm.feeling = t.value; renderComm(); }
  if (t.id === 'comm-since') { S.comm.since = t.value; renderComm(); }
});

/* ---------- INIT ---------- */
(function init() {
  try {
    if (localStorage.getItem('hvc-big') === '1') document.documentElement.classList.add('big');
  } catch (e) {}
  if (KIOSK) document.documentElement.classList.add('kiosk');
  document.documentElement.lang = LANG === 'zh' ? 'zh-TW' : 'en';
  renderAsstQuick();
  showScreen(KIOSK ? 'kiosk' : 'home');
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
