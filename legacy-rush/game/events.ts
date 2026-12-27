import type { RouteId } from './routes';

export type ActorKind =
  | 'shiba'
  | 'pigeons'
  | 'bear'
  | 'cat'
  | 'rat'
  | 'ghost'
  | 'drunk'
  | 'ufo'
  | 'damper'
  | 'selfie'
  | 'police'
  | 'stall'
  | 'crowdWave'
  | 'confetti'
  | 'friends'
  | 'phone'
  | 'fans'
  | 'clock';

export type Swipe = 'left' | 'right' | 'up' | 'down';

export type Gesture =
  | { type: 'tap'; count: number; time: number }
  | { type: 'swipe'; seq: Swipe[]; time: number }
  | { type: 'hold'; time: number; limit: number }
  | { type: 'shake'; count: number; time: number }
  | { type: 'circle'; turns: number; time: number }
  | { type: 'pinch'; time: number }
  | { type: 'tilt'; dir: 'left' | 'right'; time: number }
  | { type: 'still'; time: number }
  | { type: 'target'; count: number; time: number };

export type EndingId = 'battery' | 'pushback' | 'ktv' | 'ghost';
export type EggId = 'damper' | 'timeslip' | 'ufo' | 'celebrity';

export interface Outcome {
  text: string;
  /** 罰時或獎勵（負數＝省時間），分鐘 */
  minutes: number;
  /** 失敗時直接結束遊戲（回不了家） */
  fatal?: EndingId;
  /** 失敗時有機率才致命 */
  fatalChance?: number;
}

export type EscapeDir = 'forward' | 'left' | 'right' | 'back';

export interface GameEventDef {
  id: string;
  title: string;
  text: string;
  actor: ActorKind;
  gesture: Gesture;
  hint: string;
  success: Outcome;
  fail: Outcome;
  routes?: RouteId[];
  weight: number;
  /** 只當作劇情固定事件，不進隨機池 */
  scripted?: boolean;
  /** 逃脫方向（相對行進方向）；所有事件都只用「拖曳往箭頭方向跑」這一種操作 */
  escape?: EscapeDir;
}

export const EVENTS: GameEventDef[] = [
  {
    id: 'selfie',
    title: '自拍棒森林',
    text: '🤳 自拍棒擋路！',
    actor: 'selfie',
    gesture: { type: 'swipe', seq: ['left', 'right', 'left', 'right'], time: 4 },
    hint: '照箭頭方向快速滑動',
    success: { text: '閃過了！', minutes: 0 },
    fail: { text: '被敲到頭', minutes: 2 },
    weight: 10,
  },
  {
    id: 'drunk',
    title: '醉漢要抱抱',
    text: '🍺 阿伯撲過來！',
    actor: 'drunk',
    gesture: { type: 'tap', count: 16, time: 3.5 },
    hint: '狂點畫面掙脫！',
    success: { text: '甩開了！', minutes: 0 },
    fail: { text: '聽他講古', minutes: 3 },
    weight: 10,
  },
  {
    id: 'shiba',
    title: '柴犬撲倒',
    text: '🐕 柴犬要摸摸',
    actor: 'shiba',
    gesture: { type: 'circle', turns: 3, time: 5 },
    hint: '畫圈圈摸頭 ×3',
    success: { text: '帶你抄捷徑！', minutes: -1.5 },
    fail: { text: '鞋帶被咬住', minutes: 2 },
    weight: 8,
  },
  {
    id: 'pigeons',
    title: '鴿子搶雞排',
    text: '🐦 鴿群來了！',
    actor: 'pigeons',
    gesture: { type: 'hold', time: 2.5, limit: 4.5 },
    hint: '按住護住雞排 2.5 秒',
    success: { text: '雞排保住！', minutes: 0 },
    fail: { text: '雞排沒了', minutes: 1.5 },
    weight: 7,
  },
  {
    id: 'photo',
    title: '幫拍合照',
    text: '📸 幫我們拍一張？',
    actor: 'friends',
    gesture: { type: 'shake', count: 12, time: 4 },
    hint: '搖手機假裝訊號不好溜走！',
    success: { text: '溜走了！', minutes: 0 },
    fail: { text: '拍了 47 張', minutes: 3 },
    weight: 7,
  },
  {
    id: 'confetti',
    title: '紙花風暴',
    text: '🎊 紙花糊臉！',
    actor: 'confetti',
    gesture: { type: 'pinch', time: 4 },
    hint: '雙指撐開（或往上滑）撥開紙屑',
    success: { text: '撥開了！', minutes: 0 },
    fail: { text: '繞了遠路', minutes: 1.5 },
    weight: 6,
  },
  {
    id: 'rat',
    title: '捷運鼠帶路',
    text: '🐀 牠知道近路！',
    actor: 'rat',
    gesture: { type: 'target', count: 3, time: 5 },
    hint: '點到牠 3 次！',
    success: { text: '抄近路！', minutes: -2 },
    fail: { text: '牠溜走了', minutes: 0 },
    weight: 6,
  },
  {
    id: 'bear',
    title: '黑熊寶寶',
    text: '🐻 黑熊擋路！',
    actor: 'bear',
    gesture: { type: 'still', time: 3 },
    hint: '不要動！放開手指裝死 3 秒',
    success: { text: '繞過去了！', minutes: 0 },
    fail: { text: '被追著跑', minutes: 2 },
    weight: 4,
    routes: ['R02', 'BL18', 'G18'],
  },
  {
    id: 'cat',
    title: '黑貓擋路',
    text: '🐈‍⬛ 貓大人坐路中',
    actor: 'cat',
    gesture: { type: 'tilt', dir: 'left', time: 4 },
    hint: '手機往左傾（或往左滑）繞過牠',
    success: { text: '恭敬繞過', minutes: 0 },
    fail: { text: '繞一大圈', minutes: 2 },
    weight: 5,
  },
  {
    id: 'police',
    title: '警察管制',
    text: '👮 這邊不能過！',
    actor: 'police',
    gesture: { type: 'swipe', seq: ['right', 'up', 'right'], time: 3.5 },
    hint: '照警察指揮的方向滑',
    success: { text: '順利通過！', minutes: 0 },
    fail: { text: '被擋回去', minutes: 4 },
    weight: 6,
  },
  {
    id: 'wave',
    title: '人潮巨浪',
    text: '🌊 人潮湧來！',
    actor: 'crowdWave',
    gesture: { type: 'swipe', seq: ['up', 'up', 'up', 'up', 'up'], time: 3 },
    hint: '一直往上滑，逆流站穩！',
    success: { text: '站穩了！', minutes: 0 },
    fail: {
      text: '被推回去…',
      minutes: 5,
      fatal: 'pushback',
      fatalChance: 0.35,
    },
    weight: 5,
  },
  {
    id: 'ktv',
    title: '續攤邀約',
    text: '🎤 走啦唱歌！',
    actor: 'friends',
    gesture: { type: 'swipe', seq: ['left', 'left', 'left'], time: 3 },
    hint: '往左滑三次＝堅定拒絕',
    success: { text: '成功拒絕！', minutes: 0.5 },
    fail: { text: '被架去 KTV', minutes: 0, fatal: 'ktv' },
    weight: 3,
  },
  {
    id: 'battery',
    title: '手機 1%',
    text: '🔋 快沒電了！',
    actor: 'phone',
    gesture: { type: 'tap', count: 22, time: 4 },
    hint: '在沒電前狂點打字傳訊息！',
    success: { text: '充到電了！', minutes: 1 },
    fail: { text: '手機黑屏…', minutes: 0, fatal: 'battery' },
    weight: 3,
  },
  {
    id: 'ghost',
    title: '白衣女子',
    text: '👻 別回頭…',
    actor: 'ghost',
    gesture: { type: 'still', time: 4 },
    hint: '千萬不要回頭！手指放開，靜止 4 秒',
    success: { text: '她消失了', minutes: 0 },
    fail: { text: '你回頭了…', minutes: 0, fatal: 'ghost' },
    weight: 2,
    routes: ['R02'],
  },
  {
    id: 'bubbletea',
    title: '珍奶誘惑',
    text: '🧋 買一送一！',
    actor: 'stall',
    gesture: { type: 'hold', time: 2, limit: 3.5 },
    hint: '按住忍住 2 秒……然後放開',
    success: { text: '忍住了！', minutes: 0 },
    fail: { text: '排了 3 分鐘', minutes: 3 },
    weight: 4,
    routes: ['G18', 'G17'],
  },
  {
    id: 'ramen',
    title: '拉麵香',
    text: '🍜 好香啊…',
    actor: 'stall',
    gesture: { type: 'shake', count: 10, time: 3.5 },
    hint: '用力搖手機讓自己清醒！',
    success: { text: '忍住了！', minutes: 0 },
    fail: { text: '吃了一碗', minutes: 6 },
    weight: 4,
    routes: ['R04', 'BL17'],
  },
  {
    id: 'proposal',
    title: '街頭求婚',
    text: '💍 有人在求婚！',
    actor: 'friends',
    gesture: { type: 'tap', count: 10, time: 3 },
    hint: '跟著節奏拍手！',
    success: { text: '大家讓路！', minutes: -0.5 },
    fail: { text: '冷場了…', minutes: 1.5 },
    weight: 5,
  },
];

export interface EndingDef {
  id: EndingId | EggId;
  title: string;
  text: string;
  /** 極稀有彩蛋：史上最倒霉 ★5 */
  unlucky?: boolean;
}

/**
 * 統一操作：每個事件都是「往箭頭那側左右拖住」，拖住累積 need 秒就逃脫。
 * [方向, 提示, 需要秒數, 時限（秒）]
 */
const ESCAPE: Record<string, [EscapeDir, string, number, number]> = {
  selfie: ['left', '往左閃', 1, 4],
  drunk: ['right', '往右閃', 1, 4],
  shiba: ['right', '往右繞', 1, 4],
  pigeons: ['right', '往右跑', 1, 4],
  photo: ['left', '往左溜', 1, 4],
  confetti: ['left', '往左躲', 1, 4],
  rat: ['right', '往右跟', 1, 4],
  bear: ['left', '往左繞', 1.2, 4],
  cat: ['right', '往右繞', 1, 4],
  police: ['right', '往右走', 1, 4],
  wave: ['left', '往左貼牆', 1.2, 3.5],
  ktv: ['right', '往右逃', 1.2, 3.5],
  battery: ['left', '往左衝', 1.2, 4],
  ghost: ['right', '別回頭！往右', 1.4, 4],
  bubbletea: ['left', '往左走', 1, 4],
  ramen: ['right', '往右走', 1, 4],
  proposal: ['left', '往左讓', 1, 4],
};

export function escapeOf(e: GameEventDef) {
  const x = ESCAPE[e.id] ?? ['right', '往右閃', 1, 4];
  return { dir: x[0], hint: x[1], need: x[2], time: x[3] };
}

export const ENDINGS: Record<EndingId | EggId, EndingDef> = {
  battery: { id: 'battery', title: '手機沒電', text: '坐到天亮…' },
  pushback: {
    id: 'pushback',
    title: '被推回 101',
    text: '等明年煙火',
  },
  ktv: { id: 'ktv', title: '被拉去續攤', text: '唱到天亮 🎤' },
  ghost: {
    id: 'ghost',
    title: '被帶上象山',
    text: '看了日出…',
  },
  damper: {
    id: 'damper',
    title: '阻尼球綁架',
    text: '回 87 樓了',
    unlucky: true,
  },
  timeslip: {
    id: 'timeslip',
    title: '時空穿越',
    text: '回到 23:59',
    unlucky: true,
  },
  ufo: {
    id: 'ufo',
    title: '外星人綁架',
    text: '光束選中你 🛸',
    unlucky: true,
  },
  celebrity: {
    id: 'celebrity',
    title: '被認成歌手',
    text: '簽名到天亮',
    unlucky: true,
  },
};

export const EGGS: { id: EggId; actor: ActorKind; title: string; text: string }[] = [
  { id: 'damper', actor: 'damper', title: '轟隆隆', text: '金球滾下來！' },
  { id: 'timeslip', actor: 'clock', title: '時鐘倒轉', text: '時間回去了？' },
  { id: 'ufo', actor: 'ufo', title: '101 頂端有光', text: '是幽浮！🛸' },
  { id: 'celebrity', actor: 'fans', title: '是他！', text: '粉絲衝過來！' },
];

/** 每場觸發極稀有彩蛋的機率 */
export const EGG_CHANCE = 0.012;

export function pickEvent(route: RouteId, exclude: Set<string>) {
  const pool = EVENTS.filter(
    (e) => !e.scripted && !exclude.has(e.id) && (!e.routes || e.routes.includes(route)),
  );
  const total = pool.reduce((a, e) => a + e.weight, 0);
  let r = Math.random() * total;
  return (
    pool.find((e) => {
      r -= e.weight;
      return r <= 0;
    }) ?? pool[0]
  );
}

export function eventById(id: string) {
  return EVENTS.find((e) => e.id === id) ?? null;
}
