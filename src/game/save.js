// 局外存档：星之种子、成长等级、怪物图鉴、通关进度、设置。
// 在 B站 Toy 里且已登录：存到 Toy 云存储（按「登录用户 + 本 Toy」隔离，每个账号一份，换设备也在）。
// 本地开发 / 未登录 / 云存储不可用：存在本机 localStorage。
import { onBilibili, waitSdk } from '../platform/bili.js';

const KEY = 'cloudbeat-save-v1';
const CHUNK = 1000;          // 云存储单个 value ≤ 1024 字节；存档转成纯 ASCII 后按 1000 字切块
const MAX_CHUNKS = 100;      // 单个 Toy 最多 128 个 key
const CLOUD_GAP = 8000;      // 云端写入最短间隔（毫秒），打怪时不会每帧都写

const defaults = () => ({ seeds: 0, upgrades: {}, bestiary: {}, runs: 0, bestWave: 0, wins: 0, settings: { music: 0.8, sfx: 0.8, pulse: 1, offset: 0 } });

// JSON 里的中文转成 \uXXXX，保证每个字符 1 字节
const ascii = (s) => s.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

export class Save {
  constructor() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch { d = null; }
    this.data = Object.assign(defaults(), d || {});
    this._dirty = false;
    this.where = 'local';    // local | cloud
    this._sdk = null;
    this._sent = '';         // 上次写到云端的内容
    this._lastCloud = -1e9;
    this._writing = null;
    this._timer = 0;
  }

  // 启动时调用一次：在 B站 Toy 里就改用当前账号的云存档。返回 'cloud' 或 'local'。
  // sdk 参数只给测试用（传入假的 window.toy）
  async init(sdk = null) {
    if (!sdk && !onBilibili()) return this.where;
    const t = sdk || await waitSdk();
    if (!t) return this.where;
    try {
      if (!(await withTimeout(t.isSupport('getCloudStorage'), 4000))) return this.where;
      const all = await withTimeout(t.getCloudStorage(), 8000);
      // 读成功 = 已登录。不再读本机存档，免得同一台电脑上的别的账号串档；新账号从头开始。
      const n = +all?.sn || 0;
      let cloud = null;
      if (n > 0) {
        let s = '';
        for (let i = 0; i < n; i++) s += all['s' + i] || '';
        try { cloud = JSON.parse(s); } catch { cloud = null; }
      }
      this._replace(cloud || {});
      this._sdk = t;
      this.where = 'cloud';
      if (cloud) this._sent = ascii(JSON.stringify(this.data));
      // 离开页面前把没写完的进度写上去
      try { t.onPageClose?.(() => this.flush(true)); } catch { /* 旧版 SDK */ }
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(true); });
    } catch {
      // not_logged_in / 超时 / 预览态：继续用本机存档
    }
    return this.where;
  }

  _replace(obj) {
    for (const k of Object.keys(this.data)) delete this.data[k];
    const base = defaults();
    Object.assign(this.data, base, obj);
    this.data.settings = Object.assign(base.settings, obj.settings || {});
  }

  seen(type) { const b = this.data.bestiary; if (!b[type]) { b[type] = { seen: true, kills: 0 }; this.flush(); } }
  kill(type) { const b = this.data.bestiary; (b[type] ||= { seen: true, kills: 0 }).kills++; this._dirty = true; }

  // now = true：马上写云端（离开页面时）。平时最多每 8 秒写一次。
  flush(now = false) {
    this._dirty = false;
    if (this.where !== 'cloud') {
      try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 隐私模式 */ }
      return;
    }
    if (this._timer && !now) return;
    clearTimeout(this._timer);
    const wait = now ? 0 : Math.max(0, this._lastCloud + CLOUD_GAP - performance.now());
    this._timer = setTimeout(() => { this._timer = 0; this._push(); }, wait);
  }

  async _push() {
    if (this._writing) await this._writing.catch(() => {});
    const s = ascii(JSON.stringify(this.data));
    if (s === this._sent) return;
    const n = Math.ceil(s.length / CHUNK);
    if (n > MAX_CHUNKS) { console.warn('存档太大，云端没写入', s.length); return; }
    const items = { sn: String(n), sv: '1' };
    for (let i = 0; i < n; i++) items['s' + i] = s.slice(i * CHUNK, (i + 1) * CHUNK);
    this._lastCloud = performance.now();
    this._writing = Promise.resolve(this._sdk.setCloudStorage(items));
    try { await this._writing; this._sent = s; }
    catch { this._dirty = true; } // 失败了下次再试
    finally { this._writing = null; }
  }

  tick() { if (this._dirty) this.flush(); }
}
