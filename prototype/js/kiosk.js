'use strict';
/* Shared-kiosk behaviour: a warned, extendable inactivity reset, and a voice
   guide for people who cannot see the screen. */

/* ---------- inactivity ---------- */
const KIOSK_TIMES = { idle: 120000, warn: 30000 }; /* warning is well over the 20 s WCAG asks for */
let IDLE_TIMER = null;
let COUNT_TIMER = null;

/* is there anything the next person should not inherit? */
function kioskDirty() {
  return S.screen !== 'kiosk' || VG.on || $$('#asst-msgs .msg').length > 1 ||
    JSON.stringify(ACCESS) !== JSON.stringify(ACCESS_DEFAULT) || JSON.stringify(FORM) !== JSON.stringify(FORM_DEMO);
}
function armIdle() {
  clearTimeout(IDLE_TIMER);
  if (!KIOSK) return;
  IDLE_TIMER = setTimeout(() => { if (kioskDirty() && !S.auto) showIdleWarning(); else armIdle(); }, KIOSK_TIMES.idle);
}
function showIdleWarning() {
  let left = Math.round(KIOSK_TIMES.warn / 1000);
  const q = { en: 'Are you still there?', zh: '您還在嗎？' };
  const why = { en: 'To protect your privacy, this screen will clear soon.', zh: '為保護您的隱私，畫面即將清除。' };
  $('#idle-text').innerHTML = `<h2 id="idle-title" class="staff-big">${L(q)}</h2>${altSpan(q, 'staff-small', 'p')}
    <p class="staff-mid">${L(why)}</p><p class="idle-count"><span id="idle-left">${left}</span> ${L({ en: 'seconds', zh: '秒' })}</p>`;
  $('#idle-overlay').hidden = false;
  if (VG.on) speak(`${L(q)} ${L(why)}`, true);
  clearInterval(COUNT_TIMER);
  COUNT_TIMER = setInterval(() => {
    left -= 1;
    $('#idle-left').textContent = Math.max(left, 0);
    if (left <= 0) idleExpired();
  }, 1000);
}
function stillHere() {
  clearInterval(COUNT_TIMER);
  $('#idle-overlay').hidden = true;
  armIdle();
}
function idleExpired() {
  clearInterval(COUNT_TIMER);
  $$('[data-modal]').forEach((d) => { d.hidden = true; });
  $('#demo-panel').hidden = true;
  resetSession();
  showScreen('kiosk');
  armIdle();
}
['pointerdown', 'keydown', 'input'].forEach((type) => document.addEventListener(type, () => {
  if (KIOSK && $('#idle-overlay').hidden) armIdle();
}, true));

/* ---------- voice guide: three big buttons, or a keypad ----------
   Previous / Choose / Next walk through the screen and say each item.
   Arrow keys and Enter do the same, and starting with an arrow key stands in
   for plugging headphones into a real kiosk. */
const VG = { on: false, el: null, key: null };
const VG_ITEMS = 'h1, h2, h3, .kiosk-sub, .na-loc, .na-bring, .na-sub, .ticket-main, .q-est, .note, .sheet-lead, .staff-big, .staff-mid, .idle-count, button, input, select, textarea';

function vgRoot() {
  const top = DIALOG_STACK[DIALOG_STACK.length - 1];
  return top ? top.el : $('.screen:not([hidden])');
}
function vgItems() {
  const list = $$(VG_ITEMS, vgRoot());
  if (!DIALOG_STACK.length) list.push($('#btn-lang'), $('#btn-access'), $('#kiosk-help'));
  return list.filter((e) => e && e.getClientRects().length && !e.disabled && !(e.parentElement && e.parentElement.closest('button')));
}
const VG_PRIVATE = ['name', 'idno', 'dob', 'phone', 'detail'];
const vgClean = (t) => (t || '').replace(/\s+/g, ' ').trim();
function vgLabel(el) {
  const label = el.closest('label');
  if (el.matches('input[type=checkbox], input[type=radio]')) {
    return `${vgClean(label && label.textContent)}. ${el.checked ? L({ en: 'Selected', zh: '已選取' }) : L({ en: 'Not selected', zh: '未選取' })}`;
  }
  if (el.matches('input, textarea, select')) {
    const name = el.getAttribute('aria-label') || vgClean(label && label.querySelector('.fld-l') && label.querySelector('.fld-l').textContent);
    let value = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value;
    /* the kiosk speaks through a loudspeaker: never read personal details out */
    if (value && VG_PRIVATE.includes(el.dataset.fv)) value = L({ en: 'filled in', zh: '已填寫' });
    return `${name}: ${value || L({ en: 'empty', zh: '空白' })}`;
  }
  if (el.matches('button')) {
    const state = el.getAttribute('aria-pressed');
    return `${L({ en: 'Button', zh: '按鈕' })}: ${el.getAttribute('aria-label') || vgClean(el.innerText)}` +
      (state === 'true' ? `. ${L({ en: 'On', zh: '開啟' })}` : state === 'false' ? `. ${L({ en: 'Off', zh: '關閉' })}` : '');
  }
  return vgClean(el.innerText);
}
function vgCurrent() {
  if (VG.el && VG.el.isConnected) return VG.el;
  return VG.key ? $(VG.key) : null;
}
function vgPoint(el) {
  $$('.vg-cursor').forEach((e) => e.classList.remove('vg-cursor'));
  VG.el = el;
  VG.key = focusKey(el);
  el.classList.add('vg-cursor');
  el.scrollIntoView({ block: 'center' });
  speak(vgLabel(el), true);
}
function vgMove(step) {
  const items = vgItems();
  if (!items.length) return;
  const at = items.indexOf(vgCurrent());
  vgPoint(items[at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length]);
}
function vgAnnounce() {
  const root = vgRoot();
  const heading = root && $('h1, h2, .staff-big, .staff-mid, .sheet-lead', root);
  VG.el = null; VG.key = null;
  speak(`${vgClean(heading && heading.innerText)}. ${L({ en: 'Press next to hear the choices.', zh: '按「下一項」聽取選項。' })}`, true);
}
function vgChoose() {
  const el = vgCurrent();
  if (!el) { vgMove(1); return; }
  if (el.tagName === 'SELECT') {
    el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    speak(vgLabel(vgCurrent() || el), true);
    return;
  }
  if (el.matches('input[type=checkbox], input[type=radio]')) { el.click(); speak(vgLabel(vgCurrent() || el), true); return; }
  if (el.matches('input, textarea')) { speak(`${vgLabel(el)}. ${L({ en: 'To change this, ask a staff member.', zh: '如需修改，請找工作人員協助。' })}`, true); return; }
  if (!el.matches('button')) { speak(vgLabel(el), true); return; }
  const before = vgRoot(), heading = () => vgClean(($('h1', vgRoot()) || {}).innerText);
  const title = heading();
  el.click();
  setTimeout(() => {
    if (!VG.on) return;
    if (vgRoot() !== before || heading() !== title) vgAnnounce();
    else if (vgCurrent()) vgPoint(vgCurrent());
  }, 120);
}
function startVoiceGuide() {
  if (!KIOSK || !('speechSynthesis' in window)) return;
  VG.on = true;
  document.documentElement.classList.add('guided');
  $('#vg-bar').hidden = false;
  vgAnnounce();
  armIdle();
}
function stopVoiceGuide() {
  VG.on = false; VG.el = null; VG.key = null;
  document.documentElement.classList.remove('guided');
  $('#vg-bar').hidden = true;
  $$('.vg-cursor').forEach((e) => e.classList.remove('vg-cursor'));
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

const VG_ACTIONS = { prev: () => vgMove(-1), next: () => vgMove(1), choose: vgChoose, stop: stopVoiceGuide };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-vg]');
  if (b) VG_ACTIONS[b.dataset.vg]();
});
/* capture phase: the guide gets the keypad before the page does */
document.addEventListener('keydown', (e) => {
  if (!KIOSK) return;
  const move = { ArrowLeft: 'prev', ArrowUp: 'prev', ArrowRight: 'next', ArrowDown: 'next' }[e.key];
  if (!VG.on) {
    if (move && !e.target.matches('input, textarea, select')) { e.preventDefault(); startVoiceGuide(); }
    return;
  }
  const act = move || (e.key === 'Enter' ? 'choose' : null);
  if (!act) return;
  e.preventDefault();
  e.stopPropagation();
  VG_ACTIONS[act]();
}, true);
