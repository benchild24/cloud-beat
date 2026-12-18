// 战斗主循环：关卡流程、踩拍开火、刷怪、小 Boss / 大 Boss、掉落、技能、拾取。
// 绘制部分（draw）在文件最后，归美术那边维护。
import { ITEMS, TIERS, describe } from './items.js';
import { ENEMIES, ELITE, ELITE_AFFIXES, LEVELS, BOSSES, MINIBOSSES, AREAS, LEVEL_BARS, MINI_BARS, ENRAGE_BARS, LEVEL_NAMES, ECON, bagSize, xpNeed } from './levels.js';
import { CHARACTERS } from './data.js';
import { computeLoadout, newItem, mergeTriples } from './backpack.js';
import { rollItem, rollConsumable, setEarlyPool } from './loot.js';
import { CHAR_AFFINITY } from './affinity.js';
import { DIFF, applyDifficulty, rollBossAffixes, BOSS_AFFIXES, EXTRA_MODS } from './difficulty.js';
import { Chart, chartLevel, comboTier, comboMult, COMBO_TIERS, HYPE, hypeLevel } from './rhythm.js';
import { FX } from '../render/atlas.js';
import { ARENA_R } from '../render/world.js';

const rand = (a, b) => a + Math.random() * (b - a);
const dist2 = (ax, az, bx, bz) => (ax - bx) ** 2 + (az - bz) ** 2;
const PETAL_COLS = [[1, 0.8, 0.9], [1, 1, 0.92], [1, 0.92, 0.7], [0.85, 0.9, 1], [0.95, 0.85, 1]];
const TIER_RGB = [[0.95, 0.93, 0.88], [0.5, 0.85, 0.5], [0.4, 0.65, 1], [1, 0.62, 0.2]];

export class Game {
  constructor({ world, music, batches, hud, save }) {
    Object.assign(this, { world, music, batches, hud, save });
    this.state = 'idle'; // idle | arming | combat | clear | shop | dead | win
    this.keys = new Set();
    this.weapons = [];
    this.resetField();
    this.music.onStep = (s, t) => this.onStep(s, t);
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // ---------------- 一局的生命周期 ----------------
  newRun(charId, bag, stash, diff = 'normal') {
    const char = CHARACTERS[charId];
    this.charId = charId; this.char = char;
    this.bag = bag; this.stash = stash;
    const meta = this.save.data.upgrades;
    this.run = {
      shards: ECON.startCoins + (meta.shards || 0) * 10, levelIdx: 0, levelsCleared: 0, kills: 0, perfects: 0,
      restore: 0.3, shield: 0, skill: 40, resonance: 0, lastPerfectBar: 0, combo: 0, comboT: 0,
      totalDamage: 0, startTime: performance.now(), maxCombo: 0, elites: 0, bosses: 0, loot: [],
      buffBars: 0, restorePoint: false, revived: false, nextShop: { discount: 1, freeRerolls: 0, luck: 0 }, bonus: {},
      diff: DIFF[diff] ? diff : 'normal', streak: 0, maxStreak: 0, notesHit: 0, notesMissed: 0,
      xp: 0, plv: 0, pendingUps: 0, dmgBy: {}, levelDmgBy: {},
    };
    this.talents = new Set(); this.bonusCols = 0;
    setEarlyPool(charId, CHAR_AFFINITY[charId], bag.items.map((it) => it.id));
    this.hitstop = 0; this.dashBuf = null; this._numT = 0; this.critUntil = 0;
    this.chart = new Chart(); this._lastPerfBeat = -1; this._lvlCache = null;
    this.player = { x: 0, z: 2, vx: 0, vz: 0, hp: 1, face: 1, inv: 0, dash: 0, dashCd: 0, dashDir: [0, 0], anim: 'idle', animT: 0, hurtT: 0, still: 0 };
    this.stats = null;
    this.recompute();
    this.player.hp = this.stats.maxHp;
    this.resetField();
  }

  resetField() {
    this.world.foes?.clear();
    this.world.art?.reset();
    this.enemies = []; this.bullets = []; this.ebullets = []; this.pickups = []; this.particles = [];
    this.rings = []; this.beams = []; this.turrets = []; this.warnings = []; this.trails = []; this.patches = [];
    this.flowers = this.flowers || []; this.clones = []; this.frames = []; this.slashes = []; this.xmarks = []; this.strikes = []; this.bolts = [];
    this.events = []; this.boss = null; this.bosses = []; this.satAngle = 0; this.satPos = [];
    this.twins = []; this.starLink = null; this.swapCd = 0; this.swaps = []; this.drones = []; this.onigiri = [];
  }

  // 按键配置（给 HUD 和配乐的操作提示用）：只有一个节拍键
  get inputConfig() { return { beat: ' ', beatLabel: document.body.classList.contains('touch') ? '点击' : '空格', skill: ['e', 'j'], skillLabel: document.body.classList.contains('touch') ? '点图标' : 'E', lanes: 1 }; }
  // 天赋：自己选的，或者角色专属物品 / 套装给的（stats.T_xxx）
  has(t) { return !!((this.talents && this.talents.has(t)) || (this.stats && this.stats['T_' + t] > 0)); }

  recompute() {
    const prevMax = this.stats ? this.stats.maxHp : null;
    const lo = computeLoadout(this.bag, this.char, this.charId, this.save.data.upgrades, this.run && this.run.bonus);
    this.stats = lo.stats; this.weapons = lo.weapons; this.combos = lo.combos; this.sets = lo.sets;
    const st = this.stats;
    // 角色天赋对属性的修正
    if (this.has('w_stable')) for (const w of this.weapons) w.dmgMult += 0.15;
    if (this.has('w_bulk')) { st.maxHp += 12; st.armor += 1; }
    if (this.has('g_multimodal')) { const k = new Set(this.weapons.map((w) => w.id)).size * 0.05; for (const w of this.weapons) w.dmgMult += k; }
    st.shieldCap = this.charId === 'claude' ? (this.has('c_guard') ? 3 : 2) : 2;
    if (st.shieldRegen) st.shieldCap = Math.max(st.shieldCap, 3);
    if (this.player) {
      if (prevMax != null && st.maxHp > prevMax) this.player.hp += st.maxHp - prevMax; // 加上限的同时补上这部分血
      this.player.hp = Math.min(this.player.hp, st.maxHp);
    }
  }

  pickTalent(id) {
    this.talents.add(id);
    if (id === 'g_bigmodel') { this.bonusCols = 1; this.growBag(this.run.levelIdx + 1); }
    this.recompute();
  }

  // 背包随关卡扩容；返回是否变大了
  growBag(levelIdx = this.run.levelIdx) {
    const [w, h] = bagSize(levelIdx, this.charId, this.bonusCols);
    const before = this.bag.w * this.bag.h;
    this.bag.resize(w, h);
    return this.bag.w * this.bag.h > before;
  }

  // 当前关卡（已叠加难度）。缓存，避免每帧新建对象
  get level() {
    const r = this.run; const key = r.levelIdx + '|' + r.diff;
    if (!this._lvlCache || this._lvlCache.key !== key) this._lvlCache = { key, L: applyDifficulty(LEVELS[r.levelIdx], r.diff) };
    return this._lvlCache.L;
  }
  get diff() { return DIFF[this.run.diff] || DIFF.normal; }
  get levelNo() { return this.run.levelIdx + 1; }
  levelTitle() { return `第 ${this.levelNo} 关 · ${AREAS[this.level.area]}`; }
  // 怪物血量倍率（关卡给的）
  get waveScale() { return this.level.hp; }

  startLevel() {
    if (this.run) this.run.levelDmgBy = {};
    const r = this.run; const L = this.level;
    this.recompute();
    this.state = 'arming'; // 等到下一个小节开头再开打，保证踩在拍上
    this.levelBar = -1; this.bossBar = 0;
    r.lastPerfectBar = 0; r.revived = false; r.loot = [];
    const startShield = (this.charId === 'claude' ? 1 : 0) + this.stats.shieldStart;
    r.shield = Math.min(this.stats.shieldCap + this.stats.shieldStart, Math.max(r.shield, startShield));
    // 这一关的碎片：按刷怪表估算总量，平摊到每只怪（掉落按怪的分量给）
    let units = 0;
    const totW = L.pool.reduce((s, p) => s + p[1], 0);
    for (let b = 0; b < LEVEL_BARS; b++) {
      const rate = L.rate[0] + (L.rate[1] - L.rate[0]) * b / LEVEL_BARS;
      let avg = 0, wsum = 0;
      for (const [type, w, from] of L.pool) if (b >= from) { avg += w * ENEMIES[type].weight * (type === 'bat' ? 3 : 1); wsum += w; }
      units += rate * (wsum ? avg / wsum : 1);
    }
    void totW;
    this.coinPerUnit = ECON.normalBudget(this.levelNo) * this.diff.coins / Math.max(1, units);
    this.chart.reset(); r.streak = 0; r.resonance = 0; r.hype = 0;
    this.world.setArea?.(L.area); // 场景切换：美术那边实现 world.setArea
    this.music.setMode('normal');
    this.music.setIntensity(1);
    this.hud.banner(`第 ${this.levelNo} 关`, AREAS[L.area] + (this.levelNo >= 5 ? ' · 危险' : ''));
  }

  endLevel() {
    const r = this.run;
    // 剩下的怪全部化成花瓣；地上的东西全部收下
    for (const e of this.enemies) this.killEnemy(e, true);
    this.enemies = []; this.ebullets = []; this.warnings = []; this.xmarks = []; this.bosses = []; this.boss = null;
    this.chart.reset();
    for (const p of this.pickups) this.collect(p, true);
    this.pickups = [];
    r.levelsCleared++;
    // 琥珀：武器随关卡成长
    for (const w of this.weapons) if (w.growRate) w.item.grow = (w.item.grow || 0) + w.growRate;
    let interest = 0;
    if (this.charId === 'whale') interest += this.has('w_compound') ? Math.min(16, Math.floor(r.shards / 8)) : Math.min(8, Math.floor(r.shards / 10));
    if (this.stats.interest) interest += Math.min(Math.round(this.stats.interest), Math.floor(r.shards / 10));
    if (interest > 0) { r.shards += interest; this.hud.toast(`存钱利息 +${interest} 碎片`); }
    this.music.sfx('clear');
    this.player.anim = 'happy'; this.player.animT = 0;
    this.state = 'clear';
    this.victory = r.levelIdx >= LEVELS.length - 1;
    this.clearTimer = this.victory ? 3.5 : 2.4;
    this.music.setIntensity(1);
    this.hud.setBoss(null);
  }

  // ---------------- 节拍回调（音频调度线程提前 ~100ms 调用） ----------------
  onStep(step, time) {
    const st = this.state;
    if (st !== 'combat' && st !== 'arming') return;
    const sb = step % 16, bar = Math.floor(step / 16);
    const at = (fn, t = time) => this.events.push({ t, fn });
    if (st === 'arming') {
      if (sb === 0) { at(() => { if (this.state === 'arming') { this.state = 'combat'; this.music.sfx('wave'); } }); this._combatStep(step, sb, bar, time, at); }
      return;
    }
    this._combatStep(step, sb, bar, time, at);
  }

  _combatStep(step, sb, bar, time, at) {
    const m = this.music;
    const sd = m.stepDur;
    if (sb === 0) at(() => this.onBar(bar));
    if (sb % 4 === 0) at(() => this.onBeat(sb / 4, bar));
    // 武器：按节奏型开火，同时排一个和弦内的音符
    let notes = 0;
    this.weapons.forEach((w, wi) => {
      const def = w.def;
      if (!w.pattern[sb]) return;
      if (def.every2Bars && bar % 2 !== 0) return;
      const octave = w.tier >= 2 ? 1 : 0;
      if (notes < 4) { m.weaponNote(def.voice, step, time, def.tone + wi, octave); notes++; }
      if (w.type === 'orbit') return; // 环绕物持续转动，只出声
      at(() => this.fireWeapon(w, 1));
      if (w.echo) {
        const t2 = time + sd * 2;
        if (notes < 6) m.weaponNote(def.voice, step + 2, t2, def.tone + wi + 2, octave, 0.6);
        at(() => this.fireWeapon(w, w.echoFull ? 1 : 0.5), t2);
      }
    });
    // 炮台在反拍射击（快速出图 / 云 6 件套：每拍都射）
    const fast = this.has('g_fast') || this.stats.turretFast;
    if ((sb % 4 === 2 || (fast && sb % 4 === 0)) && this.turrets.length) {
      m.weaponNote('marimba', step, time, 2 + (sb >> 2), 1, 0.7);
      at(() => { for (const tu of this.turrets) this.turretShoot(tu); });
    }
    for (const b of this.bosses) this._bossStep(b, sb, time, at);
  }

  onBar() {
    const r = this.run; const p = this.player; const L = this.level; const st = this.stats;
    this.levelBar++;
    if (this.boss) this.bossBar++;
    for (const b of this.bosses) b.bars = (b.bars || 0) + 1;
    // 回血
    if (st.regen > 0) {
      r.regenAcc = (r.regenAcc || 0) + st.regen;
      if (r.regenAcc >= 1) { const n = Math.floor(r.regenAcc); r.regenAcc -= n; this.heal(n); }
    }
    if (r.buffBars > 0) r.buffBars--;
    // 首领词缀：自修复、防火墙护盾
    for (const b of this.bosses) {
      if (b.hp <= 0) continue;
      if (b.regenPct) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * b.regenPct);
      if (b.shieldEvery && b.bars % b.shieldEvery === 0) { b.shieldHp = b.maxHp * 0.15; b.shieldMax = b.shieldHp; this.hud.floatText(this.world, b.x, 4, b.z, '防火墙护盾！', 'elite'); this.music.sfx('shield'); }
    }
    // 角色被动
    const sc = st.shieldCap;
    if (this.charId === 'claude' && this.levelBar > 0 && this.levelBar % (this.has('c_guard') ? 6 : 8) === 0 && r.shield < sc) { r.shield++; this.music.sfx('shield'); }
    if (st.shieldRegen && this.levelBar > 0 && this.levelBar % 8 === 4 && r.shield < sc) { r.shield++; this.music.sfx('shield'); }
    if (this.charId === 'gpt' && this.levelBar % 2 === 0) {
      const stickers = this.turrets.filter((t) => t.sticker);
      if (stickers.length >= (this.has('g_hd') ? 4 : 3)) stickers[0].life = 0;
      const a = Math.random() * Math.PI * 2;
      this.addSticker(p.x + Math.cos(a) * 1.8, p.z + Math.sin(a) * 1.8);
    }
    // 显示 6 件套：每小节全屏闪光
    if (st.flash) {
      const dmg = this.weapons.reduce((s, w) => s + w.dmg * w.dmgMult, 0) * 0.25;
      for (const e of this.enemies) if (dist2(e.x, e.z, p.x, p.z) < 196) this.damage(e, dmg, null, 0, 0, true);
      this.rings.push({ x: p.x, z: p.z, r: 0, R: 14, t: 0, dur: 0.3, dmg: 0, w: null, hit: new Set(this.enemies), col: [0.7, 1, 0.85], knock: 0 });
    }
    // 回复花丛：第 8、24 小节各长一处
    for (const pa of this.patches) pa.bars--;
    this.patches = this.patches.filter((pa) => pa.bars > 0);
    if (this.levelBar === 8 || this.levelBar === 24) {
      const a = Math.random() * Math.PI * 2, d = rand(5, ARENA_R - 5);
      this.patches.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2.0, bars: 10, grow: 0 });
    }
    // 刷怪
    if (this.levelBar < LEVEL_BARS) {
      this.spawnForBar();
      if (L.elites) for (const b of L.elites) if (b === this.levelBar) this.spawnElite();
      if (L.surround && this.levelBar > 0 && this.levelBar % L.surround === 0) this.spawnSurround();
      const mi = MINI_BARS.indexOf(this.levelBar);
      if (mi >= 0) this.spawnBoss(L.minis[mi], true);
    } else if (this.levelBar === LEVEL_BARS) {
      this.spawnBoss(L.boss, false);
    } else if (this.levelBar % 2 === 0) {
      this.spawnForBar(0.35); // Boss 战时少量小怪
    }
    if (this.boss && !this.boss.enraged && this.bossBar >= ENRAGE_BARS) {
      this.boss.enraged = true; this.music.sfx('boss'); this.world.shake = 0.6; this.rechart();
      this.hud.banner('Boss 狂暴了！', '伤害和弹幕速度大幅提升——构筑还不够强？');
    }
    // 怪物的小节行为
    for (const e of this.enemies) {
      if (this.isFrozen(e)) continue;
      if (e.type === 'ghost' && e.tele) { e.x = e.tele.x; e.z = e.tele.z; e.tele = null; e.flash = 1; this.burst(e.x, e.z, FX.pixel, 6, [0.7, 0.6, 1], true); }
      if (e.type === 'popup' && !e.bossDef && this.levelBar % 2 === 0) this.enemyFan(e, 3, 0.35, 5.5, e.dmg);
      if (e.type === 'firewall' && !e.bossDef && this.levelBar % 2 === 1) this.enemyRing(e, 8, 4, e.dmg);
    }
    // 音乐强度
    if (!this.boss) this.music.setIntensity(this.enemies.length > 24 ? 2 : 1);
    this.hud.setWaveProgress(this.levelBar >= LEVEL_BARS ? null : this.levelBar / LEVEL_BARS);
  }

  onBeat(beat) {
    const p = this.player;
    for (const e of this.enemies) {
      if (this.isFrozen(e)) continue;
      // 乱码团子 / 蠕虫踩拍跳
      if ((e.type === 'slime' || e.type === 'worm' || e.type === 'wormlet' || e.hop) && !e.bossDef?.phases) {
        const dx = p.x - e.x, dz = p.z - e.z; const d = Math.hypot(dx, dz) || 1;
        const sp = (e.bossDef ? e.bossDef.speed : e.def.speed) * 1.5 * (e.spd || 1) * (e.slowT > 0 ? 1 - e.slowK : 1);
        e.vx = dx / d * sp; e.vz = dz / d * sp; e.hop = 0;
      }
      // 爬虫机器人：第 2、4 拍猛冲
      if (e.type === 'bot' && !e.bossDef && (beat === 1 || beat === 3)) {
        const a = Math.atan2(p.z - e.z, p.x - e.x); e.kx = Math.cos(a) * 11; e.kz = Math.sin(a) * 11;
      }
      // 节拍冲锋（精英词缀 / Boss 的 charge 模块）：第 4 拍蓄力，强拍冲
      const ch = e.affix === 'charge' ? { every: 1, power: 16 } : e.bossDef && this.bossMods(e).find((m) => m.k === 'charge');
      if (ch && ((e.bars || 0) % ch.every === 0 || e.charging)) {
        if (beat === 3) { e.charging = true; e.flash = 1; e.chargeDir = Math.atan2(p.z - e.z, p.x - e.x); }
        else if (beat === 0 && e.charging) {
          e.charging = false; const pw = ch.power * (e.enraged ? 1.2 : 1);
          e.kx = Math.cos(e.chargeDir) * pw; e.kz = Math.sin(e.chargeDir) * pw; this.burst(e.x, e.z, FX.pixel, 6, [1, 0.6, 0.5], true);
        }
      }
    }
    // 幽灵：第 4 拍预告闪现位置
    if (beat === 3) for (const e of this.enemies) if (e.type === 'ghost' && !e.bossDef && !this.isFrozen(e)) {
      const a = Math.random() * Math.PI * 2; const d = rand(3, 5);
      e.tele = this.clampArena(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
    }
    // 花丛按拍回血
    for (const pa of this.patches) {
      if (dist2(p.x, p.z, pa.x, pa.z) < pa.r * pa.r) { this.heal(1); this.spawnParticle(p.x, 1.8, p.z, FX.heart, 0.5, [1, 1, 1], false, { vy: 1.5, life: 0.8 }); }
    }
  }

  // ---------------- 刷怪 ----------------
  pickType() {
    const pool = this.level.pool.filter(([, , from]) => this.levelBar >= from);
    let x = Math.random() * pool.reduce((s, p) => s + p[1], 0);
    for (const [t, w] of pool) { x -= w; if (x <= 0) return t; }
    return pool[0][0];
  }

  spawnForBar(mult = 1) {
    const L = this.level;
    if (this.enemies.length + this.warnings.length > 170) return;
    const b = Math.min(this.levelBar, LEVEL_BARS);
    const rate = (L.rate[0] + (L.rate[1] - L.rate[0]) * b / LEVEL_BARS) * mult;
    let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
    const p = this.player;
    while (n-- > 0) {
      const type = this.pickType();
      const pack = type === 'bat' ? 3 : 1;
      const a0 = Math.random() * Math.PI * 2; const d = rand(8, 14);
      for (let i = 0; i < pack; i++) {
        const pos = this.clampArena(p.x + Math.cos(a0 + rand(-0.25, 0.25)) * d, p.z + Math.sin(a0 + rand(-0.25, 0.25)) * d);
        this.warnings.push({ x: pos.x, z: pos.z, type, t: 0, dur: this.music.beatDur * 2 });
      }
    }
  }

  spawnSurround() {
    const p = this.player; const n = 10 + this.run.levelIdx; const a0 = Math.random() * Math.PI * 2;
    for (let i = 1; i < n; i++) { // i = 0 留一个缺口
      const a = a0 + i / n * Math.PI * 2; const pos = this.clampArena(p.x + Math.cos(a) * 6.5, p.z + Math.sin(a) * 6.5);
      this.warnings.push({ x: pos.x, z: pos.z, type: 'slime', t: 0, dur: this.music.beatDur * 2 });
    }
  }

  spawnEnemy(type, x, z, affix = null, quiet = false) {
    const def = ENEMIES[type]; const L = this.level;
    const e = { type, def, x, z, vx: 0, vz: 0, hp: def.hp * L.hp, maxHp: def.hp * L.hp, r: def.radius, dmg: Math.round(def.dmg * L.dmg), flash: 0, frozen: 0, frozenBonus: false, hop: 1, ph: Math.random() * 6, satHit: 0, born: 0, spd: 1, scale: 1, tint: def.tint };
    if (affix) {
      e.elite = true; e.affix = affix;
      e.hp = e.maxHp = e.hp * ELITE.hp * (affix === 'tough' ? 1.6 : 1);
      e.scale = ELITE.size; e.r *= ELITE.size; e.dmg = Math.round(e.dmg * 1.4);
      if (affix === 'swift') e.spd = 1.6;
    }
    e.armor = (this.level.armor || 0) * (def.armorK ?? 1) * (e.elite ? 1.5 : 1);
    this.enemies.push(e);
    if (!def.hidden && !quiet) this.save.seen(type);
    return e;
  }

  spawnElite() {
    const keys = Object.keys(ELITE_AFFIXES);
    const type = this.pickType() === 'bat' ? 'slime' : this.pickType();
    let affix = keys[Math.floor(Math.random() * keys.length)];
    if (affix === 'split' && type === 'slime' && Math.random() < 0.5) affix = 'charge';
    const p = this.player; const a = Math.random() * Math.PI * 2;
    const pos = this.clampArena(p.x + Math.cos(a) * 10, p.z + Math.sin(a) * 10);
    this.warnings.push({ x: pos.x, z: pos.z, type: type === 'bat' ? 'slime' : type, affix, t: 0, dur: this.music.beatDur * 4 });
  }

  addSticker(x, z) {
    const dmg = 6 * this.level.hp ** 0.5 * (this.has('g_hd') ? 1.6 : 1) * (1 + this.stats.turretDmg);
    this.turrets.push({ x, z, life: 4 * this.music.barDur, dmg, sticker: true, pop: 0 });
  }

  // 关闭按钮雨的落点：落在两拍后的那一拍上。判定和表现共用 hitBeat / hitTime（歌曲时间，秒），
  // 顿帧时世界变慢但音乐不停，所以按歌曲时间而不是累计 dt 判定，声音、预警、伤害严格同拍。
  addXmark(x, z, dmg) {
    const m = this.music; const now = m.songTime();
    const hitBeat = Math.round(now / m.beatDur) + 2; const hitTime = hitBeat * m.beatDur;
    this.xmarks.push({ x, z, t: 0, dur: hitTime - now, hitBeat, hitTime, r: 1.3, dmg });
  }

  // ---------------- Boss ----------------
  spawnBoss(id, mini) {
    const def = mini ? MINIBOSSES[id] : BOSSES[id];
    const L = this.level; const p = this.player;
    const a = Math.random() * Math.PI * 2;
    const pos = this.clampArena(p.x + Math.cos(a) * 9, p.z + Math.sin(a) * 9);
    const base = mini ? def.base : 'slime';
    const e = this.spawnEnemy(base, pos.x, pos.z, null, true); // 首领借用的小怪模型不算“见过”
    e.bossDef = def; e.mini = mini; e.bossId = id;
    this.save.seen(id); // 图鉴按首领 ID 记录：初遇即留档，失败也保留
    // 血量带随机浮动（难度越高浮动越大）
    const hpVar = 1 + (Math.random() * 2 - 1) * (L.diff ? L.diff.hpVar : 0.1);
    e.hp = e.maxHp = def.hp * L.hp * (mini ? 1 : (L.finalBoss || 1)) * hpVar;
    e.dmg = Math.round((mini ? 8 : 10) * L.dmg);
    e.shotDmg = Math.round((mini ? 5 : 6) * L.dmg);
    e.scale = def.size / ENEMIES[base].size; e.r = ENEMIES[base].radius * e.scale * 0.85;
    e.tint = def.tint; e.spiral = 0; e.bars = 0; e.hop = def.hop ? 1 : 0;
    e.armor = (L.armor || 0) * (mini ? 1 : 1.25) + (def.armor || 0);
    if (!mini) { e.def = { ...ENEMIES.slime, boss: true, name: def.name, size: def.size }; this.boss = e; this.bossBar = 0; e.scale = 1; }
    this.applyBossAffixes(e, rollBossAffixes(this.run.diff, mini, this.run.levelIdx));
    this.bosses.push(e);
    this.rechart();
    this.music.sfx('boss');
    this.world.shake = mini ? 0.5 : 0.8;
    const affTxt = e.affixes.length ? ' · ' + e.affixes.map((a) => BOSS_AFFIXES[a].name).join(' · ') : '';
    if (!mini) { this.music.setMode('boss'); this.music.setIntensity(3); this.hud.banner(def.name, `第 ${this.levelNo} 关 Boss` + affTxt); }
    else this.hud.banner(def.name, '小 Boss 出现！打倒它会掉落物品' + affTxt);
    this.updateBossBar();
    return e;
  }

  updateBossBar() {
    const b = this.boss || this.bosses[0];
    if (!b) { this.hud.setBoss(null); return; }
    const aff = (b.affixes || []).map((a) => BOSS_AFFIXES[a].name).join('·');
    this.hud.setBoss((b.mini ? '小 Boss · ' : '') + b.bossDef.name + (aff ? `【${aff}】` : '') + (b.shieldHp > 0 ? ' 🛡' : '') + (b.enraged ? '（狂暴）' : ''), Math.max(0, b.hp / b.maxHp));
  }

  bossPhase(e) {
    const ph = e.bossDef.phases; if (!ph) return 0;
    const r = e.hp / e.maxHp;
    if (ph.length === 4) return r > 0.7 ? 0 : r > 0.45 ? 1 : r > 0.2 ? 2 : 3;
    return r > 0.66 ? 0 : r > 0.33 ? 1 : 2;
  }
  bossMods(e) {
    const base = e.bossDef.phases ? e.bossDef.phases[this.bossPhase(e)] : e.bossDef.mods;
    return e.extraMods ? base.concat(e.extraMods) : base;
  }

  // 首领随机词缀（见 difficulty.js）
  applyBossAffixes(e, list) {
    e.affixes = list;
    for (const a of list) {
      switch (a) {
        case 'armored': e.armor = e.armor * 1.5 + 2 + this.run.levelIdx; break;
        case 'regen': e.regenPct = 0.015; break;
        case 'shield': e.shieldEvery = 6; e.shieldHp = 0; break;
        case 'overclock': e.shotDmg = Math.round(e.shotDmg * 1.2); e.bulletSpd = 1.25; e.spdMul = (e.spdMul || 1) * 1.25; break;
        case 'huge': e.hp = e.maxHp = e.maxHp * 1.35; e.scale *= 1.15; e.r *= 1.15; e.spdMul = (e.spdMul || 1) * 0.85; break;
        case 'reinforce': e.reinforce = [0.66, 0.33]; break;
        case 'extra': e.extraMods = [{ ...EXTRA_MODS[Math.floor(Math.random() * EXTRA_MODS.length)] }]; break;
      }
    }
  }

  _bossStep(e, sb, time, at) {
    if (e.hp <= 0 || this.isFrozen(e)) return;
    const bars = e.bars || 0; const enr = (e.enraged ? 1.25 : 1) * (e.bulletSpd || 1);
    const dmg = Math.round(e.shotDmg * (e.enraged ? 1.5 : 1));
    for (const m of this.bossMods(e)) {
      const due = (m.at || [0]).includes(sb) && bars % (m.every || 1) === 0;
      switch (m.k) {
        case 'fan': if (due) at(() => this.enemyFan(e, m.n, m.spread, m.speed * enr, dmg)); break;
        case 'ring': if (due) at(() => this.enemyRing(e, m.n, m.speed * enr, dmg)); break;
        case 'spiral': if (sb % 2 === 0) at(() => { e.spiral += m.step; for (let i = 0; i < m.arms; i++) this.enemyShot(e.x, e.z, e.spiral + i / m.arms * Math.PI * 2, m.speed * enr, dmg); }); break;
        case 'summon': if (due && this.enemies.length < 150) at(() => { for (let i = 0; i < m.n; i++) { const a = Math.random() * 6.28; const c = this.spawnEnemy(m.type, e.x + Math.cos(a) * 2.5, e.z + Math.sin(a) * 2.5); c.born = 0.5; } }); break;
        case 'xrain': if (due) at(() => {
          const p = this.player; const n = m.n + (e.enraged ? 3 : 0);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.28, d = i === 0 ? 0 : rand(1.5, 5.5);
            const pos = this.clampArena(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
            this.addXmark(pos.x, pos.z, Math.round(dmg * 1.8));
          }
        }); break;
        case 'teleport': if (sb === 0 && bars % m.every === 0 && bars > 0) at(() => {
          const p = this.player; const a = Math.random() * 6.28;
          const pos = this.clampArena(p.x + Math.cos(a) * rand(5, 7), p.z + Math.sin(a) * rand(5, 7));
          this.burst(e.x, e.z, FX.pixel, 10, [0.7, 0.6, 1], true); e.x = pos.x; e.z = pos.z; e.flash = 1;
        }); break;
        case 'slow': if (sb === 0 && bars % m.every === 0 && bars > 0) at(() => {
          const p = this.player;
          for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; this.trails.push({ x: p.x + Math.cos(a) * 1.6, z: p.z + Math.sin(a) * 1.6, t: 0, dur: 4, big: 1 }); }
          this.trails.push({ x: p.x, z: p.z, t: 0, dur: 4, big: 1 });
          this.hud.floatText(this.world, p.x, 2.6, p.z, '文件被加密！', 'hurt');
        }); break;
      }
    }
    // 狂暴：每小节额外一轮关闭按钮雨
    if (e.enraged && !e.mini && sb === 8) at(() => { const p = this.player; for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28; const pos = this.clampArena(p.x + Math.cos(a) * rand(0, 4), p.z + Math.sin(a) * rand(0, 4)); this.addXmark(pos.x, pos.z, Math.round(dmg * 1.8)); } });
  }

  // ---------------- 武器 ----------------
  origins() {
    const o = [{ x: this.player.x, z: this.player.z, mult: 1 }];
    for (const c of this.clones) o.push({ x: c.x, z: c.z, mult: this.has('g_director') ? 1 : 0.7, clone: true });
    for (const t of this.twins) o.push({ x: t.x, z: t.z, mult: this.twinMult(), twin: true });
    return o;
  }

  // ---------------- 鲸鱼娘：大饭团 ----------------
  throwOnigiri(x, z, ang, dmg, size, delay, small = false) {
    this.onigiri ||= [];
    const sp = small ? 13 : 11;
    this.onigiri.push({ x, z, vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, r: 1.5 * size, size, t: -delay, dur: small ? 0.45 : 0.85, dmg, hit: new Set(), spin: 0, small });
  }
  updateOnigiri(dt) {
    if (!this.onigiri || !this.onigiri.length) return;
    for (const o of this.onigiri) {
      o.t += dt; if (o.t < 0) continue;
      o.x += o.vx * dt; o.z += o.vz * dt; o.spin += dt * 9;
      const c = this.clampArena(o.x, o.z); if (c.x !== o.x || c.z !== o.z) { o.x = c.x; o.z = c.z; o.t = o.dur; }
      for (const e of this.enemies) {
        if (e.hp <= 0 || o.hit.has(e)) continue;
        const rr = o.r + e.r; if (dist2(o.x, o.z, e.x, e.z) > rr * rr) continue;
        o.hit.add(e); const d = Math.hypot(e.x - o.x, e.z - o.z) || 1;
        this.damage(e, o.dmg, null, (e.x - o.x) / d * 12, (e.z - o.z) / d * 12);
      }
      if (o.t >= o.dur) {
        o.done = true;
        this.rings.push({ x: o.x, z: o.z, r: 0, R: 4.5 * o.size, t: 0, dur: 0.45, dmg: o.dmg * 0.6, w: null, hit: new Set(), col: [1, 0.98, 0.9], knock: 12, big: true, rice: true, small: o.small });
        if (o.small) continue;
        // 饭团大爆炸：炸出一圈小饭团往外滚
        const n = 6; const a0 = Math.random() * 6.28;
        for (let i = 0; i < n; i++) this.throwOnigiri(o.x, o.z, a0 + i / n * 6.28, o.dmg * 0.3, 0.4, 0, true);
        for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; this.pickups.push({ x: o.x + Math.cos(a) * 1.5, z: o.z + Math.sin(a) * 1.5, vx: 0, vz: 0, val: 0, heal: 1, t: 0, rice: true }); }
        this.world.shake = Math.max(this.world.shake, 0.7); this.hitStop(0.07); this.music.sfx('boss');
      }
    }
    this.onigiri = this.onigiri.filter((o) => !o.done);
  }
  // ---------------- 机器人：围着玩家排开、跟着走 ----------------
  updateDrones(dt) {
    const p = this.player; const ws = (this.weapons || []).filter((w) => w.type === 'drone');
    this.drones = this.drones.filter((d) => ws.some((w) => w.uid === d.uid));
    for (const w of ws) if (!this.drones.some((d) => d.uid === w.uid)) this.drones.push({ uid: w.uid, id: w.id, x: p.x, z: p.z, face: 1, fireT: 0 });
    const n = this.drones.length; const t = performance.now() / 1000;
    this.drones.forEach((d, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + t * 0.6;
      const tx = p.x + Math.cos(a) * 2.2, tz = p.z + Math.sin(a) * 1.6;
      const k = Math.min(1, dt * 5); d.x += (tx - d.x) * k; d.z += (tz - d.z) * k; d.fireT = Math.max(0, d.fireT - dt);
    });
  }
  // 顿帧（打击感）：sec 秒内战斗放慢。多次叫取最长，不叠加
  hitStop(sec) { this.hitStopT = Math.max(this.hitStopT || 0, Math.min(0.12, sec)); }
  // ---------------- 伤害统计（左上角排行） ----------------
  meter(key, d) {
    const r = this.run; if (!r || !(d > 0)) return;
    r.dmgBy[key] = (r.dmgBy[key] || 0) + d; r.levelDmgBy[key] = (r.levelDmgBy[key] || 0) + d;
  }
  // 排行：[{ key, id, name, dmg, pct }]，按本关（scope='level'）或整局
  damageRanking(scope = 'level', n = 4) {
    const r = this.run; const src = scope === 'level' ? r.levelDmgBy : r.dmgBy;
    const all = [...this.bag.items, ...this.stash.items];
    const total = Object.values(src).reduce((a, b) => a + b, 0) || 1;
    return Object.entries(src).map(([k, v]) => {
      const it = all.find((x) => String(x.uid) === k);
      return { key: k, id: it ? it.id : k === 'skill' ? 'skill-' + this.charId : null, name: it ? ITEMS[it.id].name : k === 'skill' ? this.char.skillName : '其它', dmg: v, pct: v / total };
    }).sort((a, b) => b.dmg - a.dmg).slice(0, n);
  }
  // ---------------- 经验与升级 ----------------
  gainXp(v) {
    const r = this.run; r.xp += v * (1 + (this.stats.xpPct || 0));
    while (r.xp >= xpNeed(r.plv)) {
      r.xp -= xpNeed(r.plv); r.plv++; r.pendingUps++;
      this.hud.floatText(this.world, this.player.x, 3.6, this.player.z, `升级！Lv ${r.plv + 1}`, 'combo');
      this.music.sfx('upgrade', { tier: 1 }); this.burst(this.player.x, this.player.z, FX.sparkle, 18, [1, 0.95, 0.6], true);
    }
  }

  // ---------------- Gemini 娘：星光分身 ----------------
  twinMult() {
    if (this.starLink) return 1;
    const three = this.has('m_three');
    return this.has('m_context') ? (three ? 0.55 : 0.7) : (three ? 0.4 : 0.5);
  }
  // 分身跟在身后（有一点延迟），两个分身时一左一右
  updateTwins(dt) {
    const p = this.player; const n = this.has('m_three') ? 2 : 1;
    while (this.twins.length < n) this.twins.push({ x: p.x, z: p.z + 1, face: p.face, idx: this.twins.length });
    const back = this.has('m_context') ? 3.2 : 2.6;
    const sp = Math.hypot(p.vx, p.vz);
    const dx = sp > 0.3 ? -p.vx / sp : -(p.face || 1), dz = sp > 0.3 ? -p.vz / sp : 0;
    for (const t of this.twins) {
      const side = n === 2 ? (t.idx ? 1 : -1) * 1.4 : 0;
      const tx = p.x + dx * back - dz * side, tz = p.z + dz * back + dx * side;
      const k = Math.min(1, dt * 4);
      t.x += (tx - t.x) * k; t.z += (tz - t.z) * k; t.face = p.face;
      const c = this.clampArena(t.x, t.z); t.x = c.x; t.z = c.z;
    }
    this.swapCd = Math.max(0, this.swapCd - dt);
    for (const s of this.swaps) s.t += dt;
    this.swaps = this.swaps.filter((s) => s.t < 0.5);
    // 星链：每半拍扫一次连线上的怪
    const L = this.starLink;
    if (L) {
      L.t += dt;
      const step = Math.floor(this.music.songTime() / (this.music.beatDur / 2));
      if (step !== L.lastStep) {
        L.lastStep = step;
        for (const t of this.twins) this.linkSweep(p.x, p.z, t.x, t.z, L.dmg);
      }
      if (L.t >= L.dur) this.starLink = null;
    }
    for (const e of this.enemies) if (e.crackT > 0) e.crackT -= dt;
  }
  linkSweep(ax, az, bx, bz, dmg) {
    const vx = bx - ax, vz = bz - az; const len2 = vx * vx + vz * vz || 1;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const u = Math.max(0, Math.min(1, ((e.x - ax) * vx + (e.z - az) * vz) / len2));
      const px = ax + vx * u, pz = az + vz * u;
      const r = 0.9 + e.r;
      if (dist2(px, pz, e.x, e.z) < r * r) {
        if (this.has('m_crack')) e.crackT = this.music.beatDur;
        this.damage(e, dmg, null);
      }
    }
  }
  // 按空格换位（Gemini 的闪避）。j：这次按键的判定（perfect / good / miss）
  twinSwap(j) {
    const t = this.twins[0]; const p = this.player;
    if (!t || this.swapCd > 0 || this.state !== 'combat') return;
    this.swapCd = this.music.beatDur * 0.9;
    const ox = p.x, oz = p.z;
    p.x = t.x; p.z = t.z; t.x = ox; t.z = oz;
    p.inv = Math.max(p.inv, this.has('m_guard') ? 0.6 : 0.35);
    if (this.has('m_guard')) this.heal(2);
    this.swaps.push({ x1: ox, z1: oz, x2: p.x, z2: p.z, t: 0, perfect: j === 'perfect' });
    this.world.art?.swap?.(ox, oz, p.x, p.z, j === 'perfect');
    this.music.sfx('dash');
    if ((j === 'perfect' && this._lastAccent) || this.has('m_flash')) {
      const pow = this.weapons.reduce((s, w) => s + w.dmg * w.dmgMult, 0);
      const dmg = (8 + pow * 0.25) * (j === 'perfect' ? 1.3 : 1);
      for (const [x, z] of [[ox, oz], [p.x, p.z]]) this.rings.push({ x, z, r: 0, R: 3.2, t: 0, dur: 0.3, dmg, w: null, hit: new Set(), col: [0.75, 0.65, 1], knock: 6 });
    }
  }

  nearestEnemy(x, z, maxD = 18, skip = null) {
    let best = null, bd = maxD * maxD;
    for (const e of this.enemies) { if (e.hp <= 0 || (skip && skip.has(e))) continue; const d = dist2(x, z, e.x, e.z) * (e.bossDef ? 0.45 : 1); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  fireWeapon(w, mult) {
    if (this.state !== 'combat') return;
    for (const o of this.origins()) {
      if (o.twin && (w.type === 'turret' || w.type === 'orbit' || w.type === 'drone')) continue; // 分身不复制炮台、环绕物和机器人
      this._fireFrom(w, mult * o.mult, o);
    }
  }

  _fireFrom(w, mult, o) {
    const buff = this.run.buffBars > 0 ? 1.5 : 1;
    const dmg = w.dmg * w.dmgMult * mult * buff;
    const tgt = this.nearestEnemy(o.x, o.z);
    const p = this.player; const P = w.def.p;
    const ang = tgt ? Math.atan2(tgt.z - o.z, tgt.x - o.x) : Math.atan2(p.dashDir[1] || 0, p.face || 1);
    const cnt = 1 + w.count + (P.extra || 0);
    const col = TIER_RGB[w.tier];
    switch (w.type) {
      case 'shot': {
        if (!tgt) return;
        const sp = P.speed || 17;
        for (let i = 0; i < cnt; i++) {
          const a = ang + (i - (cnt - 1) / 2) * 0.14;
          this.bullets.push({ x: o.x, z: o.z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, dmg, w, r: 0.35 * (P.size || 1), life: 20 / sp, pierce: (P.pierce || 0) + w.pierce, homing: w.homing ? 7 : 0, frame: FX.dart, size: 0.9 * (P.size || 1), col, hit: new Set(), boom: P.boom ? P.boom * (1 + w.area) : 0 });
        }
        break;
      }
      case 'spread': {
        if (!tgt) return;
        const n = (P.pellets || 5) + w.count; const cone = P.cone || 1;
        for (let i = 0; i < n; i++) {
          const a = ang + (i / Math.max(1, n - 1) - 0.5) * cone;
          this.bullets.push({ x: o.x, z: o.z, vx: Math.cos(a) * 15, vz: Math.sin(a) * 15, dmg, w, r: 0.3, life: 0.5 * (1 + w.area), pierce: w.pierce, homing: 0, frame: FX.pixel, size: 0.6, col, hit: new Set() });
        }
        break;
      }
      case 'burst': {
        if (!tgt) return;
        for (let i = 0; i < cnt; i++) {
          const a = ang + rand(-0.7, 0.7);
          this.bullets.push({ x: o.x, z: o.z, vx: Math.cos(a) * 10, vz: Math.sin(a) * 10, dmg, w, r: 0.3, life: 1.6, pierce: w.pierce, homing: w.homing ? 9 : 3, frame: FX.missile, size: 0.6, col: [1, 0.75, 0.55], hit: new Set(), trail: true });
        }
        break;
      }
      case 'beam': {
        if (!tgt) return;
        const len = 13 * (P.len || 1) * (1 + w.area);
        const width = 0.5 * (P.width || 1) * (1 + 0.3 * w.pierce);
        for (let i = 0; i < cnt; i++) this.laser(o.x, o.z, ang + (i - (cnt - 1) / 2) * 0.22, len, width, dmg, w);
        this.world.shake = Math.max(this.world.shake, 0.12);
        break;
      }
      case 'ring': {
        const R = (P.radius || 4.6) * (1 + w.area);
        for (let i = 0; i < cnt; i++) this.rings.push({ x: o.x, z: o.z, r: 0, R, t: -i * 0.12, dur: 0.4, dmg, w, hit: new Set(), col: [0.6, 0.85, 1], knock: P.knock || 5 });
        break;
      }
      case 'drone': {
        // 机器人：从自己的位置朝最近的怪开火
        const dr = this.drones.find((x) => x.uid === w.uid); if (!dr) return;
        const t2 = this.nearestEnemy(dr.x, dr.z, 14); if (!t2) return;
        const a2 = Math.atan2(t2.z - dr.z, t2.x - dr.x); const sp = P.speed || 16; dr.face = Math.cos(a2) >= 0 ? 1 : -1; dr.fireT = 0.15;
        for (let i = 0; i < cnt; i++) { const a = a2 + (i - (cnt - 1) / 2) * 0.16; this.bullets.push({ x: dr.x, z: dr.z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, dmg, w, r: 0.35, life: 16 / sp, pierce: (P.pierce || 0) + w.pierce, homing: w.homing ? 7 : 0, frame: FX.dart, size: 0.85, col, hit: new Set(), boom: P.boom ? P.boom * (1 + w.area) : 0 }); }
        break;
      }
      case 'turret': {
        const max = 2 + w.turret + w.count + this.stats.turretCount;
        const mine = this.turrets.filter((t) => t.owner === w.uid);
        if (mine.length >= max) mine[0].life = 0;
        const a = Math.random() * Math.PI * 2;
        this.turrets.push({ x: o.x + Math.cos(a) * 1.5, z: o.z + Math.sin(a) * 1.5, life: (P.life || 4) * this.music.barDur, dmg: dmg * (1 + this.stats.turretDmg), rainbow: w.flags.has('print'), pop: 0, owner: w.uid, w });
        this.burst(o.x, o.z, FX.petalPink, 8, [1, 0.9, 0.7], false);
        break;
      }
      case 'chain': {
        if (!tgt) return;
        this.chain(o.x, o.z, tgt, dmg, (P.jumps || 3) + w.count + w.chainJumps, w.noDecay ? 1 : 0.85, w, 5.5 * (1 + w.area));
        break;
      }
      case 'boomer': {
        if (!tgt) return;
        for (let i = 0; i < cnt; i++) {
          const a = ang + (i - (cnt - 1) / 2) * 0.35;
          this.bullets.push({ x: o.x, z: o.z, vx: Math.cos(a) * 15, vz: Math.sin(a) * 15, dmg, w, r: 0.55 * (P.size || 1), life: 2.2, pierce: 999, homing: 0, frame: FX.leaf, size: 1.0 * (P.size || 1), col, hit: new Set(), boomer: { out: (P.out || 0.42) * (1 + w.area), home: o.clone ? o : this.player }, spin: 14 });
        }
        break;
      }
      case 'meteor': {
        const used = new Set();
        for (let i = 0; i < cnt; i++) {
          let best = null, bs = -1;
          const sample = Math.min(40, this.enemies.length);
          for (let k = 0; k < sample; k++) {
            const e = this.enemies[Math.floor(Math.random() * this.enemies.length)];
            if (!e || e.hp <= 0 || used.has(e)) continue;
            let c = 0; for (const f of this.enemies) if (dist2(e.x, e.z, f.x, f.z) < 9) c++;
            if (e.bossDef) c += 6;
            if (c > bs) { bs = c; best = e; }
          }
          if (!best) break;
          used.add(best);
          this.strikes.push({ x: best.x, z: best.z, t: 0, dur: this.music.beatDur, r: (P.radius || 2.6) * (1 + w.area), dmg, w });
        }
        break;
      }
    }
  }

  chain(x, z, first, dmg, jumps, decay, w, range, proc = false) {
    const hit = new Set(); let cur = { x, z }; let next = first; let d = dmg;
    for (let j = 0; j <= jumps && next; j++) {
      this.bolts.push({ x1: cur.x, z1: cur.z, x2: next.x, z2: next.z, t: 0, dur: 0.18, artId: w?.id, tier: w?.tier });
      hit.add(next);
      this.damage(next, d, w, 0, 0, proc);
      cur = next; d *= decay;
      next = this.nearestEnemy(cur.x, cur.z, range, hit);
    }
  }

  laser(x, z, a, len, width, dmg, w) {
    const dx = Math.cos(a), dz = Math.sin(a);
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const ex = e.x - x, ez = e.z - z;
      const along = ex * dx + ez * dz;
      if (along < 0 || along > len) continue;
      if (Math.abs(ex * dz - ez * dx) < width + e.r) this.damage(e, dmg, w, dx * 2, dz * 2);
    }
    this.beams.push({ x, z, dx, dz, len, width, t: 0, dur: 0.22, artId: w?.id, tier: w?.tier, col: TIER_RGB[w.tier].map((c) => Math.min(1, c * 0.6 + 0.4)) });
  }

  turretShoot(tu) {
    const tgt = this.nearestEnemy(tu.x, tu.z, 12);
    if (!tgt) return;
    const a = Math.atan2(tgt.z - tu.z, tgt.x - tu.x);
    const col = tu.rainbow ? PETAL_COLS[Math.floor(Math.random() * 5)] : tu.sticker ? [0.6, 1, 0.9] : [1, 0.8, 0.5];
    this.bullets.push({ x: tu.x, z: tu.z, vx: Math.cos(a) * 13, vz: Math.sin(a) * 13, dmg: tu.dmg, w: tu.w || null, r: 0.35, life: 1, pierce: 0, homing: this.stats.turretFast ? 8 : 4, frame: FX.missile, size: 0.75, col, hit: new Set() });
    tu.pop = 1;
  }

  // ---------------- 伤害 ----------------
  isFrozen(e) { return e.frozen > 0; }

  damage(e, amount, w, kx = 0, kz = 0, proc = false) {
    if (e.hp <= 0) return;
    const r = this.run; const st = this.stats;
    let dmg = amount * comboMult(r.resonance, st.resBonus); // 踩拍连击档位
    if (st.hoard) dmg *= 1 + Math.min(0.6, r.shards / 1000);
    let crit = false;
    if (!st.noCrit) {
      const cc = st.crit + (w ? w.crit : 0);
      if (Math.random() < cc || (st.perfectCrit && this.music.songTime() < this.critUntil)) { crit = true; dmg *= 1 + st.critDmg + (w ? w.critDmg : 0); }
    }
    if (e.frozen > 0) dmg *= 1 + (e.frozenBonus ? (this.has('c_closeup') ? 0.65 : 0.3) : 0) + st.frozenDmg;
    if (e.slowT > 0 && st.chillDmg) dmg *= 1 + st.chillDmg;
    // 中毒：按护甲前的伤害叠毒，每拍发作 20%、毒量每拍衰减 15%（总量约 1.33 倍），无视护甲
    const poison = st.poison + (w ? w.poison || 0 : 0);
    if (poison > 0) { e.tox = (e.tox || 0) + dmg * poison; e.toxSrc = w ? w.uid : e.toxSrc; }
    // 减速：最多 60%，首领减半，持续 2 拍
    const slow = st.slow + (w ? w.slow || 0 : 0);
    if (slow > 0) { const k = Math.min(0.6, slow) * (e.bossDef && !e.mini ? 0.5 : 1); if (!(e.slowT > 0) || k >= e.slowK) e.slowK = k; e.slowT = this.music.beatDur * 2; }
    // 过热：按护甲前的伤害挂灼烧，3 拍内烧完，无视护甲
    const burn = st.burn + (w ? w.burn || 0 : 0);
    if (burn > 0) { e.burn = (e.burn || 0) + dmg * burn; e.burnT = this.music.beatDur * 3; e.burnSrc = w ? w.uid : e.burnSrc; }
    // 护甲：每次命中减去（护甲 − 破甲），最少保留 20%。被定格的怪护甲减半
    const arm = e.crackT > 0 ? 0 : Math.max(0, (e.armor || 0) * (e.frozen > 0 ? 0.5 : 1) - st.armorPen - (w ? w.armorPen || 0 : 0));
    if (arm > 0) { const after = Math.max(dmg * 0.2, dmg - arm); e.armorHit = (dmg - after) / dmg; dmg = after; } else e.armorHit = 0;
    dmg = this.absorbShield(e, dmg);
    e.hp -= dmg; e.flash = 1;
    if (e.reinforce && e.reinforce.length && e.hp / e.maxHp < e.reinforce[0]) { e.reinforce.shift(); this.bossReinforce(e); }
    this.world.foes?.cue(e,'hurt');
    this.world.art?.hit(e.x,e.z,e.r,crit,e.frozen>0,{ dmg, armorHit: e.armorHit || 0 });
    r.totalDamage += dmg; this.meter(w ? w.uid : 'skill', dmg);
    if (!e.bossDef || e.mini) { const kr = e.bossDef ? 0.15 : e.affix === 'tough' ? 0.25 : e.elite ? 0.6 : 1; e.kx = (e.kx || 0) + kx * kr; e.kz = (e.kz || 0) + kz * kr; }
    // 定格：Claude 娘天生 + 散热系列 + 武器上的蓝宝石
    if (w && e.frozen <= 0) {
      const fc = (this.charId === 'claude' ? (this.has('c_careful') ? 0.15 : 0.08) : 0) + st.freeze + (w.freeze || 0);
      if (fc > 0 && Math.random() < fc) { e.frozen = this.music.beatDur * (e.bossDef ? 0.25 : e.elite ? 0.5 : 1); e.frozenBonus = false; }
    }
    if (w && w.lifesteal && Math.random() < w.lifesteal) this.heal(1, true);
    if (!proc && w && (w.chainProc || st.netChain) && Math.random() < (w.chainProc || 0) + st.netChain) {
      const nx = this.nearestEnemy(e.x, e.z, 5, new Set([e]));
      if (nx) this.chain(e.x, e.z, nx, amount * 0.5, 2, 0.8, w, 5, true);
    }
    const top = 1.4 * e.scale + (e.def.boss ? 2.5 : 0);
    if (crit) this.hud.floatText(this.world, e.x, top + 0.2, e.z, Math.round(dmg) + '!', 'crit');
    else if (this._numT <= 0 && dmg >= 4) { this._numT = 0.07; this.hud.floatText(this.world, e.x + rand(-0.3, 0.3), top, e.z, String(Math.round(dmg)), 'dmg'); }
    if (Math.random() < 0.3) this.music.sfx('hit');
    if (crit && (e.bossDef || e.elite)) this.hitStop(0.035);
    if (e.hp <= 0) { if (e.elite || e.bossDef) this.hitStop(e.bossDef && !e.mini ? 0.12 : 0.06); this.killEnemy(e, false, w); }
    if (e.bossDef) this.updateBossBar();
  }

  // 防火墙护盾先吃伤害
  absorbShield(e, dmg) {
    if (!(e.shieldHp > 0)) return dmg;
    const a = Math.min(e.shieldHp, dmg); e.shieldHp -= a;
    if (e.shieldHp <= 0) { this.hud.floatText(this.world, e.x, 4, e.z, '护盾击破！', 'crit'); this.music.sfx('perfect'); this.updateBossBar(); }
    return dmg - a;
  }
  bossReinforce(e) {
    const pool = this.level.pool.map((p) => p[0]).filter((t) => !ENEMIES[t].hidden);
    const affs = Object.keys(ELITE_AFFIXES);
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.28;
      const c = this.spawnEnemy(pool[Math.floor(Math.random() * pool.length)], e.x + Math.cos(a) * 3, e.z + Math.sin(a) * 3, affs[Math.floor(Math.random() * affs.length)]);
      c.born = 0.3;
    }
    this.hud.floatText(this.world, e.x, 4, e.z, '呼叫增援！', 'elite');
  }
  // 灼烧伤害：不吃暴击、连击、护甲，只被护盾吸收
  tickBurn(dt) {
    for (const e of this.enemies) {
      if (e.burning > 0) e.burning = Math.max(0, e.burning - dt); // 灼烧表现的余焰倒计时
      if (e.slowT > 0) e.slowT -= dt;
      if (e.tox > 0.05 && e.hp > 0) {
        const bd = this.music.beatDur; let d = e.tox * 0.2 * dt / bd; e.tox -= e.tox * 0.15 * dt / bd;
        d = this.absorbShield(e, d); e.hp -= d; this.run.totalDamage += d; this.meter(e.toxSrc ?? 'skill', d); e.poisoned = 0.3;
        if (e.hp <= 0) { this.killEnemy(e, false, null); continue; } else if (e.bossDef) this.updateBossBar();
      } else { e.tox = 0; if (e.poisoned > 0) e.poisoned = Math.max(0, e.poisoned - dt); }
      if (!(e.burn > 0) || e.hp <= 0) continue;
      const k = Math.min(1, dt / Math.max(dt, e.burnT || dt));
      let d = e.burn * k; e.burn -= d; e.burnT -= dt;
      if (e.burnT <= 0) { d += e.burn; e.burn = 0; }
      d = this.absorbShield(e, d);
      e.hp -= d; this.run.totalDamage += d; this.meter(e.burnSrc ?? 'skill', d); e.burning = 0.3;
      if (e.hp <= 0) this.killEnemy(e, false, null);
      else if (e.bossDef) this.updateBossBar();
    }
  }

  coinDrop(x, z, total) {
    total = Math.round(total * (1 + this.stats.coinPct) * (this.charId === 'whale' ? (this.has('w_lucky') ? 1.45 : 1.25) : 1));
    const n = Math.min(10, total);
    for (let i = 0; i < n; i++) {
      const v = Math.floor(total / n) + (i < total % n ? 1 : 0);
      this.pickups.push({ x: x + rand(-0.5, 0.5), z: z + rand(-0.5, 0.5), vx: rand(-3, 3), vz: rand(-3, 3), val: v, t: 0 });
    }
  }

  dropItem(x, z, it) {
    this.pickups.push({ x, z, vx: rand(-2, 2), vz: rand(-2, 2), item: it, val: 0, t: 0 });
    const d = ITEMS[it.id];
    this.hud.floatText(this.world, x, 2.8, z, `${d.kind === 'consumable' ? '' : TIERS[it.tier].name + '·'}${d.name}`, 'loot t' + (d.kind === 'consumable' ? 0 : it.tier));
  }

  killEnemy(e, silent = false, w = null) {
    this.world.foes?.cue(e,'death');
    e.hp = 0;
    const r = this.run; const L = this.levelNo;
    const big = e.bossDef ? (e.mini ? 30 : 60) : e.elite ? 20 : 7;
    for (let i = 0; i < big; i++) {
      const c = PETAL_COLS[Math.floor(Math.random() * PETAL_COLS.length)];
      this.spawnParticle(e.x, 0.8, e.z, Math.random() < 0.5 ? FX.petalPink : FX.petalWhite, rand(0.3, 0.5), c, false, { vx: rand(-3, 3), vy: rand(2, 5), vz: rand(-3, 3), grav: 5, spin: rand(-6, 6), life: rand(0.9, 1.6) });
    }
    if (this.flowers.length < 700 && Math.random() < 0.75) {
      this.flowers.push({ x: e.x + rand(-0.4, 0.4), z: e.z + rand(-0.4, 0.4), c: PETAL_COLS[Math.floor(Math.random() * 5)], s: rand(0.5, 0.75), g: 0 });
    }
    if (silent) return;
    r.kills++;
    this.gainXp(e.bossDef ? (e.mini ? 15 : 30) : e.elite ? 4 : 1);
    if (this.stats.toxSpread && e.tox > 1) { for (const o of this.enemies) if (o !== e && o.hp > 0 && dist2(o.x, o.z, e.x, e.z) < 9) { o.tox = (o.tox || 0) + e.tox * 0.5; o.toxSrc = e.toxSrc; } }
    if (!e.def.hidden) this.save.kill(e.bossDef ? e.bossId : e.type); // 过关清场走 silent，不计入
    const luck = this.stats.luck + r.nextShop.luck * 0;
    if (e.bossDef) {
      r.bosses++;
      this.bosses = this.bosses.filter((b) => b !== e);
      this.hitstop = e.mini ? 0.12 : 0.25; this.world.shake = e.mini ? 0.6 : 1.2;
      if (e.mini) {
        this.coinDrop(e.x, e.z, ECON.miniCoins(L)); // v0.6：小 Boss 不掉装备
        this.pickups.push({ x: e.x + 0.6, z: e.z, vx: 0, vz: 0, val: 0, heal: Math.round(this.stats.maxHp * 0.15), t: 0 });
        if (e.bossDef.onDeath) for (let i = 0; i < e.bossDef.onDeath[1]; i++) { const a = i / e.bossDef.onDeath[1] * 6.28; const c = this.spawnEnemy(e.bossDef.onDeath[0], e.x + Math.cos(a), e.z + Math.sin(a)); c.born = 1; c.kx = Math.cos(a) * 7; c.kz = Math.sin(a) * 7; }
        this.updateBossBar();
      } else {
        this.coinDrop(e.x, e.z, ECON.bossCoins(L));
        // v0.6：装备只从每关最后的大 Boss 掉一件（品阶偏高）
        this.dropItem(e.x, e.z, rollItem(r.levelIdx + 2, luck, { minTier: Math.min(3, Math.floor(r.levelIdx / 2)), owned: [...this.bag.items, ...this.stash.items], charId: this.charId }));
        this.dropItem(e.x, e.z + 0.8, newItem(rollConsumable(['medkit', 'chest', 'goldchest'])));
        this.boss = null; this.hud.setBoss(null);
        this.run.restore = Math.min(1, 0.4 + 0.1 * r.levelsCleared + 0.15);
        // 留一点时间看掉落，然后自动收下过关
        setTimeout(() => { if (this.state === 'combat') this.endLevel(); }, 1600);
      }
    } else {
      // 普通怪：碎片按分量平摊；精英多给
      const v = this.coinPerUnit * e.def.weight * (e.elite ? 6 : 1) + (w && w.killCoin && Math.random() < w.killCoin ? 1 : 0);
      const n = Math.floor(v) + (Math.random() < v % 1 ? 1 : 0);
      if (n > 0) this.coinDrop(e.x, e.z, n);
      if (e.elite) {
        r.elites++;
        this.pickups.push({ x: e.x, z: e.z, vx: 0, vz: 0, val: 0, heal: ELITE.heal, t: 0 });
        this.hitstop = Math.max(this.hitstop, 0.09); this.world.shake = Math.max(this.world.shake, 0.35);
        if (e.affix === 'split') for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const c = this.spawnEnemy('slime', e.x + Math.cos(a) * 0.8, e.z + Math.sin(a) * 0.8); c.born = 1; c.kx = Math.cos(a) * 6; c.kz = Math.sin(a) * 6; }
      } else if (Math.random() < 0.004) {
        this.dropItem(e.x, e.z, newItem(rollConsumable(['goldchest', 'chest', 'giftL', 'restore'])));
      }
      if (e.type === 'worm') for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; const c = this.spawnEnemy('wormlet', e.x + Math.cos(a) * 0.5, e.z + Math.sin(a) * 0.5); c.born = 1; c.kx = Math.cos(a) * 5; c.kz = Math.sin(a) * 5; }
    }
    // 碎冰：定格中的怪碎裂，伤害周围
    if (this.has('c_shatter') && e.frozen > 0 && !e.bossDef) {
      this.rings.push({ x: e.x, z: e.z, r: 0, R: 2.4, t: 0, dur: 0.2, dmg: 10 * this.level.hp ** 0.7, w: null, hit: new Set([e]), col: [0.75, 0.9, 1], knock: 3 });
    }
    r.combo++; r.comboT = 1.5; r.maxCombo = Math.max(r.maxCombo, r.combo);
    if (r.combo % 25 === 0) this.hud.floatText(this.world, this.player.x, 3.4, this.player.z, `${r.combo} 连击!`, 'combo');
    this.music.sfx('die', { combo: r.combo });
    r.skill = Math.min(100, r.skill + 1.2);
  }

  // ---------------- 拾取 ----------------
  // 物品进暂存栏（满了就自动卖掉），道具立刻生效
  collect(p, quiet = false) {
    const r = this.run;
    if (p.heal) { if (!quiet) { this.heal(p.heal); this.hud.floatText(this.world, this.player.x, 2.4, this.player.z, '+' + p.heal, 'heal'); } return; }
    if (!p.item) { r.shards += p.val; return; }
    const it = p.item; const d = ITEMS[it.id];
    if (d.kind === 'consumable') { this.useConsumable(it.id); return; }
    this.gainItem(it);
  }

  gainItem(it) {
    const r = this.run; const d = ITEMS[it.id];
    r.loot.push({ id: it.id, tier: it.tier });
    // 背包有空位就直接装上（宝石先进暂存栏，等玩家决定镶在哪）
    const toBag = d.kind !== 'gem' && this.bag.autoPlace(it);
    if (!toBag && !this.stash.autoPlace(it)) {
      // 放不下，但能凑成三合一：先临时放进暂存栏，马上会被合掉（和商店购买一致）
      const same = [...this.bag.items, ...this.stash.items].filter((x) => x.id === it.id && x.tier === it.tier);
      if (same.length >= 2 && d.kind !== 'acc') { this.stash.items.push(it); it.x = -99; }
    }
    if (!toBag && !this.stash.items.includes(it)) {
      const v = Math.round(d.price * ECON.sellRate * (1 + it.tier));
      r.shards += v; this.hud.toast(`暂存栏满了，${d.name} 自动卖出 +${v}`);
      return;
    }
    const merged = mergeTriples(this.bag, this.stash);
    for (const m of merged) this.hud.toast(m.evolved ? `进化 · ${ITEMS[m.id].name}` : `三合一！${ITEMS[m.id].name} 升到${TIERS[m.tier].name}色`, m.id);
    if (toBag || merged.some((m) => m.inBag)) this.recompute();
    this.music.sfx('buy');
  }

  useConsumable(id) {
    const r = this.run; const p = this.player; const L = this.levelNo; const st = this.stats;
    this.world.art?.collect(id,p.x,p.z);
    const say = (t) => this.hud.floatText(this.world, p.x, 4.79, p.z, t, 'supply', id);
    switch (id) {
      case 'energy': this.heal(Math.round(st.maxHp * 0.4)); say('能量饮料 +40% 生命'); break;
      case 'medkit': this.heal(st.maxHp); say('急救包：回满'); break;
      case 'giftS': r.shards += 8 * L; say(`礼品卡 +${8 * L}`); break;
      case 'giftL': r.shards += 25 * L; say(`大额礼品卡 +${25 * L}`); break;
      case 'coupon': r.nextShop.discount = 0.7; say('下一次商店 7 折'); break;
      case 'reroll': r.nextShop.freeRerolls += 2; say('刷新券 ×2'); break;
      case 'antivirus':
        for (const e of this.enemies) if (!e.bossDef) this.killEnemy(e);
        this.enemies = this.enemies.filter((e) => e.hp > 0); this.ebullets = []; this.world.shake = 0.5; say('杀毒完成！'); break;
      case 'overclock': r.buffBars = 8; say('超频：伤害 +50%'); break;
      case 'patch': r.shield += 2; this.music.sfx('shield'); say('安全补丁 +2 护盾'); break;
      case 'restore': r.restorePoint = true; say('已创建系统还原点'); break;
      case 'battery': r.skill = 100; say('技能充满'); break;
      case 'fortune': r.nextShop.luck += 2; say('下一次商店幸运 +2'); break;
      case 'chest': this.gainItem(rollItem(r.levelIdx + 1, st.luck, { maxTier: 2 })); say('拆开快递！'); break;
      case 'goldchest': this.gainItem(rollItem(r.levelIdx + 2, st.luck + 2, { minTier: 2 })); say('金色快递！'); break;
    }
  }

  heal(n, quiet = false) {
    const p = this.player;
    if (p.hp >= this.stats.maxHp) return;
    p.hp = Math.min(this.stats.maxHp, p.hp + n);
    if (!quiet) this.music.sfx('heal', { pitch: Math.floor(Math.random() * 5) });
  }

  hurtPlayer(dmg) {
    const p = this.player; const r = this.run;
    if (p.inv > 0 || this.state !== 'combat') return;
    if (r.shield > 0) {
      r.shield--; p.inv = 0.6; this.music.sfx('shield'); this.burst(p.x, p.z, FX.sparkle, 10, [1, 0.9, 0.7], true);
      if (this.has('c_refuse')) {
        for (const e of this.enemies) if (!e.bossDef && dist2(e.x, e.z, p.x, p.z) < 16) { e.frozen = this.music.barDur; e.frozenBonus = true; e.vx = e.vz = 0; }
        this.frames.push({ x: p.x, z: p.z, half: 4, t: 0, dur: 0.5 });
      }
      return;
    }
    // 护甲按比例减伤（越堆越不划算，不会无敌）：减伤 = 护甲 / (护甲 + 15)；负护甲会多掉血
    const a = this.stats.armor;
    const d = Math.max(1, Math.round(dmg * (a >= 0 ? 15 / (15 + a) : (15 - a) / 15)));
    p.hp -= d; p.inv = 0.9; p.hurtT = 0.45;
    this.hitstop = Math.max(this.hitstop, 0.07);
    // 受伤：踩拍连击掉一档
    if (r.resonance > 0) { r.streak = COMBO_TIERS[r.resonance - 1].n; r.resonance = comboTier(r.streak, this.stats.resMax); } else { r.streak = 0; r.hype = 0; }
    r.combo = 0;
    this.world.shake = 0.45;
    this.music.sfx('hurt');
    this.hud.floatText(this.world, p.x, 2.4, p.z, '-' + d, 'hurt');
    if (p.hp <= 0) {
      // 复活：系统还原点 > 电源 6 件套 / 冗余双路电源（每关一次）
      if (r.restorePoint) { r.restorePoint = false; p.hp = Math.round(this.stats.maxHp * 0.5); p.inv = 2; this.hud.banner('系统还原！', '回到 50% 生命'); this.music.sfx('skill'); return; }
      if (this.stats.revive && !r.revived) { r.revived = true; p.hp = 1; r.shield += 3; p.inv = 2; this.hud.banner('电源保护！', '保留 1 血 + 3 层护盾'); this.music.sfx('shield'); return; }
      p.hp = 0; this.state = 'dead'; this.onDefeat && this.onDefeat();
    }
  }

  enemyShot(x, z, a, speed, dmg) {
    this.ebullets.push({ x, z, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, dmg, r: 0.35, life: 6 });
  }
  enemyFan(e, n, spread, speed, dmg) {
    this.world.foes?.cue(e,'attack');
    const p = this.player;
    const a0 = Math.atan2(p.z - e.z, p.x - e.x);
    for (let i = 0; i < n; i++) this.enemyShot(e.x, e.z, a0 + (i - (n - 1) / 2) * spread, speed, dmg);
    this.music.sfx('enemyShot');
  }
  enemyRing(e, n, speed, dmg) {
    this.world.foes?.cue(e,'attack');
    const a0 = Math.random() * 6.28;
    for (let i = 0; i < n; i++) this.enemyShot(e.x, e.z, a0 + i / n * Math.PI * 2, speed, dmg);
    this.music.sfx('enemyShot');
  }

  // ---------------- 输入 ----------------
  onKey(e, down) {
    const k = e.key.toLowerCase();
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (!down || e.repeat) return;
    if (this.state !== 'combat') return;
    if (this.paused) return; // 暂停时不吃战斗按键
    // 只有空格：踩拍 + 闪避（Gemini 娘是和分身换位）
    // 空格只负责踩拍，不再闪避 / 换位；完美踩拍在脚下震出一小圈
    if (k === ' ') { e.preventDefault(); const j = this.beatInput(); if (j === 'perfect') { this.beatPulse(); if (this.charId === 'gemini' && (this._lastAccent || this.has('m_flash'))) this.twinSwap(j); } }
    if (k === 'e' || k === 'j') this.castSkill();
  }

  // 判定：perfect / good / miss。offset 是玩家在暂停菜单里校准的延迟（毫秒）
  judge() {
    const off = Math.abs(this.music.beatOffset() - (this.save.data.settings.offset || 0) / 1000);
    const pw = 0.1 + (this.stats ? this.stats.perfWin : 0);
    return off <= pw ? 'perfect' : off <= pw + 0.07 ? 'good' : 'miss';
  }

  // ---------------- 节拍谱面 ----------------
  // 这一小节该用哪一级谱面；-1 = 不出音符
  chartLevelFor() {
    if (this.state !== 'combat') return -1;
    const b = this.boss;
    const ctx = b ? (b.enraged ? 'enraged' : 'boss') : this.bosses.some((x) => x.mini) ? 'mini' : 'normal';
    return chartLevel(this.diff.chart, this.run.levelIdx, ctx);
  }
  beatWindows(n) {
    const pw = 0.1 + (this.stats ? this.stats.perfWin : 0);
    const tight = n && n.lv >= 4 ? 0.7 : 1; // 十六分音符密，窗口收紧，避免一按吃两个
    return { perfect: pw * tight, good: (pw + 0.06) * tight };
  }
  songNow() { return this.music.songTime() - (this.save.data.settings.offset || 0) / 1000; }
  updateChart() {
    const m = this.music; const now = this.songNow();
    const bar = Math.floor(now / m.barDur);
    if (this.chart.lastBar < bar) this.chart.lastBar = bar; // 不补过去的小节，留一小节准备
    this.chart.fill(bar + 2, m.stepDur, () => this.chartLevelFor());
    const missed = this.chart.expire(now, (n) => this.beatWindows(n).good);
    if (missed) { this.run.notesMissed += missed; this.beatBreak('漏拍'); }
  }
  // 局面变化（首领登场、狂暴）时，从下一小节起按新等级重排谱面；当前小节保持不变
  rechart() {
    if (!this.chart || this.state !== 'combat') return;
    const m = this.music; const bar = Math.floor(this.songNow() / m.barDur);
    const cut = (bar + 1) * m.barDur - 1e-6;
    this.chart.notes = this.chart.notes.filter((n) => n.t < cut);
    this.chart.lastBar = Math.min(this.chart.lastBar, bar);
  }
  // 按下节拍键：type 't' = 空格（踩拍），'a' = K（重音）。返回 perfect / good / miss
  // 按空格踩拍：判最近的音符；附近没有音符算乱按，打断连击
  beatInput() {
    const r = this.run; const now = this.songNow();
    const probe = this.chart.nearest(now, 0.25);
    const win = this.beatWindows(probe);
    const n = this.chart.nearest(now, win.good);
    if (!n) { this.beatBreak(null); return 'miss'; }
    const type = n.type; this._lastAccent = type === 'a';
    const j = Math.abs(n.t - now) <= win.perfect ? 'perfect' : 'good';
    n.state = j === 'perfect' ? 1 : 2;
    r.notesHit++; r.streak++; r.maxStreak = Math.max(r.maxStreak, r.streak);
    const tier = comboTier(r.streak, this.stats.resMax);
    if (tier > r.resonance) {
      r.resonance = tier;
      this.hud.floatText(this.world, this.player.x, 3.3, this.player.z, `连击 ${r.streak} · 伤害 ×${comboMult(tier, this.stats.resBonus).toFixed(2)}`, 'combo');
      this.music.sfx('synergy');
    }
    this.hypeHit();
    if (j === 'perfect') this.perfectHit(type === 'a' ? '重音!' : '完美!', type);
    else { this.hud.floatText(this.world, this.player.x, 2.8, this.player.z, '不错', 'good'); this.hud.pulseRhythm('good'); }
    return j;
  }
  // 连击中断
  beatBreak(label) {
    const r = this.run;
    if (r.streak >= 8) this.hud.floatText(this.world, this.player.x, 3.1, this.player.z, `连击中断（${r.streak}）`, 'hurt');
    else if (label) this.hud.floatText(this.world, this.player.x, 2.8, this.player.z, label, 'good');
    r.streak = 0; r.resonance = 0; r.hype = 0;
    this.hud.pulseRhythm('miss');
  }
  // 连击里程碑：全屏演出 + 冲击波 + 技能充能
  hypeHit() {
    const r = this.run; const lv = hypeLevel(r.streak);
    if (lv < 0 || r.streak <= r.hype) return;
    r.hype = r.streak;
    const h = HYPE[lv]; const p = this.player;
    const dmg = h.dmg * this.level.hp ** 0.6 * (1 + this.stats.perfectDmg);
    const cols = [[0.5, 0.95, 1], [1, 0.7, 0.25], [1, 0.4, 0.7], [1, 0.88, 0.35]];
    for (let i = 0; i <= lv; i++) // 一层伤害，其余是跟在后面的余波
      this.rings.push({ x: p.x, z: p.z, r: 0, R: h.R * (1 - i * 0.16), t: -i * 0.11, dur: 0.45, dmg: i ? 0 : dmg, w: null, hit: i ? new Set(this.enemies) : new Set(), col: cols[(lv + i) % 4], knock: i ? 0 : 8 + lv * 3, clear: !!h.clear });
    r.skill = Math.min(100, r.skill + h.skill);
    this.world.shake = Math.max(this.world.shake, 0.2 + 0.2 * lv);
    if (lv) this.hitStop(0.03 + 0.03 * lv);
    this.music.sfx('hype', { tier: lv });
    this.hud.hype.burst(lv, r.streak, this.charId);
  }

  perfectHit(label, type = 't') {
    const r = this.run; const st = this.stats;
    r.lastPerfectBar = this.levelBar;
    r.perfects++;
    this.music.sfx('perfect');
    if (label) this.hud.floatText(this.world, this.player.x, 2.8, this.player.z, label, 'perfect');
    this.hud.pulseRhythm('perfect');
    const p = this.player;
    // 重音完美：脚下一圈冲击波
    if (type === 'a' && this.has('m_pro')) r.skill = Math.min(100, r.skill + 10);
    if (type === 'a') {
      const dmg = 18 * this.level.hp ** 0.6 * (1 + st.perfectDmg);
      this.rings.push({ x: p.x, z: p.z, r: 0, R: 3.4, t: 0, dur: 0.25, dmg, w: null, hit: new Set(), col: [1, 0.6, 0.85], knock: 7 });
    }
    // 下面这些效果每拍最多触发一次（十六分音符不会刷爆）
    const beat = Math.round(this.music.songTime() / this.music.beatDur);
    if (beat === this._lastPerfBeat) return;
    this._lastPerfBeat = beat;
    if (st.perfHeal) this.heal(st.perfHeal);
    if (st.perfectCrit) this.critUntil = this.music.songTime() + this.music.beatDur * 2;
    if (this.has('c_restraint')) r.skill = Math.min(100, r.skill + 8);
    if (this.has('g_remix')) this.addSticker(p.x, p.z);
    // 完美踩拍的额外攻击：轴体 / 月光石 / 监听音箱（相邻），音频 6 件套（全部武器）
    const step = Math.max(0, Math.floor(this.music.songTime() / this.music.stepDur));
    for (const w of this.weapons) {
      if (w.type === 'orbit') continue;
      const n = (w.onPerfect || 0) + (st.perfectVolley ? 1 : 0);
      if (!n) continue;
      this.music.weaponNote(w.def.voice, step, this.music.ctx.currentTime + 0.01, w.def.tone + 4, 1, 0.8);
      for (let i = 0; i < Math.floor(n); i++) this.fireWeapon(w, 1);
    }
  }

  beatPulse() {
    const p = this.player;
    const dmg = 14 * this.level.hp ** 0.6 * (1 + this.stats.perfectDmg);
    this.rings.push({ x: p.x, z: p.z, r: 0, R: 2.8, t: 0, dur: 0.25, dmg, w: null, hit: new Set(), col: [1, 0.92, 0.6], knock: 6 });
  }

  dash(buffered = null) {
    const p = this.player;
    if (p.dashCd > 0) { if (p.dashCd <= 0.15 && !this.dashBuf) this.dashBuf = { t: 0.15, j: buffered || 'miss' }; return; }
    let dx = 0, dz = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dz -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dz += 1;
    if (!dx && !dz) { dx = p.face; }
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const j = buffered || 'miss';
    p.dash = 0.16; p.dashDir = [dx, dz];
    this.world.art?.step(p.x,p.z,dx,dz,j==='perfect');
    p.vx = dx * this.stats.speed; p.vz = dz * this.stats.speed;
    const cdk = 1 - Math.min(0.5, this.stats.dashCd);
    p.dashCd = (j === 'perfect' ? 0.3 : j === 'good' ? 0.55 : 0.95) * cdk;
    p.inv = Math.max(p.inv, j === 'perfect' ? 0.32 : j === 'good' ? 0.2 : 0.1);
    this.music.sfx('dash');
    if (j === 'perfect') {
      this.hitstop = Math.max(this.hitstop, 0.04);
      const dmg = 14 * this.level.hp ** 0.6 * (1 + this.stats.perfectDmg);
      this.rings.push({ x: p.x, z: p.z, r: 0, R: 2.8, t: 0, dur: 0.25, dmg, w: null, hit: new Set(), col: [1, 0.92, 0.6], knock: 6 });
    }
  }

  castSkill() {
    const r = this.run, p = this.player;
    if (r.skill < 100) { this.music.sfx('deny'); return; }
    r.skill = 0;
    const perfect = this.judge() === 'perfect';
    if (perfect) { this.perfectHit(); this.run.perfects--; } // 完美施法不算进“完美踩拍”
    this.music.sfx('skill');
    p.anim = 'skill'; p.animT = 0;
    this.world.art?.release(this.charId,p.x,p.z,perfect);
    this.world.shake = 0.5;
    const pow = this.weapons.reduce((s, w) => s + w.dmg * w.dmgMult, 0); // 技能随构筑变强
    if (this.charId === 'whale') {
      const bonus = 1 + Math.min(0.6, r.shards * 0.004);
      const dmg = (20 + pow * 1.2) * bonus * (perfect ? 1.5 : 1);
      // 大饭团：朝最近的怪（没有就朝面向）滚出去，碾过的怪受伤并被撞开，滚到头炸成一圈米粒，落下几颗能吃的饭粒
      const tg = this.nearestEnemy(p.x, p.z, 16);
      const ang = tg ? Math.atan2(tg.z - p.z, tg.x - p.x) : Math.atan2(0, p.face || 1);
      this.throwOnigiri(p.x, p.z, ang, dmg, perfect ? 1.25 : 1, 0);
      if (this.has('w_tide')) this.throwOnigiri(p.x, p.z, ang + 0.5, dmg * 0.6, 0.8, this.music.beatDur);
      if (this.has('w_whalefall')) this.heal(Math.round(this.stats.maxHp * 0.2));
      if (this.stats.waveBuff) r.buffBars = Math.max(r.buffBars, 2);
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; this.spawnParticle(p.x, 0.5, p.z, FX.coin, 0.45, [1, 1, 1], false, { vx: Math.cos(a) * 7, vy: 4, vz: Math.sin(a) * 7, grav: 9, life: 0.9 }); }
      this.hud.cast?.(this.charId, `${this.char.skillName} ×${bonus.toFixed(2)}`, perfect);
    } else if (this.charId === 'claude') {
      const half = (perfect ? 7.5 : 6) + (this.has('c_long') ? 1.5 : 0);
      const dur = ((perfect ? 3 : 2) + (this.has('c_long') ? 1 : 0)) * this.music.barDur;
      this.frames.push({ x: p.x, z: p.z, half, t: 0, dur, cut: (12 + pow * 0.9) * (perfect ? 1.5 : 1) });
      for (const e of this.enemies) {
        if (Math.abs(e.x - p.x) < half && Math.abs(e.z - p.z) < half) { e.frozen = e.bossDef ? dur * (e.mini ? 0.5 : 0.3) : dur; e.frozenBonus = true; e.vx = e.vz = 0; }
      }
      this.hud.cast?.(this.charId, this.char.skillName, perfect);
    } else if (this.charId === 'gemini') {
      const bars = (perfect ? 3 : 2) + (this.has('m_link') ? 1 : 0);
      const dmg = (10 + pow * 0.3) * (this.has('m_link') ? 1.5 : 1) * (perfect ? 1.25 : 1);
      this.starLink = { t: 0, dur: bars * this.music.barDur, dmg, lastStep: -1 };
      this.hud.cast?.(this.charId, this.char.skillName, perfect);
    } else {
      const dur = ((perfect ? 6 : 4) + (this.has('g_director') ? 2 : 0)) * this.music.barDur;
      this.clones.push({ x: p.x, z: p.z, t: 0, dur, face: p.face });
      if (this.has('g_series')) { const a = Math.random() * Math.PI * 2; const c = this.clampArena(p.x + Math.cos(a) * 4, p.z + Math.sin(a) * 4); this.clones.push({ x: c.x, z: c.z, t: 0, dur, face: -p.face }); }
      this.hud.cast?.(this.charId, this.char.skillName, perfect);
    }
    if (this.combos.some((c) => c.combo.id === 'teatime')) this.heal(3);
  }

  // ---------------- 每帧 ----------------
  update(dt) {
    const m = this.music;
    const now = m.ctx ? m.ctx.currentTime - ((m.ctx.outputLatency || 0) + (m.ctx.baseLatency || 0)) : 0;
    if (this.events.length) {
      const due = [];
      this.events = this.events.filter((ev) => { if (ev.t <= now) { due.push(ev); return false; } return true; });
      due.sort((a, b) => a.t - b.t).forEach((ev) => ev.fn());
    }
    const st = this.state;
    if (st === 'clear') {
      this.clearTimer -= dt;
      this.updateParticles(dt); this.updatePlayer(dt, true);
      if (this.clearTimer <= 0) { this.state = this.victory ? 'win' : 'shop'; this.onWaveDone && this.onWaveDone(this.victory); }
      return;
    }
    if (st !== 'combat' && st !== 'arming') { this.updateParticles(dt); return; }
    // 顿帧：打中大目标时世界慢一下（音乐不受影响）
    const realDt = dt;
    // 顿帧：战斗模拟放慢到 8%（节拍和音乐照常走，判定按歌曲时间不受影响）
    if (this.hitStopT > 0) { this.hitStopT -= dt; dt *= 0.08; }
    if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.12; }
    this._numT -= realDt;
    if (this.dashBuf) { this.dashBuf.t -= realDt; if (this.player.dashCd <= 0) { const j = this.dashBuf.j; this.dashBuf = null; this.dash(j); } else if (this.dashBuf.t <= 0) this.dashBuf = null; }
    if (st === 'combat') this.updateChart();
    if (this.charId === 'gemini') this.updateTwins(realDt);
    this.updateDrones(realDt);
    this.updateOnigiri(dt);
    this.updatePlayer(realDt, false);
    this.updateEnemies(dt);
    this.tickBurn(dt);
    this.updateBullets(dt);
    this.updateEffects(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    const r = this.run;
    r.comboT -= dt; if (r.comboT <= 0) r.combo = 0;
    r.skill = Math.min(100, r.skill + dt * 4 * (1 + this.stats.skillRate + (this.has('m_pro') ? 0.3 : 0)));
    // 世界复苏：随关卡推进
    const target = 0.3 + 0.1 * r.levelsCleared + (this.state === 'combat' ? 0.1 * Math.min(1, this.levelBar / LEVEL_BARS) : 0);
    r.restore += (Math.min(1, target) - r.restore) * Math.min(1, dt * 0.5);
  }

  clampArena(x, z, R = ARENA_R - 0.5) {
    const d = Math.hypot(x, z);
    if (d > R) { x = x / d * R; z = z / d * R; }
    return { x, z };
  }

  updatePlayer(dt, frozen) {
    const p = this.player;
    p.inv = Math.max(0, p.inv - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.hurtT = Math.max(0, p.hurtT - dt);
    p.animT += dt;
    let dx = 0, dz = 0;
    if (!frozen) {
      if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
      if (this.keys.has('w') || this.keys.has('arrowup')) dz -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) dz += 1;
    }
    const l = Math.hypot(dx, dz);
    let speed = this.stats.speed;
    for (const tr of this.trails) if (dist2(p.x, p.z, tr.x, tr.z) < (tr.big ? 2.2 : 0.8)) { speed *= tr.big ? 0.5 : 0.6; break; }
    if (p.dash > 0) {
      p.dash -= dt;
      const k = 1 + Math.max(0, p.dash / 0.16) * 0.8;
      p.x += p.dashDir[0] * 15 * k * dt; p.z += p.dashDir[1] * 15 * k * dt;
      if (Math.random() < 0.8) this.spawnParticle(p.x, 0.6, p.z, FX.glow, 0.6, [0.9, 0.95, 1], true, { life: 0.3 });
    } else {
      const tx = l > 0 ? dx / l * speed : 0, tz = l > 0 ? dz / l * speed : 0;
      const k = 1 - Math.exp(-dt * (l > 0 ? 26 : 14));
      p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
      p.x += p.vx * dt; p.z += p.vz * dt;
    }
    if (dx) p.face = dx > 0 ? 1 : -1;
    const c = this.clampArena(p.x, p.z); p.x = c.x; p.z = c.z;
    p.moving = l > 0;
    if (p.anim === 'happy' || p.anim === 'skill') { if (p.animT > (p.anim === 'skill' ? 0.9 : 99) && !frozen) p.anim = 'idle'; }
    if (!frozen && p.anim !== 'skill') p.anim = p.hurtT > 0 ? 'hurt' : p.moving ? 'walk' : 'idle';
  }

  updateEnemies(dt) {
    const p = this.player; const es = this.enemies;
    const now = performance.now();
    for (const e of es) {
      e.flash = Math.max(0, e.flash - dt * 6);
      e.born = Math.min(1, e.born + dt * 3);
      if (e.frozen > 0) { e.frozen -= dt; continue; }
      const dx = p.x - e.x, dz = p.z - e.z; const d = Math.hypot(dx, dz) || 1;
      if (e.bossDef) {
        const bd = e.bossDef; const sp = bd.speed * (e.enraged ? 1.3 : 1) * (e.spdMul || 1);
        if (bd.hop) { e.hop = Math.min(1, e.hop + dt * 2.2); e.vx *= Math.exp(-dt * 3.2); e.vz *= Math.exp(-dt * 3.2); }
        else {
          const want = bd.keepAway ? (d > bd.keepAway + 1 ? 1 : d < bd.keepAway - 1 ? -0.6 : 0) : 1;
          e.vx = dx / d * sp * want; e.vz = dz / d * sp * want;
        }
        if (this.bossMods(e).some((m) => m.k === 'trail')) { e.trailT = (e.trailT || 0) - dt; if (e.trailT <= 0) { e.trailT = 0.35; this.trails.push({ x: e.x, z: e.z, t: 0, dur: 6, big: 1 }); } }
      } else {
        const sp = e.def.speed * e.spd * (e.slowT > 0 ? 1 - e.slowK : 1);
        switch (e.type) {
          case 'slime': case 'worm': case 'wormlet':
            e.hop = Math.min(1, e.hop + dt * 2.2);
            e.vx *= Math.exp(-dt * 3.2); e.vz *= Math.exp(-dt * 3.2);
            break;
          case 'bat': {
            const wob = Math.sin(now / 300 + e.ph) * 0.7;
            e.vx = (dx / d + (-dz / d) * wob) * sp; e.vz = (dz / d + (dx / d) * wob) * sp;
            break;
          }
          case 'popup': {
            const want = d > 8 ? 1 : d < 6 ? -1 : 0;
            e.vx = dx / d * sp * want + Math.cos(e.ph + now / 900) * 0.6;
            e.vz = dz / d * sp * want + Math.sin(e.ph + now / 900) * 0.6;
            break;
          }
          case 'snail':
            e.vx = dx / d * sp; e.vz = dz / d * sp;
            e.trailT = (e.trailT || 0) - dt;
            if (e.trailT <= 0) { e.trailT = 0.5; this.trails.push({ x: e.x, z: e.z, t: 0, dur: 6 }); }
            break;
          case 'trojan':
            e.vx = dx / d * sp; e.vz = dz / d * sp;
            if (d < 4 && !e.opened) { // 木马打开：放出蝙蝠
              e.opened = true; e.flash = 1; this.burst(e.x, e.z, FX.pixel, 10, [1, 0.8, 0.5], true);
              for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28; const c = this.spawnEnemy('bat', e.x + Math.cos(a), e.z + Math.sin(a)); c.born = 0.6; }
            }
            break;
          case 'firewall':
            e.vx = dx / d * sp; e.vz = dz / d * sp;
            break;
          default:
            e.vx = dx / d * sp; e.vz = dz / d * sp;
        }
      }
      const kx = e.kx || 0, kz = e.kz || 0;
      e.x += (e.vx + kx) * dt; e.z += (e.vz + kz) * dt;
      e.kx = kx * Math.exp(-dt * 7); e.kz = kz * Math.exp(-dt * 7);
      const c = this.clampArena(e.x, e.z, ARENA_R + 1); e.x = c.x; e.z = c.z;
      if (d < e.r + 0.45 && e.born >= 1) this.hurtPlayer(e.dmg * (e.enraged ? 1.5 : 1));
    }
    // 互相推开
    for (let i = 0; i < es.length; i++) {
      const a = es[i];
      for (let j = i + 1; j < es.length; j++) {
        const b = es[j]; const rr = a.r + b.r;
        const ddx = b.x - a.x, ddz = b.z - a.z; const dd = ddx * ddx + ddz * ddz;
        if (dd < rr * rr && dd > 1e-6) {
          const dl = Math.sqrt(dd); const push = (rr - dl) * 0.5;
          const ux = ddx / dl, uz = ddz / dl;
          const wa = a.bossDef ? 0.1 : 1, wb = b.bossDef ? 0.1 : 1;
          a.x -= ux * push * wa; a.z -= uz * push * wa; b.x += ux * push * wb; b.z += uz * push * wb;
        }
      }
    }
    this.enemies = es.filter((e) => e.hp > 0);
    // 环绕武器：持续转动，碰到就伤害（每拍一次）
    this.satAngle += dt * (Math.PI * 2 / this.music.barDur);
    this.satPos = [];
    const beatIdx = Math.floor(this.music.beatFloat());
    for (const w of this.weapons) {
      if (w.type !== 'orbit') continue;
      const P = w.def.p; const n = (P.n || 2) + w.count; const R = (P.r || 2.2) * (1 + w.area);
      const dmg = w.dmg * w.dmgMult * (this.run.buffBars > 0 ? 1.5 : 1);
      for (let i = 0; i < n; i++) {
        const a = this.satAngle * (P.r > 3 ? 0.7 : 1) + i / n * Math.PI * 2 + w.uid;
        const sx = p.x + Math.cos(a) * R, sz = p.z + Math.sin(a) * R;
        this.satPos.push([sx, sz, w.id, w.tier]);
        for (const e of this.enemies) {
          if (e.satHit === beatIdx + w.uid * 1000) continue;
          if (dist2(sx, sz, e.x, e.z) < (e.r + 0.5) ** 2) { e.satHit = beatIdx + w.uid * 1000; this.damage(e, dmg, w, Math.cos(a) * 2, Math.sin(a) * 2); }
        }
      }
    }
  }

  updateBullets(dt) {
    for (const b of this.bullets) {
      if (b.boomer) {
        const bm = b.boomer;
        if (bm.out > 0) { bm.out -= dt; if (bm.out <= 0) { b.hit.clear(); bm.back = true; } }
        else {
          const hx = bm.home.x - b.x, hz = bm.home.z - b.z; const hd = Math.hypot(hx, hz) || 1;
          const sp = Math.min(22, Math.hypot(b.vx, b.vz) + dt * 40);
          b.vx += (hx / hd * sp - b.vx) * Math.min(1, dt * 10); b.vz += (hz / hd * sp - b.vz) * Math.min(1, dt * 10);
          if (hd < 0.7) b.life = 0;
        }
        b.rot = (b.rot || 0) + b.spin * dt;
      } else if (b.homing) {
        const t = this.nearestEnemy(b.x, b.z, 8);
        if (t) {
          const sp = Math.hypot(b.vx, b.vz); const a = Math.atan2(b.vz, b.vx); const ta = Math.atan2(t.z - b.z, t.x - b.x);
          let da = ta - a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const na = a + Math.max(-b.homing * dt, Math.min(b.homing * dt, da));
          b.vx = Math.cos(na) * sp; b.vz = Math.sin(na) * sp;
        }
      }
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      if (b.trail && Math.random() < 0.5) this.spawnParticle(b.x, 0.7, b.z, FX.glow, 0.3, b.col, true, { life: 0.25 });
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.hit.has(e)) continue;
        if (dist2(b.x, b.z, e.x, e.z) < (b.r + e.r) ** 2) {
          b.hit.add(e);
          const sp = Math.hypot(b.vx, b.vz) || 1;
          const back = b.boomer && b.boomer.back && b.w && b.w.backDouble ? 2 : 1;
          this.damage(e, b.dmg * back, b.w, b.vx / sp * 1.2, b.vz / sp * 1.2);
          this.spawnParticle(b.x, 0.7, b.z, FX.sparkle, 0.5, b.col, true, { life: 0.2 });
          if (b.boom) { // U 盘：命中爆炸
            for (const f of this.enemies) if (f !== e && dist2(f.x, f.z, b.x, b.z) < b.boom * b.boom) this.damage(f, b.dmg * 0.6, b.w, 0, 0, true);
            this.rings.push({ x: b.x, z: b.z, r: 0, R: b.boom, t: 0, dur: 0.18, dmg: 0, w: null, hit: new Set(this.enemies), col: [1, 0.85, 0.6], knock: 0 });
          }
          if (b.pierce-- <= 0) { b.life = 0; break; }
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    const p = this.player;
    for (const b of this.ebullets) {
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      if (Math.hypot(b.x, b.z) > ARENA_R + 3) b.life = 0;
      if (dist2(b.x, b.z, p.x, p.z) < (b.r + 0.4) ** 2 && p.inv <= 0) { b.life = 0; this.hurtPlayer(b.dmg); }
    }
    this.ebullets = this.ebullets.filter((b) => b.life > 0);
  }

  updateEffects(dt) {
    for (const r of this.rings) {
      r.t += dt; if (r.t < 0) continue;
      const k = Math.min(1, r.t / r.dur); r.r = r.R * (1 - (1 - k) * (1 - k));
      for (const e of this.enemies) {
        if (r.hit.has(e)) continue;
        const d = Math.hypot(e.x - r.x, e.z - r.z);
        if (d < r.r + e.r) {
          r.hit.add(e);
          const ux = (e.x - r.x) / (d || 1), uz = (e.z - r.z) / (d || 1);
          if (r.dmg > 0) this.damage(e, r.dmg, r.w, ux * r.knock, uz * r.knock);
        }
      }
      for (const b of this.ebullets) if ((r.big || r.clear) && Math.hypot(b.x - r.x, b.z - r.z) < r.r) b.life = 0;
    }
    this.rings = this.rings.filter((r) => r.t < r.dur + 0.25);
    for (const s of this.strikes) {
      s.t += dt;
      if (s.t >= s.dur && !s.done) {
        s.done = true;
        for (const e of this.enemies) { const d = Math.hypot(e.x - s.x, e.z - s.z); if (d < s.r + e.r) this.damage(e, s.dmg, s.w, (e.x - s.x) / (d || 1) * 7, (e.z - s.z) / (d || 1) * 7); }
        this.rings.push({ x: s.x, z: s.z, r: 0, R: s.r, t: 0, dur: 0.2, dmg: 0, w: null, hit: new Set(this.enemies), col: [1, 0.85, 0.55], knock: 0 });
        this.burst(s.x, s.z, FX.sparkle, 14, [1, 0.9, 0.6], true);
        this.world.shake = Math.max(this.world.shake, 0.3);
      }
    }
    this.strikes = this.strikes.filter((s) => s.t < s.dur + 0.1);
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter((b) => b.t < b.dur);
    for (const b of this.beams) b.t += dt;
    this.beams = this.beams.filter((b) => b.t < b.dur);
    for (const t of this.turrets) { t.life -= dt; t.pop = Math.max(0, t.pop - dt * 5); }
    this.turrets = this.turrets.filter((t) => t.life > 0);
    for (const tr of this.trails) tr.t += dt;
    this.trails = this.trails.filter((tr) => tr.t < tr.dur);
    for (const pa of this.patches) pa.grow = Math.min(1, pa.grow + dt);
    for (const c of this.clones) c.t += dt;
    this.clones = this.clones.filter((c) => c.t < c.dur);
    for (const f of this.frames) {
      f.t += dt;
      // 一刀斩：定格结束的一瞬间，框里所有怪挨一刀
      if (f.cut && f.t >= f.dur && !f.cutDone) {
        f.cutDone = true;
        this.slashes.push({ x: f.x, z: f.z, half: f.half, ang: Math.random() * 3.14, t: 0, dur: 0.5 });
        for (const e of this.enemies) if (e.hp > 0 && Math.abs(e.x - f.x) < f.half && Math.abs(e.z - f.z) < f.half) this.damage(e, f.cut, null, 0, 0);
        this.world.shake = Math.max(this.world.shake, 0.8); this.hitStop(0.1); this.music.sfx('boss');
      }
    }
    for (const s of this.slashes) s.t += dt;
    this.slashes = this.slashes.filter((s) => s.t < s.dur);
    this.frames = this.frames.filter((f) => f.t < f.dur);
    // 刷怪预警
    let spawned = false;
    for (const w of this.warnings) {
      w.t += dt;
      if (w.t >= w.dur) {
        spawned = true;
        this.spawnEnemy(w.type, w.x, w.z, w.affix || null); this.burst(w.x, w.z, FX.pixel, w.affix ? 14 : 5, w.affix ? [1, 0.85, 0.5] : [0.6, 0.9, 1], true);
        if (w.affix) { this.hud.floatText(this.world, w.x, 2.6, w.z, `精英 · ${ELITE_AFFIXES[w.affix].name}`, 'elite'); this.music.sfx('boss'); }
      }
    }
    if (spawned) this.music.sfx('spawn');
    this.warnings = this.warnings.filter((w) => w.t < w.dur);
    // 关闭按钮雨
    const p = this.player;
    const songNow = this.music.songTime();
    for (const x of this.xmarks) {
      if (x.hitTime != null && !x.done) x.t = x.dur - (x.hitTime - songNow); else x.t += dt;
      if (x.t >= x.dur && !x.done) {
        x.done = true;
        this.world.shake = Math.max(this.world.shake, 0.3);
        this.burst(x.x, x.z, FX.pixel, 8, [1, 0.5, 0.6], true);
        if (dist2(p.x, p.z, x.x, x.z) < x.r * x.r) this.hurtPlayer(x.dmg || 12);
      }
    }
    this.xmarks = this.xmarks.filter((x) => x.t < x.dur + 0.25);
  }

  updatePickups(dt) {
    const p = this.player; const R = this.stats.pickup;
    let got = 0;
    for (const s of this.pickups) {
      s.t += dt;
      s.vx *= Math.exp(-dt * 4); s.vz *= Math.exp(-dt * 4);
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      const pull = d < R * (s.item ? 1.5 : 1) && s.t > 0.4;
      if (pull) { const k = 18 / Math.max(d, 0.3); s.vx += (p.x - s.x) * k * dt; s.vz += (p.z - s.z) * k * dt; }
      s.x += s.vx * dt; s.z += s.vz * dt;
      if (d < 0.6 && s.t > 0.4) { s.dead = true; if (!s.item && !s.heal) got++; this.collect(s); }
    }
    if (got) { this._pk = ((this._pk || 0) + 1) % 12; this.music.sfx('pickup', { pitch: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][this._pk] }); }
    this.pickups = this.pickups.filter((s) => !s.dead);
  }

  spawnParticle(x, y, z, frame, size, col, additive, o = {}) {
    if (this.particles.length > 1400) return;
    this.particles.push({ x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, grav: o.grav || 0, life: o.life || 0.6, max: o.life || 0.6, frame, size, col, add: additive, rot: Math.random() * 6, spin: o.spin || 0 });
  }
  burst(x, z, frame, n, col, add) {
    for (let i = 0; i < n; i++) this.spawnParticle(x, 0.6, z, frame, rand(0.2, 0.4), col, add, { vx: rand(-3, 3), vy: rand(1, 4), vz: rand(-3, 3), grav: 6, life: rand(0.3, 0.7), spin: rand(-5, 5) });
  }
  updateParticles(dt) {
    for (const q of this.particles) {
      q.life -= dt; q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.spin * dt;
      if (q.y < 0.05) { q.y = 0.05; q.vx *= 0.6; q.vz *= 0.6; q.vy = 0; }
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const f of this.flowers) f.g = Math.min(1, f.g + dt * 2);
  }

  // ---------------- 绘制 ----------------
  draw(time, beatPhase, poseDt = 0) {
    const B = this.batches; const p = this.player;
    const D = B.decals; D.begin();
    const E = B.enemies; E.begin();
    const N = B.fxNormal; N.begin();
    const A = B.fxAdd; A.begin();


    // 小花（永久装饰）
    for (const f of this.flowers) {
      const s = f.s * f.g;
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + f.x; N.push(f.x + Math.cos(a) * s * 0.35, 0.12, f.z + Math.sin(a) * s * 0.25, s * 0.6, s * 0.38, FX.petalWhite, f.c[0], f.c[1], f.c[2], 1, 0, a); }
      N.push(f.x, 0.14, f.z, s * 0.32, s * 0.32, FX.glow, 1, 0.85, 0.35, 1);
    }
    if (!p) { this._endDraw(); return; }

    // 花丛
    for (const pa of this.patches) {
      D.push(pa.x, pa.z, pa.r * 2 * pa.grow, 4, 0, 1, 0.72, 0.84, 0.95);
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + time * 0.3; const rr = pa.r * 0.75 * pa.grow;
        N.push(pa.x + Math.cos(a) * rr, 0.35 + Math.sin(time * 3 + i) * 0.08, pa.z + Math.sin(a) * rr, 0.55, 0.55, FX.heart, 1, 1, 1, 0.9);
      }
    }
    // 黏液
    for (const tr of this.trails) D.push(tr.x, tr.z, 1.6, 0, 0, 0.55, 0.95, 0.6, 0.35 * (1 - tr.t / tr.dur));
    const art=this.world.art;
    art.begin(this,poseDt);
    // 刷怪预警
    for (const w of this.warnings) D.push(w.x, w.z, 1.6, 3, w.t / w.dur, 0.55, 0.85, 1, 0.8);
    for (const x of this.xmarks) {
      D.push(x.x, x.z, x.r * 2, 5, x.t / x.dur, 1, 0.13, 0.24, x.done ? 0.9 * (1 - (x.t - x.dur) * 4) : 0.85);
      if (!x.done) { const k = x.t / x.dur; N.push(x.x, 0.3 + (1 - k) * 8, x.z, 1.1, 1.1, FX.closeX); }
    }
    // 流星落点
    for (const s of this.strikes) {
      const k = Math.min(1, s.t / s.dur);
      D.push(s.x, s.z, s.r * 2, 6, k, 1, 0.85, 0.5, s.done ? 0.9 * (1 - (s.t - s.dur) * 10) : 0.85);
      if (!s.done) { A.push(s.x + (1 - k) * 3, 0.4 + (1 - k) * 10, s.z - (1 - k) * 2, 1.6, 1.6, FX.sparkle, 1, 0.9, 0.6, 1); A.push(s.x + (1 - k) * 3, 0.4 + (1 - k) * 10, s.z - (1 - k) * 2, 2.4, 2.4, FX.glow, 1, 0.8, 0.5, 0.8); }
    }
    D.push(p.x, p.z, 2.16, 7, 0, .037, .025, .066, p.dash > 0 ? .44 : .73);

    // 怪物。优先使用三维关节，未定义模型的品种保留平面图集作为后备。
    const eb = Math.floor(this.music.beatFloat());
    const foes = this.world.foes;
    foes.begin();
    for (const e of this.enemies) {
      const def = e.def, size = def.size * e.scale;
      if(e.hp<=0) continue;
      D.push(e.x, e.z, size * 0.88, 0, 0, 0.12, 0.1, 0.2, 0.28);
      if (e.elite) D.push(e.x, e.z, size * 1.3, 1, 0.08, 1, 0.8, 0.4, 0.55 + 0.35 * Math.sin(time * 6));
      if (e.mini) D.push(e.x, e.z, size * 1.5, 1, 0.1, 1, 0.5, 0.6, 0.5 + 0.3 * Math.sin(time * 5));
      const s = size * 1.15 * e.born * (1 + e.flash * 0.1);
      if (!foes.show(e,p,poseDt)) {
        const fr = def.frames[(eb + (e.ph > 3 ? 1 : 0)) % 2];
        const hop = e.type==='worm'||e.type==='wormlet'?Math.sin(Math.min(1,e.hop)*Math.PI)*.45:0;
        const squash = e.type==='worm' && e.hop<.15 ? 1.15 : 1;
        const tint = e.charging ? [1,0.6,0.55] : e.elite ? [1,0.88,0.65] : (e.tint || [1,1,1]);
        E.push(e.x,hop,e.z,s*(p.x<e.x?-1:1)*squash,s/squash,fr,tint[0],tint[1],tint[2],1,e.flash*.85);
      }
      if (e.frozen>0) art.frozen(e);
      if (e.poisoned>0 || e.slowT>0 || e.armor>0 || e.crackT>0 || e.burn>0 || e.burning>0 || e.shieldHp>0) art.status(e,size);
    }
    foes.end(poseDt);
    // 炮台
    for (const t of this.turrets) {
      D.push(t.x, t.z, 1, 0, 0, 0.1, 0.15, 0.1, 0.2);
    }
    // 视频回放的立体投影与时间码由 BattleArt 同步更新。
    const blink = p.inv > 0 && p.hurtT <= 0 && this.state === 'combat' ? (Math.sin(time * 40) > 0 ? 0.45 : 1) : 1;
    this.world.hero.show(this.charId, p, time, this.world.uniforms.beat.value, p.hurtT || (1 - blink) * .24, this.twins);
    // 环绕物的外观由 BattleArt 根据装备决定。

    for(const b of this.bullets) art.bullet(b);
    for(const b of this.ebullets) art.hostile(b);
    // 拾取物（萤火）
    for (const s of this.pickups) {
      if (s.rice) art.rice.pickup(art,s);
      else if (s.heal) N.push(s.x, 0.7 + Math.sin(time * 4) * 0.2, s.z, 0.9, 0.9, FX.heart, 1, 1, 1, 1);
      else if (s.item) {
        const c = TIER_RGB[ITEMS[s.item.id].kind === 'consumable' ? 0 : s.item.tier]; const y = 0.8 + Math.sin(time * 3 + s.x) * 0.2;
        A.push(s.x,y,s.z,1.97,1.97,FX.glow,c[0],c[1],c[2],.673);
        art.loot(s.item,s.x,y,s.z,c);
        D.push(s.x, s.z, 1.4, 1, 0.1, c[0], c[1], c[2], 0.7);
      } else A.push(s.x, 0.5 + Math.sin(time * 4 + s.x) * 0.15, s.z, 0.7, 0.7, FX.shard, 1, 0.95, 0.6, 1);
    }
    // 粒子
    for (const q of this.particles) {
      const a = Math.min(1, q.life / q.max * 2);
      // 保留施法粒子的原有弹道，鲸鱼娘的旧金币帧换成米粒。
      const frame = this.charId === 'whale' && q.frame === FX.coin ? FX.rice : q.frame;
      (q.add ? A : N).push(q.x, q.y, q.z, q.size, q.size, frame, q.col[0], q.col[1], q.col[2], a, 0, q.rot);
    }
    art.end();
    this._endDraw();
  }

  _endDraw() { const B = this.batches; for (const k in B) B[k].end(); }
}
