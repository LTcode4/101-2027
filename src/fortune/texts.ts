import { locale } from 'src/i18n';
import type { Element } from './ganzhi';
import type { Bazi } from './bazi';
import { PALACE_NAMES, type Chart, type Hua, type YearFortune } from './ziwei';

const isEn = () => locale.value === 'en';

export const STAR_INFO: Record<string, { icon: string; color: string; line: string }> = {
  紫微: { icon: '紫', color: '#c48bff', line: '天生領袖' },
  天機: { icon: '機', color: '#6dd3ff', line: '點子王' },
  太陽: { icon: '陽', color: '#ffb347', line: '熱情發光' },
  武曲: { icon: '武', color: '#ffd36b', line: '理財行動派' },
  天同: { icon: '同', color: '#8ef0a8', line: '樂天福氣包' },
  廉貞: { icon: '廉', color: '#ff6b6b', line: '魅力有個性' },
  天府: { icon: '府', color: '#ffd36b', line: '穩重守財庫' },
  太陰: { icon: '陰', color: '#c9d6ff', line: '溫柔細膩' },
  貪狼: { icon: '貪', color: '#ff6fb5', line: '多才愛玩' },
  巨門: { icon: '巨', color: '#b0b8c4', line: '口才犀利' },
  天相: { icon: '相', color: '#7fe3d0', line: '熱心和事佬' },
  天梁: { icon: '梁', color: '#9fd36b', line: '愛照顧人' },
  七殺: { icon: '殺', color: '#ff5a5a', line: '衝鋒陷陣' },
  破軍: { icon: '破', color: '#5aa8ff', line: '破舊立新' },
};

export const PALACE_INFO: Record<string, { icon: string; label: string }> = {
  命宮: { icon: '命', label: '我自己' },
  兄弟: { icon: '兄', label: '手足' },
  夫妻: { icon: '夫', label: '感情' },
  子女: { icon: '子', label: '子女' },
  財帛: { icon: '財', label: '錢財' },
  疾厄: { icon: '疾', label: '健康' },
  遷移: { icon: '遷', label: '出外' },
  交友: { icon: '友', label: '人脈' },
  官祿: { icon: '官', label: '事業' },
  田宅: { icon: '田', label: '家宅' },
  福德: { icon: '福', label: '心情' },
  父母: { icon: '父', label: '長輩' },
};

export const HUA_WORD: Record<Hua, string> = { 祿: '好運', 權: '掌握', 科: '名聲', 忌: '小心' };

export const ELEMENT_COLOR: Record<Element, string> = {
  木: '綠色',
  火: '紅色',
  土: '黃色',
  金: '白色',
  水: '藍色',
};
export const ELEMENT_HEX: Record<Element, string> = {
  木: '#5fd37a',
  火: '#ff5a5a',
  土: '#e0b04a',
  金: '#f2f2f2',
  水: '#4aa8ff',
};
const ELEMENT_DIR: Record<Element, string> = {
  木: '東方',
  火: '南方',
  土: '中央',
  金: '西方',
  水: '北方',
};

export const STAR_EN: Record<string, { name: string; line: string }> = {
  紫微: { name: 'Emperor', line: 'Born leader' },
  天機: { name: 'Sage', line: 'Idea machine' },
  太陽: { name: 'Sun', line: 'Warm & shiny' },
  武曲: { name: 'General', line: 'Money in action' },
  天同: { name: 'Joy', line: 'Lucky chill bean' },
  廉貞: { name: 'Flame', line: 'Charming rebel' },
  天府: { name: 'Vault', line: 'Steady treasurer' },
  太陰: { name: 'Moon', line: 'Soft & sensitive' },
  貪狼: { name: 'Wolf', line: 'Party talent' },
  巨門: { name: 'Gate', line: 'Sharp tongue' },
  天相: { name: 'Minister', line: 'Peacemaker' },
  天梁: { name: 'Elder', line: 'Caretaker' },
  七殺: { name: 'Warrior', line: 'Charge ahead' },
  破軍: { name: 'Breaker', line: 'Out with the old' },
};
const PALACE_EN: Record<string, { name: string; label: string }> = {
  命宮: { name: 'Self', label: 'You' },
  兄弟: { name: 'Siblings', label: 'Siblings' },
  夫妻: { name: 'Love', label: 'Romance' },
  子女: { name: 'Kids', label: 'Children' },
  財帛: { name: 'Wealth', label: 'Money' },
  疾厄: { name: 'Health', label: 'Health' },
  遷移: { name: 'Travel', label: 'Going out' },
  交友: { name: 'Friends', label: 'Network' },
  官祿: { name: 'Career', label: 'Work' },
  田宅: { name: 'Home', label: 'Property' },
  福德: { name: 'Spirit', label: 'Mood' },
  父母: { name: 'Parents', label: 'Elders' },
};
export const ELEMENT_EN: Record<Element, string> = {
  木: 'Wood',
  火: 'Fire',
  土: 'Earth',
  金: 'Metal',
  水: 'Water',
};
const LOT_EN: Record<string, string> = {
  上上籤: 'Super Lucky',
  上籤: 'Lucky',
  中上籤: 'Pretty Good',
  中籤: 'Okay-ish',
  下籤: 'Bumpy Ride',
};
const HUA_EN: Record<Hua, string> = { 祿: 'L', 權: 'P', 科: 'F', 忌: 'X' };
const PILLAR_EN: Record<string, string> = { 年: 'Y', 月: 'M', 日: 'D', 時: 'H' };

export const starName = (n: string) => (isEn() ? STAR_EN[n]?.name ?? n : n);
export const starLine = (n: string) => (isEn() ? STAR_EN[n]?.line : STAR_INFO[n]?.line) ?? '';
export const palaceName = (n: string) => (isEn() ? PALACE_EN[n]?.name ?? n : n);
export const palaceLabel = (n: string) => (isEn() ? PALACE_EN[n].label : PALACE_INFO[n].label);
export const lotName = (l: string) => (isEn() ? LOT_EN[l] ?? l : l);
export const huaName = (h: Hua) => (isEn() ? HUA_EN[h] : h);
export const pillarLabel = (l: string) => (isEn() ? PILLAR_EN[l] ?? l : l);
export const juName = (chart: Chart) =>
  isEn() ? `${ELEMENT_EN[chart.ju.element]} ${chart.ju.num}` : chart.ju.name;
export const hourText = (zhRange: string) => (isEn() ? zhRange.replace(/^\S+\s*/, '') : zhRange);

export function palaceLine(chart: Chart, branch: number) {
  const p = chart.palaces[branch];
  let majors = p.stars.filter((s) => s.major);
  let borrowed = false;
  if (!majors.length) {
    majors = chart.palaces[(branch + 6) % 12].stars.filter((s) => s.major);
    borrowed = true;
  }
  const main = majors[0];
  const info = main ? STAR_INFO[main.name] : null;
  return {
    icon: info?.icon ?? '空',
    color: info?.color ?? '#ffd36b',
    line: info
      ? isEn()
        ? `${borrowed ? '(borrowed) ' : ''}${STAR_EN[main.name].line}`
        : `${borrowed ? '借：' : ''}${info.line}`
      : isEn()
        ? 'Free spirit'
        : '自由發揮',
    stars: majors.map((s) => starName(s.name)),
  };
}

export function yearCard(chart: Chart, yf: YearFortune, bazi: Bazi) {
  const head = palaceLine(chart, yf.ming);
  const at = (b: number | null) => (b === null ? null : chart.palaces[b].name);
  const lu = yf.hua.find((h) => h.hua === '祿');
  const ji = yf.hua.find((h) => h.hua === '忌');
  const luName = at(lu?.branch ?? null);
  const jiName = at(ji?.branch ?? null);
  const lucky = bazi.weakest;
  return {
    title: `${yf.year} 丁未年`,
    keyword: head.line,
    luck: luName ? `${PALACE_INFO[luName].label}旺` : '財運平穩',
    warn: jiName ? `${PALACE_INFO[jiName].label}留意` : '少說多做',
    color: ELEMENT_COLOR[lucky],
    dir: ELEMENT_DIR[lucky],
    mingName: chart.palaces[yf.ming].name,
  };
}

export function baziLine(b: Bazi) {
  if (isEn()) return `${ELEMENT_EN[b.strongest]} strong · needs ${ELEMENT_EN[b.weakest]}`;
  return `${b.strongest}旺 · 缺${b.weakest}`;
}

export { PALACE_NAMES };
