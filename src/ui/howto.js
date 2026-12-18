// 简单操作说明：标题画面「玩法」按钮打开；第一次开始冒险前自动弹一次。
import { isTouchDevice } from './touch.js';

export function howTo() {
  const touch = isTouchDevice();
  const mouse = matchMedia('(any-pointer: fine)').matches; // 有鼠标/键盘的电脑（含触屏笔记本）
  const touchKeys = `<p><b>移动</b>　按住左下角方向盘<br>
       <b>踩拍</b>　点屏幕任意地方<br>
       <b>放技能</b>　点技能图标（圈充满时）<br>
       <b>暂停</b>　右上角 Ⅱ 按钮</p>`;
  const boardKeys = `<p><b>移动</b>　WASD 或 方向键<br>
       <b>踩拍</b>　空格<br>
       <b>放技能</b>　E 或 J（圈充满时）<br>
       <b>暂停</b>　Esc</p>`;
  const keys = touch && mouse ? '<p><small>键盘</small></p>' + boardKeys + '<p><small>触屏</small></p>' + touchKeys
    : touch ? touchKeys : boardKeys;
  const dlg = document.createElement('dialog');
  dlg.className = 'art-credits how-to';
  dlg.innerHTML = `
    <h2>怎么玩</h2>
    ${keys}
    <p>武器会跟着音乐自动开火，你只管走位躲开怪物。</p>
    <p>脚下圆盘上的音符转到<b>正下方缺口</b>时${touch && !mouse ? '点一下' : touch ? '按空格或点屏幕' : '按空格'}。踩得越准连击越高，伤害越高；完美踩拍还会在脚下震出一圈冲击。</p>
    <p>每关打完进商店：买装备放进背包，<b>三件相同的合成一件更强的</b>。不会摆就点「AI 配装」。</p>
    <small>每局结束会得到星之种子，能在「成长」里永久升级；遇到的怪会记进「怪物图鉴」。</small>
    <form method="dialog"><button class="btn primary">知道啦</button></form>`;
  document.body.appendChild(dlg);
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => { dlg.remove(); resolve(); }, { once: true });
    dlg.showModal();
  });
}
