import { buildChart, yearFortune, ziweiPos } from '../src/fortune/ziwei';
import { buildBazi, usefulGods, type Pillar } from '../src/fortune/bazi';
import { yearCard, baziLine } from '../src/fortune/texts';
import { drawLot, memeCard } from '../src/fortune/meme';
import { BRANCHES } from '../src/fortune/ganzhi';
let fail = 0;
const eq = (a: unknown, b: unknown, m: string) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    fail++;
    console.log('FAIL', m, a, b);
  }
};
const T: Record<number, string> = {
  2: '丑寅寅卯卯辰',
  3: '辰丑寅巳寅卯',
  4: '亥辰丑寅子巳',
  5: '午亥辰丑寅未',
  6: '酉午亥辰丑寅',
};
for (const ju of [2, 3, 4, 5, 6])
  for (let d = 1; d <= 6; d++) eq(BRANCHES[ziweiPos(d, ju)], T[ju][d - 1], `紫微 ${ju}局 ${d}日`);
for (let y = 1950; y < 2010; y += 7)
  for (let h = 0; h < 12; h += 5) {
    const c = buildChart({
      year: y,
      month: (y % 12) + 1,
      day: (y % 27) + 1,
      hour: h,
      gender: y % 2 ? 'M' : 'F',
    });
    const names = c.palaces.flatMap((p) => p.stars.map((s) => s.name));
    eq(names.length, 27, 'star count');
    eq(new Set(names).size, 27, 'unique');
    eq(c.palaces.flatMap((p) => p.stars.filter((s) => s.hua)).length, 4, 'sihua');
    eq(c.palaces[c.ming].name, '命宮', 'ming');
  }
const c = buildChart({ year: 1990, month: 6, day: 15, hour: 6, gender: 'M' });
eq([c.lunar.month, c.lunar.day, c.yearStem, c.yearBranch], [5, 23, 6, 6], 'lunar');
eq(BRANCHES[c.ming], '子', '命宮');
const b = buildBazi({ year: 1990, month: 6, day: 15, hour: 6, gender: 'M' });
eq(
  b.pillars.map((p) => p.text),
  ['庚午', '壬午', '辛亥', '甲午'],
  '八字',
);
const yf = yearFortune(c);
console.log(
  c.ju.name,
  '命宮',
  BRANCHES[c.ming],
  c.palaces[c.ming].stars.map((s) => s.name + (s.hua ?? '')).join(','),
  '身宮',
  BRANCHES[c.body],
);
console.log(
  c.palaces
    .map(
      (p) =>
        `${BRANCHES[p.branch]}${p.name}:${p.stars
          .filter((s) => s.major)
          .map((s) => s.name)
          .join('')}(${p.decade[0]})`,
    )
    .join(' '),
);
console.log(baziLine(b), yearCard(c, yf, b), 'age', yf.age);
eq(
  buildBazi({ year: 2024, month: 2, day: 3, hour: 6, gender: 'M' }).pillars[0].text,
  '癸卯',
  '立春前',
);
eq(
  buildBazi({ year: 2024, month: 2, day: 5, hour: 6, gender: 'M' }).pillars[0].text,
  '甲辰',
  '立春後',
);
const lc = buildChart({ year: 2023, month: 4, day: 10, hour: 0, gender: 'F' });
eq([lc.lunar.month, lc.lunar.leap, lc.lunar.day], [2, true, 20], '閏月');
console.log(fail ? `${fail} FAILED` : 'ALL OK');

{
  const full = (inp: Parameters<typeof buildChart>[0]) => {
    const ch = buildChart(inp);
    const bz = buildBazi(inp);
    const y = yearFortune(ch, 2027);
    const lot = drawLot(ch, bz);
    return JSON.stringify({ ch, bz, y, lot, card: memeCard(ch, y, bz, lot) });
  };
  const lots: Record<string, number> = {};
  let n = 0;
  for (let y = 1920; y <= 2026; y += 3)
    for (let m = 1; m <= 12; m += 5)
      for (const h of [0, 5, 11, null]) {
        const inp = {
          year: y,
          month: m,
          day: ((y + m) % 28) + 1,
          hour: h,
          gender: (y % 2 ? 'M' : 'F') as 'M' | 'F',
        };
        const a = full(inp);
        const b = full({ ...inp });
        eq(a === b, true, `deterministic ${y}-${m} ${h}`);
        const lot = drawLot(buildChart(inp), buildBazi(inp));
        lots[lot] = (lots[lot] ?? 0) + 1;
        n += 1;
      }
  console.log('決定性檢查', n, '組；卦分布', lots);
  console.log(fail ? `${fail} FAILED` : 'ALL OK (deterministic)');
}

{
  const inp = { year: 1990, month: 6, day: 15, hour: 6, gender: 'M' as const };
  const ch = buildChart(inp);
  const bz = buildBazi(inp);
  const y = yearFortune(ch, 2027);
  const card = memeCard(ch, y, bz, drawLot(ch, bz));
  let mm = ch.palaces[ch.ming].stars.filter((s) => s.major);
  if (!mm.length) mm = ch.palaces[(ch.ming + 6) % 12].stars.filter((s) => s.major);
  eq(card.star.name, mm[0]?.name ?? '空宮', '人設＝本命命宮主星');
  eq(
    Object.values(card.lucky).every((v) => typeof v === 'string' && v.length > 0),
    true,
    '開運四項',
  );
  console.log('卡片', card.persona, card.lucky, '最缺', bz.weakest);
  console.log(fail ? `${fail} FAILED` : 'ALL OK (card)');
}

{
  const P = (list: [number, number][]) =>
    list.map(([stem, branch], i) => ({
      label: (['年', '月', '日', '時'] as const)[i],
      stem,
      branch,
      text: '',
    })) as Pillar[];
  eq(
    usefulGods(
      P([
        [2, 6],
        [3, 5],
        [8, 2],
        [0, 4],
      ]),
    ),
    { strong: false, useGod: '水', joyGod: '金' },
    '身弱財旺 用神水',
  );
  eq(
    usefulGods(
      P([
        [6, 6],
        [8, 6],
        [7, 11],
        [0, 6],
      ]),
    ),
    { strong: false, useGod: '土', joyGod: '火' },
    '身弱殺旺 用神土',
  );
  eq(
    usefulGods(
      P([
        [8, 0],
        [9, 3],
        [0, 2],
        [1, 11],
      ]),
    ),
    { strong: true, useGod: '金', joyGod: '土' },
    '身強 用神金 喜神土',
  );
  eq(
    usefulGods(
      P([
        [6, 8],
        [6, 8],
        [6, 8],
        [6, 8],
      ]),
    ).useGod,
    '水',
    '全金 用神水',
  );
  {
    const u = { year: 1995, month: 8, day: 20, hour: 4, gender: 'M' as const };
    const ub = buildBazi(u);
    const uc = buildChart(u);
    const lk = memeCard(uc, yearFortune(uc, 2027), ub, drawLot(uc, ub)).lucky;
    eq(
      [ub.useGod, ub.joyGod, lk.color, lk.dir, lk.decor, lk.food],
      ['金', '土', '棕色', '西方', '白色珍珠', '豆腐'],
      '1995/8/20 辰',
    );
    const card95 = memeCard(uc, yearFortune(uc, 2027), ub, drawLot(uc, ub));
    eq([card95.job.title, card95.mascot.cat], ['公職／律師', 'law'], '1995/8/20 職位');
    const areas = memeCard(uc, yearFortune(uc, 2027), ub, drawLot(uc, ub)).areas;
    const pick = (l: string) => areas.find((a) => a.label === l);
    eq(
      [pick('賺錢')?.rate, pick('賺錢')?.text, pick('存錢')?.rate, pick('存錢')?.text],
      ['good', '財神親自上門', 'bad', '錢包有破洞'],
      '1995/8/20 賺錢存錢',
    );
    eq(drawLot(uc, ub), '中籤', '1995/8/20 籤');
  }
  const inp = { year: 1990, month: 6, day: 15, hour: 6, gender: 'M' as const };
  const ch = buildChart(inp);
  const bz = buildBazi(inp);
  const card = memeCard(ch, yearFortune(ch, 2027), bz, drawLot(ch, bz));
  console.log(
    '1990/6/15 午',
    bz.pillars.map((p) => p.text).join(' '),
    '日主',
    bz.dayMaster,
    bz.strong ? '身強' : '身弱',
    '用神',
    bz.useGod,
    '喜神',
    bz.joyGod,
    card.lucky,
  );
  console.log(fail ? `${fail} FAILED` : 'ALL OK (useful gods)');
}
