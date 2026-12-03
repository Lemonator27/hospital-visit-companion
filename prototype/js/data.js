'use strict';
/* Demo configuration, journey routes, and option lists.
   In the real system this data would come from the hospital HIS +
   Firebase Realtime Database (see README). */

const CONFIG = {
  patient: { name: { en: 'Alex Chen', zh: '陳亞歷' } },
  appt: {
    hospital:  { en: 'Demo General Hospital', zh: '示範綜合醫院' },
    dept:      { en: 'General Medicine', zh: '內科' },
    date:      { en: 'Mon, 30 Nov 2026', zh: '2026/11/30（一）' },
    time:      { en: '10:30', zh: '10:30' },
    entrance:  { en: 'Building A · Main entrance', zh: 'A 棟 · 大門口' },
    doctor:    { en: 'Dr. Lin', zh: '林醫師' },
    diagnosis: { en: 'Mild acute gastritis', zh: '輕度急性胃炎' },
  },
  queue: { ticket: 'A028', startCurrent: 21 },
};

/* zone = signage colour (see styles.css), used by the next-stop sign, the
   floor plan and the visit line so one destination always looks the same. */
const ROOMS = {
  waitb:  { name: { en: 'Waiting Area B', zh: 'B 候診區' },
            loc:  { en: 'Floor 1 · beside Registration', zh: '一樓 · 報到櫃檯旁' }, gid: 'rm-waitb',
            zone: 'wait', icon: 'hourglass', floor: '1F', code: 'B', unit: { en: 'Area', zh: '候診區' } },
  consult:{ name: { en: 'Consultation Room 205', zh: '205 診間' },
            loc:  { en: 'Floor 2 · beside Elevator B', zh: '二樓 · 電梯 B 旁' }, gid: 'rm-205',
            zone: 'consult', icon: 'stethoscope', floor: '2F', code: '205', unit: { en: 'Room', zh: '診間' } },
  test:   { name: { en: 'Blood Draw Station · 110', zh: '抽血站 · 110' },
            loc:  { en: 'Floor 1 · west end of the corridor', zh: '一樓 · 走廊西側底端' }, gid: 'rm-110',
            zone: 'test', icon: 'vial', floor: '1F', code: '110', unit: { en: 'Room', zh: '抽血站' } },
  pay:    { name: { en: 'Payment Counter C3', zh: 'C3 繳費櫃檯' },
            loc:  { en: 'Floor 1 · main corridor', zh: '一樓 · 主走廊' }, gid: 'rm-c3',
            zone: 'pay', icon: 'receipt', floor: '1F', code: 'C3', unit: { en: 'Counter', zh: '繳費櫃檯' } },
  pharm:  { name: { en: 'Pharmacy Window 2', zh: '藥局 2 號窗口' },
            loc:  { en: 'Floor 1 · east end of the corridor', zh: '一樓 · 走廊東側底端' }, gid: 'rm-pharm2',
            zone: 'pharm', icon: 'pill', floor: '1F', code: '2', unit: { en: 'Window', zh: '藥局窗口' } },
};

/* Floor-plan route polylines (schematic coordinates, 800 x 512 viewBox).
   std = standard (escalator), free = step-free (elevator / flat). */
const ROUTES = {
  waitb: {
    dest: ROOMS.waitb,
    f1: { std: [[420,462],[420,378],[415,345],[290,345],[290,332]], free: [[420,462],[420,378],[415,345],[290,345],[290,332]] },
    f2: null,
    steps: {
      std: [
        { en: 'From the lobby, follow the central corridor past the information desk.', zh: '從大廳出發，沿服務台旁的中央走廊前進。' },
        { en: 'Waiting Area B is on the left, beside the Registration counters.', zh: 'B 候診區在左手邊、報到櫃檯旁。' },
      ],
      free: [
        { en: 'The whole route from the lobby is flat and step-free.', zh: '從大廳出發全程平坦、無階梯。' },
        { en: 'Waiting Area B is on the left, beside the Registration counters.', zh: 'B 候診區在左手邊、報到櫃檯旁。' },
      ],
    },
  },
  consult: {
    dest: ROOMS.consult,
    f1: { std: [[290,332],[290,345],[415,345],[490,345],[490,331]], free: [[290,332],[290,345],[415,345],[415,115],[490,115],[490,132]] },
    f2: { std: [[490,345],[415,345],[415,115],[440,115],[440,96]], free: [[490,132],[490,115],[440,115],[440,96]] },
    steps: {
      std: [
        { en: 'From Waiting Area B, follow the corridor to the escalator.', zh: '從 B 候診區沿走廊前往電扶梯。' },
        { en: 'Ride the escalator up to Floor 2.', zh: '搭電扶梯上二樓。' },
        { en: 'Turn left along the corridor.', zh: '左轉沿走廊前進。' },
        { en: 'Room 205 is on your right, beside Elevator B.', zh: '205 診間在右手邊、電梯 B 旁。' },
      ],
      free: [
        { en: 'From Waiting Area B, walk to Elevator B.', zh: '從 B 候診區走到電梯 B。' },
        { en: 'Take the elevator to Floor 2.', zh: '搭乘電梯上二樓。' },
        { en: 'Exit and turn left — Room 205 is a short distance ahead on the right.', zh: '出電梯後左轉，205 診間就在前方右手邊。' },
      ],
    },
  },
  test: {
    dest: ROOMS.test,
    f1: { std: [[490,345],[415,345],[415,115],[155,115],[155,96]], free: [[490,132],[490,115],[155,115],[155,96]] },
    f2: { std: [[440,96],[440,115],[415,115],[415,345],[490,345],[490,331]], free: [[440,96],[440,115],[415,115],[490,115],[490,132]] },
    steps: {
      std: [
        { en: 'Leave Room 205, turn left, and take the escalator down to Floor 1.', zh: '離開 205 診間左轉，搭電扶梯下一樓。' },
        { en: 'Follow the main corridor to the far (west) end.', zh: '沿主走廊走到最底（西側）。' },
        { en: 'The Blood Draw Station (110) is at the end, on your left.', zh: '抽血站（110）在走廊底端左手邊。' },
      ],
      free: [
        { en: 'Leave Room 205 and take Elevator B down to Floor 1.', zh: '離開 205 診間，搭電梯 B 下一樓。' },
        { en: 'Turn right and follow the main corridor to the far end.', zh: '右轉沿主走廊走到底。' },
        { en: 'The Blood Draw Station (110) is at the end, on your left.', zh: '抽血站（110）在走廊底端左手邊。' },
      ],
    },
  },
  pay: {
    dest: ROOMS.pay,
    f1: { std: [[155,96],[155,115],[498,115],[498,96]], free: [[155,96],[155,115],[498,115],[498,96]] },
    f2: null,
    steps: {
      std: [
        { en: 'From the Blood Draw Station, follow the main corridor to the right.', zh: '從抽血站沿主走廊向右前進。' },
        { en: 'The payment counters are ahead on the right — go to Counter C3.', zh: '繳費櫃檯在前方右側，請前往 C3。' },
      ],
      free: [
        { en: 'The whole route is flat and step-free.', zh: '此路線全程平坦、無階梯。' },
        { en: 'The payment counters are ahead on the right — go to Counter C3.', zh: '繳費櫃檯在前方右側，請前往 C3。' },
      ],
    },
  },
  pharm: {
    dest: ROOMS.pharm,
    f1: { std: [[498,96],[498,115],[665,115],[665,96]], free: [[498,96],[498,115],[665,115],[665,96]] },
    f2: null,
    steps: {
      std: [
        { en: 'After paying, walk to the right (east) end of the main corridor.', zh: '繳費後走到主走廊右側（東端）。' },
        { en: 'The pharmacy is straight ahead — collect your medication at Window 2.', zh: '藥局就在前方，請到 2 號窗口領藥。' },
      ],
      free: [
        { en: 'The whole route is flat and step-free.', zh: '此路線全程平坦、無階梯。' },
        { en: 'The pharmacy is straight ahead — collect your medication at Window 2.', zh: '藥局就在前方，請到 2 號窗口領藥。' },
      ],
    },
  },
};

/* ---------- Any place to any place ----------
   The routes above only cover the patient's own journey. This is a small graph
   of the same floor plan, so someone who scans a wall sign ("You are here") or
   simply says where they are can be sent to any destination. Coordinates are
   the schematic ones used above: [x, y, floor]. Nodes that have a name become
   landmarks in the written steps. Escalator edges are skipped for step-free. */
const PLAN = {
  nodes: {
    lobby: [420, 462, 1], info: [420, 378, 1], jS: [415, 345, 1], cWaitb: [290, 345, 1], waitb: [290, 332, 1],
    cW: [155, 345, 1], cReg: [90, 345, 1], reg: [90, 332, 1], cEsc: [490, 345, 1], esc1: [490, 331, 1],
    jC: [415, 115, 1], cElev: [490, 115, 1], elev1: [490, 132, 1], jW: [155, 115, 1], test: [155, 96, 1],
    cPay: [498, 115, 1], pay: [498, 96, 1], cPh: [665, 115, 1], pharm: [665, 96, 1],
    esc2: [490, 331, 2], cEsc2: [490, 345, 2], jS2: [415, 345, 2], jC2: [415, 115, 2], c205: [440, 115, 2],
    r205: [440, 96, 2], cElev2: [490, 115, 2], elev2: [490, 132, 2],
  },
  walk: [
    ['lobby', 'info'], ['info', 'jS'], ['jS', 'cWaitb'], ['cWaitb', 'waitb'], ['cWaitb', 'cW'], ['cW', 'cReg'], ['cReg', 'reg'],
    ['jS', 'cEsc'], ['cEsc', 'esc1'], ['jS', 'jC'], ['jC', 'cElev'], ['cElev', 'elev1'], ['cElev', 'cPay'], ['cPay', 'pay'],
    ['cPay', 'cPh'], ['cPh', 'pharm'], ['jC', 'jW'], ['jW', 'test'], ['cW', 'jW'],
    ['esc2', 'cEsc2'], ['cEsc2', 'jS2'], ['jS2', 'jC2'], ['jC2', 'c205'], ['c205', 'r205'], ['c205', 'cElev2'], ['cElev2', 'elev2'],
  ],
  lift: [['elev1', 'elev2']],
  esc: [['esc1', 'esc2']],
  /* what the person sees on the way */
  names: {
    lobby: { en: 'the Lobby', zh: '大廳' }, info: { en: 'the Information desk', zh: '服務台' },
    waitb: { en: 'Waiting Area B', zh: 'B 候診區' }, reg: { en: 'Registration', zh: '報到櫃檯' },
    elev1: { en: 'Elevator B', zh: '電梯 B' }, elev2: { en: 'Elevator B', zh: '電梯 B' },
    esc1: { en: 'the escalator', zh: '電扶梯' }, esc2: { en: 'the escalator', zh: '電扶梯' },
    test: { en: 'the Blood Draw Station', zh: '抽血站' }, pay: { en: 'the payment counters', zh: '繳費櫃檯' },
    pharm: { en: 'the Pharmacy', zh: '藥局' }, r205: { en: 'Room 205', zh: '205 診間' },
  },
  /* the floor-plan shape to highlight when a node is the destination */
  gids: { elev1: 'rm-elev', elev2: 'rm-elev2' },
};

/* Places a person can go. A place can have several nodes (a toilet on each
   floor): the nearest one wins. Same fields as ROOMS so the map header and
   zone colours work unchanged. */
const PLACES = {
  info:    { name: { en: 'Information desk', zh: '服務台' }, loc: { en: 'Floor 1 · main lobby', zh: '一樓 · 大廳' }, gid: 'rm-lobby',
             zone: 'info', icon: 'question', code: 'i', nodes: ['info'] },
  reg:     { name: { en: 'Registration counters', zh: '報到櫃檯' }, loc: { en: 'Floor 1 · west side', zh: '一樓 · 西側' }, gid: 'rm-reg',
             zone: 'checkin', icon: 'clipboard', code: 'R', nodes: ['reg'] },
  waitb:   Object.assign({ nodes: ['waitb'] }, ROOMS.waitb),
  consult: Object.assign({ nodes: ['r205'] }, ROOMS.consult),
  test:    Object.assign({ nodes: ['test'] }, ROOMS.test),
  pay:     Object.assign({ nodes: ['pay'] }, ROOMS.pay),
  pharm:   Object.assign({ nodes: ['pharm'] }, ROOMS.pharm),
  toilet:  { name: { en: 'Toilet', zh: '廁所' }, loc: { en: 'Beside Elevator B, each floor', zh: '電梯 B 旁，每層樓都有' }, gid: 'rm-elev',
             zone: 'info', icon: 'toilet', code: 'WC', nodes: ['elev1', 'elev2'] },
};
const PLACE_ORDER = ['toilet', 'info', 'reg', 'waitb', 'consult', 'test', 'pay', 'pharm'];

/* Where a wall sign can say "You are here". One QR code per spot: see signs.html. */
const HERE = {
  lobby: { node: 'lobby', zone: 'checkin', icon: 'pin', name: { en: 'Main lobby', zh: '大廳' }, floor: { en: 'Floor 1', zh: '一樓' } },
  reg:   { node: 'reg', zone: 'checkin', icon: 'clipboard', name: { en: 'Registration', zh: '報到櫃檯' }, floor: { en: 'Floor 1', zh: '一樓' } },
  waitb: { node: 'waitb', zone: 'wait', icon: 'hourglass', name: { en: 'Waiting Area B', zh: 'B 候診區' }, floor: { en: 'Floor 1', zh: '一樓' } },
  elev1: { node: 'elev1', zone: 'info', icon: 'wheelchair', name: { en: 'Elevator B', zh: '電梯 B' }, floor: { en: 'Floor 1', zh: '一樓' } },
  elev2: { node: 'elev2', zone: 'info', icon: 'wheelchair', name: { en: 'Elevator B', zh: '電梯 B' }, floor: { en: 'Floor 2', zh: '二樓' } },
  test:  { node: 'test', zone: 'test', icon: 'vial', name: { en: 'Blood Draw Station', zh: '抽血站' }, floor: { en: 'Floor 1', zh: '一樓' } },
  pay:   { node: 'pay', zone: 'pay', icon: 'receipt', name: { en: 'Payment counters', zh: '繳費櫃檯' }, floor: { en: 'Floor 1', zh: '一樓' } },
  pharm: { node: 'pharm', zone: 'pharm', icon: 'pill', name: { en: 'Pharmacy', zh: '藥局' }, floor: { en: 'Floor 1', zh: '一樓' } },
  r205:  { node: 'r205', zone: 'consult', icon: 'stethoscope', name: { en: 'Room 205', zh: '205 診間' }, floor: { en: 'Floor 2', zh: '二樓' } },
};

const PLAN_ADJ = (() => {
  const adj = {};
  Object.keys(PLAN.nodes).forEach((k) => { adj[k] = []; });
  const add = (a, b, kind, cost) => { adj[a].push({ to: b, kind, cost }); adj[b].push({ to: a, kind, cost }); };
  PLAN.walk.forEach(([a, b]) => { const p = PLAN.nodes[a], q = PLAN.nodes[b]; add(a, b, 'walk', Math.hypot(p[0] - q[0], p[1] - q[1])); });
  PLAN.lift.forEach(([a, b]) => add(a, b, 'lift', 70)); /* includes waiting for the lift */
  PLAN.esc.forEach(([a, b]) => add(a, b, 'esc', 45));
  return adj;
})();

/* cheapest path from one node to the nearest of several goals (Dijkstra) */
function planPath(from, goals, stepFree) {
  const dist = { [from]: 0 }, prev = {}, done = {};
  for (;;) {
    let u = null;
    Object.keys(dist).forEach((k) => { if (!done[k] && (u === null || dist[k] < dist[u])) u = k; });
    if (u === null) return null;
    if (goals.includes(u)) {
      const path = [u];
      while (prev[path[0]]) path.unshift(prev[path[0]]);
      return path;
    }
    done[u] = true;
    PLAN_ADJ[u].forEach((e) => {
      if (stepFree && e.kind === 'esc') return;
      const d = dist[u] + e.cost;
      if (dist[e.to] === undefined || d < dist[e.to]) { dist[e.to] = d; prev[e.to] = u; }
    });
  }
}

const FLOOR_ZH = { 1: '一', 2: '二' };

/* Same shape as an entry of ROUTES (plus .change), so the map screen draws it
   without caring where it came from. */
function planRoute(hereId, placeId) {
  const place = PLACES[placeId], start = HERE[hereId].node;
  const r = { dest: place, f1: { std: null, free: null }, f2: { std: null, free: null }, steps: {}, change: {} };
  ['std', 'free'].forEach((mode) => {
    const path = planPath(start, place.nodes, mode === 'free');
    if (!path) { r.steps[mode] = []; return; }
    const at = (id) => PLAN.nodes[id];
    [1, 2].forEach((f) => {
      const pts = path.filter((id) => at(id)[2] === f).map((id) => [at(id)[0], at(id)[1]]);
      r['f' + f][mode] = pts.length ? pts : null;
    });
    const last = path[path.length - 1];
    if (PLAN.gids[last]) r.dest = Object.assign({}, place, { gid: PLAN.gids[last] });
    const steps = [];
    for (let i = 1; i < path.length; i++) {
      const a = at(path[i - 1]), b = at(path[i]), id = path[i];
      if (a[2] !== b[2]) {
        const kind = PLAN_ADJ[path[i - 1]].find((e) => e.to === id).kind, up = b[2] > a[2];
        r.change[mode] = { kind, up, to: b[2] };
        steps.push(kind === 'lift'
          ? { en: `Take Elevator B ${up ? 'up' : 'down'} to Floor ${b[2]}.`, zh: `搭乘電梯 B${up ? '上' : '下'}${FLOOR_ZH[b[2]]}樓。` }
          : { en: `Ride the escalator ${up ? 'up' : 'down'} to Floor ${b[2]}.`, zh: `搭電扶梯${up ? '上' : '下'}${FLOOR_ZH[b[2]]}樓。` });
      } else if (PLAN.names[id] && i < path.length - 1) {
        steps.push({ en: `Walk to ${PLAN.names[id].en}.`, zh: `走到${PLAN.names[id].zh}。` });
      }
    }
    steps.push({ en: `Arrived: ${place.name.en}. ${place.loc.en}.`, zh: `抵達：${place.name.zh}。${place.loc.zh}。` });
    r.steps[mode] = steps;
  });
  return r;
}

/* Timeline stages shown on the tracker screen */
const STAGES = [
  { id: 'prepare', zone: 'checkin', icon: 'clipboard',   label: { en: 'Prepare & arrive', zh: '準備與抵達' } },
  { id: 'checkin', zone: 'checkin', icon: 'pen',         label: { en: 'Check in', zh: '報到' } },
  { id: 'wait',    zone: 'wait',    icon: 'hourglass',   label: { en: 'Wait for your turn', zh: '候診' } },
  { id: 'consult', zone: 'consult', icon: 'stethoscope', label: { en: 'Consultation', zh: '門診看診' } },
  { id: 'test',    zone: 'test',    icon: 'vial',        label: { en: 'Blood test', zh: '抽血檢驗' }, optional: true },
  { id: 'pay',     zone: 'pay',     icon: 'receipt',     label: { en: 'Pay & collect medication', zh: '繳費與領藥' } },
  { id: 'done',    zone: 'done',    icon: 'check',       label: { en: 'Visit complete', zh: '完成就診' } },
];

/* Communication aid option lists */
const REGIONS = {
  head:    { en: 'head', zh: '頭部' },
  neck:    { en: 'neck', zh: '頸部' },
  chest:   { en: 'chest', zh: '胸部' },
  abdomen: { en: 'abdomen', zh: '腹部' },
  pelvis:  { en: 'lower abdomen', zh: '下腹部' },
  armL:    { en: 'left arm', zh: '左手臂' },
  armR:    { en: 'right arm', zh: '右手臂' },
  legL:    { en: 'left leg', zh: '左腿' },
  legR:    { en: 'right leg', zh: '右腿' },
  back:    { en: 'back', zh: '背部' },
};

const FEELINGS = [
  { id: 'pain',     en: 'pain', zh: '痛' },
  { id: 'sore',     en: 'soreness', zh: '痠痛' },
  { id: 'cramp',    en: 'cramps', zh: '抽痛' },
  { id: 'burning',  en: 'a burning feeling', zh: '灼熱感' },
  { id: 'numb',     en: 'numbness', zh: '麻' },
  { id: 'pressure', en: 'pressure / tightness', zh: '悶、有壓迫感' },
];

const DURATIONS = [
  { id: 'today', en: 'since today', zh: '從今天開始' },
  { id: 'd13',   en: 'for 1–3 days', zh: '持續 1–3 天' },
  { id: 'w1',    en: 'for about a week', zh: '持續約一週' },
  { id: 'm1',    en: 'for over a month', zh: '持續超過一個月' },
];

const CERT_STEPS = [
  { en: 'Tell the doctor you need a medical certificate.', zh: '看診時告訴醫師您需要診斷證明書。' },
  { en: 'The doctor completes and signs the certificate.', zh: '由醫師開立並簽名。' },
  { en: 'Pay the certificate fee at Payment Counter C3.', zh: '至 C3 繳費櫃檯繳納證明書費用。' },
  { en: 'Get the official hospital stamp at the Medical Records Office (1F, Room 120).', zh: '至病歷室（一樓 120 室）加蓋院章。' },
  { en: 'Collect the stamped certificate.', zh: '領取蓋妥印章的證明書。' },
];

const BILL_ITEMS = [
  { en: 'Registration & consultation fee', zh: '掛號及門診費用', nt: 150 },
  { en: 'Blood test (partly covered by NHI)', zh: '血液檢驗（健保部分給付）', nt: 30 },
  { en: 'Medication', zh: '藥品費', nt: 80 },
  { en: 'Medical certificate fee', zh: '診斷證明書費', nt: 50, onlyIfCert: true },
];

const MEDS = [
  { name: { en: 'Omeprazole 20mg', zh: '泰克胃通 20 毫克' },
    use:  { en: '1 tablet after breakfast · 7 days', zh: '每天早餐飯後 1 顆 · 共 7 天' } },
  { name: { en: 'Acetaminophen 500mg', zh: '普拿疼 500 毫克' },
    use:  { en: '1 tablet when needed for pain · max 4/day', zh: '疼痛需要時服用 1 顆 · 每日最多 4 顆' } },
];
