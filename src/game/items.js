// 物品池：武器、饰品、宝石、其它奖励（约 100 件）。
// 数值改这里；描述文字由 describe() 按数值自动生成，所以改数不用改字。
// 美术还没做的物品用 abbr（2–4 个字）当文字占位图标。

// ---------------- 品阶 ----------------
export const TIERS = [
  { id: 0, name: '白', label: '普通', color: '#e9e4d8' },
  { id: 1, name: '绿', label: '优秀', color: '#79c97a' },
  { id: 2, name: '蓝', label: '稀有', color: '#5fa2ee' },
  { id: 3, name: '橙', label: '传说', color: '#f29a35' },
];
export const TIER_DMG = [1, 1.55, 2.4, 3.8]; // 武器伤害倍率
export const TIER_PRICE = [1, 2.1, 3.8, 6.8]; // 武器和宝石的价格倍率（饰品的品阶是固定的，价格直接写在表里）
export const TIER_SLOTS = [0, 1, 1, 2]; // 武器镶嵌孔：品阶给的孔 + 武器自带的孔，最多 3 个
export const GEM_MULT = [1, 1.8, 3, 5]; // 宝石效果倍率
export const GEM_INT = [1, 1, 2, 3]; // 宝石的整数效果（多 1 发、多穿透 1 个）按品阶
export const MAX_SLOTS = 3;
export const ACC_SLOTS = [0, 1, 1, 2]; // 饰品镶嵌孔，按饰品自身品阶

// ---------------- 系列（套装） ----------------
// 背包里同系列的物品凑够 2 / 4 / 6 件，触发越来越强的加成；6 件就是“成型”的构筑。
export const SET_STEPS = [2, 4, 6];
export const TAGS = {
  gpu: { name: '算力', color: '#e86a5a', steps: [
    { g: { dmg: 0.1 }, text: '全部伤害 +10%' },
    { g: { dmg: 0.25 }, text: '全部伤害 +25%' },
    { g: { dmg: 0.5, critDmg: 0.5 }, text: '全部伤害 +50%，暴击伤害 +50%（满血显卡）' },
  ] },
  net: { name: '网络', color: '#4fb7d8', steps: [
    { w: { pierce: 1 }, text: '所有子弹多穿透 1 个怪' },
    { w: { count: 1 }, text: '所有武器多攻击 1 次（多 1 发 / 多跳 1 次）' },
    { g: { netChain: 0.25 }, text: '每次命中 25% 几率放出一道连锁闪电（全网互联）' },
  ] },
  storage: { name: '存储', color: '#a88ad8', steps: [
    { g: { interest: 3 }, text: '每关结束利息上限 +3' },
    { g: { coinPct: 0.25 }, text: '碎片掉落 +25%' },
    { g: { hoard: 1 }, text: '手里每有 10 碎片，伤害 +1%（最多 +60%）' },
  ] },
  periph: { name: '外设', color: '#e0a04f', steps: [
    { g: { speed: 0.1 }, text: '移动速度 +10%' },
    { g: { crit: 0.1 }, text: '暴击率 +10%' },
    { g: { perfectCrit: 1 }, text: '完美踩拍后 2 拍内，所有攻击必定暴击' },
  ] },
  display: { name: '显示', color: '#5fcf9a', steps: [
    { g: { area: 0.15 }, text: '攻击范围 +15%' },
    { g: { area: 0.3, pickup: 0.5 }, text: '攻击范围 +30%，拾取范围 +50%' },
    { g: { flash: 1 }, text: '每小节强拍全屏闪光，伤害屏幕内所有怪物（高刷新率）' },
  ] },
  cooling: { name: '散热', color: '#7ab8ff', steps: [
    { g: { freeze: 0.03 }, text: '命中 3% 几率定格怪物' },
    { g: { skillRate: 0.45 }, text: '技能充能 +45%' },
    { g: { freeze: 0.08, frozenDmg: 0.5 }, text: '定格几率再 +8%，定格的怪受伤 +50%' },
  ] },
  power: { name: '电源', color: '#f0c23c', steps: [
    { g: { maxHp: 10 }, text: '最大生命 +10' },
    { g: { regen: 0.5, armor: 2 }, text: '每 2 小节回 1 血，护甲 +2' },
    { g: { revive: 1 }, text: '每关第一次倒下时保留 1 血，并获得 3 层护盾' },
  ] },
  audio: { name: '音频', color: '#ef7fb7', steps: [
    { g: { perfWin: 0.02 }, text: '完美判定 +20 毫秒' },
    { g: { resMax: 2, resBonus: 0.02 }, text: '连击档位上限 +2，每档多 +2% 伤害' },
    { g: { perfectVolley: 1 }, text: '每次完美踩拍，所有武器额外攻击一次' },
  ] },
  cloud: { name: '云', color: '#9fb4d8', steps: [
    { g: { turretCount: 1 }, text: '炮台上限 +1' },
    { g: { turretDmg: 0.5 }, text: '炮台伤害 +50%' },
    { g: { turretFast: 1, turretDmg: 0.5 }, text: '炮台射速翻倍、子弹追踪，伤害再 +50%' },
  ] },
};

// ---------------- 效果的中文说明 ----------------
const pct = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
const EFFECT_TEXT = {
  // 加在武器上
  dmg: (v) => `伤害 ${pct(v)}`,
  crit: (v) => `暴击率 ${pct(v)}`,
  critDmg: (v) => `暴击伤害 ${pct(v)}`,
  count: (v) => `攻击数量 +${v}`,
  pierce: (v) => `穿透 +${v}`,
  area: (v) => `范围 ${pct(v)}`,
  homing: () => '子弹追踪',
  echo: () => '半拍后回响一次（50% 伤害）',
  echoFull: () => '回响变成满伤害',
  double: () => '节奏型加密一倍',
  onPerfect: (v) => `完美踩拍时额外攻击 ${v} 次`,
  freeze: (v) => `命中 ${Math.round(v * 100)}% 几率定格怪物`,
  lifesteal: (v) => `命中 ${Math.round(v * 100)}% 几率回 1 血`,
  chainProc: (v) => `命中 ${Math.round(v * 100)}% 几率放连锁闪电`,
  chainJumps: (v) => `闪电多跳 ${v} 次`,
  killCoin: (v) => `击杀 ${Math.round(v * 100)}% 几率多掉 1 碎片`,
  grow: (v) => `每通过一关，这把武器伤害永久 +${Math.round(v * 100)}%`,
  turret: (v) => `炮台 +${v}`,
  burn: (v) => `命中附加过热：${Math.round(v * 100)}% 伤害分 3 拍灼烧（无视护甲）`,
  armorPen: (v) => `破甲 +${+v.toFixed(1)}（无视怪物这么多点护甲）`,
  poison: (v) => `命中附加中毒：${Math.round(v * 100)}% 伤害叠成毒，每拍发作（无视护甲，可叠加）`,
  slow: (v) => `命中减速 ${Math.round(v * 100)}%（持续 2 拍）`,
  chillDmg: (v) => `对减速中的怪伤害 ${pct(v)}`,
  xpPct: (v) => `经验 ${pct(v)}`,
  droneDmg: (v) => `机器人伤害 ${pct(v)}`,
  pickupPct: (v) => `拾取范围 ${pct(v)}`,
  toxSpread: () => '中毒的怪死亡时，毒扩散给周围的怪',
  // 全局
  maxHp: (v) => `最大生命 ${v > 0 ? '+' : ''}${Math.round(v)}`,
  speed: (v) => `移动速度 ${pct(v)}`,
  armor: (v) => `护甲 ${v > 0 ? '+' : ''}${+v.toFixed(1)}`,
  regen: (v) => `每小节回 ${+v.toFixed(2)} 血`,
  pickup: (v) => `拾取范围 ${pct(v)}`,
  interest: (v) => `利息上限 ${v > 0 ? '+' : ''}${Math.round(v)}`,
  luck: (v) => `幸运 ${v > 0 ? '+' : ''}${v}`,
  perfWin: (v) => `完美判定 +${Math.round(v * 1000)} 毫秒`,
  perfHeal: (v) => `完美踩拍回 ${v} 血`,
  resMax: (v) => `连击档位上限 +${v}`,
  resBonus: (v) => `每档连击额外伤害 ${pct(v)}`,
  shieldStart: (v) => `每关开局护盾 +${v}`,
  skillRate: (v) => `技能充能 ${pct(v)}`,
  dashCd: (v) => `闪避冷却 -${Math.round(v * 100)}%`,
  turretDmg: (v) => `炮台伤害 ${pct(v)}`,
  turretCount: (v) => `炮台上限 +${v}`,
  revive: () => '每关第一次倒下时保留 1 血',
  coinPct: (v) => `碎片掉落 ${pct(v)}`,
};
export function effectText(eff) {
  return Object.entries(eff).map(([k, v]) => (EFFECT_TEXT[k] ? EFFECT_TEXT[k](v) : `${k} ${v}`)).join('，');
}

// ---------------- 武器 ----------------
// type 决定怎么攻击；p 是这类攻击的参数。slots 是自带的镶嵌孔，minTier 是商店最低出现的品阶。
const P = (s) => s.split('').map((c) => c === 'x');
const W = (o) => ({ kind: 'weapon', shape: [[0, 0]], slots: 0, minTier: 0, p: {}, ...o, pattern: P(o.pattern) });
const TYPE_TEXT = {
  drone: '机器人跟着你走，从自己的位置开火',
  shot: '朝最近的怪物发射子弹', spread: '向前方扇形喷出一排弹片', burst: '连发小飞弹，会轻微追踪', beam: '射出一道穿透光束',
  ring: '向四周推出一圈波纹并击退', turret: '在身边放下一座炮台（在反拍射击）', orbit: '环绕你转动，碰到怪物造成伤害',
  chain: '放出在怪物之间跳跃的闪电', boomer: '扔出去再飞回来，来回各打一次', meteor: '1 拍后砸向怪物最密集的地方',
};
export const WEAPON_TYPES = TYPE_TEXT;

const WEAPONS = {
  keycap: W({ name: '青轴机械键盘', abbr: '键盘', type: 'shot', tags: ['periph'], pattern: 'x...x...x...x...', dmg: 10, slots: 1, price: 14, voice: 'bell', tone: 0, p: { speed: 17 } }),
  mouse: W({ name: '光电鼠标', abbr: '鼠标', type: 'shot', tags: ['periph'], pattern: 'x.x...x.x...x...', dmg: 6, price: 14, voice: 'bell', tone: 1, p: { speed: 20, homing: 1 } }),
  stylus: W({ name: '数位板压感笔', abbr: '压感笔', type: 'shot', tags: ['periph', 'display'], pattern: 'x.......x.......', dmg: 19, slots: 1, price: 16, voice: 'bell', tone: 2, p: { speed: 22, pierce: 2 } }),
  usb: W({ name: '金士顿 U 盘', abbr: 'U盘', type: 'shot', tags: ['storage'], pattern: 'x.......x.......', dmg: 20, price: 16, voice: 'marimba', tone: 0, p: { speed: 11, boom: 1.8, size: 1.1 } }),
  webcam: W({ name: '罗技高清摄像头', abbr: '摄像头', type: 'shot', tags: ['periph', 'display'], pattern: 'x...............', dmg: 46, slots: 1, minTier: 1, price: 24, voice: 'laser', tone: 3, p: { speed: 34, pierce: 99, size: 0.8 } }),
  cpu5: W({ name: '酷睿 i5 处理器', abbr: 'i5', type: 'burst', tags: ['gpu'], pattern: 'x.x.x.x.x.x.x.x.', dmg: 4, price: 16, voice: 'pluck', tone: 1 }),
  cpu9: W({ name: '酷睿 i9 旗舰处理器', abbr: 'i9', type: 'burst', tags: ['gpu'], pattern: 'x.x.x.x.x.x.x.x.', dmg: 5, slots: 1, minTier: 1, price: 26, voice: 'pluck', tone: 2, p: { extra: 1 } }),
  router: W({ name: 'TP-Link 无线路由器', abbr: '路由', type: 'burst', tags: ['net'], pattern: 'x.x.x.x.x.x.x.x.', dmg: 4, price: 15, voice: 'pluck', tone: 3, p: { homing: 1 } }),
  gpu4060: W({ name: 'RTX 4060 显卡', abbr: '4060', type: 'beam', tags: ['gpu', 'display'], pattern: 'x.......x.......', dmg: 21, slots: 1, price: 20, voice: 'laser', tone: 2, p: { burn: 0.15 } }),
  gpu4090: W({ name: 'RTX 4090 显卡', abbr: '4090', type: 'beam', tags: ['gpu'], pattern: 'x.......x.......', dmg: 34, slots: 1, minTier: 2, price: 30, voice: 'laser', tone: 2, p: { burn: 0.2, width: 1.5 } }),
  gpu5090: W({ name: 'RTX 5090 显卡', abbr: '5090', type: 'beam', tags: ['gpu'], shape: [[0, 0], [1, 0]], pattern: 'x...x...x...x...', dmg: 40, slots: 2, minTier: 3, price: 34, voice: 'laser', tone: 2, p: { burn: 0.25, width: 1.8 } }),
  projector: W({ name: '爱普生激光投影仪', abbr: '投影', type: 'beam', tags: ['display'], pattern: 'x...x...x...x...', dmg: 9, price: 16, voice: 'laser', tone: 4, p: { burn: 0.1, width: 0.35, len: 1.5 } }),
  speaker: W({ name: 'JBL 蓝牙音箱', abbr: '音箱', type: 'ring', tags: ['audio'], pattern: 'x...............', dmg: 20, slots: 1, price: 16, voice: 'low', tone: 0 }),
  subwoofer: W({ name: '漫步者低音炮', abbr: '低音炮', type: 'ring', tags: ['audio', 'power'], pattern: 'x.......x.......', dmg: 16, minTier: 1, price: 24, voice: 'low', tone: 1, p: { knock: 9, radius: 5.5 } }),
  anc: W({ name: '索尼降噪耳机', abbr: '耳机', type: 'ring', tags: ['audio', 'periph'], pattern: 'x...x...x...x...', dmg: 7, price: 15, voice: 'glass', tone: 2, p: { radius: 2.8, knock: 3 } }),
  printer: W({ name: '惠普喷墨打印机', abbr: '打印机', type: 'turret', tags: ['cloud', 'periph'], pattern: 'x...............', every2Bars: true, dmg: 7, price: 16, voice: 'marimba', tone: 2 }),
  printer3d: W({ name: '拓竹 3D 打印机', abbr: '3D打印', type: 'turret', tags: ['cloud'], pattern: 'x...............', every2Bars: true, dmg: 12, slots: 1, minTier: 1, price: 28, voice: 'marimba', tone: 3, p: { life: 6 } }),
  fan: W({ name: '利民机箱风扇', abbr: '风扇', type: 'orbit', tags: ['cooling'], pattern: '....x.......x...', dmg: 8, price: 14, voice: 'glass', tone: 3, p: { n: 2, r: 2.2 } }),
  disc: W({ name: '先锋光驱碟片', abbr: '光碟', type: 'orbit', tags: ['storage'], pattern: '....x.......x...', dmg: 9, slots: 1, minTier: 1, price: 24, voice: 'glass', tone: 4, p: { n: 3, r: 2.6 } }),
  dish: W({ name: '星链卫星天线', abbr: '天线', type: 'orbit', tags: ['net', 'cloud'], pattern: '....x.......x...', dmg: 13, slots: 1, minTier: 2, price: 34, voice: 'glass', tone: 1, p: { n: 2, r: 3.6 } }),
  cable: W({ name: '超五类网线', abbr: '网线', type: 'chain', tags: ['net'], pattern: 'x.....x.....x...', dmg: 12, price: 16, voice: 'pluck', tone: 4, p: { jumps: 3 } }),
  switch: W({ name: '华为千兆交换机', abbr: '交换机', type: 'chain', tags: ['net'], pattern: 'x...x...x...x...', dmg: 10, slots: 1, minTier: 1, price: 26, voice: 'pluck', tone: 0, p: { jumps: 5 } }),
  tower5g: W({ name: '5G 基站', abbr: '5G', type: 'chain', tags: ['net', 'cloud'], pattern: 'x.....x.....x...', dmg: 20, slots: 1, minTier: 2, price: 36, voice: 'pluck', tone: 2, p: { jumps: 7 } }),
  cd: W({ name: '光盘回旋镖', abbr: '光盘', type: 'boomer', tags: ['storage'], pattern: '....x.......x...', dmg: 11, slots: 1, price: 14, voice: 'marimba', tone: 1 }),
  floppy: W({ name: '3.5 寸软盘', abbr: '软盘', type: 'boomer', tags: ['storage', 'periph'], pattern: 'x...x...x...x...', dmg: 6, price: 14, voice: 'marimba', tone: 4, p: { out: 0.3, size: 0.8 } }),
  monitor4k: W({ name: '戴尔 4K 显示器', abbr: '4K屏', type: 'spread', tags: ['display'], pattern: 'x.......x.......', dmg: 8, slots: 1, price: 18, voice: 'bell', tone: 3, p: { pellets: 5, cone: 0.9 } }),
  curved: W({ name: '三星曲面电竞屏', abbr: '曲面屏', type: 'spread', tags: ['display', 'periph'], pattern: 'x...x...x...x...', dmg: 6, slots: 1, minTier: 1, price: 26, voice: 'bell', tone: 4, p: { pellets: 7, cone: 1.3 } }),
  cloudsrv: W({ name: '阿里云服务器', abbr: '云主机', type: 'meteor', tags: ['cloud', 'gpu'], pattern: '............x...', dmg: 48, slots: 1, minTier: 1, price: 30, voice: 'low', tone: 4 }),
  datacenter: W({ name: '超大规模数据中心', abbr: '数据中心', type: 'meteor', tags: ['cloud', 'storage'], shape: [[0, 0], [1, 0]], pattern: '....x.......x...', dmg: 44, slots: 2, minTier: 3, price: 34, voice: 'low', tone: 1, p: { radius: 3.2 } }),
  quantum: W({ name: '量子计算机', abbr: '量子', type: 'chain', tags: ['gpu', 'net'], shape: [[0, 0], [1, 0]], pattern: 'x.......x.......', dmg: 30, slots: 2, minTier: 3, price: 36, voice: 'glass', tone: 0, p: { jumps: 10, noDecay: 1 } }),
};

// ---------------- 饰品 ----------------
// tier 固定；adj 加给“边相邻”的武器，stats 是全局属性。
const A = (o) => ({ kind: 'acc', shape: [[0, 0]], adj: {}, stats: {}, ...o });
const ACCESSORIES = {
  // 白
  ddr4: A({ name: '金士顿 DDR4 内存条', abbr: 'DDR4', tier: 0, tags: ['gpu'], price: 12, adj: { dmg: 0.2 } }),
  hdd: A({ name: '希捷机械硬盘', abbr: '硬盘', tier: 0, tags: ['storage'], price: 11, stats: { maxHp: 6 } }),
  paste: A({ name: '信越导热硅脂', abbr: '硅脂', tier: 0, tags: ['cooling'], price: 12, adj: { dmg: 0.08, crit: 0.08 } }),
  pad: A({ name: '加大号鼠标垫', abbr: '鼠标垫', tier: 0, tags: ['periph'], price: 11, stats: { speed: 0.08 } }),
  rj45: A({ name: '水晶头', abbr: '水晶头', tier: 0, tags: ['net'], price: 12, adj: { pierce: 1 } }),
  adapter: A({ name: '电源适配器', abbr: '适配器', tier: 0, tags: ['power'], price: 11, stats: { maxHp: 8 } }),
  wrist: A({ name: '键盘手托', abbr: '手托', tier: 0, tags: ['periph'], price: 12, stats: { armor: 1 } }),
  glasses: A({ name: '防蓝光眼镜', abbr: '眼镜', tier: 0, tags: ['display'], price: 11, stats: { pickup: 0.4, crit: 0.03 } }),
  coffee: A({ name: '程序员咖啡', abbr: '咖啡', tier: 0, tags: ['power'], price: 12, stats: { regen: 0.25, speed: 0.04 } }),
  duck: A({ name: '调试小黄鸭', abbr: '小黄鸭', tier: 0, tags: ['audio'], price: 12, stats: { perfWin: 0.02, perfHeal: 1 } }),
  plant: A({ name: '工位绿萝', abbr: '绿萝', tier: 0, tags: ['power'], price: 11, stats: { regen: 0.35 } }),
  memo: A({ name: '便利贴', abbr: '便利贴', tier: 0, tags: ['storage'], price: 10, stats: { interest: 2 } }),
  heatgun: A({ name: '快克热风枪', abbr: '热风枪', tier: 0, tags: ['power'], price: 12, adj: { burn: 0.25 } }),
  screwdriver: A({ name: '精密螺丝刀套装', abbr: '螺丝刀', tier: 0, tags: ['periph'], price: 11, adj: { armorPen: 2 } }),
  // 绿
  ddr5: A({ name: '芝奇 DDR5 内存条', abbr: 'DDR5', tier: 1, tags: ['gpu'], price: 24, adj: { dmg: 0.35 } }),
  ssd: A({ name: '三星固态硬盘', abbr: 'SSD', tier: 1, tags: ['storage'], price: 26, adj: { double: 1, dmg: -0.25 } }),
  aircool: A({ name: '风冷塔式散热器', abbr: '风冷', tier: 1, tags: ['cooling'], price: 24, adj: { dmg: 0.15, freeze: 0.04 } }),
  dock: A({ name: '绿联 USB 扩展坞', abbr: '扩展坞', tier: 1, tags: ['periph', 'net'], price: 28, adj: { count: 1 } }),
  soundcard: A({ name: '创新声卡', abbr: '声卡', tier: 1, tags: ['audio'], price: 24, adj: { echo: 1 } }),
  rgb: A({ name: 'RGB 灯带', abbr: '灯带', tier: 1, tags: ['display', 'periph'], price: 22, adj: { crit: 0.06 }, stats: { crit: 0.06 } }),
  nic: A({ name: '千兆网卡', abbr: '网卡', tier: 1, tags: ['net'], price: 22, adj: { homing: 1, area: 0.15 } }),
  psu: A({ name: '海韵 850W 金牌电源', abbr: '金牌电源', tier: 1, tags: ['power'], price: 24, stats: { maxHp: 15, armor: 1 } }),
  ink: A({ name: '原装墨盒', abbr: '墨盒', tier: 1, tags: ['cloud'], price: 22, adj: { dmg: 0.2, turret: 1 } }),
  arm: A({ name: '显示器支架', abbr: '支架', tier: 1, tags: ['display'], price: 22, adj: { area: 0.25 } }),
  mic: A({ name: '降噪麦克风', abbr: '麦克风', tier: 1, tags: ['audio'], price: 24, adj: { dmg: 0.15 }, stats: { resMax: 1 } }),
  ups: A({ name: 'APC 不间断电源', abbr: 'UPS', tier: 1, tags: ['power'], price: 24, stats: { shieldStart: 1 } }),
  // 蓝
  aio: A({ name: '一体式水冷', abbr: '水冷', tier: 2, tags: ['cooling'], price: 44, adj: { dmg: 0.3, crit: 0.1, freeze: 0.06 } }),
  nas: A({ name: '群晖 NAS', abbr: 'NAS', tier: 2, tags: ['storage', 'net'], price: 42, stats: { interest: 4, pickup: 0.3 } }),
  mobo: A({ name: '华硕 Z790 主板', abbr: '主板', tier: 2, tags: ['gpu', 'power'], price: 46, adj: { count: 1, dmg: 0.15 } }),
  ont: A({ name: '光纤光猫', abbr: '光猫', tier: 2, tags: ['net'], price: 42, adj: { pierce: 2, chainJumps: 2 } }),
  chair: A({ name: '人体工学椅', abbr: '工学椅', tier: 2, tags: ['periph', 'power'], price: 44, stats: { maxHp: 15, speed: 0.1, regen: 0.3 } }),
  calib: A({ name: 'HDR 校色仪', abbr: '校色仪', tier: 2, tags: ['display'], price: 44, stats: { crit: 0.1, critDmg: 0.3 } }),
  switches: A({ name: '客制化轴体套装', abbr: '轴体', tier: 2, tags: ['periph', 'audio'], price: 46, adj: { onPerfect: 1 } }),
  radiator: A({ name: '冷排风扇组', abbr: '冷排', tier: 2, tags: ['cooling'], price: 42, stats: { freeze: 0.07 } }),
  cloudvip: A({ name: '云盘超级会员', abbr: '云盘', tier: 2, tags: ['cloud', 'storage'], price: 44, stats: { turretDmg: 0.4, turretCount: 1 } }),
  hifi: A({ name: 'HiFi 解码耳放', abbr: '耳放', tier: 2, tags: ['audio'], price: 46, adj: { echo: 1, echoFull: 1 } }),
  // 橙
  pentest: A({ name: '渗透测试工具包', abbr: '渗透', tier: 2, tags: ['net', 'cloud'], price: 42, stats: { armorPen: 2 }, adj: { armorPen: 4, burn: 0.15 } }),
  overvolt: A({ name: '超频 BIOS 芯片', abbr: 'BIOS', tier: 2, tags: ['gpu', 'power'], price: 44, stats: { burn: 0.1 }, adj: { dmg: 0.1, burn: 0.35 } }),
  hbm: A({ name: 'HBM 高带宽显存', abbr: 'HBM', tier: 3, tags: ['gpu'], price: 78, adj: { dmg: 0.6, crit: 0.1 } }),
  qcrypto: A({ name: '量子加密模块', abbr: '量子密钥', tier: 3, tags: ['net', 'cloud'], price: 76, stats: { armorPen: 5 }, adj: { armorPen: 6, critDmg: 0.4 } }),
  ln2: A({ name: '液氮超频套装', abbr: '液氮', tier: 3, tags: ['cooling', 'gpu'], price: 80, adj: { double: 1, dmg: 0.2 } }),
  rack: A({ name: '服务器机柜', abbr: '机柜', tier: 3, tags: ['cloud', 'storage', 'power'], shape: [[0, 0], [0, 1]], price: 76, stats: { maxHp: 25, turretCount: 1, interest: 4 } }),
  optics: A({ name: '万兆光模块', abbr: '光模块', tier: 3, tags: ['net'], price: 80, adj: { count: 2, pierce: 2 } }),
  monitorsp: A({ name: '录音棚监听音箱', abbr: '监听', tier: 3, tags: ['audio'], price: 78, adj: { onPerfect: 2 }, stats: { resMax: 2, perfWin: 0.02 } }),
  pro8k: A({ name: '8K 专业显示器', abbr: '8K屏', tier: 3, tags: ['display'], price: 80, stats: { area: 0.3, crit: 0.1, critDmg: 0.5 } }),
  dualpsu: A({ name: '冗余双路电源', abbr: '双电源', tier: 3, tags: ['power'], price: 76, stats: { maxHp: 20, revive: 1, armor: 2 } }),
};

// ---------------- 宝石 ----------------
// 镶在武器上用 w（只影响这把武器），镶在饰品上用 a（全局）。数值随宝石品阶 ×GEM_MULT。
const G = (o) => ({ kind: 'gem', shape: [[0, 0]], price: 10, ...o });
const GEMS = {
  ruby: G({ name: '红宝石 · 超频', abbr: '红宝', color: '#e5484d', w: { dmg: 0.12 }, a: { dmg: 0.04 } }),
  citrine: G({ name: '黄晶 · 加速', abbr: '黄晶', color: '#f2c94c', w: { crit: 0.06 }, a: { crit: 0.02 } }),
  sapphire: G({ name: '蓝宝石 · 冷却', abbr: '蓝宝', color: '#3f7ee8', w: { freeze: 0.04 }, a: { armor: 0.5 } }),
  emerald: G({ name: '祖母绿 · 续航', abbr: '祖母绿', color: '#2fb36a', w: { lifesteal: 0.02 }, a: { regen: 0.12 } }),
  amethyst: G({ name: '紫水晶 · 多线程', abbr: '紫晶', color: '#9b5de5', int: ['count'], w: { count: 1, dmg: -0.1 }, a: { area: 0.04 }, price: 14 }),
  diamond: G({ name: '钻石 · 全能', abbr: '钻石', color: '#bfe9ff', w: { dmg: 0.06, crit: 0.03 }, a: { maxHp: 4 }, price: 14 }),
  obsidian: G({ name: '黑曜石 · 穿透', abbr: '黑曜', color: '#4b4458', int: ['pierce'], w: { pierce: 1 }, a: { armor: 0.6 } }),
  moonstone: G({ name: '月光石 · 节拍', abbr: '月光', color: '#d9e4ff', int: ['onPerfect'], w: { onPerfect: 1 }, a: { perfWin: 0.008 }, price: 14 }),
  amber: G({ name: '琥珀 · 缓存', abbr: '琥珀', color: '#e89b33', w: { grow: 0.04 }, a: { interest: 1 } }),
  pearl: G({ name: '珍珠 · 治愈', abbr: '珍珠', color: '#f5efe6', w: { lifesteal: 0.01, dmg: 0.04 }, a: { maxHp: 3, regen: 0.06 } }),
  cateye: G({ name: '猫眼石 · 寻路', abbr: '猫眼', color: '#b7c95a', w: { homing: 1, dmg: 0.05 }, a: { pickup: 0.15 } }),
  tourmaline: G({ name: '电气石 · 放电', abbr: '电气石', color: '#e86aa6', w: { chainProc: 0.08 }, a: { skillRate: 0.08 } }),
  garnet: G({ name: '石榴石 · 致命', abbr: '石榴石', color: '#9e1b32', w: { critDmg: 0.2 }, a: { critDmg: 0.08 } }),
  opal: G({ name: '欧泊 · 幸运', abbr: '欧泊', color: '#c7f0e8', w: { killCoin: 0.08 }, a: { luck: 0.25 } }),
  aquamarine: G({ name: '海蓝宝 · 回响', abbr: '海蓝', color: '#6fd3e0', w: { echo: 1 }, a: { speed: 0.03 }, price: 14 }),
  sunstone: G({ name: '日长石 · 广域', abbr: '日长石', color: '#f08a4b', w: { area: 0.12 }, a: { area: 0.04 } }),
  fireopal: G({ name: '火欧泊 · 过热', abbr: '火欧泊', color: '#ff6a3d', w: { burn: 0.3 }, a: { burn: 0.06 } }),
  spinel: G({ name: '尖晶石 · 破甲', abbr: '尖晶石', color: '#b03a5b', w: { armorPen: 3 }, a: { armorPen: 1 } }),
};

// ---------------- 其它奖励（拾取立即生效，不占格子） ----------------
const C = (o) => ({ kind: 'consumable', shape: [[0, 0]], price: 0, ...o });
const CONSUMABLES = {
  energy: C({ name: '能量饮料', abbr: '饮料', desc: '回复 40% 最大生命。', drop: 6 }),
  medkit: C({ name: '急救包', abbr: '急救', desc: '回满生命。', drop: 2 }),
  giftS: C({ name: '小额礼品卡', abbr: '礼品卡', desc: '获得 8 × 关卡数 碎片。', drop: 5 }),
  giftL: C({ name: '大额礼品卡', abbr: '大礼卡', desc: '获得 25 × 关卡数 碎片。', drop: 1.5 }),
  coupon: C({ name: '优惠券', abbr: '优惠券', desc: '下一次商店全场 7 折。', drop: 2 }),
  reroll: C({ name: '刷新券', abbr: '刷新券', desc: '下一次商店免费刷新 2 次。', drop: 3 }),
  antivirus: C({ name: '杀毒软件', abbr: '杀毒', desc: '清除屏幕上所有普通怪物和子弹。', drop: 2 }),
  overclock: C({ name: '超频药水', abbr: '超频', desc: '接下来 8 小节伤害 +50%。', drop: 3 }),
  patch: C({ name: '安全补丁', abbr: '补丁', desc: '获得 2 层护盾。', drop: 3 }),
  restore: C({ name: '系统还原点', abbr: '还原点', desc: '本关倒下时原地复活一次（50% 生命）。', drop: 1 }),
  battery: C({ name: '充电宝', abbr: '充电宝', desc: '技能立刻充满。', drop: 4 }),
  fortune: C({ name: '幸运签', abbr: '幸运签', desc: '下一次商店幸运 +2。', drop: 2 }),
  chest: C({ name: '快递箱', abbr: '快递', desc: '打开：随机获得一件物品（白 / 绿为主）。', drop: 2 }),
  goldchest: C({ name: '顺丰金色快递', abbr: '金快递', desc: '打开：随机获得一件蓝或橙色物品。', drop: 0.4 }),
};

// ---------------- 进化武器 ----------------
// 蓝色或橙色的武器挨着它的“催化”饰品时，进商店或拿到东西的那一刻进化成下面的武器。
// 进化武器不在商店出现，保留原来的宝石和成长。
const EVOLVED = {
  aicluster: W({ name: 'AI 训练集群', abbr: '集群', type: 'beam', tags: ['gpu', 'cloud'], evolved: true, pattern: 'x...x...x...x...', dmg: 70, slots: 1, minTier: 3, price: 60, voice: 'laser', tone: 2, p: { burn: 0.45, width: 2.6, len: 1.5 } }),
  macrokb: W({ name: '全键无冲宏键盘', abbr: '宏键盘', type: 'shot', tags: ['periph', 'audio'], evolved: true, pattern: 'x.x.x.x.x.x.x.x.', dmg: 16, slots: 1, minTier: 3, price: 60, voice: 'bell', tone: 0, p: { speed: 24, pierce: 4, homing: 1 } }),
  stadium: W({ name: '体育场演唱会音响', abbr: '演唱会', type: 'ring', tags: ['audio', 'power'], evolved: true, pattern: 'x...x...x...x...', dmg: 34, slots: 1, minTier: 3, price: 60, voice: 'low', tone: 0, p: { radius: 7.5, knock: 9 } }),
  backbone: W({ name: '国家骨干网', abbr: '骨干网', type: 'chain', tags: ['net'], evolved: true, pattern: 'x...x...x...x...', dmg: 26, slots: 1, minTier: 3, price: 60, voice: 'pluck', tone: 4, p: { jumps: 16, noDecay: 1 } }),
  supercomp: W({ name: '超算中心', abbr: '超算', type: 'meteor', tags: ['cloud', 'gpu'], evolved: true, pattern: '....x.......x...', dmg: 80, slots: 1, minTier: 3, price: 60, voice: 'low', tone: 4, p: { extra: 2, radius: 3.4 } }),
  printfarm: W({ name: '云打印农场', abbr: '打印农场', type: 'turret', tags: ['cloud', 'periph'], evolved: true, pattern: 'x.......x.......', dmg: 16, slots: 1, minTier: 3, price: 60, voice: 'marimba', tone: 2, p: { life: 8 } }),
  cryostorm: W({ name: '液氮风暴', abbr: '液氮风暴', type: 'orbit', tags: ['cooling'], evolved: true, pattern: '....x.......x...', dmg: 22, slots: 1, minTier: 3, price: 60, voice: 'glass', tone: 3, p: { n: 6, r: 3.2, freeze: 0.25 } }),
  archive: W({ name: '时光档案馆', abbr: '档案馆', type: 'boomer', tags: ['storage'], evolved: true, pattern: '....x.......x...', dmg: 30, slots: 1, minTier: 3, price: 60, voice: 'marimba', tone: 1, p: { size: 1.6, out: 0.55, extra: 2 } }),
};
export const EVOLUTIONS = [
  { from: 'gpu5090', with: 'hbm', into: 'aicluster' },
  { from: 'keycap', with: 'switches', into: 'macrokb' },
  { from: 'speaker', with: 'monitorsp', into: 'stadium' },
  { from: 'switch', with: 'optics', into: 'backbone' },
  { from: 'cloudsrv', with: 'rack', into: 'supercomp' },
  { from: 'printer3d', with: 'cloudvip', into: 'printfarm' },
  { from: 'fan', with: 'ln2', into: 'cryostorm' },
  { from: 'cd', with: 'nas', into: 'archive' },
];


// ================= v0.5：新流派、多格物品、带代价的强力物品、经验物品、角色专属 =================
// 形状：1 格 / 1×2 / 1×3 / L 形 3 格 / 2×2。格子越多越强（伤害和属性按 SIZE 倍率），
// 但 3 格以上“笨重”：相邻饰品给它的加成减半，而且一件只算一件系列。
const S2 = [[0, 0], [1, 0]], S3 = [[0, 0], [1, 0], [2, 0]], SL = [[0, 0], [1, 0], [0, 1]], SQ = [[0, 0], [1, 0], [0, 1], [1, 1]];
export const SIZE_W = [1, 1.9, 2.7, 3.5]; // 武器伤害倍率（按格数）
export const SIZE_A = [1, 1.7, 2.4, 3.1]; // 饰品属性 / 相邻加成倍率
export const SIZE_PRICE = [1, 1.8, 2.6, 3.4];
// 按格数放大效果：开关类、整数类和负面代价不放大（背包结算和说明文字共用）
export const NO_SCALE = new Set(['homing', 'toxSpread', 'waveBuff', 'count', 'pierce', 'chainJumps', 'turret', 'echo', 'echoFull', 'double', 'noDecay', 'backDouble', 'revive', 'turretCount', 'shieldStart', 'perfectCrit', 'flash', 'perfectVolley', 'shieldRegen', 'resMax']);
export const scaleEff = (o, k) => (k === 1 ? o : Object.fromEntries(Object.entries(o).map(([a, v]) => [a, a.startsWith('T_') || NO_SCALE.has(a) || v < 0 ? v : +(v * k).toFixed(3)])));
const SHAPES = {
  keycap: S2, monitor4k: S2, projector: S2, gpu4060: S2, printer: S2, curved: S3, cloudsrv: S2, printer3d: SQ, subwoofer: S2,
  switch: S2, gpu4090: S2, dish: SQ, tower5g: S3, gpu5090: S2, datacenter: SQ, quantum: SQ,
  aicluster: SQ, supercomp: SQ, printfarm: SQ, stadium: S3, backbone: S3, macrokb: S3, cryostorm: S2, archive: S2,
  pad: S2, wrist: S2, psu: S2, ups: S2, arm: SL, aircool: S2, aio: S2, nas: S2, mobo: SQ, chair: SQ, radiator: S3,
  rack: S3, pro8k: S3, monitorsp: S2, dualpsu: S2, ln2: S2,
};
// 新武器：毒、减速、机器人
const NEW_WEAPONS = {
  lipo: W({ name: '鼓包锂电池', abbr: '鼓包', type: 'meteor', tags: ['power'], pattern: '....x.......x...', dmg: 10, price: 15, voice: 'low', tone: 3, p: { poison: 0.7, radius: 2.4 } }),
  malware: W({ name: '宏病毒文档', abbr: '宏病毒', type: 'chain', tags: ['net', 'storage'], pattern: 'x.......x.......', dmg: 12, minTier: 1, price: 18, voice: 'pluck', tone: 2, p: { jumps: 4, poison: 0.6 } }),
  chiller: W({ name: '工业冷水机', abbr: '冷水机', type: 'ring', tags: ['cooling'], shape: S2, pattern: 'x.......x.......', dmg: 9, minTier: 0, price: 16, voice: 'glass', tone: 1, p: { slow: 0.5, radius: 3.5 } }),
  cryogun: W({ name: '液氮喷枪', abbr: '喷枪', type: 'spread', tags: ['cooling'], pattern: 'x...x...x...x...', dmg: 5, minTier: 1, price: 18, voice: 'glass', tone: 4, p: { pellets: 6, cone: 0.9, slow: 0.35 } }),
  roomba: W({ name: '扫地机器人', abbr: '扫地机', type: 'drone', tags: ['periph'], pattern: 'x...x...x...x...', dmg: 7, price: 15, voice: 'marimba', tone: 0, p: { speed: 16 } }),
  uav: W({ name: '航拍无人机', abbr: '无人机', type: 'drone', tags: ['display', 'net'], shape: S2, pattern: 'x.x...x.x...x...', dmg: 6, minTier: 1, price: 17, voice: 'marimba', tone: 2, p: { speed: 22, homing: 1 } }),
  robodog: W({ name: '四足机械狗', abbr: '机械狗', type: 'drone', tags: ['periph', 'power'], shape: SQ, pattern: 'x.......x.......', dmg: 14, minTier: 2, price: 20, voice: 'low', tone: 1, p: { speed: 14, boom: 1.6 } }),
};
// 新饰品
const NEW_ACC = {
  // 毒
  leak: A({ name: '内存泄漏插件', abbr: '泄漏', tier: 0, tags: ['storage'], price: 12, adj: { poison: 0.3 } }),
  dirtydata: A({ name: '脏数据包', abbr: '脏数据', tier: 1, tags: ['net'], price: 26, stats: { poison: 0.08 }, adj: { poison: 0.35 } }),
  rootkit: A({ name: '后门程序', abbr: '后门', tier: 2, tags: ['net', 'storage'], price: 46, stats: { poison: 0.12, toxSpread: 1 }, adj: { poison: 0.3, dmg: 0.1 } }),
  // 减速
  underclock: A({ name: '降频驱动', abbr: '降频', tier: 0, tags: ['cooling'], price: 12, adj: { slow: 0.35 } }),
  condenser: A({ name: '冷凝管', abbr: '冷凝管', tier: 1, tags: ['cooling'], price: 26, stats: { chillDmg: 0.15 }, adj: { slow: 0.3 } }),
  coldplate: A({ name: '液冷冷头', abbr: '冷头', tier: 2, tags: ['cooling', 'gpu'], price: 46, stats: { chillDmg: 0.25, slow: 0.1 }, adj: { dmg: 0.15, slow: 0.25 } }),
  // 机器人
  charger: A({ name: '自动回充座', abbr: '回充座', tier: 0, tags: ['power', 'periph'], price: 13, adj: { dmg: 0.2, count: 1 } }),
  firmware: A({ name: '机器人固件', abbr: '固件', tier: 1, tags: ['periph'], price: 28, stats: { droneDmg: 0.25 }, adj: { crit: 0.1, homing: 1 } }),
  // 强力但有代价
  miner: A({ name: '挖矿机', abbr: '矿机', tier: 2, tags: ['gpu'], shape: S2, price: 40, stats: { dmg: 0.3, speed: -0.12, maxHp: -8 } }),
  jailbreak: A({ name: '越狱固件', abbr: '越狱', tier: 1, tags: ['periph'], price: 24, stats: { crit: 0.15, critDmg: 0.35, armor: -3 } }),
  allnight: A({ name: '通宵模式', abbr: '通宵', tier: 1, tags: ['power'], price: 24, stats: { dmg: 0.15, speed: 0.08, maxHp: -10 } }),
  gacha: A({ name: '抽卡芯片', abbr: '抽卡', tier: 0, tags: ['storage'], price: 12, stats: { luck: 1.5, interest: -3 } }),
  glasscannon: A({ name: '裸奔散热', abbr: '裸奔', tier: 2, tags: ['cooling', 'gpu'], price: 42, stats: { dmg: 0.35, armor: -5, regen: -0.3 } }),
  // 经验
  course: A({ name: '在线课程', abbr: '网课', tier: 0, tags: ['display'], price: 11, stats: { xpPct: 0.25 } }),
  docs: A({ name: '官方文档', abbr: '文档', tier: 0, tags: ['storage'], price: 11, stats: { xpPct: 0.15, pickupPct: 0.25 } }),
  mentor: A({ name: '大佬内推', abbr: '内推', tier: 1, tags: ['net'], price: 22, stats: { xpPct: 0.45, coinPct: -0.15 } }),
};
const NEW_GEMS = {
  malachite: G({ name: '孔雀石', abbr: '孔雀石', price: 10, w: { poison: 0.3 }, a: { poison: 0.06 } }),
  cryolite: G({ name: '冰晶石', abbr: '冰晶石', price: 10, w: { slow: 0.3 }, a: { chillDmg: 0.04 } }),
};
// 角色专属：只会在商店小概率出现给对应角色，每件强化她的被动或技能；三件凑齐有套装效果。
// T_xxx = 直接获得同名天赋的效果。
const X = (o) => A({ tier: 1, price: 30, tags: [], excl: true, ...o });
const EXCLUSIVE = {
  w_conch: X({ owner: 'whale', name: '鲸歌海螺', abbr: '海螺', stats: { T_w_tide: 1, skillRate: 0.15 }, perk: '大饭团后 1 拍再滚一个 60% 的小饭团' }),
  w_vault: X({ owner: 'whale', name: '深海金库', abbr: '金库', shape: S2, tier: 2, price: 44, stats: { T_w_compound: 1, interest: 2 }, perk: '利息上限翻倍，每 8 碎片给 1 利息' }),
  w_bone: X({ owner: 'whale', name: '鲸骨护符', abbr: '鲸骨', stats: { T_w_bulk: 1, T_w_whalefall: 1 }, perk: '最大生命 +12、受到伤害 -1；扔大饭团时回复 20% 生命' }),
  c_scroll: X({ owner: 'claude', name: '宪法卷轴', abbr: '卷轴', stats: { T_c_careful: 1, T_c_closeup: 1 }, perk: '定格几率 15%，定格的怪受伤 +65%' }),
  c_amulet: X({ owner: 'claude', name: '安全护符', abbr: '护符', stats: { T_c_guard: 1, T_c_refuse: 1 }, perk: '护盾上限 3、补得更快；护盾挡下攻击时定格周围的怪' }),
  c_lens: X({ owner: 'claude', name: '分镜取景器', abbr: '取景器', shape: S2, tier: 2, price: 44, stats: { T_c_long: 1, skillRate: 0.2 }, perk: '分镜冻结持续 +1 小节，框更大' }),
  g_palette: X({ owner: 'gpt', name: '龙鳞调色盘', abbr: '调色盘', stats: { T_g_hd: 1, turretDmg: 0.2 }, perk: '贴纸炮台伤害 +60%，同时最多 4 座' }),
  g_clapper: X({ owner: 'gpt', name: '导演场记板', abbr: '场记板', stats: { T_g_director: 1 }, perk: '分身伤害 100%，持续 +2 小节' }),
  g_tablet: X({ owner: 'gpt', name: '无限画布', abbr: '画布', shape: S2, tier: 2, price: 44, stats: { T_g_remix: 1, T_g_fast: 1 }, perk: '完美踩拍贴下炮台；所有炮台射速翻倍' }),
  m_astro: X({ owner: 'gemini', name: '双子星盘', abbr: '星盘', stats: { T_m_context: 1 }, perk: '分身复制 70%' }),
  m_earring: X({ owner: 'gemini', name: '双子耳坠', abbr: '耳坠', stats: { T_m_guard: 1, T_m_flash: 1 }, perk: '普通拍完美也换位炸星光，无敌更久并回 2 血' }),
  m_core: X({ owner: 'gemini', name: '星链核心', abbr: '星核', shape: S2, tier: 2, price: 44, stats: { T_m_link: 1, T_m_pro: 1 }, perk: '星链 +1 小节、伤害 +50%；技能充能 +30%' }),
};
export const EXCL_SETS = {
  whale: { name: '大鲸吞', g: { T_w_stable: 1, T_w_lucky: 1, waveBuff: 1 }, text: '稳定发挥 +35% 伤害，碎片 +45%；扔大饭团后 2 小节全部伤害 ×1.5' },
  claude: { name: '宪法 AI', g: { T_c_shatter: 1, T_c_restraint: 1, frozenDmg: 0.25 }, text: '定格的怪碎裂伤害周围，再 +25% 受伤；完美踩拍技能充能 +8' },
  gpt: { name: 'Sora 片场', g: { T_g_series: 1, T_g_multimodal: 1 }, text: '视频回放一次 2 个分身；每种不同武器 +5% 伤害' },
  gemini: { name: '双子座', g: { T_m_crack: 1, T_m_three: 1 }, text: '再多一个分身；星链扫过的怪护甲归零' },
};

export const ITEMS = { ...WEAPONS, ...EVOLVED, ...ACCESSORIES, ...GEMS, ...CONSUMABLES, ...NEW_WEAPONS, ...NEW_ACC, ...NEW_GEMS, ...EXCLUSIVE };
for (const [id, sh] of Object.entries(SHAPES)) ITEMS[id].shape = sh;
export const cellCount = (id) => ITEMS[id].shape.length;
export const KIND_NAME = { weapon: '武器', acc: '饰品', gem: '宝石', consumable: '道具' };
export const POOL = {
  weapon: [...Object.keys(WEAPONS), ...Object.keys(NEW_WEAPONS)], evolved: Object.keys(EVOLVED), acc: [...Object.keys(ACCESSORIES), ...Object.keys(NEW_ACC)], gem: [...Object.keys(GEMS), ...Object.keys(NEW_GEMS)], consumable: Object.keys(CONSUMABLES), excl: Object.keys(EXCLUSIVE),
};

// ---------------- 相邻组合（两件特定物品边相邻时触发） ----------------
// a / b 是物品 id 列表；wa 加给 a 侧的武器，wb 加给 b 侧的武器，g 是全局。
const GPU = ['gpu4060', 'gpu4090', 'gpu5090'];
const CPU = ['cpu5', 'cpu9'];
export const COMBOS = [
  { id: 'vram', name: '显存充足', a: GPU, b: ['ddr4', 'ddr5', 'hbm'], wa: { dmg: 0.25 }, desc: '显卡伤害 +25%。' },
  { id: 'oc', name: '超频', a: [...GPU, ...CPU], b: ['aircool', 'aio', 'ln2', 'paste'], wa: { dmg: 0.2, crit: 0.1 }, desc: '显卡 / CPU 伤害 +20%，暴击率 +10%。' },
  { id: 'kbm', name: '键鼠套装', a: ['keycap'], b: ['mouse'], wa: { count: 1, homing: 1 }, wb: { count: 1, homing: 1 }, desc: '键盘和鼠标都多 1 发，并且追踪。' },
  { id: 'lan', name: '千兆内网', a: ['cable', 'switch', 'tower5g'], b: ['nic', 'ont', 'optics', 'rj45'], wa: { chainJumps: 3, noDecay: 1 }, desc: '闪电多跳 3 次，而且每跳不减伤。' },
  { id: 'chorus', name: '合唱', a: ['speaker', 'subwoofer', 'anc'], b: ['soundcard', 'hifi', 'mic'], wa: { area: 0.3, echo: 1, echoFull: 1 }, desc: '波纹范围 +30%，并且满伤害回响。' },
  { id: 'print', name: '打印套装', a: ['printer', 'printer3d'], b: ['ink'], wa: { turret: 1, dmg: 0.4 }, desc: '炮台 +1，炮台伤害 +40%。' },
  { id: 'burn', name: '刻录机', a: ['cd', 'disc', 'floppy'], b: ['hdd', 'ssd', 'nas'], wa: { dmg: 0.3, backDouble: 1 }, desc: '光盘类伤害 +30%，回旋飞回时伤害翻倍。' },
  { id: 'dualscreen', name: '双屏办公', a: ['monitor4k', 'curved'], b: ['arm', 'monitor4k', 'curved'], wa: { count: 2 }, wb: { count: 2 }, desc: '屏幕类武器弹片 +2。' },
  { id: 'cloudnative', name: '云原生', a: ['cloudsrv', 'datacenter'], b: ['nas', 'cloudvip', 'rack'], wa: { count: 1 }, desc: '每次多落 1 颗流星。' },
  { id: 'multicore', name: '多核调度', a: CPU, b: ['mobo'], wa: { count: 2 }, desc: 'CPU 飞弹数量 +2。' },
  { id: 'meeting', name: '视频会议', a: ['webcam'], b: ['mic', 'anc'], wa: { critDmg: 0.5, crit: 0.15 }, wb: { dmg: 0.2 }, desc: '摄像头暴击率 +15%，暴击伤害 +50%。' },
  { id: 'teatime', name: '下午茶', a: ['coffee'], b: ['plant'], g: { regen: 0.4, maxHp: 10 }, desc: '每小节多回 0.4 血，最大生命 +10。' },
  { id: 'overtime', name: '熬夜套餐', a: ['coffee'], b: ['chair', 'pad'], g: { speed: 0.1, skillRate: 0.2 }, desc: '移动速度 +10%，技能充能 +20%。' },
  { id: 'debug', name: '调试模式', a: ['duck'], b: ['keycap', 'switches'], g: { perfWin: 0.03 }, desc: '完美判定 +30 毫秒。' },
  { id: 'era5g', name: '5G 时代', a: ['tower5g'], b: ['dish'], wa: { dmg: 0.4 }, wb: { dmg: 0.4 }, desc: '基站和卫星天线伤害 +40%。' },
  { id: 'redundant', name: '冗余备份', a: ['ups'], b: ['psu', 'dualpsu', 'adapter'], g: { shieldRegen: 1 }, desc: '战斗中每 8 小节补 1 层护盾。' },
];

// ---------------- 说明文字 ----------------
export function gemEffect(def, tier, host) {
  const src = host === 'weapon' ? def.w : def.a;
  const out = {};
  for (const [k, v] of Object.entries(src)) {
    if (def.int && def.int.includes(k)) out[k] = v * GEM_INT[tier];
    else if (k === 'homing' || k === 'echo') out[k] = v;
    else if (v < 0) out[k] = v; // 紫水晶的减伤不随品阶变
    else out[k] = v * GEM_MULT[tier];
  }
  return out;
}

export function weaponSlots(def, tier) { return Math.min(MAX_SLOTS, (def.slots || 0) + TIER_SLOTS[tier]); }
export function accSlots(def) { return ACC_SLOTS[def.tier]; }
export function slotsOf(def, tier) { return def.kind === 'weapon' ? weaponSlots(def, tier) : def.kind === 'acc' ? accSlots(def) : 0; }

export function describe(id, tier = 0) {
  const d = ITEMS[id];
  if (d.kind === 'weapon') {
    const extra = [];
    if (d.p.pierce) extra.push(`穿透 ${d.p.pierce >= 99 ? '全部' : d.p.pierce}`);
    if (d.p.homing) extra.push('追踪');
    if (d.p.boom) extra.push('命中爆炸');
    if (d.p.jumps) extra.push(`跳 ${d.p.jumps} 次${d.p.noDecay ? '不减伤' : '，每跳 -15%'}`);
    if (d.p.pellets) extra.push(`${d.p.pellets} 片弹片`);
    if (d.p.n) extra.push(`${d.p.n} 个环绕物`);
    if (d.p.extra) extra.push('每次多 1 发');
    if (d.p.freeze) extra.push(`命中 ${Math.round(d.p.freeze * 100)}% 定格`);
    if (d.p.burn) extra.push(`自带过热 ${Math.round(d.p.burn * 100)}%，灼烧无视护甲`);
    if (d.p.armorPen) extra.push(`自带破甲 ${d.p.armorPen}`);
    if (d.p.poison) extra.push(`自带中毒 ${Math.round(d.p.poison * 100)}%`);
    if (d.p.slow) extra.push(`命中减速 ${Math.round(d.p.slow * 100)}%`);
    const evo = EVOLUTIONS.find((e) => e.from === id);
    const evoText = evo ? `进化：蓝色或橙色时挨着「${ITEMS[evo.with].name}」，会进化成橙色「${ITEMS[evo.into].name}」。` : '';
    const from = d.evolved ? EVOLUTIONS.find((e) => e.into === id) : null;
    const fromText = from ? `由「${ITEMS[from.from].name}」进化而来。` : '';
    const big = cellCount(id) > 1 ? `占 ${cellCount(id)} 格，伤害 ×${SIZE_W[cellCount(id) - 1]}${cellCount(id) >= 3 ? '，笨重：相邻加成减半' : ''}。` : '';
    return big + `${TYPE_TEXT[d.type]}${extra.length ? '（' + extra.join('，') + '）' : ''}。伤害 ${Math.round(d.dmg * TIER_DMG[tier] * SIZE_W[cellCount(id) - 1])}${d.every2Bars ? '，每 2 小节一次' : ''}。${evoText}${fromText}`;
  }
  if (d.kind === 'acc') {
    const parts = [];
    // 多格饰品：直接给结算后的数值（和背包里实际生效的一致）
    const k = SIZE_A[d.shape.length - 1];
    const stats = scaleEff(d.stats, k), adj = scaleEff(d.adj, k);
    if (Object.keys(adj).length) parts.push('相邻武器：' + effectText(adj));
    const gain = Object.fromEntries(Object.entries(stats).filter(([key, v]) => !(v < 0) && !key.startsWith('T_')));
    const cost = Object.fromEntries(Object.entries(stats).filter(([, v]) => v < 0));
    if (d.perk) parts.push(d.perk);
    if (Object.keys(gain).length) parts.push(effectText(gain));
    if (Object.keys(cost).length) parts.push('代价：' + effectText(cost));
    const evo = EVOLUTIONS.filter((e) => e.with === id);
    if (evo.length) parts.push('进化催化：' + evo.map((e) => `挨着蓝色以上的「${ITEMS[e.from].name}」→「${ITEMS[e.into].name}」`).join('；'));
    return parts.join('。') + '。';
  }
  if (d.kind === 'gem') {
    return `镶在武器上：${effectText(gemEffect(d, tier, 'weapon'))}。镶在饰品上：${effectText(gemEffect(d, tier, 'acc'))}。`;
  }
  return d.desc;
}
