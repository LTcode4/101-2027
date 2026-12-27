const SYNODIC = 29.530588853;
const NEW_MOON_2000 = Date.UTC(2000, 0, 6, 18, 14);

const NAMES = [
  { zh: '新月', en: 'New Moon', fun: { zh: '月亮請假中', en: 'Moon is off today' } },
  { zh: '眉月', en: 'Waxing Crescent', fun: { zh: '月亮在微笑', en: 'The moon is smiling' } },
  {
    zh: '上弦月',
    en: 'First Quarter',
    fun: { zh: '半顆也很努力', en: 'Half a moon, full effort' },
  },
  { zh: '盈凸月', en: 'Waxing Gibbous', fun: { zh: '快滿了再等等', en: 'Almost full, hold on' } },
  { zh: '滿月', en: 'Full Moon', fun: { zh: '今晚許願最靈', en: 'Best night for wishes' } },
  { zh: '虧凸月', en: 'Waning Gibbous', fun: { zh: '月亮在減肥', en: 'The moon is on a diet' } },
  { zh: '下弦月', en: 'Last Quarter', fun: { zh: '半顆月亮下班', en: 'Half moon, clocking out' } },
  { zh: '殘月', en: 'Waning Crescent', fun: { zh: '早起才看得到', en: 'Only early birds see it' } },
];

export interface MoonPhase {
  phase: number;
  illum: number;
  age: number;
  name: { zh: string; en: string };
  fun: { zh: string; en: string };
  next: { days: number; name: { zh: string; en: string } };
}

export function moonPhase(date = new Date()): MoonPhase {
  const days = (date.getTime() - NEW_MOON_2000) / 86400000;
  const age = ((days % SYNODIC) + SYNODIC) % SYNODIC;
  const phase = age / SYNODIC;
  const illum = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  const Q = SYNODIC / 4;
  const near = (d: number) => Math.abs(age - d) < 1 || Math.abs(age - d - SYNODIC) < 1;
  let idx: number;
  if (near(0)) idx = 0;
  else if (near(Q)) idx = 2;
  else if (near(2 * Q)) idx = 4;
  else if (near(3 * Q)) idx = 6;
  else idx = Math.floor(age / Q) * 2 + 1;
  const n = NAMES[idx];
  const toFull = (2 * Q - age + SYNODIC) % SYNODIC;
  const toNew = SYNODIC - age;
  const next =
    toFull < toNew
      ? { days: toFull, name: { zh: '滿月', en: 'full moon' } }
      : { days: toNew, name: { zh: '新月', en: 'new moon' } };
  return { phase, illum, age, name: { zh: n.zh, en: n.en }, fun: n.fun, next };
}

export function isLit(x: number, y: number, phase: number) {
  const k = Math.cos(phase * Math.PI * 2) * Math.sqrt(Math.max(0, 1 - y * y));
  return phase < 0.5 ? x > k : x < -k;
}
