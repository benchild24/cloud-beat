// 局外存档：星之种子、成长等级、怪物图鉴。存在 localStorage。
const KEY = 'cloudbeat-save-v1';

export class Save {
  constructor() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch { d = null; }
    this.data = Object.assign({ seeds: 0, upgrades: {}, bestiary: {}, runs: 0, bestWave: 0, wins: 0, settings: { music: 0.8, sfx: 0.8, pulse: 1, offset: 0 } }, d || {});
    this._dirty = false;
  }
  seen(type) { const b = this.data.bestiary; if (!b[type]) { b[type] = { seen: true, kills: 0 }; this.flush(); } }
  kill(type) { const b = this.data.bestiary; (b[type] ||= { seen: true, kills: 0 }).kills++; this._dirty = true; }
  flush() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 隐私模式 */ } this._dirty = false; }
  tick() { if (this._dirty) this.flush(); }
}
