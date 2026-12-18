// 随机物品：商店进货、Boss 掉落、快递箱都用这里。
import { ITEMS, POOL, EVOLUTIONS, SIZE_PRICE } from './items.js';
import { rollTier, ECON } from './levels.js';
import { newItem } from './backpack.js';

const pickW = (weights) => {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (const [k, v] of Object.entries(weights)) { x -= v; if (x <= 0) return k; }
  return Object.keys(weights)[0];
};

// 前期小池子：每局开局抽 11 把武器（含初始武器和角色专长武器），前 3 关只出这些，
// 这样第 2、3 关就有机会凑出三合一。第 4 关起放开全部武器。
let EARLY = null;
export const EARLY_LEVELS = 3;
export function setEarlyPool(charId, affinity = null, start = []) {
  const base = POOL.weapon.filter((id) => !(ITEMS[id].minTier > 0));
  const pick = new Set(start.filter((id) => ITEMS[id]?.kind === 'weapon'));
  const fav = base.filter((id) => affinity && (affinity.types.includes(ITEMS[id].type) || ITEMS[id].tags.some((t) => affinity.tags.includes(t))));
  const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  for (const id of shuffle(fav)) { if (pick.size >= 5) break; pick.add(id); }
  for (const id of shuffle(base)) { if (pick.size >= 11) break; pick.add(id); }
  EARLY = [...pick];
}
// 某个品阶下能出的物品：武器看最低品阶，饰品品阶固定（没有就往下找），宝石都行
export function candidates(kind, tier, levelIdx = 99) {
  if (kind === 'weapon' && EARLY && levelIdx < EARLY_LEVELS) return EARLY;
  if (kind === 'weapon') return POOL.weapon.filter((id) => (ITEMS[id].minTier || 0) <= tier);
  if (kind === 'acc') {
    for (let t = tier; t >= 0; t--) { const l = POOL.acc.filter((id) => ITEMS[id].tier === t); if (l.length) return l; }
  }
  return POOL[kind];
}

// owned：玩家背包 + 暂存栏里的物品。商店会偏向你已经有的东西（土豆兄弟式），让三合一、凑系列、找进化催化都现实。
export function rollItem(levelIdx, luck = 0, { kinds = ECON.kindWeights, minTier = 0, maxTier = 3, exclude = [], owned = null, charId = null } = {}) {
  // 角色专属：第 2 关起，每个货位 6% 出一件她还没有的专属物品
  if (charId && levelIdx >= 1 && Math.random() < 0.06) {
    const mine = POOL.excl.filter((id) => ITEMS[id].owner === charId && !(owned || []).some((x) => x.id === id));
    if (mine.length) return newItem(mine[Math.floor(Math.random() * mine.length)]);
  }
  const kind = pickW(kinds);
  const tier = Math.min(maxTier, rollTier(levelIdx, luck, minTier));
  if (owned && owned.length) {
    const biased = biasedPick(kind, tier, owned, levelIdx);
    if (biased) return biased;
  }
  let list = candidates(kind, tier, levelIdx).filter((id) => !exclude.includes(id));
  if (!list.length) list = candidates(kind, tier, levelIdx);
  const id = list[Math.floor(Math.random() * list.length)];
  return newItem(id, kind === 'acc' ? ITEMS[id].tier : tier);
}

export function rollConsumable(exclude = []) {
  const w = {};
  for (const id of POOL.consumable) if (!exclude.includes(id)) w[id] = ITEMS[id].drop;
  return pickW(w);
}

// 价格：武器 / 宝石按品阶倍率，饰品直接用表价；随通过关数涨价
import { TIER_PRICE } from './items.js';
export function basePrice(id, tier) {
  const d = ITEMS[id];
  const size = d.excl ? 1 : SIZE_PRICE[d.shape.length - 1];
  return (d.kind === 'acc' ? d.price : d.price * TIER_PRICE[tier]) * size;
}

// 偏向已有物品：武器 35% 出一把你有的（同品阶，方便凑三合一）；
// 饰品 30% 出和你同系列的，另有机会直接出你武器的进化催化
function biasedPick(kind, tier, owned, levelIdx = 99) {
  if (kind === 'weapon' && Math.random() < (levelIdx < EARLY_LEVELS ? 0.25 : 0.35)) {
    const mine = owned.filter((x) => ITEMS[x.id].kind === 'weapon' && !ITEMS[x.id].evolved && x.tier <= tier && x.tier < 3);
    if (mine.length) { const x = mine[Math.floor(Math.random() * mine.length)]; return newItem(x.id, x.tier); }
  }
  if (kind === 'acc') {
    const evos = EVOLUTIONS.filter((e) => owned.some((x) => x.id === e.from && x.tier >= 1) && !owned.some((x) => x.id === e.with));
    if (evos.length && Math.random() < 0.12 + 0.06 * tier) { const e = evos[Math.floor(Math.random() * evos.length)]; return newItem(e.with); }
    if (Math.random() < 0.3) {
      const tags = new Set(owned.flatMap((x) => ITEMS[x.id].tags || []));
      const list = candidates('acc', tier).filter((id) => (ITEMS[id].tags || []).some((t) => tags.has(t)));
      if (list.length) return newItem(list[Math.floor(Math.random() * list.length)]);
    }
  }
  return null;
}
