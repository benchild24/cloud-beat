// 背包网格：摆放、相邻、系列（套装）、相邻组合、宝石镶嵌、三合一升阶，以及把背包算成战斗用的武器和属性。
import { ITEMS, TAGS, SET_STEPS, COMBOS, TIER_DMG, EVOLUTIONS, gemEffect, slotsOf, SIZE_W, SIZE_A, EXCL_SETS, scaleEff } from './items.js';
import { CHAR_AFFINITY } from './affinity.js';

let UID = 1;
export function newItem(id, tier = 0) {
  const d = ITEMS[id];
  if (d.kind === 'acc') tier = d.tier; // 饰品品阶固定
  return { uid: UID++, id, tier, x: 0, y: 0, rot: 0, gems: [], grow: 0 };
}

export function shapeOf(id, rot = 0) {
  let cells = ITEMS[id].shape.map(([x, y]) => [x, y]);
  for (let r = 0; r < (rot % 4); r++) {
    const h = Math.max(...cells.map((c) => c[1])) + 1;
    cells = cells.map(([x, y]) => [h - 1 - y, x]);
  }
  const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]);
}
export function shapeSize(cells) {
  return [Math.max(...cells.map((c) => c[0])) + 1, Math.max(...cells.map((c) => c[1])) + 1];
}

export class Grid {
  constructor(w, h) { this.w = w; this.h = h; this.items = []; }
  cellsOf(it) { return shapeOf(it.id, it.rot).map(([x, y]) => [x + it.x, y + it.y]); }
  occupant(x, y, ignoreUid) {
    for (const it of this.items) {
      if (it.uid === ignoreUid) continue;
      for (const [cx, cy] of this.cellsOf(it)) if (cx === x && cy === y) return it;
    }
    return null;
  }
  canPlace(it, x, y, rot, ignoreUid = it.uid) {
    for (const [cx, cy] of shapeOf(it.id, rot)) {
      const gx = cx + x, gy = cy + y;
      if (gx < 0 || gy < 0 || gx >= this.w || gy >= this.h) return false;
      if (this.occupant(gx, gy, ignoreUid)) return false;
    }
    return true;
  }
  place(it, x, y, rot) { it.x = x; it.y = y; it.rot = rot; if (!this.items.includes(it)) this.items.push(it); }
  remove(it) { this.items = this.items.filter((o) => o !== it); }
  autoPlace(it) {
    for (let rot = 0; rot < 4; rot++) for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.canPlace(it, x, y, rot)) { this.place(it, x, y, rot); return true; }
    }
    return false;
  }
  adjacent(a, b) {
    const ca = this.cellsOf(a), cb = this.cellsOf(b);
    for (const [ax, ay] of ca) for (const [bx, by] of cb) if (Math.abs(ax - bx) + Math.abs(ay - by) === 1) return true;
    return false;
  }
  neighbors(a) { return this.items.filter((b) => b !== a && this.adjacent(a, b)); }
  resize(w, h) { this.w = Math.max(this.w, w); this.h = Math.max(this.h, h); }
  free() { let n = 0; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.occupant(x, y)) n++; return n; }
}

// ---------------- 宝石 ----------------
export function canSocket(host, gem) {
  const d = ITEMS[host.id];
  return ITEMS[gem.id].kind === 'gem' && (d.kind === 'weapon' || d.kind === 'acc') && host.gems.length < slotsOf(d, host.tier);
}
export function socket(host, gem) { host.gems.push({ id: gem.id, tier: gem.tier, uid: gem.uid }); }

// ---------------- 三合一：3 件同名同品阶的武器 / 宝石 → 1 件高一阶 ----------------
// 优先保留背包里的那件；被合掉的武器上镶的宝石退回暂存栏。返回合成记录。
export function mergeTriples(bag, stash) {
  const log = [];
  for (let guard = 0; guard < 20; guard++) {
    const all = [...bag.items.map((it) => [bag, it]), ...stash.items.map((it) => [stash, it])];
    const groups = {};
    for (const [g, it] of all) {
      const k = ITEMS[it.id].kind;
      if ((k !== 'weapon' && k !== 'gem') || it.tier >= 3) continue;
      (groups[it.id + '|' + it.tier] ||= []).push([g, it]);
    }
    const hit = Object.values(groups).find((l) => l.length >= 3);
    if (!hit) break;
    hit.sort((a, b) => (a[1].x < 0) - (b[1].x < 0) || (a[0] === bag ? 0 : 1) - (b[0] === bag ? 0 : 1) || b[1].gems.length - a[1].gems.length);
    const [keepG, keep] = hit[0];
    for (const [g, it] of hit.slice(1, 3)) {
      g.remove(it);
      for (const gm of it.gems) { const back = newItem(gm.id, gm.tier); if (!stash.autoPlace(back)) keep.gems.length < slotsOf(ITEMS[keep.id], keep.tier + 1) && keep.gems.push(gm); }
    }
    keep.tier++;
    keep.grow = Math.max(keep.grow || 0, 0);
    log.push({ id: keep.id, tier: keep.tier, inBag: keepG === bag });
  }
  for (const e of evolve(bag, stash)) log.push(e);
  return log;
}

// ---------------- 进化：蓝色及以上的武器挨着它的催化饰品 → 变成进化武器 ----------------
// 返回记录 { id, tier, inBag, evolved: true, from }，跟三合一的记录放在一起，调用方照常处理。
export function evolve(bag, stash) {
  const log = [];
  for (const it of [...bag.items]) {
    if (it.tier < 2) continue;
    const ev = EVOLUTIONS.find((e) => e.from === it.id);
    if (!ev) continue;
    if (!bag.neighbors(it).some((nb) => nb.id === ev.with)) continue;
    const from = it.id; const oldTier = it.tier;
    // 形状可能不同（5090 是 1×2，进化后是 1×1），先拿出来再放回原位
    bag.remove(it);
    it.id = ev.into; it.rot = 0; it.tier = 3; // 进化武器一律是橙色
    if (!bag.canPlace(it, it.x, it.y, 0)) { if (!bag.autoPlace(it)) { it.id = from; it.tier = oldTier; bag.place(it, it.x, it.y, it.rot); continue; } }
    else bag.place(it, it.x, it.y, 0);
    const max = slotsOf(ITEMS[it.id], it.tier);
    while (it.gems.length > max) { const gm = it.gems.pop(); const back = newItem(gm.id, gm.tier); if (stash) stash.autoPlace(back); }
    log.push({ id: it.id, tier: 3, inBag: true, evolved: true, from });
  }
  return log;
}

// ---------------- 系列计数 ----------------
export function setCounts(bag) {
  const c = {};
  for (const it of bag.items) for (const t of ITEMS[it.id].tags || []) c[t] = (c[t] || 0) + 1;
  return c;
}
export function activeSets(bag) {
  const c = setCounts(bag); const out = [];
  for (const [t, n] of Object.entries(c)) {
    const lv = SET_STEPS.filter((s) => n >= s).length;
    if (lv) out.push({ tag: t, n, lv });
  }
  return out;
}

// ---------------- 相邻组合 ----------------
export function activeCombos(bag) {
  const out = [];
  for (const cb of COMBOS) {
    for (const a of bag.items) {
      if (!cb.a.includes(a.id)) continue;
      for (const b of bag.items) if (b !== a && cb.b.includes(b.id) && bag.adjacent(a, b)) out.push({ combo: cb, a, b });
    }
  }
  return out;
}

// ---------------- 把背包算成战斗数据 ----------------
const W_KEYS = ['dmg', 'crit', 'critDmg', 'count', 'pierce', 'area', 'homing', 'echo', 'echoFull', 'double', 'onPerfect', 'freeze', 'lifesteal', 'chainProc', 'chainJumps', 'noDecay', 'backDouble', 'killCoin', 'turret', 'grow', 'burn', 'armorPen', 'poison', 'slow'];
function addW(w, eff, k = 1) {
  for (const [key, v] of Object.entries(eff)) {
    if (key === 'dmg') w.dmgMult += v * k;
    else if (key === 'homing' || key === 'echo' || key === 'echoFull' || key === 'double' || key === 'noDecay' || key === 'backDouble') w[key] = 1;
    else if (key === 'grow') w.growRate += v;
    else if (W_KEYS.includes(key)) w[key] = (w[key] || 0) + v * k;
  }
}
function addG(st, eff) {
  for (const [k, v] of Object.entries(eff)) {
    if (k === 'speed' || k === 'pickup') st[k + 'Pct'] += v;
    else st[k] = (st[k] || 0) + v;
  }
}

export function computeLoadout(bag, char, charId, meta, bonus = null) {
  const st = {
    maxHp: char.hp + (meta.hp || 0) * 5, speed: char.speed, speedPct: 0, armor: 0, pickup: 2.4, pickupPct: 0, crit: 0.05, critDmg: 1.0,
    regen: 0, perfectDmg: 0, resMax: 5, resBonus: 0, noCrit: charId === 'whale', dmg: charId === 'whale' ? 0.2 : charId === 'gemini' ? -0.35 : 0, area: 0,
    interest: 0, shieldStart: 0, skillRate: 0, perfWin: 0, perfHeal: 0, luck: meta.luck || 0, freeze: 0, frozenDmg: 0, dashCd: 0,
    turretDmg: 0, turretCount: 0, turretFast: 0, revive: 0, coinPct: 0, netChain: 0, hoard: 0, perfectCrit: 0, flash: 0, perfectVolley: 0, shieldRegen: 0, burn: 0, armorPen: 0,
    poison: 0, slow: 0, chillDmg: 0, xpPct: 0, toxSpread: 0, droneDmg: 0, waveBuff: 0,
  };
  const sizeA = (it) => SIZE_A[ITEMS[it.id].shape.length - 1];
  const scaled = scaleEff;
  // 每关的系统升级（三选一）累计的属性
  if (bonus) addG(st, bonus);
  // 饰品：全局属性 + 镶在饰品上的宝石
  for (const it of bag.items) {
    const d = ITEMS[it.id];
    if (d.kind !== 'acc') continue;
    addG(st, scaled(d.stats, sizeA(it)));
    for (const gm of it.gems) addG(st, gemEffect(ITEMS[gm.id], gm.tier, 'acc'));
  }
  // 系列
  const sets = activeSets(bag);
  const setW = {};
  for (const s of sets) {
    const steps = TAGS[s.tag].steps;
    for (let i = 0; i < s.lv; i++) { if (steps[i].g) addG(st, steps[i].g); if (steps[i].w) addW(setW, steps[i].w); }
  }
  // 相邻组合
  const combos = activeCombos(bag);
  for (const c of combos) if (c.combo.g) addG(st, c.combo.g);
  // 角色专属三件套
  const excl = bag.items.filter((it) => ITEMS[it.id].excl && ITEMS[it.id].owner === charId);
  const exclSet = new Set(excl.map((it) => it.id)).size >= 3 ? EXCL_SETS[charId] : null;
  if (exclSet) addG(st, exclSet.g);
  const aff = CHAR_AFFINITY[charId];

  const weapons = [];
  for (const it of bag.items) {
    const d = ITEMS[it.id];
    if (d.kind !== 'weapon') continue;
    const w = {
      uid: it.uid, id: it.id, def: d, type: d.type, tier: it.tier, item: it,
      dmg: d.dmg * TIER_DMG[it.tier] * (1 + (it.grow || 0)) * SIZE_W[d.shape.length - 1], dmgMult: 1 + st.dmg, crit: 0, critDmg: 0, count: 0, pierce: 0, area: st.area,
      homing: d.p.homing ? 1 : 0, echo: 0, echoFull: 0, double: 0, onPerfect: 0, freeze: 0, lifesteal: 0, chainProc: 0, chainJumps: 0,
      noDecay: d.p.noDecay ? 1 : 0, backDouble: 0, freezeBase: d.p.freeze || 0, killCoin: 0, turret: 0, growRate: 0, burn: d.p.burn || 0, armorPen: d.p.armorPen || 0, poison: d.p.poison || 0, slow: d.p.slow || 0, flags: new Set(), pattern: d.pattern, tags: d.tags,
    };
    // 系列给所有武器的效果
    for (const [k, v] of Object.entries(setW)) if (k === 'dmgMult') w.dmgMult += v - 1; else w[k] = (w[k] || 0) + v;
    // 角色专长：按她的特点 build 事半功倍
    if (aff && (aff.types.includes(d.type) || d.tags.some((t) => aff.tags.includes(t)))) w.dmgMult += aff.bonus;
    if (d.type === 'drone') w.dmgMult += st.droneDmg;
    // 相邻的饰品 + 同系列相邻 +8%。3 格以上的武器笨重，收到的相邻加成减半
    const bulky = d.shape.length >= 3 ? 0.5 : 1;
    for (const nb of bag.neighbors(it)) {
      const nd = ITEMS[nb.id];
      if (nd.kind === 'acc') addW(w, scaled(nd.adj, sizeA(nb) * bulky));
      if ((nd.tags || []).some((t) => d.tags.includes(t))) w.dmgMult += 0.08 * bulky;
    }
    // 镶嵌的宝石
    for (const gm of it.gems) addW(w, gemEffect(ITEMS[gm.id], gm.tier, 'weapon'));
    // 相邻组合
    for (const c of combos) {
      if (c.a === it && c.combo.wa) { addW(w, c.combo.wa); w.flags.add(c.combo.id); }
      if (c.b === it && c.combo.wb) { addW(w, c.combo.wb); w.flags.add(c.combo.id); }
    }
    w.freeze = (w.freeze || 0) + w.freezeBase;
    if (w.double) w.pattern = doublePattern(d.pattern);
    w.dmgMult = Math.max(0.2, w.dmgMult);
    weapons.push(w);
  }
  st.speed *= 1 + st.speedPct;
  st.pickup *= 1 + st.pickupPct;
  st.regen = Math.max(0, st.regen);
  return { stats: st, weapons, combos, sets, exclSet, aff };
}

// 节奏型加密：在两次攻击中间补一次
export function doublePattern(pat) {
  const on = pat.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  const out = pat.slice();
  on.forEach((i, k) => {
    const next = k + 1 < on.length ? on[k + 1] : on[0] + 16;
    const gap = next - i;
    if (gap >= 2) out[(i + Math.floor(gap / 2)) % 16] = true;
  });
  return out;
}
