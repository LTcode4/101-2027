/**
 * 關卡闖關層：三線跑酷（向左滑／向右滑換線、往上滑跳、往下滑溜）。
 *
 * - 障礙全是台灣街頭生活感：倒地機車、躺平柴犬、粉紅垃圾袋、打翻的珍奶（要跳）、
 *   新年快樂布條、曬衣竿、網美自拍棒（要滑）、雞排攤、廣場舞阿姨、阿嬤菜籃車、
 *   放〈給愛麗絲〉的垃圾車（要換線）
 * - 紅包：一條直線放在「過得去」的那一線，撿到 −1 秒，連撿有連擊
 * - 被撞 +3 秒並跌倒；跳過／滑過 −0.5 秒
 * - 最後一關：「閘門人龍」魔王，發光那一線衝刺撞過去才會扣血
 * - 每關三顆任務星：標準時間內、紅包 70%、零失誤
 */
import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBlobShadowMaterial, createDitherMaterial, createGlowMaterial } from './dither';
import { personGeometry } from './models';
import type { PathInfo } from './path';
import { sound } from './sound';

export type CourseEvent =
  | { type: 'pickup'; combo: number; bonus: number }
  | { type: 'hit'; what: string }
  | { type: 'nearMiss' }
  | { type: 'bossHit'; hp: number; max: number }
  | { type: 'bossDown' }
  | { type: 'bossBump' }
  | { type: 'clear'; kind: 'low' | 'high' | 'block' };

export interface PlayerProbe {
  x: number;
  z: number;
  r: number;
  /** 全速衝刺中（可撞魔王） */
  dashing: boolean;
  /** 受傷後無敵時間中 */
  invuln: boolean;
  /** 沿線距離 */
  s: number;
  /** 橫向位置（右正） */
  lat: number;
  /** 離地高度 */
  y: number;
  /** 滑行中 */
  slide: boolean;
}

/* eslint-disable no-bitwise */
/** 固定種子亂數（同一路線同一關，配置永遠一樣，方便練習與比時間） */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/* eslint-enable no-bitwise */

const tmpM = new Matrix4();
const tmpQ = new Quaternion();
const tmpS = new Vector3();
const tmpP = new Vector3();
const dummy = new Object3D();

const clean = (list: BufferGeometry[]) =>
  mergeGeometries(
    list.map((g) => {
      const n = g.index ? g.toNonIndexed() : g;
      Object.keys(n.attributes).forEach((k) => {
        if (k !== 'position' && k !== 'normal' && k !== 'uv') n.deleteAttribute(k);
      });
      return n;
    }),
  )!;

// ───────────── 共用幾何與材質（整場遊戲共用一份） ─────────────
// eslint-disable-next-line no-use-before-define
let shared: ReturnType<typeof makeShared> | null = null;
function makeShared() {
  return {
    envelope: clean([
      new BoxGeometry(0.55, 0.8, 0.08),
      new BoxGeometry(0.57, 0.12, 0.1).translate(0, 0.18, 0),
      new SphereGeometry(0.09, 6, 4).translate(0, 0.05, 0.06),
    ]),
    envelopeMat: createGlowMaterial('red', { emissive: 1, glow: true }),
    envelopeGlow: createBlobShadowMaterial(0.5, 1.2, 'gold'),
    barricade: clean([
      new BoxGeometry(1.45, 0.16, 0.08).translate(0, 0.95, 0),
      new BoxGeometry(1.45, 0.16, 0.08).translate(0, 0.55, 0),
      new BoxGeometry(0.08, 1.05, 0.08).translate(-0.65, 0.52, 0),
      new BoxGeometry(0.08, 1.05, 0.08).translate(0.65, 0.52, 0),
      new BoxGeometry(0.5, 0.06, 0.5).translate(-0.65, 0.03, 0),
      new BoxGeometry(0.5, 0.06, 0.5).translate(0.65, 0.03, 0),
    ]),
    barricadeMat: createDitherMaterial({ tint: 'red', albedo: 1, emissive: 0.25 }),
    barricadeLight: createGlowMaterial('gold', { emissive: 1, glow: true }),
    stick: new CylinderGeometry(0.05, 0.05, 1, 5).rotateZ(Math.PI / 2).translate(0.5, 0, 0),
    stickMat: createDitherMaterial({ albedo: 0.9, emissive: 0.1 }),
    phone: new BoxGeometry(0.3, 0.5, 0.06),
    phoneMat: createGlowMaterial('white', { emissive: 1, glow: true }),
    person: personGeometry(true, 1, 0),
    personMats: [
      createDitherMaterial({ tint: 'pink', albedo: 0.9, emissive: 0.08, ink: true }),
      createDitherMaterial({ tint: 'purple', albedo: 0.9, emissive: 0.08, ink: true }),
      createDitherMaterial({ tint: 'blue', albedo: 0.9, emissive: 0.08, ink: true }),
    ],
    wave: new RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2),
    waveMat: createGlowMaterial('red', { emissive: 0.9, glow: true }),
    puddle: new CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    puddleMat: createGlowMaterial('blue', { emissive: 0.3 }),
    zone: new RingGeometry(0, 1, 32).rotateX(-Math.PI / 2),
    edge: new RingGeometry(0.92, 1, 32).rotateX(-Math.PI / 2),
    edgeMat: createGlowMaterial('red', { emissive: 1, glow: true }),
    arch: clean([
      new BoxGeometry(0.6, 6, 0.6).translate(-5, 3, 0),
      new BoxGeometry(0.6, 6, 0.6).translate(5, 3, 0),
      new BoxGeometry(10.6, 1.1, 0.4).translate(0, 6.2, 0),
    ]),
    archMat: createGlowMaterial('gold', { emissive: 0.8, glow: true }),
  };
}

// ───────────── 生活感障礙（三線跑酷） ─────────────
/** low＝要跳過、high＝要滑過、block＝要換線 */
type ObstacleKind = 'low' | 'high' | 'block';

interface Obstacle {
  name: string;
  /** 撞到時的搞笑字卡 */
  hitText: string;
  kind: ObstacleKind;
  /** 目前沿線位置（會移動的障礙會變） */
  s: number;
  lat: number;
  halfW: number;
  depth: number;
  root: Object3D;
  hitCd: number;
  nearCd: number;
  cleared: boolean;
  update(dt: number, t: number, p: PlayerProbe): void;
}

const mesh = (geo: BufferGeometry, mat: ShaderMaterial, x = 0, y = 0, z = 0) => {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};

// eslint-disable-next-line no-use-before-define
let mats: ReturnType<typeof makeMats> | null = null;
function makeMats() {
  return {
    red: createDitherMaterial({ tint: 'red', albedo: 0.95, emissive: 0.12 }),
    blue: createDitherMaterial({ tint: 'blue', albedo: 0.95, emissive: 0.1 }),
    gold: createDitherMaterial({ tint: 'gold', albedo: 1, emissive: 0.15 }),
    white: createDitherMaterial({ tint: 'white', albedo: 0.9, emissive: 0.08 }),
    pink: createDitherMaterial({ tint: 'pink', albedo: 1, emissive: 0.15 }),
    purple: createDitherMaterial({ tint: 'purple', albedo: 0.95, emissive: 0.1 }),
    green: createDitherMaterial({ tint: 'green', albedo: 0.9, emissive: 0.1 }),
    wood: createDitherMaterial({ tint: 'wood', albedo: 0.7, emissive: 0.05 }),
    dark: createDitherMaterial({ albedo: 0.25 }),
    glowGold: createGlowMaterial('gold', { emissive: 1, glow: true }),
    glowRed: createGlowMaterial('red', { emissive: 0.8, glow: true }),
    glowWhite: createGlowMaterial('white', { emissive: 1, glow: true }),
  };
}

function person(mat = 0) {
  const S = shared!;
  return new Mesh(S.person, S.personMats[mat % S.personMats.length]);
}

// ── 模型（原點在地面中心，x＝橫向、z＝沿路方向） ──
function scooterModel(r: () => number) {
  const M = mats!;
  const g = new Group();
  const body = [M.red, M.blue, M.white][Math.floor(r() * 3)];
  // 倒在地上的機車：側躺
  g.add(mesh(new BoxGeometry(1.7, 0.42, 0.55), body, 0, 0.32, 0));
  g.add(mesh(new BoxGeometry(0.75, 0.14, 0.5), M.dark, -0.15, 0.6, 0));
  g.add(mesh(new CylinderGeometry(0.3, 0.3, 0.14, 12), M.dark, -0.75, 0.12, 0.05));
  g.add(mesh(new CylinderGeometry(0.3, 0.3, 0.14, 12), M.dark, 0.75, 0.12, 0.05));
  g.add(mesh(new BoxGeometry(0.1, 0.1, 0.9), M.white, 0.85, 0.55, 0));
  g.add(mesh(new SphereGeometry(0.12, 8, 6), M.glowGold, 0.95, 0.42, 0));
  g.rotation.y = (r() - 0.5) * 0.5;
  return g;
}

function shibaModel() {
  const M = mats!;
  const g = new Group();
  // 躺平露肚子的柴犬
  g.add(mesh(new CapsuleGeometry(0.3, 0.7, 4, 10).rotateZ(Math.PI / 2), M.gold, 0, 0.3, 0));
  g.add(mesh(new SphereGeometry(0.26, 10, 8).scale(1.4, 0.5, 1), M.white, 0, 0.55, 0));
  g.add(mesh(new SphereGeometry(0.28, 10, 8), M.gold, 0.62, 0.32, 0));
  g.add(mesh(new SphereGeometry(0.15, 8, 6), M.white, 0.82, 0.3, 0));
  g.add(mesh(new ConeGeometry(0.09, 0.18, 6).rotateZ(-Math.PI / 2), M.gold, 0.66, 0.36, 0.2));
  g.add(mesh(new ConeGeometry(0.09, 0.18, 6).rotateZ(-Math.PI / 2), M.gold, 0.66, 0.36, -0.2));
  const legs = new Group();
  [
    [-0.3, 0.17],
    [-0.3, -0.17],
    [0.3, 0.17],
    [0.3, -0.17],
  ].forEach(([x, z]) =>
    legs.add(mesh(new CylinderGeometry(0.06, 0.06, 0.35, 5), M.gold, x, 0.68, z)),
  );
  g.add(legs);
  g.add(mesh(new SphereGeometry(0.14, 6, 5), M.gold, -0.62, 0.45, 0));
  g.userData.legs = legs;
  return g;
}

function bagsModel(w: number, r: () => number) {
  const M = mats!;
  const g = new Group();
  // 臺北市專用垃圾袋（粉紅）堆成一排
  const n = Math.max(3, Math.round(w / 0.75));
  for (let i = 0; i < n; i += 1) {
    const rad = 0.32 + r() * 0.14;
    const x = -w / 2 + (i + 0.5) * (w / n);
    g.add(
      mesh(
        new SphereGeometry(rad, 8, 6).scale(1, 0.85, 1),
        M.pink,
        x,
        rad * 0.8,
        (r() - 0.5) * 0.3,
      ),
    );
    g.add(mesh(new SphereGeometry(0.08, 5, 4), M.pink, x, rad * 1.6, 0));
  }
  return g;
}

function bobaModel(w: number) {
  const M = mats!;
  const g = new Group();
  // 打翻一整箱珍奶：奶茶灘＋倒地的杯子＋珍珠
  g.add(
    mesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(w / 2, 1, 0.9), M.wood, 0, 0.04, 0),
  );
  for (let i = 0; i < 4; i += 1) {
    const x = -w / 2 + 0.5 + (i * (w - 1)) / 3;
    g.add(
      mesh(new CylinderGeometry(0.16, 0.12, 0.5, 8).rotateZ(Math.PI / 2), M.white, x, 0.18, 0.1),
    );
    g.add(mesh(new CylinderGeometry(0.02, 0.02, 0.4, 4), M.pink, x + 0.2, 0.42, 0.1));
  }
  for (let i = 0; i < 14; i += 1)
    g.add(
      mesh(
        new SphereGeometry(0.06, 5, 4),
        M.dark,
        Math.sin(i * 7.3) * w * 0.45,
        0.07,
        Math.cos(i * 3.1) * 0.6,
      ),
    );
  return g;
}

function bannerModel(w: number) {
  const M = mats!;
  const g = new Group();
  // 兩個人撐著「新年快樂」紅布條（文字用金色點點代替）
  [-1, 1].forEach((sd) => {
    const p = person(sd > 0 ? 0 : 1);
    p.position.set((sd * w) / 2, 0, 0.3);
    g.add(p);
    g.add(mesh(new CylinderGeometry(0.04, 0.04, 2.6, 5), M.wood, (sd * w) / 2, 1.3, 0));
  });
  g.add(mesh(new BoxGeometry(w, 0.75, 0.05), M.glowRed, 0, 2.05, 0));
  for (let i = 0; i < 4; i += 1)
    g.add(
      mesh(new BoxGeometry(0.45, 0.45, 0.07), M.glowGold, -w * 0.33 + (i * w * 0.66) / 3, 2.05, 0),
    );
  return g;
}

function laundryModel(w: number, r: () => number) {
  const M = mats!;
  const g = new Group();
  // 公寓騎樓的竹竿曬衣架：衣服、褲子、還有一件內褲
  [-1, 1].forEach((sd) => {
    g.add(
      mesh(
        new CylinderGeometry(0.04, 0.05, 2.3, 5).rotateZ(0.25),
        M.dark,
        (sd * w) / 2 - 0.3,
        1.1,
        0,
      ),
    );
    g.add(
      mesh(
        new CylinderGeometry(0.04, 0.05, 2.3, 5).rotateZ(-0.25),
        M.dark,
        (sd * w) / 2 + 0.3,
        1.1,
        0,
      ),
    );
  });
  g.add(
    mesh(new CylinderGeometry(0.05, 0.05, w + 0.6, 6).rotateZ(Math.PI / 2), M.wood, 0, 2.15, 0),
  );
  const cloth = [M.white, M.blue, M.gold, M.purple, M.green];
  const n = Math.max(3, Math.floor(w / 0.8));
  for (let i = 0; i < n; i += 1) {
    const x = -w / 2 + 0.4 + (i * (w - 0.8)) / (n - 1);
    const under = i === Math.floor(n / 2);
    const h = under ? 0.3 : 0.6 + r() * 0.3;
    g.add(
      mesh(
        new BoxGeometry(under ? 0.4 : 0.55, h, 0.04),
        under ? M.pink : cloth[i % 5],
        x,
        2.1 - h / 2,
        0,
      ),
    );
  }
  return g;
}

function selfieModel(w: number) {
  const M = mats!;
  const g = new Group();
  // 網美用超長自拍棒橫跨整條路
  const p = person(2);
  p.position.set(-w / 2 - 0.3, 0, 0);
  g.add(p);
  g.add(
    mesh(new CylinderGeometry(0.035, 0.035, w + 0.4, 5).rotateZ(Math.PI / 2), M.white, 0, 1.75, 0),
  );
  g.add(mesh(new BoxGeometry(0.2, 0.36, 0.05), M.glowWhite, w / 2 + 0.1, 1.85, 0));
  return g;
}

function stallModel() {
  const M = mats!;
  const g = new Group();
  // 雞排攤：推車、玻璃櫃、發光招牌、大陽傘
  g.add(mesh(new BoxGeometry(2, 0.95, 1.2), M.wood, 0, 0.6, 0));
  g.add(mesh(new BoxGeometry(1.8, 0.4, 1), M.glowWhite, 0, 1.28, 0));
  g.add(mesh(new BoxGeometry(1.9, 0.45, 0.08), M.glowGold, 0, 2.05, -0.55));
  g.add(mesh(new CylinderGeometry(0.15, 0.15, 0.25, 8), M.dark, -0.5, 0.06, 0.5));
  g.add(mesh(new CylinderGeometry(0.15, 0.15, 0.25, 8), M.dark, 0.5, 0.06, 0.5));
  g.add(mesh(new CylinderGeometry(0.04, 0.04, 2.6, 5), M.white, 0.9, 1.3, 0.4));
  g.add(mesh(new ConeGeometry(1.6, 0.6, 10), M.red, 0.9, 2.8, 0.4));
  const v = person(1);
  v.position.set(0, 0, 0.9);
  g.add(v);
  return g;
}

function auntiesModel(w: number) {
  const M = mats!;
  const g = new Group();
  // 廣場舞阿姨團：拿著扇子一起跳
  const ppl: Object3D[] = [];
  for (let i = 0; i < 3; i += 1) {
    const p = person(i);
    p.position.set(-w / 3 + (i * w) / 3, 0, (i % 2) * 0.4);
    p.add(mesh(new CircleGeometry(0.35, 10), M.pink, 0.4, 1.9, 0));
    g.add(p);
    ppl.push(p);
  }
  g.userData.dancers = ppl;
  return g;
}

function grandmaModel() {
  const M = mats!;
  const g = new Group();
  // 阿嬤推著菜籃車，完全不看路
  const p = person(1);
  p.position.set(0, 0, 0.6);
  g.add(p);
  g.add(mesh(new BoxGeometry(0.55, 0.6, 0.45), M.red, 0, 0.6, -0.2));
  g.add(mesh(new SphereGeometry(0.2, 8, 6), M.green, 0.05, 1, -0.2));
  g.add(mesh(new BoxGeometry(0.05, 0.9, 0.05), M.dark, 0, 0.8, 0.15));
  g.add(
    mesh(new CylinderGeometry(0.12, 0.12, 0.08, 8).rotateZ(Math.PI / 2), M.dark, -0.25, 0.12, -0.2),
  );
  g.add(
    mesh(new CylinderGeometry(0.12, 0.12, 0.08, 8).rotateZ(Math.PI / 2), M.dark, 0.25, 0.12, -0.2),
  );
  return g;
}

function truckModel() {
  const M = mats!;
  const g = new Group();
  // 黃色垃圾車（車頭朝玩家），後斗開著
  g.add(mesh(new BoxGeometry(2.4, 2.3, 4), M.gold, 0, 1.55, -0.8));
  g.add(mesh(new BoxGeometry(2.3, 1.9, 1.6), M.white, 0, 1.35, 2));
  g.add(mesh(new BoxGeometry(2.1, 0.7, 0.05), M.glowWhite, 0, 1.8, 2.81));
  g.add(mesh(new SphereGeometry(0.16, 8, 6), M.glowGold, -0.85, 0.75, 2.82));
  g.add(mesh(new SphereGeometry(0.16, 8, 6), M.glowGold, 0.85, 0.75, 2.82));
  g.add(mesh(new BoxGeometry(2.5, 0.25, 0.3), M.green, 0, 2.75, -0.8));
  [-1.6, 1.8].forEach((z) =>
    [-1, 1].forEach((sd) =>
      g.add(
        mesh(
          new CylinderGeometry(0.45, 0.45, 0.3, 12).rotateZ(Math.PI / 2),
          M.dark,
          sd * 1.15,
          0.45,
          z,
        ),
      ),
    ),
  );
  return g;
}

interface ObstacleSpec {
  type: string;
  lane: number;
  /** 佔幾線（1、2 或 3） */
  span: number;
}

function makeObstacle(
  path: PathInfo,
  s: number,
  spec: ObstacleSpec,
  laneW: number,
  r: () => number,
): Obstacle {
  const lat = spec.lane * laneW;
  const w = spec.span === 1 ? Math.min(2.4, laneW * 0.75) : spec.span * laneW - 0.6;
  let root: Object3D;
  let kind: ObstacleKind = 'block';
  let name = '';
  let hitText = '';
  let depth = 1;
  let halfW = w / 2;
  let speed = 0;
  let music = false;
  switch (spec.type) {
    case 'scooter':
      root = scooterModel(r);
      kind = 'low';
      name = '機車';
      hitText = '被機車絆倒 🛵';
      halfW = 0.95;
      break;
    case 'shiba':
      root = shibaModel();
      kind = 'low';
      name = '柴犬';
      hitText = '踩到柴犬 🐕';
      halfW = 0.8;
      break;
    case 'bags':
      root = bagsModel(w, r);
      kind = 'low';
      name = '垃圾袋';
      hitText = '跌進垃圾堆';
      break;
    case 'boba':
      root = bobaModel(w);
      kind = 'low';
      name = '珍奶';
      hitText = '珍奶滑倒 🧋';
      depth = 1.6;
      break;
    case 'banner':
      root = bannerModel(w);
      kind = 'high';
      name = '布條';
      hitText = '臉撞布條 🧧';
      depth = 0.6;
      break;
    case 'laundry':
      root = laundryModel(w, r);
      kind = 'high';
      name = '曬衣竿';
      hitText = '內褲蓋臉 🩲';
      depth = 0.6;
      break;
    case 'selfie':
      root = selfieModel(w);
      kind = 'high';
      name = '自拍棒';
      hitText = '入鏡了 📸';
      depth = 0.5;
      break;
    case 'stall':
      root = stallModel();
      name = '雞排攤';
      hitText = '撞進雞排攤 🍗';
      halfW = 1.1;
      depth = 1.4;
      break;
    case 'aunties':
      root = auntiesModel(w);
      name = '廣場舞';
      hitText = '被拉去跳舞 💃';
      depth = 1.2;
      break;
    case 'grandma':
      root = grandmaModel();
      name = '阿嬤';
      hitText = '阿嬤：看路啦！';
      halfW = 0.7;
      depth = 1.4;
      speed = 1.4;
      break;
    default:
      root = truckModel();
      root.scale.x = w / 2.4;
      name = '垃圾車';
      hitText = '差點被收走 🚛';
      depth = 5.6;
      speed = 2.2;
      music = true;
  }
  let cur = s;
  let started = false;
  const place = () => {
    const at = path.at(cur);
    root.position.set(at.x + at.nx * lat, 0, at.z + at.nz * lat);
    // 模型的 x 軸＝路的橫向（左手邊為 -x），z＝前進方向；會動的障礙朝向玩家
    root.rotation.y = Math.atan2(at.dx, at.dz) + (speed > 0 ? Math.PI : 0);
  };
  place();
  const o: Obstacle = {
    name,
    hitText,
    kind,
    s,
    lat,
    halfW,
    depth,
    root,
    hitCd: 0,
    nearCd: 0,
    cleared: false,
    update(dt, t, p) {
      // 會動的：玩家接近才開始往玩家方向走
      if (speed > 0 && (started || s - p.s < 42)) {
        if (!started && music) sound.garbageTruck();
        started = true;
        cur -= speed * dt;
        o.s = cur;
        place();
      }
      const legs = root.userData.legs as Object3D | undefined;
      if (legs) legs.rotation.x = Math.sin(t * 14) * 0.15;
      const dancers = root.userData.dancers as Object3D[] | undefined;
      dancers?.forEach((d, i) => {
        d.rotation.y = Math.sin(t * 4 + i) * 0.8;
        d.position.y = Math.abs(Math.sin(t * 6 + i)) * 0.15;
      });
    },
  };
  return o;
}

// ───────────── 魔王：閘門人龍（橫跨三線，發光的那一線才撞得開） ─────────────
function laneWall(path: PathInfo, wallS: number, laneW: number, hp: number) {
  const S = shared!;
  const root = new Group();
  const at = path.at(wallS);
  const rotY = Math.atan2(-at.dx, -at.dz);
  const lanes: { people: Mesh[]; ring: Mesh }[] = [];
  const all: { m: Mesh; base: Vector3; fly: Vector3 }[] = [];
  for (let lane = -1; lane <= 1; lane += 1) {
    const people: Mesh[] = [];
    for (let row = 0; row < 2; row += 1) {
      for (let k = 0; k < 3; k += 1) {
        const lat = lane * laneW + (k - 1) * Math.min(1.1, laneW / 3);
        const back = row * 0.9;
        const m = new Mesh(S.person, S.personMats[(k + row + lane + 3) % 3]);
        const base = new Vector3(
          at.x + at.nx * lat + at.dx * back,
          0,
          at.z + at.nz * lat + at.dz * back,
        );
        m.position.copy(base);
        m.rotation.y = rotY;
        m.scale.setScalar(1.15);
        root.add(m);
        all.push({ m, base, fly: new Vector3() });
        if (row === 0) people.push(m);
      }
    }
    const ring = new Mesh(S.zone, createBlobShadowMaterial(0.5, 1, 'gold'));
    ring.scale.set(laneW * 0.55, 1, laneW * 0.55);
    ring.position.set(at.x + at.nx * lane * laneW, 0.1, at.z + at.nz * lane * laneW);
    ring.renderOrder = 1;
    root.add(ring);
    lanes.push({ people, ring });
  }
  const weakMat = createGlowMaterial('gold', { emissive: 0.9, glow: true });
  let life = hp;
  let shake = 0;
  let hitCd = 0;
  let downT = -1;
  let weak = 1;
  let weakT = 0;
  const order = [1, 0, 2, 1, 2, 0];
  let oi = 0;
  return {
    root,
    max: hp,
    get hp() {
      return life;
    },
    get down() {
      return life <= 0;
    },
    resolve(
      pos: { x: number; z: number },
      ps: number,
      plat: number,
      rad: number,
      dashing: boolean,
    ): 'hit' | 'down' | 'bump' | null {
      if (life <= 0 || ps < wallS - 0.8 - rad) return null;
      // 彈回 3 公尺
      const back = path.at(wallS - 3.5);
      pos.x = back.x + back.nx * plat;
      pos.z = back.z + back.nz * plat;
      const lane = Math.max(-1, Math.min(1, Math.round(plat / laneW)));
      if (lane + 1 !== weak || !dashing || hitCd > 0) return 'bump';
      hitCd = 0.5;
      life -= 1;
      shake = 1;
      if (life <= 0) {
        downT = 0;
        all.forEach((p) => {
          p.fly.set((Math.random() - 0.5) * 14, 9 + Math.random() * 6, (Math.random() - 0.5) * 14);
        });
        return 'down';
      }
      return 'hit';
    },
    update(dt: number, t: number) {
      hitCd = Math.max(0, hitCd - dt);
      shake = Math.max(0, shake - dt * 3);
      if (downT >= 0) {
        downT += dt;
        all.forEach((p) => {
          p.fly.y -= 25 * dt;
          p.m.position.addScaledVector(p.fly, dt);
          p.m.rotation.x += dt * 8;
          if (p.m.position.y < -3) p.m.visible = false;
        });
        lanes.forEach((l) => {
          l.ring.visible = false;
        });
        return;
      }
      weakT += dt;
      if (weakT > 1.3) {
        weakT = 0;
        oi = (oi + 1) % order.length;
        weak = order[oi];
      }
      lanes.forEach((l, i) => {
        l.ring.visible = i === weak;
        l.people.forEach((m, k) => {
          m.material = i === weak ? weakMat : S.personMats[(k + i) % 3];
        });
      });
      all.forEach((p, i) => {
        const j = Math.sin(t * 9 + i) * (0.05 + shake * 0.35);
        p.m.position.set(p.base.x + j, Math.abs(Math.sin(t * 7 + i)) * 0.12, p.base.z - j);
      });
    },
  };
}

/** 一排障礙的組合：保證至少有一條路（空線、可跳或可滑） */
const LOW = ['scooter', 'shiba', 'bags', 'boba'];
const HIGH = ['banner', 'laundry', 'selfie'];
const BLOCK = ['stall', 'aunties', 'grandma'];

function rowPattern(k: number, stageIndex: number, r: () => number): ObstacleSpec[] {
  const pick = (list: string[]) => list[Math.floor(r() * list.length)];
  const lane = () => Math.floor(r() * 3) - 1;
  // 第一關前三排是教學：換線 → 跳 → 滑
  if (stageIndex === 0 && k === 0) return [{ type: 'stall', lane: 0, span: 1 }];
  if (stageIndex === 0 && k === 1) return [{ type: pick(['bags', 'boba']), lane: 0, span: 3 }];
  if (stageIndex === 0 && k === 2) return [{ type: 'banner', lane: 0, span: 3 }];
  const roll = r();
  const hard = Math.min(1, 0.25 + stageIndex * 0.2);
  if (roll < 0.22) return [{ type: pick(['bags', 'boba']), lane: 0, span: 3 }];
  if (roll < 0.4) return [{ type: pick(HIGH), lane: 0, span: 3 }];
  if (roll < 0.52 && hard > 0.4) {
    // 垃圾車佔兩線，剩下一線放可跳的
    const free = r() < 0.5 ? -1 : 1;
    return [
      { type: 'truck', lane: -free * 0.5, span: 2 },
      { type: pick(LOW), lane: free, span: 1 },
    ];
  }
  if (roll < 0.75) {
    // 兩線擋住、一線空
    const free = lane();
    return [-1, 0, 1]
      .filter((l) => l !== free)
      .map((l) => ({ type: r() < hard ? pick(BLOCK) : pick(LOW), lane: l, span: 1 }));
  }
  // 單一障礙
  return [{ type: r() < 0.5 ? pick(BLOCK) : pick(LOW), lane: lane(), span: 1 }];
}

export interface StageScore {
  time: number;
  par: number;
  pickups: number;
  total: number;
  hits: number;
  stars: [boolean, boolean, boolean];
}

/** 一關的闖關內容 */
export class StageCourse {
  readonly group = new Group();

  private obstacles: Obstacle[] = [];

  private envelopes: InstancedMesh;

  private envGlow: InstancedMesh;

  private envPos: { x: number; z: number; y: number; taken: boolean; t: number }[] = [];

  private boss: ReturnType<typeof laneWall> | null = null;

  private lastPickup = -10;

  private clock = 0;

  combo = 0;

  hits = 0;

  pickups = 0;

  readonly par: number;

  constructor(
    private path: PathInfo,
    stageIndex: number,
    stageCount: number,
    readonly laneW: number,
    seed: number,
  ) {
    if (!shared) shared = makeShared();
    if (!mats) mats = makeMats();
    const S = shared;
    const r = rng(seed);
    const L = path.length;
    const isLast = stageIndex === stageCount - 1;
    const end = L - (isLast ? 24 : 14);

    // ── 一排一排的生活感障礙 ──
    const rows: { s: number; specs: ObstacleSpec[] }[] = [];
    const gap0 = Math.max(13, 24 - stageIndex * 3);
    let k = 0;
    for (let s = 24; s < end; s += gap0 + r() * 8) {
      const specs = rowPattern(k, stageIndex, r);
      rows.push({ s, specs });
      specs.forEach((sp) => {
        const o = makeObstacle(path, s, sp, laneW, r);
        this.obstacles.push(o);
        this.group.add(o.root);
      });
      k += 1;
    }
    this.par = Math.round(L / 4.6 + rows.length * 0.3 + (isLast ? 8 : 0));

    // ── 紅包：每兩排之間一條直線，放在下一排「過得去」的那一線 ──
    let prev = 6;
    rows.concat([{ s: end + 10, specs: [] }]).forEach((row) => {
      const blocked = new Set<number>();
      row.specs.forEach((sp) => {
        if (sp.span >= 3) return;
        if (sp.type === 'truck') {
          blocked.add(Math.floor(sp.lane));
          blocked.add(Math.ceil(sp.lane));
        } else if (BLOCK.includes(sp.type)) blocked.add(sp.lane);
      });
      const free = [-1, 0, 1].filter((l) => !blocked.has(l));
      const lane = free[Math.floor(r() * free.length)] ?? 0;
      const from = prev + 4;
      const to = Math.min(row.s - 3, L - 4);
      for (let s = from; s < to; s += 2.6) {
        const at = path.at(s);
        this.envPos.push({
          x: at.x + at.nx * lane * laneW,
          z: at.z + at.nz * lane * laneW,
          y: 2.35,
          taken: false,
          t: r() * 6,
        });
      }
      prev = row.s;
    });

    const n = Math.max(1, this.envPos.length);
    this.envelopes = new InstancedMesh(S.envelope, S.envelopeMat, n);
    this.envGlow = new InstancedMesh(S.zone, S.envelopeGlow, n);
    this.envGlow.renderOrder = 1;
    this.envelopes.count = this.envPos.length;
    this.envGlow.count = this.envPos.length;
    this.envelopes.frustumCulled = false;
    this.envGlow.frustumCulled = false;
    this.envPos.forEach((e, i) => {
      tmpP.set(e.x, 0.12, e.z);
      tmpQ.identity();
      tmpS.setScalar(1.1);
      tmpM.compose(tmpP, tmpQ, tmpS);
      this.envGlow.setMatrixAt(i, tmpM);
    });
    this.group.add(this.envelopes, this.envGlow);

    // ── 終點拱門 / 魔王 ──
    if (isLast) {
      this.boss = laneWall(path, L - 10, laneW, 3 + Math.min(3, stageCount - 1));
      this.group.add(this.boss.root);
    } else {
      const arch = new Mesh(S.arch, S.archMat);
      const at = path.at(L);
      arch.position.set(at.x, 0, at.z);
      arch.rotation.y = Math.atan2(at.dx, at.dz);
      arch.scale.x = Math.max(1, (laneW * 3) / 10);
      this.group.add(arch);
    }
  }

  get total() {
    return this.envPos.length;
  }

  get bossHp() {
    return this.boss ? { hp: Math.max(0, this.boss.hp), max: this.boss.max } : null;
  }

  /** 終點是否已開放（魔王倒下或沒有魔王） */
  get open() {
    return !this.boss || this.boss.down;
  }

  /** 教學提示：前方 14 公尺內的前幾個障礙該怎麼過 */
  hintAt(s: number, lane: number, laneW: number, upTo = 3): string | null {
    const o = this.obstacles
      .slice(0, upTo + 2)
      .find((x) => x.s - s > 0 && x.s - s < 14 && Math.abs(lane * laneW - x.lat) < x.halfW + 0.5);
    if (!o || this.obstacles.indexOf(o) > upTo) return null;
    if (o.kind === 'low') return '↑';
    if (o.kind === 'high') return '↓';
    return '← →';
  }

  /** 魔王人牆的阻擋 */
  resolve(pos: { x: number; z: number }, p: PlayerProbe): CourseEvent | null {
    if (!this.boss) return null;
    const res = this.boss.resolve(pos, p.s, p.lat, p.r, p.dashing);
    if (res === 'hit') return { type: 'bossHit', hp: this.boss.hp, max: this.boss.max };
    if (res === 'down') return { type: 'bossDown' };
    if (res === 'bump') return { type: 'bossBump' };
    return null;
  }

  update(dt: number, t: number, p: PlayerProbe): CourseEvent[] {
    this.clock += dt;
    const out: CourseEvent[] = [];
    this.obstacles.forEach((o) => {
      const near = o.s - p.s < 110 && p.s - o.s < 25;
      o.root.visible = near;
      if (!near) return;
      o.update(dt, t, p);
      o.hitCd = Math.max(0, o.hitCd - dt);
      const da = Math.abs(p.s - o.s) - o.depth / 2 - p.r * 0.6;
      const dl = Math.abs(p.lat - o.lat) - o.halfW - p.r * 0.5;
      if (da >= 0 || dl >= 0) {
        // 剛通過：跳過／滑過成功 → 漂亮！
        if (o.cleared && p.s > o.s + o.depth / 2) {
          o.cleared = false;
          out.push({ type: 'clear', kind: o.kind });
        }
        return;
      }
      const dodged = (o.kind === 'low' && p.y > 0.45) || (o.kind === 'high' && p.slide);
      if (dodged) {
        o.cleared = o.hitCd <= 0;
        return;
      }
      if (!p.invuln && o.hitCd <= 0) {
        o.hitCd = 2;
        o.cleared = false;
        this.hits += 1;
        this.combo = 0;
        out.push({ type: 'hit', what: o.hitText });
      }
    });

    // 紅包
    this.envPos.forEach((e, i) => {
      if (e.taken) {
        if (e.t < 0.4) {
          e.t += dt;
          const kk = e.t / 0.4;
          dummy.position.set(e.x, e.y + kk * 2.5, e.z);
          dummy.scale.setScalar(1.8 * (1 - kk) + 0.01);
          dummy.rotation.set(0, t * 12, 0);
          dummy.updateMatrix();
          this.envelopes.setMatrixAt(i, dummy.matrix);
        }
        return;
      }
      e.t += dt;
      dummy.position.set(e.x, e.y + Math.sin(e.t * 3) * 0.18, e.z);
      dummy.rotation.set(0, e.t * 2.2, 0);
      dummy.scale.setScalar(1.5);
      dummy.updateMatrix();
      this.envelopes.setMatrixAt(i, dummy.matrix);
      if (Math.hypot(p.x - e.x, p.z - e.z) < p.r + 0.9) {
        e.taken = true;
        e.t = 0;
        tmpM.makeScale(0, 0, 0);
        this.envGlow.setMatrixAt(i, tmpM);
        this.envGlow.instanceMatrix.needsUpdate = true;
        this.combo = this.clock - this.lastPickup < 2.5 ? this.combo + 1 : 1;
        this.lastPickup = this.clock;
        this.pickups += 1;
        const bonus = 1 + Math.floor(this.combo / 5) * 0.5;
        out.push({ type: 'pickup', combo: this.combo, bonus });
      }
    });
    this.envelopes.instanceMatrix.needsUpdate = true;
    if (this.clock - this.lastPickup > 2.5 && this.combo > 0) this.combo = 0;

    this.boss?.update(dt, t);
    return out;
  }

  score(time: number): StageScore {
    const { total } = this;
    return {
      time,
      par: this.par,
      pickups: this.pickups,
      total,
      hits: this.hits,
      stars: [time <= this.par, total === 0 || this.pickups / total >= 0.7, this.hits === 0],
    };
  }

  dispose() {
    this.group.removeFromParent();
    this.envelopes.dispose();
    this.envGlow.dispose();
    const keep = new Set<unknown>([...Object.values(shared!), ...Object.values(mats!)]);
    this.group.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      // 每關自己建的幾何丟掉；共用的保留
      if (!keep.has(m.geometry)) m.geometry.dispose();
      const mat = m.material as ShaderMaterial;
      if (!keep.has(mat)) mat.dispose();
    });
  }
}
