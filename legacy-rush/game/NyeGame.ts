import {
  Clock,
  Group,
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  Object3D,
  Mesh,
  ConeGeometry,
} from 'three';
import { CLEAR_COLOR, createGlowMaterial, sceneUniforms, LAMP_COUNT } from './dither';
import { CityMap, loadMapData, TOWER_101 } from './map';
import type { EntranceInfo } from './map';
import {
  createBeacon,
  createEntrances,
  createGroundRing,
  createHills,
  createLandmarks,
  createTower101,
} from './landmarks';
import type { Tower101 } from './landmarks';
import { Crowd } from './crowd';
import { PathInfo } from './path';
import { createPlayer, PlayerModel } from './models';
import { Fireworks } from './fireworks';
import { createStreetscape } from './streetscape';
import { StageCourse, seedOf } from './level';
import type { CourseEvent, StageScore } from './level';
import { spawnActor, Actor } from './actors';
import { RouteDef, StageDef, TransitOption, transitOptions } from './routes';
import {
  EGG_CHANCE,
  EGGS,
  ENDINGS,
  EggId,
  EndingDef,
  GameEventDef,
  eventById,
  pickEvent,
  escapeOf,
} from './events';
import { START_CLOCK, starsOf } from './score';
import { QualitySettings, degrade } from './quality';
import { sound } from './sound';

export interface LogEntry {
  clock: number;
  title: string;
  text: string;
  minutes: number;
  kind: 'event' | 'transit' | 'stage' | 'queue' | 'bonus';
}

export interface GameResult {
  routeId: RouteDef['id'];
  success: boolean;
  ending: EndingDef | null;
  unlucky: boolean;
  stars: number;
  clock: number;
  playSec: number;
  transitMin: number;
  eventMin: number;
  queueMin: number;
  log: LogEntry[];
  stagesCleared: number;
  stageScores: StageScore[];
  bonusSec: number;
  penaltySec: number;
}

export interface HudState {
  clock: number;
  density: number;
  stage: number;
  stages: number;
  stageName: string;
  street: string;
  progress: number;
  goalAngle: number;
  goalVisible: boolean;
  goalDist: number;
  /** 全速衝刺蓄力 0..1（1 = 衝刺中） */
  dashReady: number;
  /** 事件逃脫：進度、剩餘時間、箭頭角度（螢幕，北朝上） */
  escape: { progress: number; timeLeft: number; angle: number } | null;
  combo: number;
  pickups: number;
  pickupTotal: number;
  hits: number;
  stageTime: number;
  par: number;
  boss: { hp: number; max: number } | null;
  /** 目前所在線 -1／0／1 */
  lane: number;
  /** 前方轉角：side 1 右轉、-1 左轉；k＝接近程度 0..1；ok＝已完美轉彎 */
  turn: { side: number; k: number; ok: boolean } | null;
  /** 第一關教學：下一個障礙要怎麼過 */
  hint: string | null;
}

export interface Popup {
  text: string;
  kind: 'good' | 'bad' | 'combo' | 'boss';
  /** 螢幕位置 0..1 */
  x: number;
  y: number;
}

export interface ActiveEvent {
  def: GameEventDef | null;
  egg: (typeof EGGS)[number] | null;
}

export interface GameEvents {
  onHud?: (h: HudState) => void;
  onIntroDone?: () => void;
  onStageStart?: (index: number, stage: StageDef) => void;
  onEvent?: (e: ActiveEvent) => void;
  onEventResult?: (text: string, minutes: number, ok: boolean) => void;
  onTransit?: (options: TransitOption[], next: StageDef, index: number) => void;
  onToast?: (text: string) => void;
  onFinish?: (r: GameResult) => void;
  onPopup?: (p: Popup) => void;
  onStageClear?: (index: number, name: string, score: StageScore, last: boolean) => void;
  onQualityChange?: (s: QualitySettings) => void;
}

type State = 'loading' | 'intro' | 'play' | 'event' | 'transit' | 'arrive' | 'over';

const BASE_SPEED = 7;
/** 三線跑酷的線距：依真實路寬，3.2～5 公尺 */
const laneWidth = (w: number) => Math.max(3.2, Math.min(5, w * 0.55));
/** 往下滑：滑行秒數 */
const SLIDE_TIME = 0.75;
const DASH_TIME = 0.75;
const DASH_COOLDOWN = 3;
const RUSH_TIME = 2.2;
const STUN_TIME = 0.9;
const GOAL_RADIUS = 7;
/** 主角和路人差不多大（真實比例），靠鏡頭拉近讓主角在畫面上夠大 */
export const PLAYER_SCALE = 1.25;
const PLAYER_R = 0.5;
const ACTOR_SCALE = 1;
const PATH_DOTS = 90;
const INTRO_TIME = 9;
const CAM_UP = 8.5;
const CAM_BACK = 10;

const m4 = new Matrix4();
const qq = new Quaternion();
const one = new Vector3(1, 1, 1);
const tmp = new Vector3();

export class NyeGame {
  readonly renderer: WebGLRenderer;

  readonly scene = new Scene();

  readonly camera = new PerspectiveCamera(50, 1, 1, 4000);

  private timer = new Clock();

  private state: State = 'loading';

  private map!: CityMap;

  private tower!: Tower101;

  private crowd!: Crowd;

  private player: PlayerModel;

  private playerPos = new Vector3();

  private playerVel = new Vector3();

  private fireworks = new Fireworks(4500);

  private pathDots: InstancedMesh;

  private beacon: Group | null = null;

  private goalEntrance: EntranceInfo | null = null;

  private marker: Object3D;

  private pin: Mesh;

  private stageIndex = 0;

  private path!: PathInfo;

  private s = 0;

  private stick = { x: 0, y: 0 };

  private dashT = 0;

  private dashCd = 0;

  private zoom = 1;

  private block = 0;

  // 時鐘
  private playSec = 0;

  private transitMin = 0;

  private eventMin = 0;

  private queueMin = 0;

  private log: LogEntry[] = [];

  // 事件
  private schedule: { at: number; id: string | null; egg?: EggId }[] = [];

  private usedEvents = new Set<string>();

  private actor: Actor | null = null;

  private leaving: Actor[] = [];

  private current: ActiveEvent | null = null;

  private egg: EggId | null = null;

  private eggStage = -1;

  private extraEvent = false;

  private lessCrowd = false;

  private introT = 0;

  private nextBurst = 0;

  private arriveT = 0;

  private hudT = 0;

  private lastFrame = 0;

  private perfFrames = 0;

  private perfTime = 0;

  private slowWindows = 0;

  private resizeObserver: ResizeObserver;

  private walkPhase = 0;

  private eventT = 0;

  private constructor(
    private container: HTMLElement,
    private settings: QualitySettings,
    readonly route: RouteDef,
    private events: GameEvents,
    renderer: WebGLRenderer,
    private opts: { egg?: EggId | null; event?: string | null },
  ) {
    this.renderer = renderer;
    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.imageRendering = 'pixelated';
    container.appendChild(canvas);

    this.player = createPlayer();
    this.player.group.scale.setScalar(PLAYER_SCALE);
    this.scene.add(this.player.group);
    this.marker = createGroundRing('gold', 1.6, 1);
    this.scene.add(this.marker);
    this.pin = new Mesh(
      new ConeGeometry(0.35, 0.8, 4).rotateX(Math.PI),
      createGlowMaterial('gold', { emissive: 0.9, glow: true }),
    );
    this.scene.add(this.pin);
    this.scene.add(this.fireworks.points);

    this.pathDots = new InstancedMesh(
      new SphereGeometry(0.22, 6, 4),
      createGlowMaterial(route.tint, { emissive: 0.6, glow: true }),
      PATH_DOTS,
    );
    this.pathDots.frustumCulled = false;
    this.pathDots.count = 0;
    this.scene.add(this.pathDots);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  static async create(
    container: HTMLElement,
    settings: QualitySettings,
    route: RouteDef,
    events: GameEvents,
    opts: { egg?: EggId | null; event?: string | null } = {},
  ) {
    const renderer = new WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: settings.tier === 'low' ? 'low-power' : 'high-performance',
    });
    renderer.setClearColor(CLEAR_COLOR, 1);
    const game = new NyeGame(container, settings, route, events, renderer, opts);
    await game.build();
    renderer.setAnimationLoop((t: number) => game.frame(t));
    return game;
  }

  private async build() {
    const data = await loadMapData();
    const b = this.route.bounds;
    // 開場要看到 101，範圍一定包含 101 周邊
    const bounds = {
      minX: Math.min(b.minX, -250),
      maxX: Math.max(b.maxX, 250),
      minZ: Math.min(b.minZ, -250),
      maxZ: Math.max(b.maxZ, 250),
    };
    this.map = new CityMap(data, bounds);
    this.scene.add(this.map.group);
    this.map.addCircleBlock(TOWER_101.x, TOWER_101.z, 33, 500);
    this.tower = createTower101();
    this.scene.add(this.tower.group);
    this.scene.add(createLandmarks(this.map));
    this.scene.add(createHills(this.map));
    const ents = this.map.entrances.filter(
      (e) =>
        e.x > bounds.minX - 300 &&
        e.x < bounds.maxX + 300 &&
        e.z > bounds.minZ - 300 &&
        e.z < bounds.maxZ + 300,
    );
    this.scene.add(createEntrances(ents));
    const street = createStreetscape(
      this.map,
      this.settings.trees,
      this.route.stages.flatMap((st) => st.pts),
    );
    this.scene.add(street.group);
    this.lights = street.lights;
    this.crowd = new Crowd(this.map, this.settings.crowd);
    this.scene.add(this.crowd.group);

    // 終點：路線最後一點最近的真實出口
    const last = this.route.stages[this.route.stages.length - 1].pts.slice(-1)[0];
    let best: EntranceInfo | null = null;
    let bd = Infinity;
    this.map.entrances.forEach((e) => {
      const d = Math.hypot(e.x - last[0], e.z - last[1]);
      if (d < bd) {
        bd = d;
        best = e;
      }
    });
    this.goalEntrance = bd < 60 ? best : null;

    // 極稀有彩蛋：每場擲一次
    this.egg =
      this.opts.egg ??
      (Math.random() < EGG_CHANCE ? EGGS[Math.floor(Math.random() * EGGS.length)].id : null);
    this.eggStage = this.egg ? Math.floor(Math.random() * this.route.stages.length) : -1;

    this.loadStage(0, false);
    this.state = 'intro';
    this.introT = 0;
    this.updateIntroCamera(0);
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  get quality() {
    return this.settings;
  }

  get clock() {
    return (
      START_CLOCK +
      this.playSec +
      this.penaltySec -
      this.bonusSec +
      (this.transitMin + this.eventMin + this.queueMin) * 60
    );
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(1 / this.settings.pixelSize);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.75 ? 55 : 45;
    this.camera.updateProjectionMatrix();
  }

  // ───────────── 關卡 ─────────────

  private loadStage(index: number, announce = true) {
    this.stageIndex = index;
    const stage = this.route.stages[index];
    this.path = new PathInfo(stage.pts);
    this.s = 0;
    const st = this.map.freeNear(stage.pts[0][0], stage.pts[0][1], 12, 3) ?? this.path.start;
    this.playerPos.set(st.x, 0, st.z);
    this.playerVel.set(0, 0, 0);
    const density = stage.crowd * (this.lessCrowd ? 0.45 : 1);
    this.lessCrowd = false;
    this.crowd.populate(this.path, density, stage.width, 0);

    // 事件排程
    this.schedule = [];
    const L = this.path.length;
    (stage.events ?? []).forEach((id, k) => {
      this.schedule.push({ at: L * (0.5 + k * 0.15), id });
    });
    const randomCount = (L > 280 ? 2 : 1) + (this.extraEvent ? 1 : 0);
    this.extraEvent = false;
    const slots = [0.3, 0.72, 0.88];
    for (let k = 0; k < randomCount; k += 1) {
      const at = L * slots[k];
      if (this.schedule.some((x) => Math.abs(x.at - at) < L * 0.12)) continue;
      this.schedule.push({ at, id: null });
    }
    if (this.opts.event && index === 0) {
      this.schedule.push({ at: Math.min(25, L * 0.15), id: this.opts.event });
      this.opts.event = null;
    }
    if (index === this.eggStage && this.egg)
      this.schedule.push({ at: L * 0.55, id: null, egg: this.egg });
    this.schedule.sort((a, b) => a.at - b.at);

    // 終點光柱
    if (this.beacon) this.scene.remove(this.beacon);
    const isLast = index === this.route.stages.length - 1;
    this.beacon = createBeacon(isLast ? this.route.tint : 'gold');
    const end =
      isLast && this.goalEntrance
        ? { x: this.goalEntrance.x, z: this.goalEntrance.z }
        : this.path.end;
    this.beacon.position.set(end.x, 0, end.z);
    this.scene.add(this.beacon);
    if (isLast && this.goalEntrance) {
      // 讓路線最後一點對準真實出口
      const pts = stage.pts.slice();
      pts[pts.length - 1] = [this.goalEntrance.x, this.goalEntrance.z];
      this.path = new PathInfo(pts);
    }
    this.course?.dispose();
    this.course = new StageCourse(
      this.path,
      index,
      this.route.stages.length,
      laneWidth(stage.width),
      seedOf(`${this.route.id}#${index}`),
    );
    this.turns = this.path.turns().filter((tn) => tn.s > 15 && tn.s < this.path.length - 10);
    this.lane = 0;
    this.steer = 0;
    this.scene.add(this.course.group);
    this.stageStart = this.playSec;
    if (announce) {
      this.log.push({
        clock: this.clock,
        title: stage.name,
        text: stage.street,
        minutes: 0,
        kind: 'stage',
      });
      this.events.onStageStart?.(index, stage);
    }
    this.snapCamera();
  }

  /** 開場煙火結束，開始撤場 */
  skipIntro() {
    if (this.state !== 'intro') return;
    this.state = 'play';
    sceneUniforms.fogFar.value = 520;
    sceneUniforms.fogNear.value = 160;
    this.log.push({
      clock: this.clock,
      title: this.route.stages[0].name,
      text: this.route.stages[0].street,
      minutes: 0,
      kind: 'stage',
    });
    this.events.onIntroDone?.();
    this.events.onStageStart?.(0, this.route.stages[0]);
    sound.startMusic();
  }

  /** 左右站位（-1..1）：相容舊的測試指令，會對齊到最近的線 */
  setSteer(v: number) {
    this.lane = Math.max(-1, Math.min(1, Math.round(v)));
  }

  /**
   * 唯一的操作：滑動。
   * 左／右＝換線（轉角前＝轉彎）、上＝跳、下＝滑行
   */
  swipe(dir: 'left' | 'right' | 'up' | 'down') {
    if (this.paused || this.stunT > 0) return;
    if (this.state !== 'play' && !(this.state === 'event' && this.escape)) return;
    if (dir === 'up') {
      if (this.airY <= 0.02) {
        this.slideT = 0;
        this.jump('hop');
      }
      return;
    }
    if (dir === 'down') {
      // 空中往下滑＝快速落地接滑行
      if (this.airY > 0.02) this.airVy = -14;
      if (this.slideT <= 0) sound.slide();
      this.slideT = SLIDE_TIME;
      return;
    }
    const side = dir === 'right' ? 1 : -1;
    // 事件：往箭頭那邊滑就逃開
    if (this.state === 'event' && this.escape) {
      this.lane = Math.max(-1, Math.min(1, this.lane + side));
      if (side === this.escape.side) {
        this.escape.got = this.escape.need;
        this.resolveEvent(true);
      }
      return;
    }
    // 轉角前：這一滑是轉彎，不是換線
    const tn = this.turns[0];
    if (tn && !tn.ok && tn.s - this.s < 16 && tn.s - this.s > -4 && side === tn.side) {
      tn.ok = true;
      this.bonusSec += 0.5;
      this.fullT = Math.max(this.fullT, RUSH_TIME);
      sound.swish();
      this.popup('完美轉彎！', 'good');
      return;
    }
    const next = this.lane + side;
    if (next < -1 || next > 1) {
      // 已經在最邊邊：撞路邊抖一下
      this.shakeT = 0.12;
      return;
    }
    this.lane = next;
    sound.swish();
  }

  getSteer() {
    return this.steer;
  }

  setStick(x: number, y: number) {
    this.stick.x = x;
    this.stick.y = y;
    // 相容：鍵盤／測試用
    if (Math.abs(x) > 0.05) this.steer = Math.max(-1, Math.min(1, x));
  }

  setZoom(k: number) {
    this.zoom = Math.max(0.7, Math.min(3.2, k));
  }

  getZoom() {
    return this.zoom;
  }

  dash() {
    if (this.state !== 'play' || this.dashCd > 0) return;
    this.dashT = DASH_TIME;
    this.dashCd = DASH_COOLDOWN;
    sound.dash();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    sound.setMusicPaused(paused);
  }

  private paused = false;

  // ───────────── 事件 ─────────────

  private triggerEvent(id: string | null, egg?: EggId) {
    const ahead = this.path.at(this.s + 20);
    const aheadV = new Vector3(ahead.x, 0, ahead.z);
    if (egg) {
      const e = EGGS.find((x) => x.id === egg)!;
      this.current = { def: null, egg: e };
      this.actor = spawnActor(e.actor, this.playerPos, aheadV);
      if (this.actor) this.addActor(this.actor);
      this.state = 'event';
      this.eventT = 0;
      sound.eventStart(true);
      this.events.onEvent?.(this.current);
      return;
    }
    const def = (id && eventById(id)) || pickEvent(this.route.id, this.usedEvents);
    if (!def) return;
    this.usedEvents.add(def.id);
    this.current = { def, egg: null };
    this.actor = spawnActor(def.actor, this.playerPos, aheadV);
    if (this.actor) this.addActor(this.actor);
    if (def.actor === 'confetti') this.fireworks.confetti(this.playerPos);
    this.state = 'event';
    this.eventT = 0;
    const esc = escapeOf(def);
    const f = this.path.dirNear(this.playerPos.x, this.playerPos.z);
    // 以行進方向為準：左 = (dz, -dx)、右 = (-dz, dx)
    const dirs = {
      forward: [f.x, f.z],
      back: [-f.x, -f.z],
      left: [f.z, -f.x],
      right: [-f.z, f.x],
    } as const;
    const [dx, dz] = dirs[esc.dir];
    this.escape = {
      dx,
      dz,
      side: esc.dir === 'left' ? -1 : 1,
      need: esc.need,
      time: esc.time,
      got: 0,
    };
    sound.eventStart(def.actor === 'ghost');
    this.events.onEvent?.(this.current);
  }

  /** 事件角色跟著主角放大（InstancedMesh 的鴿群另外處理） */
  private addActor(a: Actor) {
    a.root.children.forEach((c) => {
      if (!(c instanceof InstancedMesh)) c.scale.multiplyScalar(ACTOR_SCALE);
    });
    this.scene.add(a.root);
  }

  private lights: number[] = [];

  /** 事件逃脫狀態 */
  private escape: {
    dx: number;
    dz: number;
    side: number;
    need: number;
    time: number;
    got: number;
  } | null = null;

  /** 實際橫向位置 -1..1（平滑追 lane） */
  private steer = 0;

  /** 目標線 -1／0／1 */
  private lane = 0;

  private slideT = 0;

  /** 這一關的轉角 */
  private turns: { s: number; side: number; ok?: boolean }[] = [];

  /** 鏡頭朝向（跟著街道方向轉） */
  private camYaw = 0;

  /** 連續奔跑時間（自動衝刺） */
  private fullT = 0;

  // ───── 闖關 ─────
  private course: StageCourse | null = null;

  private bonusSec = 0;

  private penaltySec = 0;

  private stunT = 0;

  private invulnT = 0;

  private shakeT = 0;

  private hitStopT = 0;

  private stageStart = 0;

  private stageScores: StageScore[] = [];

  /** 從角色看某個世界座標點，在螢幕上的方向角（0 = 正上方，順時針） */
  private screenAngle(x: number, z: number) {
    const a = this.screenOf(this.playerPos.x, 0, this.playerPos.z);
    const b = this.screenOf(x, 0, z);
    const w = this.renderer.domElement.clientWidth || 1;
    const h = this.renderer.domElement.clientHeight || 1;
    return Math.atan2((b.x - a.x) * w, -(b.y - a.y) * h);
  }

  /** 把世界座標投影成螢幕 0..1（給 Vue 飄字用） */
  private screenOf(x: number, y: number, z: number) {
    tmp.set(x, y, z).project(this.camera);
    return { x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2 };
  }

  private popup(text: string, kind: Popup['kind']) {
    const sp = this.screenOf(this.playerPos.x, 3.2, this.playerPos.z);
    this.events.onPopup?.({ text, kind, ...sp });
  }

  private handleCourse(ev: CourseEvent) {
    switch (ev.type) {
      case 'pickup': {
        this.bonusSec += ev.bonus;
        sound.tick();
        this.popup(
          ev.combo >= 5 ? `×${ev.combo} −${ev.bonus}s` : `🧧 −${ev.bonus}s`,
          ev.combo >= 5 ? 'combo' : 'good',
        );
        if (ev.combo > 0 && ev.combo % 10 === 0) {
          this.fireworks.burst(new Vector3(this.playerPos.x, 6, this.playerPos.z), {
            count: 80,
            speed: 8,
            size: 1,
          });
        }
        break;
      }
      case 'hit':
        this.penaltySec += 3;
        this.stunT = STUN_TIME;
        this.fullT = 0;
        this.invulnT = 1.6;
        this.shakeT = 0.45;
        this.hitStopT = 0.09;
        sceneUniforms.flash.value = 0.5;
        sound.boom();
        this.popup(`${ev.what} +3s`, 'bad');
        sound.bonk();
        break;
      case 'nearMiss':
        this.bonusSec += 0.5;
        this.popup('好險！−0.5s', 'good');
        break;
      case 'clear':
        this.bonusSec += 0.5;
        this.popup(ev.kind === 'high' ? '滑過！−0.5s' : '跳過！−0.5s', 'good');
        break;
      case 'bossBump':
        this.shakeT = 0.15;
        this.popup('撞金色的！', 'bad');
        break;
      case 'bossHit':
        this.fullT = RUSH_TIME * 0.6;
        this.shakeT = 0.35;
        this.hitStopT = 0.07;
        sound.boom();
        this.popup(`💥 ${ev.hp}/${ev.max}`, 'boss');
        this.crowd.shove(
          this.playerPos.x,
          this.playerPos.z,
          10,
          this.playerVel.x,
          this.playerVel.z,
          0.6,
        );
        break;
      case 'bossDown':
        this.shakeT = 0.8;
        this.hitStopT = 0.15;
        sceneUniforms.flash.value = 0.8;
        sound.success();
        this.popup('突破！', 'boss');
        this.fireworks.confetti(new Vector3(this.playerPos.x, 4, this.playerPos.z));
        break;
      default:
        break;
    }
  }

  private lampT = 0;

  /** 從所有街燈／店面燈挑離鏡頭焦點最近的 LAMP_COUNT 盞送進 shader */
  private pickLamps() {
    const { x, z } = this.playerPos;
    const L = this.lights;
    const idx: number[] = [];
    const dist: number[] = [];
    for (let i = 0; i < L.length; i += 4) {
      const d = (L[i] - x) ** 2 + (L[i + 2] - z) ** 2;
      if (d > 90 * 90) continue;
      idx.push(i);
      dist.push(d);
    }
    const order = idx.map((_, k) => k).sort((a, b) => dist[a] - dist[b]);
    const slots = sceneUniforms.lamps.value;
    for (let k = 0; k < LAMP_COUNT; k += 1) {
      if (k < order.length) {
        const i = idx[order[k]];
        slots[k].set(L[i], L[i + 1], L[i + 2], L[i + 3]);
      } else slots[k].set(0, -100, 0, 0);
    }
  }

  /** Vue 端手勢判定完成後呼叫 */
  resolveEvent(success: boolean) {
    if (this.state !== 'event' || !this.current) return;
    this.escape = null;
    const { def, egg } = this.current;
    this.current = null;
    if (this.actor) {
      this.actor.phase = 2;
      this.leaving.push(this.actor);
      this.actor = null;
    }
    if (egg) {
      const ending = ENDINGS[egg.id];
      this.log.push({
        clock: this.clock,
        title: ending.title,
        text: ending.text,
        minutes: 0,
        kind: 'event',
      });
      this.finish(false, ending);
      return;
    }
    if (!def) return;
    const out = success ? def.success : def.fail;
    this.eventMin += out.minutes;
    this.log.push({
      clock: this.clock,
      title: def.title,
      text: out.text,
      minutes: out.minutes,
      kind: 'event',
    });
    if (success) sound.success();
    else sound.fail();
    if (!success && out.fatal && Math.random() < (out.fatalChance ?? 1)) {
      this.events.onEventResult?.(out.text, 0, false);
      this.finish(false, ENDINGS[out.fatal]);
      return;
    }
    if (def.actor === 'crowdWave' && !success) {
      // 被往回推一段
      const back = this.path.at(Math.max(0, this.s - 25));
      this.playerPos.set(back.x, 0, back.z);
    }
    this.events.onEventResult?.(out.text, out.minutes, success);
    this.state = 'play';
  }

  chooseTransit(opt: TransitOption) {
    if (this.state !== 'transit') return;
    const r = opt.roll();
    this.transitMin += r.minutes;
    this.log.push({
      clock: this.clock,
      title: opt.label,
      text: r.note,
      minutes: r.minutes,
      kind: 'transit',
    });
    if (opt.effect === 'extraEvent') this.extraEvent = true;
    if (opt.effect === 'lessCrowd') this.lessCrowd = true;
    this.events.onToast?.(`${r.note} +${r.minutes}分`);
    this.loadStage(this.stageIndex + 1);
    this.state = 'play';
  }

  private completeStage() {
    const last = this.stageIndex >= this.route.stages.length - 1;
    sound.checkpoint();
    if (this.course) {
      const sc = this.course.score(this.playSec - this.stageStart);
      this.stageScores.push(sc);
      const stage = this.route.stages[this.stageIndex];
      this.events.onStageClear?.(this.stageIndex, stage.name, sc, last);
      this.hitStopT = 0.12;
    }
    if (last) {
      this.state = 'arrive';
      this.arriveT = 0;
      const q = Math.round(this.route.queue * (0.75 + Math.random() * 0.55) * 2) / 2;
      this.queueMin = q;
      this.log.push({
        clock: this.clock,
        title: `${this.route.station}站進站`,
        text: this.route.queueNote,
        minutes: q,
        kind: 'queue',
      });
      for (let i = 0; i < 6; i += 1) {
        this.fireworks.burst(
          new Vector3(
            this.playerPos.x + (Math.random() - 0.5) * 30,
            25 + Math.random() * 20,
            this.playerPos.z - 20,
          ),
          { count: 160, speed: 18, size: 1.6 },
        );
      }
      return;
    }
    this.state = 'transit';
    this.stick.x = 0;
    this.stick.y = 0;
    const from = this.path.end;
    const next = this.route.stages[this.stageIndex + 1];
    const opts = transitOptions([from.x, from.z], next.pts[0]);
    // 先讓過關結算卡演完再出移動選擇
    const idx = this.stageIndex + 1;
    window.setTimeout(() => {
      if (this.state === 'transit') this.events.onTransit?.(opts, next, idx);
    }, 2600);
  }

  private finish(success: boolean, ending: EndingDef | null) {
    if (this.state === 'over') return;
    this.state = 'over';
    sound.stopMusic();
    if (success) sound.win();
    else sound.gameOver();
    const unlucky = !!ending?.unlucky;
    const result: GameResult = {
      routeId: this.route.id,
      success,
      ending,
      unlucky,
      stars: success ? starsOf(this.clock) : unlucky ? 5 : 0,
      clock: this.clock,
      playSec: this.playSec,
      transitMin: this.transitMin,
      eventMin: this.eventMin,
      queueMin: this.queueMin,
      log: this.log,
      stagesCleared: success ? this.route.stages.length : this.stageIndex,
      stageScores: this.stageScores,
      bonusSec: Math.round(this.bonusSec * 10) / 10,
      penaltySec: Math.round(this.penaltySec * 10) / 10,
    };
    window.setTimeout(() => this.events.onFinish?.(result), success ? 2200 : 1600);
  }

  // ───────────── 主迴圈 ─────────────

  private frame(now: number) {
    const cap = this.settings.fpsCap;
    if (cap && now - this.lastFrame < 1000 / cap - 2) return;
    const frameDt = this.lastFrame ? (now - this.lastFrame) / 1000 : 1 / 60;
    this.lastFrame = now;
    this.monitorPerf(frameDt);
    let dt = this.paused ? 0 : Math.min(this.timer.getDelta(), 1 / 20);
    if (this.hitStopT > 0) {
      // 頓幀：打擊感
      this.hitStopT -= dt;
      dt *= 0.08;
    }
    if (this.paused) this.timer.getDelta();
    const t = this.timer.getElapsedTime();
    sceneUniforms.time.value = t;

    if (this.state === 'intro') this.updateIntro(dt);
    else if (this.state === 'play' || this.state === 'event' || this.state === 'arrive')
      this.updatePlay(dt, t);
    else if (this.state === 'transit' || this.state === 'over') this.updateIdle(dt, t);

    this.fireworks.update(dt);
    this.updateLeaving(dt, t);
    sceneUniforms.flash.value *= Math.exp(-dt * 6);
    this.renderer.render(this.scene, this.camera);
  }

  private updateIntroCamera(k: number) {
    // 從遠處仰望 101，慢慢推近再俯衝到主角
    const a = -0.6 + k * 0.35;
    const r = 520 - k * 120;
    this.camera.position.set(
      TOWER_101.x + Math.sin(a) * r,
      90 + k * 40,
      TOWER_101.z + Math.cos(a) * r,
    );
    this.camera.lookAt(TOWER_101.x, 260 - k * 40, TOWER_101.z);
  }

  private updateIntro(dt: number) {
    this.introT += dt;
    sceneUniforms.fogFar.value = 2200;
    sceneUniforms.fogNear.value = 900;
    const k = Math.min(1, this.introT / INTRO_TIME);
    this.updateIntroCamera(k);
    this.nextBurst -= dt;
    if (this.nextBurst <= 0) {
      this.nextBurst = 0.12 + Math.random() * 0.25;
      const l = this.tower.launchers[Math.floor(Math.random() * this.tower.launchers.length)];
      const out = new Vector3(l.x - TOWER_101.x, 0, l.z - TOWER_101.z).normalize();
      this.fireworks.burst(
        new Vector3(
          l.x + out.x * (20 + Math.random() * 40),
          l.y + Math.random() * 30,
          l.z + out.z * (20 + Math.random() * 40),
        ),
        { count: 180, speed: 30 + Math.random() * 20, size: 4 },
      );
      sceneUniforms.flash.value = Math.min(0.5, sceneUniforms.flash.value + 0.12);
      sound.boom();
    }
    this.crowd.update(
      dt,
      this.timer.getElapsedTime(),
      { x: this.playerPos.x, z: this.playerPos.z, s: 0, r: PLAYER_R },
      0,
    );
    this.placePlayer(0, this.timer.getElapsedTime());
    if (this.introT > INTRO_TIME + 0.5) this.skipIntro();
  }

  private updatePlay(dt: number, t: number) {
    if (this.state !== 'arrive') this.playSec += dt;
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.dashT = Math.max(0, this.dashT - dt);

    let speed = 0;
    const moving = this.state === 'play' || (this.state === 'event' && this.escape !== null);
    if (moving) {
      // ── 跑酷式操作：角色沿真實街道自動往前跑，玩家只左右拖曳決定站位 ──
      const stage = this.route.stages[this.stageIndex];
      const laneW = laneWidth(stage.width);
      // 換線：快速但有慣性（約 0.2 秒到位）
      this.steer += (this.lane - this.steer) * Math.min(1, dt * 14);
      this.slideT = Math.max(0, this.slideT - dt);
      const here = this.path.project(this.playerPos.x, this.playerPos.z);
      const ahead = this.path.at(Math.min(this.path.length, here.s + 5));
      const tx = ahead.x + ahead.nx * this.steer * laneW;
      const tz = ahead.z + ahead.nz * this.steer * laneW;
      const ddx = tx - this.playerPos.x;
      const ddz = tz - this.playerPos.z;
      const dl = Math.hypot(ddx, ddz) || 1;
      this.stunT = Math.max(0, this.stunT - dt);
      this.invulnT = Math.max(0, this.invulnT - dt);
      // 一路沒被打中就會越跑越快，跑滿 RUSH_TIME 進入全速衝刺（撞開人群、撞魔王）
      if (this.stunT <= 0 && this.state === 'play') this.fullT += dt;
      else if (this.stunT > 0) this.fullT = 0;
      const wasDash = this.dashT > 0;
      this.dashT = this.fullT > RUSH_TIME ? 0.1 : 0;
      if (this.dashT > 0 && !wasDash) {
        sound.dash();
        this.popup('⚡ 衝刺！', 'good');
      }
      const dash = this.dashT > 0 ? 1.45 : 0.85 + 0.15 * Math.min(1, this.fullT / RUSH_TIME);
      const slow = 1 - this.block * (this.dashT > 0 ? 0.3 : 0.7);
      const slip = false;
      this.slipping = false;
      const eventSlow = this.state === 'event' ? 0.45 : 1;
      speed = BASE_SPEED * dash * slow * eventSlow * (slip ? 0.6 : 1);
      if (this.stunT > 0) {
        speed = 0;
        this.playerVel.multiplyScalar(Math.exp(-dt * 4));
      } else {
        // 啤酒灘會滑：方向慢慢才跟上
        const k = Math.min(1, dt * (slip ? 1.8 : 9));
        this.playerVel.x += ((ddx / dl) * speed - this.playerVel.x) * k;
        this.playerVel.z += ((ddz / dl) * speed - this.playerVel.z) * k;
      }
      const pos = {
        x: this.playerPos.x + this.playerVel.x * dt,
        z: this.playerPos.z + this.playerVel.z * dt,
      };
      this.map.resolve(pos, PLAYER_R);
      const pj = this.path.project(pos.x, pos.z);
      const probe = {
        x: pos.x,
        z: pos.z,
        r: PLAYER_R,
        s: pj.s,
        lat: this.path.lateral(pos.x, pos.z, pj.s),
        y: this.airY,
        slide: this.slideT > 0,
        dashing: this.dashT > 0,
        invuln: this.invulnT > 0,
      };
      if (this.course) {
        const ev = this.course.resolve(pos, probe);
        if (ev) this.handleCourse(ev);
      }
      this.playerPos.x = pos.x;
      this.playerPos.z = pos.z;
      const proj = this.path.project(this.playerPos.x, this.playerPos.z);
      this.s = Math.max(this.s, proj.s);
      if (this.course) {
        const evs = this.course.update(dt, t, { ...probe, x: pos.x, z: pos.z, s: proj.s });
        evs.forEach((e) => this.handleCourse(e));
      }
      // 轉角：沒滑就自動轉，但衝刺中斷
      const tn = this.turns[0];
      if (tn && this.s > tn.s + 4) {
        if (!tn.ok && this.state === 'play') {
          this.fullT = 0;
          this.popup('轉太慢！', 'bad');
        }
        this.turns.shift();
      }

      // 事件逃脫進度：沿箭頭方向移動的距離
      if (this.state === 'event' && this.escape) {
        const e = this.escape;
        this.eventT += dt;
        // 往箭頭那一側滑一下就逃開（在 swipe() 處理）；時間到就失敗
        if (this.eventT >= e.time) this.resolveEvent(false);
      }
      // 事件觸發
      if (this.state === 'play' && this.schedule.length && this.s >= this.schedule[0].at) {
        const ev = this.schedule.shift()!;
        this.triggerEvent(ev.id, ev.egg);
      }
      const { end } = this.path;
      if (
        this.state === 'play' &&
        (this.course?.open ?? true) &&
        Math.hypot(this.playerPos.x - end.x, this.playerPos.z - end.z) < GOAL_RADIUS
      )
        this.completeStage();
    }
    if (this.state === 'event' && !this.escape) {
      // 彩蛋：自動演出 3.6 秒
      this.eventT += dt;
      this.playerVel.multiplyScalar(Math.exp(-dt * 8));
      if (this.eventT > 3.6) this.resolveEvent(false);
    }
    if (this.state === 'event') {
      if (this.current?.def?.actor === 'crowdWave') {
        const d = this.path.dirNear(this.playerPos.x, this.playerPos.z);
        this.crowd.shove(this.playerPos.x, this.playerPos.z, 25, -d.x, -d.z, dt * 6);
      }
      if (this.current?.egg && this.current.egg.id === 'timeslip') {
        sceneUniforms.flash.value = 0.4 + Math.sin(t * 20) * 0.3;
      }
    } else if (this.state === 'arrive') {
      this.arriveT += dt;
      if (this.goalEntrance) {
        tmp.set(this.goalEntrance.x, 0, this.goalEntrance.z);
        this.playerPos.lerp(tmp, Math.min(1, dt * 2));
      }
      if (this.arriveT > 0.3 && this.arriveT - dt <= 0.3) this.finish(true, null);
    }

    const dashPower = this.dashT > 0 ? 9 : 0;
    this.block +=
      (this.crowd.update(
        dt,
        t,
        { x: this.playerPos.x, z: this.playerPos.z, s: this.s, r: PLAYER_R },
        dashPower,
      ) -
        this.block) *
      Math.min(1, dt * 6);

    this.placePlayer(speed, t, dt);
    this.updateActor(dt, t);
    this.updatePathDots();
    this.updateCamera(dt);
    this.updateHud(dt);
    if (this.beacon) this.beacon.rotation.y = t;
  }

  private updateIdle(dt: number, t: number) {
    this.crowd.update(
      dt,
      t,
      { x: this.playerPos.x, z: this.playerPos.z, s: this.s, r: PLAYER_R },
      0,
    );
    this.placePlayer(0, t, dt);
    this.updateCamera(dt);
  }

  // ───── 角色動作（真實人體工學） ─────
  private airY = 0;

  private airVy = 0;

  private airKind: 'vault' | 'hop' = 'hop';

  private bank = 0;

  private lean = 0;

  private prevSpeed = 0;

  private landT = 0;

  private slipping = false;

  /** 跳躍：vault＝雙手撐拒馬翻越、hop＝跨步跳過水灘／人浪 */
  private jump(kind: 'vault' | 'hop') {
    if (this.airY > 0.05) return;
    this.airKind = kind;
    this.airVy = kind === 'vault' ? 7.5 : 7;
    this.airY = 0.01;
    sound.jump();
  }

  private placePlayer(speed: number, t: number, dt = 1 / 60) {
    const P = this.player;
    const g = P.group;
    // 拋物線：重力 22 m/s²（略大於真實，手感較俐落）
    if (this.airY > 0 || this.airVy > 0) {
      this.airVy -= 22 * dt;
      this.airY = Math.max(0, this.airY + this.airVy * dt);
      if (this.airY === 0) {
        this.airVy = 0;
        this.landT = 0.18;
      }
    }
    this.landT = Math.max(0, this.landT - dt);
    g.position.set(this.playerPos.x, this.airY, this.playerPos.z);

    // 面向：模型正面是 -z
    let turn = 0;
    if (this.playerVel.lengthSq() > 0.2) {
      const target = Math.atan2(-this.playerVel.x, -this.playerVel.z);
      let d = target - g.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      turn = d;
      g.rotation.y += d * Math.min(1, dt * 12);
    }
    const k = Math.min(1, speed / BASE_SPEED);
    // 步頻：走路約 1.8 步/秒，全速跑約 3 步/秒；一個步態週期 = 兩步
    const cadence = speed > 0.3 ? 1.7 + k * 1.4 : 0;
    this.walkPhase += Math.PI * cadence * dt;
    const ph = this.walkPhase;
    const sn = Math.sin(ph);
    const cs = Math.cos(ph);
    const rush = this.dashT > 0;

    // 髖：前後擺幅隨速度變大；膝：擺盪期彎曲、著地期接近伸直
    const hipA = 0.25 + k * (rush ? 0.75 : 0.55);
    const kneeA = 0.3 + k * (rush ? 1.5 : 1.1);
    const kneeOf = (p: number) => -(0.08 + kneeA * Math.max(0, Math.sin(p - 0.9)) ** 1.5);
    // 手：與對側腳同步擺動，跑步時手肘彎 70~100 度
    const armA = 0.2 + k * (rush ? 0.95 : 0.7);
    const elbow = 0.25 + k * (rush ? 1.45 : 1.15);
    let hipL = sn * hipA * (speed > 0.3 ? 1 : 0);
    let hipR = -hipL;
    let kneeL = speed > 0.3 ? kneeOf(ph) : -0.05;
    let kneeR = speed > 0.3 ? kneeOf(ph + Math.PI) : -0.05;
    let shL = -sn * armA * (speed > 0.3 ? 1 : 0);
    let shR = -shL;
    let elL = elbow;
    let elR = elbow;
    let shZ = 0.12;
    // 騰空期：跑步每一步有一次彈起（兩步一週期 → |cos|）
    let bob = speed > 0.3 ? Math.abs(cs) * (0.03 + k * 0.07) : 0;
    // 前傾：速度＋加速度；轉彎時身體往內側倒
    const accel = (speed - this.prevSpeed) / Math.max(dt, 1e-3);
    this.prevSpeed = speed;
    const leanTarget = -(0.04 + k * (rush ? 0.3 : 0.18) + Math.max(0, accel) * 0.012);
    this.lean += (leanTarget - this.lean) * Math.min(1, dt * 8);
    const bankTarget = Math.max(-0.35, Math.min(0.35, -turn * 1.6 * k));
    this.bank += (bankTarget - this.bank) * Math.min(1, dt * 6);
    let rotX = this.lean;
    let rotZ = this.bank;

    if (this.airY > 0.02) {
      if (this.airKind === 'vault') {
        // 翻越：雙手往前下撐、雙腿收起側甩
        hipL = 1.3;
        hipR = 1.0;
        kneeL = -1.6;
        kneeR = -1.3;
        shL = 1.4;
        shR = 1.4;
        elL = 0.1;
        elR = 0.1;
        rotZ = 0.35;
      } else {
        // 跨步跳：前腳伸、後腳彎、雙手張開平衡
        hipL = 0.9;
        hipR = -0.6;
        kneeL = -0.2;
        kneeR = -1.4;
        shL = -0.8;
        shR = 0.9;
        shZ = 0.5;
      }
      bob = 0;
    } else if (this.landT > 0) {
      // 落地緩衝：屈膝
      kneeL = -0.7;
      kneeR = -0.7;
      hipL = 0.45;
      hipR = 0.45;
      bob = -0.12 * (this.landT / 0.18);
    }
    if (this.stunT > 0) {
      // 被撞倒：0~30% 往後倒、躺一下、最後 35% 爬起來
      const kk = 1 - this.stunT / STUN_TIME;
      const fall = kk < 0.3 ? kk / 0.3 : kk < 0.65 ? 1 : 1 - (kk - 0.65) / 0.35;
      rotX = fall * 1.35;
      hipL = fall * 0.9;
      hipR = fall * 0.6;
      kneeL = -fall * 1.2;
      kneeR = -fall * 0.6;
      shL = -fall * 1.8;
      shR = -fall * 1.5;
      shZ = 0.12 + fall * 0.6;
      bob = fall * 0.25;
    } else if (this.slideT > 0 && this.airY <= 0.02) {
      // 滑行：身體後仰貼地、前腳伸直、後腳彎、雙手往後撐（像滑壘）
      const kk = Math.min(1, (SLIDE_TIME - this.slideT) / 0.12, this.slideT / 0.12);
      rotX = 1.15 * kk;
      bob = -0.62 * kk;
      hipL = 1.45 * kk;
      hipR = 0.9 * kk;
      kneeL = -0.15;
      kneeR = -1.5 * kk;
      shL = -0.9 * kk;
      shR = 0.6 * kk;
      elL = 0.3;
      elR = 0.3;
      shZ = 0.5;
    } else if (this.slipping && this.airY <= 0.02) {
      // 踩到啤酒：雙手張開、身體左右晃
      shZ = 1.25;
      shL = 0.2;
      shR = -0.2;
      elL = 0.2;
      elR = 0.2;
      rotZ += Math.sin(t * 9) * 0.22;
      rotX = -0.05;
    } else if (this.state === 'event' && this.escape) {
      // 被纏住：掙扎
      shZ = 0.5 + Math.sin(t * 14) * 0.3;
      rotZ += Math.sin(t * 11) * 0.1;
    }
    P.legs[0].rotation.x = hipL;
    P.legs[1].rotation.x = hipR;
    P.knees[0].rotation.x = kneeL;
    P.knees[1].rotation.x = kneeR;
    P.arms[0].rotation.x = shL;
    P.arms[1].rotation.x = shR;
    P.arms[0].rotation.z = -shZ;
    P.arms[1].rotation.z = shZ;
    P.elbows[0].rotation.x = elL;
    P.elbows[1].rotation.x = elR;
    P.body.position.y = bob;
    P.body.rotation.x = rotX;
    P.body.rotation.z = rotZ;
    // 頭部穩定：抵銷一半軀幹前傾，視線看前方
    P.head.rotation.x = -rotX * 0.5;
    P.head.rotation.z = -rotZ * 0.4;
    this.player.stars.forEach((st, i) => {
      st.rotation.y = t * 3 + i;
      st.position.y = 0.86 + Math.sin(t * 9 + i * 2) * 0.05;
    });
    this.marker.position.set(this.playerPos.x, 0.08, this.playerPos.z);
    this.pin.position.set(
      this.playerPos.x,
      2.9 * PLAYER_SCALE + 0.9 + Math.sin(t * 5) * 0.15,
      this.playerPos.z,
    );
    this.pin.rotation.y = t * 2;
    this.player.group.visible = this.invulnT <= 0 || Math.floor(t * 16) % 2 === 0;

    sceneUniforms.light.value.set(this.playerPos.x, 9, this.playerPos.z);
    this.lampT -= 1 / 60;
    if (this.lampT <= 0) {
      this.lampT = 0.2;
      this.pickLamps();
    }
    sceneUniforms.focus.value.set(this.playerPos.x, 1, this.playerPos.z);
  }

  private updateActor(dt: number, t: number) {
    if (!this.actor) return;
    const ahead = this.path.at(this.s + 20);
    tmp.set(ahead.x, 0, ahead.z);
    this.actor.t += dt;
    this.actor.update(dt, t, this.playerPos, tmp);
  }

  private updateLeaving(dt: number, t: number) {
    for (let i = this.leaving.length - 1; i >= 0; i -= 1) {
      const a = this.leaving[i];
      a.leaveT += dt;
      a.t += dt;
      a.update(dt, t, this.playerPos, tmp);
      if (a.leaveT > 1.8) {
        this.scene.remove(a.root);
        this.leaving.splice(i, 1);
      }
    }
  }

  private updatePathDots() {
    const step = 2.5;
    let n = 0;
    for (let d = this.s + 3; d < this.path.length && n < PATH_DOTS; d += step) {
      const p = this.path.at(d);
      tmp.set(p.x, 0.35 + Math.sin(d * 0.3 + sceneUniforms.time.value * 5) * 0.12, p.z);
      m4.compose(tmp, qq, one);
      this.pathDots.setMatrixAt(n, m4);
      n += 1;
    }
    this.pathDots.count = n;
    this.pathDots.instanceMatrix.needsUpdate = true;
  }

  private snapCamera() {
    if (this.path) {
      const d = this.path.dirNear(this.playerPos.x, this.playerPos.z);
      this.camYaw = Math.atan2(d.x, d.z);
    }
    this.placeCamera(1);
  }

  /** 鏡頭在角色後上方、面向街道前進方向（畫面左右＝路的左右） */
  private placeCamera(k: number) {
    const up = CAM_UP * this.zoom;
    const back = CAM_BACK * this.zoom;
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    // 跑酷鏡頭：在主角正後方偏高，看向前方 12 公尺，主角在畫面下方三分之一
    tmp.set(this.playerPos.x - fx * back, up, this.playerPos.z - fz * back);
    this.camera.position.lerp(tmp, k);
    this.camera.lookAt(
      this.camera.position.x + fx * (back + 12),
      0.4,
      this.camera.position.z + fz * (back + 12),
    );
  }

  private updateCamera(dt: number) {
    if (this.path) {
      const d = this.path.dirNear(this.playerPos.x, this.playerPos.z);
      const target = Math.atan2(d.x, d.z);
      let dy = target - this.camYaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.camYaw += dy * Math.min(1, dt * 3.5);
    }
    this.placeCamera(Math.min(1, dt * 4));
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const a = this.shakeT * 1.6;
      this.camera.position.x += (Math.random() - 0.5) * a;
      this.camera.position.z += (Math.random() - 0.5) * a;
    }
    sceneUniforms.cutRadius.value = 4 + 4 * this.zoom;
  }

  private updateHud(dt: number) {
    this.hudT -= dt;
    if (this.hudT > 0) return;
    this.hudT = 0.1;
    const { end } = this.path;
    tmp.set(end.x, 2, end.z).project(this.camera);
    const visible = Math.abs(tmp.x) < 0.9 && Math.abs(tmp.y) < 0.9 && tmp.z < 1;
    const stage = this.route.stages[this.stageIndex];
    this.events.onHud?.({
      clock: this.clock,
      density: this.block,
      stage: this.stageIndex,
      stages: this.route.stages.length,
      stageName: stage.name,
      street: stage.street,
      progress: Math.min(1, this.s / this.path.length),
      goalAngle: this.screenAngle(end.x, end.z),
      goalVisible: visible,
      goalDist: Math.hypot(end.x - this.playerPos.x, end.z - this.playerPos.z),
      dashReady: Math.min(1, this.fullT / RUSH_TIME),
      escape: this.escape
        ? {
            progress: Math.min(1, this.escape.got / this.escape.need),
            timeLeft: Math.max(0, 1 - this.eventT / this.escape.time),
            angle: this.escape.side * (Math.PI / 2),
          }
        : null,
      combo: this.course?.combo ?? 0,
      pickups: this.course?.pickups ?? 0,
      pickupTotal: this.course?.total ?? 0,
      hits: this.course?.hits ?? 0,
      stageTime: this.playSec - this.stageStart,
      par: this.course?.par ?? 0,
      boss: this.course?.bossHp ?? null,
      lane: this.lane,
      hint:
        this.stageIndex === 0 && this.course
          ? this.course.hintAt(this.s, this.lane, this.course.laneW)
          : null,
      turn:
        this.turns[0] && this.turns[0].s - this.s < 30
          ? {
              side: this.turns[0].side,
              k: Math.max(0, Math.min(1, 1 - (this.turns[0].s - this.s) / 30)),
              ok: !!this.turns[0].ok,
            }
          : null,
    });
  }

  private monitorPerf(dt: number) {
    if (document.hidden || dt > 0.5) return;
    this.perfFrames += 1;
    this.perfTime += dt;
    if (this.perfTime < 2) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfFrames = 0;
    this.perfTime = 0;
    const target = this.settings.fpsCap ? this.settings.fpsCap * 0.8 : 40;
    this.slowWindows = fps < target ? this.slowWindows + 1 : 0;
    if (this.slowWindows >= 2 && degrade(this.settings)) {
      this.slowWindows = 0;
      this.resize();
      this.events.onQualityChange?.(this.settings);
    }
  }

  /** 除錯：直接觸發事件或彩蛋 */
  debugEvent(id: string) {
    if (this.state !== 'play') return;
    const egg = EGGS.find((e) => e.id === id);
    this.triggerEvent(egg ? null : id, egg?.id);
  }

  debugWarp() {
    if (this.state !== 'play') return;
    const end = this.path.at(this.path.length - 6);
    this.playerPos.set(end.x, 0, end.z);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    sound.stopMusic(0.2);
    this.scene.traverse((obj) => {
      const mesh = obj as unknown as {
        geometry?: { dispose: () => void };
        material?: { dispose: () => void };
      };
      mesh.geometry?.dispose();
      mesh.material?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
