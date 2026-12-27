import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityMap } from './map';
import { createBlobShadowMaterial, createDitherMaterial, createGlowMaterial } from './dither';

const UP = new Vector3(0, 1, 0);
const m4 = new Matrix4();
const q4 = new Quaternion();
const s4 = new Vector3();
const p4 = new Vector3();

const face = (dx: number, dz: number) => Math.atan2(-dx, -dz);

const hash = (x: number, z: number) => {
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return h - Math.floor(h);
};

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

interface Placement {
  x: number;
  z: number;
  rot: number;
  scale: number;
}

function instanced(geo: BufferGeometry, mat: Material, list: Placement[], y = 0) {
  const im = new InstancedMesh(geo, mat, Math.max(1, list.length));
  im.count = list.length;
  list.forEach((pl, i) => {
    p4.set(pl.x, y, pl.z);
    q4.setFromAxisAngle(UP, pl.rot);
    s4.setScalar(pl.scale);
    m4.compose(p4, q4, s4);
    im.setMatrixAt(i, m4);
  });
  im.computeBoundingSphere();
  return im;
}

export interface Streetscape {
  group: Group;
  lights: number[];
}

export function createStreetscape(
  map: CityMap,
  maxTrees: number,
  route: [number, number][] = [],
): Streetscape {
  const group = new Group();
  const lights: number[] = [];
  const { bounds, data } = map;
  const samples: number[] = [];
  for (let i = 0; i + 1 < route.length; i += 1) {
    const [ax, az] = route[i];
    const [bx, bz] = route[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 15));
    for (let k = 0; k <= n; k += 1)
      samples.push(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
  }
  const routeDist = (x: number, z: number) => {
    let best = Infinity;
    for (let i = 0; i < samples.length; i += 2) {
      const d = (samples[i] - x) ** 2 + (samples[i + 1] - z) ** 2;
      if (d < best) best = d;
    }
    return best;
  };
  const nearest = (list: Placement[], max: number) => {
    if (list.length <= max || !samples.length) return list.slice(0, max);
    const d = list.map((pl) => routeDist(pl.x, pl.z));
    return list
      .map((_, i) => i)
      .sort((a, b) => d[a] - d[b])
      .slice(0, max)
      .map((i) => list[i]);
  };
  const inB = (x: number, z: number, pad = 150) =>
    x > bounds.minX - pad &&
    x < bounds.maxX + pad &&
    z > bounds.minZ - pad &&
    z < bounds.maxZ + pad;

  const byShape: Placement[][] = [[], [], [], [], [], [], []];
  const allTrees: (Placement & { shape: number })[] = [];
  for (let i = 0; i < data.trees.length; i += 4) {
    const x = data.trees[i];
    const z = data.trees[i + 1];
    if (!inB(x, z)) continue;
    const h = data.trees[i + 2];
    const shape = data.trees[i + 3];
    allTrees.push({ x, z, rot: hash(x, z) * Math.PI * 2, scale: h / 6.5, shape });
  }
  nearest(allTrees, maxTrees).forEach((t) =>
    byShape[(t as (typeof allTrees)[number]).shape].push(t),
  );
  const sph = (r: number, x: number, y: number, z: number, sy = 0.8, seg = 7) =>
    new SphereGeometry(r, seg, 5).scale(1, sy, 1).translate(x, y, z);
  const trunk = (h: number, r = 0.2) =>
    new CylinderGeometry(r * 0.7, r, h, 6).translate(0, h / 2, 0);
  const crowns: BufferGeometry[] = [
    clean([
      sph(1.9, 0, 4.6, 0, 0.75),
      sph(1.4, 0.9, 5.4, 0.5),
      sph(1.3, -0.8, 5.6, -0.4),
      sph(1.0, 0.1, 6.2, 0.1, 1),
    ]),
    clean([
      sph(3.0, 0, 4.4, 0, 0.5, 9),
      sph(2.0, 1.6, 4.9, 0.8, 0.55),
      sph(2.0, -1.5, 4.9, -0.9, 0.55),
      sph(1.6, 0, 5.6, 0, 0.6),
    ]),
    clean([new ConeGeometry(1.7, 4.6, 7).translate(0, 4.2, 0), sph(1.3, 0, 3.0, 0, 0.9)]),
    clean(
      Array.from({ length: 8 }, (_, k) =>
        new BoxGeometry(0.35, 0.06, 2.6)
          .translate(0, 0, 1.25)
          .rotateX(0.45)
          .rotateY((k / 8) * Math.PI * 2)
          .translate(0, 6.3, 0),
      ),
    ),
    clean([
      new CylinderGeometry(2.2, 2.4, 0.35, 9).translate(0, 3.6, 0),
      new CylinderGeometry(1.7, 1.9, 0.35, 9).translate(0, 4.8, 0),
      new CylinderGeometry(1.1, 1.3, 0.35, 8).translate(0, 5.9, 0),
    ]),
    clean([sph(1.8, 0, 4.4, 0, 0.75), sph(1.2, 0.9, 5.1, 0.3), sph(1.2, -0.8, 5.2, -0.3)]),
    clean([sph(1.9, 0, 4.5, 0, 0.75), sph(1.3, 0.8, 5.3, 0.5), sph(1.2, -0.8, 5.4, -0.4)]),
  ];
  const trunks: BufferGeometry[] = [
    clean([
      trunk(3.8),
      new CylinderGeometry(0.07, 0.1, 1.6, 4).rotateZ(0.7).translate(0.5, 3.6, 0),
    ]),
    clean([
      trunk(3.4, 0.45),
      trunk(3.2, 0.18).translate(0.6, 0, 0.3),
      trunk(3.2, 0.18).translate(-0.5, 0, -0.4),
      new CylinderGeometry(0.03, 0.03, 2.6, 3).translate(1.6, 2.6, 0.5),
      new CylinderGeometry(0.03, 0.03, 2.4, 3).translate(-1.5, 2.7, -0.6),
    ]),
    trunk(2.6, 0.18),
    clean([trunk(6.3, 0.22), new CylinderGeometry(0.26, 0.24, 0.8, 6).translate(0, 5.9, 0)]),
    trunk(3.6, 0.17),
    trunk(3.4, 0.17),
    trunk(3.5, 0.18),
  ];
  const crownTint = ['green', 'green', 'green', 'green', 'green', 'pink', 'gold'] as const;
  const crownAlb = [0.55, 0.42, 0.5, 0.62, 0.55, 0.85, 0.85];
  byShape.forEach((list, k) => {
    if (!list.length) return;
    group.add(
      instanced(
        crowns[k],
        createDitherMaterial({
          tint: crownTint[k],
          albedo: crownAlb[k],
          emissive: 0.02,
          cut: true,
        }),
        list,
      ),
      instanced(
        trunks[k],
        createDitherMaterial({ tint: k === 3 ? 'white' : 'wood', albedo: k === 3 ? 0.55 : 0.4 }),
        list,
      ),
    );
  });
  const allPlaced = byShape.flat();
  group.add(
    instanced(
      new BoxGeometry(1.3, 0.17, 1.3).translate(0, 0.085, 0),
      createDitherMaterial({ tint: 'wood', albedo: 0.22 }),
      allPlaced.map((t) => ({ ...t, scale: 1 })),
    ),
  );

  const lamps: (Placement & { h: number; q: number })[] = [];
  for (let i = 0; i < data.lamps.length; i += 4) {
    const x = data.lamps[i];
    const z = data.lamps[i + 1];
    if (!inB(x, z)) continue;
    const r = map.nearestRoad(x, z);
    const h = data.lamps[i + 2];
    lamps.push({ x, z, rot: face(-r.nx, -r.nz), scale: h / 8, h, q: data.lamps[i + 3] });
  }
  const lampList = nearest(lamps, 2500) as typeof lamps;
  const single = lampList.filter((l) => l.q < 2);
  const double = lampList.filter((l) => l.q >= 2);
  const ARM = 2.1;
  const poleGeo = clean([
    new CylinderGeometry(0.22, 0.28, 0.5, 6).translate(0, 0.25, 0),
    new CylinderGeometry(0.08, 0.12, 8, 6).translate(0, 4, 0),
    new CylinderGeometry(0.05, 0.05, ARM + 0.1, 4).rotateX(Math.PI / 2).translate(0, 7.9, -ARM / 2),
    new BoxGeometry(0.5, 0.18, 0.9).translate(0, 7.85, -ARM),
  ]);
  const pole2Geo = clean([
    poleGeo.clone(),
    new CylinderGeometry(0.05, 0.05, ARM + 0.1, 4).rotateX(Math.PI / 2).translate(0, 7.9, ARM / 2),
    new BoxGeometry(0.5, 0.18, 0.9).translate(0, 7.85, ARM),
  ]);
  const headGeo = new BoxGeometry(0.38, 0.06, 0.7).translate(0, 7.74, -ARM);
  const head2Geo = clean([
    headGeo.clone(),
    new BoxGeometry(0.38, 0.06, 0.7).translate(0, 7.74, ARM),
  ]);
  const poleMat = createDitherMaterial({ albedo: 0.38, emissive: 0.02 });
  const headMat = createGlowMaterial('gold', { emissive: 1 });
  group.add(
    instanced(poleGeo, poleMat, single),
    instanced(headGeo, headMat, single),
    instanced(pole2Geo, poleMat, double),
    instanced(head2Geo, headMat, double),
  );
  const pools: Placement[] = [];
  lampList.forEach((l) => {
    const arm = ARM * l.scale;
    const sides = l.q >= 2 ? [1, -1] : [1];
    sides.forEach((sd) => {
      const px = l.x - Math.sin(l.rot) * arm * sd;
      const pz = l.z - Math.cos(l.rot) * arm * sd;
      pools.push({ x: px, z: pz, rot: 0, scale: Math.max(0.6, l.scale) });
      lights.push(px, l.h - 0.3, pz, 0.9 + l.h * 0.03);
    });
  });
  const poolMesh = instanced(
    new RingGeometry(0, 6, 20).rotateX(-Math.PI / 2),
    createBlobShadowMaterial(0.32, 6, 'gold'),
    pools,
    0.2,
  );
  poolMesh.renderOrder = 1;
  group.add(poolMesh);

  const sigs: Placement[] = [];
  const sigRed: Placement[] = [];
  const sigGreen: Placement[] = [];
  for (let i = 0; i < data.signals.length; i += 2) {
    const sx = data.signals[i];
    const sz = data.signals[i + 1];
    if (!inB(sx, sz)) continue;
    const r = map.nearestRoad(sx, sz);
    if (r.d > 25) continue;
    const off = r.w / 2 + 0.6;
    const x = r.px + r.nx * off;
    const z = r.pz + r.nz * off;
    const pl = { x, z, rot: face(-r.nx, -r.nz), scale: 1 };
    sigs.push(pl);
    (hash(sx, sz) > 0.5 ? sigRed : sigGreen).push(pl);
  }
  const SARM = 4.5;
  const sigPole = clean([
    new CylinderGeometry(0.13, 0.16, 6.2, 6).translate(0, 3.1, 0),
    new CylinderGeometry(0.07, 0.07, SARM, 4).rotateX(Math.PI / 2).translate(0, 5.9, -SARM / 2),
    new BoxGeometry(1.5, 0.5, 0.4).translate(0, 5.6, -SARM),
    new BoxGeometry(0.35, 0.7, 0.3).translate(0, 2.7, 0.25),
  ]);
  group.add(instanced(sigPole, createDitherMaterial({ albedo: 0.32 }), sigs));
  const lightGeo = (dx: number) => new SphereGeometry(0.15, 6, 4).translate(dx, 5.6, -SARM - 0.22);
  group.add(
    instanced(lightGeo(0.45), createGlowMaterial('red', { emissive: 1, glow: true }), sigRed),
    instanced(lightGeo(-0.45), createGlowMaterial('green', { emissive: 1, glow: true }), sigGreen),
  );

  const byType: Placement[][] = [[], [], [], [], [], []];
  for (let i = 0; i < data.props.length; i += 3) {
    const type = data.props[i];
    let x = data.props[i + 1];
    let z = data.props[i + 2];
    if (!inB(x, z)) continue;
    const r = map.nearestRoad(x, z);
    let rot = face(r.nx, r.nz);
    if (type === 4) {
      rot = face(-r.nz, r.nx);
    } else if (type === 5) {
      for (let k = 0; k < 40 && map.isBlocked(x, z); k += 1) {
        x -= r.nx;
        z -= r.nz;
      }
      rot = face(-r.nx, -r.nz);
    }
    byType[type].push({ x, z, rot, scale: 1 });
  }
  const darkMetal = createDitherMaterial({ albedo: 0.35 });
  group.add(
    instanced(
      clean([
        new BoxGeometry(1.7, 0.08, 0.45).translate(0, 0.45, 0),
        new BoxGeometry(1.7, 0.4, 0.06).translate(0, 0.7, 0.22),
        new BoxGeometry(0.08, 0.45, 0.4).translate(-0.75, 0.22, 0),
        new BoxGeometry(0.08, 0.45, 0.4).translate(0.75, 0.22, 0),
      ]),
      createDitherMaterial({ tint: 'wood', albedo: 0.6 }),
      byType[0],
    ),
  );
  group.add(
    instanced(
      clean([
        new CylinderGeometry(0.25, 0.22, 0.85, 8).translate(-0.28, 0.43, 0),
        new CylinderGeometry(0.25, 0.22, 0.85, 8).translate(0.28, 0.43, 0),
      ]),
      createDitherMaterial({ tint: 'green', albedo: 0.5 }),
      byType[1],
    ),
  );
  group.add(
    instanced(
      new BoxGeometry(1, 1.8, 0.8).translate(0, 0.9, 0),
      createGlowMaterial('white', { emissive: 0.55 }),
      byType[2],
    ),
  );
  group.add(
    instanced(
      clean([
        new CylinderGeometry(0.06, 0.06, 1.3, 4).translate(0, 0.65, 0),
        new BoxGeometry(0.5, 0.6, 0.3).translate(0, 1.5, 0),
      ]),
      darkMetal,
      byType[3],
    ),
  );
  const bikeParts: BufferGeometry[] = [];
  for (let k = 0; k < 8; k += 1) {
    const x = (k - 3.5) * 0.75;
    bikeParts.push(
      new TorusGeometry(0.33, 0.04, 4, 10).rotateY(Math.PI / 2).translate(x, 0.35, -0.55),
      new TorusGeometry(0.33, 0.04, 4, 10).rotateY(Math.PI / 2).translate(x, 0.35, 0.55),
      new BoxGeometry(0.06, 0.06, 1.1).translate(x, 0.6, 0),
      new BoxGeometry(0.06, 0.5, 0.06).translate(x, 0.6, 0.3),
      new BoxGeometry(0.5, 0.05, 0.05).translate(x, 0.95, -0.45),
    );
  }
  group.add(
    instanced(
      clean(bikeParts),
      createDitherMaterial({ tint: 'gold', albedo: 0.85, emissive: 0.08 }),
      byType[4],
    ),
    instanced(
      new BoxGeometry(0.35, 1.6, 0.35).translate(3.6, 0.8, 0),
      createGlowMaterial('gold', { emissive: 0.5 }),
      byType[4],
    ),
  );
  const store = byType[5];
  const storeTints = ['green', 'blue', 'red', 'gold'] as const;
  storeTints.forEach((tint, ti) => {
    const list = store.filter((s) => Math.floor(hash(s.x, s.z) * 4) === ti);
    if (!list.length) return;
    group.add(
      instanced(
        new BoxGeometry(6, 0.7, 0.3).translate(0, 3.4, 0),
        createGlowMaterial(tint, { emissive: 0.9, glow: true }),
        list,
      ),
    );
  });
  group.add(
    instanced(
      new BoxGeometry(5.6, 2.6, 0.15).translate(0, 1.4, 0),
      createGlowMaterial('white', { emissive: 0.7 }),
      store,
    ),
  );
  const storePools = store.map((s) => ({
    x: s.x - Math.sin(s.rot) * 2.5,
    z: s.z - Math.cos(s.rot) * 2.5,
    rot: 0,
    scale: 1,
  }));
  const sp = instanced(
    new RingGeometry(0, 5, 18).rotateX(-Math.PI / 2),
    createBlobShadowMaterial(0.3, 5, 'white'),
    storePools,
    0.21,
  );
  sp.renderOrder = 1;
  group.add(sp);
  storePools.forEach((pl) => lights.push(pl.x, 2.6, pl.z, 0.9));
  byType[2].forEach((pl) => lights.push(pl.x, 1.2, pl.z, 0.35));

  const tanks: Placement[] = [];
  const shacks: Placement[] = [];
  const mech: Placement[] = [];
  const rt = map.rooftops;
  for (let i = 0; i < rt.length; i += 5) {
    const [type, x, z, y, rot] = [rt[i], rt[i + 1], rt[i + 2], rt[i + 3], rt[i + 4]];
    if (!inB(x, z, 300)) continue;
    const pl = { x, z, rot, scale: y };
    (type === 0 ? tanks : type === 1 ? shacks : mech).push(pl);
  }
  const onRoof = (geo: BufferGeometry, mat: Material, list: Placement[]) => {
    const im = new InstancedMesh(geo, mat, Math.max(1, list.length));
    im.count = list.length;
    list.forEach((pl, i) => {
      p4.set(pl.x, pl.scale, pl.z);
      q4.setFromAxisAngle(UP, pl.rot);
      s4.setScalar(1);
      m4.compose(p4, q4, s4);
      im.setMatrixAt(i, m4);
    });
    im.computeBoundingSphere();
    return im;
  };
  group.add(
    onRoof(
      clean([
        new CylinderGeometry(0.75, 0.75, 1.5, 10).translate(0, 2.05, 0),
        new SphereGeometry(0.75, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 2.8, 0),
        new BoxGeometry(1.6, 0.1, 1.6).translate(0, 1.25, 0),
        new BoxGeometry(0.1, 1.2, 0.1).translate(0.7, 0.6, 0.7),
        new BoxGeometry(0.1, 1.2, 0.1).translate(-0.7, 0.6, 0.7),
        new BoxGeometry(0.1, 1.2, 0.1).translate(0.7, 0.6, -0.7),
        new BoxGeometry(0.1, 1.2, 0.1).translate(-0.7, 0.6, -0.7),
      ]),
      createDitherMaterial({ albedo: 0.8, emissive: 0.03 }),
      tanks,
    ),
  );
  const roofGeo = new CylinderGeometry(0.01, 3.4, 1, 4, 1).rotateY(Math.PI / 4).scale(1.35, 1, 0.9);
  group.add(
    onRoof(
      clean([new BoxGeometry(6, 2.6, 4).translate(0, 1.3, 0), roofGeo.translate(0, 3.1, 0)]),
      createDitherMaterial({ tint: 'blue', albedo: 0.5, emissive: 0.02, cut: true }),
      shacks,
    ),
  );
  group.add(
    onRoof(
      clean([
        new BoxGeometry(9, 4, 7).translate(0, 2, 0),
        new CylinderGeometry(1.4, 1.6, 2, 10).translate(6, 1, 2),
        new CylinderGeometry(1.4, 1.6, 2, 10).translate(6, 1, -2),
      ]),
      createDitherMaterial({ albedo: 0.45, cut: true }),
      mech,
    ),
  );

  return { group, lights };
}
