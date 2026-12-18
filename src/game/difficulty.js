// 四档难度 + 首领随机词缀。难度在选完角色后选，整局生效。
// 目标通关率（sim/balance.mjs 模拟一个“还不错的玩家”）：简单 ≈80%，中等 ≈45%，高级 ≈20%，噩梦 <10%。
// 噩梦要求成型的 build（能处理护甲：过热 / 破甲 / 大单发）和稳定的踩拍连击。

export const DIFFICULTIES = [
  { id: 'easy', name: '简单', desc: '怪物更少更脆，节拍只有四分音符。适合第一次玩。',
    hp: 0.7, dmg: 0.6, armor: 0.5, rate: 0.85, final: 0.7, chart: 0, miniAffix: [0, 0], bossAffix: [0, 1], hpVar: 0.08, coins: 1.1 },
  { id: 'normal', name: '中等', desc: '标准体验。后期出现装甲怪，Boss 战节拍会变复杂。',
    hp: 0.8, dmg: 1, armor: 1, rate: 1, final: 0.82, chart: 1, miniAffix: [0, 1], bossAffix: [1, 1], hpVar: 0.12, coins: 1 },
  { id: 'hard', name: '高级', desc: '怪物更硬，节拍有切分和重音。需要成型的 build。',
    hp: 1.0, dmg: 1.15, armor: 1.2, rate: 1.1, final: 1, chart: 2, miniAffix: [1, 1], bossAffix: [1, 2], hpVar: 0.15, coins: 1 },
  { id: 'nightmare', name: '噩梦', desc: '通关率不到一成。重甲、十六分音符、每个 Boss 两三个词缀。要么 build 成型，要么节拍够准。',
    hp: 1.35, dmg: 1.35, armor: 1.5, rate: 1.2, final: 1.1, chart: 3, miniAffix: [1, 2], bossAffix: [2, 3], hpVar: 0.18, coins: 0.95 },
];
export const DIFF = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]));

// 把难度叠到关卡表上（不改原表）
export function applyDifficulty(L, diff) {
  const d = DIFF[diff] || DIFF.normal;
  return { ...L, finalBoss: L.finalBoss ? L.finalBoss * d.final : undefined, hp: L.hp * d.hp, dmg: L.dmg * d.dmg, armor: (L.armor || 0) * d.armor, rate: L.rate.map((r) => r * d.rate), diff: d };
}

// ---------------- 首领随机词缀 ----------------
// 每个小 Boss / 大 Boss 生成时随机抽，另外血量有 ±hpVar 的浮动、可能多一个随机招式。
export const BOSS_AFFIXES = {
  armored: { name: '重甲', desc: '护甲大幅提高：需要过热、破甲或高单发伤害' },
  regen: { name: '自修复', desc: '每小节回复 1.5% 最大生命' },
  shield: { name: '防火墙', desc: '每 6 小节获得一层吸收伤害的护盾（15% 最大生命）' },
  overclock: { name: '超频', desc: '移动和弹幕速度 +25%，弹幕伤害 +20%' },
  huge: { name: '巨型', desc: '血量 +35%，体型更大，移动更慢' },
  reinforce: { name: '增援', desc: '血量降到 66% 和 33% 时叫来精英小怪' },
  extra: { name: '新招式', desc: '多一套随机攻击' },
};
const AFFIX_IDS = Object.keys(BOSS_AFFIXES);

export function rollBossAffixes(diff, mini, levelIdx) {
  const d = DIFF[diff] || DIFF.normal;
  let [lo, hi] = mini ? d.miniAffix : d.bossAffix;
  if (levelIdx >= 7) hi += 1; // 第 8 关起多一个
  if (levelIdx < 3) { lo = Math.max(0, lo - 1); hi = Math.max(0, hi - 1); } // 前三关少一个
  hi = Math.min(hi, 3);
  const n = lo + Math.floor(Math.random() * (hi - lo + 1));
  const pool = AFFIX_IDS.slice();
  // 高级 / 噩梦：第 8 关起的大 Boss 必带重甲或防火墙之一，逼玩家准备处理护甲的手段
  const out = [];
  if (!mini && levelIdx >= 7 && n > 0 && (diff === 'hard' || diff === 'nightmare')) out.push(Math.random() < 0.6 ? 'armored' : 'shield');
  while (out.length < n && pool.length) {
    const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

// 随机招式池（和 levels.js 的写法一致）
export const EXTRA_MODS = [
  { k: 'fan', n: 5, spread: 0.28, speed: 5.5, at: [8], every: 1 },
  { k: 'ring', n: 10, speed: 4.5, at: [4], every: 2 },
  { k: 'xrain', n: 4, every: 2, at: [0] },
  { k: 'spiral', arms: 2, speed: 4.2, step: 0.6 },
  { k: 'fan', n: 3, spread: 0.18, speed: 7, at: [2, 10], every: 1 },
];
