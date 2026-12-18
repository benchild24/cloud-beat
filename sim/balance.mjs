// 数值模拟：不开画面，按真实的经济、掉落、商店、三合一、进化、背包摆放规则跑很多局，
// 输出每关玩家输出 vs 怪物血量，用来调难度曲线。
// 用法：node sim/balance.mjs [whale|claude|gpt|all] [局数] [--diff=easy|normal|hard|nightmare|all] [--skill=decent|strong] [-v]
// v0.4：加入难度、护甲（过热/破甲）、首领随机词缀、踩拍连击（按玩家准度估算平均倍率）、生存估算。
import { ITEMS, TAGS, TIER_DMG, EVOLUTIONS } from '../src/game/items.js';
import { LEVELS, ENEMIES, BOSSES, MINIBOSSES, ECON, LEVEL_BARS, bagSize, STASH_SIZE } from '../src/game/levels.js';
import { CHARACTERS } from '../src/game/data.js';
import { Grid, newItem, mergeTriples, computeLoadout } from '../src/game/backpack.js';
import { rollItem, basePrice, setEarlyPool } from '../src/game/loot.js';
import { CHAR_AFFINITY } from '../src/game/affinity.js';
import { rollUpgrades, applyUpgrade } from '../src/game/upgrades.js';
import { xpNeed } from '../src/game/levels.js';
import { DIFF, DIFFICULTIES, applyDifficulty, rollBossAffixes } from '../src/game/difficulty.js';
import { PATTERNS, chartLevel, comboTier, comboMult, COMBO_TIERS } from '../src/game/rhythm.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const pos = args.filter((x) => !x.startsWith('-'));
const CHARS = !pos[0] || pos[0] === 'all' ? ['whale', 'claude', 'gpt', 'gemini'] : [pos[0]];
const RUNS = +(pos[1] || 100);
const DIFFS = opt('diff', 'all') === 'all' ? DIFFICULTIES.map((d) => d.id) : [opt('diff')];
const SKILL = opt('skill', 'decent');
const VERBOSE = args.includes('-v');
// 生存估算系数：每小节平均挨打 ≈ HURT_K × 关卡伤害系数（高手闪得更多）
const HURT_K = +opt('hurt', 0.5);

// ---------- 踩拍：玩家每个音符踩中的概率，随谱面等级下降 ----------
const NOTES_PER_BAR = PATTERNS.map((l) => l.reduce((s, p) => s + p.replace(/\./g, '').length, 0) / l.length);
function hitProb(lv) { return SKILL === 'strong' ? 0.995 - 0.006 * lv : SKILL === 'casual' ? 0.9 - 0.05 * lv : 0.975 - 0.02 * lv; }
const _cm = new Map();
// 平均连击倍率：模拟一长串音符，每次受伤（每小节 hurtP 概率）掉一档
function avgComboMult(lv, resMax, resBonus) {
  const key = lv + '|' + resMax + '|' + resBonus.toFixed(3);
  if (_cm.has(key)) return _cm.get(key);
  const p = hitProb(lv); const npb = NOTES_PER_BAR[lv]; const hurtP = SKILL === 'strong' ? 0.08 : 0.15;
  let streak = 0, sum = 0; const N = 6000;
  for (let i = 0; i < N; i++) {
    if (Math.random() < p) streak++; else streak = 0;
    if (Math.random() < hurtP / npb) { const t = comboTier(streak, resMax); streak = t > 0 ? COMBO_TIERS[t - 1].n : 0; }
    sum += comboMult(comboTier(streak, resMax), resBonus);
  }
  const v = sum / N; _cm.set(key, v); return v;
}

// 每关经验：普通怪 1、精英 4、两个小 Boss 各 15、Boss 30
const XP_STAGE = LEVELS.map((lv) => {
  let cnt = 0;
  for (let b = 0; b < LEVEL_BARS; b++) { const rate = lv.rate[0] + (lv.rate[1] - lv.rate[0]) * b / LEVEL_BARS; const pool = lv.pool.filter((p) => b >= p[2]); const tw = pool.reduce((s, p) => s + p[1], 0); for (const [t, w] of pool) cnt += rate * w / tw * (t === 'bat' ? 3 : 1); }
  return cnt + 60 + (lv.elites || []).length * 4;
});
// ---------- 每小节输出估算 ----------
// single：打单个目标（Boss）；crowd：打一群怪时的有效输出（范围、穿透、连锁会放大）。perHit：平均每次命中伤害（算护甲用）
function weaponOutput(w, st) {
  const d = w.def; const P = d.p;
  let hits = w.pattern.filter(Boolean).length; if (d.every2Bars) hits /= 2;
  const per = w.dmg * w.dmgMult;
  const critM = st.noCrit ? 1 : 1 + Math.min(1, st.crit + w.crit) * (st.critDmg + w.critDmg);
  const echo = w.echo ? (w.echoFull ? 2 : 1.5) : 1;
  const n = 1 + w.count + (P.extra || 0);
  const area = 1 + w.area;
  let single = 0, crowd = 0;
  switch (w.type) {
    case 'shot': { const pierce = (P.pierce || 0) + w.pierce; single = n; crowd = n * (1 + Math.min(4, pierce) * 0.45) * (P.boom ? 2.2 * area : 1); break; }
    case 'spread': { const pel = (P.pellets || 5) + w.count; single = pel * 0.35; crowd = pel * 0.7 * area; break; }
    case 'burst': single = n * 0.8; crowd = n * (1 + w.pierce * 0.4); break;
    case 'drone': single = n; crowd = n * (P.boom ? 2.2 * area : 1.1); break;
    case 'beam': single = n; crowd = n * 2.5 * area * (P.width || 1) ** 0.5; break;
    case 'ring': single = n; crowd = n * 4 * area * ((P.radius || 4.6) / 4.6) ** 2 * 0.6; break;
    case 'chain': { const j = (P.jumps || 3) + w.count + w.chainJumps; single = 1; let c = 0, k = 1; for (let i = 0; i <= j; i++) { c += k; k *= w.noDecay ? 1 : 0.85; } crowd = c; break; }
    case 'boomer': single = n * 1.6 * (w.backDouble ? 1.5 : 1); crowd = n * 3 * (P.size || 1) * area * (w.backDouble ? 1.5 : 1); break;
    case 'meteor': single = n; crowd = n * 3.5 * area * ((P.radius || 2.6) / 2.6) ** 2; break;
    case 'orbit': { const k = (P.n || 2) + w.count; hits = 4; single = k * 0.25; crowd = k * 0.9 * area; break; }
    case 'turret': { const max = 2 + w.turret + w.count + st.turretCount; const live = Math.min(max, (P.life || 4) / (d.every2Bars ? 2 : 1)); hits = 4 * (st.turretFast ? 2 : 1); const tm = 1 + st.turretDmg; single = live * tm; crowd = live * tm * 1.1; break; }
  }
  const base = hits * per * critM * echo;
  const perfect = (w.onPerfect || 0) + (st.perfectVolley ? 1 : 0); // 每拍最多触发一次，玩家每小节约 2.5 次
  const extra = perfect * (SKILL === 'strong' ? 3.2 : 2.5) * per * critM;
  const perHit = per * critM * (w.type === 'turret' ? 0.5 * (1 + st.turretDmg) : 1);
  return { single: base * single + extra, crowd: base * crowd + extra * 1.5, perHit, burn: st.burn + (w.burn || 0), pen: st.armorPen + (w.armorPen || 0), poison: (st.poison + (w.poison || 0)) * 1.33, slow: st.slow + (w.slow || 0) };
}
// 护甲后的系数：每次命中减（护甲 − 破甲），最少 20%；过热按护甲前伤害另算
const armorFactor = (perHit, arm, pen) => { const a = Math.max(0, arm - pen); return a <= 0 ? 1 : Math.max(0.2, 1 - a / Math.max(1e-6, perHit)); };

function buildPower(g, armCrowd = 0, armBoss = 0, chartN = 0, chartB = 0) {
  const lo = computeLoadout(g.bag, CHARACTERS[g.char], g.char, {}, g.bonus);
  const st = lo.stats;
  const mN = avgComboMult(chartN, st.resMax, st.resBonus), mB = avgComboMult(chartB, st.resMax, st.resBonus);
  let single = 0, crowd = 0, slowAny = 0;
  for (const w of lo.weapons) {
    const o = weaponOutput(w, st);
    // Gemini：分身复制 50%（星链期间 100%，约占 1/5 时间），炮台和环绕物不复制
    const twin = g.char === 'gemini' && w.type !== 'turret' && w.type !== 'orbit' ? 1.6 : 1;
    o.single *= twin; o.crowd *= twin;
    const chill = o.slow > 0 || st.slow > 0 ? 1 + st.chillDmg : 1;
    slowAny = Math.max(slowAny, Math.min(0.6, o.slow));
    single += o.single * mB * chill * (armorFactor(o.perHit * mB, armBoss, o.pen) + o.burn + o.poison);
    crowd += o.crowd * mN * chill * (armorFactor(o.perHit * mN, armCrowd, o.pen) + o.burn + o.poison);
  }
  const hoard = 1 + (st.hoard ? Math.min(0.6, g.shards / 1000) : 0);
  if (st.flash) crowd += lo.weapons.reduce((s, w) => s + w.dmg * w.dmgMult, 0) * 0.25 * 6;
  if (st.netChain) crowd *= 1 + st.netChain * 0.6;
  if (g.char === 'gpt') { const s = 6 * LEVELS[g.lvl].hp ** 0.5 * (1 + st.turretDmg) * 3 * 4; single += s * armorFactor(6 * LEVELS[g.lvl].hp ** 0.5, armBoss, st.armorPen); crowd += s; }
  const pow = lo.weapons.reduce((s, w) => s + w.dmg * w.dmgMult, 0);
  // Gemini 星链：2 小节、每半拍扫一次，按充能约 10 小节一次；完美换位的星光另算
  const skill = g.char === 'gemini' ? (10 + pow * 0.3) * 16 / 10 * 0.6 + pow * 0.25 * 0.5 : (20 + pow * 1.2) / 10;
  return { single: single * hoard + skill, crowd: crowd * hoard + skill * 4, lo, st, mN, mB, slowAny };
}

// ---------- 需求 ----------
function levelNeeds(L, diff) {
  const lv = applyDifficulty(LEVELS[L], diff);
  let hp = 0, cnt = 0, armK = 0;
  for (let b = 0; b < LEVEL_BARS; b++) {
    const rate = lv.rate[0] + (lv.rate[1] - lv.rate[0]) * b / LEVEL_BARS;
    const pool = lv.pool.filter((p) => b >= p[2]); const tw = pool.reduce((s, p) => s + p[1], 0);
    for (const [t, w] of pool) { const pack = t === 'bat' ? 3 : 1; const eh = ENEMIES[t].hp * (t === 'worm' ? 1 + 2 * ENEMIES.wormlet.hp / ENEMIES.worm.hp : 1); const k = rate * w / tw * pack; hp += k * eh; cnt += k; armK += k * eh * (ENEMIES[t].armorK ?? 1); }
  }
  const crowdHpPerBar = hp / LEVEL_BARS * lv.hp * 1.25;
  // 首领：随机血量浮动 + 词缀
  const aff = rollBossAffixes(diff, false, L);
  const v = 1 + (Math.random() * 2 - 1) * lv.diff.hpVar;
  let boss = BOSSES[lv.boss].hp * lv.hp * (lv.finalBoss || 1) * v * (aff.includes('huge') ? 1.35 : 1);
  let armBoss = lv.armor * 1.25; if (aff.includes('armored')) armBoss = armBoss * 1.5 + 2 + L;
  const bossRegen = (aff.includes('regen') ? 0.015 : 0) + (aff.includes('shield') ? 0.025 : 0); // 每小节额外要打的血量比例
  const minis = lv.minis.map((m) => MINIBOSSES[m].hp * lv.hp);
  return { crowdHpPerBar, boss, bossRegen, armBoss, armCrowd: lv.armor * armK / Math.max(1, hp), minis, dmg: lv.dmg, aff, chartN: chartLevel(lv.diff.chart, L, 'normal'), chartB: chartLevel(lv.diff.chart, L, 'boss') };
}

// ---------- 玩家决策（模拟一个还不错的玩家） ----------
function valueOf(g, it) {
  const d = ITEMS[it.id];
  const counts = {}; for (const x of g.bag.items) for (const t of ITEMS[x.id].tags || []) counts[t] = (counts[t] || 0) + 1;
  let s = (it.tier + 1) * 3;
  s += (d.tags || []).reduce((a, t) => a + (counts[t] || 0), 0) * 1.5;
  const all = [...g.bag.items, ...g.stash.items];
  if (d.kind !== 'acc') s += 4 * all.filter((x) => x.id === it.id && x.tier === it.tier).length;
  if (d.kind === 'weapon' && g.bag.items.filter((x) => ITEMS[x.id].kind === 'weapon').length < 3) s += 6;
  if (d.kind === 'gem') s += g.bag.items.some((x) => hasFreeSlot(x)) ? 2 : -6;
  for (const e of EVOLUTIONS) {
    if (e.with === it.id && all.some((x) => x.id === e.from)) s += 10;
    if (e.from === it.id && all.some((x) => x.id === e.with)) s += 6;
  }
  if (d.evolved) s += 20;
  // 第 3 关起重视能处理护甲的东西
  const eff = { ...(d.stats || {}), ...(d.adj || {}), ...(d.w || {}), ...(d.p || {}) };
  if (g.lvl >= 2 && (eff.burn || eff.armorPen)) s += 3 + g.lvl;
  return s;
}
const slotsOfItem = (x) => { const d = ITEMS[x.id]; if (d.kind === 'weapon') return Math.min(3, (d.slots || 0) + [0, 1, 1, 2][x.tier]); if (d.kind === 'acc') return [0, 1, 1, 2][d.tier]; return 0; };
const hasFreeSlot = (x) => slotsOfItem(x) > x.gems.length;

// 背包摆放：把背包和暂存栏里的东西一起，随机重排多次，取单体输出最高的摆法
function arrange(g) {
  // 先镶宝石
  for (const gem of g.stash.items.filter((x) => ITEMS[x.id].kind === 'gem')) {
    const host = g.bag.items.filter((x) => ITEMS[x.id].kind === 'weapon' && hasFreeSlot(x)).sort((a, b) => b.tier - a.tier)[0] || g.bag.items.find(hasFreeSlot);
    if (host) { g.stash.remove(gem); host.gems.push({ id: gem.id, tier: gem.tier }); }
  }
  const pool = [...g.bag.items, ...g.stash.items].filter((x) => ITEMS[x.id].kind !== 'gem');
  let best = null, bestScore = -1;
  for (let t = 0; t < 40; t++) {
    const bag = new Grid(g.bag.w, g.bag.h);
    const order = pool.slice().sort(() => Math.random() - 0.5).sort((a, b) => (t < 8 ? valueOf(g, b) - valueOf(g, a) : 0));
    for (const it of order) {
      const c = { ...it, gems: it.gems };
      const spots = [];
      for (let rot = 0; rot < 2; rot++) for (let y = 0; y < bag.h; y++) for (let x = 0; x < bag.w; x++) if (bag.canPlace(c, x, y, rot)) spots.push([x, y, rot]);
      if (!spots.length) continue;
      const [x, y, rot] = spots[Math.floor(Math.random() * spots.length)];
      bag.place(c, x, y, rot); c._src = it;
    }
    const nd = g.need || { armCrowd: 0, armBoss: 0, chartN: 0, chartB: 0 };
    const p = buildPower({ ...g, bag }, nd.armCrowd, nd.armBoss, nd.chartN, nd.chartB);
    const score = p.single + p.crowd * 0.5 + p.st.maxHp * 2;
    if (score > bestScore) { bestScore = score; best = bag; }
  }
  const inBag = new Set(best.items.map((c) => c._src));
  g.bag.items = []; for (const c of best.items) { const it = c._src; g.bag.place(it, c.x, c.y, c.rot); }
  const leftovers = pool.filter((x) => !inBag.has(x));
  const gems = g.stash.items.filter((x) => ITEMS[x.id].kind === 'gem');
  g.stash.items = [];
  for (const x of [...gems, ...leftovers.sort((a, b) => valueOf(g, b) - valueOf(g, a))]) if (!g.stash.autoPlace(x)) g.shards += Math.round(basePrice(x.id, x.tier) * ECON.sellRate);
  for (const e of mergeTriples(g.bag, g.stash)) { if (e.evolved) g.evolved.push(e.id + '@' + (g.lvl + 1)); else if (!g.firstMerge) { g.firstMerge = g.lvl + 1; FIRST_MERGE.push(g.firstMerge); } }
}
export const FIRST_MERGE = [];

function gain(g, it) {
  if (ITEMS[it.id].kind === 'consumable') return;
  if (!g.stash.autoPlace(it)) g.shards += Math.round(basePrice(it.id, it.tier) * ECON.sellRate);
  for (const e of mergeTriples(g.bag, g.stash)) if (!e.evolved && !g.firstMerge) { g.firstMerge = g.lvl + 1; FIRST_MERGE.push(g.firstMerge); }
}

function shop(g) {
  const L = g.lvl + 1; // 下一关
  const disc = g.char === 'whale' ? 0.8 : 1;
  const price = (it) => Math.max(1, Math.round(basePrice(it.id, it.tier) * ECON.priceInflation(g.cleared) * disc));
  let rerolls = 0; let offers = [];
  const roll = () => { offers = offers.filter((o) => o.locked); const owned = [...g.bag.items, ...g.stash.items]; while (offers.length < ECON.offersAt(g.cleared)) offers.push({ it: rollItem(L, g.luck + (g.bonus.luck || 0), { owned, charId: g.char }) }); };
  roll();
  for (let pass = 0; pass < 8; pass++) {
    offers.sort((a, b) => valueOf(g, b.it) - valueOf(g, a.it));
    for (const o of offers) {
      if (o.sold) continue;
      const v = valueOf(g, o.it); const p = price(o.it);
      if (v >= 7 && g.shards >= p) { g.shards -= p; o.sold = true; g.spent += p; gain(g, newItem(o.it.id, o.it.tier)); }
    }
    offers = offers.filter((o) => !o.sold);
    const rc = Math.max(1, ECON.rerollBase(g.cleared) + rerolls * ECON.rerollStep(g.cleared));
    if (g.shards >= rc + 25) { g.shards -= rc; rerolls++; g.rerollSpent += rc; roll(); } else break;
  }
  arrange(g);
}

// ---------- 一局 ----------
function run(char, diff) {
  const c = CHARACTERS[char];
  const [bw, bh] = bagSize(0, char);
  const g = { bonus: {}, diff, need: null, char, lvl: 0, cleared: 0, shards: ECON.startCoins, luck: 0, spent: 0, rerollSpent: 0, evolved: [], bag: new Grid(bw, bh), stash: new Grid(...STASH_SIZE) };
  for (const id of c.start) g.bag.autoPlace(newItem(id));
  setEarlyPool(char, CHAR_AFFINITY[char], c.start);
  const rows = [];
  for (let L = 0; L < LEVELS.length; L++) {
    g.lvl = L;
    const [w, h] = bagSize(L, char); g.bag.resize(w, h);
    const need = levelNeeds(L, diff); g.need = need;
    arrange(g);
    const pw = buildPower(g, need.armCrowd, need.armBoss, need.chartN, need.chartB);
    // 首领自修复 / 护盾：每小节多出 bossRegen 的血量要打
    const net = pw.single - need.boss * need.bossRegen;
    const bossBars = net > 0 ? need.boss / net : 99;
    // 生存：能扛多少小节 ≈ 有效生命 / (每小节挨打 − 回复)
    const st = pw.st; const ehp = st.maxHp * (st.armor >= 0 ? 1 + st.armor / 15 : 15 / (15 - st.armor)) + (st.shieldStart || 0) * 8;
    const inc = HURT_K * (SKILL === 'strong' ? 0.65 : 1) * need.dmg * 2.2 * (1 - 0.35 * pw.slowAny) - st.regen;
    const lastBars = inc > 0 ? ehp / inc : 99;
    const miniBars = Math.max(...need.minis) / pw.single;
    const crowdRatio = pw.crowd / need.crowdHpPerBar;
    rows.push({ L: L + 1, lastBars, mN: pw.mN, mB: pw.mB, single: pw.single, crowd: pw.crowd, crowdRatio, bossBars, miniBars, hp: pw.st.maxHp, armor: pw.st.armor, dmgIn: need.dmg, shards: g.shards,
      weapons: pw.lo.weapons.map((x) => x.id + '/' + x.tier).join(' '), sets: pw.lo.sets.map((s) => TAGS[s.tag].name + s.n).join(' '), bag: g.bag.w + 'x' + g.bag.h });
    // 这关打不过就停（Boss 狂暴前没打完 = 输）
    const survive = bossBars < Math.min(32, lastBars + 6) && crowdRatio > 0.9;
    if (!survive) { rows.at(-1).dead = true; break; }
    // 收入
    const coins = (ECON.normalBudget(L + 1) * DIFF[diff].coins + 2 * ECON.miniCoins(L + 1) + ECON.bossCoins(L + 1)) * (char === 'whale' ? 1.25 : 1) * (1 + pw.st.coinPct);
    g.shards += Math.round(coins);
    // 只有大 Boss 掉一件装备
    gain(g, rollItem(L + 2, g.luck, { minTier: Math.min(3, Math.floor(L / 2)), owned: [...g.bag.items, ...g.stash.items], charId: char }));
    let interest = 0;
    if (char === 'whale') interest += Math.min(8, Math.floor(g.shards / 10));
    if (pw.st.interest) interest += Math.min(Math.round(pw.st.interest), Math.floor(g.shards / 10));
    g.shards += interest;
    g.cleared++;
    // 经验升级：按本关经验算升了几级，每级三选一（生命不够就选保命的，否则选输出）
    g.xp = (g.xp || 0) + XP_STAGE[L] * (1 + (pw.st.xpPct || 0)); g.plv ||= 0;
    while (g.xp >= xpNeed(g.plv)) {
      g.xp -= xpNeed(g.plv); g.plv++;
      const ups = rollUpgrades(L + 1, g.bonus.luck || 0);
      const wantHp = computeLoadout(g.bag, CHARACTERS[g.char], g.char, {}, g.bonus).stats.maxHp < 30 + 14 * L;
      const pref = wantHp ? ['hp', 'armor', 'regen', 'dmg', 'crit2', 'crit'] : ['dmg', 'crit2', 'pen', 'crit', 'area', 'hp', 'armor'];
      const pick = ups.slice().sort((a, b) => ((pref.indexOf(a.id) + 1 || 99) - a.tier) - ((pref.indexOf(b.id) + 1 || 99) - b.tier))[0];
      applyUpgrade(g.bonus, pick);
    }
    if (L < LEVELS.length - 1) shop(g);
  }
  return { rows, evolved: g.evolved, win: rows.length === LEVELS.length && !rows.at(-1).dead };
}

// ---------- 汇总 ----------
const pct = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
console.log(`玩家水平：${SKILL}（每局 ${RUNS} 次）`);
for (const diff of DIFFS) {
  const line = [];
  const deaths = new Array(LEVELS.length).fill(0);
  let detail = null;
  for (const char of CHARS) {
    const runs = Array.from({ length: RUNS }, () => run(char, diff));
    const wins = runs.filter((r) => r.win).length;
    for (const r of runs) if (!r.win) deaths[r.rows.length - 1]++;
    line.push(`${CHARACTERS[char].name} ${Math.round(wins / RUNS * 100)}%`);
    if (VERBOSE && !detail) detail = runs;
  }
  console.log(`\n【${DIFF[diff].name}】 通关率：${line.join('  ')}   出局分布(1-${LEVELS.length}关)：${deaths.join(' ')}`);
  if (detail) {
    console.log('关  到达  Boss小节(中/差20%)  能扛小节  清怪倍率  连击×(普/Boss)');
    for (let L = 1; L <= LEVELS.length; L++) {
      const rs = detail.map((r) => r.rows[L - 1]).filter(Boolean); if (!rs.length) break;
      const f = (k, p) => pct(rs.map((x) => x[k]), p);
      console.log(`${String(L).padStart(2)}  ${String(rs.length).padStart(4)}   ${f('bossBars', 0.5).toFixed(1).padStart(5)} / ${f('bossBars', 0.8).toFixed(1).padStart(5)}    ${f('lastBars', 0.5).toFixed(0).padStart(5)}    ${f('crowdRatio', 0.5).toFixed(2).padStart(5)}    ${f('mN', 0.5).toFixed(2)}/${f('mB', 0.5).toFixed(2)}`);
    }
  }
}

if (process.env.MERGE) { const c = {}; for (const l of FIRST_MERGE) c[l] = (c[l] || 0) + 1; console.log('首次三合一在第几关：', JSON.stringify(c)); }
