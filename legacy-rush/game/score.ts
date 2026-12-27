/** 遊戲時鐘：煙火 00:00 開始，約 00:05 結束後開始撤場 */
export const START_CLOCK = 5 * 60;

/** 抵達時間（從 00:00 起算的秒數）→ 星等。依真實跨年撤場經驗 */
export const STAR_LIMITS = [
  { stars: 5, by: 25 * 60 },
  { stars: 4, by: 32 * 60 },
  { stars: 3, by: 40 * 60 },
  { stars: 2, by: 50 * 60 },
];

export function starsOf(clockSec: number) {
  const hit = STAR_LIMITS.find((l) => clockSec <= l.by);
  return hit ? hit.stars : 1;
}

export function formatClock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600) % 24;
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatDuration(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return m > 0 ? `${m} 分 ${String(ss).padStart(2, '0')} 秒` : `${ss} 秒`;
}

export function starLimitLabel(stars: number) {
  const l = STAR_LIMITS.find((x) => x.stars === stars);
  return l ? formatClock(l.by).slice(0, 5) : '';
}
