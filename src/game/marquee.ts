import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

const ROWS = 40;
const CELL = 8;
const FACE_W = 46;
const FACE_H = 17;
const PAD = 7;
const FONT = '"PingFang TC","Noto Sans TC","Helvetica Neue",sans-serif';

function tile(paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = CELL;
  c.height = CELL;
  paint(c.getContext('2d')!);
  return c;
}

const offTile = () =>
  tile((g) => {
    g.fillStyle = '#06041a';
    g.fillRect(0, 0, CELL, CELL);
    g.beginPath();
    g.arc(CELL / 2, CELL / 2, CELL * 0.38, 0, Math.PI * 2);
    g.fillStyle = '#17122e';
    g.fill();
  });

const beadTile = () =>
  tile((g) => {
    g.fillStyle = '#e8951c';
    g.fillRect(0, 0, CELL, CELL);
    const bead = g.createRadialGradient(CELL / 2, CELL / 2, 0, CELL / 2, CELL / 2, CELL * 0.56);
    bead.addColorStop(0, '#fff6d0');
    bead.addColorStop(0.5, '#ffd65a');
    bead.addColorStop(1, '#f0a024');
    g.fillStyle = bead;
    g.fillRect(0, 0, CELL, CELL);
  });

function buildTexture(text: string, repeats = 0) {
  const W = Math.round((ROWS * (FACE_W * 4)) / FACE_H) * CELL;
  const H = ROWS * CELL;
  const layer = document.createElement('canvas');
  layer.width = W;
  layer.height = H;
  const lg = layer.getContext('2d')!;
  const held = repeats === 4;
  const chars = Array.from(text);
  const measure = (fs: number) => {
    lg.font = `700 ${fs}px ${FONT}`;
    const track = fs * (held ? 0.08 : 0.2);
    const widths = chars.map((ch) =>
      ch === ' ' ? fs * (held ? 0.12 : 0.35) : lg.measureText(ch).width,
    );
    return {
      track,
      widths,
      textW: widths.reduce((sum, w) => sum + w, 0) + track * (chars.length - 1),
    };
  };
  const base = H * (held ? 0.86 : 0.74);
  let m = measure(base);
  const faceW = (W / 4) * 0.92;
  if (held && m.textW > faceW) m = measure((base * faceW) / m.textW);
  lg.textAlign = 'center';
  lg.textBaseline = 'middle';
  lg.fillStyle = '#fff';
  const n = repeats || Math.max(1, Math.floor(W / (m.textW + H * 1.2)));
  for (let i = 0; i < n; i += 1) {
    let x = ((i + 0.5) / n) * W - m.textW / 2;
    chars.forEach((ch, k) => {
      lg.fillText(ch, x + m.widths[k] / 2, H / 2 + H * 0.03);
      x += m.widths[k] + m.track;
    });
  }
  lg.globalCompositeOperation = 'source-in';
  lg.fillStyle = lg.createPattern(beadTile(), 'repeat')!;
  lg.fillRect(0, 0, W, H);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = g.createPattern(offTile(), 'repeat')!;
  g.fillRect(0, 0, W, H);
  g.drawImage(layer, 0, 0);
  g.fillStyle = '#3a2c12';
  g.fillRect(0, 0, W, 3);
  g.fillRect(0, H - 3, W, 3);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping;
  tex.anisotropy = 16;

  const gc = document.createElement('canvas');
  const GS = 0.2;
  const padPx = (PAD / FACE_H) * H;
  gc.width = Math.round(W * GS);
  gc.height = Math.round((H + padPx * 2) * GS);
  const gg = gc.getContext('2d')!;
  const far = gc.width * 2;
  gg.shadowColor = 'rgb(255,160,40)';
  gg.shadowBlur = 14;
  gg.shadowOffsetX = far;
  gg.drawImage(layer, -far, padPx * GS, W * GS, H * GS);
  const glow = new CanvasTexture(gc);
  glow.colorSpace = SRGBColorSpace;
  glow.wrapS = RepeatWrapping;
  return { tex, glow };
}

function ringGeometry(yb: number, yt: number, out: number) {
  const y0 = 168;
  const halfAt = (y: number) => 20 + (6 * (y - y0)) / 34 + out;
  const hb = halfAt(yb);
  const ht = halfAt(yt);
  const CORNERS: [number, number][] = [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ];
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let f = 0; f < 4; f += 1) {
    const [ax, az] = CORNERS[f];
    const [bx, bz] = CORNERS[f + 1];
    const base = pos.length / 3;
    pos.push(
      ax * hb,
      yb,
      az * hb,
      bx * hb,
      yb,
      bz * hb,
      bx * ht,
      yt,
      bz * ht,
      ax * ht,
      yt,
      az * ht,
    );
    uvs.push(f / 4, 0, (f + 1) / 4, 0, (f + 1) / 4, 1, f / 4, 1);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

export const MARQUEE_Y = 185;

export const MARQUEE_TEXT = '2027 新年快樂';

export function createMarquee(text = MARQUEE_TEXT) {
  const group = new Group();
  let { tex, glow } = buildTexture(text);
  let shown = text;
  let still = false;
  const mat = new MeshBasicMaterial({ map: tex, fog: false, toneMapped: false, side: DoubleSide });
  const glowMat = new MeshBasicMaterial({
    map: glow,
    fog: false,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
  const yb = MARQUEE_Y - FACE_H / 2;
  const yt = MARQUEE_Y + FACE_H / 2;
  group.add(new Mesh(ringGeometry(yb, yt, 0.6), mat));
  const glowMesh = new Mesh(ringGeometry(yb - PAD, yt + PAD, 1.2), glowMat);
  glowMesh.renderOrder = 5;
  group.add(glowMesh);
  let time = 0;
  return {
    group,
    update(dt: number) {
      time += dt;
      if (!still) tex.offset.x = (tex.offset.x + dt * 0.035) % 1;
      glow.offset.x = tex.offset.x;
      const k = 0.9 + Math.sin(time * 2.2) * 0.06 + (Math.random() - 0.5) * 0.05;
      mat.color.setScalar(1.35 * k);
      glowMat.opacity = (still ? 0.35 : 0.55) * k;
    },
    setText(next: string, hold = false) {
      if (next === shown && hold === still) return;
      shown = next;
      still = hold;
      const old = { tex, glow };
      ({ tex, glow } = buildTexture(next, hold ? 4 : 0));
      tex.offset.x = hold ? 0 : old.tex.offset.x;
      glow.offset.x = tex.offset.x;
      mat.map = tex;
      glowMat.map = glow;
      old.tex.dispose();
      old.glow.dispose();
    },
  };
}
