// 关卡之间的商店：进货（白绿蓝橙四个品阶）、拖拽摆放、宝石镶嵌、三合一、出售、系列和相邻组合面板。
import { portrait } from '../render/portraits.js';
import { beginLayout, purchase, showLayout } from '../render/fusion.js';
import { celebrate } from './celebrate.js';
import { equipmentArt } from '../render/equipment.js';
import { ITEMS, EXCL_SETS, POOL, TIERS, EVOLUTIONS, SIZE_A, TAGS, SET_STEPS, COMBOS, KIND_NAME, WEAPON_TYPES, describe, slotsOf, effectText, gemEffect } from '../game/items.js';
import { ECON, TALENT_LEVELS, LEVELS, AREAS, tierOdds } from '../game/levels.js';
import { CHARACTERS, TALENTS } from '../game/data.js';
import { autoArrange, gainOf, scoreBag } from '../game/autobuild.js';
import { newItem, shapeOf, shapeSize, mergeTriples, canSocket, socket, setCounts, activeCombos } from '../game/backpack.js';
import { rollItem, basePrice } from '../game/loot.js';
import { rollUpgrades, applyUpgrade } from '../game/upgrades.js';
import { icon, talentIcon, upgradeIcon } from './art.js';
import './upgrades.css';

import './workshop.css';

const CELL = 100;
const statArt = {生命:'hp-bank',速度:'wing',护甲:'antivirus',全局伤害:'overclock',暴击:'radar',回血:'medkit',连击上限:'note',幸运:'clover-medal',范围:'prism',定格几率:'sapphire',开局护盾:'patch',技能充能:'battery',完美判定:'sync',额外利息:'pig-bank',电源保护:'ups',过热:'fireopal',中毒:'malachite',减速:'cryolite',经验:'xp',破甲:'pentest',机器人:'roomba'};
const weaponRole = {shot:'单体',beam:'光束',burst:'连发',chain:'连锁',ring:'波纹',spread:'扇形',meteor:'流星',orbit:'环绕',turret:'炮台',drone:'机器人',boomer:'回旋'};
function description(it, brief=false) {
  const d = ITEMS[it.id];
  let text = describe(it.id, it.tier).replace(/droneDmg ([.\d]+)/g, (_,n) => '机器人伤害 +' + Math.round(+n*100) + '%');
  const cost = text.match(/代价：[^。]+/)?.[0];
  if (cost) text = text.replace(cost + '。', '');
  if (brief) {
    if (d.kind === 'weapon') text = (weaponRole[d.type] || d.abbr) + '  ·  ' + text.match(/伤害 \d+/)?.[0] + (d.p.poison ? '  ·  中毒' : d.p.slow ? '  ·  减速' : d.p.burn ? '  ·  过热' : '');
    else text = text.split('。')[0].replace('相邻武器：','相邻 ').replace('镶在武器上：','武器 ');
  }
  if (d.kind === 'acc' && d.shape.length > 1 && !d.perk) {
    const scale = SIZE_A[d.shape.length - 1];
    text = '基础 · ' + text + (brief ? '' : '<div class="t-line">占 ' + d.shape.length + ' 格 · 可放大的增益 ×' + scale + '</div>');
  }
  return '<span>' + text + '</span>' + (cost ? '<strong class="cost">' + cost + '</strong>' : '');
}
const signed = v => (v > 0 ? '+' : '') + Math.round(v*100) + '%';

const $ = (s, r = document) => r.querySelector(s);
// 新增物品在美术图集更新前可以先显示缩写。
export function itemIcon(id) {
  const ic = icon(id);
  return ic || `<span class="abbr">${ITEMS[id].abbr || ITEMS[id].name.slice(0, 2)}</span>`;
}
const tierName = (it) => (ITEMS[it.id].kind === 'consumable' ? '' : TIERS[it.tier].name);
const gemFx = (gm, hostKind) => gemEffect(ITEMS[gm.id], gm.tier, hostKind === 'weapon' ? 'weapon' : 'acc');
function tierOddsText(levelIdx, luck) {
  const o = tierOdds(levelIdx, luck); const sum = o.reduce((a, b) => a + b, 0);
  return o.map((v, i) => (v ? `<span class="tname t${i}">${TIERS[i].name}</span> ${Math.round(v / sum * 100)}%` : '')).filter(Boolean).join(' ');
}

export class Shop {
  constructor(root, { game, music, onNext }) {
    Object.assign(this, { root, game, music, onNext });
    this.offers = [];
    root.innerHTML = `
      <div class="shop-wrap">
        <aside class="work-side">
          <div class="partner-note"></div>
          <div class="stat-panel"><h3>${icon("radar")}属性</h3><div class="stat-list"></div></div>
          <div class="exclusives"></div>
          <div class="set-panel"><h3>${icon("lotus")}系列</h3><div class="set-list"></div></div>
          <details class="combo-panel"><summary>${icon("sync")}相邻组合</summary><div class="combo-list"></div></details>
          <details class="weapon-panel"><summary>${icon("note")}武器节奏</summary><div class="weapon-list"></div></details>
        </aside>
        <main class="shop-left">
          <div class="shop-title"><h2>${icon("bag")}背包 <span class="bag-size"></span></h2>
            <span class="hint"><b>拖动</b> 互换　<b>R</b> 旋转</span></div>
          <div class="work-mat">
            <div class="grid-wrap"><div class="grid" data-grid="bag"></div><svg class="links"></svg></div>
          </div>
          <div class="bag-keys"><span>${icon('ruby')} 拖入孔位 · 双击取下</span><span>${icon('evolve')} 同名同色 ×3 升阶</span></div>
          <div class="stash-title"><h3>暂存栏 <small>未装备</small></h3><div class="loot-row"></div></div>
          <div class="grid-wrap reserve"><div class="grid stash" data-grid="stash"></div></div>
        </main>
        <aside class="shop-right">
          <div class="shop-head"><div><h2>${icon("basket")}云端电脑城</h2><div class="sub"></div></div><div class="wallet">${icon('shard')} <span class="wallet-n">0</span></div></div>
          <div class="odds"></div>
          <div class="offers"></div>
          <div class="shop-actions"><div class="sell-zone">${icon("wallet")}拖入出售 · ${Math.round(100*ECON.sellRate)}%</div><button class="btn reroll">刷新</button><button class="btn auto-build" title="用碎片自动购买并摆好背包"><svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
            <path d="M5 11 15 5l11 6v12l-11 5L5 22Z" stroke="#9affea" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M5 11l10 6 11-6M15 17v11" stroke="#fff6c4" stroke-width="2.2"/>
            <path fill="#ffdf72" stroke="#22657a" d="M24 0q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8Z"/></svg>AI 配装</button></div>
          <button class="btn primary next">开始下一关 ▶</button>
        </aside>
      </div>
      <div class="tooltip hidden"></div>
      <div class="talent-pick hidden"></div>`;
    this.el = {
      bag: $('[data-grid=bag]', root), stash: $('[data-grid=stash]', root), links: $('.links', root), bagSize: $('.bag-size', root),
      offers: $('.offers', root), reroll: $('.reroll', root), wallet: $('.wallet-n', root), next: $('.next', root), sub: $('.shop-head .sub', root),
      sets: $('.set-list', root), combos: $('.combo-list', root), stats: $('.stat-list', root), weapons: $('.weapon-list', root), sell: $('.sell-zone', root),
      tip: $('.tooltip', root), talent: $('.talent-pick', root), loot: $('.loot-row', root), odds: $('.odds', root),
    };
    this.el.reroll.onclick = () => this.reroll();
    $('.auto-build', root).onclick = () => this.autoPlay();
    this.el.next.onclick = () => { if (!this.el.talent.classList.contains('hidden')) return; this.music.sfx('click'); this.onNext(); };
    window.addEventListener('keydown', (e) => { if (this.open && e.key.toLowerCase() === 'r') this.rotateDrag(); });
    window.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    root.addEventListener('contextmenu', (e) => { e.preventDefault(); if (this.drag) this.rotateDrag(); });
  }

  get grids() { return { bag: this.game.bag, stash: this.game.stash }; }
  get nextLevelIdx() { return this.game.run.levelIdx + 1; }

  // ---------- 价格 ----------
  price(id, tier) {
    const g = this.game; const r = g.run;
    let p = basePrice(id, tier) * ECON.priceInflation(r.levelsCleared);
    if (g.charId === 'whale') p *= g.has('w_vip') ? 0.7 : 0.8;
    p *= this.discount;
    return Math.max(1, Math.round(p));
  }
  rerollCost() {
    const g = this.game; const L = g.run.levelsCleared;
    if (this.freeRerolls > 0) return 0;
    if (this.rerolls === 0 && g.has('w_vip')) return 0;
    return Math.max(1, ECON.rerollBase(L) + this.rerolls * ECON.rerollStep(L) - (g.save.data.upgrades.reroll || 0));
  }
  sellValue(it) {
    let v = basePrice(it.id, it.tier) * ECON.sellRate;
    for (const gm of it.gems || []) v += basePrice(gm.id, gm.tier) * ECON.sellRate;
    return Math.max(1, Math.round(v));
  }
  get luck() { return (this.game.stats.luck || 0) + this.extraLuck; }

  fit() {
    this.hideTip();
    const wrap = this.root.querySelector('.shop-wrap');
    wrap.style.transform = ''; wrap.style.transformOrigin = '0 0';
    if (window.innerWidth < 800) { this.scale = 1; return; }
    const r = wrap.getBoundingClientRect();
    const s = Math.min(1, (window.innerWidth - 16) / r.width, (window.innerHeight - 16) / r.height);
    const dx = (window.innerWidth - r.width * s) / 2 - r.left, dy = (window.innerHeight - r.height * s) / 2 - r.top;
    wrap.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
    this.scale = s;
  }

  show() {
    const g = this.game; const r = g.run;
    this.open = true; this.rerolls = 0;
    // 上一关拿到的优惠券 / 刷新券 / 幸运签在这次商店生效
    this.discount = r.nextShop.discount; this.freeRerolls = r.nextShop.freeRerolls; this.extraLuck = r.nextShop.luck;
    r.nextShop = { discount: 1, freeRerolls: 0, luck: 0 };
    // 背包按下一关扩容，现在就能摆
    // 暂存栏里的东西（宝石除外）先填进背包的空位
    const fill = () => { let n = 0; for (const it of [...g.stash.items]) if (ITEMS[it.id].kind !== 'gem' && it.x >= 0 && g.bag.autoPlace(it)) { g.stash.remove(it); n++; } return n; };
    if (g.growBag(this.nextLevelIdx)) { g.recompute(); setTimeout(() => g.hud.toast(`背包扩容到 ${g.bag.w}×${g.bag.h}！`), 300); }
    if (fill()) g.recompute();
    this.root.classList.remove('hidden');
    if (!this._fitBound) { this._fitBound = true; window.addEventListener('resize', () => this.open && this.fit()); }
    const n = this.nextLevelIdx + 1; const L = LEVELS[this.nextLevelIdx];
    this.el.next.textContent = `开始第 ${n} 关 · ${AREAS[L.area]} ▶`;
    this.el.sub.textContent = n >= 8 ? '下一关 · 高危' : '';
    const partner=$('.partner-note',this.root);
    partner.style.setProperty('--hue',g.char.color);
    partner.innerHTML = `<canvas width="176" height="176"></canvas><div title="${g.char.skill}"><b>${g.char.name}</b><span>${icon('skill-'+g.charId)}${g.char.skillName}</span></div><strong>Lv.${r.plv+1}</strong>`;
    portrait($('canvas',partner),g.charId);
    this.el.loot.innerHTML = r.loot.length ? '<b>本关</b>' + r.loot.map(l => `<span class="loot t${l.tier}" title="${tierName(l)} ${ITEMS[l.id].name}">${icon(l.id)}</span>`).join('') : '';
    this.rollOffers();
    this.render();
    if (!this.maybeTalent()) this.offerUpgrade();
  }

  // ---------- 角色天赋：第 2、5、8 关后三选一 ----------
  maybeTalent() {
    const g = this.game; const r = g.run;
    r.talentDone ||= new Set();
    if (!TALENT_LEVELS.includes(r.levelIdx) || r.talentDone.has(r.levelIdx)) return false;
    const pool = TALENTS[g.charId].filter((t) => !g.has(t.id));
    const picks = [];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!picks.length) return false;
    const el = this.el.talent;
    el.innerHTML = `<div class="talent-box"><h2>${icon("lotus")}${g.char.name} · 新的天赋</h2><div class="sub">选一个，这一局都有效</div>
      <div class="talent-cards">${picks.map((t, i) => `<button class="talent-card" data-i="${i}">${talentIcon(t.id)}<b>${t.name}</b><span>${t.desc}</span></button>`).join('')}</div></div>`;
    el.classList.remove('hidden');
    this.music.sfx('synergy');
    el.querySelectorAll('.talent-card').forEach((b) => b.onclick = () => {
      const t = picks[+b.dataset.i];
      r.talentDone.add(r.levelIdx);
      g.pickTalent(t.id);
      el.classList.add('hidden');
      this.music.sfx('merge');
      g.hud.toast(`获得天赋「${t.name}」`);
      this.render();
      this.offerUpgrade();
    });
    return true;
  }

  // ---------- 系统升级：每关结束三选一的属性成长 ----------
  offerUpgrade() {
    const g = this.game; const r = g.run;
    if (!(r.pendingUps > 0)) return;
    const picks = rollUpgrades(r.levelIdx + 1, g.stats.luck || 0);
    const el = this.el.talent;
    el.innerHTML = `<div class="talent-box upgrade-box"><h2>${icon("xp")}升级 Lv.${r.plv - r.pendingUps + 2}</h2><div class="sub">选择一项强化　<span class="up-count">${'✦'.repeat(r.pendingUps)}　剩余 ${r.pendingUps} 次</span></div>
      <div class="talent-cards">${picks.map((u, i) => `
        <button class="talent-card upgrade-card t${u.tier}" data-i="${i}">
          <i class="tier-chip t${u.tier}">${TIERS[u.tier].label}</i>
          <span class="upgrade-art" aria-hidden="true">${upgradeIcon(u.id)}</span>
          <b>${u.name}</b><span class="upgrade-value">${u.text}</span>
          <i class="rank-stars" aria-hidden="true">${'✦'.repeat(u.tier + 1)}</i>
        </button>`).join('')}</div></div>`;
    el.classList.remove('hidden');
    el.querySelectorAll('.upgrade-card').forEach((b) => b.onclick = () => {
      const u = picks[+b.dataset.i];
      r.pendingUps--;
      applyUpgrade(r.bonus ||= {}, u);
      r.upgrades = (r.upgrades || []).concat({ id: u.id, name: u.name, tier: u.tier, text: u.text });
      g.recompute();
      // 连续升级时保留遮罩，120 ms 内先给已选卡片回馈。
      if (r.pendingUps > 0) {
        el.querySelectorAll('button').forEach(card => { card.disabled = true; });
        b.classList.add('picked');
      } else el.classList.add('hidden');
      this.music.sfx('upgrade', { tier: u.tier });
      g.hud.toast(`${u.name}：${u.text}`);
      this.render();
      if (r.pendingUps > 0) setTimeout(() => this.offerUpgrade(), 120);
    });
  }
  hide() { this.open = false; this.root.classList.add('hidden'); this.el.tip.classList.add('hidden'); }

  rollOffers() {
    const g = this.game;
    this.offers = this.offers.filter((o) => o.locked && !o.sold);
    while (this.offers.length < ECON.offersAt(this.nextLevelIdx)) {
      const it = rollItem(this.nextLevelIdx, this.luck, { owned: [...g.bag.items, ...g.stash.items], charId: g.charId });
      if (this.offers.filter((o) => o.it.id === it.id).length >= 2) continue;
      this.offers.push({ it, sold: false, locked: false });
    }
  }

  toggleLock(i) {
    const o = this.offers[i]; if (o.sold) return;
    o.locked = !o.locked; this.music.sfx('click'); this.render();
  }

  reroll() {
    const c = this.rerollCost(); const r = this.game.run;
    if (r.shards < c) { this.music.sfx('deny'); return; }
    r.shards -= c;
    if (this.freeRerolls > 0) this.freeRerolls--; else this.rerolls++;
    this.music.sfx('place', { pitch: 7 });
    this.rollOffers(); this.render();
  }

  buy(i) {
    const o = this.offers[i]; const g = this.game; const r = g.run; const cost = this.price(o.it.id, o.it.tier);
    if (o.sold || r.shards < cost) { this.music.sfx('deny'); return false; }
    const it = newItem(o.it.id, o.it.tier);
    const placed = g.bag.autoPlace(it) || g.stash.autoPlace(it);
    if (!placed) {
      // 放不下，但能凑成三合一的话也让买
      const same = [...g.bag.items, ...g.stash.items].filter((x) => x.id === it.id && x.tier === it.tier);
      if (same.length < 2 || ITEMS[it.id].kind === 'acc') { this.music.sfx('deny'); g.hud.toast('背包和暂存栏都放不下了'); return false; }
      g.stash.items.push(it); it.x = -99; // 临时放进去，马上会被合掉
    }
    r.shards -= cost; o.sold = true;
    this.music.sfx('buy');
    const visual = this.layoutArt || beginLayout(this);
    purchase(visual,it,i);
    this.changed(visual);
    return true;
  }

  // AI 配装：按性价比（分数提升 / 价格）一件件买，没合适的就刷新几次，最后整体重新摆放
  autoPlay() {
    this.layoutArt = beginLayout(this);
    const g = this.game; const r = g.run; let rerolls = 0; const bought = []; const skip = new Set();
    for (let guard = 0; guard < 40; guard++) {
      let best = null;
      this.offers.forEach((o, i) => {
        if (o.sold || skip.has(o)) return;
        const c = this.price(o.it.id, o.it.tier); if (c > r.shards) return;
        const gain = gainOf(g, o.it); const v = gain / Math.max(1, c);
        if (gain > 0.5 && (!best || v > best.v)) best = { i, v, o };
      });
      if (best) {
        const id = best.o.it.id;
        if (!this.buy(best.i)) { skip.add(best.o); continue; }
        bought.push(ITEMS[id].name);
        if (ITEMS[id].kind === 'gem') this.autoSocket(id);
        continue;
      }
      const rc = this.rerollCost();
      if (rerolls < 3 && r.shards >= rc * 3 + 10) { this.reroll(); rerolls++; continue; }
      break;
    }
    autoArrange(g);
    this.music.sfx('merge');
    g.hud.toast(bought.length ? `AI 配装：买了 ${bought.join('、')}，背包已重新摆好` : 'AI 配装：没有值得买的，背包已重新摆好');
    this.changed();
    showLayout(this, this.layoutArt, true);
    this.layoutArt = null;
  }
  // 刚买的宝石镶到收益最高的物品上
  autoSocket(id) {
    const g = this.game; const gem = [...g.stash.items, ...g.bag.items].filter((x) => x.id === id).at(-1); if (!gem) return;
    let best = null; const base = scoreBag(g, g.bag);
    for (const host of g.bag.items) {
      if (host === gem || !canSocket(host, gem)) continue;
      host.gems.push({ id: gem.id, tier: gem.tier, uid: -1 }); const s = scoreBag(g, g.bag) - base; host.gems.pop();
      if (!best || s > best.s) best = { host, s };
    }
    if (best && best.s > 0) { g.stash.remove(gem); g.bag.remove(gem); socket(best.host, gem); }
  }

  changed(visual = this.layoutArt) {
    const g = this.game;
    const merged = mergeTriples(g.bag, g.stash);
    // 战斗与商店通过同一条带图标的通知播放合成和进化音。
    for (const m of merged) g.hud.toast(m.evolved ? `进化 · ${ITEMS[m.id].name}` : `三合一！${ITEMS[m.id].name} 升到${TIERS[m.tier].name}色`, m.id, m);
    const before = new Set((g.combos || []).map((c) => c.combo.id + c.a.uid + c.b.uid));
    const beforeSets = new Map((g.sets || []).map((s) => [s.tag, s.lv]));
    g.recompute();
    const fresh = g.combos.filter((c) => !before.has(c.combo.id + c.a.uid + c.b.uid));
    const setUp = g.sets.find((s) => s.lv > (beforeSets.get(s.tag) || 0));
    if (setUp) { if (setUp.lv < SET_STEPS.length) this.music.sfx('synergy'); g.hud.toast(`${TAGS[setUp.tag].name}系列 ${SET_STEPS[setUp.lv - 1]} 件：${TAGS[setUp.tag].steps[setUp.lv - 1].text}`); }
    else if (fresh.length) { this.music.sfx('synergy'); g.hud.toast(`组合「${fresh[0].combo.name}」激活！`); }
    const triples = merged.filter(m=>!m.evolved);
    if (triples.length) {
      visual ||= beginLayout(this);
      visual.merges.push(...triples);
    }
    this.render();
    if (triples.length && !this.layoutArt) showLayout(this,visual,false);
    celebrate(this,merged.filter(m=>m.evolved),beforeSets);
  }

  // ---------- 渲染 ----------
  render() {
    const g = this.game; const r = g.run;
    this.hideTip();
    this.el.wallet.textContent = r.shards;
    const set = EXCL_SETS[g.charId];
    const worn = new Set(g.bag.items.map(it => it.id));
    const pieces = POOL.excl.filter(id => ITEMS[id].owner === g.charId);
    const owned = pieces.filter(id => worn.has(id)).length;
    const exclusive = $('.exclusives',this.root);
    exclusive.classList.toggle('complete', owned === pieces.length);
    exclusive.style.setProperty('--hue',g.char.color);
    exclusive.innerHTML = `<b title="${set.text}">${set.name}<small>专属　${owned}/${pieces.length}</small></b>` +
      pieces.map(id => `<span class="${worn.has(id)?'worn':''}" title="${ITEMS[id].name} · ${ITEMS[id].perk}">${icon(id)}</span>`).join('');
    this.el.bag.parentNode.style.setProperty('--bag-zoom',Math.min(1.26, 406/(g.bag.h*CELL), 470/(g.bag.w*CELL)));
    const rc = this.rerollCost();
    this.el.reroll.innerHTML = icon("refresh") + (this.freeRerolls > 0 ? `刷新（免费 ×${this.freeRerolls}）` : `刷新（${icon("shard")}${rc}）`);
    this.el.bagSize.textContent = `${g.bag.w}×${g.bag.h}`;
    this.el.odds.innerHTML = `${tierOddsText(this.nextLevelIdx, this.luck)}${this.discount < 1 ? ' · <b>优惠券 7 折</b>' : ''}`;
    this.renderGrid(this.el.bag, g.bag, 'bag');
    this.renderGrid(this.el.stash, g.stash, 'stash');
    this.renderLinks();
    // 商品
    this.el.offers.innerHTML = '';
    const counts = setCounts(g.bag);
    this.offers.forEach((o, i) => {
      const it = o.it; const def = ITEMS[it.id]; const cost = this.price(it.id, it.tier);
      const card = document.createElement('div');
      const partner = this.partnerHint(it.id);
      const dup = [...g.bag.items, ...g.stash.items].filter((x) => x.id === it.id && x.tier === it.tier).length;
      const slots = slotsOf(def, it.tier);
      card.className = `offer kind-${def.kind} tier-${it.tier}` + (o.sold ? ' sold' : '') + (r.shards < cost && !o.sold ? ' poor' : '') + (o.locked ? ' locked' : '') + (partner.includes('have') ? ' syn-own' : '');
      const tags = (def.tags || []).map((t) => `<span class="tag" style="--c:${TAGS[t].color}">${TAGS[t].name}${counts[t] ? ' ' + counts[t] : ''}</span>`).join('');
      if (def.excl) {
        card.classList.add('exclusive');
        card.style.setProperty('--owner',CHARACTERS[def.owner].color);
      }
      card.innerHTML = `<div class="o-shape tile-icon tier-${it.tier}" ${def.kind === 'gem' ? `style="--gem:${def.color}"` : ''}>${itemIcon(it.id)}${this.shapeMini(it.id)}</div>
        <div class="o-body"><div class="o-name"><span class="tname t${it.tier}">${TIERS[it.tier].name}</span> ${def.name}</div>
        <div class="o-kind">${def.excl ? '✦ 专属' : KIND_NAME[def.kind]}${slots ? ` · ${slots} 孔` : ''} ${tags}${dup && def.kind !== 'acc' ? ` <b class="dup">已有 ${dup}/3</b>` : ''}</div>
        <div class="o-desc">${description(it,true)}</div>
        ${partner.includes('have')?'<span class="matches">可组合</span>':''}</div>
        <div class="o-btns"><button class="btn buy">${o.sold ? '已购买' : icon('shard') + cost}</button>${o.sold ? '' : `<button class="btn lock" title="锁住：刷新和下次进店都会保留">${o.locked ? icon('lock')+'已锁' : icon('unlock')+'锁住'}</button>`}</div>`;
      card.querySelector('.buy').onclick = () => this.buy(i);
      card.querySelector('.lock')?.addEventListener('click', () => this.toggleLock(i));
      card.addEventListener('pointerenter', () => {
        if (!o.sold) this.showTip(it, card, true);
        this.highlightPartners(it.id, true);
      });
      card.addEventListener('pointerleave', () => this.hideTip());
      card.addEventListener('pointerleave', () => this.highlightPartners(it.id, false));
      this.el.offers.appendChild(card);
    });
    // 系列进度
    const tagsAll = Object.keys(TAGS).filter((t) => counts[t]).sort((a, b) => counts[b] - counts[a]);
    this.el.sets.innerHTML = tagsAll.length ? tagsAll.map((t) => {
      const n = counts[t]; const lv = SET_STEPS.filter((s) => n >= s).length; const T = TAGS[t];
      const title = T.steps.map((s,i) => SET_STEPS[i] + ' 件 · ' + s.text).join('&#10;');
      return `<div title="${title}" class="set ${lv?'on':''} ${lv===3?'full':''}" style="--c:${T.color}"><b>${T.name} ×${n}</b>
        <span class="pips">${SET_STEPS.map(s=>`<i class="${n>=s?'on':''}">${s}</i>`).join('')}</span>
        ${lv?`<small>${T.steps[lv-1].text}</small>`:''}</div>`;
    }).join('') : '<div class="empty">同系列 2 / 4 / 6 件激活</div>';
    // 相邻组合
    const cnt = {}; for (const x of g.combos) cnt[x.combo.id] = (cnt[x.combo.id] || 0) + 1;
    const uniq = g.combos.filter((x, i, arr) => arr.findIndex((y) => y.combo.id === x.combo.id) === i);
    this.el.combos.innerHTML = uniq.length ? uniq.map((c) => `<div class="syn on"><b>${c.combo.name}${cnt[c.combo.id] > 1 ? ' ×' + cnt[c.combo.id] : ''}</b> ${icon(c.a.id)}${ITEMS[c.a.id].abbr} + ${icon(c.b.id)}${ITEMS[c.b.id].abbr}<div>${c.combo.desc}</div></div>`).join('')
      : '<div class="empty">特定的两件物品挨着放会触发组合（比如显卡挨着内存条）。饰品挨着武器才会加成那把武器；同系列的挨着再 +8% 伤害。</div>';
    // 属性
    const st = g.stats;
    const rows = [
      ['生命', `${Math.ceil(g.player.hp)} / ${Math.round(st.maxHp)}`], ['速度', st.speed.toFixed(1)], ['护甲', (+st.armor).toFixed(1)],
      ['全局伤害', signed(st.dmg)], ['暴击', st.noCrit ? '关闭' : Math.round(st.crit * 100) + '% / ×' + (1 + st.critDmg).toFixed(1)],
      ['回血', st.regen ? `${st.regen.toFixed(2)} / 小节` : '—'], ['连击上限', st.resMax], ['幸运', (+this.luck).toFixed(1)],
    ];
    if (st.area) rows.push(['范围', '+' + Math.round(st.area * 100) + '%']);
    if (st.freeze) rows.push(['定格几率', '+' + Math.round(st.freeze * 100) + '%']);
    if (st.shieldStart) rows.push(['开局护盾', st.shieldStart]);
    if (st.skillRate) rows.push(['技能充能', '+' + Math.round(st.skillRate * 100) + '%']);
    if (st.perfWin) rows.push(['完美判定', '+' + Math.round(st.perfWin * 1000) + 'ms']);
    if (st.interest) rows.push(['额外利息', '最多 +' + Math.round(st.interest)]);
    if (st.revive) rows.push(['电源保护', '每关一次']);
    for (const [key, label] of [['poison','中毒'],['slow','减速'],['burn','过热'],['xpPct','经验'],['droneDmg','机器人']]) {
      if (st[key]) rows.push([label,signed(st[key])]);
    }
    if (st.armorPen) rows.push(['破甲',st.armorPen.toFixed(1)]);
    const tal = [...g.talents].map((id) => TALENTS[g.charId].find((t) => t.id === id)).filter(Boolean);
    this.el.stats.innerHTML = rows.map(([k, v]) => `<div class="read-stat">${icon(statArt[k])}<span>${k}</span><b class="${String(v).startsWith('-')?'cost':''}">${v}</b></div>`).join('')
      + (tal.length ? `<div class="talents">${tal.map((t) => `<span title="${t.desc}">${talentIcon(t.id)}${t.name}</span>`).join('')}</div>` : '')
      + ((g.run.upgrades || []).length ? `<div class="talents upgrades" aria-label="已选系统升级">${g.run.upgrades.map((u) => `<span class="t${u.tier}" title="${u.text}">${upgradeIcon(u.id)}${u.name}</span>`).join('')}</div>` : '');
    // 武器节奏
    this.el.weapons.innerHTML = g.weapons.length ? g.weapons.map((w) => `<div class="wrow"><span class="wname">${icon(w.id)}<span class="tname t${w.tier}">${TIERS[w.tier].name}</span> ${w.def.name}</span>
      <span class="wdmg">${Math.round(w.dmg * w.dmgMult)}${w.count ? ` ×${1 + w.count}` : ''}${w.echo ? ' 回响' : ''}${w.homing ? ' 追踪' : ''}${w.pierce ? ' 穿' + w.pierce : ''}</span>
      <span class="wpat">${this.patternHtml(w.def, w.pattern)}</span></div>`).join('')
      : '<div class="empty">背包里还没有武器！</div>';
    if (this.open) this.fit();
  }

  patternHtml(def, pat = def.pattern) {
    return pat.map((on, i) => `<i class="${on ? 'on' : ''}${i % 4 === 0 ? ' beat' : ''}"></i>`).join('') + (def.every2Bars ? '<em>每 2 小节</em>' : '');
  }

  // 这件商品能和谁组成相邻组合
  partnerHint(id) {
    const own = new Set([...this.game.bag.items, ...this.game.stash.items].map((it) => it.id));
    const out = [];
    for (const c of COMBOS) {
      const side = c.a.includes(id) ? c.b : c.b.includes(id) ? c.a : null;
      if (!side) continue;
      const have = side.filter((x) => own.has(x));
      out.push(`<div class="o-syn ${have.length ? 'have' : ''}">组合「${c.name}」：挨着 ${side.slice(0, 3).map((x) => ITEMS[x].abbr).join(' / ')}${side.length > 3 ? '…' : ''}${have.length ? '（你有）' : ''}</div>`);
    }
    return out.slice(0, 2).join('');
  }
  highlightPartners(id, on) {
    const ids = new Set();
    for (const c of COMBOS) { if (c.a.includes(id)) c.b.forEach((x) => ids.add(x)); if (c.b.includes(id)) c.a.forEach((x) => ids.add(x)); }
    const tags = ITEMS[id].tags || [];
    for (const it of [...this.game.bag.items, ...this.game.stash.items]) {
      const hit = ids.has(it.id) || (ITEMS[it.id].tags || []).some((t) => tags.includes(t));
      if (hit) this.root.querySelector(`.item[data-uid="${it.uid}"]`)?.classList.toggle('near', on);
    }
  }

  shapeMini(id) {
    const cells = shapeOf(id, 0); if (cells.length < 2) return '';
    const [w, h] = shapeSize(cells); const s = 12;
    return `<div class="mini" style="width:${w * s}px;height:${h * s}px">${cells.map(([x, y]) => `<i style="left:${x * s}px;top:${y * s}px"></i>`).join('')}</div>`;
  }

  renderGrid(el, grid, name) {
    // 原地松开时保留同一个 DOM 目标，浏览器才能把两次点击合成 dblclick。
    // 装备顺序可变，只比较实际显示的格子、品阶和镶嵌。放置和取下仍走原有处理。
    this.gridViews ??= new WeakMap();
    const tiles = new Map(grid.items.map(it => [it, JSON.stringify([it.id,it.tier,it.x,it.y,it.rot,it.gems])]));
    const prev = this.gridViews.get(el);
    if (prev && prev.w === grid.w && prev.h === grid.h && prev.tiles.size === tiles.size &&
        grid.items.every(it => prev.tiles.get(it) === tiles.get(it))) {
      el.querySelectorAll('.cell').forEach(c => c.classList.remove('ok','bad','merge'));
      el.querySelectorAll('.item').forEach(d => d.classList.remove('socket-hot','dragging'));
      return;
    }
    this.gridViews.set(el, { w:grid.w, h:grid.h, tiles });
    el.style.width = grid.w * CELL + 'px'; el.style.height = grid.h * CELL + 'px';
    el.innerHTML = '';
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const c = document.createElement('div'); c.className = 'cell'; c.style.left = x * CELL + 'px'; c.style.top = y * CELL + 'px';
      c.dataset.x = x; c.dataset.y = y; el.appendChild(c);
    }
    for (const it of grid.items) if (it.x >= 0) el.appendChild(this.itemEl(it, name));
  }

  itemEl(it, gridName) {
    const def = ITEMS[it.id]; const cells = shapeOf(it.id, it.rot); const [w, h] = shapeSize(cells);
    const d = document.createElement('div');
    d.className = `item kind-${def.kind} tier-${it.tier}${def.evolved?" evolved":""}`;
    d.style.left = it.x * CELL + 'px'; d.style.top = it.y * CELL + 'px';
    d.style.width = w * CELL + 'px'; d.style.height = h * CELL + 'px';
    const slots = slotsOf(def, it.tier);
    const dots = slots ? `<div class="sockets">${Array.from({ length: slots }, (_, i) => { const gm = it.gems[i]; return `<i class="${gm ? 'full' : ''}" style="${gm ? `background:${ITEMS[gm.id].color}` : ''}">${gm ? icon(gm.id) : ""}</i>`; }).join('')}</div>` : '';
    const tagDots = (def.tags || []).map((t) => `<i style="background:${TAGS[t].color}"></i>`).join('');
    const [artW, artH] = shapeSize(def.shape);
    const bent = cells.length !== w*h, long = artW > artH || bent;
    const graphic = long ? equipmentArt(it.id,artW,artH) : itemIcon(it.id);
    const plate = (x,y,width,height) => `<div class="tile" style="left:${x*CELL+3}px;top:${y*CELL+3}px;width:${width*CELL-6}px;height:${height*CELL-6}px"></div>`;
    if (def.kind==='gem') d.style.setProperty('--gem',def.color);
    if (def.excl) {
      d.classList.add('exclusive'); d.style.setProperty('--owner', CHARACTERS[def.owner].color);
    }
    if (bent) {
      // 透明缺口要让下层物品收到指针事件，品阶和孔位跟随实际占用的格子。
      const gap = [0,1,2,3].find(i=>!cells.some(([x,y])=>y*2+x===i));
      d.style.clipPath = 'polygon(' + [
        '50% 0,100% 0,100% 100%,0 100%,0 50%,50% 50%',
        '0 0,50% 0,50% 50%,100% 50%,100% 100%,0 100%',
        '0 0,100% 0,100% 100%,50% 100%,50% 50%,0 50%',
        '0 0,100% 0,100% 50%,50% 50%,50% 100%,0 100%'
      ][gap] + ')';
    }
    const top = Math.min(...cells.filter(c=>c[1]===0).map(c=>c[0]));
    const bottom = cells.filter(c=>c[1]===h-1).map(c=>c[0]);
    d.style.setProperty('--sock', Math.min(...bottom)*CELL+9+'px');
    d.style.setProperty('--tag', (w-1-Math.max(...bottom))*CELL+9+'px');
    d.innerHTML = (bent ? cells.map(([x,y])=>plate(x,y,1,1)).join('') : plate(0,0,w,h)) +
      `<div class="icon" style="width:${artW*CELL-12}px;height:${artH*CELL-12}px;transform:translate(-50%,-50%) rotate(${long?it.rot*90:0}deg)">${graphic}</div>
       <div class="tier-mark" style="left:${top*CELL+9}px">${def.excl?'✦ ':''}${def.evolved ? icon("evolve") : TIERS[it.tier].name}</div>${dots}<div class="tagdots">${tagDots}</div>`;
    d.dataset.uid = it.uid;
    d.dataset.item = it.id;
    d.dataset.rank = it.tier;
    d.addEventListener('pointerdown', (e) => { if (e.button === 0) this.startDrag(e, it, gridName, d); });
    d.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!this.drag) this.rotateInPlace(it, gridName); });
    d.addEventListener('dblclick', () => this.unsocket(it));
    d.addEventListener('pointerenter', () => this.showTip(it, d));
    d.addEventListener('pointerleave', () => this.hideTip());
    return d;
  }

  unsocket(it) {
    if (!it.gems || !it.gems.length) return;
    const g = this.game;
    const gm = it.gems.pop();
    const back = newItem(gm.id, gm.tier);
    if (!g.stash.autoPlace(back) && !g.bag.autoPlace(back)) { it.gems.push(gm); this.music.sfx('deny'); g.hud.toast('暂存栏满了，取不下来'); return; }
    this.music.sfx('place', { pitch: 2 });
    this.changed();
  }

  renderLinks() {
    const svg = this.el.links; const bag = this.game.bag;
    svg.setAttribute('width', bag.w * CELL); svg.setAttribute('height', bag.h * CELL);
    const center = (it) => {
      const cells = bag.cellsOf(it);
      return [cells.reduce((s, c) => s + c[0] + 0.5, 0) / cells.length * CELL, cells.reduce((s, c) => s + c[1] + 0.5, 0) / cells.length * CELL];
    };
    svg.innerHTML = activeCombos(bag).map((s) => {
      const [x1, y1] = center(s.a), [x2, y2] = center(s.b);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="syn-line"/><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 6}" class="syn-text">${s.combo.name}</text>`;
    }).join('');
  }

  showTip(it, el, offer=false) {
    if (this.drag) return;
    const def = ITEMS[it.id]; const g = this.game;
    let extra = '';
    const inBag = g.bag.items.includes(it);
    if (def.kind === 'weapon') {
      const w = g.weapons.find((w) => w.uid === it.uid);
      if (w) extra += `<div class="t-line">当前伤害 <b>${Math.round(w.dmg * w.dmgMult)}</b>（基础 ${Math.round(w.dmg)} × ${w.dmgMult.toFixed(2)}）${w.crit ? ` · 暴击 +${Math.round(w.crit * 100)}%` : ''}${w.flags.size ? ' · 组合中' : ''}</div>`;
      if (it.grow) extra += `<div class="t-line">琥珀成长：已 +${Math.round(it.grow * 100)}%</div>`;
    }
    if (def.kind === 'acc' && Object.keys(def.adj).length) extra += '<div class="t-line">“相邻武器”指和它<b>边挨着</b>的武器</div>';
    if (def.kind === 'gem') extra += '<div class="t-line">拖到背包里有空孔的武器或饰品上镶嵌</div>';
    if (!inBag && !offer && def.kind !== 'gem') extra += '<div class="t-line warn">在暂存栏，不生效</div>';
    const slots = slotsOf(def, it.tier);
    if (slots) extra += `<div class="t-line">镶嵌孔 ${it.gems.length} / ${slots}${it.gems.map((gm) => `<div class="t-gem" style="--c:${ITEMS[gm.id].color}">${icon(gm.id)} ${TIERS[gm.tier].name}·${ITEMS[gm.id].name}：${effectText(gemFx(gm, def.kind))}</div>`).join('')}${it.gems.length ? '<div class="t-dim">双击取下最后一颗</div>' : ''}</div>`;
    if (def.tags) extra += `<div class="t-line">${def.tags.map((t) => `<span class="tag" style="--c:${TAGS[t].color}">${TAGS[t].name}</span>`).join(' ')}</div>`;
    const ev=EVOLUTIONS.find(e=>e.from===it.id || e.with===it.id || e.into===it.id);
    if(ev) extra+=`<div class="evolution">${icon("evolve")}进化　${icon(ev.from)}蓝 / 橙·${ITEMS[ev.from].abbr} + ${icon(ev.with)}${ITEMS[ev.with].abbr}<br>放在相邻格子 → ${icon(ev.into)}${ITEMS[ev.into].name}</div>`;
    const t = this.el.tip;
    t.innerHTML = `<div class="t-name">${icon(it.id)}<span class="tname t${it.tier}">${TIERS[it.tier].name}</span> ${def.name}</div><div class="t-kind">${KIND_NAME[def.kind]}${def.type ? ' · ' + WEAPON_TYPES[def.type] : ''}</div><div>${description(it)}</div>${extra}${this.partnerHint(it.id)}${offer?'':`<div class="t-sell">出售 ${icon("shard")}${this.sellValue(it)}</div>`}`;
    const r = el.getBoundingClientRect();
    t.classList.remove('hidden');
    const left=r.right+10+t.offsetWidth<window.innerWidth-6?r.right+10:r.left-t.offsetWidth-10;
    t.style.left=Math.max(6,Math.min(innerWidth-t.offsetWidth-6,left))+'px';
    t.style.top=Math.max(6,Math.min(window.innerHeight-t.offsetHeight-6,r.top))+'px';
    if (inBag) for (const nb of g.bag.neighbors(it)) this.root.querySelector(`.item[data-uid="${nb.uid}"]`)?.classList.add('near');
  }
  hideTip() { this.el.tip.classList.add('hidden'); this.root.querySelectorAll('.item.near').forEach((e) => e.classList.remove('near')); }

  rotateInPlace(it, gridName) {
    const grid = this.grids[gridName];
    const rot = (it.rot + 1) % 4;
    if (grid.canPlace(it, it.x, it.y, rot)) { it.rot = rot; this.music.sfx('place', { pitch: 5 }); this.changed(); }
    else this.music.sfx('deny');
  }

  // ---------- 拖拽 ----------
  startDrag(e, it, gridName, el) {
    e.preventDefault();
    this.hideTip();
    const r = el.getBoundingClientRect();
    const S = this.cellSize(gridName) / CELL;
    const gx = Math.floor((e.clientX - r.left) / (CELL * S)), gy = Math.floor((e.clientY - r.top) / (CELL * S));
    const cells = shapeOf(it.id, it.rot);
    const grab = cells.find(([x, y]) => x === gx && y === gy) || cells[0];
    const ghost = this.itemEl(it, gridName);
    this.ghostStyle(ghost);
    document.body.appendChild(ghost);
    el.classList.add('dragging');
    this.drag = { it, from: gridName, el, ghost, grab, rot: it.rot };
    this.music.sfx('click');
    this.onMove(e);
  }

  // 背包和暂存栏的视觉倍率不同，鼠标坐标仍映射到同一套整数格。
  cellSize(name) {
    return this.el[name].getBoundingClientRect().width / this.grids[name].w;
  }

  ghostStyle(g) {
    g.classList.add('ghost'); g.style.position = 'fixed'; g.style.pointerEvents = 'none';
    g.style.transformOrigin = '0 0'; g.style.transform = `scale(${this.scale || 1})`;
  }

  rotateDrag() {
    const d = this.drag; if (!d) return;
    d.rot = (d.rot + 1) % 4;
    d.grab = shapeOf(d.it.id, d.rot)[0];
    d.ghost.remove();
    d.ghost = this.itemEl({ ...d.it, rot: d.rot }, d.from); this.ghostStyle(d.ghost);
    document.body.appendChild(d.ghost);
    this.music.sfx('place', { pitch: 5 });
    this.onMove(this._lastEv || { clientX: 0, clientY: 0 });
  }

  target(e, d = this.drag) {
    for (const [name, el] of [['bag', this.el.bag], ['stash', this.el.stash]]) {
      const C = this.cellSize(name);
      const r = el.getBoundingClientRect();
      if (e.clientX >= r.left - C * 0.5 && e.clientX <= r.right + C * 0.5 && e.clientY >= r.top - C * 0.5 && e.clientY <= r.bottom + C * 0.5) {
        const cx = Math.floor((e.clientX - r.left) / C), cy = Math.floor((e.clientY - r.top) / C);
        return { name, x: cx - d.grab[0], y: cy - d.grab[1], cx, cy };
      }
    }
    const s = this.el.sell.getBoundingClientRect();
    if (e.clientX >= s.left && e.clientX <= s.right && e.clientY >= s.top && e.clientY <= s.bottom) return { name: 'sell' };
    return null;
  }

  // 宝石拖到某件物品上：返回可以镶嵌的那件
  socketTarget(t, d) {
    if (!t || t.name === 'sell' || ITEMS[d.it.id].kind !== 'gem') return null;
    const host = this.grids[t.name].occupant(t.cx, t.cy, d.it.uid);
    return host && canSocket(host, d.it) ? host : null;
  }

  onMove(e) {
    const d = this.drag; if (!d) return;
    this._lastEv = e;
    const t = this.target(e);
    const C = this.cellSize(t && t.name !== 'sell' ? t.name : d.from);
    d.ghost.style.transform = 'scale('+(C/CELL)+')';
    d.ghost.style.left = e.clientX - (d.grab[0] + 0.5) * C + 'px';
    d.ghost.style.top = e.clientY - (d.grab[1] + 0.5) * C + 'px';
    this.root.querySelectorAll('.cell.ok, .cell.bad, .cell.merge').forEach((c) => c.classList.remove('ok', 'bad', 'merge'));
    this.root.querySelectorAll('.item.socket-hot').forEach((c) => c.classList.remove('socket-hot'));
    this.el.sell.classList.remove('hot');
    if (!t) return;
    if (t.name === 'sell') { this.el.sell.classList.add('hot'); return; }
    const host = this.socketTarget(t, d);
    if (host) { this.root.querySelector(`.item[data-uid="${host.uid}"]`)?.classList.add('socket-hot'); return; }
    const grid = this.grids[t.name];
    const overlaps = new Set(shapeOf(d.it.id, d.rot).map(([x,y])=>grid.occupant(t.x+x,t.y+y,d.it.uid)).filter(Boolean));
    const cls = grid.canPlace(d.it, t.x, t.y, d.rot) ? 'ok' : overlaps.size===1 ? 'merge' : 'bad';
    const gel = t.name === 'bag' ? this.el.bag : this.el.stash;
    for (const [cx, cy] of shapeOf(d.it.id, d.rot)) gel.querySelector(`.cell[data-x="${cx + t.x}"][data-y="${cy + t.y}"]`)?.classList.add(cls);
  }

  // 互换：拖的物品落点下只压着一件物品，并且那件能放回被拖物品原来的位置
  trySwap(d, t, grid, from) {
    const hit = new Set();
    for (const [cx, cy] of shapeOf(d.it.id, d.rot)) {
      const gx = cx + t.x, gy = cy + t.y;
      if (gx < 0 || gy < 0 || gx >= grid.w || gy >= grid.h) return false;
      const o = grid.occupant(gx, gy, d.it.uid); if (o) hit.add(o);
    }
    if (hit.size !== 1) return false;
    const other = [...hit][0]; const old = { x: d.it.x, y: d.it.y, rot: d.it.rot };
    grid.remove(other); from.remove(d.it);
    const okA = grid.canPlace(d.it, t.x, t.y, d.rot);
    if (okA) grid.place(d.it, t.x, t.y, d.rot);
    let okB = okA && from.canPlace(other, old.x, old.y, other.rot);
    if (okB) from.place(other, old.x, old.y, other.rot);
    else if (okA) { for (let r = 0; r < 4 && !okB; r++) if (from.canPlace(other, old.x, old.y, r)) { from.place(other, old.x, old.y, r); okB = true; } }
    if (okA && okB) return true;
    // 放不下就还原
    grid.remove(d.it); from.remove(other);
    from.place(d.it, old.x, old.y, old.rot); grid.place(other, other.x, other.y, other.rot);
    return false;
  }

  onUp(e) {
    const d = this.drag; if (!d) return;
    this.drag = null;
    d.ghost.remove();
    const t = this.target(e, d);
    const from = this.grids[d.from];
    if (t && t.name === 'sell') {
      from.remove(d.it); this.game.run.shards += this.sellValue(d.it);
      this.music.sfx('buy'); this.changed(); return;
    }
    if (t) {
      const host = this.socketTarget(t, d);
      if (host) {
        from.remove(d.it); socket(host, d.it);
        this.music.sfx('merge'); this.game.hud.toast(`${ITEMS[d.it.id].name} 镶进了 ${ITEMS[host.id].name}`);
        this.changed(); return;
      }
      const grid = this.grids[t.name];
      if (grid.canPlace(d.it, t.x, t.y, d.rot)) {
        from.remove(d.it); grid.place(d.it, t.x, t.y, d.rot);
        this.music.sfx('place', { pitch: [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)] });
        this.changed(); return;
      }
      // 放到别的物品上：两件互换位置（背包和暂存栏之间也行）
      if (this.trySwap(d, t, grid, from)) { this.music.sfx('trade'); this.changed(); return; }
      this.music.sfx('deny');
    }
    this.render();
  }
}
