'use strict';
/* i18n: static UI strings for elements with data-i18n attributes.
   Dynamic strings are built with L({en, zh}) inside templates. */

let LANG = 'en';
try { LANG = localStorage.getItem('hvc-lang') || 'en'; } catch (e) {}

/* [english, traditional chinese] */
const T = {
  'app.title':      ['Hospital Visit Companion', '醫院就診好幫手'],
  'app.subtitle':   ['Prototype demo', '原型示範'],
  'app.brand':      ['Visit Companion', '就診好幫手'],
  'app.brandsub':   ['就診好幫手', 'Visit Companion'],

  'dock.visit':     ['My visit', '我的就診'],
  'dock.map':       ['Map', '地圖'],
  'dock.talk':      ['Show staff', '溝通輔助'],
  'dock.help':      ['Help', '幫助'],

  'nav.home':       ['Home', '首頁'],
  'nav.close':      ['Close', '關閉'],
  'nav.main':       ['Main', '主選單'],
  'access.title':   ['Text size and accessibility', '字體與無障礙設定'],
  'access.entry':   ['Bigger text and easy view', '放大字體與簡易模式'],
  'access.done':    ['Done', '完成'],
  'help.title':     ['Help', '需要幫助'],
  'comm.list':      ['Or choose from a list', '或從清單選擇'],
  'comm.bodylabel': ['Body diagram', '身體部位圖'],
  'map.f1':         ['Floor 1 map', '一樓平面圖'],
  'map.f2':         ['Floor 2 map', '二樓平面圖'],
  'staff.speak':    ['Say it aloud in Chinese', '用中文唸出來'],
  'taigi.title':    ['Taiwanese recordings', '台語錄音'],
  'test.title':     ['Usability test', '易用性測試'],

  'home.greet':     ['Hello, Alex', '亞歷，您好'],
  'home.doctor':    ['Doctor', '看診醫師'],
  'comm.yourleft':  ['Your left', '您的左側'],
  'comm.yourright': ['Your right', '您的右側'],

  'demo.toggle':    ['Demo', '示範'],
  'demo.title':     ['Demo control (simulates the hospital backend)', '示範控制（模擬醫院後端）'],

  'home.today':     ["Today's appointment", '今天的門診'],
  'home.hospital':  ['Hospital', '醫院'],
  'home.dept':      ['Department', '科別'],
  'home.date':      ['Date', '日期'],
  'home.time':      ['Time', '時間'],
  'home.entrance':  ['Entrance', '入口'],
  'home.bring':     ['Bring with you', '請攜帶'],
  'home.start':     ['Start check-in', '開始報到'],
  'home.view':      ['View my progress', '查看就診進度'],
  'home.nophone':   ['No smartphone? Use the lobby check-in kiosk or follow the waiting-room TV — the information desk can also assist.',
                     '沒有智慧型手機？可使用大廳報到機（Kiosk），或留意候診電視——服務台人員也可協助。'],

  'map.title':      ['Directions', '路線指引'],
  'map.standard':   ['Standard route', '一般路線'],
  'map.free':       ['Step-free route', '無障礙路線'],
  'map.legend.start': ['Start', '起點'],
  'map.legend.end':  ['Destination / transfer', '目的地／轉乘處'],
  'map.notscale':    ['Schematic map — not to scale', '示意圖，非按實際比例'],
  'map.back':       ['Back to my visit', '返回就診進度'],
  'find.title':     ['Find a place', '尋找地點'],
  'find.btn':       ['Find another place', '尋找其他地點'],

  'comm.title':     ['Communication aid', '溝通輔助'],
  'comm.backbtn':   ['Back to my visit', '返回就診進度'],
  'comm.tap':       ['Tap where you feel discomfort (or the Back button for your back).', '點選您感到不適的部位（背部請點「Back · 背部」按鈕）。'],
  'comm.feeling':   ['How it feels', '感覺'],
  'comm.since':      ['For how long', '持續多久'],
  'comm.certtitle': ['Medical certificate checklist', '診斷證明書流程'],
  'comm.certneed':  ['I need a medical certificate', '我需要診斷證明書'],
  'comm.private':   ['Shown privately as patient-reported information — the clinician will confirm it.',
                     '僅作為病人自述資訊私下顯示，將由醫師確認。'],
  'comm.close':     ['Close', '關閉'],

  'map.steps':      ['Step-by-step directions', '逐步路線說明'],

  'qr.hint':        ['Show this at the registration counter, or scan the QR code at the hospital entrance to open the check-in form.',
                     '可出示此 QR code 供報到櫃檯掃描，或在醫院入口掃描現場的 QR code 開啟報到表單。'],

  'tv.serving':     ['Now serving', '現在叫號'],

  'asst.title':     ['Visit assistant', '就診小幫手'],
  'asst.note':      ['Demo answers are pre-written — in the full system this connects to an AI assistant.',
                     '示範版答案為預先撰寫——完整版將連接 AI 助理。'],
  'asst.hello':     ['Hello! I can help with hospital procedures and directions.', '您好！我可以協助解答醫院流程與路線問題。'],
  'asst.send':      ['Send', '送出'],
  'asst.ph':        ['Type your question…', '輸入您的問題…'],

  'tv.title':       ['Waiting-room display', '候診顯示幕'],
  'tv.exit':        ['Exit TV view', '退出電視畫面'],

  'common.home':    ['Home', '首頁'],
};

function t(key) {
  const row = T[key];
  if (!row) return key;
  return LANG === 'zh' ? (row[1] != null ? row[1] : row[0]) : row[0];
}

/* L({en:'...', zh:'...'}) -> string in current language */
function L(o) {
  if (o == null) return '';
  if (typeof o === 'string') return o;
  return (LANG === 'zh' ? o.zh : o.en) != null ? (LANG === 'zh' ? o.zh : o.en) : (o.en || o.zh || '');
}

function applyI18n(root) {
  (root || document).querySelectorAll('[data-i18n-aria]').forEach(function (el) {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  (root || document).querySelectorAll('[data-i18n]').forEach(function (el) {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  (root || document).querySelectorAll('[data-i18n-ph]').forEach(function (el) {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
  });
}
