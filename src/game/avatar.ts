import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Element } from 'src/fortune/ganzhi';
import type { Outfit } from 'src/fortune/meme';

export interface AvatarOptions {
  gender: 'M' | 'F';
  cat: Outfit;
  color: string;
  el: Element;
}

const VERTEX = `
varying vec3 vNormal;
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const FRAGMENT = `
uniform vec3 uInk;
uniform vec3 uLight;
uniform vec3 uParams;
uniform float uCell;
varying vec3 vNormal;
varying vec3 vWorld;
float bayer2(float x, float y) { return x * 2.0 + y * 3.0 - x * y * 4.0; }
float bayer() {
  vec2 p = floor(gl_FragCoord.xy / uCell);
  float x0 = mod(p.x, 2.0);
  float y0 = mod(p.y, 2.0);
  float x1 = mod(floor(p.x / 2.0), 2.0);
  float y1 = mod(floor(p.y / 2.0), 2.0);
  return (bayer2(x0, y0) * 4.0 + bayer2(x1, y1) + 0.5) / 16.0;
}
void main() {
  vec3 n = normalize(vNormal);
  vec3 toL = uLight - vWorld;
  float dist = length(toL);
  float lambert = max(dot(n, toL / dist), 0.0) * 0.6 + 0.4;
  float lantern = 1.5 / (dist * dist * 0.45 + 1.0) * lambert;
  float sky = max(dot(n, vec3(0.35, 0.85, 0.4)), 0.0) * 0.12;
  float lit = clamp(uParams.x * (lantern * 0.55 + sky + 0.02) + uParams.y, 0.0, 1.0);
  float near = clamp(1.6 / (dist * dist * 1.4 + 1.0), 0.0, 1.0);
  float warm = uParams.x * lantern * 0.55 / max(lit, 0.001) * near;
  float t = bayer();
  vec3 ink = uInk;
  if (uParams.z > 0.5 && step(1.0 - t, warm * 0.8) > 0.5) ink = vec3(1.0, 0.48, 0.11);
  gl_FragColor = vec4(mix(vec3(0.0), ink, step(t, lit)), 1.0);
}
`;

export function renderAvatar(opts: AvatarOptions, w = 180, h = 210): string {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x000000, 0);

  const mats: Material[] = [];
  const light = new Vector3(-0.5, 0.55, 0.9);
  const mat = (o: { ink?: string; albedo?: number; emissive?: number; warm?: boolean } = {}) => {
    const m = new ShaderMaterial({
      uniforms: {
        uInk: { value: new Color(o.ink ?? '#ffffff') },
        uLight: { value: light },
        uParams: {
          value: new Vector3(o.albedo ?? 1, o.emissive ?? 0, o.warm === false ? 0 : 1),
        },
        uCell: { value: 1.5 * dpr },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    mats.push(m);
    return m;
  };
  const outlineBlack = new MeshBasicMaterial({ color: 0x000000, side: BackSide });
  const outlineWhite = new MeshBasicMaterial({ color: 0xffffff, side: BackSide });
  mats.push(outlineBlack, outlineWhite);
  const geos: BufferGeometry[] = [];
  const part = (
    geo: BufferGeometry,
    m: Material,
    x = 0,
    y = 0,
    z = 0,
    line = 1.1,
    white = false,
  ) => {
    geos.push(geo);
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    if (line > 0) {
      const hull = new Mesh(geo, white ? outlineWhite : outlineBlack);
      hull.scale.setScalar(line);
      mesh.add(hull);
    }
    return mesh;
  };
  const color = (ink: string, emissive = 0.5) => mat({ ink, albedo: 1, emissive, warm: false });
  const add = (parent: Group, mesh: Mesh, rx = 0, ry = 0, rz = 0) => {
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };

  const girl = opts.gender === 'F';
  const skin = mat({ albedo: 1, emissive: 0.6, warm: false });
  const shirt = mat({ albedo: 1, emissive: 0.5, warm: false });
  const dark = mat({ albedo: 0.12, warm: false });
  const shoe = mat({ albedo: 1, emissive: 0.5, warm: false });

  const root = new Group();
  const body = new Group();
  root.add(body);

  [-0.075, 0.075].forEach((x) => {
    add(
      body,
      part(new BoxGeometry(0.12, 0.06, 0.17), girl ? dark : shoe, x, 0.03, 0.02, 1.18, girl),
    );
    add(
      body,
      part(
        new CapsuleGeometry(girl ? 0.045 : 0.055, 0.07, 3, 8),
        girl ? skin : dark,
        x,
        0.13,
        0,
        1.2,
        !girl,
      ),
    );
  });
  const torso = part(new CapsuleGeometry(0.14, 0.08, 4, 12), shirt, 0, 0.3, 0, 1.1);
  torso.scale.set(girl ? 1 : 1.12, 1, 0.85);
  body.add(torso);
  if (girl) body.add(part(new CylinderGeometry(0.12, 0.2, 0.13, 14), dark, 0, 0.21, 0, 1.08, true));
  body.add(part(new BoxGeometry(0.24, 0.24, 0.12), dark, 0, 0.32, -0.16, 1.08, true));

  const HY = 0.66;
  body.add(part(new SphereGeometry(0.27, 18, 14), skin, 0, HY, 0.02, 1.07));
  const hairCap = part(new SphereGeometry(0.28, 14, 12), dark, 0, HY + 0.035, -0.035, 1.06, true);
  hairCap.scale.set(1.05, 0.88, 1.05);
  body.add(hairCap);
  if (girl) {
    const long = part(new CapsuleGeometry(0.18, 0.2, 4, 12), dark, 0, HY - 0.18, -0.12, 1.06, true);
    long.scale.set(1.35, 1, 0.7);
    body.add(long);
    [-1, 1].forEach((sd) => {
      const lock = new Group();
      lock.position.set(sd * 0.25, HY - 0.08, 0.0);
      lock.rotation.z = sd * 0.14;
      lock.add(part(new CapsuleGeometry(0.065, 0.26, 4, 10), dark, 0, -0.16, 0, 1.08, true));
      const tip = part(new SphereGeometry(0.065, 10, 8), dark, sd * 0.03, -0.32, 0.01, 1.08, true);
      tip.scale.set(1.25, 0.8, 0.9);
      lock.add(tip);
      body.add(lock);
    });
  }
  const bangs = part(
    new SphereGeometry(0.285, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.36),
    dark,
    0,
    HY,
    0.02,
    1.04,
    true,
  );
  bangs.rotation.x = 0.45;
  body.add(bangs);
  [-1, 1].forEach((sd) => {
    const side = part(
      new SphereGeometry(0.07, 10, 8),
      dark,
      sd * 0.235,
      HY - 0.02,
      0.1,
      1.08,
      true,
    );
    side.scale.set(0.6, 1.3, 0.8);
    body.add(side);
  });
  const ink0 = mat({ ink: '#000000', albedo: 0, emissive: 0, warm: false });
  const blushMat = color('#ff9db8', 0.75);
  const EYE: Partial<Record<Outfit, 'happy' | 'sharp' | 'focus' | 'sparkle'>> = {
    sales: 'happy',
    care: 'happy',
    preschool: 'happy',
    host: 'happy',
    florist: 'happy',
    chef: 'happy',
    counselor: 'happy',
    realtor: 'happy',
    luxury: 'happy',
    insurer: 'happy',
    salesrep: 'happy',
    farmer: 'happy',
    performer: 'happy',
    director: 'happy',
    marketer: 'happy',
    police: 'sharp',
    soldier: 'sharp',
    firefighter: 'sharp',
    law: 'sharp',
    boss: 'sharp',
    builder: 'sharp',
    politician: 'sharp',
    tech: 'focus',
    finance: 'focus',
    advisor: 'focus',
    actuary: 'focus',
    trader: 'sharp',
    accountant: 'focus',
    chip: 'focus',
    manage: 'focus',
    writer: 'focus',
    scrivener: 'focus',
    biotech: 'focus',
    chemist: 'focus',
    mechdesign: 'focus',
    architect: 'focus',
    lecturer: 'focus',
    teacher: 'focus',
    photographer: 'sparkle',
    ecologist: 'sparkle',
    reporter: 'sparkle',
    creative: 'sparkle',
    interior: 'sparkle',
    fisher: 'sparkle',
  };
  const eyeStyle = EYE[opts.cat];
  const shine = mat({ ink: '#ffffff', albedo: 1, emissive: 1, warm: false });
  [-0.085, 0.085].forEach((x) => {
    const sd = Math.sign(x);
    if (eyeStyle === 'happy') {
      body.add(
        part(new TorusGeometry(0.034, 0.013, 6, 12, Math.PI), ink0, x, HY - 0.025, 0.285, 0),
      );
    } else if (eyeStyle === 'focus') {
      body.add(part(new BoxGeometry(0.06, 0.016, 0.01), ink0, x, HY - 0.015, 0.285, 0));
    } else {
      const big = eyeStyle === 'sparkle';
      const e = part(new SphereGeometry(big ? 0.04 : 0.032, 10, 8), ink0, x, HY - 0.01, 0.265, 0);
      e.scale.set(1, big ? 1.35 : 1.6, 0.5);
      body.add(e);
      if (big)
        body.add(part(new SphereGeometry(0.012, 6, 4), shine, x - 0.012, HY + 0.008, 0.285, 0));
      if (eyeStyle === 'sharp') {
        const brow = part(new BoxGeometry(0.07, 0.018, 0.01), ink0, x, HY + 0.05, 0.3, 1.35, true);
        brow.rotation.z = -sd * 0.35;
        body.add(brow);
      }
    }
    const b = part(new SphereGeometry(0.034, 10, 8), blushMat, x * 1.75, HY - 0.075, 0.215, 0);
    b.scale.set(1.3, 0.75, 0.4);
    body.add(b);
  });
  const mouth = part(new SphereGeometry(0.022, 8, 6), ink0, 0, HY - 0.08, 0.275, 0);
  mouth.scale.set(1.3, 0.55, 0.4);
  body.add(mouth);

  const wool = mat({ albedo: 1, emissive: 0.7, warm: false });
  const hat = new Group();
  hat.position.set(0, HY + 0.02, -0.03);
  hat.scale.setScalar(0.98);
  const cap = part(
    new SphereGeometry(0.29, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
    wool,
    0,
    0.02,
    -0.01,
    1.06,
  );
  hat.add(cap);
  const puffBig = new SphereGeometry(0.085, 12, 10);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    hat.add(
      part(
        puffBig,
        wool,
        Math.sin(a) * 0.255,
        0.13 + Math.cos(a) * 0.015,
        Math.cos(a) * 0.235,
        1.1,
      ),
    );
  }
  [
    [0, 0.3, 0.02, 1.1],
    [-0.11, 0.27, 0.06, 0.9],
    [0.11, 0.27, 0.06, 0.9],
    [0, 0.26, 0.14, 0.85],
    [-0.08, 0.27, -0.09, 0.9],
    [0.08, 0.27, -0.09, 0.9],
  ].forEach(([x, y, z, k]) => {
    const p0 = part(puffBig, wool, x, y, z, 1.1);
    p0.scale.setScalar(k);
    hat.add(p0);
  });
  [-1, 1].forEach((sd) => {
    const ear = new Group();
    ear.position.set(sd * 0.27, 0.14, 0.02);
    ear.rotation.z = sd * 1.25;
    const outer = part(new SphereGeometry(0.075, 12, 10), wool, 0, -0.06, 0, 1.12);
    outer.scale.set(0.75, 1.35, 0.55);
    ear.add(outer);
    const inner = part(new SphereGeometry(0.05, 10, 8), color('#ffb3c8', 0.75), 0, -0.065, 0.03, 0);
    inner.scale.set(0.6, 1.2, 0.35);
    ear.add(inner);
    hat.add(ear);
  });
  if (girl) {
    const bowMat = color('#ff7b1c', 0.8);
    const bow = new Group();
    bow.position.set(0.17, 0.25, 0.14);
    bow.rotation.z = -0.4;
    [-0.045, 0.045].forEach((x) => {
      const loop = part(new SphereGeometry(0.045, 8, 6), bowMat, x, 0, 0, 1.15);
      loop.scale.set(1.3, 0.9, 0.6);
      bow.add(loop);
    });
    bow.add(part(new SphereGeometry(0.02, 6, 4), bowMat, 0, 0, 0.01, 0));
    hat.add(bow);
  }
  body.add(hat);

  const scarfMat = color(opts.color, 0.55);
  add(body, part(new TorusGeometry(0.12, 0.04, 8, 18), scarfMat, 0, 0.43, 0, 1.08), Math.PI / 2);
  add(body, part(new BoxGeometry(0.06, 0.12, 0.03), scarfMat, 0.07, 0.35, 0.13, 1.1), 0, 0, 0.2);

  const armGeo = new CapsuleGeometry(0.045, 0.1, 3, 8).translate(0, -0.08, 0);
  const robeSleeve = opts.cat === 'law' ? color('#1f1f28', 0.3) : null;
  const makeArm = (x: number, rx: number, rz: number) => {
    const arm = new Group();
    arm.position.set(x, 0.42, 0);
    arm.rotation.set(rx, 0, rz);
    arm.add(part(armGeo, robeSleeve ?? shirt, 0, 0, 0, 1.18, !!robeSleeve));
    arm.add(part(new SphereGeometry(0.05, 8, 6), skin, 0, -0.17, 0, 1.15));
    body.add(arm);
  };
  const shoot = opts.cat === 'photographer';
  const guard = opts.cat === 'soldier';
  const card = opts.cat === 'salesrep';
  makeArm(
    -0.17,
    shoot ? -2.1 : guard ? -1.1 : card ? -1.4 : -0.7,
    shoot ? -0.45 : guard ? -0.3 : card ? 0.35 : -0.55,
  );
  const oath = opts.cat === 'politician';
  makeArm(
    0.17,
    oath ? 0.25 : shoot ? -2.1 : card ? -1.4 : guard ? -1.1 : 0.1,
    oath ? 2.35 : shoot ? 0.45 : card ? -0.35 : guard ? 0.3 : 0.35,
  );
  if (card) {
    const bizCard = new Group();
    bizCard.position.set(0, 0.41, 0.22);
    bizCard.rotation.x = -0.15;
    bizCard.add(part(new BoxGeometry(0.15, 0.09, 0.006), color('#ffffff', 0.95), 0, 0, 0, 1.15));
    bizCard.add(part(new BoxGeometry(0.15, 0.018, 0.007), color('#3b7bd6', 0.75), 0, 0.036, 0, 0));
    bizCard.add(
      part(new BoxGeometry(0.07, 0.008, 0.007), color('#3a3a44', 0.4), -0.02, 0.006, 0.002, 0),
    );
    bizCard.add(
      part(new BoxGeometry(0.05, 0.006, 0.007), color('#3a3a44', 0.4), -0.03, -0.012, 0.002, 0),
    );
    bizCard.add(
      part(new BoxGeometry(0.06, 0.006, 0.007), color('#3a3a44', 0.4), -0.025, -0.026, 0.002, 0),
    );
    [-1, 1].forEach((sd) => {
      const thumb = part(new SphereGeometry(0.022, 8, 6), skin, sd * 0.07, -0.005, 0.012, 1.15);
      thumb.scale.set(0.8, 1.1, 0.6);
      bizCard.add(thumb);
    });
    body.add(bizCard);
  }
  if (oath) {
    const hand = new Group();
    hand.position.set(0.34, 0.64, 0.11);
    hand.scale.setScalar(1.3);
    hand.rotation.z = -0.15;
    const palm = part(new SphereGeometry(0.055, 12, 10), skin, 0, 0, 0, 1.15);
    palm.scale.set(1, 1.1, 0.45);
    hand.add(palm);
    [-0.03, -0.01, 0.01, 0.03].forEach((x, n) =>
      hand.add(
        part(
          new CapsuleGeometry(0.011, 0.04 + (n === 1 || n === 2 ? 0.01 : 0), 3, 6),
          skin,
          x,
          0.07,
          0,
          1.2,
        ),
      ),
    );
    const thumb = part(new CapsuleGeometry(0.011, 0.035, 3, 6), skin, -0.055, 0.015, 0, 1.2);
    thumb.rotation.z = 0.9;
    hand.add(thumb);
    body.add(hand);
  }
  const TOOL = new Vector3(-0.27, 0.3, 0.13);

  const job = new Group();
  const tool = new Group();
  tool.position.copy(TOOL);
  const glasses = () => {
    const rim = color('#2a1050', 0.2);
    [-0.085, 0.085].forEach((x) =>
      job.add(part(new TorusGeometry(0.055, 0.012, 6, 18), rim, x, HY - 0.01, 0.28, 0)),
    );
    job.add(part(new BoxGeometry(0.05, 0.012, 0.01), rim, 0, HY, 0.29, 0));
  };
  const tie = (ink: string) => {
    add(
      job,
      part(new ConeGeometry(0.035, 0.14, 4), color(ink, 0.55), 0, 0.29, 0.135, 1.12),
      Math.PI,
    );
    job.add(part(new SphereGeometry(0.025, 6, 4), color(ink, 0.55), 0, 0.37, 0.13, 1.1));
  };
  const capHat = (ink: string, patch = '#ffffff') => {
    const m = color(ink, 0.6);
    job.add(
      part(
        new SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        m,
        0,
        HY + 0.24,
        -0.03,
        1.06,
      ),
    );
    const visor = part(
      new CylinderGeometry(0.15, 0.15, 0.028, 16, 1, false, -Math.PI / 2, Math.PI),
      m,
      0,
      HY + 0.23,
      0.1,
      1.1,
    );
    visor.rotation.x = 0.5;
    job.add(visor);
    job.add(part(new SphereGeometry(0.022, 8, 6), m, 0, HY + 0.41, -0.03, 1.12));
    job.add(part(new BoxGeometry(0.08, 0.05, 0.012), color(patch, 0.85), 0, HY + 0.31, 0.11, 1.12));
  };
  const mic = (head: string) => {
    tool.add(
      part(
        new CylinderGeometry(0.02, 0.015, 0.15, 10),
        color('#2a2a33', 0.35),
        0,
        0.02,
        0.03,
        1.15,
      ),
    );
    tool.add(part(new SphereGeometry(0.045, 12, 10), color(head, 0.7), 0, 0.12, 0.03, 1.12));
  };
  const book = (cover: string) => {
    tool.add(part(new BoxGeometry(0.15, 0.19, 0.035), color(cover, 0.55), 0, 0.02, 0.04, 1.12));
    tool.add(
      part(new BoxGeometry(0.135, 0.17, 0.037), color('#ffffff', 0.85), 0.01, 0.02, 0.04, 0),
    );
    tool.add(part(new BoxGeometry(0.15, 0.19, 0.012), color(cover, 0.55), 0, 0.02, 0.06, 0));
  };
  const apron = (ink: string) => {
    const m = color(ink, 0.6);
    job.add(part(new BoxGeometry(0.2, 0.13, 0.02), m, 0, 0.24, 0.125, 1.1));
    job.add(part(new BoxGeometry(0.12, 0.07, 0.02), m, 0, 0.33, 0.12, 1.1));
    [-1, 1].forEach((sd) => {
      const strap = part(new BoxGeometry(0.018, 0.1, 0.012), m, sd * 0.065, 0.39, 0.11, 0);
      strap.rotation.z = sd * -0.3;
      job.add(strap);
    });
    job.add(part(new BoxGeometry(0.08, 0.05, 0.012), color('#ffffff', 0.85), 0, 0.22, 0.137, 1.1));
    job.add(part(new SphereGeometry(0.012, 6, 4), color('#ff6fb5', 0.8), 0.025, 0.235, 0.145, 0));
  };
  const scaleRuler = () => {
    const ruler = new Group();
    ruler.add(
      part(
        new CylinderGeometry(0.036, 0.036, 0.32, 3).rotateY(Math.PI),
        color('#f2f4f8', 0.9),
        0,
        0,
        0,
        1.12,
      ),
    );
    for (let n = 0; n < 15; n += 1) {
      const y = -0.14 + n * 0.02;
      ruler.add(
        part(
          new BoxGeometry(n % 5 === 0 ? 0.03 : 0.016, 0.004, 0.004),
          color('#2a2a33', 0.35),
          0,
          y,
          0.016,
          0,
        ),
      );
    }
    ruler.add(
      part(
        new CylinderGeometry(0.037, 0.037, 0.02, 3).rotateY(Math.PI),
        color('#3b7bd6', 0.7),
        0,
        0.15,
        0,
        0,
      ),
    );
    ruler.add(
      part(
        new CylinderGeometry(0.037, 0.037, 0.02, 3).rotateY(Math.PI),
        color('#e8413c', 0.7),
        0,
        -0.15,
        0,
        0,
      ),
    );
    return ruler;
  };
  const planRoll = (
    paperInk: string,
    curlInk: string,
    lineInk: string,
    lines: number[][],
    drop = 0,
  ) => {
    const planG = new Group();
    planG.position.set(-0.04, 0.05, 0.07);
    planG.rotation.set(0, 0.6, 0.12);
    const paper = color(paperInk, 0.9);
    planG.add(part(new BoxGeometry(0.21, 0.2 + drop, 0.006), paper, 0, -drop / 2, 0, 1.08));
    planG.add(
      part(
        new CylinderGeometry(0.05, 0.05, 0.25, 20).rotateZ(Math.PI / 2),
        paper,
        0,
        0.125,
        -0.02,
        1.1,
      ),
    );
    const curl = color(curlInk, 0.6);
    [0.044, 0.031].forEach((r) =>
      planG.add(
        part(
          new TorusGeometry(r, 0.0035, 5, 20).rotateY(Math.PI / 2),
          curl,
          -0.127,
          0.125,
          -0.02,
          0,
        ),
      ),
    );
    planG.add(
      part(
        new CylinderGeometry(0.017, 0.017, 0.006, 14).rotateZ(Math.PI / 2),
        color('#3a2a14', 0.3),
        -0.127,
        0.125,
        -0.02,
        0,
      ),
    );
    planG.add(
      part(
        new CylinderGeometry(0.013, 0.013, 0.21, 12).rotateZ(Math.PI / 2),
        paper,
        0,
        -0.1 - drop,
        0.008,
        1.12,
      ),
    );
    const line = color(lineInk, 0.85);
    lines.forEach(([x, y, lw, lh]) =>
      planG.add(part(new BoxGeometry(lw, lh, 0.004), line, x, y, 0.006, 0)),
    );
    return planG;
  };
  switch (opts.cat) {
    case 'civil': {
      tie('#3557c9');
      job.add(
        part(new BoxGeometry(0.075, 0.095, 0.015), color('#ffffff', 0.8), 0.075, 0.27, 0.14, 1.12),
      );
      job.add(
        part(new BoxGeometry(0.075, 0.025, 0.02), color('#3557c9', 0.6), 0.075, 0.305, 0.145, 0),
      );
      tool.add(
        part(new CylinderGeometry(0.035, 0.045, 0.12, 12), color('#c98a3a', 0.5), 0, 0.06, 0, 1.12),
      );
      tool.add(part(new BoxGeometry(0.11, 0.05, 0.11), color('#e8413c', 0.6), 0, -0.02, 0, 1.12));
      break;
    }
    case 'sales': {
      const horn = part(
        new CylinderGeometry(0.09, 0.03, 0.2, 14, 1, true),
        color('#ff5a6a', 0.6),
        -0.06,
        0.04,
        0.04,
        1.1,
      );
      horn.rotation.z = Math.PI / 2 + 0.3;
      tool.add(horn);
      tool.add(
        part(new BoxGeometry(0.04, 0.08, 0.04), color('#ffffff', 0.7), 0.03, -0.03, 0.04, 1.12),
      );
      job.add(
        part(new TorusGeometry(0.29, 0.016, 6, 24, Math.PI), dark, 0, HY + 0.02, 0.02, 1.15, true),
      );
      [-1, 1].forEach((sd) =>
        add(
          job,
          part(
            new CylinderGeometry(0.055, 0.055, 0.05, 14),
            color('#ff5a6a', 0.6),
            sd * 0.29,
            HY,
            0.02,
            1.12,
          ),
          0,
          0,
          Math.PI / 2,
        ),
      );
      break;
    }
    case 'tech': {
      glasses();
      tool.add(part(new BoxGeometry(0.26, 0.02, 0.17), color('#c9d2e6', 0.6), 0.04, 0, 0.04, 1.1));
      const screen = new Group();
      screen.position.set(0.04, 0.01, -0.04);
      screen.rotation.x = -0.25;
      screen.add(
        part(
          new BoxGeometry(0.26, 0.17, 0.02).translate(0, 0.085, 0),
          color('#c9d2e6', 0.6),
          0,
          0,
          0,
          1.1,
        ),
      );
      screen.add(
        part(
          new BoxGeometry(0.22, 0.13, 0.005).translate(0, 0.085, 0.012),
          color('#3a7bff', 0.85),
          0,
          0,
          0,
          0,
        ),
      );
      [0.13, 0.1, 0.07].forEach((y, i) =>
        screen.add(
          part(
            new BoxGeometry(0.06 + i * 0.03, 0.012, 0.005),
            color('#ffffff', 1),
            -0.05 + i * 0.015,
            y,
            0.017,
            0,
          ),
        ),
      );
      tool.add(screen);
      break;
    }
    case 'creative': {
      const beret = part(
        new SphereGeometry(0.13, 14, 10),
        color('#9b5ad6', 0.55),
        0.08,
        HY + 0.25,
        0,
        1.1,
      );
      beret.scale.set(1.3, 0.35, 1.2);
      job.add(beret);
      job.add(
        part(new SphereGeometry(0.02, 8, 6), color('#9b5ad6', 0.55), 0.08, HY + 0.295, 0, 1.15),
      );
      const pal = part(
        new CylinderGeometry(0.11, 0.11, 0.025, 18),
        color('#f3dcae', 0.6),
        0,
        0,
        0.05,
        1.12,
      );
      pal.rotation.x = Math.PI / 2 - 0.3;
      tool.add(pal);
      ['#ff4f6a', '#ffd84a', '#3a7bff', '#5ad06a'].forEach((c, i) => {
        const a = i * 1.2 - 0.6;
        tool.add(
          part(
            new SphereGeometry(0.022, 8, 6),
            color(c, 0.8),
            Math.cos(a) * 0.065,
            Math.sin(a) * 0.065,
            0.075,
            1.15,
          ),
        );
      });
      const brush = part(
        new CylinderGeometry(0.012, 0.012, 0.24, 6),
        color('#c98a3a', 0.5),
        0.1,
        0.12,
        0.08,
        1.2,
      );
      brush.rotation.z = -0.5;
      tool.add(brush);
      tool.add(
        part(new ConeGeometry(0.022, 0.05, 6), color('#ff4f6a', 0.8), 0.16, 0.23, 0.08, 1.15),
      );
      break;
    }
    case 'care': {
      const red = color('#ff4f6a', 0.7);
      const nurse = new Group();
      nurse.position.set(0, HY + 0.33, 0.17);
      nurse.rotation.x = -0.5;
      nurse.add(part(new BoxGeometry(0.2, 0.08, 0.1), color('#ffffff', 0.9), 0, 0, 0, 1.1));
      nurse.add(part(new BoxGeometry(0.06, 0.018, 0.02), red, 0, 0, 0.052, 0));
      nurse.add(part(new BoxGeometry(0.018, 0.06, 0.02), red, 0, 0, 0.052, 0));
      job.add(nurse);
      add(
        job,
        part(
          new TorusGeometry(0.1, 0.012, 6, 18, Math.PI),
          color('#8a9ab8', 0.5),
          0,
          0.37,
          0.12,
          1.15,
        ),
        0,
        0,
        Math.PI,
      );
      job.add(
        part(
          new CylinderGeometry(0.03, 0.03, 0.015, 12).rotateX(Math.PI / 2),
          color('#c9d2e6', 0.7),
          0.1,
          0.25,
          0.14,
          1.15,
        ),
      );
      tool.add(
        part(new BoxGeometry(0.18, 0.13, 0.08), color('#ffffff', 0.75), 0, -0.04, 0.03, 1.1),
      );
      tool.add(part(new BoxGeometry(0.07, 0.02, 0.01), red, 0, -0.04, 0.075, 0));
      tool.add(part(new BoxGeometry(0.02, 0.07, 0.01), red, 0, -0.04, 0.075, 0));
      break;
    }
    case 'finance': {
      glasses();
      tie('#e8413c');
      for (let n = 0; n < 5; n += 1) {
        const sheet = part(
          new BoxGeometry(0.17, 0.011, 0.12),
          color(n % 2 ? '#ffffff' : '#eef1f6', 0.88),
          Math.sin(n * 1.9) * 0.01,
          -0.05 + n * 0.014,
          0.06,
          1.12,
        );
        sheet.rotation.y = Math.sin(n * 2.7) * 0.1;
        tool.add(sheet);
      }
      [-0.35, 0, 0.35].forEach((r, n) => {
        const bill = new Group();
        bill.position.set(-0.02 + n * 0.02, 0.05 + n * 0.012, 0.09);
        bill.rotation.set(-0.5, 0, r);
        bill.add(part(new BoxGeometry(0.15, 0.075, 0.004), color('#9fe0a8', 0.8), 0, 0, 0, 1.12));
        bill.add(
          part(new BoxGeometry(0.15, 0.016, 0.005), color('#3f9a5a', 0.6), 0, -0.02, 0.001, 0),
        );
        bill.add(
          part(
            new CylinderGeometry(0.018, 0.018, 0.005, 14).rotateX(Math.PI / 2),
            color('#3f9a5a', 0.6),
            0.04,
            0.008,
            0.002,
            0,
          ),
        );
        bill.add(
          part(new BoxGeometry(0.03, 0.012, 0.005), color('#3f9a5a', 0.6), -0.045, 0.015, 0.002, 0),
        );
        tool.add(bill);
      });
      break;
    }
    case 'boss': {
      const gold = color('#ffd84a', 0.7);
      const bowTie = color('#e8413c', 0.6);
      [-1, 1].forEach((sd) =>
        add(
          job,
          part(new ConeGeometry(0.035, 0.06, 4), bowTie, sd * 0.035, 0.37, 0.13, 1.12),
          0,
          0,
          (-sd * Math.PI) / 2,
        ),
      );
      tool.add(part(new BoxGeometry(0.2, 0.14, 0.06), color('#8a4f2a', 0.5), 0, -0.07, 0.03, 1.1));
      tool.add(
        part(
          new TorusGeometry(0.03, 0.01, 6, 12, Math.PI),
          color('#5a3018', 0.4),
          0,
          0.0,
          0.03,
          1.15,
        ),
      );
      tool.add(part(new BoxGeometry(0.04, 0.02, 0.01), gold, 0, -0.04, 0.065, 0));
      break;
    }
    case 'law': {
      const robeM = color('#1f1f28', 0.3);
      const gown = part(new CylinderGeometry(0.16, 0.24, 0.34, 18), robeM, 0, 0.2, 0, 1.08, true);
      gown.scale.set(girl ? 1.0 : 1.08, 1, 0.82);
      job.add(gown);
      const shoulders = part(
        new SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        robeM,
        0,
        0.36,
        0,
        1.08,
        true,
      );
      shoulders.scale.set(girl ? 1.0 : 1.1, 0.5, 0.85);
      job.add(shoulders);
      [-1, 1].forEach((sd) => {
        const trim = part(
          new BoxGeometry(0.024, 0.32, 0.01),
          color('#ffffff', 0.9),
          sd * 0.04,
          0.21,
          0.16,
          0,
        );
        trim.rotation.set(-0.2, 0, sd * -0.12);
        job.add(trim);
        const band = part(
          new BoxGeometry(0.026, 0.065, 0.008),
          color('#ffffff', 0.95),
          sd * 0.016,
          0.33,
          0.155,
          1.12,
        );
        band.rotation.z = sd * -0.08;
        job.add(band);
      });
      const handle = part(
        new CylinderGeometry(0.016, 0.016, 0.22, 8),
        color('#c98a3a', 0.5),
        0,
        0.06,
        0.05,
        1.18,
      );
      handle.rotation.z = 0.3;
      tool.add(handle);
      const head = part(
        new CylinderGeometry(0.05, 0.05, 0.15, 14),
        color('#8a4f2a', 0.55),
        -0.035,
        0.17,
        0.05,
        1.1,
      );
      head.rotation.z = Math.PI / 2 + 0.3;
      tool.add(head);
      [-1, 1].forEach((sd) => {
        const band = part(
          new CylinderGeometry(0.052, 0.052, 0.015, 14),
          color('#ffd84a', 0.7),
          -0.035 + sd * 0.05 * Math.cos(0.3),
          0.17 + sd * 0.05 * Math.sin(0.3),
          0.05,
          0,
        );
        band.rotation.z = Math.PI / 2 + 0.3;
        tool.add(band);
      });
      break;
    }
    case 'manage': {
      tool.add(part(new BoxGeometry(0.16, 0.21, 0.02), color('#c98a3a', 0.5), 0, 0, 0.05, 1.1));
      tool.add(
        part(new BoxGeometry(0.13, 0.17, 0.005), color('#ffffff', 0.85), 0, -0.01, 0.062, 0),
      );
      tool.add(
        part(new BoxGeometry(0.07, 0.025, 0.02), color('#9aa4b8', 0.6), 0, 0.1, 0.065, 1.12),
      );
      [0.04, -0.01, -0.06].forEach((y) => {
        tool.add(
          part(new BoxGeometry(0.02, 0.02, 0.005), color('#5ad06a', 0.8), -0.04, y, 0.067, 0),
        );
        tool.add(
          part(new BoxGeometry(0.06, 0.012, 0.005), color('#2a1050', 0.3), 0.02, y, 0.067, 0),
        );
      });
      const pencil = part(
        new CylinderGeometry(0.014, 0.014, 0.16, 6),
        color('#ffd84a', 0.7),
        0.27,
        HY + 0.04,
        0.08,
        1.18,
      );
      pencil.rotation.z = 1.1;
      job.add(pencil);
      break;
    }
    case 'farmer': {
      const straw = color('#e8c66a', 0.65);
      const douli = part(new ConeGeometry(0.36, 0.13, 22), straw, 0, HY + 0.32, -0.02, 1.06);
      douli.rotation.x = -0.12;
      job.add(douli);
      const douliBand = part(
        new TorusGeometry(0.25, 0.013, 6, 24),
        color('#8a5a2a', 0.45),
        0,
        HY + 0.295,
        -0.02,
        0,
      );
      douliBand.rotation.x = Math.PI / 2 - 0.12;
      job.add(douliBand);
      job.add(part(new SphereGeometry(0.025, 8, 6), color('#c98a3a', 0.5), 0, HY + 0.39, -0.03, 0));
      const boot = color('#3fae4f', 0.6);
      [-0.075, 0.075].forEach((x) =>
        job.add(part(new BoxGeometry(0.13, 0.1, 0.18), boot, x, 0.05, 0.02, 1.12)),
      );
      const shovel = new Group();
      shovel.rotation.z = 0.18;
      const wood = color('#c98a3a', 0.5);
      shovel.add(part(new CylinderGeometry(0.014, 0.014, 0.42, 8), wood, 0, 0.1, 0, 1.18));
      shovel.add(
        part(
          new CylinderGeometry(0.013, 0.013, 0.1, 8).rotateZ(Math.PI / 2),
          wood,
          0,
          0.32,
          0,
          1.18,
        ),
      );
      const spade = part(
        new SphereGeometry(0.075, 12, 10),
        color('#b8c0cc', 0.6),
        0,
        -0.15,
        0.01,
        1.12,
      );
      spade.scale.set(0.95, 1.25, 0.25);
      shovel.add(spade);
      tool.add(shovel);
      break;
    }
    case 'firefighter': {
      const red = color('#e8413c', 0.6);
      const dome = part(
        new SphereGeometry(0.25, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        red,
        0,
        HY + 0.19,
        -0.02,
        1.06,
      );
      job.add(dome);
      const brim = part(
        new CylinderGeometry(0.29, 0.33, 0.025, 22),
        red,
        0,
        HY + 0.19,
        -0.05,
        1.08,
      );
      brim.rotation.x = -0.1;
      job.add(brim);
      job.add(
        part(new BoxGeometry(0.1, 0.11, 0.02), color('#ffd84a', 0.8), 0, HY + 0.28, 0.22, 1.12),
      );
      job.add(
        part(new BoxGeometry(0.06, 0.03, 0.022), color('#ffffff', 0.9), 0, HY + 0.28, 0.232, 0),
      );
      job.add(
        part(new BoxGeometry(0.045, 0.05, 0.42), color('#b52a26', 0.55), 0, HY + 0.42, -0.03, 1.08),
      );
      const tailBrim = part(
        new CylinderGeometry(0.4, 0.4, 0.022, 18, 1, false, Math.PI / 2, Math.PI),
        red,
        0,
        HY + 0.18,
        -0.04,
        1.08,
      );
      tailBrim.rotation.x = -0.25;
      job.add(tailBrim);
      const reflect = color('#ffe600', 0.85);
      [0.24, 0.32].forEach((y) =>
        job.add(part(new BoxGeometry(0.3, 0.025, 0.02), reflect, 0, y, 0.125, 0)),
      );
      tool.add(part(new CylinderGeometry(0.055, 0.055, 0.2, 16), red, 0, -0.03, 0.03, 1.12));
      tool.add(
        part(
          new CylinderGeometry(0.057, 0.057, 0.05, 16),
          color('#ffffff', 0.85),
          0,
          -0.05,
          0.03,
          0,
        ),
      );
      tool.add(part(new BoxGeometry(0.03, 0.025, 0.01), red, 0, -0.05, 0.088, 0));
      tool.add(
        part(
          new SphereGeometry(0.055, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          red,
          0,
          0.07,
          0.03,
          1.1,
        ),
      );
      const steel2 = color('#b8c0cc', 0.6);
      tool.add(part(new CylinderGeometry(0.02, 0.025, 0.05, 10), steel2, 0, 0.13, 0.03, 1.12));
      const lever = part(
        new BoxGeometry(0.1, 0.014, 0.026),
        color('#2a2a33', 0.35),
        0.02,
        0.17,
        0.03,
        1.12,
      );
      lever.rotation.z = -0.25;
      tool.add(lever);
      tool.add(
        part(new BoxGeometry(0.08, 0.012, 0.024), color('#2a2a33', 0.35), 0.02, 0.145, 0.03, 1.12),
      );
      tool.add(
        part(
          new CylinderGeometry(0.02, 0.02, 0.01, 12).rotateX(Math.PI / 2),
          color('#ffffff', 0.9),
          -0.03,
          0.12,
          0.06,
          1.12,
        ),
      );
      tool.add(
        part(new BoxGeometry(0.003, 0.016, 0.004), color('#e8413c', 0.8), -0.03, 0.123, 0.067, 0),
      );
      const hoseMat = color('#2a2a33', 0.3);
      const hose = part(
        new TorusGeometry(0.075, 0.013, 6, 18, Math.PI * 1.15),
        hoseMat,
        0.03,
        0.06,
        0.07,
        1.15,
      );
      hose.rotation.z = -Math.PI / 2;
      tool.add(hose);
      const nozzle = part(new ConeGeometry(0.022, 0.06, 10), hoseMat, 0.0, -0.035, 0.07, 1.12);
      nozzle.rotation.z = Math.PI + 0.4;
      tool.add(nozzle);
      break;
    }
    case 'police': {
      const navy = color('#1f2f6b', 0.45);
      job.add(part(new CylinderGeometry(0.2, 0.18, 0.1, 20), navy, 0, HY + 0.24, -0.02, 1.08));
      const crown = part(
        new CylinderGeometry(0.26, 0.22, 0.05, 20),
        navy,
        0,
        HY + 0.31,
        -0.03,
        1.08,
      );
      crown.rotation.x = -0.12;
      job.add(crown);
      const visor = part(
        new CylinderGeometry(0.15, 0.15, 0.015, 16, 1, false, -Math.PI / 2, Math.PI),
        color('#15151c', 0.3),
        0,
        HY + 0.2,
        0.12,
        1.1,
      );
      visor.rotation.x = 0.25;
      job.add(visor);
      const gold = color('#ffd84a', 0.85);
      job.add(part(new SphereGeometry(0.035, 10, 8), gold, 0, HY + 0.26, 0.19, 1.12));
      [-1, 1].forEach((sd) => {
        const wingG = part(
          new SphereGeometry(0.03, 8, 6),
          gold,
          sd * 0.055,
          HY + 0.265,
          0.185,
          1.12,
        );
        wingG.scale.set(1.5, 0.5, 0.4);
        wingG.rotation.z = sd * 0.35;
        job.add(wingG);
      });
      job.add(part(new BoxGeometry(0.3, 0.014, 0.02), gold, 0, HY + 0.205, 0.17, 0));
      tie('#1f2f6b');
      const badge = new Group();
      badge.position.set(0.08, 0.3, 0.135);
      badge.scale.setScalar(1.5);
      badge.add(part(new BoxGeometry(0.055, 0.045, 0.012), gold, 0, 0.008, 0, 1.15));
      const shieldTip = part(new ConeGeometry(0.039, 0.03, 4), gold, 0, -0.022, 0, 1.15);
      shieldTip.rotation.set(Math.PI, Math.PI / 4, 0);
      shieldTip.scale.set(1, 1, 0.3);
      badge.add(shieldTip);
      badge.add(
        part(
          new CylinderGeometry(0.016, 0.016, 0.006, 14).rotateX(Math.PI / 2),
          color('#1f2f6b', 0.5),
          0,
          0.004,
          0.008,
          0,
        ),
      );
      [0, Math.PI / 2.5, (Math.PI * 2) / 2.5, (Math.PI * 3) / 2.5, (Math.PI * 4) / 2.5].forEach(
        (r) => {
          const pt = part(
            new BoxGeometry(0.004, 0.012, 0.003),
            gold,
            Math.sin(r) * 0.005,
            0.004 + Math.cos(r) * 0.005,
            0.012,
            0,
          );
          pt.rotation.z = -r;
          badge.add(pt);
        },
      );
      job.add(badge);
      const silver = color('#e6ebf2', 0.85);
      job.add(
        part(
          new CylinderGeometry(0.014, 0.014, 0.05, 10).rotateX(Math.PI / 2),
          silver,
          0.01,
          HY - 0.085,
          0.3,
          1.15,
        ),
      );
      job.add(part(new SphereGeometry(0.024, 10, 8), silver, 0.03, HY - 0.095, 0.33, 1.15));
      const cord = part(
        new TorusGeometry(0.07, 0.004, 4, 14, Math.PI * 0.8),
        color('#e8413c', 0.75),
        0.06,
        HY - 0.15,
        0.26,
        0,
      );
      cord.rotation.z = -Math.PI * 0.55;
      job.add(cord);
      [0.03, 0.05, 0.07].forEach((r, n) => {
        const wave = part(
          new TorusGeometry(r, 0.006, 4, 12, Math.PI * 0.6),
          color('#ffe14a', 1),
          0.08,
          HY - 0.09,
          0.31,
          1.25,
        );
        wave.rotation.z = -Math.PI * 0.3;
        wave.position.x += n * 0.012;
        job.add(wave);
      });
      tool.add(
        part(
          new CylinderGeometry(0.018, 0.018, 0.28, 12),
          color('#ff2a2a', 1),
          0,
          0.15,
          0.02,
          1.15,
        ),
      );
      tool.add(
        part(new CylinderGeometry(0.008, 0.008, 0.26, 8), color('#ffd0c8', 1), 0, 0.15, 0.035, 0),
      );
      [0.08, 0.2].forEach((y) =>
        tool.add(
          part(new CylinderGeometry(0.02, 0.02, 0.014, 12), color('#ffffff', 1), 0, y, 0.02, 0),
        ),
      );
      tool.add(part(new SphereGeometry(0.019, 10, 8), color('#ffffff', 1), 0, 0.29, 0.02, 1.12));
      const grip = color('#2a2a33', 0.3);
      tool.add(part(new CylinderGeometry(0.026, 0.024, 0.08, 12), grip, 0, -0.03, 0.02, 1.12));
      [-0.05, -0.03, -0.01].forEach((y) =>
        tool.add(
          part(new CylinderGeometry(0.028, 0.028, 0.006, 12), color('#6a6f7a', 0.5), 0, y, 0.02, 0),
        ),
      );
      [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].forEach((r) => {
        const ray = part(
          new BoxGeometry(0.007, 0.06, 0.005),
          color('#ffd0c8', 1),
          0,
          0.29,
          0.05,
          0,
        );
        ray.rotation.z = r;
        tool.add(ray);
      });
      break;
    }
    case 'soldier': {
      const olive = color('#8aac56', 0.7);
      job.add(
        part(
          new SphereGeometry(0.26, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          olive,
          0,
          HY + 0.21,
          -0.02,
          1.06,
        ),
      );
      job.add(part(new CylinderGeometry(0.28, 0.29, 0.02, 22), olive, 0, HY + 0.21, -0.02, 1.08));
      const camo = color('#4f6e32', 0.55);
      [
        [-0.12, 0.4, 0.16],
        [0.1, 0.44, 0.14],
        [0.02, 0.48, 0.05],
        [-0.17, 0.33, 0.12],
        [0.18, 0.34, 0.1],
      ].forEach(([x, y, z]) => {
        const sp = part(new SphereGeometry(0.035, 8, 6), camo, x, HY + y - 0.04, z, 0);
        sp.scale.set(1.4, 0.8, 0.6);
        job.add(sp);
      });
      job.add(part(new TorusGeometry(0.07, 0.006, 4, 16), color('#c9d2e6', 0.6), 0, 0.33, 0.12, 0));
      job.add(part(new BoxGeometry(0.04, 0.055, 0.01), color('#c9d2e6', 0.7), 0, 0.26, 0.13, 1.12));
      const rifle = new Group();
      rifle.position.set(0.0, 0.37, 0.2);
      rifle.scale.setScalar(1.35);
      rifle.rotation.z = 0.45;
      const gun = color('#3a3a44', 0.4);
      const wood = color('#a8703c', 0.5);
      rifle.add(part(new BoxGeometry(0.09, 0.045, 0.03), wood, -0.12, -0.01, 0, 1.12));
      rifle.add(part(new BoxGeometry(0.14, 0.04, 0.032), gun, 0.0, 0.0, 0, 1.12));
      rifle.add(part(new BoxGeometry(0.03, 0.06, 0.026), gun, 0.02, -0.045, 0, 1.12));
      rifle.add(part(new BoxGeometry(0.025, 0.04, 0.024), wood, -0.045, -0.035, 0, 1.12));
      rifle.add(
        part(
          new CylinderGeometry(0.008, 0.008, 0.16, 8).rotateZ(Math.PI / 2),
          gun,
          0.15,
          0.008,
          0,
          1.15,
        ),
      );
      rifle.add(part(new BoxGeometry(0.03, 0.012, 0.02), gun, 0.02, 0.028, 0, 1.12));
      body.add(rifle);
      break;
    }
    case 'fisher': {
      const yellow = color('#ffe14a', 0.8);
      job.add(
        part(
          new SphereGeometry(0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          yellow,
          0,
          HY + 0.19,
          -0.02,
          1.06,
        ),
      );
      const brim = part(
        new CylinderGeometry(0.3, 0.34, 0.025, 22),
        yellow,
        0,
        HY + 0.19,
        -0.06,
        1.08,
      );
      brim.rotation.x = -0.18;
      job.add(brim);
      const backBrim = part(
        new CylinderGeometry(0.4, 0.4, 0.022, 18, 1, false, Math.PI / 2, Math.PI),
        yellow,
        0,
        HY + 0.17,
        -0.06,
        1.08,
      );
      backBrim.rotation.x = -0.3;
      job.add(backBrim);
      const vest = color('#ff7a1a', 0.7);
      [-0.065, 0.065].forEach((x) =>
        job.add(part(new BoxGeometry(0.09, 0.18, 0.03), vest, x, 0.29, 0.12, 1.1)),
      );
      const rod = part(
        new CylinderGeometry(0.008, 0.012, 0.44, 6),
        color('#3a3a44', 0.35),
        -0.08,
        0.2,
        0,
        1.2,
      );
      rod.rotation.z = 0.35;
      tool.add(rod);
      tool.add(
        part(
          new CylinderGeometry(0.006, 0.006, 0.12, 4),
          color('#3a3a44', 0.3),
          -0.156,
          0.35,
          0,
          0,
        ),
      );
      const fishG = new Group();
      fishG.position.set(-0.156, 0.2, 0.02);
      fishG.rotation.z = 0.15;
      const fishMat = color('#5ab8ff', 0.75);
      const fishBody = part(new SphereGeometry(0.06, 14, 10), fishMat, 0, 0, 0, 1.12);
      fishBody.scale.set(0.7, 1.55, 0.5);
      fishG.add(fishBody);
      const belly = part(
        new SphereGeometry(0.045, 12, 8),
        color('#ffffff', 0.9),
        0.012,
        -0.005,
        0.02,
        0,
      );
      belly.scale.set(0.55, 1.4, 0.4);
      fishG.add(belly);
      fishG.add(part(new SphereGeometry(0.012, 8, 6), color('#ffffff', 1), 0.012, 0.055, 0.026, 0));
      fishG.add(part(new SphereGeometry(0.006, 6, 4), color('#000000', 0), 0.014, 0.056, 0.035, 0));
      const dorsal = part(new ConeGeometry(0.02, 0.05, 4), fishMat, -0.04, 0.0, 0, 1.12);
      dorsal.rotation.z = Math.PI / 2;
      dorsal.scale.set(1, 1, 0.3);
      fishG.add(dorsal);
      [-1, 1].forEach((sd) => {
        const fin = part(new ConeGeometry(0.03, 0.07, 4), fishMat, sd * 0.022, -0.115, 0, 1.12);
        fin.rotation.z = Math.PI + sd * 0.45;
        fin.scale.set(1, 1, 0.3);
        fishG.add(fin);
      });
      tool.add(fishG);
      break;
    }
    case 'florist': {
      ['#ff6fb5', '#ffd84a', '#ffffff', '#ff8a5a', '#ff6fb5'].forEach((ink, i) => {
        const a = -0.9 + i * 0.45;
        job.add(
          part(
            new SphereGeometry(0.035, 10, 8),
            color(ink, 0.8),
            Math.sin(a) * 0.2,
            HY + 0.19,
            Math.cos(a) * 0.19,
            1.15,
          ),
        );
      });
      apron('#3fae4f');
      const terra = color('#c96a3a', 0.55);
      tool.add(part(new CylinderGeometry(0.07, 0.052, 0.09, 16), terra, 0, -0.05, 0.04, 1.12));
      tool.add(part(new CylinderGeometry(0.078, 0.078, 0.025, 16), terra, 0, 0.0, 0.04, 1.12));
      tool.add(
        part(
          new CylinderGeometry(0.066, 0.066, 0.01, 16),
          color('#5a3a22', 0.35),
          0,
          0.013,
          0.04,
          0,
        ),
      );
      [
        [-0.05, 0.05, 0.7],
        [0.05, 0.05, -0.7],
        [-0.02, 0.08, 0.3],
        [0.03, 0.09, -0.3],
      ].forEach(([x, y, r]) => {
        const leaf = part(new SphereGeometry(0.03, 10, 8), color('#3fae4f', 0.6), x, y, 0.05, 1.12);
        leaf.scale.set(0.55, 1.4, 0.4);
        leaf.rotation.z = r;
        tool.add(leaf);
      });
      (
        [
          [-0.045, 0.12, '#ff6fb5'],
          [0.045, 0.13, '#ffd84a'],
          [0, 0.17, '#ff8a5a'],
        ] as const
      ).forEach(([fx, fy, ink]) => {
        const petal = color(ink, 0.8);
        for (let k = 0; k < 5; k += 1) {
          const a = (k / 5) * Math.PI * 2;
          tool.add(
            part(
              new SphereGeometry(0.018, 8, 6),
              petal,
              fx + Math.cos(a) * 0.022,
              fy + Math.sin(a) * 0.022,
              0.06,
              1.12,
            ),
          );
        }
        tool.add(part(new SphereGeometry(0.013, 8, 6), color('#ffe14a', 0.9), fx, fy, 0.075, 0));
      });
      break;
    }
    case 'director': {
      tool.add(part(new BoxGeometry(0.18, 0.13, 0.02), color('#2a2a33', 0.35), 0, 0, 0.04, 1.15));
      const clap = new Group();
      clap.position.set(0, 0.085, 0.04);
      clap.rotation.z = 0.25;
      clap.add(part(new BoxGeometry(0.19, 0.035, 0.022), color('#2a2a33', 0.35), 0, 0, 0, 1.15));
      [-0.06, 0, 0.06].forEach((x) =>
        clap.add(part(new BoxGeometry(0.025, 0.036, 0.024), color('#ffffff', 0.9), x, 0, 0, 0)),
      );
      tool.add(clap);
      tool.add(
        part(new BoxGeometry(0.14, 0.012, 0.022), color('#ffffff', 0.9), 0, -0.02, 0.041, 0),
      );
      break;
    }
    case 'preschool': {
      apron('#ffb3c8');
      for (let k = -4; k <= 4; k += 1) {
        job.add(
          part(
            new SphereGeometry(0.016, 8, 6),
            color('#ffd6e3', 0.85),
            k * 0.023,
            0.172,
            0.132,
            1.12,
          ),
        );
      }
      [
        [-0.07, 0.28],
        [0.07, 0.27],
        [-0.06, 0.2],
        [0.065, 0.195],
        [0.0, 0.3],
      ].forEach(([x, y]) =>
        job.add(part(new SphereGeometry(0.009, 6, 4), color('#ffffff', 0.95), x, y, 0.137, 0)),
      );
      const heartM = color('#ff4f6a', 0.8);
      [-0.01, 0.01].forEach((x) =>
        job.add(part(new SphereGeometry(0.012, 8, 6), heartM, x, 0.228, 0.146, 0)),
      );
      const heartTip = part(new ConeGeometry(0.018, 0.022, 8), heartM, 0, 0.214, 0.146, 0);
      heartTip.rotation.x = Math.PI;
      job.add(heartTip);
      job.add(
        part(new BoxGeometry(0.06, 0.03, 0.01), color('#ffd84a', 0.85), 0, 0.335, 0.133, 1.12),
      );
      [-0.015, 0, 0.015].forEach((x) =>
        job.add(
          part(new BoxGeometry(0.008, 0.004, 0.012), color('#3a3a44', 0.4), x, 0.335, 0.139, 0),
        ),
      );
      [
        [0, -0.04, '#ff4f6a'],
        [0, 0.04, '#ffd84a'],
        [0, 0.12, '#5ab8ff'],
      ].forEach(([x, y, ink], i) => {
        const b = part(
          new BoxGeometry(0.08, 0.08, 0.08),
          color(ink as string, 0.7),
          x as number,
          y as number,
          0.04,
          1.12,
        );
        b.rotation.y = i * 0.35;
        tool.add(b);
      });
      break;
    }
    case 'courier': {
      capHat('#2f5fbf');
      tool.add(part(new BoxGeometry(0.2, 0.16, 0.16), color('#c98a3a', 0.55), 0, 0, 0.06, 1.12));
      tool.add(part(new BoxGeometry(0.04, 0.162, 0.162), color('#e8c66a', 0.7), 0, 0, 0.06, 0));
      break;
    }
    case 'photographer': {
      add(
        job,
        part(
          new TorusGeometry(0.1, 0.012, 6, 18, Math.PI),
          color('#2a2a33', 0.35),
          0,
          0.37,
          0.12,
          1.15,
        ),
        0,
        0,
        Math.PI,
      );
      const camG = new Group();
      camG.position.set(0.02, HY - 0.04, 0.31);
      const cam = color('#2a2a33', 0.35);
      camG.add(part(new BoxGeometry(0.22, 0.13, 0.08), cam, 0, 0, 0, 1.12));
      camG.add(part(new BoxGeometry(0.22, 0.03, 0.082), color('#6a6f7a', 0.5), 0, -0.035, 0, 0));
      camG.add(
        part(
          new CylinderGeometry(0.05, 0.055, 0.08, 16).rotateX(Math.PI / 2),
          color('#6a6f7a', 0.5),
          0.02,
          0,
          0.07,
          1.12,
        ),
      );
      camG.add(
        part(
          new CylinderGeometry(0.035, 0.035, 0.01, 16).rotateX(Math.PI / 2),
          color('#5ab8ff', 0.8),
          0.02,
          0,
          0.112,
          0,
        ),
      );
      camG.add(part(new SphereGeometry(0.01, 6, 4), color('#ffffff', 1), 0.01, 0.012, 0.118, 0));
      camG.add(
        part(new BoxGeometry(0.05, 0.03, 0.05), color('#ffffff', 0.95), -0.06, 0.08, 0, 1.12),
      );
      camG.add(part(new BoxGeometry(0.03, 0.02, 0.02), cam, -0.08, 0.035, 0.045, 0));
      body.add(camG);
      break;
    }
    case 'ecologist': {
      const khaki = color('#d9c89a', 0.65);
      job.add(
        part(
          new SphereGeometry(0.23, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          khaki,
          0,
          HY + 0.2,
          -0.02,
          1.06,
        ),
      );
      job.add(part(new CylinderGeometry(0.31, 0.32, 0.02, 22), khaki, 0, HY + 0.2, -0.02, 1.08));
      job.add(
        part(
          new CylinderGeometry(0.235, 0.235, 0.03, 22),
          color('#3fae4f', 0.55),
          0,
          HY + 0.22,
          -0.02,
          0,
        ),
      );
      tool.add(
        part(
          new CylinderGeometry(0.014, 0.014, 0.12, 8),
          color('#c98a3a', 0.5),
          0,
          -0.02,
          0.03,
          1.15,
        ),
      );
      add(
        tool,
        part(new TorusGeometry(0.055, 0.012, 6, 18), color('#3a3a44', 0.35), 0, 0.09, 0.03, 1.12),
      );
      tool.add(
        part(
          new CylinderGeometry(0.05, 0.05, 0.006, 16).rotateX(Math.PI / 2),
          color('#bfe8ff', 0.9),
          0,
          0.09,
          0.03,
          0,
        ),
      );
      break;
    }
    case 'lecturer': {
      glasses();
      tie('#1f2f6b');
      const stick = part(
        new CylinderGeometry(0.008, 0.012, 0.36, 6),
        color('#c98a3a', 0.5),
        -0.05,
        0.12,
        0.03,
        1.2,
      );
      stick.rotation.z = 0.35;
      tool.add(stick);
      tool.add(
        part(new SphereGeometry(0.018, 8, 6), color('#ff4f6a', 0.8), -0.11, 0.29, 0.03, 1.15),
      );
      break;
    }
    case 'reporter': {
      add(
        job,
        part(
          new TorusGeometry(0.09, 0.007, 4, 16, Math.PI),
          color('#5ab8ff', 0.7),
          0,
          0.36,
          0.12,
          0,
        ),
        0,
        0,
        Math.PI,
      );
      job.add(
        part(new BoxGeometry(0.07, 0.09, 0.015), color('#ffffff', 0.85), 0, 0.25, 0.14, 1.12),
      );
      job.add(part(new BoxGeometry(0.07, 0.022, 0.018), color('#5ab8ff', 0.7), 0, 0.28, 0.142, 0));
      mic('#6a6f7a');
      tool.add(
        part(new BoxGeometry(0.06, 0.05, 0.06), color('#e8413c', 0.7), 0, 0.055, 0.03, 1.12),
      );
      break;
    }
    case 'teacher': {
      glasses();
      [
        ['#3fae4f', 0.0, 0.0],
        ['#e8413c', 0.035, 0.08],
        ['#3b7bd6', 0.07, -0.06],
      ].forEach(([ink, y, r]) => {
        const bk = new Group();
        bk.position.set(0, -0.04 + (y as number), 0.06);
        bk.rotation.y = r as number;
        bk.add(part(new BoxGeometry(0.17, 0.032, 0.12), color(ink as string, 0.6), 0, 0, 0, 1.12));
        bk.add(part(new BoxGeometry(0.16, 0.024, 0.122), color('#ffffff', 0.9), 0.006, 0, 0, 0));
        bk.add(
          part(new BoxGeometry(0.17, 0.032, 0.012), color(ink as string, 0.6), 0, 0, 0.056, 0),
        );
        tool.add(bk);
      });
      const flask = new Group();
      flask.position.set(0.26, 0.22, 0.09);
      flask.rotation.z = -0.1;
      const steelF = color('#c9d2e6', 0.75);
      flask.add(
        part(new CylinderGeometry(0.035, 0.035, 0.16, 16), color('#2f5fbf', 0.6), 0, 0, 0, 1.12),
      );
      flask.add(part(new CylinderGeometry(0.036, 0.036, 0.015, 16), steelF, 0, -0.075, 0, 0));
      flask.add(part(new CylinderGeometry(0.037, 0.037, 0.018, 16), steelF, 0, 0.07, 0, 1.1));
      flask.add(
        part(
          new CylinderGeometry(0.034, 0.036, 0.045, 16),
          color('#2a2a33', 0.35),
          0,
          0.1,
          0,
          1.12,
        ),
      );
      flask.add(
        part(new BoxGeometry(0.012, 0.06, 0.004), color('#ffffff', 0.6), -0.02, 0.0, 0.034, 0),
      );
      body.add(flask);
      break;
    }
    case 'performer': {
      mic('#ffd84a');
      break;
    }
    case 'host': {
      const bow = color('#2a2a33', 0.35);
      [-0.04, 0.04].forEach((x) => {
        const wing = part(new SphereGeometry(0.04, 10, 8), bow, x, 0.3, 0.14, 1.12);
        wing.scale.set(1.2, 0.8, 0.5);
        job.add(wing);
      });
      job.add(part(new SphereGeometry(0.018, 8, 6), bow, 0, 0.3, 0.16, 0));
      mic('#c9d2e6');
      break;
    }
    case 'chef': {
      const white = color('#ffffff', 0.85);
      job.add(part(new CylinderGeometry(0.16, 0.15, 0.14, 18), white, 0, HY + 0.27, -0.02, 1.08));
      for (let i = -3; i <= 3; i += 1) {
        const a = i * 0.32;
        const pleat = part(
          new BoxGeometry(0.012, 0.13, 0.012),
          color('#c9d2e6', 0.7),
          Math.sin(a) * 0.158,
          HY + 0.27,
          -0.02 + Math.cos(a) * 0.15,
          0,
        );
        pleat.rotation.y = a;
        job.add(pleat);
      }
      const puff = part(new SphereGeometry(0.19, 16, 12), white, 0, HY + 0.39, -0.02, 1.06);
      puff.scale.set(1, 0.7, 1);
      job.add(puff);
      const pan = new Group();
      pan.position.set(-0.03, 0.05, 0.08);
      pan.rotation.set(1.15, 0, 0.25);
      const iron = color('#3a3a44', 0.4);
      pan.add(part(new CylinderGeometry(0.1, 0.085, 0.025, 20), iron, 0, 0, 0, 1.1));
      pan.add(
        part(new CylinderGeometry(0.088, 0.088, 0.004, 20), color('#55596a', 0.45), 0, 0.012, 0, 0),
      );
      pan.add(part(new BoxGeometry(0.03, 0.018, 0.14), color('#2a2a33', 0.3), 0, 0, -0.16, 1.12));
      const eggWhite = part(
        new SphereGeometry(0.05, 14, 8),
        color('#ffffff', 0.95),
        0.01,
        0.018,
        0.0,
        0,
      );
      eggWhite.scale.set(1.1, 0.15, 0.95);
      pan.add(eggWhite);
      const yolk = part(
        new SphereGeometry(0.022, 10, 8),
        color('#ffc928', 0.9),
        0.015,
        0.024,
        0.005,
        1.1,
      );
      yolk.scale.set(1, 0.6, 1);
      pan.add(yolk);
      tool.add(pan);
      const spat = new Group();
      spat.position.set(0.26, 0.24, 0.08);
      spat.rotation.z = -0.2;
      spat.add(
        part(new CylinderGeometry(0.012, 0.012, 0.18, 8), color('#c98a3a', 0.5), 0, 0, 0, 1.15),
      );
      spat.add(part(new BoxGeometry(0.07, 0.065, 0.01), color('#b8c0cc', 0.6), 0, 0.12, 0, 1.12));
      body.add(spat);
      break;
    }
    case 'diplomat': {
      tie('#1f2f6b');
      job.add(
        part(new BoxGeometry(0.045, 0.03, 0.01), color('#e8413c', 0.7), 0.08, 0.31, 0.135, 1.12),
      );
      job.add(
        part(new BoxGeometry(0.02, 0.015, 0.012), color('#2f5fbf', 0.7), 0.07, 0.317, 0.137, 0),
      );
      const globe = new Group();
      globe.position.set(0, 0.05, 0.05);
      globe.rotation.z = 0.35;
      globe.add(part(new SphereGeometry(0.085, 18, 14), color('#5ab8ff', 0.75), 0, 0, 0, 1.1));
      [
        [-0.035, 0.035, 0.07, 1.4],
        [0.03, 0.045, 0.07, 1.0],
        [0.04, -0.02, 0.072, 1.2],
        [-0.03, -0.035, 0.074, 1.1],
        [0.0, 0.0, 0.085, 0.8],
      ].forEach(([x, y, z, k3]) => {
        const land = part(new SphereGeometry(0.026, 8, 6), color('#3fae4f', 0.65), x, y, z, 0);
        land.scale.set(1.3 * k3, 0.8 * k3, 0.35);
        globe.add(land);
      });
      globe.add(part(new TorusGeometry(0.1, 0.008, 6, 28), color('#ffd84a', 0.85), 0, 0, 0, 1.12));
      tool.add(globe);
      tool.add(
        part(
          new CylinderGeometry(0.01, 0.01, 0.06, 6),
          color('#c98a3a', 0.5),
          0,
          -0.07,
          0.05,
          1.12,
        ),
      );
      tool.add(
        part(
          new CylinderGeometry(0.045, 0.055, 0.025, 14),
          color('#c98a3a', 0.5),
          0,
          -0.11,
          0.05,
          1.12,
        ),
      );
      const bubble = new Group();
      bubble.position.set(0.36, HY + 0.08, 0.06);
      const bubbleBody = part(
        new SphereGeometry(0.075, 16, 12),
        color('#ffffff', 0.95),
        0,
        0,
        0,
        1.08,
      );
      bubbleBody.scale.set(1.45, 1, 0.35);
      bubble.add(bubbleBody);
      const bubbleTail = part(
        new ConeGeometry(0.025, 0.06, 8),
        color('#ffffff', 0.95),
        -0.07,
        -0.06,
        0,
        1.08,
      );
      bubbleTail.rotation.z = -2.4;
      bubble.add(bubbleTail);
      [-0.04, 0, 0.04].forEach((x) =>
        bubble.add(part(new SphereGeometry(0.013, 8, 6), color('#2f5fbf', 0.6), x, 0, 0.03, 0)),
      );
      body.add(bubble);
      break;
    }
    case 'politician': {
      add(
        job,
        part(new BoxGeometry(0.06, 0.34, 0.02), color('#e8413c', 0.7), 0, 0.29, 0.13, 1.1),
        0,
        0,
        0.7,
      );
      book('#8a1f2a');
      tool.add(part(new SphereGeometry(0.022, 10, 8), color('#ffd84a', 0.9), 0, 0.04, 0.068, 1.12));
      tool.add(
        part(new BoxGeometry(0.09, 0.008, 0.006), color('#ffd84a', 0.9), 0, -0.03, 0.068, 0),
      );
      break;
    }
    case 'luxury': {
      for (let i = 0; i < 7; i += 1) {
        const a = Math.PI * (0.2 + (i / 6) * 0.6);
        job.add(
          part(
            new SphereGeometry(0.017, 8, 6),
            color('#fbf8ee', 0.9),
            Math.cos(a) * 0.1,
            0.37 - Math.sin(a) * 0.06,
            0.13,
            1.15,
          ),
        );
      }
      const leather = color('#2a2a33', 0.4);
      const goldL = color('#ffd84a', 0.9);
      tool.add(part(new BoxGeometry(0.18, 0.13, 0.06), leather, 0, -0.05, 0.04, 1.12));
      [-1, 1].forEach((dir) =>
        [-0.05, 0, 0.05].forEach((off) => {
          const q = part(
            new BoxGeometry(0.11, 0.004, 0.004),
            color('#6a6f7a', 0.55),
            off,
            -0.06,
            0.071,
            0,
          );
          q.rotation.z = dir * 0.8;
          tool.add(q);
        }),
      );
      tool.add(
        part(new BoxGeometry(0.182, 0.045, 0.064), color('#3a3a44', 0.45), 0, 0.0, 0.042, 1.1),
      );
      tool.add(part(new BoxGeometry(0.04, 0.03, 0.012), goldL, 0, -0.02, 0.078, 1.12));
      for (let k2 = 0; k2 <= 8; k2 += 1) {
        const a = Math.PI * (k2 / 8);
        const link = part(
          new TorusGeometry(0.011, 0.004, 4, 8),
          goldL,
          Math.cos(a) * 0.07,
          0.03 + Math.sin(a) * 0.07,
          0.04,
          0,
        );
        link.rotation.y = k2 % 2 ? Math.PI / 2 : 0;
        tool.add(link);
      }
      break;
    }
    case 'realtor': {
      tool.add(
        part(new BoxGeometry(0.13, 0.1, 0.11), color('#ffffff', 0.85), 0, -0.02, 0.05, 1.12),
      );
      const roof = part(
        new ConeGeometry(0.11, 0.08, 4),
        color('#e8413c', 0.65),
        0,
        0.07,
        0.05,
        1.12,
      );
      roof.rotation.y = Math.PI / 4;
      tool.add(roof);
      tool.add(
        part(new BoxGeometry(0.035, 0.055, 0.01), color('#a8703c', 0.5), 0, -0.04, 0.106, 0),
      );
      break;
    }
    case 'biotech': {
      glasses();
      const scopeDark = color('#8a90a0', 0.6);
      const scopeLight = color('#f2f4f8', 0.9);
      const scopeG = new Group();
      scopeG.position.set(0, 0.01, 0.02);
      scopeG.scale.setScalar(1.6);
      scopeG.add(part(new BoxGeometry(0.13, 0.025, 0.09), scopeDark, 0, -0.07, 0.04, 1.12));
      const arm = part(new BoxGeometry(0.03, 0.13, 0.03), scopeDark, -0.035, -0.0, 0.03, 1.12);
      arm.rotation.z = -0.25;
      scopeG.add(arm);
      scopeG.add(part(new BoxGeometry(0.08, 0.012, 0.06), scopeLight, 0.02, -0.025, 0.05, 1.12));
      const tube = part(
        new CylinderGeometry(0.02, 0.022, 0.11, 12),
        scopeLight,
        0.01,
        0.06,
        0.04,
        1.12,
      );
      tube.rotation.z = 0.35;
      scopeG.add(tube);
      scopeG.add(
        part(new CylinderGeometry(0.014, 0.014, 0.03, 10), scopeDark, -0.012, 0.12, 0.04, 1.12),
      );
      scopeG.add(
        part(new CylinderGeometry(0.01, 0.012, 0.03, 10), scopeDark, 0.03, 0.0, 0.05, 1.12),
      );
      tool.add(scopeG);
      const lamp = new Group();
      lamp.position.set(0.25, 0.2, 0.08);
      const glassM = color('#dff4ff', 0.9);
      const bottle = part(new SphereGeometry(0.055, 14, 10), glassM, 0, 0, 0, 1.12);
      bottle.scale.set(1, 0.75, 1);
      lamp.add(bottle);
      lamp.add(
        part(new CylinderGeometry(0.04, 0.04, 0.012, 14), color('#9fd8ff', 0.8), 0, -0.012, 0, 0),
      );
      lamp.add(part(new CylinderGeometry(0.018, 0.022, 0.035, 10), scopeLight, 0, 0.05, 0, 1.12));
      lamp.add(
        part(new CylinderGeometry(0.005, 0.005, 0.02, 6), color('#ffffff', 0.95), 0, 0.075, 0, 0),
      );
      lamp.add(part(new ConeGeometry(0.018, 0.05, 10), color('#ff8a2a', 1), 0, 0.105, 0, 1.12));
      lamp.add(part(new ConeGeometry(0.009, 0.026, 8), color('#ffe14a', 1), 0, 0.097, 0.008, 0));
      body.add(lamp);
      break;
    }
    case 'chemist': {
      const lensMat = color('#9fe8ff', 0.85);
      [-0.08, 0.08].forEach((x) =>
        job.add(
          part(
            new CylinderGeometry(0.055, 0.055, 0.04, 14).rotateX(Math.PI / 2),
            lensMat,
            x,
            HY + 0.07,
            0.25,
            1.12,
          ),
        ),
      );
      const strap = part(
        new TorusGeometry(0.27, 0.014, 6, 24, Math.PI),
        color('#3a3a44', 0.35),
        0,
        HY + 0.07,
        0.02,
        0,
      );
      strap.rotation.x = -Math.PI / 2;
      job.add(strap);
      job.add(
        part(new BoxGeometry(0.06, 0.02, 0.02), color('#3a3a44', 0.35), 0, HY + 0.07, 0.26, 0),
      );
      tool.add(
        part(new ConeGeometry(0.075, 0.12, 16), color('#dff4ff', 0.9), 0, -0.02, 0.04, 1.12),
      );
      tool.add(part(new ConeGeometry(0.068, 0.06, 16), color('#5ab8ff', 0.8), 0, -0.05, 0.041, 0));
      tool.add(
        part(
          new CylinderGeometry(0.02, 0.02, 0.07, 10),
          color('#dff4ff', 0.9),
          0,
          0.07,
          0.04,
          1.12,
        ),
      );
      break;
    }
    case 'mechdesign': {
      const drill = new Group();
      drill.position.set(-0.02, 0.03, 0.06);
      const yellowD = color('#ffc928', 0.75);
      const blackD = color('#2a2a33', 0.35);
      drill.add(part(new BoxGeometry(0.15, 0.06, 0.05), yellowD, -0.02, 0.05, 0, 1.12));
      drill.add(part(new BoxGeometry(0.045, 0.1, 0.045), yellowD, 0.02, -0.02, 0, 1.12));
      drill.add(
        part(new BoxGeometry(0.012, 0.025, 0.02), color('#e8413c', 0.7), -0.005, 0.0, 0, 1.12),
      );
      drill.add(part(new BoxGeometry(0.07, 0.035, 0.06), blackD, 0.02, -0.085, 0, 1.12));
      drill.add(
        part(
          new CylinderGeometry(0.022, 0.026, 0.04, 12).rotateZ(Math.PI / 2),
          blackD,
          -0.115,
          0.05,
          0,
          1.12,
        ),
      );
      drill.add(
        part(
          new CylinderGeometry(0.005, 0.008, 0.08, 8).rotateZ(Math.PI / 2),
          color('#c9d2e6', 0.8),
          -0.175,
          0.05,
          0,
          1.15,
        ),
      );
      [0.02, 0.0].forEach((x) =>
        drill.add(part(new BoxGeometry(0.006, 0.04, 0.052), blackD, x + 0.02, 0.05, 0, 0)),
      );
      tool.add(drill);
      break;
    }
    case 'architect': {
      glasses();
      const blueprint = planRoll('#2f6fd6', '#bcd6ff', '#ffffff', [[0, -0.163, 0.18, 0.006]], 0.08);
      const white = color('#ffffff', 0.95);
      const storey = (wBottom: number, wTop: number, tall: number, y: number) => {
        const half = Math.SQRT1_2;
        const block = part(
          new CylinderGeometry(wTop * half, wBottom * half, tall, 4).rotateY(Math.PI / 4),
          white,
          0,
          y + tall / 2,
          0.006,
          0,
        );
        block.scale.z = 0.06;
        blueprint.add(block);
      };
      storey(0.13, 0.13, 0.014, -0.158);
      storey(0.074, 0.052, 0.04, -0.141);
      for (let n = 0; n < 8; n += 1) storey(0.042, 0.06, 0.0135, -0.098 + n * 0.0165);
      storey(0.034, 0.03, 0.012, 0.035);
      storey(0.018, 0.014, 0.01, 0.048);
      storey(0.007, 0.002, 0.02, 0.058);
      tool.add(blueprint);
      const ruler = scaleRuler();
      ruler.position.set(0.26, 0.24, 0.09);
      ruler.rotation.z = -0.3;
      body.add(ruler);
      break;
    }
    case 'marketer': {
      tool.add(
        part(new BoxGeometry(0.18, 0.15, 0.02), color('#ffffff', 0.85), 0, 0.03, 0.04, 1.12),
      );
      [
        [-0.05, 0.03, '#5ab8ff'],
        [0, 0.06, '#ffd84a'],
        [0.05, 0.09, '#ff4f6a'],
      ].forEach(([x, bh, ink]) =>
        tool.add(
          part(
            new BoxGeometry(0.03, bh as number, 0.012),
            color(ink as string, 0.75),
            x as number,
            -0.03 + (bh as number) / 2,
            0.052,
            0,
          ),
        ),
      );
      break;
    }
    case 'writer': {
      glasses();
      const quill = new Group();
      quill.rotation.z = 0.35;
      const feather = part(
        new SphereGeometry(0.05, 12, 8),
        color('#ffffff', 0.9),
        0,
        0.1,
        0.04,
        1.12,
      );
      feather.scale.set(0.5, 2, 0.2);
      quill.add(feather);
      quill.add(
        part(new CylinderGeometry(0.006, 0.006, 0.22, 6), color('#c9d2e6', 0.7), 0, 0.05, 0.05, 0),
      );
      const nib = part(
        new ConeGeometry(0.012, 0.04, 6),
        color('#2a2a33', 0.35),
        0,
        -0.07,
        0.04,
        1.12,
      );
      nib.rotation.x = Math.PI;
      quill.add(nib);
      tool.add(quill);
      break;
    }
    case 'counselor': {
      const dark2 = color('#3a3a44', 0.35);
      job.add(
        part(new TorusGeometry(0.26, 0.014, 6, 22, Math.PI), dark2, 0, HY + 0.04, 0.02, 1.15),
      );
      [-1, 1].forEach((sd) => {
        const cup = part(new SphereGeometry(0.05, 10, 8), dark2, sd * 0.26, HY + 0.02, 0.03, 1.12);
        cup.scale.set(0.6, 1, 1);
        job.add(cup);
      });
      const boom = part(
        new CylinderGeometry(0.006, 0.006, 0.2, 6),
        dark2,
        -0.19,
        HY - 0.02,
        0.17,
        0,
      );
      boom.rotation.set(0.9, 0, -0.8);
      job.add(boom);
      job.add(part(new SphereGeometry(0.018, 8, 6), dark2, -0.12, HY - 0.08, 0.25, 1.12));
      const heart = color('#ff6fb5', 0.8);
      [-0.03, 0.03].forEach((x) =>
        tool.add(part(new SphereGeometry(0.04, 12, 10), heart, x, 0.04, 0.05, 1.12)),
      );
      const tip = part(new ConeGeometry(0.065, 0.08, 14), heart, 0, -0.015, 0.05, 1.12);
      tip.rotation.x = Math.PI;
      tool.add(tip);
      break;
    }
    case 'builder': {
      const hard = color('#ffc928', 0.7);
      job.add(
        part(
          new SphereGeometry(0.23, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          hard,
          0,
          HY + 0.19,
          -0.02,
          1.06,
        ),
      );
      job.add(part(new CylinderGeometry(0.27, 0.28, 0.02, 22), hard, 0, HY + 0.19, 0.0, 1.08));
      job.add(part(new BoxGeometry(0.05, 0.05, 0.36), hard, 0, HY + 0.39, -0.02, 1.08));
      const hardVisor = part(
        new CylinderGeometry(0.2, 0.2, 0.022, 16, 1, false, -Math.PI / 2, Math.PI),
        hard,
        0,
        HY + 0.19,
        0.08,
        1.1,
      );
      hardVisor.rotation.x = 0.35;
      job.add(hardVisor);
      job.add(
        part(new BoxGeometry(0.07, 0.07, 0.015), color('#3fae4f', 0.7), 0, HY + 0.29, 0.18, 1.12),
      );
      job.add(
        part(new BoxGeometry(0.045, 0.014, 0.018), color('#ffffff', 0.9), 0, HY + 0.29, 0.19, 0),
      );
      job.add(
        part(new BoxGeometry(0.014, 0.045, 0.018), color('#ffffff', 0.9), 0, HY + 0.29, 0.19, 0),
      );
      const orange = color('#ff7a1a', 0.75);
      tool.add(part(new ConeGeometry(0.06, 0.17, 16), orange, 0, 0.03, 0.04, 1.12));
      tool.add(
        part(new CylinderGeometry(0.032, 0.042, 0.03, 16), color('#ffffff', 0.9), 0, 0.03, 0.04, 0),
      );
      tool.add(part(new BoxGeometry(0.13, 0.02, 0.13), orange, 0, -0.06, 0.04, 1.12));
      break;
    }
    case 'scrivener': {
      tie('#1f2f6b');
      tool.add(
        part(new BoxGeometry(0.15, 0.19, 0.01), color('#fbf3dc', 0.85), 0, 0.03, 0.04, 1.12),
      );
      [0.08, 0.05, 0.02].forEach((y) =>
        tool.add(
          part(new BoxGeometry(0.1, 0.008, 0.012), color('#3a3a44', 0.35), -0.01, y, 0.046, 0),
        ),
      );
      tool.add(
        part(
          new CylinderGeometry(0.03, 0.03, 0.012, 14).rotateX(Math.PI / 2),
          color('#e8413c', 0.75),
          0.035,
          -0.035,
          0.047,
          0,
        ),
      );
      break;
    }
    case 'insurer': {
      tie('#3557c9');
      for (let n = 0; n < 7; n += 1) {
        const sheet = part(
          new BoxGeometry(0.17, 0.012, 0.12),
          color(n % 2 ? '#ffffff' : '#eef1f6', 0.88),
          Math.sin(n * 2.1) * 0.012,
          -0.05 + n * 0.015,
          0.06,
          1.12,
        );
        sheet.rotation.y = Math.sin(n * 1.3) * 0.14;
        tool.add(sheet);
      }
      tool.add(
        part(
          new CylinderGeometry(0.022, 0.022, 0.004, 14),
          color('#e8413c', 0.85),
          0.045,
          0.051,
          0.08,
          0,
        ),
      );
      const stamp = new Group();
      stamp.position.set(-0.03, 0.06, 0.07);
      stamp.add(part(new BoxGeometry(0.05, 0.022, 0.05), color('#e8413c', 0.7), 0, 0.0, 0, 1.12));
      stamp.add(
        part(
          new CylinderGeometry(0.018, 0.024, 0.07, 12),
          color('#c98a3a', 0.5),
          0,
          0.045,
          0,
          1.12,
        ),
      );
      stamp.add(part(new SphereGeometry(0.022, 10, 8), color('#c98a3a', 0.5), 0, 0.085, 0, 1.12));
      tool.add(stamp);
      break;
    }
    case 'advisor': {
      glasses();
      tie('#e8413c');
      tool.add(part(new BoxGeometry(0.17, 0.2, 0.008), color('#ffffff', 0.9), 0, 0.03, 0.04, 1.12));
      const axis = color('#6a6f7a', 0.5);
      tool.add(part(new BoxGeometry(0.005, 0.14, 0.004), axis, -0.06, 0.03, 0.046, 0));
      tool.add(part(new BoxGeometry(0.13, 0.005, 0.004), axis, 0.003, -0.04, 0.046, 0));
      const red = color('#e8413c', 0.85);
      const pts = [
        [-0.055, -0.03],
        [-0.025, 0.0],
        [0.0, -0.015],
        [0.03, 0.03],
        [0.055, 0.075],
      ];
      for (let k = 0; k < pts.length - 1; k += 1) {
        const [x1, y1] = pts[k];
        const [x2, y2] = pts[k + 1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const seg = part(
          new BoxGeometry(len + 0.006, 0.008, 0.005),
          red,
          (x1 + x2) / 2,
          (y1 + y2) / 2,
          0.048,
          0,
        );
        seg.rotation.z = Math.atan2(y2 - y1, x2 - x1);
        tool.add(seg);
        tool.add(part(new SphereGeometry(0.007, 6, 4), red, x2, y2, 0.049, 0));
      }
      const arrow = part(new ConeGeometry(0.014, 0.026, 6), red, 0.062, 0.088, 0.048, 0);
      arrow.rotation.z = -0.6;
      tool.add(arrow);
      break;
    }
    case 'actuary': {
      glasses();
      tool.add(part(new BoxGeometry(0.16, 0.2, 0.008), color('#ffffff', 0.9), 0, 0.03, 0.04, 1.12));
      const ink = color('#3a3a44', 0.4);
      const widths = [0.012, 0.008, 0.012, 0.01, 0.012, 0.008, 0.012];
      [0.1, 0.075, 0.05, 0.025, 0.0].forEach((y, row) => {
        let x = -0.06;
        for (let c = 0; c < 6; c += 1) {
          const cw = widths[(row + c) % widths.length];
          tool.add(part(new BoxGeometry(cw, 0.014, 0.004), ink, x + cw / 2, y, 0.046, 0));
          x += cw + (c === 2 ? 0.012 : 0.006);
        }
      });
      tool.add(part(new BoxGeometry(0.11, 0.004, 0.004), ink, 0.0, -0.018, 0.046, 0));
      tool.add(part(new BoxGeometry(0.11, 0.004, 0.004), ink, 0.0, -0.025, 0.046, 0));
      tool.add(
        part(new TorusGeometry(0.026, 0.004, 4, 16), color('#e8413c', 0.85), 0.03, -0.05, 0.047, 0),
      );
      [0.018, 0.03, 0.042].forEach((x) =>
        tool.add(
          part(new BoxGeometry(0.008, 0.014, 0.004), color('#e8413c', 0.85), x, -0.05, 0.047, 0),
        ),
      );
      const pen = new Group();
      pen.position.set(0.075, 0.0, 0.07);
      pen.rotation.z = 0.6;
      pen.add(
        part(new CylinderGeometry(0.011, 0.011, 0.15, 10), color('#2f5fbf', 0.6), 0, 0, 0, 1.15),
      );
      pen.add(
        part(new CylinderGeometry(0.012, 0.012, 0.025, 10), color('#c9d2e6', 0.7), 0, 0.06, 0, 0),
      );
      const penTip = part(
        new ConeGeometry(0.011, 0.03, 10),
        color('#3a3a44', 0.4),
        0,
        -0.09,
        0,
        1.12,
      );
      penTip.rotation.x = Math.PI;
      pen.add(penTip);
      tool.add(pen);
      break;
    }
    case 'trader': {
      tie('#e8413c');
      tool.add(
        part(new BoxGeometry(0.2, 0.15, 0.015), color('#2a2a33', 0.35), 0, 0.03, 0.04, 1.12),
      );
      tool.add(part(new BoxGeometry(0.18, 0.13, 0.016), color('#141826', 0.25), 0, 0.03, 0.042, 0));
      const up = color('#ff3b3b', 0.95);
      const down = color('#3fdc7a', 0.95);
      [
        [-0.07, -0.02, 0.03, true],
        [-0.045, -0.015, 0.02, false],
        [-0.02, 0.0, 0.035, true],
        [0.005, 0.005, 0.022, false],
        [0.03, 0.025, 0.04, true],
        [0.055, 0.045, 0.03, true],
      ].forEach(([x, y, ch, rise]) => {
        const m = rise ? up : down;
        tool.add(
          part(
            new BoxGeometry(0.014, ch as number, 0.006),
            m,
            x as number,
            (y as number) + 0.03,
            0.052,
            0,
          ),
        );
        tool.add(
          part(
            new BoxGeometry(0.003, (ch as number) + 0.02, 0.005),
            m,
            x as number,
            (y as number) + 0.03,
            0.051,
            0,
          ),
        );
      });
      const arrow = part(new ConeGeometry(0.016, 0.03, 6), up, 0.075, 0.09, 0.055, 0);
      arrow.rotation.z = -0.6;
      tool.add(arrow);
      break;
    }
    case 'accountant': {
      glasses();
      for (let n = 0; n < 9; n += 1) {
        const sheet = part(
          new BoxGeometry(0.17, 0.011, 0.12),
          color(n % 2 ? '#ffffff' : '#eef1f6', 0.88),
          Math.sin(n * 1.7) * 0.01,
          -0.05 + n * 0.014,
          0.06,
          1.12,
        );
        sheet.rotation.y = Math.sin(n * 2.3) * 0.12;
        tool.add(sheet);
      }
      const clip = color('#2a2a33', 0.35);
      tool.add(part(new BoxGeometry(0.04, 0.03, 0.02), clip, 0, 0.075, 0.115, 1.12));
      tool.add(
        part(
          new TorusGeometry(0.014, 0.003, 4, 10, Math.PI),
          color('#c9d2e6', 0.7),
          0,
          0.095,
          0.115,
          0,
        ),
      );
      break;
    }
    case 'chip': {
      glasses();
      const chipG = new Group();
      chipG.position.set(0, 0.04, 0.07);
      chipG.rotation.z = 0.2;
      chipG.add(part(new BoxGeometry(0.15, 0.15, 0.02), color('#2a2a33', 0.4), 0, 0, 0, 1.12));
      const pin = color('#c9d2e6', 0.8);
      for (let n = -3; n <= 3; n += 1) {
        const o = n * 0.019;
        chipG.add(part(new BoxGeometry(0.008, 0.025, 0.006), pin, o, 0.085, 0, 1.15));
        chipG.add(part(new BoxGeometry(0.008, 0.025, 0.006), pin, o, -0.085, 0, 1.15));
        chipG.add(part(new BoxGeometry(0.025, 0.008, 0.006), pin, 0.085, o, 0, 1.15));
        chipG.add(part(new BoxGeometry(0.025, 0.008, 0.006), pin, -0.085, o, 0, 1.15));
      }
      chipG.add(part(new BoxGeometry(0.07, 0.07, 0.006), color('#ffd84a', 0.85), 0, 0, 0.012, 0));
      const trace = color('#fff3c8', 0.9);
      [-0.02, 0, 0.02].forEach((o) => {
        chipG.add(part(new BoxGeometry(0.05, 0.004, 0.004), trace, 0, o, 0.016, 0));
        chipG.add(part(new BoxGeometry(0.004, 0.05, 0.004), trace, o, 0, 0.016, 0));
      });
      tool.add(chipG);
      break;
    }
    case 'interior': {
      const beret = part(
        new SphereGeometry(0.13, 14, 10),
        color('#9b5ad6', 0.55),
        0.08,
        HY + 0.25,
        0,
        1.1,
      );
      beret.scale.set(1.3, 0.35, 1.2);
      job.add(beret);
      job.add(
        part(new SphereGeometry(0.02, 8, 6), color('#9b5ad6', 0.55), 0.08, HY + 0.295, 0, 1.15),
      );
      const floorPlan = planRoll('#fbf3dc', '#8a6f3a', '#2f6fd6', [
        [0, 0.068, 0.17, 0.008],
        [0, -0.068, 0.17, 0.008],
        [-0.081, 0, 0.008, 0.14],
        [0.081, 0, 0.008, 0.14],
        [0.0, 0.03, 0.007, 0.07],
        [0.045, -0.005, 0.075, 0.007],
        [-0.055, -0.02, 0.05, 0.007],
      ]);
      floorPlan.add(
        part(
          new TorusGeometry(0.032, 0.003, 4, 10, Math.PI / 2),
          color('#2f6fd6', 0.8),
          0,
          -0.064,
          0.007,
          0,
        ),
      );
      tool.add(floorPlan);
      const iRuler = scaleRuler();
      iRuler.position.set(0.26, 0.24, 0.09);
      iRuler.rotation.z = -0.3;
      body.add(iRuler);
      break;
    }
    case 'salesrep': {
      tie('#2f5fbf');
      const caseM = color('#2a2a33', 0.4);
      const bag = new Group();
      bag.position.set(-0.3, 0.14, 0.05);
      bag.add(part(new BoxGeometry(0.2, 0.14, 0.06), caseM, 0, -0.07, 0.03, 1.1));
      bag.add(part(new BoxGeometry(0.2, 0.006, 0.062), color('#6a6f7a', 0.5), 0, -0.03, 0.03, 0));
      bag.add(part(new TorusGeometry(0.03, 0.01, 6, 12, Math.PI), caseM, 0, 0.0, 0.03, 1.15));
      [-0.06, 0.06].forEach((x) =>
        bag.add(
          part(new BoxGeometry(0.025, 0.018, 0.012), color('#ffd84a', 0.85), x, -0.03, 0.065, 0),
        ),
      );
      body.add(bag);
      break;
    }
    default: {
      tool.add(
        part(new CylinderGeometry(0.06, 0.045, 0.15, 14), color('#ffffff', 0.75), 0, 0, 0.04, 1.1),
      );
      tool.add(
        part(new CylinderGeometry(0.062, 0.062, 0.05, 14), color('#a8703c', 0.5), 0, 0, 0.04, 0),
      );
      tool.add(
        part(
          new CylinderGeometry(0.065, 0.065, 0.02, 14),
          color('#ffffff', 0.75),
          0,
          0.085,
          0.04,
          1.1,
        ),
      );
    }
  }
  const HAT_FROM = new Vector3(0, HY + 0.09, -0.03);
  const HAT_TO = new Vector3(0, HY + 0.02, -0.03);
  const HAT_K = 0.98 / 0.74;
  job.children.forEach((c) => {
    if (c.position.y <= HY + 0.05) return;
    c.position.sub(HAT_FROM).multiplyScalar(HAT_K).add(HAT_TO);
    c.scale.multiplyScalar(HAT_K);
  });
  body.add(job);
  body.add(tool);

  root.rotation.y = 0.15;
  const scene = new Scene();
  scene.add(root);
  const cam = new PerspectiveCamera(26, w / h, 0.1, 20);
  cam.position.set(0, 0.9, 2.95);
  cam.lookAt(0.03, 0.56, 0);
  renderer.render(scene, cam);
  const url = canvas.toDataURL('image/png');

  geos.forEach((geo) => geo.dispose());
  mats.forEach((m) => m.dispose());
  renderer.dispose();
  renderer.forceContextLoss();
  return url;
}
