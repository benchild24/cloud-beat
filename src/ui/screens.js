// 菜单类界面：标题、选角色、图鉴、成长、暂停、结算。
import { ENEMIES, BOSSES, MINIBOSSES, LEVELS, AREAS, META_UPGRADES, CHARACTERS } from '../game/data.js';
import { DIFF } from '../game/difficulty.js';
import { gallery } from './gallery.js';
import { icon, motes } from './art.js';
import { cellToCanvas } from '../render/atlas.js';
import { portrait } from '../render/portraits.js';
import { displayDoll } from '../render/dolls/stage.js';
import './journal.css';

const stories = {
  queen: '她总想问你一句“确定吗？”连天空都被她贴满了关闭按钮。',
  loader: '他一直在等最后的百分之一。身边转出的圆圈一层比一层大。',
  mothership: '每扇舷窗后面，都有一封扑扇着翅膀、急着送达的信。',
  duke404: '公爵把地址弄丢了。每次闪现，他都以为自己终于到家了。',
  wormmother: '每段代码都是她的孩子。她一挥手，长街就变成了绿色的河。',
  trojantrain: '没有时刻表的列车。第四拍响起时，车头的灯会对准你。',
  ddos: '这朵云同时收到了太多问候，打个喷嚏就卷起一阵螺旋雨。',
  colossus: '巨像守着霓虹城的门。每一次心跳，都会向四周送出一圈火花。',
  ransom: '她收藏了全城的钥匙，还在地上画出一块块走不快的封印。',
  llm: '它听见了小镇所有的声音，却忘了在哪里换气。陪它数完最后四拍吧。',
};
const traits = { fan:'扇形弹', ring:'环形弹', spiral:'螺旋弹', summon:'召唤伙伴', xrain:'关闭按钮雨',
  charge:'节拍冲锋', teleport:'闪现', trail:'黏液轨迹', slow:'减速领域' };

export class Screens {
  constructor(root, { save, music, enemyAtlas }) {
    Object.assign(this, { root, save, music, enemyAtlas });
    this.handlers = {};
    this.stage = null;
  }
  on(name, fn) { this.handlers[name] = fn; }
  emit(name, ...a) { this.music.sfx('click'); this.handlers[name] && this.handlers[name](...a); }

  hide() { this.stage?.close(); this.stage = null; this.root.innerHTML = ''; this.root.classList.add('hidden'); }
  _show(html, cls) {
    this.stage?.close(); this.stage = null;
    this.root.classList.remove('hidden');
    this.root.innerHTML = `<div class="screen ${cls}">${html}</div>`;
    return this.root.firstElementChild;
  }

  title() {
    const s = this.save.data;
    const el = this._show(`
      ${motes()}
      <div class="title-menu">
        <h1><img draggable="false" src="art/logo.webp" alt="云端小镇 · 节拍守护"></h1>
        <div class="menu">
          <button class="btn primary big" data-a="start">开始冒险</button>
          <button class="btn" data-a="bestiary">${icon("book")}怪物图鉴</button>
          <button class="btn" data-a="growth">成长 <span class="seed">${icon('seed')}${s.seeds}</span></button>
          <button class="btn" data-a="howto">玩法</button>
        </div>
      </div>`, 'title');
    el.querySelector('[data-a=start]').onclick = () => this.emit('start');
    el.querySelector('[data-a=bestiary]').onclick = () => this.emit('bestiary');
    el.querySelector('[data-a=growth]').onclick = () => this.emit('growth');
    el.querySelector('[data-a=howto]').onclick = () => this.emit('howto');
  }

  charSelect() { this.stage = gallery(this); }

  bestiary() {
    const { bestiary: records, bestWave } = this.save.data;
    const groups = [
      ['小怪', Object.entries(ENEMIES).filter(([, e]) => !e.hidden)],
      ['小首领', Object.entries(MINIBOSSES)],
      ['关卡首领', LEVELS.map(level => [level.boss, BOSSES[level.boss]])],
    ];
    const el = this._show(`
      <header class="journal-head"><button class="btn back">‹　返回</button>
        <h2 class="screen-title">${icon('book')}怪物图鉴</h2>
        <span class="journal-count" aria-live="polite"></span></header>
      <nav class="journal-tabs" aria-label="图鉴分类">${groups.map(([name], i) =>
        `<button class="btn" data-page="${i}">${name}</button>`).join('')}</nav>
      <div class="journal-pages"><div class="beasts"></div></div>`, 'bestiary');
    const buttons = el.querySelectorAll('[data-page]');
    const list = el.querySelector('.beasts');
    const show = (page) => {
      let count = 0;
      const entries = groups[page][1];
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === page));
      list.dataset.group = page;
      list.innerHTML = entries.map(([id, e]) => {
        const rec = records[id];
        const where = LEVELS.findIndex(l => page === 2 ? l.boss === id : page === 1 ? l.minis.includes(id) : l.pool.some(p => p[0] === id));
        const stage = `第 ${where + 1} 关 · ${AREAS[LEVELS[where].area]}`;
        // 旧存档只给普通怪记次数。已通关的首领配图可见，不推算击败次数。
        const known = !!rec || (page > 0 && bestWave > where);
        if (known) count++;
        const actions = page === 1 ? e.mods.map(m => traits[m.k]).join(' · ') : '';
        const story = page === 2 ? stories[id] : page === 1 ? `${ENEMIES[e.base].name}的首领，擅长${actions}。` : e.desc;
        return `<article class="beast ${known ? '' : 'locked'}" data-id="${id}">
          <div class="portrait">${known ? (page ? icon(page === 2 ? 'medal' : 'clover-medal') : '') : icon('lock')}</div>
          <div class="b-name">${known ? e.name : '？？？'}</div>
          <div class="b-kills">${rec ? '击败 ' + rec.kills + ' 次' : stage}</div>
          <div class="b-desc">${known ? story : page ? '通过这一关后，翻开它的故事。' : '还没遇见它。'}</div>
        </article>`;
      }).join('');
      el.querySelector('.journal-count').textContent = `已收录 ${count} / ${entries.length}`;
      for (const card of list.children) {
        const id = card.dataset.id;
        const key = MINIBOSSES[id]?.base || id;
        const thumb = document.createElement('canvas');
        thumb.width = thumb.height = 192;
        const image = portrait(thumb, key) ? thumb : cellToCanvas(this.enemyAtlas, ENEMIES[key].frames[0], 120);
        card.querySelector('.portrait').append(image);
      }
      el.querySelector('.journal-pages').scrollTop = 0;
    };
    buttons.forEach((b, i) => b.onclick = () => { this.music.sfx('place', { pitch: i * 4 }); show(i); });
    el.querySelector('.back').onclick = () => this.emit('back');
    show(0);
  }

  growth() {
    const s = this.save.data;
    const rows = META_UPGRADES.map((u) => {
      const lv = s.upgrades[u.id] || 0; const maxed = lv >= u.max; const cost = u.cost[lv];
      return `<div class="up ${maxed ? 'maxed' : ''}">${icon(({hp:"hp-bank",shards:"pig-bank",reroll:"loyalty",luck:"clover-medal"})[u.id])}<div class="u-name">${u.name}<span>${'●'.repeat(lv)}${'○'.repeat(u.max - lv)}</span></div><div class="u-desc">${u.desc}</div>
        <button class="btn" data-id="${u.id}" ${maxed || s.seeds < cost ? 'disabled' : ''}>${maxed ? '已满' : icon('seed') + cost}</button></div>`;
    }).join('');
    const el = this._show(`<h2 class="screen-title">${icon("lotus")}成长 · 小镇的种子</h2>
      <div class="seeds-big">${icon('seed')}${s.seeds} <span>每次冒险按通过的关卡数获得种子</span></div>
      <div class="ups">${rows}</div><button class="btn back">返回</button>`, 'growth');
    el.querySelectorAll('.up button').forEach((b) => b.onclick = () => {
      const u = META_UPGRADES.find((x) => x.id === b.dataset.id); const lv = s.upgrades[u.id] || 0;
      if (lv >= u.max || s.seeds < u.cost[lv]) return;
      s.seeds -= u.cost[lv]; s.upgrades[u.id] = lv + 1; this.save.flush();
      this.music.sfx('merge'); this.growth();
    });
    el.querySelector('.back').onclick = () => this.emit('back');
  }

  pause() {
    const st = this.save.data.settings;
    const el = this._show(`<div class="pause-box"><h2>${icon("tea")}暂停</h2>
      <label><span>${icon("note")}音乐</span> <input type="range" min="0" max="1" step="0.05" value="${st.music}" data-k="music"></label>
      <label><span>${icon("speaker")}音效</span> <input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-k="sfx"></label>
      <label><span>${icon("monitor4k")}画面跟拍跳动</span> <input type="range" min="0" max="1" step="0.1" value="${st.pulse}" data-k="pulse"></label>
      <label><span>${icon("note")}显示底部节拍条</span> <input type="checkbox" data-k="beatStrip" ${st.beatStrip ? 'checked' : ''}></label>
      <label><span>${icon("calib")}判定校准</span> <input type="range" min="-150" max="150" step="5" value="${st.offset || 0}" data-k="offset"><em class="offset-v">${st.offset || 0} ms</em></label>
      <div class="pause-hint">总是判“不错”而不是“完美”？蓝牙耳机通常要往右调（+80 左右）。</div>
      <button class="btn primary" data-a="resume">继续</button><button class="btn" data-a="quit">放弃本局</button></div>`, 'pause');
    el.querySelectorAll('input').forEach((i) => i.oninput = () => {
      if (i.type === 'checkbox') { st.beatStrip = i.checked; this.save.flush(); return; }
      st[i.dataset.k] = parseFloat(i.value); this.music.setVolumes(st.music, st.sfx); this.save.flush();
      if (i.dataset.k === 'offset') el.querySelector('.offset-v').textContent = i.value + ' ms';
    });
    el.querySelector('[data-a=resume]').onclick = () => this.emit('resume');
    el.querySelector('[data-a=quit]').onclick = () => this.emit('quit');
  }

  result(win, r, seeds, charId) {
    const total = Math.floor((performance.now() - r.startTime) / 1000);
    const duration = Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    const attempts = (r.notesHit || 0) + (r.notesMissed || 0);
    const accuracy = attempts ? (100 * r.notesHit / attempts).toFixed(1) + '%' : '—';
    const stats = [['难度', DIFF[r.diff]?.name ?? '中等'], ['用时', duration],
      ['通过关卡', r.levelsCleared + ' / ' + LEVELS.length], ['击败怪物', r.kills],
      ['击败精英', r.elites || 0], ['完美踩拍', r.perfects],
      ['最高连击', r.maxStreak || 0], ['踩中率', accuracy]];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finale = win && r.levelIdx === LEVELS.length - 1 && !calm;
    this.music.coda(win);
    const el = this._show(`
      ${motes()}
      <div class="postcard" ${finale ? 'inert' : ''}>
        <div class="solo"><div class="performer"></div>
          <div class="autograph">${icon('skill-' + charId)}${CHARACTERS[charId].name}</div></div>
        <section class="result-box ${win ? 'win' : 'lose'}">
          <div class="stamp">${icon(win ? 'medal' : 'wing')}${win ? '冒险通关' : '冒险记录'}</div>
          <h2>${win ? '小镇的网络恢复了！' : '止步第 ' + (r.levelIdx + 1) + ' 关'}</h2>
          <div class="r-sub">${win ? '机房的灯全绿了。听，风车又唱起了歌。' : '先喝口热茶吧。下次出发，花还会开。'}</div>
          <div class="route" aria-hidden="true">${LEVELS.map((l, i) =>
            `<i class="${i < r.levelsCleared ? 'passed' : ''}"></i>`).join('')}</div>
          <div class="r-stats">${stats.map(([label, value]) =>
            `<div><span>${label}</span><b>${value}</b></div>`).join('')}</div>
          <div class="r-seeds">${icon('seed')}星之种子 <strong>+${seeds}</strong></div>
          <div class="result-actions"><button class="btn" data-a="title">回到标题</button>
            <button class="btn primary" data-a="again">再来一局</button></div>
        </section>
      </div>
      ${finale ? `<div class="finale">
        <div class="last-night">
          <div class="signal" aria-hidden="true">${Array.from({length: 10}, (_, i) =>
            `<i style="--i:${i}"></i>`).join('')}${icon('seed')}</div>
          <p>最后一盏灯，也变绿了。</p>
        </div>
        <div class="dawn"><p>云端小镇，早安。</p>${motes()}</div>
        <button class="btn skip">跳过演出　›</button>
      </div>` : ''}`, 'result ' + (win ? 'sunrise' : 'teatime'));
    this.stage = displayDoll(el.querySelector('.performer'));
    this.stage.select(charId);
    this.stage.play(win ? 'happy' : 'idle');
    if (calm) this.stage.pause(true);
    const again = el.querySelector('[data-a=again]');
    again.onclick = () => { this.music.setMode('normal'); this.emit('start'); };
    el.querySelector('[data-a=title]').onclick = () => this.emit('back');
    if (finale) {
      // 三小节后只揭开已结算的界面，跳过也不会再次发奖励。
      const curtain = el.querySelector('.finale');
      const card = el.querySelector('.postcard');
      const delay = Math.max(0, this.music.ending.start * this.music.stepDur - this.music.songTime());
      el.style.setProperty('--bar', this.music.barDur + 's');
      el.style.setProperty('--lead', delay + 's');
      const reveal = () => {
        curtain.remove();
        card.inert = false;
        again.focus({ preventScroll: true });
      };
      curtain.onanimationend = event => { if (event.target === curtain) reveal(); };
      const skip = curtain.querySelector('.skip');
      skip.onclick = reveal;
      skip.onkeydown = event => { if (event.key === 'Escape') reveal(); };
      skip.focus({ preventScroll: true });
    }
  }
}
