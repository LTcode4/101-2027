import { defineStore } from 'pinia';
import type { QualitySettings } from 'src/game/quality';
import type { BirthInput } from 'src/fortune/ziwei';

const BIRTH_KEY = 'nye-fortune-birth';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

interface State {
  quality: QualitySettings | null;
  webgl2: boolean;
  birth: BirthInput | null;
}

export const useAppStore = defineStore('app', {
  state: (): State => ({
    quality: null,
    webgl2: true,
    birth: read<BirthInput | null>(BIRTH_KEY, null),
  }),
  actions: {
    setBirth(b: BirthInput) {
      this.birth = b;
      save(BIRTH_KEY, b);
    },
  },
});
