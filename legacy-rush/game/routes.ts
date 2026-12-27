import type { Tint } from './dither';

/**
 * 路線與關卡。座標為烘焙地圖座標（公尺，101 為原點，x 東、z 南），
 * 取自 OSM 實際路口位置（見 scripts/bake-map.mjs）。
 */

export type RouteId = 'R02' | 'BL18' | 'BL17' | 'R04' | 'G18' | 'G17';

export interface StageDef {
  name: string;
  /** 路段說明（真實街道） */
  street: string;
  pts: [number, number][];
  /** 人潮密度 0~1 */
  crowd: number;
  /** 人潮寬度（公尺，左右各） */
  width: number;
  /** 本關固定事件（依路線劇情） */
  events?: string[];
}

export interface RouteDef {
  id: RouteId;
  line: string;
  station: string;
  code: string;
  tint: Tint;
  color: string;
  blurb: string;
  /** 難度 1~5 */
  risk: number;
  /** 抵達後進站排隊（分鐘，真實跨年經驗值） */
  queue: number;
  queueNote: string;
  stages: StageDef[];
  /** 地圖裁切範圍 */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const S1_SOUTH: StageDef = {
  name: '101 煙火散場',
  street: '信義路五段・市府路口',
  pts: [
    [-40, 80],
    [-107, 104],
    [-200, 102],
    [-311, 101],
  ],
  crowd: 1,
  width: 20,
};

const S1_NORTH: StageDef = {
  name: '101 煙火散場',
  street: '松智路・松壽路',
  pts: [
    [70, -30],
    [98, -90],
    [98, -212],
  ],
  crowd: 1,
  width: 18,
};

function boundsOf(stages: StageDef[]) {
  const xs = stages.flatMap((s) => s.pts.map((p) => p[0])).concat([0]);
  const zs = stages.flatMap((s) => s.pts.map((p) => p[1])).concat([0]);
  return {
    minX: Math.min(...xs) - 200,
    maxX: Math.max(...xs) + 200,
    minZ: Math.min(...zs) - 200,
    maxZ: Math.max(...zs) + 200,
  };
}

const defs: Omit<RouteDef, 'bounds'>[] = [
  {
    id: 'R02',
    line: '紅線',
    station: '象山',
    code: 'R02',
    tint: 'red',
    color: '#e3002c',
    blurb: '最近，但路很暗 👻',
    risk: 4,
    queue: 12,
    queueNote: '排到信義路',
    stages: [
      {
        name: '信義路人潮瀑布',
        street: '信義路五段（松智路→松仁路）',
        pts: [
          [96, 108],
          [200, 112],
          [300, 116],
          [383, 118],
        ],
        crowd: 1,
        width: 20,
      },
      {
        name: '象山公園暗路',
        street: '象山公園・信義路五段150巷',
        pts: [
          [430, 125],
          [500, 175],
          [560, 230],
          [640, 215],
          [626, 140],
          [626, 114],
        ],
        crowd: 0.45,
        width: 14,
        events: ['ghost'],
      },
    ],
  },
  {
    id: 'BL18',
    line: '藍線',
    station: '市政府',
    code: 'BL18',
    tint: 'blue',
    color: '#0070bd',
    blurb: '直直走，人最多',
    risk: 3,
    queue: 18,
    queueNote: '分批放行',
    stages: [
      S1_NORTH,
      {
        name: '信義商圈百貨街',
        street: '松智路（松壽路→松高路）',
        pts: [
          [100, -300],
          [104, -420],
          [110, -540],
        ],
        crowd: 0.9,
        width: 18,
      },
      {
        name: '市府廣場最後衝刺',
        street: '松高路・市府路・忠孝東路五段',
        pts: [
          [110, -585],
          [150, -680],
          [230, -735],
          [258, -750],
        ],
        crowd: 0.95,
        width: 16,
        events: ['police'],
      },
    ],
  },
  {
    id: 'BL17',
    line: '藍線',
    station: '國父紀念館',
    code: 'BL17',
    tint: 'blue',
    color: '#0070bd',
    blurb: '穿公園，鴿子多 🐦',
    risk: 2,
    queue: 8,
    queueNote: '人少一點',
    stages: [
      S1_SOUTH,
      {
        name: '逸仙路小巷',
        street: '逸仙路（信義路→仁愛路）',
        pts: [
          [-300, -120],
          [-296, -260],
          [-298, -419],
        ],
        crowd: 0.55,
        width: 12,
      },
      {
        name: '國父紀念館公園',
        street: '國父紀念館・光復南路',
        pts: [
          [-310, -470],
          [-380, -530],
          [-480, -610],
          [-560, -700],
          [-610, -760],
          [-610, -790],
        ],
        crowd: 0.5,
        width: 22,
        events: ['pigeons'],
      },
    ],
  },
  {
    id: 'R04',
    line: '紅線',
    station: '信義安和',
    code: 'R04',
    tint: 'red',
    color: '#e3002c',
    blurb: '往西，拉麵誘惑 🍜',
    risk: 2,
    queue: 5,
    queueNote: '很空曠',
    stages: [
      S1_SOUTH,
      {
        name: '基隆路大路口',
        street: '信義路・基隆路（信義快速道路）',
        pts: [
          [-380, 98],
          [-480, 95],
          [-600, 90],
          [-700, 88],
        ],
        crowd: 0.7,
        width: 18,
        events: ['police'],
      },
      {
        name: '信義路四段宵夜街',
        street: '信義路四段（光復南路→安和路）',
        pts: [
          [-760, 88],
          [-900, 89],
          [-1020, 92],
          [-1111, 100],
        ],
        crowd: 0.4,
        width: 14,
        events: ['ramen'],
      },
    ],
  },
  {
    id: 'G18',
    line: '綠線',
    station: '南京三民',
    code: 'G18',
    tint: 'green',
    color: '#008659',
    blurb: '免費搭，約 20 分',
    risk: 2,
    queue: 2,
    queueNote: '免排隊',
    stages: [
      S1_NORTH,
      {
        name: '市府轉角',
        street: '松智路→忠孝東路・基隆路口',
        pts: [
          [100, -330],
          [110, -569],
          [60, -700],
          [11, -789],
        ],
        crowd: 0.85,
        width: 16,
      },
      {
        name: '基隆路斜斜走',
        street: '基隆路一段（忠孝→東興路）',
        pts: [
          [104, -960],
          [150, -1050],
          [237, -1245],
          [262, -1301],
        ],
        crowd: 0.4,
        width: 14,
      },
      {
        name: '東興路夜市誘惑',
        street: '東興路→南京東路五段',
        pts: [
          [200, -1420],
          [134, -1575],
          [105, -1659],
          [93, -1780],
          [93, -1895],
          [12, -1910],
        ],
        crowd: 0.3,
        width: 12,
        events: ['bubbletea'],
      },
    ],
  },
  {
    id: 'G17',
    line: '綠線',
    station: '台北小巨蛋',
    code: 'G17',
    tint: 'green',
    color: '#008659',
    blurb: '最遠，但最空',
    risk: 1,
    queue: 1,
    queueNote: '空蕩蕩',
    stages: [
      S1_SOUTH,
      {
        name: '光復南路北上',
        street: '光復南路（仁愛路→忠孝東路）',
        pts: [
          [-700, -431],
          [-697, -600],
          [-691, -824],
        ],
        crowd: 0.6,
        width: 16,
      },
      {
        name: '光復北路長征',
        street: '光復北路（市民大道→八德路）',
        pts: [
          [-683, -1243],
          [-676, -1400],
          [-665, -1573],
        ],
        crowd: 0.3,
        width: 14,
      },
      {
        name: '南京東路小巨蛋',
        street: '南京東路四段（光復北路→小巨蛋）',
        pts: [
          [-669, -1936],
          [-800, -1937],
          [-1000, -1938],
          [-1149, -1939],
        ],
        crowd: 0.25,
        width: 14,
      },
    ],
  },
];

export const ROUTES: RouteDef[] = defs.map((d) => ({ ...d, bounds: boundsOf(d.stages) }));

export function routeById(id: string | undefined | null) {
  return ROUTES.find((r) => r.id === id) ?? null;
}

/** 關卡之間的移動方式（依真實距離換算分鐘） */
export interface TransitOption {
  id: 'crowd' | 'alley' | 'bike' | 'wait' | 'taxi';
  label: string;
  desc: string;
  /** 顯示用分鐘（賭運氣的選項顯示範圍） */
  minutesLabel: string;
  /** 實際結算（含隨機） */
  roll: () => { minutes: number; note: string };
  /** 下一關效果 */
  effect?: 'extraEvent' | 'lessCrowd';
}

const DIST_TO_101 = (x: number, z: number) => Math.hypot(x, z);

export function transitOptions(from: [number, number], to: [number, number]): TransitOption[] {
  const D = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const nearTower = DIST_TO_101((from[0] + to[0]) / 2, (from[1] + to[1]) / 2) < 650;
  const vCrowd = nearTower ? 34 : 58; // 公尺／分鐘：跨年人潮中步行
  const vFree = 75;
  const walk = D / vCrowd;
  const round = (m: number) => Math.max(0.5, Math.round(m * 2) / 2);
  const opts: TransitOption[] = [
    {
      id: 'crowd',
      label: '🚶 跟人潮走',
      desc: `${Math.round(D)} m`,
      minutesLabel: `+${round(walk)} 分`,
      roll: () => ({ minutes: round(walk), note: '慢慢走到了' }),
    },
    {
      id: 'alley',
      label: '🏃 鑽小巷',
      desc: '快，但有驚喜',
      minutesLabel: `+${round((D * 0.85) / vFree)} 分`,
      roll: () => ({ minutes: round((D * 0.85) / vFree), note: '抄到近路！' }),
      effect: 'extraEvent',
    },
  ];
  if (D > 220) {
    const ride = round(D / 210 + 1.5);
    opts.push({
      id: 'bike',
      label: '🚲 搶單車',
      desc: '一半機率搶到',
      minutesLabel: `+${ride} 或 +${round(walk + 3)} 分`,
      roll: () =>
        Math.random() < 0.55
          ? { minutes: ride, note: '搶到了！' }
          : { minutes: round(walk + 3), note: '沒車了…' },
    });
  }
  opts.push({
    id: 'wait',
    label: '☕ 等人散',
    desc: '下關人少一半',
    minutesLabel: `+${round(D / vFree + 6)} 分`,
    roll: () => ({ minutes: round(D / vFree + 6), note: '人變少了' }),
    effect: 'lessCrowd',
  });
  if (D > 500) {
    opts.push({
      id: 'taxi',
      label: '🚕 叫計程車',
      desc: '賭一把？',
      minutesLabel: `+${round(D / 400 + 2)} ~ +${round(walk + 10)} 分`,
      roll: () =>
        Math.random() < 0.25
          ? { minutes: round(D / 400 + 2), note: '司機神走位！' }
          : { minutes: round(walk + 10), note: '塞爆了…' },
    });
  }
  return opts;
}
