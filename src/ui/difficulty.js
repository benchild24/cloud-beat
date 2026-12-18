// 选完角色后弹出的难度选择（简单 / 中等 / 高级 / 噩梦）。
// 样式只做了基础版，美术可重做（类名 .diff-pick / .diff-card / .diff-card.d-<id>）。
import { DIFFICULTIES } from '../game/difficulty.js';

export function pickDifficulty(save, music) {
  return new Promise((resolve) => {
    const d = save.data;
    d.diffWins ||= {};
    const last = d.lastDiff || 'normal';
    const el = document.createElement('div');
    el.className = 'diff-pick';
    el.innerHTML = `<div class="diff-box"><h2>选择难度</h2><div class="diff-sub">难度越高，怪物越硬、节拍越复杂，Boss 词缀越多</div>
      <div class="diff-cards">${DIFFICULTIES.map((x) => `<button class="diff-card d-${x.id}${x.id === last ? ' last' : ''}" data-id="${x.id}">
        <b>${x.name}</b><span>${x.desc}</span><em>${d.diffWins[x.id] ? `已通关 ${d.diffWins[x.id]} 次` : '尚未通关'}</em></button>`).join('')}</div>
      <button class="diff-back">返回</button></div>`;
    document.body.appendChild(el);
    const done = (id) => { el.remove(); window.removeEventListener('keydown', onKey); resolve(id); };
    const onKey = (e) => { if (e.key === 'Escape') { music.sfx?.('click'); done(null); } };
    window.addEventListener('keydown', onKey);
    el.querySelectorAll('.diff-card').forEach((b) => b.onclick = () => { music.sfx?.('click'); d.lastDiff = b.dataset.id; save.flush(); done(b.dataset.id); });
    el.querySelector('.diff-back').onclick = () => { music.sfx?.('click'); done(null); };
  });
}
