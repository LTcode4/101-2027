import {
  BufferAttribute,
  ExtrudeGeometry,
  Shape,
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  SphereGeometry,
  TorusGeometry,
  Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createDitherMaterial, createGlowMaterial } from './dither';

const at = (g: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  return g.translate(x, y, z);
};

export const INK = {
  MAT: -9,
  white: 0,
  plain: -1,
  red: 1,
  gold: 2,
  green: 3,
  wood: 4,
  blue: 5,
  pink: 6,
  purple: 7,
} as const;

const ink = (g: BufferGeometry, flag: number, alb = 1) => {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 2);
  for (let k = 0; k < n; k += 1) {
    a[k * 2] = flag;
    a[k * 2 + 1] = alb;
  }
  g.setAttribute('aInk', new BufferAttribute(a, 2));
  return g;
};

const merge = (list: BufferGeometry[]) => {
  const clean = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (!n.attributes.aInk) ink(n, INK.MAT, 1);
    Object.keys(n.attributes).forEach((k) => {
      if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'aInk') n.deleteAttribute(k);
    });
    return n;
  });
  return mergeGeometries(clean)!;
};

const HAIR = [
  [INK.wood, 0.32],
  [INK.plain, 0.12],
  [INK.wood, 0.6],
  [INK.gold, 0.7],
  [INK.pink, 0.55],
];

export function personGeometry(cheer: boolean, hair = 0, variant = 0) {
  const [hf, ha] = HAIR[hair % HAIR.length];
  const parts: BufferGeometry[] = [
    ink(at(new BoxGeometry(0.16, 0.1, 0.3), -0.12, 0.05, -0.03), INK.white, 0.95),
    ink(at(new BoxGeometry(0.16, 0.1, 0.3), 0.12, 0.05, -0.03), INK.white, 0.95),
    ink(at(new CapsuleGeometry(0.095, 0.5, 2, 5), -0.11, 0.42, 0), INK.blue, 0.42),
    ink(at(new CapsuleGeometry(0.095, 0.5, 2, 5), 0.11, 0.42, 0), INK.blue, 0.42),
    ink(at(new CapsuleGeometry(0.24, 0.38, 2, 7), 0, 1.06, 0), INK.MAT, 1),
    ink(at(new SphereGeometry(0.17, 8, 6), 0, 1.57, 0), INK.white, 0.95),
    ink(
      at(new SphereGeometry(0.185, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 1.6, 0.03),
      hf,
      ha,
    ),
  ];
  if (variant % 3 === 1) {
    parts.push(
      ink(at(new TorusGeometry(0.15, 0.05, 4, 10), 0, 1.33, 0, Math.PI / 2), INK.white, 0.9),
    );
    parts.push(ink(at(new BoxGeometry(0.03, 0.4, 0.04), 0, 1.06, -0.24), INK.white, 0.9));
  } else if (variant % 3 === 2) {
    parts.push(
      ink(
        at(new SphereGeometry(0.19, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.45), 0, 1.63, 0),
        INK.MAT,
        0.7,
      ),
    );
    parts.push(ink(at(new SphereGeometry(0.06, 5, 4), 0, 1.84, 0), INK.white, 1));
  }
  if (cheer) {
    parts.push(
      ink(at(new CapsuleGeometry(0.065, 0.42, 2, 4), -0.3, 1.52, 0, 0, 0, 0.4), INK.MAT, 1),
    );
    parts.push(
      ink(at(new CapsuleGeometry(0.065, 0.42, 2, 4), 0.3, 1.52, 0, 0, 0, -0.4), INK.MAT, 1),
    );
    parts.push(ink(at(new SphereGeometry(0.07, 5, 4), -0.42, 1.8, 0), INK.white, 0.95));
    parts.push(ink(at(new SphereGeometry(0.07, 5, 4), 0.42, 1.8, 0), INK.white, 0.95));
    parts.push(ink(at(new ConeGeometry(0.11, 0.3, 7), 0, 1.86, 0, -0.15), INK.gold, 2.0));
  } else {
    parts.push(
      ink(at(new CapsuleGeometry(0.065, 0.42, 2, 4), -0.3, 1.03, 0, 0, 0, 0.12), INK.MAT, 1),
    );
    parts.push(
      ink(at(new CapsuleGeometry(0.065, 0.42, 2, 4), 0.3, 1.03, 0, 0, 0, -0.12), INK.MAT, 1),
    );
    parts.push(ink(at(new SphereGeometry(0.07, 5, 4), -0.34, 0.74, 0), INK.white, 0.95));
    parts.push(ink(at(new SphereGeometry(0.07, 5, 4), 0.34, 0.74, 0), INK.white, 0.95));
  }
  return merge(parts);
}

export function glowStickGeometry() {
  return merge([at(new CylinderGeometry(0.04, 0.04, 0.5, 4), 0.47, 2.02, 0, 0, 0, -0.35)]);
}

export interface PlayerModel {
  group: Group;
  body: Group;
  head: Group;
  legs: [Group, Group];
  knees: [Group, Group];
  arms: [Group, Group];
  elbows: [Group, Group];
  stars: Mesh[];
}

function starGeometry(r: number, depth: number) {
  const sh = new Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    if (i === 0) sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  sh.closePath();
  return new ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: true,
    bevelSize: r * 0.12,
    bevelThickness: r * 0.12,
    bevelSegments: 1,
  }).translate(0, 0, -depth / 2);
}

export function createPlayer(): PlayerModel {
  const M = {
    skin: createDitherMaterial({ albedo: 1, emissive: 0.32, tint: 'white' }),
    hair: createDitherMaterial({ albedo: 0.55, emissive: 0.04, tint: 'wood' }),
    eye: createDitherMaterial({ albedo: 0, emissive: 0, warm: false }),
    shine: createGlowMaterial('white', { emissive: 1 }),
    blush: createGlowMaterial('pink', { emissive: 0.55 }),
    mouth: createGlowMaterial('red', { emissive: 0.4 }),
    band: createGlowMaterial('pink', { emissive: 0.85, glow: true }),
    star: createGlowMaterial('gold', { emissive: 1, glow: true }),
    spring: createDitherMaterial({ albedo: 0.9, emissive: 0.2 }),
    jacket: createDitherMaterial({ tint: 'red', albedo: 1, emissive: 0.18 }),
    jacketDark: createDitherMaterial({ tint: 'red', albedo: 0.6, emissive: 0.05 }),
    white: createDitherMaterial({ albedo: 1, emissive: 0.25 }),
    scarf: createGlowMaterial('gold', { emissive: 0.45 }),
    jeans: createDitherMaterial({ tint: 'blue', albedo: 0.55, emissive: 0.04 }),
    bag: createDitherMaterial({ tint: 'gold', albedo: 0.9, emissive: 0.1 }),
    strap: createDitherMaterial({ tint: 'wood', albedo: 0.45 }),
    stick: createGlowMaterial('blue', { emissive: 1, glow: true }),
  };
  const mesh = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z);
    return o;
  };
  const group = new Group();
  const body = new Group();
  group.add(body);

  const knees: Group[] = [];
  const leg = (sx: number) => {
    const hip = new Group();
    hip.position.set(sx * 0.15, 0.74, 0);
    hip.add(mesh(new CapsuleGeometry(0.13, 0.2, 3, 8), M.jeans, 0, -0.17, 0));
    const knee = new Group();
    knee.position.y = -0.36;
    knee.add(mesh(new CapsuleGeometry(0.11, 0.18, 3, 8), M.jeans, 0, -0.14, 0));
    knee.add(mesh(new CylinderGeometry(0.13, 0.13, 0.06, 10), M.jeans, 0, -0.26, 0));
    const shoe = mesh(
      new CapsuleGeometry(0.11, 0.2, 3, 8).rotateX(Math.PI / 2),
      M.white,
      0,
      -0.32,
      -0.06,
    );
    shoe.scale.set(1.15, 0.8, 1);
    knee.add(shoe);
    knee.add(mesh(new BoxGeometry(0.24, 0.03, 0.3), M.jacket, 0, -0.28, -0.06));
    hip.add(knee);
    knees.push(knee);
    return hip;
  };
  const legL = leg(-1);
  const legR = leg(1);
  body.add(legL, legR);

  const torso = mesh(new CapsuleGeometry(0.33, 0.36, 4, 12), M.jacket, 0, 1.08, 0);
  torso.scale.set(1, 1, 0.85);
  const puff1 = mesh(
    new TorusGeometry(0.32, 0.06, 6, 16).rotateX(Math.PI / 2),
    M.jacketDark,
    0,
    0.98,
    0,
  );
  const puff2 = mesh(
    new TorusGeometry(0.33, 0.06, 6, 16).rotateX(Math.PI / 2),
    M.jacketDark,
    0,
    1.2,
    0,
  );
  puff1.scale.set(1, 1, 0.85);
  puff2.scale.set(1, 1, 0.85);
  const zip = mesh(new BoxGeometry(0.04, 0.62, 0.04), M.white, 0, 1.1, -0.29);
  const pocketL = mesh(new BoxGeometry(0.16, 0.1, 0.04), M.jacketDark, -0.17, 0.9, -0.27);
  const pocketR = mesh(new BoxGeometry(0.16, 0.1, 0.04), M.jacketDark, 0.17, 0.9, -0.27);
  const scarf = mesh(
    new TorusGeometry(0.22, 0.08, 6, 14).rotateX(Math.PI / 2),
    M.scarf,
    0,
    1.42,
    0,
  );
  const scarfTail = mesh(new BoxGeometry(0.13, 0.36, 0.06), M.scarf, 0.12, 1.24, -0.26);
  scarfTail.rotation.z = 0.15;
  body.add(torso, puff1, puff2, zip, pocketL, pocketR, scarf, scarfTail);

  const bag = mesh(new CapsuleGeometry(0.22, 0.2, 3, 8), M.bag, 0, 1.1, 0.38);
  bag.scale.set(1.2, 1, 0.6);
  const flap = mesh(new BoxGeometry(0.4, 0.12, 0.2), M.strap, 0, 1.32, 0.4);
  const strapL = mesh(new BoxGeometry(0.06, 0.55, 0.04), M.strap, -0.17, 1.12, -0.28);
  const strapR = mesh(new BoxGeometry(0.06, 0.55, 0.04), M.strap, 0.17, 1.12, -0.28);
  body.add(bag, flap, strapL, strapR);

  const elbows: Group[] = [];
  const arm = (sx: number) => {
    const sh = new Group();
    sh.position.set(sx * 0.4, 1.34, 0);
    sh.rotation.z = sx * 0.12;
    sh.add(mesh(new CapsuleGeometry(0.1, 0.14, 3, 8), M.jacket, 0, -0.13, 0));
    const el = new Group();
    el.position.y = -0.27;
    el.add(mesh(new CapsuleGeometry(0.09, 0.12, 3, 8), M.jacket, 0, -0.11, 0));
    el.add(mesh(new SphereGeometry(0.11, 8, 6), M.white, 0, -0.26, 0));
    sh.add(el);
    elbows.push(el);
    return sh;
  };
  const armL = arm(-1);
  const armR = arm(1);
  const stick = mesh(new CylinderGeometry(0.04, 0.04, 0.55, 6), M.stick, 0, -0.3, -0.2);
  stick.rotation.x = Math.PI / 2.4;
  elbows[1].add(stick);
  body.add(armL, armR);

  const head = new Group();
  head.position.y = 1.98;
  const face = mesh(new SphereGeometry(0.46, 18, 14), M.skin);
  face.scale.set(1, 0.95, 0.95);
  const hairCap = mesh(
    new SphereGeometry(0.49, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    M.hair,
    0,
    0.04,
    0.03,
  );
  const hairBack = mesh(
    new SphereGeometry(0.47, 14, 10, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.4),
    M.hair,
    0,
    0,
    0,
  );
  hairBack.rotation.y = Math.PI;
  const bangs = [-0.22, 0, 0.22].map((x) =>
    mesh(
      new SphereGeometry(0.15, 8, 6),
      M.hair,
      x,
      0.28 - Math.abs(x) * 0.3,
      -0.36 + Math.abs(x) * 0.08,
    ),
  );
  bangs.forEach((b, k) => b.scale.set(1.1, 0.7 + (k % 2) * 0.15, 0.8));
  const ahoge = mesh(
    new TorusGeometry(0.12, 0.035, 5, 10, Math.PI * 1.3),
    M.hair,
    0.05,
    0.56,
    0.05,
  );
  ahoge.rotation.y = Math.PI / 2;
  const eyes = [-0.16, 0.16].flatMap((x) => {
    const e = mesh(new SphereGeometry(0.075, 10, 8), M.eye, x, 0.02, -0.41);
    e.scale.set(0.85, 1.25, 0.6);
    const s1 = mesh(new SphereGeometry(0.025, 6, 4), M.shine, x + 0.025, 0.06, -0.455);
    return [e, s1];
  });
  const blush = [-0.27, 0.27].map((x) => {
    const b = mesh(new SphereGeometry(0.07, 8, 5), M.blush, x, -0.1, -0.36);
    b.scale.set(1.2, 0.6, 0.4);
    return b;
  });
  const mouth = mesh(new TorusGeometry(0.07, 0.022, 5, 10, Math.PI), M.mouth, 0, -0.12, -0.43);
  mouth.rotation.z = Math.PI;
  const band = mesh(new TorusGeometry(0.44, 0.045, 6, 24, Math.PI), M.band, 0, 0.12, 0);
  band.rotation.y = Math.PI / 2;
  band.rotation.x = -0.15;
  const stars: Mesh[] = [];
  [-1, 1].forEach((sx) => {
    const spring = mesh(new CylinderGeometry(0.02, 0.02, 0.4, 4), M.spring, sx * 0.3, 0.62, 0);
    spring.rotation.z = -sx * 0.35;
    const star = mesh(starGeometry(0.17, 0.08), M.star, sx * 0.38, 0.86, 0);
    stars.push(star);
    head.add(spring, star);
  });
  head.add(face, hairCap, hairBack, ...bangs, ahoge, ...eyes, ...blush, mouth, band);
  body.add(head);

  return {
    group,
    body,
    head,
    legs: [legL, legR],
    knees: [knees[0], knees[1]],
    arms: [armL, armR],
    elbows: [elbows[0], elbows[1]],
    stars,
  };
}

function part(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  return mesh;
}

export function createShiba() {
  const g = new Group();
  const fur = createDitherMaterial({ tint: 'wood', albedo: 1, emissive: 0.15 });
  const white = createDitherMaterial({ albedo: 1, emissive: 0.2 });
  const body = part(new CapsuleGeometry(0.32, 0.6, 3, 8).rotateX(Math.PI / 2), fur, 0, 0.55, 0);
  const head = part(new SphereGeometry(0.33, 10, 8), fur, 0, 0.95, -0.55);
  const snout = part(new SphereGeometry(0.16, 8, 6), white, 0, 0.88, -0.84);
  const earL = part(new ConeGeometry(0.11, 0.22, 4), fur, -0.18, 1.28, -0.55);
  const earR = part(new ConeGeometry(0.11, 0.22, 4), fur, 0.18, 1.28, -0.55);
  const tail = part(new TorusGeometry(0.15, 0.07, 6, 10), fur, 0, 0.95, 0.5);
  tail.rotation.y = Math.PI / 2;
  const legs = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => part(new CapsuleGeometry(0.08, 0.25, 2, 4), fur, sx * 0.18, 0.2, sz * 0.3)),
  );
  g.add(body, head, snout, earL, earR, tail, ...legs);
  return g;
}

export function pigeonGeometry() {
  return merge([
    at(new SphereGeometry(0.18, 7, 5).scale(1, 0.8, 1.4), 0, 0.22, 0),
    at(new SphereGeometry(0.1, 6, 4), 0, 0.38, -0.2),
    at(new ConeGeometry(0.03, 0.08, 4), 0, 0.37, -0.32, -Math.PI / 2),
    at(new BoxGeometry(0.5, 0.02, 0.15), 0, 0.28, 0.02),
  ]);
}

export function createBear() {
  const g = new Group();
  const black = createDitherMaterial({ albedo: 0.32, emissive: 0.05 });
  const white = createGlowMaterial('white', { emissive: 0.5 });
  g.add(
    part(new SphereGeometry(0.7, 10, 8).scale(1, 1.1, 0.9), black, 0, 0.85, 0),
    part(new SphereGeometry(0.5, 10, 8), black, 0, 1.85, -0.05),
    part(new SphereGeometry(0.17, 6, 5), black, -0.38, 2.25, 0),
    part(new SphereGeometry(0.17, 6, 5), black, 0.38, 2.25, 0),
    part(new SphereGeometry(0.2, 8, 6), white, 0, 1.75, -0.45),
    part(new TorusGeometry(0.32, 0.07, 5, 10, Math.PI).rotateZ(Math.PI), white, 0, 1.35, -0.6),
  );
  return g;
}

export function createCat() {
  const g = new Group();
  const black = createDitherMaterial({ albedo: 0.28 });
  const eye = createGlowMaterial('gold', { emissive: 1, glow: true });
  g.add(
    part(new CapsuleGeometry(0.18, 0.35, 2, 6).rotateX(Math.PI / 2), black, 0, 0.3, 0),
    part(new SphereGeometry(0.2, 8, 6), black, 0, 0.55, -0.3),
    part(new ConeGeometry(0.07, 0.14, 4), black, -0.1, 0.74, -0.3),
    part(new ConeGeometry(0.07, 0.14, 4), black, 0.1, 0.74, -0.3),
    part(new SphereGeometry(0.04, 4, 3), eye, -0.07, 0.58, -0.48),
    part(new SphereGeometry(0.04, 4, 3), eye, 0.07, 0.58, -0.48),
    part(new CapsuleGeometry(0.04, 0.4, 2, 4).rotateX(-0.8), black, 0, 0.5, 0.35),
  );
  return g;
}

export function createRat() {
  const g = new Group();
  const grey = createDitherMaterial({ albedo: 0.7 });
  const hat = createGlowMaterial('pink', { emissive: 0.6, glow: true });
  g.add(
    part(new SphereGeometry(0.22, 8, 6).scale(1, 0.8, 1.3), grey, 0, 0.2, 0),
    part(new SphereGeometry(0.1, 6, 4), grey, -0.12, 0.38, -0.15),
    part(new SphereGeometry(0.1, 6, 4), grey, 0.12, 0.38, -0.15),
    part(new ConeGeometry(0.1, 0.28, 8), hat, 0, 0.5, -0.12),
    part(new CapsuleGeometry(0.02, 0.5, 2, 3).rotateX(Math.PI / 2.3), grey, 0, 0.12, 0.45),
  );
  return g;
}

export function createGhost() {
  const g = new Group();
  const robe = createGlowMaterial('white', { emissive: 0.4, glow: true });
  const hair = createDitherMaterial({ albedo: 0.15 });
  g.add(
    part(new ConeGeometry(0.55, 1.9, 10, 1, true), robe, 0, 1.2, 0),
    part(new SphereGeometry(0.28, 10, 8), robe, 0, 2.25, 0),
    part(new CapsuleGeometry(0.3, 0.9, 2, 8), hair, 0, 1.85, 0.08),
  );
  return g;
}

export function createDrunk() {
  const g = new Group();
  const shirt = createDitherMaterial({ tint: 'purple', albedo: 0.9, emissive: 0.1 });
  const face = createGlowMaterial('red', { emissive: 0.5 });
  const bottle = createGlowMaterial('green', { emissive: 0.4 });
  g.add(
    part(new CapsuleGeometry(0.42, 0.55, 3, 8), shirt, 0, 1.1, 0),
    part(new SphereGeometry(0.3, 10, 8), face, 0, 1.95, 0),
    part(new CylinderGeometry(0.06, 0.1, 0.4, 6), bottle, 0.55, 1.75, -0.1),
    part(new CapsuleGeometry(0.1, 0.55, 2, 4).rotateZ(-2.4), shirt, 0.45, 1.6, 0),
    part(new CapsuleGeometry(0.1, 0.55, 2, 4).rotateZ(2.4), shirt, -0.45, 1.6, 0),
  );
  return g;
}

export function createUfo() {
  const g = new Group();
  const hull = createGlowMaterial('purple', { emissive: 0.5, glow: true });
  const dome = createGlowMaterial('green', { emissive: 0.6, glow: true });
  const beam = createGlowMaterial('green', { emissive: 0.4, glow: true });
  const disc = part(new SphereGeometry(6, 16, 6).scale(1, 0.25, 1), hull, 0, 0, 0);
  const top = part(new SphereGeometry(2.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), dome, 0, 0.8, 0);
  const ray = part(new ConeGeometry(5, 30, 16, 1, true), beam, 0, -15, 0);
  ray.name = 'beam';
  g.add(disc, top, ray);
  return g;
}

export function createDamperBall() {
  const g = new Group();
  const gold = createGlowMaterial('gold', { emissive: 0.4, glow: true });
  const eye = createDitherMaterial({ albedo: 0 });
  g.add(
    part(new SphereGeometry(3, 18, 12), gold, 0, 3, 0),
    part(new SphereGeometry(0.4, 6, 5), eye, -0.9, 3.6, -2.75),
    part(new SphereGeometry(0.4, 6, 5), eye, 0.9, 3.6, -2.75),
  );
  return g;
}

export function createSelfieCrowd() {
  const g = new Group();
  const bodyMat = createDitherMaterial({ tint: 'blue', albedo: 0.85, ink: true });
  const phone = createGlowMaterial('white', { emissive: 0.9, glow: true });
  const geo = personGeometry(true);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const p = new Mesh(geo, bodyMat);
    p.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2);
    p.rotation.y = -a;
    const stick = part(
      new CylinderGeometry(0.03, 0.03, 1.4, 4),
      phone,
      Math.cos(a) * 1.6,
      2.6,
      Math.sin(a) * 1.6,
    );
    g.add(p, stick);
  }
  return g;
}

export function createPolice() {
  const g = new Group();
  const uniform = createDitherMaterial({ tint: 'blue', albedo: 0.6, ink: true });
  const vest = createGlowMaterial('gold', { emissive: 0.5 });
  const bar = createGlowMaterial('red', { emissive: 0.4 });
  g.add(part(personGeometry(false), uniform, 0, 0, 0));
  g.add(part(new CapsuleGeometry(0.28, 0.3, 2, 6), vest, 0, 1.12, 0));
  for (let i = -2; i <= 2; i += 1) {
    g.add(part(new BoxGeometry(2.2, 0.25, 0.15), bar, i * 2.3, 0.9, -1.2));
    g.add(part(new BoxGeometry(0.1, 0.9, 0.1), bar, i * 2.3 - 1, 0.45, -1.2));
  }
  return g;
}

export function createStall(tint: 'gold' | 'red' = 'gold') {
  const g = new Group();
  const cart = createDitherMaterial({ albedo: 0.7, tint: 'wood' });
  const sign = createGlowMaterial(tint, { emissive: 0.7, glow: true });
  g.add(part(new BoxGeometry(2.4, 1.1, 1.2), cart, 0, 0.55, 0));
  g.add(part(new BoxGeometry(2.6, 0.5, 0.1), sign, 0, 2.2, 0.6));
  g.add(part(new BoxGeometry(2.6, 0.1, 1.6), cart, 0, 2.5, 0));
  return g;
}

export function createBike() {
  const g = new Group();
  const frame = createGlowMaterial('gold', { emissive: 0.5 });
  const wheel = createDitherMaterial({ albedo: 0.6 });
  g.add(part(new TorusGeometry(0.33, 0.05, 5, 12), wheel, -0.55, 0.35, 0));
  g.add(part(new TorusGeometry(0.33, 0.05, 5, 12), wheel, 0.55, 0.35, 0));
  g.add(part(new BoxGeometry(1.1, 0.08, 0.08), frame, 0, 0.6, 0));
  g.add(part(new BoxGeometry(0.08, 0.5, 0.08), frame, 0.1, 0.85, 0));
  return g;
}
