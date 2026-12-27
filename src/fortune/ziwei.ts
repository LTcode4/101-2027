import { Solar } from 'lunar-javascript';
import { BRANCHES, STEMS, mod, nayin, type Element } from './ganzhi';

export type Hua = '祿' | '權' | '科' | '忌';
export type Gender = 'M' | 'F';

export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number | null;
  gender: Gender;
}

export interface Star {
  name: string;
  major: boolean;
  hua?: Hua;
  tone?: 'good' | 'bad';
}

export interface Palace {
  branch: number;
  stem: number;
  name: string;
  stars: Star[];
  decade: [number, number];
  isBody: boolean;
}

export interface Chart {
  input: BirthInput;
  lunar: { year: number; month: number; day: number; leap: boolean };
  yearStem: number;
  yearBranch: number;
  hour: number;
  ming: number;
  body: number;
  ju: { element: Element; num: number; name: string };
  palaces: Palace[];
}

export const PALACE_NAMES = [
  '命宮',
  '兄弟',
  '夫妻',
  '子女',
  '財帛',
  '疾厄',
  '遷移',
  '交友',
  '官祿',
  '田宅',
  '福德',
  '父母',
];

const JU: Record<Element, number> = { 水: 2, 木: 3, 金: 4, 土: 5, 火: 6 };
const JU_NAME: Record<number, string> = {
  2: '水二局',
  3: '木三局',
  4: '金四局',
  5: '土五局',
  6: '火六局',
};

export const SIHUA: string[][] = [
  ['廉貞', '破軍', '武曲', '太陽'],
  ['天機', '天梁', '紫微', '太陰'],
  ['天同', '天機', '文昌', '廉貞'],
  ['太陰', '天同', '天機', '巨門'],
  ['貪狼', '太陰', '右弼', '天機'],
  ['武曲', '貪狼', '天梁', '文曲'],
  ['太陽', '武曲', '太陰', '天同'],
  ['巨門', '太陽', '文曲', '文昌'],
  ['天梁', '紫微', '左輔', '武曲'],
  ['破軍', '巨門', '太陰', '貪狼'],
];
const HUA_ORDER: Hua[] = ['祿', '權', '科', '忌'];

export function ziweiPos(day: number, ju: number) {
  let x = 0;
  while ((day + x) % ju !== 0) x += 1;
  const q = (day + x) / ju;
  return mod(2 + q - 1 + (x % 2 === 1 ? -x : x), 12);
}

const KUI_YUE: [number, number][] = [
  [1, 7],
  [0, 8],
  [11, 9],
  [11, 9],
  [1, 7],
  [0, 8],
  [1, 7],
  [6, 2],
  [3, 5],
  [3, 5],
];
export const LUCUN = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
function fireBell(yearBranch: number): [number, number] {
  const g = yearBranch % 4;
  if (g === 2) return [1, 3];
  if (g === 0) return [2, 10];
  if (g === 1) return [3, 10];
  return [9, 10];
}

export function buildChart(input: BirthInput): Chart {
  const hour = input.hour ?? 6;
  const lunarObj = Solar.fromYmdHms(input.year, input.month, input.day, 12, 0, 0).getLunar();
  const lm = lunarObj.getMonth();
  const leap = lm < 0;
  let month = Math.abs(lm);
  const day = lunarObj.getDay();
  if (leap && day > 15) month = (month % 12) + 1;
  const yearStem = lunarObj.getYearGanIndex();
  const yearBranch = lunarObj.getYearZhiIndex();

  const ming = mod(2 + month - 1 - hour, 12);
  const body = mod(2 + month - 1 + hour, 12);
  const yinStem = [2, 4, 6, 8, 0][yearStem % 5];
  const stemOf = (b: number) => mod(yinStem + b - 2, 10);
  const element = nayin(stemOf(ming), ming);
  const juNum = JU[element];

  const palaces: Palace[] = BRANCHES.map((_, b) => ({
    branch: b,
    stem: stemOf(b),
    name: PALACE_NAMES[mod(ming - b, 12)],
    stars: [],
    decade: [0, 0],
    isBody: b === body,
  }));
  const add = (b: number, name: string, major: boolean, tone?: Star['tone']) => {
    palaces[mod(b, 12)].stars.push({ name, major, tone });
  };

  const z = ziweiPos(day, juNum);
  const f = mod(4 - z, 12);
  [
    ['紫微', 0],
    ['天機', -1],
    ['太陽', -3],
    ['武曲', -4],
    ['天同', -5],
    ['廉貞', -8],
  ].forEach(([n, o]) => add(z + (o as number), n as string, true));
  [
    ['天府', 0],
    ['太陰', 1],
    ['貪狼', 2],
    ['巨門', 3],
    ['天相', 4],
    ['天梁', 5],
    ['七殺', 6],
    ['破軍', 10],
  ].forEach(([n, o]) => add(f + (o as number), n as string, true));

  add(4 + month - 1, '左輔', false, 'good');
  add(10 - (month - 1), '右弼', false, 'good');
  add(10 - hour, '文昌', false, 'good');
  add(4 + hour, '文曲', false, 'good');
  add(KUI_YUE[yearStem][0], '天魁', false, 'good');
  add(KUI_YUE[yearStem][1], '天鉞', false, 'good');
  const lc = LUCUN[yearStem];
  add(lc, '祿存', false, 'good');
  add(lc + 1, '擎羊', false, 'bad');
  add(lc - 1, '陀羅', false, 'bad');
  const [fire, bell] = fireBell(yearBranch);
  add(fire + hour, '火星', false, 'bad');
  add(bell + hour, '鈴星', false, 'bad');
  add(11 - hour, '地空', false, 'bad');
  add(11 + hour, '地劫', false, 'bad');

  SIHUA[yearStem].forEach((name, i) => {
    palaces.forEach((p) =>
      p.stars.forEach((s) => {
        if (s.name === name) s.hua = HUA_ORDER[i];
      }),
    );
  });

  const yang = yearStem % 2 === 0;
  const forward = (yang && input.gender === 'M') || (!yang && input.gender === 'F');
  for (let k = 0; k < 12; k += 1) {
    const b = mod(ming + (forward ? k : -k), 12);
    palaces[b].decade = [juNum + k * 10, juNum + k * 10 + 9];
  }

  return {
    input,
    lunar: { year: lunarObj.getYear(), month: Math.abs(lm), day, leap },
    yearStem,
    yearBranch,
    hour,
    ming,
    body,
    ju: { element, num: juNum, name: JU_NAME[juNum] },
    palaces,
  };
}

export interface YearFortune {
  year: number;
  stem: number;
  branch: number;
  ming: number;
  hua: { hua: Hua; star: string; branch: number | null }[];
  age: number;
  decadeBranch: number | null;
}

export function yearFortune(chart: Chart, year = 2027): YearFortune {
  const stem = mod(year - 4, 10);
  const branch = mod(year - 4, 12);
  const find = (name: string) => {
    const p = chart.palaces.find((pp) => pp.stars.some((s) => s.name === name));
    return p ? p.branch : null;
  };
  const age = year - chart.lunar.year + 1;
  const dec = chart.palaces.find((p) => age >= p.decade[0] && age <= p.decade[1]);
  return {
    year,
    stem,
    branch,
    ming: branch,
    hua: SIHUA[stem].map((star, i) => ({ hua: HUA_ORDER[i], star, branch: find(star) })),
    age,
    decadeBranch: dec ? dec.branch : null,
  };
}

export const sanfang = (b: number) => [b, mod(b + 6, 12), mod(b + 4, 12), mod(b - 4, 12)];

export const ganzhiText = (stem: number, branch: number) => `${STEMS[stem]}${BRANCHES[branch]}`;
