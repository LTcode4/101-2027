import { ref } from 'vue';

export type Locale = 'zh' | 'en';

const zh = {
  'app.title': '2027 新年新希望 · 101',
  'app.description': '在 101 跨年煙火 AI 算紫微命盤，你的專屬 2027 新希望',
  'update.message': '網頁有新的內容，重新整理取得新版本',
  'update.action': '重新整理',
  'rotate.hint': '請轉成直的玩',
  'notFound.message': '找不到這個頁面，你迷路在信義區了…',
  'notFound.home': '回首頁',
  'lang.switch': 'EN',
  'load.ing': '點亮 101 中…',
  'load.noWebgl': '不支援 3D（需 WebGL2）',
  'load.fail': '載入失敗，請重新整理',
  'free.title': '新年新希望',
  'free.tap0': '點擊螢幕，點亮 101 看見未來',
  'free.tap1': '再點擊，明年會好運',
  'free.tap2': '最後 1 發，許個願吧',
  'free.drag': '← 拖曳旋轉 101 →',
  'free.go': '開箱 2027 年運勢',
  'step.year': '出生年',
  'step.month': '月份',
  'step.day': '日期',
  'step.hour': '時辰',
  'step.gender': '放一盞天燈',
  'unit.month': '月',
  'unit.day': '日',
  'unit.hour': '時',
  'hour.unknown': '不知道',
  'dial.hint': '拖著轉',
  'year.hint': '上下滑',
  'marquee.text': '2027 新年快樂',
  'nye.count': '倒數 {n} 秒',
  'nye.happy': '新年快樂 {y}',
  'chip.noHour': '時辰?',
  'gender.M': '男',
  'gender.F': '女',
  'reveal.swipe': '上滑發射',
  'reveal.tap': '點！',
  'reveal.combo': '完美 ×{n}',
  'grade.perfect': '完美！',
  'grade.good': '不錯！',
  'grade.early': '早了',
  'grade.late': '晚了',
  'jiao.swipe': '↑ 擲筊',
  'jiao.holy': '聖筊！',
  'jiao.laugh': '笑筊 再擲',
  'jiao.yin': '陰筊 再擲',
  'lot.shake': '← 搖 →',
  'lot.open': '點籤',
  'lot.stick': '籤',
  'crystal.rub': '搓一搓水晶球',
  'crystal.more': '別停，繼續搓！',
  'crystal.seen': '看見了！',
  'bird.tap': '點鳥籠，請文鳥',
  'bird.open': '點開你的卦',
  'chart.year': '流年',
  'chart.lit': '三方四正已亮',
  'chart.empty': '空宮',
  'chart.body': '身',
  'chart.lunar': '農曆{leap}{m}/{d}',
  'chart.leap': '閏',
  'btn.share': '分享卡片',
  'btn.copy': '存圖＋複製文字',
  'btn.copied': '圖已存，文字已複製！',
  'btn.textCopied': '文字已複製！',
  'btn.making': '產生中…',
  'btn.chart': '看命盤',
  'btn.home': '回首頁',
  'btn.more': '更多遊戲',
  'btn.restart': '重算',
  'btn.back': '上一步',
  'btn.return': '返回',
  'card.head': '2027 羊年',
  'card.color': '幸運色',
  'card.dir': '幸運方位',
  'card.decor': '開運裝飾',
  'card.food': '開運食物',
  'card.best': '最適合',
  'card.ai': 'AI 取代值',
  'card.wm': '新年新希望',
  'card.r_good': '佳',
  'card.r_ok': '普',
  'card.r_bad': '慘',
  'card.tilt': '拖卡片 ↔ 雷射閃',
  disclaimer: '僅供娛樂',
  'credit.data': '台北市開放資料',
};

export type MessageKey = keyof typeof zh;

const en: Record<MessageKey, string> = {
  'app.title': '2027 New Year New Hope · Taipei 101',
  'app.description':
    'AI reads your Zi Wei star chart under the 101 fireworks for a 2027 New Hope of your own',
  'update.message': 'New content is available. Refresh to get the latest version.',
  'update.action': 'Refresh',
  'rotate.hint': 'Please rotate to portrait',
  'notFound.message': "Page not found. You're lost in Xinyi…",
  'notFound.home': 'Home',
  'lang.switch': '中',
  'load.ing': 'Lighting up 101…',
  'load.noWebgl': '3D not supported (WebGL2 needed)',
  'load.fail': 'Failed to load. Please refresh.',
  'free.title': 'NEW YEAR|NEW HOPE',
  'free.tap0': 'Tap · light 101, see 2027',
  'free.tap1': 'Tap again · luck for 2027',
  'free.tap2': 'Last one · make a wish',
  'free.drag': '← drag to spin 101 →',
  'free.go': 'Unbox my 2027 luck',
  'step.year': 'Birth year',
  'step.month': 'Month',
  'step.day': 'Day',
  'step.hour': 'Birth hour',
  'step.gender': 'Release a lantern',
  'unit.month': '',
  'unit.day': '',
  'unit.hour': '',
  'hour.unknown': 'Not sure',
  'dial.hint': 'drag to spin',
  'year.hint': 'swipe',
  'marquee.text': '2027 HAPPY NEW YEAR',
  'nye.count': '{n} SEC',
  'nye.happy': 'HAPPY {y}',
  'chip.noHour': 'Hour?',
  'gender.M': '男',
  'gender.F': '女',
  'reveal.swipe': 'Swipe up to launch',
  'reveal.tap': 'Tap!',
  'reveal.combo': 'Perfect ×{n}',
  'grade.perfect': 'Perfect!',
  'grade.good': 'Nice!',
  'grade.early': 'Too early',
  'grade.late': 'Too late',
  'jiao.swipe': '↑ Toss',
  'jiao.holy': 'Holy YES!',
  'jiao.laugh': 'They laughed. Again',
  'jiao.yin': 'Nope. Again',
  'lot.shake': '← shake →',
  'lot.open': 'Tap the stick',
  'lot.stick': '籤',
  'crystal.rub': 'Rub the ball',
  'crystal.more': 'Keep rubbing!',
  'crystal.seen': 'I see it!',
  'bird.tap': 'Tap the cage',
  'bird.open': 'Tap to open',
  'chart.year': 'Year',
  'chart.lit': 'Allied palaces lit',
  'chart.empty': 'Empty',
  'chart.body': 'B',
  'chart.lunar': 'Lunar {leap}{m}/{d}',
  'chart.leap': 'leap ',
  'btn.share': 'Share card',
  'btn.copy': 'Save image + copy',
  'btn.copied': 'Saved & copied!',
  'btn.textCopied': 'Text copied!',
  'btn.making': 'Making…',
  'btn.chart': 'My chart',
  'btn.home': 'Home',
  'btn.more': 'More Games',
  'btn.restart': 'Again',
  'btn.back': 'Back',
  'btn.return': 'Back',
  'card.head': '2027 · Sheep',
  'card.color': 'Lucky color',
  'card.dir': 'Lucky direction',
  'card.decor': 'Lucky decor',
  'card.food': 'Lucky food',
  'card.best': 'Best job',
  'card.ai': 'AI takeover',
  'card.wm': 'New Hope',
  'card.r_good': 'Good',
  'card.r_ok': 'OK',
  'card.r_bad': 'Bad',
  'card.tilt': 'Drag the card ↔ shine',
  disclaimer: 'Just for fun',
  'credit.data': 'Taipei Open Data',
};

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { zh, en };

export const locale = ref<Locale>('zh');

export function localeFromPath(path: string): Locale {
  return /^\/en(\/|$)/.test(path) ? 'en' : 'zh';
}

export function setLocale(next: Locale) {
  locale.value = next;
  document.documentElement.lang = next === 'en' ? 'en' : 'zh-Hant-TW';
  document.title = MESSAGES[next]['app.title'];
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', MESSAGES[next]['app.description']);
}

export function t(key: MessageKey, vars: Record<string, string | number> = {}) {
  return MESSAGES[locale.value][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

export interface Bi {
  zh: string;
  en: string;
}
export const pick = (b: Bi) => b[locale.value];

export function homePath() {
  return locale.value === 'en' ? '/en/' : '/';
}
