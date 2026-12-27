import { locale } from 'src/i18n';
import type { Bazi } from './bazi';
import type { Element } from './ganzhi';
import { STAR_INFO } from './texts';
import { LUCUN, yearFortune, type Chart, type YearFortune } from './ziwei';

const PERSONA: Record<string, string> = {
  紫微: '公司隱藏版董事長',
  天機: '腦洞大到會漏風',
  太陽: '人形行動暖暖包',
  武曲: '存錢筒成精',
  天同: '躺著也會贏的人',
  廉貞: '走路自帶BGM',
  天府: '行走的小金庫',
  太陰: '深夜文青本人',
  貪狼: '揪團界扛霸子',
  巨門: '吵架從沒輸過',
  天相: '人間調解委員會',
  天梁: '朋友圈的阿嬤',
  七殺: '說走就走戰神',
  破軍: '砍掉重練大師',
};

const JOB: Record<string, { job: string; ai: number; quip: string }> = {
  紫微: { job: 'AI 團隊主管', ai: 18, quip: 'AI 要聽你指揮' },
  天機: { job: '提示詞工程師', ai: 35, quip: '跟 AI 吵架領薪水' },
  太陽: { job: '業務', ai: 22, quip: 'AI 學不會你的熱情' },
  武曲: { job: '理財顧問', ai: 48, quip: 'AI 算得快，你收得到錢' },
  天同: { job: '療癒系照護師', ai: 12, quip: 'AI 抱不了人' },
  廉貞: { job: '品牌行銷', ai: 41, quip: 'AI 寫文案，你負責爆紅' },
  天府: { job: '會計／財務', ai: 63, quip: '記帳 AI 已在你背後' },
  太陰: { job: '設計／文字創作', ai: 46, quip: 'AI 畫得快，品味你贏' },
  貪狼: { job: '活動企劃／網紅', ai: 27, quip: 'AI 不會跑攤喝酒' },
  巨門: { job: '律師', ai: 38, quip: 'AI 辯不過你' },
  天相: { job: '專案經理', ai: 40, quip: 'AI 排不完你的進度' },
  天梁: { job: '醫護／社工', ai: 10, quip: 'AI 不敢跟你搶' },
  七殺: { job: '創業當老闆', ai: 15, quip: 'AI 是你的員工' },
  破軍: { job: '工程師／技術職人', ai: 33, quip: '你會修 AI 修不了的' },
};
const JOB_COMBO: Record<
  string,
  { job: string; ai: number; quip: string; en: string; enQuip: string }
> = {
  太陽巨門: {
    job: '公職／律師',
    ai: 30,
    quip: 'AI 辯不過你',
    en: 'Public service / lawyer',
    enQuip: "AI can't win your case",
  },
  天機天梁: {
    job: '老師',
    ai: 32,
    quip: 'AI 管不動全班',
    en: 'Teacher',
    enQuip: "AI can't run a classroom",
  },
  太陽天梁: {
    job: '醫生',
    ai: 18,
    quip: '國考加持，AI 讓路',
    en: 'Doctor',
    enQuip: 'Exam-proof, AI steps aside',
  },
  天同天梁: {
    job: '公職／社工',
    ai: 15,
    quip: 'AI 沒有你的溫度',
    en: 'Public service / social work',
    enQuip: 'AI lacks your warmth',
  },
  天機太陰: {
    job: '數據分析',
    ai: 45,
    quip: 'AI 是你的計算機',
    en: 'Data analyst',
    enQuip: 'AI is your calculator',
  },
  天同太陰: {
    job: '餐飲',
    ai: 30,
    quip: 'AI 吃不出好味道',
    en: 'Food & drinks',
    enQuip: "AI can't taste",
  },
  天同巨門: {
    job: '諮商／客服主管',
    ai: 40,
    quip: 'AI 不會真的聽你說',
    en: 'Counselor / support lead',
    enQuip: "AI doesn't really listen",
  },
  武曲天相: {
    job: '金融業',
    ai: 50,
    quip: 'AI 算錢，你管錢',
    en: 'Finance',
    enQuip: 'AI counts, you manage',
  },
  武曲貪狼: {
    job: '業務經營',
    ai: 25,
    quip: 'AI 不會喝到簽約',
    en: 'Sales & business',
    enQuip: "AI can't close over drinks",
  },
  紫微天相: {
    job: '公部門主管',
    ai: 20,
    quip: 'AI 要等你蓋章',
    en: 'Public-sector manager',
    enQuip: 'AI waits for your stamp',
  },
  廉貞天相: {
    job: '公務員／行政',
    ai: 22,
    quip: 'AI 跑不完公文流程',
    en: 'Civil servant / admin',
    enQuip: "AI can't survive the red tape",
  },
};
const JOB_EMPTY = { job: '斜槓自由業', ai: 30, quip: 'AI 追不上你換跑道' };

function aiLevel(v: number, en: boolean) {
  if (v >= 60)
    return en
      ? { key: 'hi', level: 'Danger', shock: '2027: learn to boss AI around' }
      : { key: 'hi', level: '高危', shock: '2027 先學會使喚 AI' };
  if (v >= 35)
    return en
      ? { key: 'mid', level: 'Watch', shock: '2027: AI is your new coworker' }
      : { key: 'mid', level: '注意', shock: '2027 AI 是你新同事' };
  return en
    ? { key: 'lo', level: 'Safe', shock: "2027: AI can't beat you" }
    : { key: 'lo', level: '安全', shock: '2027 AI 打不過你' };
}

const PERSONA_EN: Record<string, string> = {
  紫微: 'Secret CEO energy',
  天機: 'Big brain, leaky',
  太陽: 'Human hand warmer',
  武曲: 'Piggy bank come alive',
  天同: 'Wins while napping',
  廉貞: 'Walks with own BGM',
  天府: 'Walking mini vault',
  太陰: 'Midnight poet',
  貪狼: 'Party boss',
  巨門: 'Never lost an argument',
  天相: 'Office peacemaker',
  天梁: "Friend group's grandma",
  七殺: 'Spontaneous warrior',
  破軍: 'Delete-and-rebuild master',
};
const JOB_EN: Record<string, { job: string; quip: string }> = {
  紫微: { job: 'AI team lead', quip: 'AI takes your orders' },
  天機: { job: 'Prompt engineer', quip: 'Paid to argue with AI' },
  太陽: { job: 'Sales', quip: "AI can't fake your vibe" },
  武曲: { job: 'Financial advisor', quip: 'AI counts, you close' },
  天同: { job: 'Care worker', quip: "AI can't give hugs" },
  廉貞: { job: 'Brand marketer', quip: 'AI writes, you go viral' },
  天府: { job: 'Accountant', quip: 'Bookkeeping AI is behind you' },
  太陰: { job: 'Designer / writer', quip: 'AI is fast, your taste wins' },
  貪狼: { job: 'Event planner / influencer', quip: "AI can't party" },
  巨門: { job: 'Lawyer', quip: "AI can't win your case" },
  天相: { job: 'Project manager', quip: "AI can't herd the team" },
  天梁: { job: 'Nurse / social worker', quip: "AI won't dare" },
  七殺: { job: 'Founder', quip: 'AI is your intern' },
  破軍: { job: 'Engineer / craftsperson', quip: "You fix what AI can't" },
};
const RARITY: Record<string, string> = {
  上上籤: 'SSR',
  上籤: 'SR',
  中上籤: 'R+',
  中籤: 'R',
  下籤: 'N',
};

const AREAS: { palace: string; zh: string; en: string }[] = [
  { palace: '命宮', zh: '命宮', en: 'Self' },
  { palace: '財帛', zh: '賺錢', en: 'Income' },
  { palace: '田宅', zh: '存錢', en: 'Savings' },
  { palace: '官祿', zh: '工作', en: 'Work' },
  { palace: '夫妻', zh: '感情', en: 'Love' },
  { palace: '疾厄', zh: '健康', en: 'Health' },
  { palace: '福德', zh: '心情', en: 'Mood' },
  { palace: '交友', zh: '人緣', en: 'Friends' },
  { palace: '父母', zh: '父母', en: 'Parents' },
  { palace: '兄弟', zh: '兄妹', en: 'Siblings' },
  { palace: '子女', zh: '子女', en: 'Kids' },
  { palace: '遷移', zh: '交通', en: 'Travel' },
];
export type AreaRate = 'good' | 'ok' | 'bad';
const AREA_TEXT: Record<string, Record<AreaRate, [string, string]>> = {
  命宮: {
    good: ['整年走路有風', 'Main character'],
    ok: ['穩穩做自己', 'Steady you'],
    bad: ['先顧好自己', 'Self-care first'],
  },
  財帛: {
    good: ['財神親自上門', 'Money god visits'],
    ok: ['收入穩穩來', 'Steady income'],
    bad: ['賺錢先求穩', 'Earn it slow'],
  },
  田宅: {
    good: ['存款越滾越多', 'Savings snowball'],
    ok: ['存一點是一點', 'Save bit by bit'],
    bad: ['錢包有破洞', 'Wallet has a hole'],
  },
  官祿: {
    good: ['升職加薪有望', 'Raise ahead'],
    ok: ['穩穩做不出錯', 'Steady going'],
    bad: ['鍋子別亂背', 'Dodge blame'],
  },
  夫妻: {
    good: ['甜到螞蟻搬家', 'Sugar overload'],
    ok: ['平淡就是幸福', 'Calm is bliss'],
    bad: ['多陪伴少冷戰', 'Be there more'],
  },
  夫妻單身: {
    good: ['桃花排隊等你', 'Admirers in line'],
    ok: ['隨緣也很自在', 'Single and chill'],
    bad: ['積極主動尋找', 'Go out and look'],
  },
  疾厄: {
    good: ['精神超充足', 'Fully charged'],
    ok: ['早睡就沒事', 'Sleep early'],
    bad: ['肝要好好養', 'Rest more'],
  },
  福德: {
    good: ['每天都很快樂', 'Happy all year'],
    ok: ['開心就好', 'Just be happy'],
    bad: ['別想太多', "Don't overthink"],
  },
  交友: {
    good: ['貴人自己上門', 'Allies show up'],
    ok: ['好友重質不重量', 'Few but true'],
    bad: ['小心豬隊友', 'Mind fake allies'],
  },
  父母: {
    good: ['爸媽是靠山', 'They got you'],
    ok: ['多打通電話', 'Call home'],
    bad: ['少頂嘴多回家', 'Visit home'],
  },
  兄弟: {
    good: ['手足會挺你', 'They back you'],
    ok: ['各忙各的', 'Busy apart'],
    bad: ['借錢先三思', 'No loans'],
  },
  子女: {
    good: ['晚輩帶好運', 'Lucky kids'],
    ok: ['順其自然', 'Go with it'],
    bad: ['多點耐心', 'Be patient'],
  },
  遷移: {
    good: ['出門一路綠燈', 'Green lights'],
    ok: ['照規矩就好', 'Play it safe'],
    bad: ['騎車慢一點', 'Ride slower'],
  },
};

const COLOR: Record<Element, { name: string; en: string; hex: string }> = {
  木: { name: '綠色', en: 'Green', hex: '#5ee08a' },
  火: { name: '紅色', en: 'Red', hex: '#ff5a5a' },
  土: { name: '棕色', en: 'Brown', hex: '#a8703c' },
  金: { name: '白色', en: 'White', hex: '#ffffff' },
  水: { name: '藍色', en: 'Blue', hex: '#5ab8ff' },
};
const USE: Record<Element, { dir: string; decor: string; food: string }> = {
  木: { dir: '東方', decor: '綠色盆栽', food: '芭樂' },
  火: { dir: '南方', decor: '紅色燈籠', food: '紅豆餅' },
  土: { dir: '西南方', decor: '陶瓷擺件', food: '地瓜球' },
  金: { dir: '西方', decor: '白色珍珠', food: '豆腐' },
  水: { dir: '北方', decor: '小魚缸', food: '黑糖珍奶' },
};
const USE_EN: Record<Element, { dir: string; decor: string; food: string }> = {
  木: { dir: 'East', decor: 'Green plant', food: 'Guava' },
  火: { dir: 'South', decor: 'Red lantern', food: 'Red bean cake' },
  土: { dir: 'Southwest', decor: 'Ceramic charm', food: 'Sweet potato balls' },
  金: { dir: 'West', decor: 'White pearl', food: 'Tofu' },
  水: { dir: 'North', decor: 'Tiny fish tank', food: 'Brown sugar boba' },
};

export type JobCat =
  | 'civil'
  | 'sales'
  | 'tech'
  | 'creative'
  | 'care'
  | 'finance'
  | 'boss'
  | 'law'
  | 'manage';
export type Outfit =
  | JobCat
  | 'free'
  | 'farmer'
  | 'firefighter'
  | 'police'
  | 'soldier'
  | 'fisher'
  | 'florist'
  | 'director'
  | 'preschool'
  | 'courier'
  | 'photographer'
  | 'ecologist'
  | 'lecturer'
  | 'reporter'
  | 'teacher'
  | 'performer'
  | 'host'
  | 'chef'
  | 'diplomat'
  | 'politician'
  | 'luxury'
  | 'realtor'
  | 'biotech'
  | 'chemist'
  | 'mechdesign'
  | 'architect'
  | 'marketer'
  | 'writer'
  | 'counselor'
  | 'builder'
  | 'scrivener'
  | 'insurer'
  | 'advisor'
  | 'actuary'
  | 'trader'
  | 'accountant'
  | 'chip'
  | 'interior'
  | 'salesrep';
const JOB_OUTFIT: Record<string, Outfit> = {
  農夫: 'farmer',
  消防員: 'firefighter',
  警察: 'police',
  軍人: 'soldier',
  漁夫: 'fisher',
  '花藝／植栽店': 'florist',
  導演: 'director',
  幼教老師: 'preschool',
  物流貿易: 'courier',
  攝影師: 'photographer',
  生態調查員: 'ecologist',
  講師: 'lecturer',
  記者: 'reporter',
  老師: 'teacher',
  '演員／歌手': 'performer',
  主持人: 'host',
  餐飲: 'chef',
  外交官: 'diplomat',
  政治家: 'politician',
  精品銷售: 'luxury',
  不動產經紀: 'realtor',
  生科研究人員: 'biotech',
  '化工／環境工程師': 'chemist',
  機構設計師: 'mechdesign',
  建築師: 'architect',
  品牌行銷: 'marketer',
  作家: 'writer',
  '諮商／客服主管': 'counselor',
  營造公司老闆: 'builder',
  地政士: 'scrivener',
  保險規劃師: 'insurer',
  理財顧問: 'advisor',
  精算師: 'actuary',
  交易員: 'trader',
  '會計／財務': 'accountant',
  '半導體／機電工程師': 'chip',
  室內設計師: 'interior',
  業務: 'salesrep',
  業務經營: 'salesrep',
};
export interface MemeCard {
  persona: string;
  lucky: { color: string; hex: string; dir: string; decor: string; food: string };
  areas: { label: string; rate: AreaRate; text: string }[];
  mascot: { gender: 'M' | 'F'; cat: Outfit; color: string; el: Element };
  star: { icon: string; color: string; name: string };
  rarity: string;
  job: {
    title: string;
    star: string;
    ai: number;
    quip: string;
    key: string;
    level: string;
    shock: string;
  };
  shareText: string;
}

const MAJOR_ORDER = [
  '紫微',
  '天機',
  '太陽',
  '武曲',
  '天同',
  '廉貞',
  '天府',
  '太陰',
  '貪狼',
  '巨門',
  '天相',
  '天梁',
  '七殺',
  '破軍',
];
const BIRTH_HUA: Record<string, number> = { 祿: 15, 權: 10, 科: 8, 忌: -20 };
export function palaceScore(chart: Chart, b: number) {
  const { stars } = chart.palaces[b];
  let v = 55 + (stars.some((st) => st.major) ? 8 : -6);
  stars.forEach((st) => {
    if (st.tone === 'good') v += 10;
    if (st.tone === 'bad') v -= 10;
    if (st.hua) v += BIRTH_HUA[st.hua] ?? 0;
  });
  return v;
}

const STAR_CAT: Record<string, JobCat> = {
  紫微: 'boss',
  天機: 'tech',
  太陽: 'sales',
  武曲: 'finance',
  天同: 'care',
  廉貞: 'creative',
  天府: 'finance',
  太陰: 'creative',
  貪狼: 'sales',
  巨門: 'law',
  天相: 'manage',
  天梁: 'care',
  七殺: 'boss',
  破軍: 'tech',
};
const COMBO_CAT: Record<string, JobCat> = {
  太陽巨門: 'civil',
  天機天梁: 'civil',
  太陽天梁: 'civil',
  天同天梁: 'civil',
  天機太陰: 'tech',
  天同太陰: 'creative',
  天同巨門: 'care',
  武曲天相: 'finance',
  武曲貪狼: 'sales',
  紫微天相: 'civil',
  廉貞天相: 'civil',
};
type JobText = { job: string; ai: number; quip: string };
type JobPick = {
  zh: JobText;
  en: { job: string; quip: string };
  star: string;
  outfit?: Outfit;
  el?: Element;
};
const COMBO_OUTFIT: Record<string, JobCat> = { 太陽巨門: 'law', 太陽天梁: 'care' };
const CIVIL_JOB: JobPick = {
  zh: { job: '公務員／文職', ai: 35, quip: '考上就穩，AI 也羨慕' },
  en: { job: 'Civil servant / clerk', quip: 'Pass the exam, AI gets jealous' },
  star: '文曲',
  el: '木',
};

const STAR_EL: Record<string, Element> = {
  紫微: '土',
  天機: '火',
  太陽: '火',
  武曲: '金',
  天同: '水',
  廉貞: '火',
  天府: '土',
  太陰: '木',
  貪狼: '火',
  巨門: '金',
  天相: '土',
  天梁: '木',
  七殺: '金',
  破軍: '金',
};
const COMBO_EL: Record<string, Element> = {
  太陽巨門: '金',
  天機天梁: '木',
  太陽天梁: '木',
  天同天梁: '木',
  天機太陰: '水',
  天同太陰: '火',
  天同巨門: '水',
  武曲天相: '金',
  武曲貪狼: '火',
  紫微天相: '土',
  廉貞天相: '土',
};
type ElJob = { job: string; ai: number; quip: string; en: string; enQuip: string };
const J = (job: string, ai: number, quip: string, en: string, enQuip: string): ElJob => ({
  job,
  ai,
  quip,
  en,
  enQuip,
});
const CAT_JOB: Record<JobCat, Record<Element, ElJob>> = {
  civil: {
    木: J(
      '公務員／文職',
      35,
      '考上就穩，AI 也羨慕',
      'Civil servant / clerk',
      'Pass the exam, AI gets jealous',
    ),
    火: J('政治家', 20, 'AI 拉不到選票', 'Politician', "AI can't win votes"),
    土: J('公職／地政', 40, 'AI 不會丈量土地', 'Land officer', "AI can't survey land"),
    金: J('警察', 18, 'AI 不會出勤巡邏', 'Police officer', "AI can't walk the beat"),
    水: J('外交官', 22, 'AI 不懂人情世故', 'Diplomat', "AI can't read the room"),
  },
  sales: {
    木: J('花藝／植栽店', 20, 'AI 種不出花', 'Florist', "AI can't grow flowers"),
    火: J('業務', 22, 'AI 學不會你的熱情', 'Sales', "AI can't fake your vibe"),
    土: J('不動產經紀', 35, 'AI 帶不了看房', 'Real estate agent', "AI can't host a viewing"),
    金: J('精品銷售', 30, 'AI 戴不出質感', 'Luxury sales', "AI can't wear it well"),
    水: J('物流貿易', 45, 'AI 跑不了報關', 'Trade & logistics', "AI can't clear customs"),
  },
  tech: {
    木: J('生科研究人員', 25, 'AI 養不了細胞', 'Biotech researcher', "AI can't grow cells"),
    火: J(
      '半導體／機電工程師',
      30,
      'AI 還靠你造晶片',
      'Chip / electrical engineer',
      'AI runs on your chips',
    ),
    土: J('建築師', 28, 'AI 蓋不了房子', 'Architect', "AI can't pour concrete"),
    金: J('機構設計師', 32, 'AI 鎖不了螺絲', 'Mechanical designer', "AI can't turn a screw"),
    水: J(
      '化工／環境工程師',
      30,
      'AI 調不出配方',
      'Chemical / environmental engineer',
      "AI can't mix the batch",
    ),
  },
  creative: {
    木: J('作家', 40, 'AI 寫不出你的人生', 'Writer', "AI can't live your life"),
    火: J('演員／歌手', 15, 'AI 唱不出你的靈魂', 'Actor / singer', "AI can't sing your soul"),
    土: J('室內設計師', 35, 'AI 搬不了家具', 'Interior designer', "AI can't move a sofa"),
    金: J('工業設計師', 30, 'AI 摸不出好手感', 'Industrial designer', "AI can't feel the grip"),
    水: J('攝影師', 38, 'AI 不會等光', 'Photographer', "AI can't wait for the light"),
  },
  care: {
    木: J('醫護／社工', 10, 'AI 不敢跟你搶', 'Nurse / social worker', "AI won't dare"),
    火: J('幼教老師', 12, 'AI 哄不了小孩', 'Preschool teacher', "AI can't calm toddlers"),
    土: J('長照護理師', 8, 'AI 扶不起阿嬤', 'Elder-care nurse', "AI can't lift grandma"),
    金: J('消防員', 6, 'AI 不會衝進火場', 'Firefighter', "AI won't run into fire"),
    水: J('生態調查員', 12, 'AI 不會上山數鳥', 'Ecology surveyor', "AI can't count birds"),
  },
  finance: {
    木: J('保險規劃師', 45, 'AI 不會陪你理賠', 'Insurance planner', "AI won't hold your hand"),
    火: J('交易員', 55, 'AI 很快，你更敢', 'Trader', 'AI is fast, you are bold'),
    土: J('會計／財務', 63, '記帳 AI 已在你背後', 'Accountant', 'Bookkeeping AI is behind you'),
    金: J('理財顧問', 48, 'AI 算得快，你收得到錢', 'Financial advisor', 'AI counts, you close'),
    水: J('精算師', 52, 'AI 算得出，你扛得住', 'Actuary', 'AI computes, you own it'),
  },
  boss: {
    木: J('農夫', 8, 'AI 不會下田', 'Farmer', "AI can't farm"),
    火: J('導演', 15, 'AI 喊不了卡', 'Director', "AI can't yell cut"),
    土: J('營造公司老闆', 20, 'AI 蓋不了大樓', 'Construction boss', "AI can't build towers"),
    金: J('創業當老闆', 15, 'AI 是你的員工', 'Founder', 'AI is your intern'),
    水: J('漁夫', 6, 'AI 不會出海', 'Fisher', "AI can't go to sea"),
  },
  law: {
    木: J('講師', 36, 'AI 說不贏你', 'Lecturer', "AI can't out-talk you"),
    火: J('主持人', 25, 'AI 救不了冷場', 'Host / MC', "AI can't save a dead room"),
    土: J('地政士', 40, 'AI 跑不了過戶', 'Land scrivener', "AI can't file the deed"),
    金: J('律師', 38, 'AI 辯不過你', 'Lawyer', "AI can't win your case"),
    水: J('記者', 42, 'AI 跑不了現場', 'Reporter', "AI can't be on the scene"),
  },
  manage: {
    木: J('人資', 44, 'AI 不會幫同事和好', 'HR', "AI can't make coworkers hug"),
    火: J('活動企劃', 27, 'AI 不會跑攤喝酒', 'Event planner', "AI can't party"),
    土: J('專案經理', 40, 'AI 排不完你的進度', 'Project manager', "AI can't herd the team"),
    金: J('軍人', 12, 'AI 不會站哨', 'Soldier', "AI can't stand guard"),
    水: J('物流主管', 40, 'AI 搞不定塞車', 'Logistics manager', "AI can't beat traffic"),
  },
};
function fitElement(pj: JobPick & { cat: JobCat | 'free' }, useGod: Element) {
  if (pj.cat === 'free' || pj.el === useGod) return pj;
  const j = CAT_JOB[pj.cat][useGod];
  return {
    cat: pj.cat,
    star: pj.star,
    el: useGod,
    zh: { job: j.job, ai: j.ai, quip: j.quip },
    en: { job: j.en, quip: j.enQuip },
  };
}

function pickJob(chart: Chart): JobPick & { cat: JobCat | 'free' } {
  const votes: Partial<Record<JobCat, number>> = {};
  const sources: { cat: JobCat; w: number; pick: JobPick }[] = [];
  const add = (cat: JobCat, w: number, pick: JobPick) => {
    votes[cat] = (votes[cat] ?? 0) + w;
    sources.push({ cat, w, pick });
  };
  (
    [
      ['官祿', 3],
      ['命宮', 2],
      ['財帛', 1.5],
    ] as const
  ).forEach(([name, base]) => {
    const b = chart.palaces.findIndex((p) => p.name === name);
    let majors = chart.palaces[b].stars.filter((st) => st.major);
    let w = base;
    if (!majors.length) {
      majors = chart.palaces[(b + 6) % 12].stars.filter((st) => st.major);
      w *= 0.7;
    }
    if (!majors.length) return;
    const names = majors
      .map((st) => st.name)
      .sort((x, y) => MAJOR_ORDER.indexOf(x) - MAJOR_ORDER.indexOf(y));
    const combo = JOB_COMBO[names.join('')];
    if (combo) {
      add(COMBO_CAT[names.join('')], w, {
        zh: combo,
        en: { job: combo.en, quip: combo.enQuip },
        outfit: COMBO_OUTFIT[names.join('')],
        el: COMBO_EL[names.join('')],
        star: names[0],
      });
      return;
    }
    names.forEach((n) => {
      add(STAR_CAT[n], w / names.length, {
        zh: JOB[n],
        en: JOB_EN[n],
        star: n,
        el: STAR_EL[n],
      });
    });
  });
  const scholar = ['官祿', '命宮'].some((name) =>
    chart.palaces
      .find((p) => p.name === name)!
      .stars.some((st) => st.name === '文昌' || st.name === '文曲'),
  );
  if (scholar) add('civil', 0.8, CIVIL_JOB);
  if (!sources.length) {
    return {
      cat: 'free',
      zh: JOB_EMPTY,
      en: { job: 'Slash freelancer', quip: "AI can't keep up with you" },
      star: '',
    };
  }
  const cats = Object.keys(votes) as JobCat[];
  const order = (c: JobCat) => sources.findIndex((x) => x.cat === c);
  const best = cats.sort((a, b) => votes[b]! - votes[a]! || order(a) - order(b))[0];
  const top = sources.filter((x) => x.cat === best).sort((a, b) => b.w - a.w)[0];
  return { ...top.pick, cat: best };
}

const ROAD_SHA = ['擎羊', '陀羅', '火星', '鈴星'];
function travelAdjust(chart: Chart, b: number, yf: YearFortune, bazi: Bazi) {
  let v = 0;
  chart.palaces[b].stars.forEach((st) => {
    if (ROAD_SHA.includes(st.name)) v -= 10;
  });
  const lu = LUCUN[yf.stem];
  [(lu + 1) % 12, (lu + 11) % 12].forEach((x) => {
    if (x === b) v -= 15;
  });
  const day = bazi.pillars.find((pl) => pl.label === '日');
  const yr = bazi.pillars.find((pl) => pl.label === '年');
  if (day && Math.abs(yf.stem - day.stem) === 6) v -= 20;
  if (day && (yf.branch - day.branch + 12) % 12 === 6) v -= 20;
  if (yr && (yf.branch - yr.branch + 12) % 12 === 6) v -= 10;
  return v;
}

function areaRates(chart: Chart, yf: YearFortune, bazi: Bazi) {
  return AREAS.map((a) => {
    const b = chart.palaces.findIndex((p) => p.name === a.palace);
    let v = palaceScore(chart, b);
    if (a.palace === '遷移') v += travelAdjust(chart, b, yf, bazi);
    yf.hua
      .filter((h) => h.branch === b)
      .forEach((h) => {
        v += h.hua === '忌' ? -35 : 28;
      });
    const rate: AreaRate = v >= 75 ? 'good' : v <= 45 ? 'bad' : 'ok';
    return { a, rate };
  });
}

export function lotScore(chart: Chart, bazi: Bazi) {
  return areaRates(chart, yearFortune(chart, 2027), bazi).reduce(
    (s, { rate }) => s + (rate === 'good' ? 1 : rate === 'bad' ? -0.5 : 0),
    0,
  );
}
export function drawLot(chart: Chart, bazi: Bazi) {
  const sc = lotScore(chart, bazi);
  if (sc >= 3) return '上上籤';
  if (sc >= 2) return '上籤';
  if (sc >= 1) return '中上籤';
  return sc >= 0 ? '中籤' : '下籤';
}

export function memeCard(chart: Chart, yf: YearFortune, bazi: Bazi, lot: string): MemeCard {
  let majors = chart.palaces[chart.ming].stars.filter((s) => s.major);
  if (!majors.length) majors = chart.palaces[(chart.ming + 6) % 12].stars.filter((s) => s.major);
  const main = majors[0]?.name;
  const info = main ? STAR_INFO[main] : null;
  const guan = chart.palaces.findIndex((p) => p.name === '官祿');
  const pj: JobPick & { cat: JobCat | 'free' } = fitElement(pickJob(chart), bazi.useGod);
  const jb = pj.zh;
  const gs = chart.palaces[guan].stars;
  let ai =
    jb.ai -
    gs.filter((st) => st.tone === 'good').length * 4 +
    gs.filter((st) => st.tone === 'bad').length * 4;
  yf.hua
    .filter((h) => h.branch === guan)
    .forEach((h) => {
      ai += h.hua === '忌' ? 15 : -8;
    });
  ai = Math.max(3, Math.min(97, ai));
  const en = locale.value === 'en';
  const gname = pj.star;
  const je = pj.en;
  const job = {
    title: en ? je.job : jb.job,
    star: gname,
    ai,
    quip: en ? je.quip : jb.quip,
    ...aiLevel(ai, en),
  };
  const persona = en
    ? (main && PERSONA_EN[main]) || 'Free spirit, certified'
    : main
      ? PERSONA[main]
      : '自由靈魂本魂';
  const areas = areaRates(chart, yf, bazi).flatMap(({ a, rate }) => {
    const i = en ? 1 : 0;
    if (a.palace === '夫妻') {
      return [
        { label: en ? 'Taken' : '有伴', rate, text: AREA_TEXT.夫妻[rate][i] },
        { label: en ? 'Single' : '單身', rate, text: AREA_TEXT.夫妻單身[rate][i] },
      ];
    }
    return [{ label: en ? a.en : a.zh, rate, text: AREA_TEXT[a.palace][rate][i] }];
  });
  const RANK: Record<AreaRate, number> = { good: 0, ok: 1, bad: 2 };
  areas.sort((x, y) => RANK[x.rate] - RANK[y.rate]);
  const col = COLOR[bazi.joyGod];
  const lucky = {
    color: en ? col.en : col.name,
    hex: col.hex,
    ...(en ? USE_EN : USE)[bazi.useGod],
  };
  return {
    persona,
    lucky,
    areas,
    mascot: {
      gender: chart.input.gender,
      cat: JOB_OUTFIT[pj.zh.job] ?? pj.outfit ?? pj.cat,
      color: col.hex,
      el: bazi.useGod,
    },
    star: { icon: info?.icon ?? '空', color: info?.color ?? '#ffd36b', name: main ?? '空宮' },
    rarity: RARITY[lot] ?? 'R',
    job,
    shareText: en
      ? `I'm "${persona}"\n2027 lucky color: ${lucky.color} · ${lucky.dir}\nBest job: ${job.title}\nAI takeover risk ${ai}% (${job.quip})\nWill AI replace you? Find out at 101 👉`
      : `我是「${persona}」\n2027 幸運色：${lucky.color}・幸運方位：${lucky.dir}\n最適合：${job.title}\nAI 取代值 ${ai}%（${job.quip}）\n你會被 AI 取代嗎？來 101 算一下 👉`,
  };
}
