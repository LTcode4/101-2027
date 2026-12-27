export type DotTone = 'white' | 'green' | 'red' | 'gold' | 'blue' | 'gray' | 'hole';

export interface DotPart {
  d: string;
  tone: DotTone;
  rule?: 'nonzero' | 'evenodd';
  stroke?: number;
}

const star = (cx: number, cy: number, R: number, r: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r : R;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
};

export const STAR_ART: DotPart[] = [{ d: star(50, 54, 46, 20), tone: 'gold' }];
export const STAR_EMPTY: DotPart[] = [{ d: star(50, 54, 46, 20), tone: 'gray' }];

export const TOWER_ART: DotPart[] = (() => {
  const parts: DotPart[] = [];
  parts.push({ d: 'M49 0 L51 0 L51 14 L49 14 Z', tone: 'gold' });
  parts.push({ d: 'M46 14 L54 14 L55 22 L45 22 Z', tone: 'green' });
  for (let i = 0; i < 8; i += 1) {
    const y = 22 + i * 7;
    parts.push({
      d: `M43 ${y} L57 ${y} L59 ${y + 7} L41 ${y + 7} Z`
        .replace(/L59/, 'L59')
        .replace(/M43/, 'M43'),
      tone: i % 2 ? 'green' : 'blue',
    });
    parts.push({ d: `M41 ${y + 6.2} L59 ${y + 6.2} L59 ${y + 7} L41 ${y + 7} Z`, tone: 'gold' });
  }
  parts.push({ d: 'M40 78 L60 78 L64 100 L36 100 Z', tone: 'green' });
  return parts;
})();

export const METRO_ART: DotPart[] = [
  { d: 'M10 10 H90 V90 H10 Z', tone: 'white' },
  { d: 'M24 76 V26 L50 56 L76 26 V76', tone: 'blue', stroke: 12 },
];

export const UNLUCKY_ART: DotPart[] = [
  { d: 'M20 50 A16 16 0 0 1 36 30 A20 20 0 0 1 72 30 A14 14 0 0 1 82 52 Z', tone: 'gray' },
  { d: 'M52 50 L38 74 L50 74 L42 98 L66 66 L54 66 L62 50 Z', tone: 'gold' },
];

export const FAIL_ART: DotPart[] = [
  { d: 'M50 6 A44 44 0 1 1 49.9 6 Z', tone: 'red' },
  { d: 'M32 36 A6 6 0 1 1 31.9 36 Z M68 36 A6 6 0 1 1 67.9 36 Z', tone: 'hole' },
  { d: 'M30 74 Q50 56 70 74', tone: 'hole', stroke: 6 },
];
