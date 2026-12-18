import './touch.css';
// 手机 / 平板触屏操作：左下角方向盘（8 方向），屏幕其他地方点一下 = 空格踩拍。
// 技能图标点一下放技能，右上角按钮暂停（手机没有 E / Esc 键）。
const DIRS = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'];

export const isTouchDevice = () =>
  matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

export function setupTouch({ game, isPlaying, onPause }) {
  if (!isTouchDevice()) return;
  document.body.classList.add('touch');

  const layer = document.createElement('div');
  layer.className = 'touch-layer';
  layer.innerHTML = `
    <div class="touch-pad" aria-label="移动"><i class="u"></i><i class="d"></i><i class="l"></i><i class="r"></i><b></b></div>
    <button class="touch-pause" aria-label="暂停">Ⅱ</button>`;
  document.body.appendChild(layer);
  const pad = layer.querySelector('.touch-pad');
  const knob = pad.querySelector('b');
  const pauseBtn = layer.querySelector('.touch-pause');

  const fake = (key) => ({ key, repeat: false, preventDefault() {} });
  const tapBeat = () => { game.onKey(fake(' '), true); game.onKey(fake(' '), false); };

  // ---- 方向盘 ----
  let padId = null;
  const setDir = (dx, dy) => {
    for (const k of DIRS) game.keys.delete(k);
    const len = Math.hypot(dx, dy);
    if (len < 0.28) { knob.style.transform = ''; return; }
    const a = Math.atan2(dy, dx), oct = Math.round(a / (Math.PI / 4)); // 8 方向
    const sx = Math.round(Math.cos(oct * Math.PI / 4)), sy = Math.round(Math.sin(oct * Math.PI / 4));
    if (sx < 0) game.keys.add('arrowleft'); if (sx > 0) game.keys.add('arrowright');
    if (sy < 0) game.keys.add('arrowup'); if (sy > 0) game.keys.add('arrowdown');
    const m = Math.min(len, 1) * 34;
    knob.style.transform = `translate(${Math.cos(a) * m}px, ${Math.sin(a) * m}px)`;
  };
  const padMove = (e) => {
    const r = pad.getBoundingClientRect();
    setDir((e.clientX - r.left - r.width / 2) / (r.width / 2), (e.clientY - r.top - r.height / 2) / (r.height / 2));
  };
  const padEnd = (e) => { if (e.pointerId !== padId) return; padId = null; setDir(0, 0); };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    padId = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch {} padMove(e);
  });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padMove(e); });
  pad.addEventListener('pointerup', padEnd);
  pad.addEventListener('pointercancel', padEnd);

  // ---- 其他地方点一下 = 空格；技能图标 = 放技能 ----
  layer.addEventListener('pointerdown', (e) => {
    if (e.target !== layer) return;
    e.preventDefault();
    const skill = document.querySelector('#hud .hud-bottom .skill');
    const r = skill?.getBoundingClientRect();
    if (r && r.width && e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) {
      game.onKey(fake('e'), true); game.onKey(fake('e'), false);
      return;
    }
    tapBeat();
  });
  pauseBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onPause(); });
  layer.addEventListener('contextmenu', (e) => e.preventDefault());

  // 只在战斗时显示，商店 / 菜单时让出点击
  let shown = null;
  const tick = () => {
    requestAnimationFrame(tick);
    const on = isPlaying() && !game.paused && (game.state === 'combat' || game.state === 'arming');
    if (on === shown) return;
    shown = on; layer.hidden = !on;
    if (!on) { padId = null; setDir(0, 0); }
  };
  tick();
}
