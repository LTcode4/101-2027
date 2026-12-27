declare module 'lunar-javascript' {
  export interface EightChar {
    getYear(): string;
    getMonth(): string;
    getDay(): string;
    getTime(): string;
  }
  export interface Lunar {
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getYearGanIndex(): number;
    getYearZhiIndex(): number;
    getTimeZhiIndex(): number;
    getEightChar(): EightChar;
  }
  export interface Solar {
    getLunar(): Lunar;
    next(days: number): Solar;
  }
  export const Solar: {
    fromYmd(y: number, m: number, d: number): Solar;
    fromYmdHms(y: number, m: number, d: number, h: number, mi: number, s: number): Solar;
  };
}
