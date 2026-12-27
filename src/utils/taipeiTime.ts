const TW_OFFSET = 8 * 3600 * 1000;

let offset = 0;
let source: 'net' | 'device' = 'device';
export const getTimeSource = () => source;

async function timedFetch(
  url: string,
  init: Parameters<typeof fetch>[1] = {},
  ms = 3000,
  needOk = true,
) {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), ms);
  try {
    const t0 = Date.now();
    const res = await fetch(url, { ...init, signal: ctl.signal, cache: 'no-store' });
    if (needOk && !res.ok) throw new Error(String(res.status));
    return { res, t0 };
  } finally {
    window.clearTimeout(timer);
  }
}

async function serverDate() {
  const sample = async () => {
    const { res, t0 } = await timedFetch(
      new URL('favicon.ico', document.baseURI).href,
      { method: 'HEAD', cache: 'no-store' },
      3000,
      false,
    );
    const date = Date.parse(res.headers.get('date') ?? '');
    if (!Number.isFinite(date)) throw new Error('no date');
    return { lo: date - Date.now(), hi: date + 1000 - t0 };
  };
  const wait = () =>
    new Promise<void>((r) => {
      setTimeout(r, 200);
    });
  const range = await [1, 2, 3, 4, 5].reduce(
    (prev) =>
      prev.then(async (acc) => {
        await wait();
        const b = await sample();
        return { lo: Math.max(acc.lo, b.lo), hi: Math.min(acc.hi, b.hi) };
      }),
    sample(),
  );
  return range.lo <= range.hi ? (range.lo + range.hi) / 2 : range.lo + 500;
}

const SOURCES: (() => Promise<number>)[] = [
  serverDate,
  async () => {
    const { res, t0 } = await timedFetch('https://worldtimeapi.org/api/timezone/Etc/UTC');
    const d = (await res.json()) as { utc_datetime: string };
    return Date.parse(d.utc_datetime) - (t0 + Date.now()) / 2;
  },
  async () => {
    const { res, t0 } = await timedFetch('https://timeapi.io/api/time/current/zone?timeZone=UTC');
    const d = (await res.json()) as { dateTime: string };
    return Date.parse(`${d.dateTime.slice(0, 23)}Z`) - (t0 + Date.now()) / 2;
  },
];

let syncing: Promise<void> | null = null;
export function syncTime() {
  if (!syncing) {
    syncing = SOURCES.reduce<Promise<boolean>>(
      (prev, read) =>
        prev.then(async (ok) => {
          if (ok) return true;
          try {
            const diff = await read();
            if (!Number.isFinite(diff)) return false;
            offset = diff;
            source = 'net';
            return true;
          } catch {
            return false;
          }
        }),
      Promise.resolve(false),
    ).then((ok) => {
      if (!ok) {
        offset = 0;
        source = 'device';
      }
    });
  }
  return syncing;
}

export const now = () => Date.now() + offset;

export const taipeiYear = (t = now()) => new Date(t + TW_OFFSET).getUTCFullYear();

export const nextTaipeiNewYear = (t = now()) => Date.UTC(taipeiYear(t) + 1, 0, 1) - TW_OFFSET;

export const rehearsalYear = (t = now()) =>
  taipeiYear(t) + (new Date(t + TW_OFFSET).getUTCMonth() < 6 ? 0 : 1);

export function taipeiClock(t = now()) {
  const d = new Date(t + TW_OFFSET);
  return [d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}

export const taipeiDay = (t = now()) => new Date(t + TW_OFFSET).getUTCDay();
