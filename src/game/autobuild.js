// AI 自动配装：不想摆背包的玩家，一键自动购买 + 自动摆放。
// 打分是粗略的“这套东西每小节能打多少 + 多耐打”，用来比较方案，不追求精确。
import { ITEMS } from './items.js';
import { computeLoadout, newItem, canSocket } from './backpack.js';

// 一套背包的分数：武器输出为主，生存和经济属性折算进来
export function scoreBag(game, bag) {
  const lo = computeLoadout(bag, game.char, game.charId, game.save?.data?.upgrades || {}, game.run?.bonus);
  const st = lo.stats;
  let out = 0;
  for (const w of lo.weapons) {
    const hits = (w.pattern || []).filter(Boolean).length || 4;
    const crit = st.noCrit ? 1 : 1 + Math.min(1, st.crit + w.crit) * (st.critDmg + w.critDmg);
    const dot = 1 + (st.burn + (w.burn || 0)) + (st.poison + (w.poison || 0)) * 1.33;
    const multi = 1 + (w.count || 0) * 0.5 + (w.pierce || 0) * 0.15 + (w.area || 0) * 0.5;
    out += w.dmg * w.dmgMult * hits * crit * dot * multi * (1 + (w.armorPen || 0) * 0.04);
  }
  const surv = st.maxHp * 0.6 + st.armor * 2.5 + st.regen * 10 + (st.shieldStart || 0) * 6 + (st.speedPct || 0) * 25;
  const econ = (st.xpPct || 0) * 12 + (st.interest || 0) * 0.6 + (st.coinPct || 0) * 15 + (st.luck || 0) * 2;
  return out + surv + econ;
}

// 把一件物品放到背包里得分最高的位置；放不下返回 null（不改动背包）
function bestSpot(game, bag, it) {
  let best = null;
  for (let rot = 0; rot < 4; rot++) for (let y = 0; y < bag.h; y++) for (let x = 0; x < bag.w; x++) {
    if (!bag.canPlace(it, x, y, rot)) continue;
    bag.place(it, x, y, rot);
    const s = scoreBag(game, bag);
    bag.remove(it);
    if (!best || s > best.s) best = { x, y, rot, s };
  }
  return best;
}

// 自动摆放：背包 + 暂存栏里的东西（宝石除外）全部重新摆，大件、武器先放
export function autoArrange(game) {
  const { bag, stash } = game;
  const all = [...bag.items, ...stash.items].filter((it) => ITEMS[it.id].kind !== 'gem');
  for (const it of all) { bag.remove(it); stash.remove(it); }
  const solo = (it) => { const d = ITEMS[it.id]; return (d.kind === 'weapon' ? 1000 : 0) + d.shape.length * 100 + (it.tier || 0) * 10; };
  all.sort((a, b) => solo(b) - solo(a));
  for (const it of all) {
    const spot = bestSpot(game, bag, it);
    if (spot) bag.place(it, spot.x, spot.y, spot.rot);
    else if (!stash.autoPlace(it)) stash.items.push(it); // 理论上不会发生：原来就放得下
  }
}

// 买这件能让分数涨多少（宝石按最好的镶嵌对象算；能凑三合一的额外加分）
export function gainOf(game, it) {
  const { bag, stash } = game; const d = ITEMS[it.id];
  const base = scoreBag(game, bag);
  const same = [...bag.items, ...stash.items].filter((x) => x.id === it.id && x.tier === it.tier).length;
  const mergeBonus = d.kind !== 'acc' && same >= 2 ? base * 0.12 : d.kind === 'weapon' && same === 1 ? base * 0.03 : 0;
  if (d.kind === 'gem') {
    let best = 0;
    for (const host of bag.items) {
      if (!canSocket(host, it)) continue;
      host.gems.push({ id: it.id, tier: it.tier, uid: -1 });
      best = Math.max(best, scoreBag(game, bag) - base);
      host.gems.pop();
    }
    return best;
  }
  const probe = newItem(it.id, it.tier);
  const spot = bestSpot(game, bag, probe);
  return Math.max(spot ? spot.s - base : 0, 0) + mergeBonus;
}
