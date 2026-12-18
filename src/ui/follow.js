// 关注作者的对话框：解锁角色、鲸鱼娘第一关后的感谢弹窗共用
import { checkFollow, openAuthorSpace } from '../platform/bili.js';

const REASON = {
  unauthorized: '请先登录 B站 再来哦',
  unsupported: '请在 B站 App 里打开这个游戏',
  unavailable: 'B站 暂时查不到关注状态，稍后再试',
};

// 打开对话框。kind = 'unlock'（解锁角色）或 'thanks'（第一关后的邀请）。
// 返回 Promise<boolean>：关闭时是否已关注
export function followDialog({ kind = 'thanks', charName = '' } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'follow-dialog';
    const title = kind === 'unlock' ? `关注作者，解锁${charName}` : '这么好玩的游戏，关注支持一下作者吧！';
    const body = kind === 'unlock'
      ? 'Claude 娘、龙娘、Gemini 娘需要关注作者才能玩。关注后回到这里点“我关注好了”。'
      : '你的关注是作者继续更新的动力。关注后还能解锁 Claude 娘、龙娘和 Gemini 娘！';
    el.innerHTML = `<div class="follow-card">
      <h2>${title}</h2><p>${body}</p><p class="follow-msg"></p>
      <div class="follow-btns"><button class="btn follow-go">去关注</button><button class="btn follow-check">我关注好了</button><button class="btn follow-close">${kind === 'unlock' ? '先不了' : '下次再说'}</button></div>
    </div>`;
    Object.assign(el.style, { position: 'fixed', inset: '0', zIndex: '9999', display: 'grid', placeItems: 'center', background: 'rgba(10,20,40,.55)' });
    Object.assign(el.querySelector('.follow-card').style, { maxWidth: '420px', padding: '24px 28px', borderRadius: '18px', background: '#fffaf0', color: '#33302a', textAlign: 'center', boxShadow: '0 12px 40px rgba(0,0,0,.35)', font: '16px/1.6 system-ui, sans-serif' });
    Object.assign(el.querySelector('.follow-btns').style, { display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '14px', flexWrap: 'wrap' });
    const msg = el.querySelector('.follow-msg');
    let done = false;
    const onVis = () => { if (document.visibilityState === 'visible') onFocus(); };
    const close = (v) => { if (done) return; done = true; window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onVis); el.remove(); resolve(v); };
    const recheck = async (silent) => {
      const r = await checkFollow();
      if (r.following) { msg.textContent = '谢谢关注！'; setTimeout(() => close(true), 600); return; }
      if (!silent) msg.textContent = r.ok ? '还没查到关注哦，关注后再点一次' : (REASON[r.reason] || '查询失败，稍后再试');
    };
    const onFocus = () => recheck(true); // 从作者空间回来时自动再查一次
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis); // App 里从作者空间返回时页面重新可见
    el.querySelector('.follow-go').onclick = () => { openAuthorSpace(); };
    el.querySelector('.follow-check').onclick = () => recheck(false);
    el.querySelector('.follow-close').onclick = () => close(false);
    // 对话框打开时按键不要漏进游戏
    el.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(el);
  });
}
