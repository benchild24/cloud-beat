// 关卡、怪物、小 Boss、大 Boss、商店品阶概率、经济数值。
// 一关约 2.5 分钟：前 44 小节（110 秒）刷怪，第 12 和 28 小节各来一个小 Boss，第 44 小节大 Boss 登场，打倒它就过关。

// ---------------- 怪物 ----------------
// frames 指向怪物合图；新怪先借用老怪的图并染色（tint），等美术出图后换掉。
// armorK：这种怪的护甲 = 关卡护甲（armor）× armorK。护甲按次减伤，过热（DoT）无视护甲，破甲抵消护甲。
export const ENEMIES = {
  slime: { armorK: 0.8, name: '乱码团子', hp: 10, speed: 3.2, dmg: 4, radius: 0.55, size: 1.3, frames: [0, 1], weight: 1, desc: '被噪声搅乱的一团字符。每到拍子就往前蹦一下——其实它只是想跟着音乐跳舞。' },
  bat: { armorK: 0.3, name: '垃圾邮件蝙蝠', hp: 4, speed: 5.0, dmg: 4, radius: 0.4, size: 1.1, frames: [2, 3], weight: 0.5, desc: '成群结队地飞来，翅膀是没人拆开的信封。数量多，但一碰就散。' },
  popup: { armorK: 0.8, name: '弹窗小精灵', hp: 15, speed: 2.4, dmg: 5, radius: 0.55, size: 1.35, frames: [4, 5], weight: 1.5, desc: '总想站在远处给你发广告。打掉它的时候，记得点右上角的叉。' },
  snail: { armorK: 1.6, name: '卡顿蜗牛', hp: 45, speed: 0.95, dmg: 8, radius: 0.8, size: 1.7, frames: [6, 7], weight: 3, desc: '壳是一个永远转不完的加载圈。走过的地方黏糊糊的，会让你变慢。' },
  ghost: { armorK: 0.6, name: '404 幽灵', hp: 12, speed: 1.3, dmg: 6, radius: 0.5, size: 1.3, frames: [8, 9], weight: 1.5, desc: '找不到自己该在哪里，所以每小节都会突然闪现到别处。' },
  worm: { armorK: 0.8, name: '蠕虫病毒', hp: 13, speed: 2.8, dmg: 5, radius: 0.5, size: 1.25, frames: [0, 1], tint: [0.65, 1, 0.55], weight: 1.5, desc: '会自我复制的小绿虫。打散一次会分成两只小的。' },
  wormlet: { armorK: 0.3, name: '蠕虫碎片', hp: 5, speed: 3.6, dmg: 3, radius: 0.35, size: 0.85, frames: [0, 1], tint: [0.65, 1, 0.55], weight: 0.3, desc: '蠕虫病毒分裂出来的小家伙，跑得更快。', hidden: true },
  trojan: { armorK: 1.6, name: '特洛伊木马', hp: 50, speed: 1.3, dmg: 9, radius: 0.85, size: 1.8, frames: [6, 7], tint: [1, 0.78, 0.55], weight: 3, desc: '看起来像个礼物。靠近你的时候会打开，放出一群垃圾邮件蝙蝠。' },
  bot: { armorK: 1.2, name: '爬虫机器人', hp: 18, speed: 2.0, dmg: 6, radius: 0.55, size: 1.35, frames: [4, 5], tint: [0.7, 0.75, 0.85], weight: 1.8, desc: '在第 2、4 拍朝你猛冲一下，节奏很死板——看准了就能闪开。' },
  firewall: { armorK: 2.2, name: '防火墙', hp: 65, speed: 0.5, dmg: 8, radius: 0.9, size: 1.8, frames: [6, 7], tint: [1, 0.55, 0.5], weight: 3.5, desc: '几乎不动，每 2 小节向四周喷一圈火花。离远一点就好。' },
};

// ---------------- 精英 ----------------
export const ELITE = { hp: 3.5, size: 1.35, heal: 6 };
export const ELITE_AFFIXES = {
  swift: { name: '加速', desc: '移动速度 ×1.6' },
  tough: { name: '加厚', desc: '血量再 ×1.6，几乎不会被击退' },
  split: { name: '分裂', desc: '被打败时分裂成 3 个乱码团子' },
  charge: { name: '节拍冲锋', desc: '每小节第 4 拍蓄力，下一个强拍朝你猛冲' },
};

// ---------------- Boss 攻击模块 ----------------
// 每个模块在 16 分音符的某些步触发（at），every 是“每几小节一次”。
// fan 扇形弹 / ring 一圈弹 / spiral 螺旋 / summon 召唤 / xrain 关闭按钮雨（落点预警）/ charge 冲锋 / teleport 闪现 / trail 留黏液 / slow 减速领域
const fan = (n, spread = 0.25, speed = 6, at = [0], every = 1) => ({ k: 'fan', n, spread, speed, at, every });
const ring = (n, speed = 5, at = [0], every = 1) => ({ k: 'ring', n, speed, at, every });
const spiral = (arms = 2, speed = 4.5, step = 0.55) => ({ k: 'spiral', arms, speed, step });
const summon = (type, n, every = 2) => ({ k: 'summon', type, n, every, at: [0] });
const xrain = (n, every = 1) => ({ k: 'xrain', n, every, at: [0] });
const charge = (every = 1, power = 15) => ({ k: 'charge', every, power });
const teleport = (every = 2) => ({ k: 'teleport', every });
const trail = () => ({ k: 'trail' });
const slow = (every = 4) => ({ k: 'slow', every });

// 小 Boss：用怪物图放大 + 染色。hp 会乘以关卡倍率。
export const MINIBOSSES = {
  bigslime: { name: '巨型乱码团', base: 'slime', hp: 180, size: 2.6, tint: [1, 0.9, 1], speed: 2.2, mods: [summon('slime', 2, 4)], hop: 1, onDeath: ['slime', 4] },
  batking: { name: '垃圾邮件群主', base: 'bat', hp: 140, size: 2.5, tint: [1, 0.85, 0.7], speed: 3.0, mods: [summon('bat', 3, 4), fan(5, 0.3, 5.5, [8], 2)] },
  adboss: { name: '弹窗总管', base: 'popup', hp: 170, size: 2.5, tint: [1, 0.8, 0.9], speed: 1.8, keepAway: 7, mods: [fan(5, 0.25, 5.5, [0]), ring(8, 4.5, [8], 2)] },
  snailking: { name: '无限加载蜗牛', base: 'snail', hp: 300, size: 2.8, tint: [0.9, 0.95, 1.1], speed: 0.8, mods: [trail(), ring(10, 4, [0], 2)] },
  ghostlord: { name: '404 领主', base: 'ghost', hp: 190, size: 2.5, tint: [0.85, 0.8, 1.15], speed: 1.2, mods: [teleport(2), spiral(2, 4.2)] },
  bigtrojan: { name: '特洛伊巨马', base: 'trojan', hp: 300, size: 2.9, tint: [1, 0.75, 0.5], speed: 1.4, mods: [charge(2, 13), summon('bat', 3, 4)] },
  crawler: { name: '爬虫母机', base: 'bot', hp: 220, size: 2.6, tint: [0.7, 0.75, 0.9], speed: 1.8, mods: [charge(1, 12), fan(3, 0.35, 6, [8])] },
  fwcore: { name: '防火墙中枢', base: 'firewall', hp: 350, size: 2.8, tint: [1, 0.5, 0.45], speed: 0.3, mods: [ring(12, 4.2, [0]), spiral(3, 3.8, 0.4)] },
  wormqueen: { name: '蠕虫女王', base: 'worm', hp: 220, size: 2.6, tint: [0.6, 1, 0.5], speed: 1.6, mods: [summon('worm', 2, 4), ring(8, 4.5, [8], 2)] },
};

// 大 Boss：三阶段（血量 66% / 33% 切换），第 10 关有第四阶段。hp 乘关卡倍率。
export const BOSSES = {
  queen: { name: '无限弹窗女王', hp: 700, size: 4.2, tint: [1, 1, 1], speed: 1.2, keepAway: 6, phases: [
    [fan(7, 0.22, 6, [0]), fan(5, 0.3, 5, [8])],
    [fan(5, 0.22, 6, [0]), summon('popup', 2, 2), spiral(2, 4.5)],
    [fan(7, 0.22, 6, [0]), xrain(6)],
  ] },
  loader: { name: '加载之王 · 转圈圈', hp: 760, size: 4.2, tint: [0.85, 0.95, 1.15], speed: 0.9, phases: [
    [ring(10, 4.5, [0]), trail()],
    [ring(12, 4.5, [0]), summon('slime', 3, 2), trail()],
    [ring(16, 4.2, [0, 8]), xrain(5, 2), trail()],
  ] },
  mothership: { name: '垃圾邮件母舰', hp: 820, size: 4.4, tint: [1, 0.85, 0.7], speed: 1.0, keepAway: 7, phases: [
    [summon('bat', 5, 2), fan(5, 0.3, 6, [8])],
    [summon('bat', 5, 2), spiral(2, 4.6)],
    [summon('bat', 6, 2), xrain(6, 2), fan(7, 0.2, 6.5, [8])],
  ] },
  duke404: { name: '404 公爵', hp: 880, size: 4.2, tint: [0.85, 0.8, 1.2], speed: 1.1, phases: [
    [teleport(2), fan(5, 0.28, 6, [0, 8])],
    [teleport(2), spiral(3, 4.4)],
    [teleport(1), xrain(8), spiral(2, 5)],
  ] },
  wormmother: { name: '蠕虫之母', hp: 950, size: 4.3, tint: [0.6, 1, 0.55], speed: 1.2, phases: [
    [summon('worm', 2, 2), ring(8, 4.5, [0])],
    [charge(2, 14), ring(10, 4.8, [0])],
    [summon('worm', 3, 2), charge(1, 15), spiral(2, 4.8)],
  ] },
  trojantrain: { name: '木马列车', hp: 1000, size: 4.4, tint: [1, 0.75, 0.5], speed: 1.3, phases: [
    [charge(1, 15), fan(5, 0.3, 6, [8])],
    [charge(1, 16), summon('bot', 2, 2), fan(5, 0.3, 6, [8])],
    [charge(1, 18), ring(12, 5, [8])],
  ] },
  ddos: { name: '霓虹 DDoS 云', hp: 1050, size: 4.5, tint: [1, 0.7, 1.1], speed: 1.0, keepAway: 6, phases: [
    [spiral(3, 4.6), summon('bat', 6, 2)],
    [spiral(4, 5.2, 0.45), summon('bat', 6, 2)],
    [spiral(4, 5.4, 0.45), xrain(8, 2), ring(12, 4.5, [8], 2)],
  ] },
  colossus: { name: '防火墙巨像', hp: 1100, size: 4.8, tint: [1, 0.5, 0.45], speed: 0.6, phases: [
    [ring(14, 4.4, [0]), ring(14, 4.4, [8])],
    [ring(14, 4.6, [0]), fan(7, 0.2, 6.5, [8]), summon('firewall', 1, 4)],
    [ring(18, 4.8, [0, 8]), xrain(8, 2)],
  ] },
  ransom: { name: '勒索软件魔女', hp: 1150, size: 4.4, tint: [0.75, 1, 0.8], speed: 1.2, phases: [
    [xrain(6), fan(5, 0.25, 6.2, [8])],
    [slow(4), spiral(3, 4.8), xrain(4, 2)],
    [xrain(10), spiral(3, 5.2), charge(2, 16)],
  ] },
  llm: { name: '失控的大模型', hp: 1300, size: 5.2, tint: [1.1, 1.05, 1.1], speed: 1.2, phases: [
    [spiral(4, 4.8), fan(7, 0.2, 6.5, [8]), summon('worm', 3, 2)],
    [ring(16, 4.8, [0]), xrain(8), charge(2, 16)],
    [spiral(5, 5.2, 0.45), ring(16, 5, [8]), xrain(10, 2), summon('bot', 2, 2)],
    [spiral(6, 6, 0.4), ring(20, 5.6, [0, 8]), xrain(12), charge(1, 18)],
  ] },
};

// ---------------- 关卡 ----------------
// hp / dmg：怪物血量、伤害倍率（第 8 关起陡增）。rate：每小节刷怪数（开头 → 第 44 小节）。
// pool：[类型, 权重, 从第几小节开始]。elites：精英出现的小节。surround：每几小节围一圈。
export const LEVEL_BARS = 44; // 大 Boss 登场的小节
export const MINI_BARS = [12, 28];
export const ENRAGE_BARS = 32; // 大 Boss 登场后多少小节还没打倒就狂暴
export const AREAS = {
  meadow: '清晨草原', town: '午后小镇', neon: '黄昏霓虹夜城', server: '午夜机房',
};
export const LEVELS = [
  { area: 'meadow', hp: 1.0, dmg: 1.0, armor: 0, rate: [1.3, 2.8], pool: [['slime', 8, 0], ['bat', 3, 10]], minis: ['bigslime', 'batking'], boss: 'queen' },
  { area: 'meadow', hp: 1.4, dmg: 1.12, armor: 0, rate: [1.7, 3.5], pool: [['slime', 7, 0], ['bat', 3, 4], ['popup', 2, 12]], elites: [20], minis: ['batking', 'adboss'], boss: 'loader' },
  { area: 'meadow', hp: 1.9, dmg: 1.25, armor: 0, rate: [2.4, 4.6], pool: [['slime', 6, 0], ['bat', 3, 0], ['popup', 2, 6], ['snail', 1, 14]], elites: [16, 34], minis: ['adboss', 'snailking'], boss: 'mothership' },
  { area: 'town', hp: 2.5, dmg: 1.42, armor: 0, rate: [2.8, 5.2], pool: [['slime', 5, 0], ['ghost', 2, 0], ['popup', 2, 6], ['worm', 3, 10]], elites: [14, 30], surround: 10, minis: ['ghostlord', 'wormqueen'], boss: 'duke404' },
  { area: 'town', hp: 3.2, dmg: 1.6, armor: 1, rate: [3.0, 5.6], pool: [['bat', 3, 0], ['worm', 4, 0], ['snail', 1, 6], ['trojan', 1, 12]], elites: [10, 24, 36], surround: 10, minis: ['wormqueen', 'bigtrojan'], boss: 'wormmother' },
  { area: 'town', hp: 4.0, dmg: 1.82, armor: 2, rate: [3.4, 6.2], pool: [['slime', 4, 0], ['ghost', 2, 0], ['trojan', 1, 4], ['bot', 3, 8]], elites: [10, 22, 34], surround: 8, minis: ['bigtrojan', 'crawler'], boss: 'trojantrain' },
  { area: 'neon', hp: 5.0, dmg: 2.05, armor: 3, rate: [3.8, 6.8], pool: [['bat', 4, 0], ['worm', 3, 0], ['bot', 3, 4], ['firewall', 1, 10], ['popup', 2, 6]], elites: [8, 18, 28, 38], surround: 8, minis: ['crawler', 'fwcore'], boss: 'ddos' },
  // 第 8 关起难度陡增
  { area: 'neon', hp: 6.0, dmg: 2.6, armor: 4, rate: [4.4, 7.6], pool: [['slime', 4, 0], ['bot', 3, 0], ['trojan', 1, 0], ['firewall', 1, 6], ['ghost', 2, 6], ['worm', 3, 0]], elites: [6, 14, 22, 30, 38], surround: 7, minis: ['fwcore', 'ghostlord'], boss: 'colossus' },
  { area: 'neon', hp: 7.6, dmg: 3.2, armor: 6, rate: [5.0, 8.6], pool: [['bat', 4, 0], ['worm', 3, 0], ['bot', 3, 0], ['trojan', 2, 4], ['firewall', 1, 4], ['popup', 2, 0]], elites: [6, 12, 18, 26, 34, 40], surround: 6, minis: ['crawler', 'wormqueen'], boss: 'ransom' },
  { area: 'server', hp: 9.2, dmg: 4.0, armor: 9, rate: [5.6, 9.6], pool: [['slime', 3, 0], ['bat', 3, 0], ['worm', 3, 0], ['bot', 3, 0], ['trojan', 2, 0], ['firewall', 2, 0], ['ghost', 2, 0], ['popup', 2, 0]], elites: [4, 10, 16, 22, 28, 34, 40], surround: 6, minis: ['fwcore', 'bigtrojan'], boss: 'llm', finalBoss: 1.3 },
];
export const LEVEL_NAMES = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

// ---------------- 背包随关卡扩容 ----------------
// 第 1–2 关 2×2，第 3–4 关 3×2，第 5 关起 3×3。龙娘早一档。
// v0.5：背包变大、多格物品和经验升级让玩家整体变强，怪物血量按关整体放大（Boss、小 Boss 都跟着 lv.hp 走）
export const HP_SCALE = [2.0, 2.5, 2.5, 2.6, 2.6, 2.6, 3.0, 3.45, 3.8, 4.4];
LEVELS.forEach((lv, i) => { lv.hp = +(lv.hp * HP_SCALE[i]).toFixed(2); });
export function bagSize(levelIdx, charId, bonusCols = 0) {
  // 物品有 1–4 格，背包按关卡长大：3×2 → 3×3 → 4×3 → 4×4。龙娘提前两档
  const stage = levelIdx + (charId === 'gpt' ? 2 : 0);
  const [w, h] = stage >= 6 ? [4, 4] : stage >= 3 ? [4, 3] : stage >= 1 ? [3, 3] : [3, 2];
  return [w + bonusCols, h];
}
// 经验：普通怪 1、精英 4、小 Boss 15、Boss 30。升到下一级需要 90 + 6 × 当前等级，
// 一整局大约升 22 级，前两关各 1–2 级，后面每关 2–3 级
export const xpNeed = (lv) => 90 + 6 * lv;
export const STASH_SIZE = [6, 2];

// ---------------- 经济 ----------------
// 每关收入（不算利息）≈ 普通怪 12+8L+1.2L²，小 Boss 各 3+2L，大 Boss 8+6L（L 从 1 开始）
export const ECON = {
  startCoins: 15,
  normalBudget: (L) => 12 + 8 * L + 1.2 * L * L,
  miniCoins: (L) => 3 + 2 * L,
  bossCoins: (L) => 8 + 6 * L,
  priceInflation: (L) => 1 + 0.08 * L, // L = 已通过的关卡数
  rerollBase: (L) => Math.round(2 + 1.2 * L),
  rerollStep: (L) => 1 + Math.floor(L / 2),
  sellRate: 0.4,
  offers: 5,
  offersAt: (L) => (L <= 1 ? 3 : L === 2 ? 4 : 5), // L = 下一关序号。前两关选择少，第 3 关起铺开
  kindWeights: { weapon: 40, acc: 40, gem: 20 },
};

// 商店品阶概率（下一关是第几关就用第几行）：白 绿 蓝 橙
export const TIER_ODDS = [
  [100, 0, 0, 0],
  [85, 15, 0, 0],
  [70, 27, 3, 0],
  [58, 32, 9, 1],
  [45, 36, 16, 3],
  [35, 37, 22, 6],
  [25, 37, 29, 9],
  [18, 34, 35, 13],
  [12, 30, 40, 18],
  [8, 26, 42, 24],
];
// 幸运：每点把 4% 的概率从低品阶挪到高品阶
export function tierOdds(levelIdx, luck = 0) {
  const o = TIER_ODDS[Math.min(TIER_ODDS.length - 1, Math.max(0, levelIdx))].slice();
  for (let i = 0; i < Math.round(luck * 4); i++) {
    const from = o.findIndex((v) => v > 0);
    if (from >= 3) break;
    o[from] -= 1; o[Math.min(3, from + 1 + (i % 2))] += 1;
  }
  return o;
}
export function rollTier(levelIdx, luck = 0, minTier = 0) {
  const o = tierOdds(levelIdx, luck);
  let x = Math.random() * o.reduce((a, b) => a + b, 0);
  let t = 0;
  for (let i = 0; i < 4; i++) { x -= o[i]; if (x <= 0) { t = i; break; } }
  return Math.max(t, minTier);
}

// 角色天赋：在第 2、5、8 关结束后的商店里三选一
export const TALENT_LEVELS = [1, 4, 7];
