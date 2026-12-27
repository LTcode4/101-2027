export type QualityTier = 'high' | 'mid' | 'low';

export interface QualitySettings {
  tier: QualityTier;
  pixelRatio: number;
  crowd: number;
  trees: number;
  fpsCap: number;
}

const PRESETS: Record<QualityTier, Omit<QualitySettings, 'tier'>> = {
  high: { pixelRatio: 2, crowd: 1000, trees: 3000, fpsCap: 0 },
  mid: { pixelRatio: 2, crowd: 700, trees: 1800, fpsCap: 0 },
  low: { pixelRatio: 1.5, crowd: 400, trees: 900, fpsCap: 30 },
};

interface NavigatorExt extends Navigator {
  deviceMemory?: number;
}

function hasWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    const ok = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

export function buildSettings(tier: QualityTier): QualitySettings {
  return { tier, ...PRESETS[tier] };
}

export interface DetectResult {
  settings: QualitySettings;
  webgl2: boolean;
}

export function detectQuality(): DetectResult {
  const nav = navigator as NavigatorExt;
  const webgl2 = hasWebGL2();

  const forced = new URLSearchParams(window.location.search).get('quality');
  if (forced === 'high' || forced === 'mid' || forced === 'low') {
    return { settings: buildSettings(forced), webgl2 };
  }

  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory;
  const isIOS =
    /iPhone|iPad|iPod/i.test(nav.userAgent) ||
    (/Macintosh/i.test(nav.userAgent) && nav.maxTouchPoints > 1);
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent);
  const shortSide = Math.min(window.screen.width, window.screen.height) * window.devicePixelRatio;

  let tier: QualityTier = 'mid';
  if (isIOS) {
    tier = shortSide >= 1080 ? 'high' : 'mid';
  } else if ((memory !== undefined && memory <= 2) || cores <= 4 || shortSide < 720) {
    tier = 'low';
  } else if ((!isMobile || cores >= 6) && (memory === undefined || memory >= 4)) {
    tier = 'high';
  }

  return { settings: buildSettings(tier), webgl2 };
}

const MIN_RATIO = 1.25;

export function degrade(settings: QualitySettings): boolean {
  if (settings.pixelRatio <= MIN_RATIO) return false;
  settings.pixelRatio = Math.max(MIN_RATIO, settings.pixelRatio / 1.2);
  return true;
}
