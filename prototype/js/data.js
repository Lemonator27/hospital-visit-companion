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

const ROOMS = {
  waitb:  { name: { en: 'Waiting Area B', zh: 'B 候診區' },
            loc:  { en: 'Floor 1 · beside Registration', zh: '一樓 · 報到櫃檯旁' }, gid: 'rm-waitb' },
  consult:{ name: { en: 'Consultation Room 205', zh: '205 診間' },
            loc:  { en: 'Floor 2 · beside Elevator B', zh: '二樓 · 電梯 B 旁' }, gid: 'rm-205' },
  test:   { name: { en: 'Blood Draw Station · 110', zh: '抽血站 · 110' },
            loc:  { en: 'Floor 1 · west end of the corridor', zh: '一樓 · 走廊西側底端' }, gid: 'rm-110' },
  pay:    { name: { en: 'Payment Counter C3', zh: 'C3 繳費櫃檯' },
            loc:  { en: 'Floor 1 · main corridor', zh: '一樓 · 主走廊' }, gid: 'rm-c3' },
  pharm:  { name: { en: 'Pharmacy Window 2', zh: '藥局 2 號窗口' },
            loc:  { en: 'Floor 1 · east end of the corridor', zh: '一樓 · 走廊東側底端' }, gid: 'rm-pharm2' },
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

/* Timeline stages shown on the tracker screen */
const STAGES = [
  { id: 'prepare', icon: '🧾', label: { en: 'Prepare & arrive', zh: '準備與抵達' } },
  { id: 'checkin', icon: '📝', label: { en: 'Check in', zh: '報到' } },
  { id: 'wait',    icon: '⏳', label: { en: 'Wait for your turn', zh: '候診' } },
  { id: 'consult', icon: '🩺', label: { en: 'Consultation', zh: '門診看診' } },
  { id: 'test',    icon: '🧪', label: { en: 'Blood test', zh: '抽血檢驗' }, optional: true },
  { id: 'pay',     icon: '💰', label: { en: 'Pay & collect medication', zh: '繳費與領藥' } },
  { id: 'done',    icon: '✅', label: { en: 'Visit complete', zh: '完成就診' } },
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
