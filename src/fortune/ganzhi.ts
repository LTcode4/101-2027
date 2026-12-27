export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const ZODIAC = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];
export const HOUR_RANGES = BRANCHES.map((b, i) => {
  const from = (i * 2 + 23) % 24;
  return `${b}時 ${from}–${(from + 2) % 24}`;
});

export type Element = '木' | '火' | '土' | '金' | '水';
export const ELEMENTS: Element[] = ['木', '火', '土', '金', '水'];
export const STEM_ELEMENT: Element[] = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
export const BRANCH_ELEMENT: Element[] = [
  '水',
  '土',
  '木',
  '木',
  '土',
  '火',
  '火',
  '土',
  '金',
  '金',
  '土',
  '水',
];

export const mod = (n: number, m: number) => ((n % m) + m) % m;

export const jiaziIndex = (stem: number, branch: number) => mod(6 * stem - 5 * branch, 60);

const NAYIN = '金火木土金火水土金木水土火木水金火木土金火水土金木水土火木水';
export const nayin = (stem: number, branch: number) =>
  NAYIN[Math.floor(jiaziIndex(stem, branch) / 2)] as Element;

export const genOf = (e: Element) => ELEMENTS[(ELEMENTS.indexOf(e) + 1) % 5];
export const motherOf = (e: Element) => ELEMENTS[(ELEMENTS.indexOf(e) + 4) % 5];
export const ctlOf = (e: Element) => ELEMENTS[(ELEMENTS.indexOf(e) + 2) % 5];
export const ctlByOf = (e: Element) => ELEMENTS[(ELEMENTS.indexOf(e) + 3) % 5];
