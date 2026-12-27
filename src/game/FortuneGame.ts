import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  Timer,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { CLEAR_COLOR, LAMP_COUNT, sceneUniforms } from './dither';
import { CityMap, loadMapData, TOWER_101 } from './map';
import { createHills, createLandmarks, createTower101 } from './landmarks';
import type { Tower101 } from './landmarks';
import { Crowd } from './crowd';
import { PathInfo } from './path';
import { Fireworks } from './fireworks';
import { createStreetscape } from './streetscape';
import { QualitySettings, degrade } from './quality';
import { sound } from './sound';
import { createMarquee, MARQUEE_Y } from './marquee';
import { SHAPES } from './fireworkShapes';
import { createTowerLights } from './towerLights';
import { drawMoon } from '../fortune/moonArt';
import { moonPhase } from '../fortune/moon';

export type Grade = 'perfect' | 'good' | 'early' | 'late';

export interface FortuneEvents {
  onAutoBurst?: (r: { grade: Grade; x: number; y: number }) => void;
  onQualityChange?: (s: QualitySettings) => void;
}

interface Shell {
  pos: Vector3;
  vel: Vector3;
  t: number;
  apex: number;
  palette: number;
  reveal: boolean;
  burstY: number;
  g: number;
}

const FONT: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '♥': ['01010', '11111', '11111', '11111', '01110', '00100', '00000'],
  '★': ['00100', '00100', '11111', '01110', '01110', '11011', '10001'],
};

const SHELL_G = 26;

const HOME_YAW = 0.35;

export class FortuneGame {
  private scene = new Scene();

  private camera = new PerspectiveCamera(50, 1, 1, 6000);

  private renderer: WebGLRenderer;

  private timer = new Timer();

  private map!: CityMap;

  private tower!: Tower101;

  private crowd!: Crowd;

  readonly fireworks = new Fireworks(14000);

  private lights: number[] = [];

  private shells: Shell[] = [];

  private resizeObserver: ResizeObserver;

  private yaw = HOME_YAW;

  private homing = false;

  private yawVel = 0;

  private mode: 'street' | 'sky' = 'street';

  private modeK = 0;

  private paused = false;

  private lastFrame = 0;

  private perfFrames = 0;

  private starMat = new PointsMaterial({
    size: 1.3,
    sizeAttenuation: false,
    vertexColors: true,
    fog: false,
    depthWrite: false,
  });

  private perfTime = 0;

  private slowWindows = 0;

  private idleBurst = 3;

  private constructor(
    private container: HTMLElement,
    private settings: QualitySettings,
    private events: FortuneEvents,
    renderer: WebGLRenderer,
  ) {
    this.renderer = renderer;
    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);
    this.scene.add(this.fireworks.points);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  static async create(
    container: HTMLElement,
    settings: QualitySettings,
    events: FortuneEvents = {},
  ) {
    const renderer = new WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: settings.tier === 'low' ? 'low-power' : 'high-performance',
    });
    renderer.setClearColor(CLEAR_COLOR, 1);
    const game = new FortuneGame(container, settings, events, renderer);
    await game.build();
    renderer.setAnimationLoop((t: number) => game.frame(t));
    return game;
  }

  private async build() {
    const data = await loadMapData();
    const R = 520;
    const bounds = { minX: -R, maxX: R, minZ: -R, maxZ: R };
    this.map = new CityMap(data, bounds);
    this.scene.add(this.map.group);
    this.map.addCircleBlock(TOWER_101.x, TOWER_101.z, 33, 500);
    this.tower = createTower101();
    this.scene.add(this.tower.group);
    this.marquee = createMarquee();
    this.tower.group.add(this.marquee.group);
    this.towerLights = createTowerLights();
    this.towerLights.setDay(new Date().getDay());
    this.tower.group.add(this.towerLights.group);
    const moonTex = new CanvasTexture(drawMoon(512));
    this.moonTex = moonTex;
    moonTex.colorSpace = SRGBColorSpace;
    this.moonSprite = new Sprite(
      new SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, toneMapped: false }),
    );
    this.moonSprite.scale.setScalar(380);
    this.moonSprite.visible = false;
    this.scene.add(this.moonSprite);
    this.scene.add(createLandmarks(this.map));
    this.scene.add(createHills(this.map));
    const ring: [number, number][] = [];
    for (let k = 0; k <= 48; k += 1) {
      const a = (k / 48) * Math.PI * 2;
      ring.push([TOWER_101.x + Math.sin(a) * 95, TOWER_101.z + Math.cos(a) * 95]);
    }
    const street = createStreetscape(this.map, this.settings.trees, ring);
    this.scene.add(street.group);
    this.lights = street.lights;
    this.crowd = new Crowd(this.map, this.settings.crowd);
    this.crowd.populate(new PathInfo(ring), 0.9, 26, 0);
    this.scene.add(this.crowd.group);
    this.scene.add(this.createStars());
    sceneUniforms.fogFar.value = 2400;
    sceneUniforms.fogNear.value = 900;
    this.placeCamera(1);
    this.pickLamps();
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  private createStars() {
    const n = this.settings.tier === 'low' ? 700 : 1800;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const PALETTE = [
      [1, 1, 1],
      [0.77, 0.69, 1],
      [1, 0.66, 0.85],
      [0.62, 0.91, 1],
      [1, 0.88, 0.54],
    ];
    const R = 2600;
    for (let i = 0; i < n; i += 1) {
      const az = Math.random() * Math.PI * 2;
      const el = 0.12 + Math.asin(Math.random()) * 0.95;
      pos[i * 3] = TOWER_101.x + Math.cos(el) * Math.cos(az) * R;
      pos[i * 3 + 1] = Math.sin(el) * R;
      pos[i * 3 + 2] = TOWER_101.z + Math.cos(el) * Math.sin(az) * R;
      const c = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      const k = 0.45 + Math.random() * 0.55;
      col[i * 3] = c[0] * k;
      col[i * 3 + 1] = c[1] * k;
      col[i * 3 + 2] = c[2] * k;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    const stars = new Points(geo, this.starMat);
    stars.renderOrder = -1;
    return stars;
  }

  get quality() {
    return this.settings;
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const ratio = Math.min(this.settings.pixelRatio, dpr);
    this.renderer.setPixelRatio(ratio);
    this.fireworks.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.75 ? 58 : 46;
    this.camera.updateProjectionMatrix();
  }

  goHome() {
    this.focus('street');
    this.yawVel = 0;
    const d = this.yaw - HOME_YAW;
    this.yaw = HOME_YAW + Math.atan2(Math.sin(d), Math.cos(d));
    this.homing = true;
  }

  orbit(dx: number) {
    this.homing = false;
    this.yaw -= dx * 0.006;
    this.yawVel = -dx * 0.006 * 30;
  }

  tapSky(sx: number, sy: number) {
    sound.dash();
    const depth = Math.random() < 0.5 ? -(40 + Math.random() * 60) : 90 + Math.random() * 150;
    const target = this.screenToSky(sx, sy, depth);
    const from = new Vector3(target.x, 2, target.z);
    const palette = Math.floor(sx * 6) % 6;
    const T = 0.9;
    const g = (2 * (target.y - 2)) / (T * T);
    this.shells.push({
      pos: from,
      vel: new Vector3(0, g * T, 0),
      t: 0,
      apex: 0,
      palette,
      reveal: false,
      burstY: target.y,
      g,
    });
  }

  launchShell(palette = Math.floor(Math.random() * 6)) {
    if (this.shells.some((s) => s.reveal)) return false;
    sound.dash();
    const f = this.forward();
    const base = new Vector3(TOWER_101.x - f.x * 60, 4, TOWER_101.z - f.z * 60);
    const apex = 1.3;
    this.shells.push({
      pos: base,
      vel: new Vector3(0, SHELL_G * apex, 0),
      t: 0,
      apex,
      palette,
      reveal: true,
      burstY: Infinity,
      g: SHELL_G,
    });
    return true;
  }

  get shellProgress() {
    const s = this.shells.find((x) => x.reveal);
    return s ? Math.min(1.4, s.t / s.apex) : -1;
  }

  detonate(): { grade: Grade; x: number; y: number } | null {
    const s = this.shells.find((x) => x.reveal);
    if (!s) return null;
    const d = s.t - s.apex;
    let grade: Grade;
    if (Math.abs(d) < 0.16) grade = 'perfect';
    else if (Math.abs(d) < 0.38) grade = 'good';
    else grade = d < 0 ? 'early' : 'late';
    return this.explode(s, grade);
  }

  private explode(s: Shell, grade: Grade) {
    this.shells.splice(this.shells.indexOf(s), 1);
    const big = grade === 'perfect';
    if (Math.random() < 0.7) {
      const sh = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const e = this.camera.matrixWorld.elements;
      const right = new Vector3(e[0], e[1], e[2]).normalize();
      const up = new Vector3(e[4], e[5], e[6]).normalize();
      const dist = s.pos.distanceTo(this.camera.position);
      const scale = dist * (big ? 0.16 : 0.12);
      this.fireworks.shape(
        s.pos,
        right,
        up,
        sh.pts,
        scale * ('scale' in sh ? sh.scale : 1),
        sh.palette,
      );
      this.fireworks.burst(s.pos, {
        count: 50,
        speed: 12,
        size: 1.6,
        palette: sh.palette,
        life: 1,
      });
    } else {
      this.fireworks.burst(s.pos, {
        count: big ? 620 : grade === 'good' ? 420 : 300,
        speed: big ? 48 : 36,
        size: big ? 2.5 : 2,
        palette: big ? 0 : s.palette,
      });
    }
    if (big) {
      this.fireworks.burst(s.pos, { count: 160, speed: 20, size: 2.2, palette: 1, kind: 'peony' });
    }
    sceneUniforms.flash.value = Math.min(0.6, sceneUniforms.flash.value + (big ? 0.35 : 0.15));
    sound.boom();
    const p = this.toScreen(s.pos);
    return { grade, x: p.x, y: p.y };
  }

  spell(text: string, palette = 0) {
    const f = this.forward();
    const right = new Vector3(f.z, 0, -f.x).multiplyScalar(-1);
    const sky = this.mode === 'sky';
    const center = new Vector3(TOWER_101.x - f.x * 40, sky ? 330 : 255, TOWER_101.z - f.z * 40);
    const dot = sky ? 8 : 4.2;
    const chars = [...text];
    const width = chars.length * 6 - 1;
    const targets: Vector3[] = [];
    chars.forEach((ch, ci) => {
      const g = FONT[ch];
      if (!g) return;
      g.forEach((row, ry) =>
        [...row].forEach((c, rx) => {
          if (c !== '1') return;
          const u = (ci * 6 + rx - width / 2) * dot;
          const v = (3 - ry) * dot;
          for (let k = 0; k < 2; k += 1) {
            targets.push(
              center
                .clone()
                .addScaledVector(right, u + (Math.random() - 0.5) * 2)
                .add(new Vector3(0, v + (Math.random() - 0.5) * 2, 0)),
            );
          }
        }),
      );
    });
    this.fireworks.spell(center, targets, palette, 4.5);
    this.fireworks.burst(center, { count: 120, speed: 18, size: 2.2, palette: 1, life: 1.2 });
    sceneUniforms.flash.value = 0.5;
    sound.boom();
  }

  towerScreen(y = 180) {
    return this.toScreen(new Vector3(TOWER_101.x, y, TOWER_101.z));
  }

  focus(mode: 'street' | 'sky') {
    this.mode = mode;
  }

  setPaused(p: boolean) {
    this.paused = p;
  }

  private forward() {
    return new Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  private aroundTower(y0: number, y1: number) {
    const a = Math.random() * Math.PI * 2;
    const r = 70 + Math.random() * 160;
    return new Vector3(
      TOWER_101.x + Math.cos(a) * r,
      y0 + Math.random() * (y1 - y0),
      TOWER_101.z + Math.sin(a) * r,
    );
  }

  private screenToSky(sx: number, sy: number, depth = -40) {
    const ndc = new Vector3(sx * 2 - 1, -(sy * 2 - 1), 0.5).unproject(this.camera);
    const dir = ndc.sub(this.camera.position).normalize();
    const f = this.forward();
    const plane = new Vector3(TOWER_101.x + f.x * depth, 0, TOWER_101.z + f.z * depth);
    const denom = dir.x * f.x + dir.z * f.z;
    const t =
      Math.abs(denom) < 1e-4
        ? 400
        : ((plane.x - this.camera.position.x) * f.x + (plane.z - this.camera.position.z) * f.z) /
          denom;
    const p = this.camera.position.clone().addScaledVector(dir, Math.max(50, t));
    p.y = Math.max(60, Math.min(520, p.y));
    return p;
  }

  private toScreen(v: Vector3) {
    const p = v.clone().project(this.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  private moonAnchor: Vector3 | null = null;

  private moonSprite!: Sprite;

  private marquee!: ReturnType<typeof createMarquee>;

  private ray = new Raycaster();

  private marqueeGlow = 2.4;

  private showT = 0;

  private showBurst = 0;

  private towerLights!: ReturnType<typeof createTowerLights>;

  private moonTex?: CanvasTexture;

  setMoonTime(t: number) {
    if (!this.moonTex) return;
    const old = this.moonTex;
    const tex = new CanvasTexture(drawMoon(512, moonPhase(new Date(t)).phase));
    tex.colorSpace = old.colorSpace;
    this.moonSprite.material.map = tex;
    this.moonSprite.material.needsUpdate = true;
    this.moonTex = tex;
    old.dispose();
  }

  setTowerDay(day: number) {
    this.towerLights.setDay(day);
  }

  setMarquee(text: string, hold = false) {
    this.marquee.setText(text, hold);
  }

  grandShow(seconds = 20) {
    this.showT = seconds;
    sceneUniforms.flash.value = 0.8;
    sound.boom();
  }

  hitTower(sx: number, sy: number) {
    this.ray.setFromCamera(new Vector2(sx * 2 - 1, 1 - sy * 2), this.camera);
    return this.ray.intersectObject(this.tower.group, true).length > 0;
  }

  anchorMoon(sx: number, sy: number) {
    this.camera.updateMatrixWorld();
    const ndc = new Vector3(sx * 2 - 1, 1 - sy * 2, 0.5).unproject(this.camera);
    const dir = ndc.sub(this.camera.position).normalize();
    this.moonAnchor = this.camera.position.clone().addScaledVector(dir, 2400);
    this.moonSprite.position.copy(this.moonAnchor);
    this.moonSprite.visible = true;
  }

  moonScreen() {
    if (!this.moonAnchor) return null;
    const v = this.moonAnchor.clone().project(this.camera);
    const x = (v.x + 1) / 2;
    const y = (1 - v.y) / 2;
    let visible = v.z < 1 && x > -0.2 && x < 1.2 && y > -0.2 && y < 1.2;
    if (visible) {
      const dir = this.moonAnchor.clone().sub(this.camera.position).normalize();
      this.ray.set(this.camera.position, dir);
      this.ray.camera = this.camera;
      const hits = this.ray
        .intersectObject(this.tower.group, true)
        .filter((h) => !(h.object as { isSprite?: boolean }).isSprite);
      if (hits.length) visible = false;
    }
    return { x, y, visible };
  }

  private placeCamera(k: number) {
    this.modeK += ((this.mode === 'sky' ? 1 : 0) - this.modeK) * k;
    const m = this.modeK;
    const r = 165 + m * 330;
    const h = 28 + m * 150;
    const cx = TOWER_101.x + Math.sin(this.yaw) * r;
    const cz = TOWER_101.z + Math.cos(this.yaw) * r;
    this.camera.position.set(cx, h, cz);
    this.camera.lookAt(TOWER_101.x, 190 + m * 40, TOWER_101.z);
  }

  private pickLamps() {
    const { x, z } = this.camera.position;
    const L = this.lights;
    const idx: number[] = [];
    const dist: number[] = [];
    for (let i = 0; i < L.length; i += 4) {
      idx.push(i);
      dist.push((L[i] - x) ** 2 + (L[i + 2] - z) ** 2);
    }
    const order = idx.map((_, k) => k).sort((a, b) => dist[a] - dist[b]);
    const slots = sceneUniforms.lamps.value;
    const M = 4;
    for (let f = 0; f < M; f += 1) {
      const ang = (f * Math.PI) / 2;
      slots[f].set(
        TOWER_101.x + Math.sin(ang) * 32,
        MARQUEE_Y,
        TOWER_101.z + Math.cos(ang) * 32,
        this.marqueeGlow,
      );
    }
    for (let k = M; k < LAMP_COUNT; k += 1) {
      if (k - M < order.length) {
        const i = idx[order[k - M]];
        slots[k].set(L[i], L[i + 1], L[i + 2], L[i + 3]);
      } else slots[k].set(0, -100, 0, 0);
    }
  }

  private lampT = 0;

  private frame(now: number) {
    const cap = this.settings.fpsCap;
    if (cap && now - this.lastFrame < 1000 / cap - 2) return;
    const frameDt = this.lastFrame ? (now - this.lastFrame) / 1000 : 1 / 60;
    this.lastFrame = now;
    this.monitorPerf(frameDt);
    this.timer.update();
    const dt = this.paused ? 0 : Math.min(this.timer.getDelta(), 1 / 20);
    const t = this.timer.getElapsed();
    sceneUniforms.time.value = t;

    this.yaw += this.yawVel * dt;
    this.yawVel *= Math.exp(-dt * 3);
    if (this.homing) {
      this.yaw += (HOME_YAW - this.yaw) * Math.min(1, dt * 2);
      if (Math.abs(HOME_YAW - this.yaw) < 0.001) {
        this.yaw = HOME_YAW;
        this.homing = false;
      }
    }
    this.placeCamera(Math.min(1, dt * 2));
    if (!this.moonAnchor) this.anchorMoon(0.17, 0.13);
    this.marquee.update(dt);
    this.towerLights.update(dt);
    this.lampT -= dt;
    if (this.lampT < 0) {
      this.lampT = 0.5;
      this.pickLamps();
    }

    for (let i = this.shells.length - 1; i >= 0; i -= 1) {
      const s = this.shells[i];
      s.t += dt;
      s.vel.y -= s.g * dt;
      s.pos.addScaledVector(s.vel, dt);
      this.fireworks.burst(s.pos, {
        count: 2,
        speed: 2,
        size: 1.3,
        life: 0.45,
        palette: 8,
        kind: 'peony',
      });
      if (!s.reveal && (s.pos.y >= s.burstY - 1 || s.vel.y <= 0)) this.explode(s, 'good');
      else if (s.reveal && s.t > s.apex + 0.6) {
        const r = this.explode(s, 'late');
        this.events.onAutoBurst?.(r);
      }
    }
    if (this.showT > 0) {
      this.showT -= dt;
      this.showBurst -= dt;
      if (this.showBurst < 0) {
        this.showBurst = 0.35 + Math.random() * 0.35;
        const at = this.aroundTower(150, 430);
        if (Math.random() < 0.45) {
          const sh = SHAPES[Math.floor(Math.random() * SHAPES.length)];
          const e = this.camera.matrixWorld.elements;
          const right = new Vector3(e[0], e[1], e[2]).normalize();
          const up = new Vector3(e[4], e[5], e[6]).normalize();
          const scale = at.distanceTo(this.camera.position) * 0.1;
          this.fireworks.shape(
            at,
            right,
            up,
            sh.pts,
            scale * ('scale' in sh ? sh.scale : 1),
            sh.palette,
          );
        } else {
          this.fireworks.burst(at, { count: 380, speed: 34, size: 1.9, life: 2.6 });
        }
        sceneUniforms.flash.value = Math.min(0.5, sceneUniforms.flash.value + 0.08);
        if (Math.random() < 0.4) sound.boom();
      }
    }
    this.idleBurst -= dt;
    if (this.idleBurst < 0) {
      this.idleBurst = 2.5 + Math.random() * 3;
      this.fireworks.burst(this.aroundTower(120, 360), {
        count: 90,
        speed: 22,
        size: 1.3,
      });
    }

    this.crowd.update(dt, t, { x: TOWER_101.x, z: TOWER_101.z + 400, s: 0, r: 0.5 }, 0);
    this.fireworks.update(dt);
    sceneUniforms.flash.value *= Math.exp(-dt * 6);
    this.renderer.render(this.scene, this.camera);
  }

  private monitorPerf(dt: number) {
    if (document.hidden || dt > 0.5) return;
    this.perfFrames += 1;
    this.perfTime += dt;
    if (this.perfTime < 2) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfFrames = 0;
    this.perfTime = 0;
    const target = this.settings.fpsCap ? this.settings.fpsCap * 0.8 : 27;
    this.slowWindows = fps < target ? this.slowWindows + 1 : 0;
    if (this.slowWindows >= 2 && degrade(this.settings)) {
      this.slowWindows = 0;
      this.resize();
      this.events.onQualityChange?.(this.settings);
    }
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.fireworks.dispose();
    this.crowd.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
