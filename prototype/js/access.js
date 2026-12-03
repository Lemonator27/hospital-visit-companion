'use strict';
/* Accessibility layer: display preferences, help for people who see, hear,
   move or read differently, and keyboard / screen-reader behaviour.
   Evidence and open gaps: ../../ACCESSIBILITY.md */

/* ---------- preferences (this device only) ---------- */
const ACCESS_DEFAULT = { text: 0, easy: false, stepFree: false, readAloud: false, vibrate: true, taigi: false };
let ACCESS = Object.assign({}, ACCESS_DEFAULT);
try {
  if (localStorage.getItem('hvc-big') === '1') ACCESS.text = 1; /* earlier "A+" setting */
  Object.assign(ACCESS, JSON.parse(localStorage.getItem('hvc-access') || '{}'));
} catch (e) {}

function applyAccess() {
  const c = document.documentElement.classList;
  c.toggle('text-l', ACCESS.text === 1);
  c.toggle('text-xl', ACCESS.text === 2);
  c.toggle('easy', ACCESS.easy);
}
function setAccess(patch) {
  Object.assign(ACCESS, patch);
  try { localStorage.setItem('hvc-access', JSON.stringify(ACCESS)); localStorage.removeItem('hvc-big'); } catch (e) {}
  applyAccess();
}
const preferredRoute = () => (ACCESS.stepFree ? 'free' : 'std');

function renderAccess() {
  const sizes = [{ en: 'Standard', zh: '標準' }, { en: 'Large', zh: '大' }, { en: 'Largest', zh: '特大' }];
  const canVibrate = 'vibrate' in navigator;
  const row = (key, on, ic, label, hint, disabled) => `<button class="setting" data-action="access-toggle" data-key="${key}" aria-pressed="${on}" ${disabled ? 'disabled' : ''}>
    ${icon(ic)}<span><b>${L(label)}</b><small>${L(hint)}</small></span><i aria-hidden="true"></i></button>`;
  keepFocus(() => {
    $('#access-body').innerHTML = `
      <h3 id="size-h">${L({ en: 'Text size', zh: '字體大小' })}</h3>
      <div class="sizes" role="group" aria-labelledby="size-h">${sizes.map((s, i) => `<button data-action="access-size" data-size="${i}" aria-pressed="${ACCESS.text === i}"><span class="aa aa-${i}" aria-hidden="true">Aa</span>${L(s)}</button>`).join('')}</div>
      ${row('easy', ACCESS.easy, 'kiosk', { en: 'Easy view', zh: '簡易模式' }, { en: 'Bigger buttons, less on each screen', zh: '按鈕更大、畫面更簡潔' })}
      ${row('stepFree', ACCESS.stepFree, 'wheelchair', { en: 'Avoid stairs', zh: '避開樓梯' }, { en: 'Show step-free routes first', zh: '優先顯示無障礙路線' })}
      ${row('readAloud', ACCESS.readAloud, 'eye', { en: 'Read instructions aloud', zh: '朗讀指示' }, { en: 'Speaks each new next step', zh: '每次更新下一步時朗讀' })}
      ${row('sound', SOUND, 'volume', { en: 'Voice queue calls', zh: '語音叫號' }, { en: 'Says your number when it is called', zh: '叫號時唸出您的號碼' })}
      ${row('vibrate', ACCESS.vibrate && canVibrate, 'vibrate', { en: 'Vibrate for my turn', zh: '叫號時震動' }, canVibrate
        ? { en: 'On phones that support it', zh: '限支援震動的手機' }
        : { en: 'Not available in this browser', zh: '此瀏覽器不支援' }, !canVibrate)}
      ${row('notify', NOTIFY, 'bell', { en: 'Notify me', zh: '通知我' }, { en: 'Also alerts while this page is in the background', zh: '頁面在背景時也會提醒' }, !('Notification' in window))}
      ${row('taigi', ACCESS.taigi && taigiReady(), 'talk', { en: 'Taiwanese voice calls', zh: '台語叫號' }, taigiReady()
        ? { en: 'Plays the recorded Taiwanese call', zh: '播放台語錄音叫號' }
        : { en: 'No recording yet — ask staff', zh: '尚無錄音，請洽工作人員' }, !taigiReady())}
      <h3 id="lang-h">${L({ en: 'Language', zh: '語言' })}</h3>
      <div class="sizes two" role="group" aria-labelledby="lang-h">
        <button data-action="access-lang" data-lang="en" aria-pressed="${LANG === 'en'}" lang="en">English</button>
        <button data-action="access-lang" data-lang="zh" aria-pressed="${LANG === 'zh'}" lang="zh-TW">繁體中文</button>
      </div>`;
  });
}

/* ---------- help: reach a person first, the assistant second ---------- */
const STAFF_CARDS = [
  { icon: 'person', en: 'I need help.', zh: '我需要協助。' },
  { icon: 'ear', en: 'I cannot hear well. Please write it down, or face me and speak slowly.', zh: '我聽不清楚。請用寫的，或看著我慢慢說。' },
  { icon: 'eye', en: 'I cannot see well. Please read it to me.', zh: '我看不清楚，請唸給我聽。' },
  { icon: 'wheelchair', en: 'I need a wheelchair.', zh: '我需要輪椅。' },
  { icon: 'talk', en: 'I speak Taiwanese. Can someone speak Taiwanese with me?', zh: '我講台語，有人可以用台語跟我說嗎？' },
  { icon: 'globe', en: 'I need an interpreter.', zh: '我需要翻譯人員。' },
  { icon: 'toilet', en: 'Where is the toilet?', zh: '請問廁所在哪裡？' },
];

function renderHelp() {
  const card = (c, i) => `<button class="help-card ${i === 0 ? 'first' : ''}" data-action="help-card" data-i="${i}">
    ${icon(c.icon)}<span><b>${L(c)}</b>${altSpan(c, 'alt', 'small')}</span></button>`;
  $('#help-body').innerHTML = `
    <p class="sheet-lead">${L({ en: 'Tap a card, then show your screen to any staff member.', zh: '點選卡片，再把畫面給任一位工作人員看。' })}</p>
    <div class="help-cards">${STAFF_CARDS.map(card).join('')}</div>
    <p class="note">${icon('pin')}<span>${L({ en: 'The information desk is in the main lobby, Floor 1.', zh: '服務台位於一樓大廳。' })}</span></p>
    <button class="btn ghost wide" data-action="help-find">${icon('pin')}${L({ en: 'Find a place (toilet, pharmacy…)', zh: '尋找地點（廁所、藥局…）' })}</button>
    <button class="btn ghost wide" data-action="asst-open">${icon('question')}${L({ en: 'Ask the visit assistant', zh: '詢問就診小幫手' })}</button>`;
}

/* ---------- "your turn" alert: stays until acknowledged ---------- */
let BUZZ = null;
function renderTurn() {
  const room = ROOMS.consult;
  const title = { en: 'Your turn', zh: '輪到您了' };
  const where = { en: 'Go to Room 205 · Floor 2', zh: '請到二樓 205 診間' };
  keepFocus(() => {
    $('#turn-body').innerHTML = `
      <h2 id="turn-title">${L(title)} ${altSpan(title)}</h2>
      <p class="turn-no">A028</p>
      <p class="turn-where">${L(where)}${altSpan(where)}</p>
      <button class="btn primary wide" data-action="turn-go">${L({ en: 'Show me the way', zh: '帶我過去' })}${icon('arrow')}</button>
      <button class="btn ghost wide" data-action="turn-listen">${icon('volume')}${L({ en: 'Say it again', zh: '再唸一次' })}</button>
      <button class="btn ghost wide" data-action="turn-close" data-dismiss>${icon('check')}${L({ en: 'OK, I know', zh: '知道了' })}</button>
      <p class="turn-room">${L(room.name)}</p>`;
  });
}
function showTurnAlert() {
  /* the shared kiosk and the public TV are not the patient's own alert */
  if (KIOSK || !$('#tv-overlay').hidden) return false;
  renderTurn();
  $('#turn-overlay').hidden = false;
  clearInterval(BUZZ);
  if (ACCESS.vibrate && navigator.vibrate) {
    let n = 0;
    const buzz = () => { navigator.vibrate([600, 200, 600]); if (++n >= 4) clearInterval(BUZZ); };
    buzz();
    BUZZ = setInterval(buzz, 4000);
  }
  return true;
}
function closeTurnAlert() {
  clearInterval(BUZZ);
  if (BUZZ && navigator.vibrate) navigator.vibrate(0);
  BUZZ = null;
  $('#turn-overlay').hidden = true;
}

/* ---------- keyboard and screen-reader behaviour ---------- */

/* A selector that finds "the same control" again after its HTML is rebuilt. */
function focusKey(el) {
  if (!el || el === document.body || !el.getAttribute) return null;
  if (el.id) return '#' + el.id;
  const attrs = Array.prototype.filter.call(el.attributes, (a) => a.name.startsWith('data-') && !/^data-(i18n|icon|dismiss)/.test(a.name));
  if (!attrs.length) return null;
  const scope = el.parentElement && el.parentElement.closest('[id]');
  return (scope ? '#' + scope.id + ' ' : '') + attrs.map((a) => `[${a.name}="${a.value}"]`).join('') + (el.type === 'radio' ? `[value="${el.value}"]` : '');
}
function keepFocus(fn) {
  const key = focusKey(document.activeElement);
  fn();
  if (!key || (document.activeElement && document.activeElement !== document.body)) return;
  const el = document.querySelector(key);
  if (el) el.focus({ preventScroll: true });
}
function focusHeading() {
  const h = $('.screen:not([hidden]) h1');
  if (!h) return;
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

/* Pop-ups become real modal dialogs: focus moves in, the page behind is
   inert, Escape closes, and focus returns to where it came from. */
const DIALOG_STACK = [];
function syncInert() {
  const top = DIALOG_STACK[DIALOG_STACK.length - 1];
  Array.prototype.forEach.call(document.body.children, (el) => {
    if (el.tagName !== 'SCRIPT' && !['toasts', 'vg-bar', 'testbar'].includes(el.id)) el.inert = !!top && el !== top.el;
  });
}
function dialogChanged(el) {
  const i = DIALOG_STACK.findIndex((d) => d.el === el);
  if (!el.hidden && i < 0) {
    DIALOG_STACK.push({ el, back: focusKey(document.activeElement) });
    syncInert();
    const first = el.querySelector('button:not(:disabled)');
    if (first) first.focus();
  } else if (el.hidden && i >= 0) {
    const [closed] = DIALOG_STACK.splice(i, 1);
    syncInert();
    const back = closed.back && document.querySelector(closed.back);
    if (back && back.getClientRects().length && !back.closest('[inert]')) back.focus({ preventScroll: true });
    else if (!DIALOG_STACK.length) focusHeading();
  }
}
function watchDialogs() {
  $$('[data-modal]').forEach((el) => new MutationObserver(() => dialogChanged(el)).observe(el, { attributes: true, attributeFilter: ['hidden'] }));
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const top = DIALOG_STACK[DIALOG_STACK.length - 1];
    const panel = top ? top.el : $$('#asst, #demo-panel').find((p) => !p.hidden);
    const close = panel && panel.querySelector('[data-dismiss]');
    if (close) close.click();
  }
  /* body-diagram regions behave like buttons */
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('bd-region')) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
  if (e.key === 'Enter' && e.target.id === 'asst-input') $('[data-action=asst-send]').click();
});
