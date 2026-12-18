// 战斗界面：生命、碎片、波次进度、脚下节拍、连击、技能、Boss 血条、飘字。
import { Storyboard } from '../render/effects/storyboard.js';
import { BeatDial } from '../render/note-track.js';
import { combatFusion } from '../render/fusion.js';
import { COMBO_TIERS, comboMult } from '../game/rhythm.js';
import { xpNeed, LEVEL_BARS } from '../game/levels.js';
import './combat.css';
import { Hype } from './hype.js';
import { ITEMS } from '../game/data.js';
import { portrait } from '../render/portraits.js';
import { icon, affixBadge } from './art.js';
const $ = (s, r = document) => r.querySelector(s);

export class Hud {
  constructor(root, music) {
    this.root = root;
    this.music = music;
    root.innerHTML = `
      <canvas class="storyboard" hidden aria-hidden="true"></canvas>
      <div class="hud-top">
        <div class="hud-hp"><canvas class="hero-avatar" width="128" height="128" aria-hidden="true"></canvas><div class="hp-label"><span class="hp-icon">♥</span><span class="hp-text"></span><span class="shield"></span></div><div class="bar"><div class="fill hp-fill"></div></div><div class="xp-readout"><b></b><span><i></i></span><small></small></div><div class="damage-rank" aria-label="本关伤害排行"></div></div>
        <div class="hud-wave"><div class="wave-title"></div><div class="bar thin"><div class="fill wave-fill"></div></div></div>
        <div class="hud-shards">${icon('shard')}<span class="shards-text">0</span></div>
      </div>
      <div class="boss-bar hidden"><canvas width="140" height="140" class="boss-avatar" aria-hidden="true"></canvas>
        <div class="boss-head"><span class="boss-phase"></span><strong class="boss-name"></strong><b class="boss-percent"></b></div>
        <div class="bar"><div class="fill boss-fill"></div></div>
        <div class="firewall hidden"><span>防火墙</span><div><i></i></div><b></b></div>
        <div class="affixes"></div>
      </div>
      <div class="cast-cue hidden" aria-live="polite"></div>
      <canvas class="beat-dial" aria-label="音符滑到正下方缺口时按空格"></canvas>
      <canvas class="beat-strip" width="640" height="76" hidden aria-hidden="true"></canvas>
      <div class="judgement" aria-hidden="true"></div>
      <div class="hud-bottom">
        <div class="skill"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" class="skill-bg"/><circle cx="32" cy="32" r="28" class="skill-ring"/><circle cx="32" cy="32" r="23" pathLength="100" class="link-ring"/></svg><div class="skill-art"></div><div class="skill-key"></div><div class="skill-name"></div></div>
        <div class="rhythm">
          <div class="tier-cue" aria-live="polite"></div>
          <div class="meter">
            <div class="counter"><strong>0</strong> 连击</div>
            <div class="power">伤害 <b>×1.00</b></div>
            <div class="tier-gems"></div><span class="tier-next"></span>
          </div>
          <i class="swap-wait"></i>
        </div>
        <div class="help"><span class="beat-actions"></span><span class="skill-actions"></span></div>
      </div>
      <div class="banner hidden"><canvas width="240" height="240" aria-hidden="true"></canvas><div class="banner-title"></div><div class="banner-sub"></div><div class="affixes"></div></div>
      <div class="toast hidden"></div>
      <div class="floats"></div>
      <div class="player-guide hidden" aria-hidden="true"></div>`;
    this.el = {
      avatar: $('.hero-avatar', root), art: $('.skill-art', root), cue: $('.cast-cue', root), guide: $('.player-guide',root),
      judgement: $('.judgement', root), xp: $('.xp-readout', root), rank: $('.damage-rank',root),
      skillKey: $('.skill-key',root), skillActions: $('.skill-actions',root),
      hpText: $('.hp-text', root), hpFill: $('.hp-fill', root), shield: $('.shield', root),
      waveTitle: $('.wave-title', root), waveFill: $('.wave-fill', root), shards: $('.shards-text', root),
      boss: $('.boss-bar', root), bossName: $('.boss-name', root), bossFill: $('.boss-fill', root),
      phase: $('.boss-phase',root), percent: $('.boss-percent',root), affixes: $('.boss-bar .affixes',root),
      firewall: $('.firewall',root), wallFill: $('.firewall i',root), wallText: $('.firewall b',root),
      bAffixes: $('.banner .affixes',root),
      skillRing: $('.skill-ring', root), skill: $('.skill', root), skillName: $('.skill-name', root),
      linkRing: $('.link-ring',root), actions: $('.beat-actions',root),
      rhythm: $('.rhythm', root), tierCue: $('.tier-cue',root), streak: $('.counter strong',root),
      resPips: $('.tier-gems', root), resMult: $('.power b', root), next: $('.tier-next', root),
      banner: $('.banner', root), bTitle: $('.banner-title', root), bSub: $('.banner-sub', root), toast: $('.toast', root), floats: $('.floats', root),
    };
    this.hype = new Hype(root);
    this.shot = new Storyboard($('.storyboard',root));
    this.dial = new BeatDial($('.beat-dial',root), $('.beat-strip',root));
    this.el.swapWait = $('.swap-wait',root);
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.floats = [];
    for (let i = 0; i < 48; i++) { const f = document.createElement('div'); f.className = 'float'; this.el.floats.appendChild(f); this.floats.push({ el: f, life: 0 }); }
    this._cache = {};
  }

  connect(game) {
    this.game = game;
    this.hits = [];
    // 受击钩子发生在飘字之前。按命中坐标配对，避免连锁攻击串色。
    game.world.foes.onHurt = e => {
      if (this.root.classList.contains('hidden')) return;
      const blocked = e.armorHit >= .5;
      if (e.slowT > 0) this.music.sfx('chill');
      this.hits.push({x: e.x, z: e.z, blocked});
    };
  }

  show(v) { this.root.classList.toggle('hidden', !v); }

  set(key, el, val, fn) { if (this._cache[key] !== val) { this._cache[key] = val; fn(el, val); } }

  update(game, beatFloat, dt) {
    const p = game.player, r = game.run, st = game.stats;
    if (!p) return;
    this.shot.draw(game,this.motion.matches);
    this.dial.draw(game, beatFloat);
    this.set('model',this.el.avatar,game.charId,(el,id)=>{
      this.root.style.setProperty('--hero',game.char.color);
      portrait(el,id);
      this.el.art.innerHTML=icon('skill-'+id);
      const controls = game.inputConfig, twin = id === 'gemini';
      this.el.actions.innerHTML = '音符到下方缺口按 <b>' + controls.beatLabel + '</b> 踩拍　<b>金星</b> 重拍' + (twin ? '（完美时换位）' : '');
      this.el.skillKey.textContent = controls.skillLabel;
      this.el.skillActions.textContent = 'WASD 移动　' + controls.skillLabel + ' 技能　Esc 暂停';
      this.el.swapWait.hidden = !twin;
    });
    this.set('xp', this.el.xp, r.plv + '/' + r.xp, el => {
      const need = xpNeed(r.plv);
      $('b', el).textContent = 'Lv.' + (r.plv + 1);
      $('i', el).style.transform = 'scaleX(' + Math.min(1, r.xp / need) + ')';
      $('small', el).textContent = Math.floor(r.xp) + '/' + need;
    });
    if (this.levelDamage !== r.levelDmgBy || (this.rankDelay -= dt) <= 0) {
      this.rankDelay = .18; this.levelDamage = r.levelDmgBy;
      const ranks = game.damageRanking('level', 4);
      this.set('ranks', this.el.rank, ranks.map(x => x.key + '/' + x.id + '/' + Math.round(x.dmg) + '/' + Math.round(100*x.pct)).join('|'), el => {
        el.innerHTML = ranks.map(({ id, name, dmg, pct }) =>
          '<div>' + icon(id || 'prism') + '<span>' + name + '<i style="width:' + (100*pct) + '%"></i></span><b>' +
          (dmg >= 10000 ? (dmg/10000).toFixed(1)+'万' : Math.round(dmg)) + '</b><small>' + Math.round(100*pct) + '%</small></div>').join('');
      });
    }
    this.set('hp', this.el.hpText, `${Math.ceil(p.hp)} / ${Math.round(st.maxHp)}`, (e, v) => { e.textContent = v; });
    this.set('hpw', this.el.hpFill, Math.round(p.hp / st.maxHp * 1000), (e, v) => { e.style.width = v / 10 + '%'; });
    this.set('sh', this.el.shield, r.shield, (e, v) => { e.innerHTML = icon('antivirus').repeat(v || 0); });
    this.set('shards', this.el.shards, r.shards, (e, v) => { e.textContent = v; });
    this.set('sk', this.el.skillRing, Math.floor(r.skill), (e, v) => { e.style.strokeDashoffset = 176 * (1 - v / 100); });
    this.set('skr', this.el.skill, r.skill >= 100, (e, v) => e.classList.toggle('ready', v));
    const link=game.state==='combat' && game.starLink;
    const left=link?Math.ceil((link.dur-link.t)/this.music.beatDur):0;
    this.set('link',this.el.linkRing,link?Math.round(100*link.t/link.dur):null,(el,v)=>{
      this.el.skill.classList.toggle('linked',v!==null);
      el.style.strokeDashoffset=v??0;
    });
    this.set('skn', this.el.skillName, game.char.skillName+(left?' · '+left+'拍':''), (e, v) => { e.textContent = v; });
    this.hits.length = 0;
    this.combo(r, st, game.state);
    this.hype.tick(game.state === 'combat' ? r.streak : 0, beatFloat);
    const boss = game.boss || game.bosses[0];
    if (boss) this.bossStatus(boss);
    const title = game.level ? game.levelTitle() + (game.levelBar >= 0 && game.levelBar < LEVEL_BARS ? `  ·  ${Math.max(0, LEVEL_BARS - game.levelBar)} 小节后 Boss` : '') : '';
    this.set('wt', this.el.waveTitle, title, (e, v) => { e.textContent = v; });

    // 首领走到玩家身前也可能挡住角色，按模型大小预留头顶标记。
    const crowded = game.state === 'combat' && (game.enemies.length >= 65 ||
      game.bosses.some(b => b.z > p.z - 1 && Math.hypot(b.x - p.x, b.z - p.z) < b.def.size * b.scale * .72));
    this.set('crowded', this.el.guide, crowded, (el, on) => el.classList.toggle('hidden', !on));
    if (crowded) {
      const head = game.world.project(p.x, 4.21, p.z);
      this.el.guide.style.transform = `translate(${head.x}px,${head.y}px) translate(-50%,-100%)`;
    }
    if (this.gradeAnimation?.playState === 'running') {
      const pin = game.world.project(p.x, 4.35, p.z);
      this.el.judgement.style.left = pin.x + 'px';
      this.el.judgement.style.top = pin.y + 'px';
    }
    if (game.charId === 'gemini') {
      this.el.swapWait.style.transform = 'scaleX(' + Math.max(0, Math.min(1,game.swapCd/this.music.beatDur)) + ')';
    }

    // 飘字
    for (const f of this.floats) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) { f.el.style.opacity = '0'; continue; }
      const s = game.world.project(f.x, f.y + (1 - f.life / f.max) * 1.2, f.z);
      f.el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%) scale(${f.life > f.max - 0.1 ? 1.3 : 1})`;
      f.el.style.opacity = String(Math.min(1, f.life * 3));
    }
  }

  combo(r, st, state) {
    const tier = r.resonance, cap = Math.min(st.resMax, COMBO_TIERS.length - 1);
    const next = COMBO_TIERS[tier + 1];
    const mult = '×' + comboMult(tier, st.resBonus).toFixed(2);
    this.set('streak', this.el.streak, r.streak, (e, v) => { e.textContent = v; });
    this.set('mult', this.el.resMult, mult, (e, v) => { e.textContent = v; });
    this.set('res', this.el.resPips, tier + '/' + cap, e => {
      this.el.rhythm.style.setProperty('--gem', ['#a7e9de','#86ffda','#71edff','#a5bdff','#deb0ff','#ff9eca','#ffb379','#ffe58a'][tier]);
      this.el.rhythm.dataset.tier = tier;
      e.innerHTML = Array.from({length: cap}, (_, i) => '<i class="' + (i < tier ? 'on' : '') + '"></i>').join('');
      this.el.next.textContent = next && tier < cap ? next.n + ' 连击升档' : '最高档';
    });
    if (state === 'combat' && this.lastStreak != null) {
      if (tier > this.lastTier) {
        this.tierCue('升至 ' + tier + ' 档　伤害 ' + mult, true);
      } else if (r.streak < this.lastStreak && (this.lastStreak >= 2 || tier < this.lastTier)) {
        const lost = r.streak === 0;
        this.tierCue(lost ? this.lastStreak + ' 连击中断' : '掉至 ' + tier + ' 档', false);
      }
    }
    this.lastStreak = r.streak;
    this.lastTier = tier;
  }

  tierCue(text, up) {
    const el = this.el.tierCue;
    el.textContent = text;
    el.classList.toggle('is-rise', up);
    this.cueAnimation?.cancel();
    const still = this.motion.matches;
    this.cueAnimation = el.animate([
      {opacity: 1, scale: still ? 1 : up ? 1.18 : .97},
      {opacity: 1, scale: 1, offset: .24}, {opacity: 1, offset: .72}, {opacity: 0}
    ], {duration: up ? 990 : 630, easing: 'ease-out'});
  }

  floatText(world, x, y, z, text, cls = '', art) {
    // 判定由紧随其后的 pulseRhythm 定色。连斩数与节拍连击分开。
    if (cls === 'good' || cls === 'perfect') { this.gradeText = text; return; }
    if ((cls === 'combo' && text.startsWith('连击 ')) || (cls === 'hurt' && text.startsWith('连击中断'))) return;
    if (cls === 'combo') text = text.replace('连击', '连斩');
    if (cls === 'crit' && text === '护盾击破！') {
      const boss = this.game.bosses.find(b => b.x === x && b.z === z);
      world.art.shatter(x, z, boss ? boss.def.size * boss.scale : 4);
      this.music.sfx('shatter');
      cls = 'shatter';
      if (boss && boss === this.leader) this.el.boss.animate([
        {boxShadow: '0 0 20px 5px #95faff, inset 0 0 22px #72dfff'}, {boxShadow: 'none'}
      ], 440);
    } else if (cls === 'dmg' || cls === 'crit') {
      const index = this.hits.findLastIndex(h => h.z === z && Math.abs(h.x - x) <= .301);
      if (index >= 0 && this.hits.splice(index, 1)[0].blocked) cls += ' blocked';
    }
    if(cls==='hurt'||cls==='heal'||cls==='combo')y=Math.max(y,4.6);
    if (cls === 'supply' && (art === 'chest' || art === 'goldchest')) this.music.sfx('chest');
    const f = this.floats.find((q) => q.life <= 0) || this.floats[0];
    f.x = x; f.y = y; f.z = z; f.max = f.life = cls === 'perfect' || cls === 'skill' || cls === 'elite' || cls === 'combo' ? 0.9 : cls.startsWith('dmg') ? 0.45 : 0.7;
    f.el.className = 'float ' + cls;
    if(art){f.el.innerHTML=icon(art);f.el.append(text);}
    else f.el.textContent = text;
  }

  cast(id, label, perfect) {
    const el = this.el.cue;
    el.dataset.hero = id;
    el.innerHTML = '<i class="soloist"></i><div>' + (perfect ? '<em>✦ 完美释放</em>' : '') +
      '<strong></strong></div>' + icon('skill-' + id);
    el.querySelector('strong').textContent=label;
    el.classList.remove('hidden','show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  // kind: 'perfect' | 'good' | 'miss'
  pulseRhythm(kind) {
    const el = this.el.judgement;
    el.dataset.grade = kind;
    const label = this.gradeText;
    this.gradeText = '';
    el.textContent = kind === 'perfect' ? (label === '重音!' ? '✦  重拍完美' : '✦  完美')
      : kind === 'good' ? '✓  不错' : '×  ' + (label || '漏拍');
    this.gradeAnimation?.cancel();
    this.gradeAnimation = el.animate([
      {opacity: 1, scale: this.motion.matches ? 1 : 1.09}, {opacity: 1, scale: 1, offset: .22},
      {opacity: 1, offset: .64}, {opacity: 0}
    ], {duration: kind === 'miss' ? 400 : 510});
  }

  banner(title, sub) {
    const b = this.el.banner;
    const boss = this.game.bosses.findLast(e => e.bossDef.name === title);
    b.classList.toggle('arrival', !!boss);
    b.style.animationDuration = boss ? (this.music.beatDur * 3) + 's' : '';
    this.el.bTitle.textContent = title;
    this.el.bSub.textContent = boss ? (boss.mini ? '小首领 · 掉落碎片和爱心' : '第 ' + this.game.levelNo + ' 关首领') : sub;
    this.el.bAffixes.innerHTML = boss ? boss.affixes.map(affixBadge).join('') : '';
    if (boss) portrait($('canvas', b), boss.bossDef.base || boss.bossId);
    b.classList.remove('hidden', 'show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.add('hidden'), 2600);
  }

  toast(msg, art, shopMerge) {
    // 一次摆放可能同时触发进化、合成和系列加成。把同一轮通知一起画出来。
    if (ITEMS[art]?.evolved) this.music.sfx('evolve');
    else if (art && !shopMerge) combatFusion(this.game,this.root,art,msg,this.pending?.childElementCount ?? 0);
    const t=this.el.toast;
    if(!this.pending){
      this.pending=document.createDocumentFragment();
      queueMicrotask(()=>{
        t.replaceChildren(this.pending);
        this.pending=null;
        t.classList.remove('hidden','show');
        void t.offsetWidth;
        t.classList.add('show');
        clearTimeout(this._tt);
        this._tt=setTimeout(()=>t.classList.add('hidden'),2200);
      });
    }
    const row=document.createElement('div');
    if(art)row.innerHTML=icon(art);
    row.append(msg);
    this.pending.appendChild(row);
  }

  setWaveProgress(k) {
    this.el.waveFill.parentElement.style.visibility = k == null ? 'hidden' : 'visible';
    if (k != null) this.el.waveFill.style.width = Math.min(100, k * 100) + '%';
  }

  setBoss(name, ratio) {
    this.el.boss.classList.toggle('hidden', !name);
    this.el.waveTitle.parentElement.style.visibility = name ? 'hidden' : 'visible';
    if (!name) { this.leader = null; return; }
    const boss = this.game.boss || this.game.bosses[0];
    if (boss) this.bossStatus(boss);
    else { this.el.bossName.textContent = name; this.el.bossFill.style.width = ratio * 100 + '%'; }
  }

  bossStatus(b) {
    // 护盾补满、回血和狂暴不一定触发玩法侧的 setBoss，直接读取当前目标。
    const ratio = Math.max(0, b.hp / b.maxHp);
    const shield = b.shieldHp > 0 ? Math.min(1, b.shieldHp / b.shieldMax) : 0;
    if (this.leader !== b) {
      this.leader = b;
      const canvas = $('.boss-avatar', this.el.boss);
      canvas.hidden = !portrait(canvas, b.bossDef.base || b.bossId);
      this.el.phase.textContent = this.game.diff.name + ' · ' + (b.mini ? '小首领' : '第 ' + this.game.levelNo + ' 关');
    }
    this.set('affixes',this.el.affixes,b.affixes.join('|'), el => {
      el.innerHTML = b.affixes.map(affixBadge).join('');
    });
    this.set('bossTitle',this.el.bossName,b.bossDef.name + (b.enraged ? ' · 狂暴' : ''), (el,title) => { el.textContent = title; });
    this.set('bossHP',this.el.bossFill,Math.ceil(ratio * 1000), (el,value) => {
      el.style.width = value / 10 + '%';
      this.el.percent.textContent = Math.ceil(value / 10) + '%';
    });
    this.set('shieldHP',this.el.firewall,Math.ceil(shield * 1000), (el,value) => {
      el.classList.toggle('hidden', !value);
      this.el.wallFill.style.transform = 'scaleX(' + value / 1000 + ')';
      this.el.wallText.textContent = Math.ceil(value / 10) + '%';
    });
  }

  clearFloats() {
    this.dial.reset();
    this.gradeAnimation?.cancel();
    this.cueAnimation?.cancel();
    this.lastStreak = null;
    this.gradeText = '';
    this.el.cue.classList.add('hidden');
    for (const f of this.floats) { f.life = 0; f.el.style.opacity = '0'; }
  }
}
