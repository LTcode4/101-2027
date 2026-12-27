import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from 'three';

export const WEEK_COLORS = [
  { hex: 0xc04dff, zh: '紫', en: 'Purple' },
  { hex: 0xff3b3b, zh: '紅', en: 'Red' },
  { hex: 0xff8a1f, zh: '橙', en: 'Orange' },
  { hex: 0xffd83a, zh: '黃', en: 'Yellow' },
  { hex: 0x2fd66a, zh: '綠', en: 'Green' },
  { hex: 0x2f7dff, zh: '藍', en: 'Blue' },
  { hex: 0x6a2cff, zh: '靛', en: 'Indigo' },
];

const sq = (w: number) => w / Math.SQRT2;

const washShader = {
  uniforms: {
    uColor: { value: new Color() },
    uPower: { value: 1 },
  },
  vertexShader: `
    uniform float uH;
    varying float vU;
    varying float vRim;
    varying float vY;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * normal);
      vec3 v = normalize(cameraPosition - wp.xyz);
      vRim = 1.0 - abs(dot(n, v));
      vU = position.y / uH + 0.5;
      vY = wp.y;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uColor;
    uniform float uPower;
    varying float vU;
    varying float vRim;
    varying float vY;
    void main() {
      float u = clamp(vU, 0.0, 1.0);
      float grad = smoothstep(0.55, 1.0, u);
      float hot = smoothstep(0.82, 1.0, u);
      float rim = 0.75 + 0.6 * pow(vRim, 1.6);
      float floors = 0.8 + 0.2 * step(0.22, fract(vY / 4.2));
      vec3 c = uColor * grad * rim * floors * uPower + mix(uColor, vec3(1.0), 0.5) * hot * 0.8;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,0.9)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function createTowerLights() {
  const group = new Group();
  const washMats: ShaderMaterial[] = [];
  const stripMat = new MeshBasicMaterial({ fog: false, toneMapped: false });
  const haloMat = new SpriteMaterial({
    map: glowTexture(),
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    opacity: 0.26,
  });
  const color = new Color();

  const segment = (bottom: number, top: number, h: number, y: number, opts: { wash: boolean }) => {
    if (opts.wash) {
      const mat = new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color() },
          uPower: { value: 1 },
          uH: { value: h },
        },
        vertexShader: washShader.vertexShader,
        fragmentShader: washShader.fragmentShader,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      washMats.push(mat);
      const s = 1.03;
      const g = new CylinderGeometry(sq(top) * s, sq(bottom) * s, h, 4, 1, true).rotateY(
        Math.PI / 4,
      );
      const m = new Mesh(g, mat);
      m.position.y = y;
      group.add(m);
    }
    const strip = new Mesh(
      new CylinderGeometry(sq(top) * 1.05, sq(top) * 1.05, 1.8, 4, 1, true).rotateY(Math.PI / 4),
      stripMat,
    );
    strip.position.y = y + h / 2 - 0.6;
    group.add(strip);
    const halo = new Sprite(haloMat);
    halo.position.y = y + h * 0.2;
    halo.scale.set(top * 3, h * 2.8, 1);
    group.add(halo);
  };

  segment(64, 44, 100, 50, { wash: true });
  for (let i = 0; i < 8; i += 1) segment(40, 52, 34, 100 + i * 34 + 17, { wash: i !== 2 });
  segment(34, 26, 40, 392, { wash: true });
  segment(18, 12, 32, 428, { wash: true });

  const tipMat = new MeshBasicMaterial({ fog: false, toneMapped: false });
  const tip = new Mesh(new SphereGeometry(2.4, 10, 8), tipMat);
  tip.position.y = 504;
  group.add(tip);
  const tipHalo = new Sprite(haloMat);
  tipHalo.position.y = 504;
  tipHalo.scale.setScalar(36);
  group.add(tipHalo);
  group.renderOrder = 4;

  let t = 0;
  return {
    group,
    setDay(day: number) {
      color.setHex(WEEK_COLORS[((day % 7) + 7) % 7].hex);
      washMats.forEach((m) => m.uniforms.uColor.value.copy(color));
      stripMat.color.copy(color).lerp(new Color(0xffffff), 0.6);
      tipMat.color.copy(color).lerp(new Color(0xffffff), 0.5);
      haloMat.color.copy(color);
    },
    update(dt: number) {
      t += dt;
      const p = 0.95 + Math.sin(t * 1.3) * 0.06;
      washMats.forEach((m) => {
        m.uniforms.uPower.value = p;
      });
    },
  };
}
