'use strict';
/* Moderated usability test: sets up each task, times it, counts taps and
   taps that hit nothing, and exports CSV. Open with #test or from the demo
   panel. Protocol: ../../docs/usability-test.md
   Records a participant CODE only. Data stays in this browser until exported. */

function saveFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const TEST_TASKS = [
  { id: 'checkin', text: { en: 'Check in for your appointment.', zh: '請完成門診報到。' },
    setup: [], done: () => S.formSubmitted },
  { id: 'route', text: { en: 'Find the way to Room 205 without using stairs.', zh: '請找出不走樓梯到 205 診間的路線。' },
    setup: ['submit', 'verify', 'call'], done: () => S.screen === 'map' && S.mapDest === 'consult' && S.mapMode === 'free' },
  { id: 'help', text: { en: 'Let a staff member know that you cannot hear well.', zh: '請讓工作人員知道您聽不清楚。' },
    setup: [], done: () => !$('#staff-overlay').hidden && $('#staff-text').textContent.includes('聽不清楚') },
  { id: 'text', text: { en: 'Make the writing bigger.', zh: '請把字體放大。' },
    setup: [], done: (start) => ACCESS.text > start.text },
  { id: 'pay', text: { en: 'Find out how much you have to pay.', zh: '請查出您需要繳多少錢。' },
    setup: ['submit', 'verify', 'call', 'consult', 'test', 'bill'], done: () => S.screen === 'pay' },
  { id: 'toilet', text: { en: 'You are in the main lobby. Find the way to the toilet.', zh: '您在大廳。請找出前往廁所的路線。' },
    setup: [], start: () => { S.here = 'lobby'; showScreen('find'); }, /* as if they had just scanned the lobby sign */
    done: () => S.screen === 'map' && S.mapDest === 'toilet' && S.mapFrom === 'lobby' },
];

const TEST_COLUMNS = ['participant', 'task', 'outcome', 'seconds', 'taps', 'missed_taps', 'text_size', 'easy_view', 'avoid_stairs', 'language', 'kiosk', 'screen_width', 'time'];
let TEST_ROWS = [];
try { TEST_ROWS = JSON.parse(localStorage.getItem('hvc-test') || '[]'); } catch (e) {}
let TEST_RUN = null;
let TEST_WHO = 'P01';

function saveRows() { try { localStorage.setItem('hvc-test', JSON.stringify(TEST_ROWS)); } catch (e) {} }

function renderTestPanel() {
  const mine = TEST_ROWS.filter((r) => r.participant === TEST_WHO);
  const last = (id) => mine.filter((r) => r.task === id).pop();
  keepFocus(() => {
    $('#test-body').innerHTML = `
      <label class="fld"><span class="fld-l">Participant code (never a name)</span>
        <input id="test-who" type="text" value="${esc(TEST_WHO)}" maxlength="12" autocomplete="off"></label>
      <p class="sheet-lead">Choose the view first (the Aa button). Then start a task and hand over the device.</p>
      ${TEST_TASKS.map((t, i) => {
    const r = last(t.id);
    return `<button class="help-card" data-action="test-start" data-i="${i}">${icon(r ? 'check' : 'play')}<span><b>${i + 1}. ${t.text.en}</b>
        <small>${r ? `${r.outcome}, ${r.seconds} s, ${r.taps} taps, ${r.missed_taps} missed` : 'Not run for this participant'}</small></span></button>`;
  }).join('')}
      <p class="note">${icon('doc')}<span>${TEST_ROWS.length} result row(s) stored in this browser.</span></p>
      <div class="row">
        <button class="btn primary" data-action="test-export" ${TEST_ROWS.length ? '' : 'disabled'}>Download CSV</button>
        <button class="btn ghost" data-action="test-clear" ${TEST_ROWS.length ? '' : 'disabled'}>${TEST_CLEAR_ARMED ? 'Tap again to erase' : 'Erase results'}</button>
      </div>`;
  });
}
let TEST_CLEAR_ARMED = false;
function openTestPanel() {
  TEST_CLEAR_ARMED = false;
  renderTestPanel();
  $('#demo-panel').hidden = true;
  $('#test-overlay').hidden = false;
}

function renderTestBar() {
  if (!TEST_RUN) return;
  const text = TEST_RUN.task.text;
  keepFocus(() => {
    $('#testbar').innerHTML = `<p><b>${L(text)}</b>${altSpan(text)}</p>
      <div><button class="btn primary" data-action="test-finish" data-outcome="done-by-moderator">${L({ en: 'Done', zh: '完成' })}</button>
      <button class="btn ghost" data-action="test-finish" data-outcome="gave-up">${L({ en: 'Give up', zh: '放棄' })}</button></div>`;
  });
}

function startTask(i) {
  const task = TEST_TASKS[i];
  /* clean starting state, then play the hospital events silently */
  const sound = SOUND;
  SOUND = false;
  $$('[data-modal]').forEach((d) => { d.hidden = true; });
  $('#asst').hidden = true;
  S = FRESH();
  FORM = Object.assign({}, FORM_DEMO);
  if (task.id === 'text' && ACCESS.text === 2) setAccess({ text: 1 });
  task.setup.forEach(demoStep);
  closeTurnAlert();
  SOUND = sound;
  $('#toasts').replaceChildren();
  if (task.start) task.start(); else showScreen(KIOSK ? 'kiosk' : 'home');
  /* let the closing panel finish before the clock starts */
  setTimeout(() => {
    TEST_RUN = { task, t0: performance.now(), taps: 0, missed: 0, start: { text: ACCESS.text } };
    TEST_RUN.condition = { text_size: ['standard', 'large', 'largest'][ACCESS.text], easy_view: ACCESS.easy, avoid_stairs: ACCESS.stepFree };
    document.documentElement.classList.add('testing');
    $('#testbar').hidden = false;
    renderTestBar();
    TEST_RUN.timer = setInterval(() => { if (TEST_RUN && TEST_RUN.task.done(TEST_RUN.start)) finishTask('success'); }, 200);
  }, 50);
}

function finishTask(outcome) {
  const run = TEST_RUN;
  if (!run) return;
  TEST_RUN = null;
  clearInterval(run.timer);
  TEST_ROWS.push(Object.assign({
    participant: TEST_WHO, task: run.task.id, outcome,
    seconds: Math.round((performance.now() - run.t0) / 100) / 10, taps: run.taps, missed_taps: run.missed,
    language: LANG, kiosk: KIOSK, screen_width: window.innerWidth, time: new Date().toISOString(),
  }, run.condition));
  saveRows();
  document.documentElement.classList.remove('testing');
  $('#testbar').hidden = true;
  toast(L({ en: 'Task finished. Thank you.', zh: '任務結束，謝謝您。' }));
  setTimeout(openTestPanel, 1500);
}

function testCsv() {
  const cell = (v) => { const s = String(v == null ? '' : v); return /[",\n]|^[=+\-@]/.test(s) ? '"' + s.replace(/^([=+\-@])/, '\'$1').replace(/"/g, '""') + '"' : s; };
  return [TEST_COLUMNS.join(',')].concat(TEST_ROWS.map((r) => TEST_COLUMNS.map((c) => cell(r[c])).join(','))).join('\n') + '\n';
}

/* every touch counts; a "miss" lands on nothing that reacts */
document.addEventListener('pointerdown', (e) => {
  if (!TEST_RUN || e.target.closest('#testbar')) return;
  TEST_RUN.taps += 1;
  const hit = e.target.closest('button, input, select, textarea, label, a, [data-action]');
  if (!hit || hit.disabled) TEST_RUN.missed += 1;
}, true);
document.addEventListener('input', (e) => { if (e.target.id === 'test-who') TEST_WHO = e.target.value.trim() || 'P01'; });
document.addEventListener('change', (e) => { if (e.target.id === 'test-who') renderTestPanel(); });
