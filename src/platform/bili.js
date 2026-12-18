// B站 Toy 平台：查询玩家是否关注了作者、跳转作者空间。
// 平台 SDK 由 index.html 里的 toy-sdk.js 挂到 window.toy（官方类型见 bilibili-toy 包的 toy-sdk.d.ts）。
// 不在 B站 Toy 里运行（本地开发、别的网站）时 window.toy 不存在：一律当作已关注，不拦人。

// 作者的 B站 UID（mid），关注弹窗里“去关注”会跳到这个空间。上传前填好。
export const AUTHOR_MID = '318552035';

// 不需要关注就能玩的角色
export const FREE_CHARS = new Set(['whale']);

let sdk = null;
export const onBilibili = () => /(^|\.)bilibili\.com$/.test(location.hostname);
let following = null; // null = 还没查到

let waiting = null;
export function waitSdk(ms = 5000) {
  if (sdk) return Promise.resolve(sdk);
  return waiting ||= new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => {
      if (window.toy) { sdk = window.toy; resolve(sdk); return; }
      if (performance.now() - t0 > ms) { resolve(null); return; }
      setTimeout(tick, 100);
    };
    tick();
  });
}

// 是否运行在 B站 Toy 平台里
export async function onPlatform() { return !!(await waitSdk()); }

// 查询关注状态。返回 { ok, following, reason }
//   不在平台里：ok=true, following=true（本地随便玩）
//   平台查询成功：following = 已关注 或 就是作者本人
//   查询失败（未登录、手机外部浏览器等）：ok=false, following=false
export async function checkFollow() {
  // B站 Toy 挂在 www.bilibili.com/toy/<路径>/ 下；别的地址（本地开发、自己的网站）不拦人
  if (!onBilibili()) return { ok: true, following: true, reason: 'offline' };
  const t = await waitSdk();
  if (!t) return { ok: true, following: true, reason: 'offline' };
  try {
    const res = await t.getAuthorRelation();
    if (res?.status === 'ok' && res.data) {
      following = !!(res.data.isFollowing || res.data.isAuthor);
      return { ok: true, following, reason: 'ok' };
    }
    // 页面不在 B站 Toy 里（比如本地打开）：不拦人
    if (res?.status === 'toy_context_unavailable') return { ok: true, following: true, reason: 'offline' };
    return { ok: false, following: false, reason: res?.status || 'unknown' };
  } catch (e) {
    return { ok: false, following: false, reason: 'error' };
  }
}

export function isFollowingCached() { return following === true; }

// 跳转作者空间去关注。必须在点击事件里同步调用（平台会检查用户手势）。
export function openAuthorSpace() {
  const t = sdk || window.toy;
  if (t && AUTHOR_MID) return t.navigate({ type: 'space', id: AUTHOR_MID }).catch(() => {});
  if (AUTHOR_MID) window.open('https://space.bilibili.com/' + AUTHOR_MID, '_blank');
  return Promise.resolve();
}
