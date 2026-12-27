import { defineStore } from 'pinia';
import type { GameResult } from 'src/game/NyeGame';
import type { QualitySettings } from 'src/game/quality';
import type { RouteId } from 'src/game/routes';

const BEST_KEY = 'nye-rush-best';
const TUTORIAL_KEY = 'nye-rush-tutorial-seen';
const ROUTE_KEY = 'nye-rush-route';
const UNLUCKY_KEY = 'nye-rush-unlucky';

type BestMap = Partial<Record<RouteId, { clock: number; stars: number }>>;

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
    return true;
  } catch {
    return false;
  }
}

interface State {
  quality: QualitySettings | null;
  webgl2: boolean;
  best: BestMap;
  lastResult: GameResult | null;
  isNewBest: boolean;
  tutorialSeen: boolean;
  routeId: RouteId;
  motionGranted: boolean;
  unluckySeen: string[];
}

export const useAppStore = defineStore('app', {
  state: (): State => ({
    quality: null,
    webgl2: true,
    best: read<BestMap>(BEST_KEY, {}),
    lastResult: null,
    isNewBest: false,
    tutorialSeen: read<boolean>(TUTORIAL_KEY, false),
    routeId: read<RouteId>(ROUTE_KEY, 'G17'),
    motionGranted: false,
    unluckySeen: read<string[]>(UNLUCKY_KEY, []),
  }),
  getters: {
    bestOverall: (state) => {
      const list = Object.values(state.best).filter(Boolean) as { clock: number; stars: number }[];
      return list.length ? Math.min(...list.map((b) => b.clock)) : 0;
    },
  },
  actions: {
    setRoute(id: RouteId) {
      this.routeId = id;
      save(ROUTE_KEY, id);
    },
    markTutorialSeen() {
      this.tutorialSeen = true;
      save(TUTORIAL_KEY, true);
    },
    submitResult(result: GameResult) {
      this.lastResult = result;
      this.isNewBest = false;
      if (result.success) {
        const prev = this.best[result.routeId];
        if (!prev || result.clock < prev.clock) {
          this.isNewBest = true;
          this.best = {
            ...this.best,
            [result.routeId]: { clock: result.clock, stars: result.stars },
          };
          save(BEST_KEY, this.best);
        }
      }
      if (result.unlucky && result.ending && !this.unluckySeen.includes(result.ending.id)) {
        this.unluckySeen = [...this.unluckySeen, result.ending.id];
        save(UNLUCKY_KEY, this.unluckySeen);
      }
    },
  },
});
