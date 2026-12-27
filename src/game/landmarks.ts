import {
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  Object3D,
  RingGeometry,
  SphereGeometry,
  ConeGeometry,
  Vector3,
  Euler,
  ShaderMaterial,
} from 'three';
import { CityMap, TOWER_101 } from './map';
import type { EntranceInfo } from './map';
import {
  Tint,
  createBuildingMaterial,
  createDitherMaterial,
  createGlowMaterial,
  createBlobShadowMaterial,
} from './dither';

const sq = (w: number) => w / Math.SQRT2;

function squareFrustum(bottom: number, top: number, h: number) {
  return new CylinderGeometry(sq(top), sq(bottom), h, 4, 1).rotateY(Math.PI / 4);
}

export interface Tower101 {
  group: Group;
  top: Vector3;
  launchers: Vector3[];
  rings: ShaderMaterial;
}

function withX(g: BufferGeometry, v: number) {
  const n = g.attributes.position.count;
  g.setAttribute('aX', new BufferAttribute(new Float32Array(n).fill(v), 1));
  return g;
}

export function createTower101(): Tower101 {
  const group = new Group();
  group.position.set(TOWER_101.x, 0, TOWER_101.z);
  const body = createBuildingMaterial(0.7);
  const rings = createGlowMaterial('gold', { emissive: 0.6, glow: true });
  const launchers: Vector3[] = [];

  const base = new Mesh(withX(squareFrustum(64, 44, 100), 509.95), body);
  base.position.y = 50;
  group.add(base);

  let y = 100;
  for (let i = 0; i < 8; i += 1) {
    const seg = new Mesh(withX(squareFrustum(40, 52, 34), 509.95), body);
    seg.position.y = y + 17;
    group.add(seg);
    const ring = new Mesh(squareFrustum(52.6, 52.6, 1.2), rings);
    ring.position.y = y + 33.4;
    group.add(ring);
    [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([sx, sz]) => {
      launchers.push(new Vector3(TOWER_101.x + sx * 26, y + 30, TOWER_101.z + sz * 26));
    });
    y += 34;
  }
  const top1 = new Mesh(withX(squareFrustum(34, 26, 40), 509.95), body);
  top1.position.y = y + 20;
  group.add(top1);
  y += 40;
  const top2 = new Mesh(withX(squareFrustum(18, 12, 32), 509.95), body);
  top2.position.y = y + 16;
  group.add(top2);
  y += 32;
  const spire = new Mesh(new CylinderGeometry(0.8, 2.2, 60, 6), rings);
  spire.position.y = y + 30;
  group.add(spire);
  y += 60;

  return { group, top: new Vector3(TOWER_101.x, y, TOWER_101.z), launchers, rings };
}

function bboxOf(ring: number[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < ring.length; i += 2) {
    minX = Math.min(minX, ring[i]);
    maxX = Math.max(maxX, ring[i]);
    minZ = Math.min(minZ, ring[i + 1]);
    maxZ = Math.max(maxZ, ring[i + 1]);
  }
  return { cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ };
}

export function createLandmarks(map: CityMap) {
  const group = new Group();
  const hall = map.named.get('國父紀念館');
  if (hall) {
    const b = bboxOf(hall.ring);
    const roof = new Mesh(
      new ConeGeometry(Math.max(b.w, b.d) * 0.62, 16, 4).rotateY(Math.PI / 4),
      createDitherMaterial({ tint: 'gold', albedo: 0.9, emissive: 0.15 }),
    );
    roof.scale.set(b.w / Math.max(b.w, b.d), 1, b.d / Math.max(b.w, b.d));
    roof.position.set(b.cx, Math.max(hall.h, 22) + 8, b.cz);
    group.add(roof);
  }
  const arena = map.named.get('臺北小巨蛋');
  if (arena) {
    const b = bboxOf(arena.ring);
    const dome = new Mesh(
      new SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      createDitherMaterial({ albedo: 0.95, emissive: 0.08 }),
    );
    dome.scale.set(b.w * 0.5, 24, b.d * 0.5);
    dome.position.set(b.cx, 4, b.cz);
    group.add(dome);
  }
  const cityHall = map.named.get('臺北市政府');
  if (cityHall) {
    const b = bboxOf(cityHall.ring);
    const flag = new Mesh(
      new BoxGeometry(2, 12, 2),
      createGlowMaterial('blue', { emissive: 0.4, glow: true }),
    );
    flag.position.set(b.cx, cityHall.h + 6, b.cz);
    group.add(flag);
  }
  return group;
}

export function createHills(map: CityMap) {
  const group = new Group();
  const mat = createDitherMaterial({ tint: 'green', albedo: 0.38 });
  const hills: [number, number, number, number][] = [
    [1150, 780, 420, 183],
    [1520, 820, 360, 160],
    [820, 920, 300, 95],
    [1850, 600, 400, 140],
  ];
  hills.forEach(([x, z, r, h]) => {
    const m = new Mesh(new SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    m.scale.set(r, h, r * 0.85);
    m.position.set(x, -2, z);
    group.add(m);
    map.addCircleBlock(x, z, r * 0.78, h);
  });
  return group;
}

const LINE_TINT: Record<EntranceInfo['line'], Tint> = {
  red: 'red',
  blue: 'blue',
  green: 'green',
  brown: 'wood',
};

export function createEntrances(entrances: EntranceInfo[]) {
  const group = new Group();
  const body = createDitherMaterial({ albedo: 0.75 });
  const boxGeo = new BoxGeometry(4.5, 3.2, 6);
  const signGeo = new BoxGeometry(4.8, 0.9, 6.3);
  const mats = new Map<Tint, ShaderMaterial>();
  entrances.forEach((e) => {
    const tint = LINE_TINT[e.line];
    if (!mats.has(tint)) mats.set(tint, createGlowMaterial(tint, { emissive: 0.45 }));
    const kiosk = new Group();
    const b = new Mesh(boxGeo, body);
    b.position.y = 1.6;
    const s = new Mesh(signGeo, mats.get(tint)!);
    s.position.y = 3.5;
    kiosk.add(b, s);
    kiosk.position.set(e.x, 0, e.z);
    kiosk.rotation.y = (e.x * 13 + e.z * 7) % Math.PI;
    group.add(kiosk);
  });
  return group;
}

export function createBeacon(tint: Tint) {
  const group = new Group();
  const pillarMat = createGlowMaterial(tint, { emissive: 0.7, glow: true });
  pillarMat.side = DoubleSide;
  const pillar = new Mesh(new CylinderGeometry(2.4, 2.4, 160, 12, 1, true), pillarMat);
  pillar.position.y = 80;
  const ring = new Mesh(
    new RingGeometry(4, 6, 32).rotateX(-Math.PI / 2),
    createGlowMaterial(tint, { emissive: 0.8, glow: true }),
  );
  ring.position.y = 0.2;
  group.add(pillar, ring);
  return group;
}

export function createGroundRing(tint: Tint | 'dark', radius: number, strength = 0.8) {
  const geo = new RingGeometry(0, radius, 24).rotateX(-Math.PI / 2);
  return new Mesh(geo, createBlobShadowMaterial(strength, radius, tint));
}

export const tmpObj = new Object3D();
export const tmpEuler = new Euler();
