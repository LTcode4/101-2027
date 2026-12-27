import { Solar } from 'lunar-javascript';
import {
  BRANCHES,
  BRANCH_ELEMENT,
  ELEMENTS,
  STEMS,
  STEM_ELEMENT,
  ctlByOf,
  ctlOf,
  genOf,
  motherOf,
  type Element,
} from './ganzhi';
import type { BirthInput } from './ziwei';

const STEMS_S = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES_S = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export interface Pillar {
  label: '年' | '月' | '日' | '時';
  stem: number;
  branch: number;
  text: string;
}

export interface Bazi {
  pillars: Pillar[];
  count: Record<Element, number>;
  strongest: Element;
  weakest: Element;
  dayMaster: Element;
  strong: boolean;
  useGod: Element;
  joyGod: Element;
}

const HOT_2027: Element[] = ['火', '土'];

export function usefulGods(pillars: Pillar[]) {
  const score = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
  pillars.forEach((p, i) => {
    if (i !== 2) score[STEM_ELEMENT[p.stem]] += 1;
    score[BRANCH_ELEMENT[p.branch]] += i === 1 ? 3 : 1;
  });
  const dm = STEM_ELEMENT[pillars[2].stem];
  const help = [dm, motherOf(dm)];
  const drain = [genOf(dm), ctlOf(dm), ctlByOf(dm)];
  const sum = (list: Element[]) => list.reduce((a, e) => a + score[e], 0);
  const strong = sum(help) >= sum(drain);
  const pickWeakest = (list: Element[]) =>
    [...list].sort(
      (a, b) =>
        score[a] - score[b] ||
        Number(HOT_2027.includes(a)) - Number(HOT_2027.includes(b)) ||
        list.indexOf(a) - list.indexOf(b),
    )[0];
  let useGod: Element;
  if (strong) useGod = pickWeakest(drain);
  else {
    const top = [...drain].sort(
      (a, b) => score[b] - score[a] || drain.indexOf(a) - drain.indexOf(b),
    )[0];
    useGod = top === ctlOf(dm) ? dm : motherOf(dm);
  }
  return { strong, useGod, joyGod: motherOf(useGod) };
}

export function buildBazi(input: BirthInput): Bazi {
  const h = input.hour === null ? 12 : input.hour * 2;
  const ec = Solar.fromYmdHms(input.year, input.month, input.day, h, 0, 0)
    .getLunar()
    .getEightChar();
  const raw = [ec.getYear(), ec.getMonth(), ec.getDay(), input.hour === null ? null : ec.getTime()];
  const labels: Pillar['label'][] = ['年', '月', '日', '時'];
  const pillars: Pillar[] = [];
  raw.forEach((gz, i) => {
    if (!gz) return;
    const stem = STEMS_S.indexOf(gz[0]);
    const branch = BRANCHES_S.indexOf(gz[1]);
    pillars.push({ label: labels[i], stem, branch, text: `${STEMS[stem]}${BRANCHES[branch]}` });
  });
  const count = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
  pillars.forEach((p) => {
    count[STEM_ELEMENT[p.stem]] += 1;
    count[BRANCH_ELEMENT[p.branch]] += 1;
  });
  const sorted = [...ELEMENTS].sort((a, b) => count[b] - count[a]);
  return {
    pillars,
    count,
    strongest: sorted[0],
    weakest: sorted[sorted.length - 1],
    dayMaster: STEM_ELEMENT[pillars[2].stem],
    ...usefulGods(pillars),
  };
}
