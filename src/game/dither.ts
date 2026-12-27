import { Vector4, AdditiveBlending, BackSide, Color, ShaderMaterial, Side, Vector3 } from 'three';

export const CLEAR_COLOR = 0x0a0822;

export const LAMP_COUNT = 12;

export const sceneUniforms = {
  light: { value: new Vector3(0, 6, 0) },
  lightPower: { value: 1 },
  sky: { value: 0.5 },
  fade: { value: 1 },
  fogNear: { value: 160 },
  fogFar: { value: 520 },
  focus: { value: new Vector3() },
  cutRadius: { value: 16 },
  flash: { value: 0 },
  inkDark: { value: new Color(CLEAR_COLOR) },
  inkWhite: { value: new Color(0xffffff) },
  inkRed: { value: new Color(0xe3002c) },
  inkGold: { value: new Color(0xffd36b) },
  inkGreen: { value: new Color(0x2fae6a) },
  inkWood: { value: new Color(0xc48c31) },
  inkBlue: { value: new Color(0x2f8be6) },
  inkPink: { value: new Color(0xff6fb5) },
  inkPurple: { value: new Color(0x9b7bff) },
  time: { value: 0 },
  lamps: { value: Array.from({ length: LAMP_COUNT }, () => new Vector4(0, -100, 0, 0)) },
};

export type Tint = 'white' | 'red' | 'gold' | 'green' | 'wood' | 'blue' | 'pink' | 'purple';
export const TINTS: Tint[] = ['white', 'red', 'gold', 'green', 'wood', 'blue', 'pink', 'purple'];
const TINT_FLAG: Record<Tint, number> = {
  white: 0,
  red: 1,
  gold: 2,
  green: 3,
  wood: 4,
  blue: 5,
  pink: 6,
  purple: 7,
};

const VERTEX = `
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
#ifdef USE_INK
attribute vec2 aInk;
varying vec2 vInk;
#endif
void main() {
  #ifdef USE_INK
  vInk = aInk;
  #endif
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  vec4 wp = modelMatrix * p;
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * n);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const VERTEX_X = VERTEX.replace(
  'varying vec2 vUv;',
  'varying vec2 vUv;\nattribute float aX;\nvarying float vX;',
).replace('vUv = uv;', 'vUv = uv;\n  vX = aX;');

const FRAGMENT_COMMON = `
uniform vec3 light;
uniform float lightPower;
uniform float sky;
uniform float fade;
uniform float fogNear;
uniform float fogFar;
uniform float flash;
uniform vec3 focus;
uniform float cutRadius;
uniform float time;
uniform vec4 lamps[12];
uniform vec3 inkDark;
uniform vec3 inkWhite;
uniform vec3 inkRed;
uniform vec3 inkGold;
uniform vec3 inkGreen;
uniform vec3 inkWood;
uniform vec3 inkBlue;
uniform vec3 inkPink;
uniform vec3 inkPurple;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;

float bayer2(float x, float y) { return x * 2.0 + y * 3.0 - x * y * 4.0; }

float bayerThreshold() {
  vec2 p = floor(gl_FragCoord.xy);
  float x0 = mod(p.x, 2.0);
  float y0 = mod(p.y, 2.0);
  float x1 = mod(floor(p.x / 2.0), 2.0);
  float y1 = mod(floor(p.y / 2.0), 2.0);
  return (bayer2(x0, y0) * 4.0 + bayer2(x1, y1) + 0.5) / 16.0;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 inkOf(float flag) {
  if (flag > 6.5) return inkPurple;
  if (flag > 5.5) return inkPink;
  if (flag > 4.5) return inkBlue;
  if (flag > 3.5) return inkWood;
  if (flag > 2.5) return inkGreen;
  if (flag > 1.5) return inkGold;
  if (flag > 0.5) return inkRed;
  return inkWhite;
}

float fogOf() {
  return 1.0 - smoothstep(fogNear, fogFar, length(vWorldPos - cameraPosition));
}

vec2 lighting(float albedo, float emissive) {
  vec3 n = normalize(vNormal);
  vec3 toLight = light - vWorldPos;
  float dist = length(toLight);
  float lambert = max(dot(n, toLight / dist), 0.0) * 0.8 + 0.2;
  float lamp = lightPower * 1.1 / (dist * dist * 0.012 + 1.0) * lambert;
  float moon = (max(dot(n, normalize(vec3(-0.35, 0.85, 0.4))), 0.0) * 0.75 + 0.15) * sky;
  float street = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 L = lamps[i];
    if (L.w <= 0.0) continue;
    vec3 d = L.xyz - vWorldPos;
    float dd = dot(d, d);
    float ndl = max(dot(n, d * inversesqrt(dd)), 0.0) * 0.85 + 0.15;
    street += L.w * ndl / (dd * 0.03 + 1.0);
  }
  float lit = albedo * (lamp + moon + flash + street) + emissive;
  float near = clamp(lightPower * 1.2 / (dist * dist * 0.004 + 1.0), 0.0, 1.0);
  float warm = albedo * (lamp * near + street * 0.8) / max(lit, 0.001);
  return vec2(clamp(lit * fogOf() * fade, 0.0, 1.0), warm);
}

vec3 shade(vec2 l, float flag, float t) {
  vec3 ink = inkOf(flag);
  if (flag > -0.5 && flag < 0.5 && l.y > 1.0 - t) ink = inkGold;
  return mix(inkDark, ink, step(t, l.x));
}

void cutaway(float t) {
  vec3 a = cameraPosition;
  vec3 ab = focus - a;
  float len2 = dot(ab, ab);
  float s = clamp(dot(vWorldPos - a, ab) / len2, 0.0, 1.0);
  float d = length(vWorldPos - (a + ab * s));
  float k = (1.0 - smoothstep(cutRadius * 0.55, cutRadius, d)) * step(s, 0.985);
  k *= smoothstep(focus.y + 1.5, focus.y + 5.0, vWorldPos.y);
  if (k * 0.92 > t) discard;
}
`;

const DITHER_FRAGMENT = `
${FRAGMENT_COMMON}
uniform vec3 uParams;
uniform float uOpacity;
uniform float uCut;
#ifdef USE_INK
varying vec2 vInk;
#endif
void main() {
  float t = bayerThreshold();
  if (uOpacity < t) discard;
  if (uCut > 0.5) cutaway(t);
  float flag = uParams.z;
  float alb = uParams.x;
  float emi = uParams.y;
  #ifdef USE_INK
  if (vInk.x > -5.0) flag = vInk.x;
  if (vInk.y > 1.5) emi += vInk.y - 1.5;
  else alb *= vInk.y;
  #endif
  gl_FragColor = vec4(shade(lighting(alb, emi), flag, t), 1.0);
  #include <colorspace_fragment>
}
`;

const BUILDING_FRAGMENT = `
${FRAGMENT_COMMON}
uniform vec3 uParams;
varying float vX;
void main() {
  float t = bayerThreshold();
  cutaway(t);
  vec3 n = normalize(vNormal);
  float bh = floor(vX);
  float seed = fract(vX);
  float albedo = uParams.x;
  float emissive = 0.0;
  float flag = -1.0;
  float y = vWorldPos.y;
  float ao = 0.5 + 0.5 * smoothstep(0.0, 5.0, y);
  if (n.y > 0.5) {
    albedo = 0.22 + hash(floor(vWorldPos.xz / 4.0)) * 0.08;
  } else {
    vec2 tang = normalize(vec2(-n.z, n.x) + 1e-5);
    float u = dot(vWorldPos.xz, tang);
    if (bh > 55.0) {
      flag = seed > 0.9 ? 3.0 : 5.0;
      albedo = 0.34;
      float mull = step(fract(u / 1.6), 0.08);
      float floorLine = step(fract(y / 4.0), 0.07);
      float fl = floor(y / 4.0);
      float lit = step(0.5, hash(vec2(fl, floor(seed * 50.0) + floor(u / 24.0))));
      if (mull + floorLine > 0.5) { albedo = 0.6; flag = seed > 0.9 ? 2.0 : -1.0; }
      else if (lit > 0.5) { emissive = 0.42; flag = -1.0; }
    } else {
      float fh = bh > 18.0 ? 3.2 : 3.0;
      float fl = floor(y / fh);
      float cw = bh > 18.0 ? 2.6 : 2.2;
      float col = floor(u / cw);
      vec2 cell = vec2(fract(u / cw), fract(y / fh));
      float win = step(0.2, cell.x) * step(cell.x, 0.78) * step(0.3, cell.y) * step(cell.y, 0.8);
      float h = hash(vec2(col, fl) + seed * 40.0);
      flag = bh > 18.0 ? (seed < 0.6 ? -1.0 : 4.0) : (seed < 0.5 ? 4.0 : -1.0);
      albedo = bh > 18.0 ? 0.5 : 0.42;
      albedo *= 0.9 + 0.1 * step(0.5, fract(fl * 0.5));
      if (win > 0.5) {
        if (h > 0.62) { emissive = 0.55 + h * 0.3; flag = bh > 18.0 && h < 0.8 ? -1.0 : 2.0; }
        else {
          albedo *= 0.3;
          if (bh <= 18.0 && fract(u / 0.35) < 0.25) albedo = 0.5;
        }
      } else if (bh > 18.0 && cell.y < 0.25 && cell.x > 0.25 && cell.x < 0.55 && h > 0.5) {
        albedo = 0.7;
      }
      if (y < 3.4) {
        float shop = step(0.06, fract(u / 6.0)) * step(fract(u / 6.0), 0.94);
        float sh = hash(vec2(floor(u / 6.0), seed * 9.0));
        if (y > 2.6 && shop > 0.5) { emissive = 0.6; flag = sh < 0.25 ? 6.0 : sh < 0.5 ? 2.0 : sh < 0.7 ? 1.0 : 3.0; }
        else if (y < 2.4 && shop > 0.5) { emissive = sh > 0.3 ? 0.35 : 0.0; flag = 2.0; albedo = 0.2; }
      }
      float vs = fract(u / 14.0 + seed);
      if (bh < 40.0 && seed > 0.35 && vs < 0.05 && y > 3.6 && y < 12.0) {
        float sh2 = hash(vec2(floor(u / 14.0 + seed), 3.0));
        emissive = 0.75;
        flag = sh2 < 0.33 ? 1.0 : sh2 < 0.66 ? 6.0 : 2.0;
      }
    }
  }
  if (n.y < 0.5) albedo *= ao;
  vec2 l = lighting(albedo, emissive);
  gl_FragColor = vec4(shade(l, flag, t), 1.0);
  #include <colorspace_fragment>
}
`;

const ROAD_FRAGMENT = `
${FRAGMENT_COMMON}
uniform vec3 uParams;
varying float vX;
void main() {
  float t = bayerThreshold();
  float w = mod(vX, 100.0);
  float L = floor(vX / 100.0);
  float x = vUv.x;
  float across = (x - 0.5) * w;
  float along = vUv.y;
  float albedo = uParams.x;
  float flag = -1.0;
  float emissive = 0.0;
  if (w > 9.0) {
    {
      float lanes = max(1.0, floor(w / 3.4));
      float lw = w / lanes;
      float lanePos = fract((across + w * 0.5) / lw);
      float dash = step(0.5, fract(along / 8.0));
      if (abs(across) < 0.3 && w > 14.0) { albedo = 0.8; flag = 2.0; }
      else if ((lanePos < 0.03 || lanePos > 0.97) && abs(abs(across) - w * 0.5) > 0.6 && dash > 0.5) albedo = 0.7;
      if (abs(abs(across) - (w * 0.5 - 0.5)) < 0.08) albedo = 0.6;
    }
  }
  vec2 l = lighting(albedo, emissive);
  gl_FragColor = vec4(shade(l, flag, t), 1.0);
  #include <colorspace_fragment>
}
`;

const ZEBRA_FRAGMENT = `
${FRAGMENT_COMMON}
void main() {
  float t = bayerThreshold();
  if (fract(vUv.y / 0.9) > 0.5) discard;
  if (vUv.x < 0.04 || vUv.x > 0.96) discard;
  vec2 l = lighting(0.72, 0.0);
  gl_FragColor = vec4(shade(l, -1.0, t), 1.0);
  #include <colorspace_fragment>
}
`;

const SIDEWALK_FRAGMENT = `
${FRAGMENT_COMMON}
uniform vec3 uParams;
void main() {
  float t = bayerThreshold();
  vec3 n = normalize(vNormal);
  float albedo = uParams.x;
  if (n.y < 0.5) albedo = 0.55;
  else {
    vec2 g = fract(vWorldPos.xz / 0.8);
    if (min(g.x, g.y) < 0.07) albedo *= 0.55;
    if (vUv.x < 0.07) albedo = 0.6;
    if (vUv.x > 0.45 && vUv.x < 0.55) { albedo = 0.4; }
  }
  float flag = (vUv.x > 0.45 && vUv.x < 0.55 && n.y > 0.5) ? 2.0 : -1.0;
  vec2 l = lighting(albedo, 0.0);
  gl_FragColor = vec4(shade(l, flag, t), 1.0);
  #include <colorspace_fragment>
}
`;

const GROUND_FRAGMENT = `
${FRAGMENT_COMMON}
uniform vec3 uParams;
void main() {
  float t = bayerThreshold();
  float albedo = uParams.x;
  float flag = uParams.z;
  float emissive = 0.0;
  if (flag > 2.5 && flag < 3.5) {
    float tree = hash(floor(vWorldPos.xz / 6.0));
    albedo *= 0.8 + step(0.7, tree) * 0.5;
  }
  vec2 l = lighting(albedo, emissive);
  gl_FragColor = vec4(shade(l, flag, t), 1.0);
  #include <colorspace_fragment>
}
`;

const GLOW_FRAGMENT = `
${FRAGMENT_COMMON}
uniform vec3 uParams;
uniform float uGlow;
void main() {
  vec3 ink = inkOf(uParams.z);
  float breath = uGlow * (0.5 + 0.5 * sin(time * 6.0));
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(vec3(-0.45, 0.85, 0.2) + v * 0.75);
  float diff = max(dot(n, L), 0.0);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.0);
  float k = fogOf() * fade;
  float lum = clamp((0.25 + diff * 0.9 - rim * 0.35) * k * uParams.x + uParams.y, 0.0, 1.0);
  vec2 q = mod(floor(gl_FragCoord.xy), 4.0) + 0.5;
  float d = length(q - vec2(1.5));
  float r = 0.55 + lum * 1.1 + breath * 0.5;
  vec3 col = ink * (0.08 + breath * 0.2) * k;
  if (d <= r) col = mix(ink, inkWhite, breath * 0.3) * k;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const BLOB_VERTEX = `
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying vec2 vLocal;
void main() {
  vLocal = position.xz;
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  vec4 wp = modelMatrix * p;
  vWorldPos = wp.xyz;
  vNormal = vec3(0.0, 1.0, 0.0);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const BLOB_FRAGMENT = `
${FRAGMENT_COMMON}
uniform float uStrength;
uniform float uRadius;
uniform vec3 uParams;
varying vec2 vLocal;
void main() {
  float t = bayerThreshold();
  float a = (1.0 - smoothstep(0.25, 1.0, length(vLocal) / uRadius)) * uStrength * fade * fogOf();
  if (a < t) discard;
  vec3 c = uParams.z < -0.5 ? inkDark : inkOf(uParams.z);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`;

const POINTS_VERTEX = `
attribute vec3 color;
attribute float size;
varying vec3 vColor;
void main() {
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * (600.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
}
`;
const POINTS_FRAGMENT = `
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25) discard;
  gl_FragColor = vec4(vColor, 1.0);
}
`;

export interface DitherMaterialOptions {
  albedo?: number;
  emissive?: number;
  opacity?: number;
  side?: Side;
  tint?: Tint;
  warm?: boolean;
  glow?: boolean;
  cut?: boolean;
  ink?: boolean;
}

function flagOf(opts: DitherMaterialOptions) {
  if (opts.tint && opts.tint !== 'white') return TINT_FLAG[opts.tint];
  return opts.warm === false ? -1 : 0;
}

export function createDitherMaterial(opts: DitherMaterialOptions = {}): ShaderMaterial {
  const material = new ShaderMaterial({
    uniforms: {
      ...sceneUniforms,
      uParams: { value: new Vector3(opts.albedo ?? 0.8, opts.emissive ?? 0, flagOf(opts)) },
      uOpacity: { value: opts.opacity ?? 1 },
      uCut: { value: opts.cut ? 1 : 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: DITHER_FRAGMENT,
    defines: opts.ink ? { USE_INK: '' } : {},
  });
  if (opts.side !== undefined) material.side = opts.side;
  return material;
}

export function setDitherOpacity(material: ShaderMaterial, opacity: number) {
  material.uniforms.uOpacity.value = opacity;
}

export function setDitherEmissive(material: ShaderMaterial, emissive: number) {
  material.uniforms.uParams.value.y = emissive;
}

export function createBuildingMaterial(albedo = 0.55) {
  return new ShaderMaterial({
    uniforms: {
      ...sceneUniforms,
      uParams: { value: new Vector3(albedo, 0, 0) },
    },
    vertexShader: VERTEX_X,
    fragmentShader: BUILDING_FRAGMENT,
  });
}

export function createRoadMaterial(albedo = 0.22) {
  return new ShaderMaterial({
    uniforms: { ...sceneUniforms, uParams: { value: new Vector3(albedo, 10, 0) } },
    vertexShader: VERTEX_X,
    fragmentShader: ROAD_FRAGMENT,
  });
}

export function createZebraMaterial() {
  return new ShaderMaterial({
    uniforms: { ...sceneUniforms },
    vertexShader: VERTEX,
    fragmentShader: ZEBRA_FRAGMENT,
  });
}

export function createSidewalkMaterial(albedo = 0.3) {
  return new ShaderMaterial({
    uniforms: { ...sceneUniforms, uParams: { value: new Vector3(albedo, 0, 0) } },
    vertexShader: VERTEX,
    fragmentShader: SIDEWALK_FRAGMENT,
  });
}

export function createGroundMaterial(albedo = 0.1, tint: Tint | 'none' = 'none') {
  return new ShaderMaterial({
    uniforms: {
      ...sceneUniforms,
      uParams: { value: new Vector3(albedo, 0, tint === 'none' ? -1 : TINT_FLAG[tint]) },
    },
    vertexShader: VERTEX,
    fragmentShader: GROUND_FRAGMENT,
  });
}

export function createGlowMaterial(
  tint: Tint,
  opts: { albedo?: number; emissive?: number; glow?: boolean } = {},
) {
  return new ShaderMaterial({
    uniforms: {
      ...sceneUniforms,
      uParams: { value: new Vector3(opts.albedo ?? 1, opts.emissive ?? 0, TINT_FLAG[tint]) },
      uGlow: { value: opts.glow ? 1 : 0 },
    },
    vertexShader: VERTEX,
    fragmentShader: GLOW_FRAGMENT,
  });
}

export function createBlobShadowMaterial(
  strength = 0.55,
  radius = 1,
  tint: Tint | 'dark' = 'dark',
) {
  return new ShaderMaterial({
    uniforms: {
      ...sceneUniforms,
      uStrength: { value: strength },
      uRadius: { value: radius },
      uParams: { value: new Vector3(0, 0, tint === 'dark' ? -1 : TINT_FLAG[tint]) },
    },
    vertexShader: BLOB_VERTEX,
    fragmentShader: BLOB_FRAGMENT,
    depthWrite: false,
  });
}

export function createPointsMaterial() {
  return new ShaderMaterial({
    vertexShader: POINTS_VERTEX,
    fragmentShader: POINTS_FRAGMENT,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
}

export function createOutlineMaterial(): ShaderMaterial {
  return createDitherMaterial({ albedo: 0, emissive: 0, side: BackSide });
}
