// 音乐引擎：节拍时钟 + 实时合成的分层配乐 + 音效。
// 全部用 Web Audio 合成，没有录音素材。以后可以把各层换成真实分轨（保持同一 BPM 即可）。

import { LEVEL_BARS, MINI_BARS } from '../game/levels.js';
import { SET_STEPS } from '../game/items.js';
import { arrange } from './score.js';
import { warnOnBeat } from './cues.js';

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// F 大调，8 小节和弦进行：IVmaj7 – V6 – iii7 – vi7 – ii7 – iii7 – IVmaj7 – Vsus4
export const CHORDS = [
  { name: 'Bbmaj7', notes: [58, 62, 65, 69], bass: 46 },
  { name: 'C6', notes: [60, 64, 67, 69], bass: 48 },
  { name: 'Am7', notes: [57, 60, 64, 67], bass: 45 },
  { name: 'Dm7', notes: [57, 60, 62, 65], bass: 50 },
  { name: 'Gm7', notes: [55, 58, 62, 65], bass: 43 },
  { name: 'Am7', notes: [57, 60, 64, 67], bass: 45 },
  { name: 'Bbmaj7', notes: [58, 62, 65, 69], bass: 46 },
  { name: 'Csus4', notes: [60, 65, 67, 70], bass: 48 },
];
// Boss 用的小调进行：vi – IV – V – III
const BOSS_CHORDS = [
  { name: 'Dm', notes: [57, 62, 65, 69], bass: 50 },
  { name: 'Bb', notes: [58, 62, 65, 70], bass: 46 },
  { name: 'C', notes: [60, 64, 67, 72], bass: 48 },
  { name: 'A', notes: [57, 61, 64, 69], bass: 45 },
];

// 基音和泛音比例。PeriodicWave 由浏览器按采样率做带限，每种音色只建一次。
const spectra = {
  // 拨片扫弦，突出奇次谐波，后接软削波与音箱低通。
  amp: [1, .51, .48, .19, .31, .16, .17, .07, .13, .058, .085, .037, .045],
  guitar: [1, .57, .29, .11, .23, .13, .085, .046, .045, .024],
  reed: [1, .55, .33, .27, .17, .12, .088, .067, .05, .041],
  synth: [1, .36, .33, .18, .16, .05, .04],
  chip: [1, .67, .24, 0, -.18, -.21, -.13, 0, .11, .12, .07],
  upright: [1, .58, .26, .124, .071],
};
const cooldowns = { hit: .037, die: .049, enemyShot: .062, pickup: .042, buy: .065,
  merge: .11, evolve: .15, complete: .18, chest: .105, legendary: .13,
  armor: .105, drop: .45, shatter: .18, crit: .084, chill: .28, tox: .23, drone: .056, eliteDown: .14 };
const mod = (a, n) => ((a % n) + n) % n;

export class Music {
  constructor() {
    this.bpm = 96;
    this.ctx = null;
    this.started = false;
    this.stepDur = 60 / this.bpm / 4;
    this.onStep = null; // (globalStep, time) => void，调度器排到某个 16 分音符时回调
    this.intensity = this.depth = 0;
    this.area = 'meadow';
    this.origin = 0;
    this.bossStart = this.miniStart = Infinity;
    this.lastSound = Object.create(null);
    this.volumeKey = '';
    this.mode = 'normal'; // normal | cafe | boss
    this.settings = { music: 0.8, sfx: 0.8 };
  }

  get beatDur() { return 60 / this.bpm; }
  get barDur() { return this.beatDur * 4; }

  init(context) {
    if (this.ctx) return;
    const ctx = context || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.cutoff = Math.min(18000, ctx.sampleRate * .48);
    this.waves = {};
    for (const [id, partials] of Object.entries(spectra)) {
      this.waves[id] = ctx.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials));
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3.5;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    this.master.connect(comp); comp.connect(ctx.destination);

    // 混响（生成的冲激响应）
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._makeIR(1.84, 2.5);
    this.reverbSend = ctx.createGain(); this.reverbSend.gain.value = 0.19;
    this.reverbSend.connect(this.reverb); this.reverb.connect(this.master);

    // 音乐总线 → 低通（咖啡馆/暂停时关小）
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = this.cutoff; this.musicFilter.Q.value = 0.5;
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.settings.music;
    this.musicBus.connect(this.musicFilter); this.musicFilter.connect(this.master);
    this.musicFilter.connect(this.reverbSend);

    // 干声鼓组不进混响，旋律和武器给每颗鼓让出约 80 ms 的空间。
    this.kit = ctx.createGain(); this.kit.gain.value = this.settings.music;
    this.kit.connect(this.master);
    this.band = ctx.createGain(); this.band.connect(this.musicBus);
    this.breakBus = ctx.createGain(); this.breakBus.connect(this.band);
    this.guitars = [-.49, .49].map(pan => {
      const seat = ctx.createStereoPanner();
      seat.pan.value = pan; seat.connect(this.breakBus); return seat;
    });
    this.saturation = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(3.6 * (i / 512 - 1)));
    // 分层：旋律与低音、伴奏、爬升乐句、低声部应答。
    this.layers = [0, 1, 2, 3].map((i) => {
      const g = ctx.createGain(); g.gain.value = i === 0 ? 1 : 0; g.connect(this.band); return g;
    });
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.settings.sfx;
    this.sfxBus.connect(this.master);
    this.stars = [-.54,.54].map(pan=>{
      const node=ctx.createStereoPanner();
      node.pan.value=pan; node.connect(this.sfxBus); return node;
    });
    const sfxVerb = ctx.createGain(); sfxVerb.gain.value = 0.25; this.sfxBus.connect(sfxVerb); sfxVerb.connect(this.reverbSend);
    // 武器音符单独一条总线，跟着音乐音量走
    this.weaponBus = ctx.createGain(); this.weaponBus.gain.value = 0.38;
    this.weaponBus.connect(this.band);
    this.seats = [-.46, .36, -.2, .52, 0].map(pan => {
      const seat = ctx.createStereoPanner();
      seat.pan.value = pan; seat.connect(this.weaponBus); return seat;
    });
    this._mix(this.intensity);

    const len = ctx.sampleRate * 1.5;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  _makeIR(seconds, decay) {
    const ctx = this.ctx; const rate = ctx.sampleRate; const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
      }
    }
    return buf;
  }

  async resume() {
    this.init();
    if (this.ctx.state !== 'running') await this.ctx.resume();
    if (!this.started) this.start();
  }

  start() {
    this.started = true;
    this.startTime = this.ctx.currentTime + 0.15;
    this.nextStep = 0;
    this._timer = setInterval(() => this._schedule(), 25);
    this._schedule();
  }

  // 以音频时钟为准的“歌曲时间”，已扣掉输出延迟，所以画面判定和耳朵听到的一致
  songTime() {
    if (!this.ctx || !this.started) return 0;
    const lat = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0);
    return this.ctx.currentTime - this.startTime - lat;
  }
  beatFloat() { return this.songTime() / this.beatDur; }
  stepTime(step) { return this.startTime + step * this.stepDur; }

  // 离最近一拍的偏差（秒，带符号）
  beatOffset() {
    const b = this.beatFloat();
    const nearest = Math.round(b);
    return (b - nearest) * this.beatDur;
  }

  // 只读取本帧的装备、拾取记录和系列。结算自动收取也会走这里。
  observe(game) {
    this.game = game;
    if (!game.run) return;
    const active = game.state === 'combat' || game.state === 'clear';
    if (this.lastRun !== game.run) {
      this.lastRun = game.run;
      this.elites = this.bosses = this.streak = 0; this.mainBoss = null;
      this.lastFire = new WeakMap();
    }
    const r = game.run;
    if (r.elites > this.elites) this.sfx('eliteDown');
    if (r.bosses > this.bosses) this.sfx('bossDown', { mini: !this.mainBoss || !!game.boss });
    this.elites = r.elites; this.bosses = r.bosses; this.mainBoss = game.boss;
    if (game.state === 'combat') {
      if (this.streak >= 2 && !r.streak) this.sfx('drop');
      for (const dr of game.drones || []) {
        if (dr.fireT > (this.lastFire.get(dr) || 0)) this.sfx('drone', { id: dr.id, right: dr.face > 0 });
        this.lastFire.set(dr, dr.fireT);
      }
    }
    this.streak = game.state === 'combat' ? r.streak : 0;
    if (this.loot !== game.run.loot) {
      this.loot = game.run.loot;
      this.heard = 0;
    }
    while (this.heard < this.loot.length) {
      const item = this.loot[this.heard++];
      if (active && item.tier === 3) this.sfx('legendary');
    }
    if (this.sets !== game.sets) {
      if (this.sets && (active || game.state === 'shop') && game.sets.some(set =>
        set.lv === SET_STEPS.length && !this.sets.some(old => old.tag === set.tag && old.lv === set.lv))) {
        this.sfx('complete');
      }
      this.sets = game.sets;
    }
  }

  setIntensity(level) {
    this.intensity = Math.max(0, Math.min(3, level));
    this._mix(this._depth());
  }

  _depth() {
    if (this.mode === 'boss') return 3;
    const g = this.game;
    if (g?.state !== 'combat') return this.intensity;
    const count = g.enemies.length + g.warnings.length;
    const left = LEVEL_BARS - g.levelBar;
    return Math.max(this.intensity, count >= 42 || left <= 5 ? 3 :
      count >= 15 || left <= 16 || g.bosses.length ? 2 : 1);
  }

  _mix(level) {
    this.depth = level;
    if (!this.ctx) return;
    const cafe = this.mode === 'cafe';
    const key = this.mode + level;
    if (this.volumeKey === key) return;
    this.volumeKey = key;
    const t = this.ctx.currentTime;
    this.layers.forEach((bus, i) => {
      const v = cafe ? [1, .87, 0, 0][i] : i <= level ? 1 : 0;
      bus.gain.setTargetAtTime(v, t, cafe ? .086 : .21);
    });
  }

  setMode(mode) {
    this.ending = null;
    if (mode !== 'boss') {
      this.bossStart = this.miniStart = Infinity;
      this.warningBeat = this.strikeBeat = -Infinity;
      if (mode === 'normal' && this.game?.state === 'arming') this.area = this.game.level.area;
      if (this.game?.state === 'idle') this.area = 'meadow';
    } else if (!Number.isFinite(this.bossStart)) {
      this.bossStart = Math.floor(Math.max(0, this.beatFloat()) / 4);
    }
    this.mode = mode;
    if (!this.ctx) return;
    this.musicFilter.frequency.setTargetAtTime(mode === 'cafe' ? 3200 : this.cutoff, this.ctx.currentTime, .21);
    this._mix(this._depth());
  }

  setPaused(p) {
    if (!this.ctx) return;
    this.musicFilter.frequency.setTargetAtTime(p ? 600 : (this.mode === 'cafe' ? 3200 : this.cutoff), this.ctx.currentTime, 0.15);
  }

  setVolumes(music, sfx) {
    this.settings.music = music; this.settings.sfx = sfx;
    if (!this.ctx) return;
    this.kit.gain.setTargetAtTime(music, this.ctx.currentTime, .05);
    this.musicBus.gain.setTargetAtTime(music, this.ctx.currentTime, 0.05);
    this.sfxBus.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
  }

  chordAt(step) {
    const bar = Math.floor(step / 16);
    if (bar >= this.bossStart) return BOSS_CHORDS[mod(bar - this.bossStart, 4)];
    return CHORDS[mod(bar - this.origin, 8)];
  }
  currentChord() { return this.chordAt(Math.max(0, Math.floor(this.songTime() / this.stepDur))); }

  _schedule() {
    const ahead = this.ctx.currentTime + 0.12;
    while (this.stepTime(this.nextStep) < ahead) {
      const s = this.nextStep; const t = this.stepTime(s);
      this._composeStep(s, t);
      this.nextSeat = 0;
      if (this.onStep) this.onStep(s, t);
      this.nextStep++;
    }
  }

  _composeStep(step, t) {
    const g = this.game;
    const bar = Math.floor(step / 16);
    if (this.ending) return this._playCoda(step, t);
    // onStep 提前约 100ms，首领还没创建。先排好变奏第一拍，不能等 banner 才换和弦。
    if (step % 16 === 0 && (g?.state === 'arming' || g?.state === 'combat')) {
      const next = g.levelBar + 1;
      if (g.state === 'arming') { this.origin = bar; this.area = g.level.area; }
      if (MINI_BARS.includes(next)) this.miniStart = bar;
      if (next === LEVEL_BARS && !g.boss) this.bossStart = bar;
    }
    const boss = bar >= this.bossStart;
    const mini = bar - this.miniStart;
    if (step % 4 === 0) {
      this._mix(boss ? 3 : Math.max(this._depth(), mini >= 0 && mini < 2 ? 2 : 0));
      warnOnBeat(this, step, t);
      // 毒伤按帧结算，合并成每拍一次的气泡声，避免按怪物数量叠响。
      if (g?.state === 'combat' && g.enemies.some(e => e.poisoned > 0 && e.tox > .05)) this.sfx('tox', {time:t, step});
    }
    arrange(this, step, t, Math.max(0, bar - (boss ? this.bossStart : this.origin)), boss, mini, !!g?.boss?.enraged);
    // 跟鼓组共用半拍网格。每次扫击只排一个轻音，不随分身数量叠加。
    if(g?.state==='combat' && g.starLink && step%2===0 &&
        g.starLink.t + t - this.ctx.currentTime < g.starLink.dur){
      this.sfx('link',{time:t,step});
    }
    if (g?.state === 'combat' || (g?.state === 'arming' && step % 16 === 0)) this._ensemble(g.weapons, step, t);
  }

  // 结算在下一格起奏。逐步调度，点跳过或返回时没有整段排好的尾奏残留。
  coda(win) {
    this.ending = { win, start: this.nextStep || 0 };
  }
  _playCoda(step, t) {
    const { win, start } = this.ending;
    const s = (step - start) % 64, bar = s >> 4, pos = s % 16;
    const notes = (win ? [[58, 62, 65, 69], [60, 64, 67, 72], [57, 62, 65, 69], [53, 60, 65, 69]]
      : [[50, 57, 60, 65], [46, 53, 58, 62], [48, 55, 60, 64], [53, 60, 65, 69]])[bar];
    const d = this.layers[0];
    if (pos === 0) this.strings(d, notes, t, this.barDur, .021);
    if (pos % 4 === 0) this.piano(d, notes[pos >> 2], t, this.beatDur * 1.7, .14);
    if (win && step - start < 64 && pos % 8 === 0) {
      this.flute(d, [69, 77, 76, 72, 74, 69, 65, 65][s >> 3], t, this.beatDur * 1.72, .115);
    }
  }

  // ---------- 乐器 ----------
  _tone(dest, id, midi, t, dur, vel, attack, decay, cents = 0) {
    const c = this.ctx, o = c.createOscillator(), gain = c.createGain();
    o.setPeriodicWave(this.waves[id]);
    o.frequency.setValueAtTime(midiHz(midi), t); o.detune.value = cents;
    const peak = t + attack, stop = t + Math.max(dur, attack + .02);
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.linearRampToValueAtTime(vel, peak);
    gain.gain.exponentialRampToValueAtTime(vel * decay, stop);
    gain.gain.exponentialRampToValueAtTime(.0001, stop + .092);
    o.connect(gain); gain.connect(dest); o.start(t); o.stop(stop + .1);
    return o;
  }
  duck(t, accent) {
    const g = this.band.gain;
    g.setValueAtTime(1, Math.max(0, t - .006));
    g.linearRampToValueAtTime(accent ? .4 : .57, t);
    g.linearRampToValueAtTime(1, t + .093);
  }

  drive(dest, n, t, dur, vel, detune) {
    const c = this.ctx, clip = c.createWaveShaper(), lp = c.createBiquadFilter();
    clip.curve = this.saturation;
    lp.frequency.setValueAtTime(2950, t);
    lp.frequency.exponentialRampToValueAtTime(dur < .26 ? 620 : 1380, t + dur);
    const out = c.createGain();
    out.gain.setValueAtTime(.0001, t);
    out.gain.linearRampToValueAtTime(vel, t + .012);
    out.gain.exponentialRampToValueAtTime(vel * .63, t + dur * .8);
    out.gain.exponentialRampToValueAtTime(.0001, t + dur + .029);
    clip.connect(lp); lp.connect(out); out.connect(dest);
    this._tone(clip, 'amp', n, t, dur, .81, .005, .43, detune);
  }

  guitar(dest, n, t, dur, vel) {
    const o = this._tone(dest, 'guitar', n, t, dur, vel, .003, .047);
    o.detune.setValueAtTime(11, t); o.detune.exponentialRampToValueAtTime(.2, t + .084);
    this._noiseHit(dest, t, 'bandpass', 2180, 1.7, vel * .45, .045);
  }
  accordion(dest, n, t, dur, vel) {
    // 两片簧舌略微失谐，形成手风琴的波动。
    for (const detune of [-7, 8]) this._tone(dest, 'reed', n, t, dur, vel * .66, .036, .78, detune);
  }
  synth(dest, n, t, dur, vel) {
    const lp = this.ctx.createBiquadFilter();
    lp.Q.value = 1.7;
    lp.frequency.setValueAtTime(Math.min(6500, midiHz(n) * 9), t);
    lp.frequency.exponentialRampToValueAtTime(midiHz(n) * 1.38, t + dur);
    lp.connect(dest);
    this._tone(lp, 'synth', n, t, dur, vel, .009, .39);
  }
  chip(dest, n, t, dur, vel) { this._tone(dest, 'chip', n, t, dur, vel, .003, .57); }
  upright(dest, n, t, dur, vel) { this._tone(dest, 'upright', n - 12, t, dur, vel, .012, .16); }
  brush(dest, t, vel) { this._noiseHit(dest, t, 'bandpass', 3900, .68, vel, .284); }
  _env(g, t, a, peak, dur, rel = 0.1) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0.0001, t + Math.max(a, dur), rel);
  }

  piano(dest, midi, t, dur, vel) {
    const c = this.ctx; const f = midiHz(midi);
    const g = c.createGain(); const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 1.2);
    const o1 = c.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2.001;
    const g2 = c.createGain(); g2.gain.value = 0.25;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vel * 0.35, t + Math.min(dur, 0.25));
    g.gain.setTargetAtTime(0.0001, t + dur, 0.25);
    const end = t + dur + 1.4;
    o1.start(t); o2.start(t); o1.stop(end); o2.stop(end);
  }

  flute(dest, midi, t, dur, vel) {
    const c = this.ctx; const f = midiHz(midi);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f;
    const g2 = c.createGain(); g2.gain.value = 0.3;
    const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
    const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.35);
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const g = c.createGain();
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
    this._env(g, t, 0.06, vel, dur * 0.92, 0.08);
    // 气声
    const n = c.createBufferSource(); n.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2;
    const ng = c.createGain(); this._env(ng, t, 0.03, vel * 0.18, 0.08, 0.05);
    n.connect(bp); bp.connect(ng); ng.connect(dest);
    const end = t + dur + 0.6;
    o.start(t); o2.start(t); lfo.start(t); n.start(t);
    o.stop(end); o2.stop(end); lfo.stop(end); n.stop(t + 0.4);
  }

  strings(dest, notes, t, dur, vel) {
    const c = this.ctx;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700;
    const g = c.createGain(); g.connect(dest); lp.connect(g);
    this._env(g, t, 0.45, vel, dur - 0.3, 0.35);
    const end = t + dur + 1.5;
    for (const m of notes) {
      for (const det of [-6, 6]) {
        const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = midiHz(m); o.detune.value = det;
        o.connect(lp); o.start(t); o.stop(end);
      }
    }
  }

  bass(dest, midi, t, dur, vel) {
    const c = this.ctx; const f = midiHz(midi);
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const s = c.createOscillator(); s.type = 'sine'; s.frequency.value = f / 2;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const g = c.createGain(); const gs = c.createGain(); gs.gain.value = 0.6;
    o.connect(lp); s.connect(gs); gs.connect(lp); lp.connect(g); g.connect(dest);
    this._env(g, t, 0.01, vel, dur, 0.06);
    o.start(t); s.start(t); o.stop(t + dur + 0.4); s.stop(t + dur + 0.4);
  }

  arp(dest, midi, t, dur, vel) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = midiHz(midi);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 6;
    lp.frequency.setValueAtTime(3600, t); lp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = c.createGain(); o.connect(lp); lp.connect(g); g.connect(dest);
    this._env(g, t, 0.003, vel, dur * 0.5, 0.04);
    o.start(t); o.stop(t + dur + 0.3);
  }

  _noiseHit(dest, t, type, freq, q, vel, dur) {
    const c = this.ctx;
    const n = c.createBufferSource(); n.buffer = this.noise;
    n.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); n.connect(f); f.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.start(t, Math.random()); n.stop(t + dur + 0.02);
  }

  kick(dest, t, vel) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(195, t);
    o.frequency.exponentialRampToValueAtTime(69, t + .028);
    o.frequency.exponentialRampToValueAtTime(44, t + .185);
    const g = c.createGain(); o.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(vel * .48, t + .074);
    g.gain.exponentialRampToValueAtTime(.0001, t + .255);
    o.start(t); o.stop(t + .26);
    this._noiseHit(dest, t, 'bandpass', 2700, .74, vel * .6, .049);
    this._tone(dest, 'upright', 44, t, .097, vel * .29, .002, .039);
  }
  snare(dest, t, vel) {
    this._noiseHit(dest, t, 'bandpass', 2130, .67, vel * 1.2, .26);
    this._noiseHit(dest, t, 'highpass', 4600, .79, vel * .48, .195);
    const o = this._tone(dest, 'upright', 59, t, .105, vel * .73, .001, .022);
    o.frequency.exponentialRampToValueAtTime(174, t + .046);
  }
  hat(dest, t, vel) { this._noiseHit(dest, t, 'highpass', 8000, 0.7, vel, 0.035); }
  shaker(dest, t, vel) { this._noiseHit(dest, t, 'bandpass', 5200, 1.2, vel, 0.07); }
  tom(dest, t, freq, vel) {
    const c = this.ctx; const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.2);
    const g = c.createGain(); o.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.start(t); o.stop(t + 0.3);
  }

  bell(dest, midi, t, dur, vel, ratio = 3.5) {
    const c = this.ctx; const f = midiHz(midi);
    const car = c.createOscillator(); car.type = 'sine'; car.frequency.value = f;
    const mod = c.createOscillator(); mod.type = 'sine'; mod.frequency.value = f * ratio;
    const mg = c.createGain(); mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
    mod.connect(mg); mg.connect(car.frequency);
    const g = c.createGain(); car.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }

  marimba(dest, midi, t, vel) {
    const c = this.ctx; const f = midiHz(midi);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 4;
    const g = c.createGain(); const g2 = c.createGain(); g2.gain.value = 0.15;
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.start(t); o2.start(t); o.stop(t + 0.55); o2.stop(t + 0.55);
  }

  // ---------- 武器音符：落在和弦内 ----------
  // 玩法的单步主旋律最多给出四个音符。其余乐器轮流在后排轻奏，
  // 保留物品原本的节奏与和弦，限制同一格的额外复音数。
  _ensemble(weapons, step, t) {
    if (weapons.length < 3) return;
    if (step % 4 === 2 && !this.game?.chart) this.brush(this.weaponBus, t, .049);
    if (weapons.length < 5) return;
    let count = 0;
    const rest = [];
    for (const [i, w] of weapons.entries()) {
      if (!w.pattern[step % 16] || (w.def.every2Bars && (step >> 4) % 2)) continue;
      if (++count > 4) rest.push(i);
    }
    for (let j = 0; j < Math.min(2, rest.length); j++) {
      const i = rest[(j + (step >> 2)) % rest.length], w = weapons[i];
      this._voice(w.def.voice, step, t + .013 * (j + 1), w.def.tone + i, w.tier >= 2 ? 1 : 0, .57, w, i);
    }
  }

  weaponNote(voice, step, t, toneIdx = 0, octave = 0, vel = 1) {
    if (!this.ctx || vel <= 0) return;
    const weapons = this.game?.weapons || [];
    // 保留原六参数。主声部传 tone + 背包序号，回响再加 2，完美追奏传 tone + 4。
    // 同音色的同度音按背包顺序配对，避免两把武器都套用第一把的品阶。
    const i = weapons.findIndex((w, index) => {
      if (w.def.voice !== voice) return false;
      if (vel === .7) return w.type === 'turret';
      if (vel === .8) return w.def.tone + 4 === toneIdx && (w.onPerfect || this.game.stats.perfectVolley);
      if ((w.tier >= 2 ? 1 : 0) !== octave) return false;
      if (vel === .6) return w.echo && w.def.tone + index + 2 === toneIdx;
      return index >= (this.nextSeat || 0) && w.def.tone + index === toneIdx && w.pattern[step % 16] &&
        (!w.def.every2Bars || (step >> 4) % 2 === 0);
    });
    if (i >= 0 && vel === 1) this.nextSeat = i + 1;
    this._voice(voice, step, t, toneIdx, octave, vel, weapons[i], Math.max(i, 0));
  }

  _voice(voice, step, t, toneIdx, octave, vel, weapon, seat) {
    const chord = this.chordAt(step), degree = mod(toneIdx, 4);
    const n = chord.notes[degree] + 12 * octave;
    const d = this.seats[seat % this.seats.length];
    const evolved = weapon?.def.evolved;
    if (weapon?.tier === 3 || evolved) {
      const upper = chord.notes[(degree + 2) % 4] + 12;
      this.chip(d, upper, t + .019, .102, .052 * vel);
      if (evolved) {
        const response = chord.notes[(degree + 1) % 4] + 12;
        this.bell(d, response, t + this.stepDur * .49, .432, .061 * vel, 2);
        this._tone(d, 'synth', n - 12, t, .245, .068 * vel, .009, .21, -5);
      }
    }
    switch (voice) {
      case 'bell': this.bell(d, n + 12, t, .5, .099 * vel, 3.5); break;
      case 'glass': this.bell(d, n + 12, t, .47, .081 * vel, 5); break;
      case 'pluck': this.arp(d, n + 12, t, .164, .079 * vel); break;
      case 'marimba': this.marimba(d, n, t, .169 * vel); break;
      case 'low': this.bell(d, n - 12, t, .85, .14 * vel, 1.5); this.bass(d, chord.bass, t, .24, .105 * vel); break;
      case 'laser': this.arp(d, n + 12, t, .2, .069 * vel); this.arp(d, n, t + .021, .22, .066 * vel); break;
    }
  }

  // ---------- 音效 ----------
  sfx(name, opt = {}) {
    if (!this.ctx || (this.ctx.state !== 'running' && !this.ctx.startRendering)) return;
    let t = opt.time ?? this.ctx.currentTime + 0.005;
    if (name === 'buy' && this.game?.state === 'combat' &&
        (this.game.run.loot.at(-1)?.tier === 3 || t - this.lastSound.evolve < .07 || t - this.lastSound.merge < .07)) return;
    if (name === 'legendary' && t - this.lastSound.chest < .08) t += .32;
    if (cooldowns[name]) {
      const key = name === 'drone' ? name + opt.id : name;
      if (t - (this.lastSound[key] ?? -Infinity) < cooldowns[name]) return;
      this.lastSound[key] = t;
    }
    const d = this.sfxBus;
    const chord = opt.step==null ? this.currentChord() : this.chordAt(opt.step);
    switch (name) {
      case 'hit':
        this._noiseHit(d, t, 'bandpass', 2450 + Math.random() * 700, 1.4, .121, .088);
        this._tone(d, 'guitar', 65, t, .041, .066, .001, .04);
        break;
      case 'crit':
        this._noiseHit(d, t, 'highpass', 3400, .72, .184, .134);
        this._tone(d, 'amp', 80, t, .084, .123, .002, .061).frequency.exponentialRampToValueAtTime(188, t + .068);
        this.bell(d, chord.notes[1] + 24, t + .017, .216, .088, 3);
        break;
      case 'chill':
        [1, 2].forEach((j, i) => this.bell(this.stars[i], chord.notes[j] + 24, t + i * .033, .26, .074, 5.02));
        this._noiseHit(d, t, 'highpass', 5300, .84, .071, .34);
        break;
      case 'tox':
        for (const i of [0, 1]) {
          const at = t + i * .074;
          this._tone(d, 'synth', 59 + 5*i, at, .085, .063, .009, .012).frequency.exponentialRampToValueAtTime(623 + i*163, at + .067);
        }
        break;
      case 'drone': {
        const n = {roomba:73, uav:83, robodog:65}[opt.id];
        const p = this.stars[+opt.right];
        this._tone(p, 'chip', n, t, .085, .067, .002, .065).frequency.exponentialRampToValueAtTime(midiHz(n-19), t+.077);
        if (opt.id === 'robodog') this._noiseHit(p, t, 'bandpass', 840, 1.2, .16, .154);
        break;
      }
      case 'eliteDown':
      case 'bossDown': {
        const big = name === 'bossDown';
        const dur = !big ? .24 : opt.mini ? .42 : .72;
        this._tone(d, 'amp', 58, t, dur, .18, .008, .035).frequency.exponentialRampToValueAtTime(51, t + dur);
        this._noiseHit(d, t, 'bandpass', 1010, .86, .21, dur);
        chord.notes.slice(0, big ? 4 : 2).forEach((n,i) => this.bell(d,n+12,t+.045+i*.066,dur+.21,.099,2.01));
        break;
      }
      case 'trade':
        this.marimba(this.stars[0], 72, t, .224);
        this.marimba(this.stars[1], 65, t + .055, .22);
        this.bell(d, 81, t + .093, .26, .067, 2);
        break;
      case 'armor':
        this._noiseHit(d, t, 'bandpass', 3400, 2.7, .13, .04);
        this.bell(d, 89, t, .176, .085, 3.71);
        this.bell(d, 96, t + .004, .113, .043, 1.43);
        break;
      case 'shatter':
        this._noiseHit(d, t, 'highpass', 4400, .7, .14, .32);
        [24, 19, 12].forEach((n, i) => this.bell(d, chord.notes[1] + n, t + i * .039, .38, .09, 4.12));
        break;
      case 'drop': {
        // 已预排的长音也会短暂退场，底鼓和军鼓不会被一起切掉。
        const v = this.breakBus.gain;
        v.cancelScheduledValues(t);
        v.setTargetAtTime(.035, t, .009);
        v.setTargetAtTime(1, t + this.beatDur * .76, .066);
        this.marimba(d, chord.notes[2], t, .105);
        this.marimba(d, chord.notes[0] - 5, t + .056, .084);
        break;
      }
      case 'die': {
        const pent = [0, 2, 4, 7, 9];
        const base = 77 + pent[(opt.combo || 0) % 5] + 12 * Math.floor(((opt.combo || 0) % 10) / 5);
        this.bell(d, base, t, .28, .073, 2);
        this._noiseHit(d, t, 'bandpass', 900, 1.5, 0.08, 0.12);
        break;
      }
      case 'pickup': this.bell(d, 84 + (opt.pitch || 0), t, 0.18, 0.03, 4); break;
      case 'warning':
        this.marimba(d, 83, t, .229);
        this.marimba(d, 88, t + this.stepDur * .81, .168);
        break;
      case 'strike':
        this._tone(d, 'reed', 76, t, .146, .083, .014, .077).frequency.exponentialRampToValueAtTime(334, t + .13);
        break;
      case 'hurt': {
        const c = this.ctx; const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.25);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        const g = c.createGain(); o.connect(lp); lp.connect(g); g.connect(d);
        g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.start(t); o.stop(t + 0.32);
        this._noiseHit(d, t, 'lowpass', 600, 1, 0.3, 0.2);
        break;
      }
      case 'perfect': {
        // 密集十六分时收短回音，下一颗鼓点仍有清晰的起音。
        const fast = t - this.lastSound.perfect < this.beatDur * .72;
        this.lastSound.perfect = t;
        if (fast || this.game?.chartLevelFor?.() >= 4) {
          this.bell(d, chord.notes[2] + 12, t, .205, .082, 2);
          break;
        }
        this.marimba(d, chord.notes[0] + 12, t, .086);
        this.bell(d, chord.notes[2] + 12, t, .39, .079, 2);
        this.bell(d, chord.notes[0] + 24, t + .047, .35, .049, 3);
        this._noiseHit(d, t, 'highpass', 6000, 0.5, 0.12, 0.25);
        break;
      }
      case 'dash': this._noiseHit(d, t, 'bandpass', 1200, 0.7, 0.12, 0.18); break;
      case 'swap': {
        // 低音留在起点，高音从落点回答。完美换位再补一个明亮的八度。
        const side=opt.right?1:0;
        this.bell(this.stars[1-side],chord.notes[0]+12,t,.24,.10,2.01);
        this.bell(this.stars[side],chord.notes[2]+12,t+.055,.32,.11,2.01);
        if(opt.perfect)this.bell(d,chord.notes[0]+24,t+.105,.51,.061,3);
        break;
      }
      case 'link': {
        const i=opt.step/2%4;
        this.bell(this.stars[i%2],chord.notes[[0,2,1,3][i]]+12,t,.21,.049,2.01);
        break;
      }
      case 'buy': [0, 4, 7].forEach((s, i) => this.bell(d, 79 + s, t + i * 0.05, 0.3, 0.05, 2)); break;
      case 'place': this.marimba(d, 60 + (opt.pitch || 0), t, 0.18); break;
      case 'upgrade':
        this.marimba(d, 65, t, .213);
        this.synth(d, 60, t, .206, .117);
        this.bell(d, 84, t + .203, .47, .08, 2);
        [72, 77, 81, 84].slice(0, 1 + (opt.tier || 0)).forEach((n, i) =>
          this.bell(d, n, t + .065 * (i + 1), .61, .091, 2));
        break;
      case 'fusion':
        // 三声木琴对应三枚素材。汇合后留 55ms 空隙，再敲出升阶和弦。
        [65,69,72].forEach((n,i)=>this.marimba(d,n,t+i*.098,.153));
        this._noiseHit(d,t+.395,'highpass',5400,.52,.092,.105);
        this.bass(d,53,t+.4,.155,.126);
        [77,81,84].forEach((n,i)=>this.bell(d,n,t+.46+i*.044,.72,.089,2));
        break;
      case 'merge':
        [65, 69, 72].forEach((n, i) => this.marimba(d, n, t + i * .058, .224));
        this.bell(d, 77, t + .18, .49, .12, 2);
        break;
      case 'evolve': {
        const sweep = this._tone(d, 'synth', 53, t, .317, .14, .21, .24);
        sweep.frequency.exponentialRampToValueAtTime(midiHz(77), t + .293);
        // 和背包中连线抵达、图标展开的 294ms 同步。
        [65, 72, 77, 81, 84].forEach((n, i) => this.bell(d, n, t + .294 + i * .045, 1.24, .106, 2));
        this.bass(d, 53, t + .294, .19, .19);
        break;
      }
      case 'complete':
        [65, 69, 72, 77, 81, 84].forEach((n, i) => this.accordion(d, n, t + i * .079, .33, .095));
        this.bass(d, 53, t, .37, .18);
        break;
      case 'chest':
        this._noiseHit(d, t, 'bandpass', 1350, 2, .29, .094);
        this.marimba(d, 50, t + .07, .299);
        [72, 79, 84].forEach((n, i) => this.bell(d, n, t + .143 + i * .067, .63, .099, 4));
        break;
      case 'legendary':
        [81, 88, 93, 88].forEach((n, i) => this.bell(d, n, t + .054 * i, .88, .094, 2));
        this._noiseHit(d, t, 'highpass', 6100, .7, .082, .58);
        break;
      case 'synergy': {
        const tier = this.game?.state === 'combat' ? this.game.run.resonance : 0;
        if (!tier) {
          [0, 7, 12, 19].forEach((s, i) => this.bell(d, 65 + s, t + i * .07, .8, .06, 1.5));
          break;
        }
        // 升档亮音沿当前和弦上行，商店合鸣仍用原动机。
        const top = tier >= 5 ? 5 : tier >= 3 ? 4 : 3;
        for (let i = 0; i < top; i++) {
          const n = chord.notes[i % 4] + (i >= 4 ? 24 : 12);
          this.bell(d, n, t + i * .043, .46, .081 + tier * .004, 2);
        }
        this.synth(d, chord.notes[0], t, .27, .112);
        break;
      }
      case 'hype': {
        // 连击里程碑：沿当前和弦一路冲上去，等级越高越长、越厚
        const lv = opt.tier || 0;
        for (let i = 0; i < 4 + lv * 2; i++) this.bell(d, chord.notes[i % 4] + 12 * Math.min(2, 1 + Math.floor(i / 4)), t + i * .045, .6 + lv * .15, .075, 2);
        this.bass(d, chord.bass, t, .25 + lv * .08, .13 + lv * .02);
        this._noiseHit(d, t, 'highpass', 5200, .6, .05 + lv * .014, .16 + lv * .16);
        if (lv >= 2) chord.notes.forEach((n) => this.synth(d, n, t + .04, .5 + lv * .12, .07));
        break;
      }
      case 'deny': this.bell(d, 50, t, 0.25, 0.08, 1.01); break;
      case 'click': this.marimba(d, 84, t, 0.06); break;
      case 'heal': this.bell(d, 84 + (opt.pitch || 0), t, 0.4, 0.03, 2); break;
      case 'spawn': this._noiseHit(d, t, 'bandpass', 300 + Math.random() * 300, 6, 0.04, 0.12); break;
      case 'wave': [0, 4, 7, 11, 14].forEach((s, i) => this.bell(d, 65 + s, t + i * 0.09, 1.0, 0.06, 2)); break;
      case 'clear': this.setMode('normal'); [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => this.bell(d, 72 + s, t + i * 0.08, 0.6, 0.05, 2)); break;
      case 'skill': {
        if(this.game?.charId==='whale'){
          const puff=this._tone(d,'synth',50,t,.31,.18,.014,.174);
          puff.frequency.exponentialRampToValueAtTime(midiHz(77),t+.16);
          [65,69,72,77].forEach((n,i)=>this.marimba(d,n,t+.053*i,.182));
          this._noiseHit(d,t+.09,'highpass',4700,.68,.07,.31);
          break;
        }
        const root = {whale:43, claude:55, gpt:50, gemini:62}[this.game?.charId] || 50;
        const sweep = this._tone(d, 'amp', root, t, .47, .163, .061, .033);
        sweep.frequency.exponentialRampToValueAtTime(midiHz(root + 19), t + .135);
        sweep.frequency.exponentialRampToValueAtTime(midiHz(root - 5), t + .44);
        this.bass(d, chord.bass, t + .082, .218, .196);
        if(this.game?.charId==='gemini'){
          this._noiseHit(d,t,'highpass',4800,.62,.084,.34);
          for(let i=0;i<4;i++){
            const at=t+i*this.stepDur/2;
            this.bell(this.stars[0],chord.notes[i]+12,at,.74,.083,2.01);
            this.bell(this.stars[1],chord.notes[3-i]+24,at,.58,.052,2.01);
          }
          break;
        }
        this._noiseHit(d, t, 'lowpass', 900, 1, 0.3, 0.6);
        chord.notes.forEach((n, i) => this.bell(d, n + 12, t + i * 0.04, 1.2, 0.06, 1.5));
        break;
      }
      case 'shield': this.bell(d, 88, t, 0.4, 0.05, 6); break;
      case 'boss': {
        // The cut and rice burst reuse the boss event in the simulation.
        if (this.game?.slashes?.some(s=>s.t===0)) {
          this._noiseHit(d,t,'highpass',4400,.82,.24,.095);
          this._noiseHit(d,t+.032,'bandpass',1250,.84,.17,.23);
          this._tone(d,'amp',89,t,.12,.101,.002,.055).frequency.exponentialRampToValueAtTime(151,t+.093);
          this.bell(d,chord.notes[2]+24,t+.036,.63,.078,2.73);
          break;
        }
        if (this.game?.onigiri?.some(o=>o.done)) {
          this._noiseHit(d,t,'bandpass',1500,.77,.162,.18);
          this.bass(d,chord.bass,t,.165,.183);
          [72,77,81,86].forEach((n,i)=>this.marimba(d,n,t+.042*i,.145-i*.022));
          break;
        }
        const c = this.ctx;
        for (let i = 0; i < 3; i++) {
          const o = c.createOscillator(); o.type = 'square';
          o.frequency.setValueAtTime(55 * (i + 1), t); o.frequency.linearRampToValueAtTime(40 * (i + 1), t + 1.2);
          const g = c.createGain(); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
          o.connect(lp); lp.connect(g); g.connect(d);
          g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
          o.start(t); o.stop(t + 1.5);
        }
        break;
      }
      case 'enemyShot': this.arp(d, 86 + Math.floor(Math.random() * 3), t, 0.06, 0.025); break;
    }
  }
}

export const music = new Music();
