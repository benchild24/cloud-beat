// 连击里程碑：10 / 30 / 50 / 100 连击时的全屏演出，外加随连击升温的屏幕边缘光。
// 触发和伤害在 game.js 的 hypeHit；这里只管画面，不挡操作。
import './hype.css';
import { HYPE } from '../game/rhythm.js';
import { portrait } from '../render/portraits.js';

const WORDS = ['节奏来了！', '火力全开！', '全场沸腾！', '节拍之神！'];
const LINES = {
  whale: ['跟上啦～', '好耶，越来越香！', '开饭！全都吃掉！', '鲸鱼娘，天下第一！'],
  claude: ['节奏很稳。', '这一幕，漂亮！', '镜头给我！', '这就是完美的分镜！'],
  gpt: ['录下来了！', '高光时刻！', '再来一遍也是满分！', '全网都在看我们！'],
  gemini: ['同步成功～', '两个人一起上！', '双子共鸣！', '群星都在为你闪！'],
};
const COLORS = [['#7df0ff', '#ffffff'], ['#ffb03b', '#fff3a6'], ['#ff5fa8', '#ffd1f0'], ['#ffd84d', '#8af5ff', '#ff7ac0', '#b79bff']];
const PIECES = [10, 18, 28, 44];
const HOLD = [1000, 1250, 1600, 2300];

export class Hype {
  constructor(root) {
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.aura = document.createElement('div');
    this.aura.className = 'hype-aura';
    this.stage = document.createElement('div');
    this.stage.className = 'hype-stage';
    this.stage.setAttribute('aria-hidden', 'true');
    root.prepend(this.aura, this.stage);
    this.heat = 0;
  }

  // 每帧：边缘光跟着拍子呼吸
  tick(streak, beatFloat) {
    let heat = 0;
    for (const h of HYPE) if (streak >= h.n) heat++;
    if (heat !== this.heat) { this.heat = heat; this.aura.dataset.heat = heat; }
    if (!heat) return;
    const phase = ((beatFloat % 1) + 1) % 1;
    const pulse = this.motion.matches ? 0.4 : Math.exp(-phase * 3.5);
    this.aura.style.opacity = (0.28 + 0.1 * heat + 0.3 * pulse).toFixed(2);
  }

  burst(lv, n, charId) {
    clearTimeout(this.timer);
    const still = this.motion.matches;
    const s = this.stage;
    s.className = 'hype-stage'; void s.offsetWidth; // 连着触发时从头播
    s.innerHTML = `<div class="hype-lines"></div><div class="hype-flash"></div>
      ${lv >= 2 ? '<div class="hype-band"><canvas width="256" height="256"></canvas></div>' : ''}
      <div class="hype-text"><strong><b>${n}</b><span>连击</span></strong><em>${WORDS[lv]}</em><small>${(LINES[charId] || LINES.whale)[lv]}</small></div>`;
    if (lv >= 2) portrait(s.querySelector('canvas'), charId);
    s.classList.add('lv' + lv, 'on');
    if (still) s.classList.add('still');
    else this.confetti(lv);
    this.timer = setTimeout(() => { s.className = 'hype-stage'; s.replaceChildren(); }, HOLD[lv]);
  }

  confetti(lv) {
    const box = document.createDocumentFragment(); const anims = [];
    const R = Math.min(innerWidth, innerHeight * 1.6) * (0.2 + 0.09 * lv);
    for (let i = 0; i < PIECES[lv]; i++) {
      const el = document.createElement('i');
      el.textContent = '♪★♫✦'[i % 4];
      el.style.color = COLORS[lv][i % COLORS[lv].length];
      el.style.fontSize = 14 + Math.random() * (10 + lv * 7) + 'px';
      const a = i / PIECES[lv] * Math.PI * 2 + Math.random() * 0.5, d = R * (0.5 + Math.random() * 0.75);
      const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.62, spin = (Math.random() - 0.5) * 540;
      box.append(el); anims.push([el, x, y, spin]);
    }
    this.stage.append(box);
    for (const [el, x, y, spin] of anims) el.animate([
      { transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
      { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${spin * 0.7}deg) scale(1.15)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(calc(-50% + ${x * 1.12}px),calc(-50% + ${y + 120}px)) rotate(${spin}deg) scale(.7)`, opacity: 0 },
    ], { duration: HOLD[lv] * (0.7 + Math.random() * 0.28), easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'forwards' });
  }
}
