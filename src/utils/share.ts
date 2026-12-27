import { domToCanvas } from 'modern-screenshot';

const PROBE_FILE = () => new File([new Uint8Array(1)], 'probe.png', { type: 'image/png' });

export function canShareImage(): boolean {
  if (typeof navigator === 'undefined' || !navigator.share || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [PROBE_FILE()] });
  } catch {
    return false;
  }
}

export async function captureTop(el: HTMLElement, cutY: number, name: string): Promise<File> {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const full = await domToCanvas(el, {
    scale,
    backgroundColor: '#000000',
    onCloneEachNode: (node) => {
      if (node instanceof HTMLElement && node.hasAttribute('data-no-shot')) {
        node.style.visibility = 'hidden';
      }
    },
  });
  const h = Math.max(1, Math.round(Math.min(cutY, el.clientHeight) * scale));
  const out = document.createElement('canvas');
  out.width = full.width;
  out.height = h;
  out.getContext('2d')?.drawImage(full, 0, 0, full.width, h, 0, 0, full.width, h);
  const blob = await new Promise<Blob | null>((resolve) => {
    out.toBlob(resolve, 'image/png');
  });
  if (!blob) throw new Error('capture failed');
  return new File([blob], name, { type: 'image/png' });
}

export type ShareResult = 'shared' | 'cancelled' | 'failed';
export async function shareImage(file: File, text: string, url: string): Promise<ShareResult> {
  try {
    await navigator.share({ files: [file], text: `${text}\n${url}` });
    return 'shared';
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export function downloadFile(file: File) {
  const href = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = href;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 10000);
}

export interface CaptureOptions {
  pad?: number;
}
const SHOT_BG = '#0b1638';

export async function captureEl(
  el: HTMLElement,
  name: string,
  { pad = 0 }: CaptureOptions = {},
): Promise<File> {
  const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const canvas = await domToCanvas(el, {
    scale,
    width: w + pad * 2,
    height: h + pad * 2,
    onCloneEachNode: (node) => {
      if (!(node instanceof HTMLElement || node instanceof SVGElement)) return;
      node.style.animation = 'none';
      node.style.transition = 'none';
      node.style.boxShadow = 'none';
      if (node.hasAttribute('data-no-shot')) node.style.visibility = 'hidden';
    },
    onCloneNode: (node) => {
      if (node instanceof HTMLElement) {
        node.style.transform = 'none';
        node.style.backfaceVisibility = 'visible';
        node.style.position = 'absolute';
        node.style.inset = 'auto';
        node.style.left = `${pad}px`;
        node.style.top = `${pad}px`;
        node.style.margin = '0';
        node.style.width = `${w}px`;
        node.style.height = `${h}px`;
      }
    },
  });
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d')!;
  ctx.fillStyle = SHOT_BG;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.shadowColor = 'rgb(255 211 107 / 45%)';
  ctx.shadowBlur = 30 * scale;
  ctx.fillRect((pad + 8) * scale, (pad + 8) * scale, (w - 16) * scale, (h - 16) * scale);
  ctx.shadowColor = 'transparent';
  ctx.drawImage(canvas, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => {
    out.toBlob(resolve, 'image/png');
  });
  if (!blob) throw new Error('capture failed');
  return new File([blob], name, { type: 'image/png' });
}
