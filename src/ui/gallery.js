import { CHARACTERS, ITEMS } from '../game/data.js';
import { displayDoll } from '../render/dolls/stage.js';
import { portrait } from '../render/portraits.js';
import { icon, motes } from './art.js';

// 美术预览独立于可玩名单。玩法加入 Gemini 后即可使用数值表里的角色。
const preview = {
  name:'Gemini 娘', model:'Gemini', tagline:'双生星光', color:'#7864b6',
  skillName:'双生', skill:'星光分身跟随她，可以复制一半攻击，还能和她交换位置。',
};
const actions = { idle:'待机', walk:'跑步', dash:'闪避', hurt:'受击', happy:'庆祝', skill:'技能' };

export function gallery(screens) {
  const roster = { ...CHARACTERS, gemini: CHARACTERS.gemini ?? preview };
  const list = Object.entries(roster).map(([id,c]) => `
    <button class="portrait-tab" style="--accent:${c.color}" data-id="${id}">
      <canvas aria-hidden="true" width="152" height="152"></canvas>
      <span>${c.name}<small>${c.model}</small></span>
    </button>`).join('');
  const panel = screens._show(`
    ${motes()}
    <header class="gallery-head"><button class="btn back">‹　返回</button><h2>选择你的搭档</h2></header>
    <div class="gallery-body">
      <nav class="roster" aria-label="角色">${list}</nav>
      <div class="turntable">
        <div class="doll" tabindex="0" aria-label="拖动或用左右方向键旋转模型"></div>
        <div class="view-tools">
          <button type="button" class="orbit" title="回到正面">↺　拖动旋转</button>
          <button type="button" class="portrait-zoom" aria-pressed="false">近看</button>
        </div>
      </div>
      <section class="profile" aria-live="polite"></section>
    </div>
    <div class="motions" aria-label="预览动作">${Object.entries(actions).map(([key,label]) =>
      `<button data-motion="${key}">${label}</button>`).join('')}</div>`, 'select');
  const stage = displayDoll(panel.querySelector('.doll'));
  const tabs = panel.querySelectorAll('.portrait-tab');
  const buttons = panel.querySelectorAll('[data-motion]');
  const profile = panel.querySelector('.profile');
  const zoom = panel.querySelector('.portrait-zoom');
  function inspect(value) {
    stage.inspect(value);
    panel.querySelector('.doll').classList.toggle('inspecting',value);
    zoom.setAttribute('aria-pressed',value);
    zoom.textContent=value?'全身':'近看';
  }
  const motion = key => {
    buttons.forEach(b => b.setAttribute('aria-pressed',b.dataset.motion === key));
    stage.play(key);
  };
  function select(id) {
    const c = roster[id], canPlay = !!CHARACTERS[id];
    stage.select(id);
    inspect(false);
    motion('idle');
    tabs.forEach(b => b.setAttribute('aria-pressed',b.dataset.id === id));
    profile.style.setProperty('--c',c.color);
    profile.innerHTML = `
      <div class="byline">${c.model} <span>${canPlay ? '♥ ' + c.hp : '形象预览'}</span></div>
      <h3>${c.name}</h3>
      <div class="tagline">${c.tagline}</div>
      ${c.passive ? `<h4>被动</h4><p>${c.passive}</p>` : ''}
      <h4 class="special">${icon('skill-'+id)}技能 · ${c.skillName}</h4><p>${c.skill}</p>
      ${canPlay ? `<h4>初始背包</h4><div class="gear">${c.start.map(key => `<span>${icon(key)}${ITEMS[key].name}</span>`).join('')}</div>` : ''}
      <button class="btn primary" ${canPlay ? '' : 'disabled'}>${canPlay ? '选择她，出发' : '暂未开放出战'}</button>`;
    if (canPlay) profile.querySelector('button').onclick = () => screens.emit('pick',id);
  }
  for (const tab of tabs) {
    const id = tab.dataset.id;
    const canvas=tab.querySelector('canvas');
    portrait(canvas,id);
    tab.onclick = () => { screens.music.sfx('place',{pitch:7}); select(id); };
  }
  buttons.forEach(b => b.onclick = () => motion(b.dataset.motion));
  panel.querySelector('.orbit').onclick = () => {stage.reset();inspect(false);};
  zoom.onclick = () => inspect(zoom.getAttribute('aria-pressed')!=='true');
  panel.querySelector('.doll').addEventListener('keydown',event=>{if(event.key==='Home')inspect(false);});
  panel.querySelector('.back').onclick = () => screens.emit('back');
  select('whale');
  return stage;
}

