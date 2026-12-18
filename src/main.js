import './style.css';
import { checkFollow, FREE_CHARS } from './platform/bili.js';
import { followDialog } from './ui/follow.js';
import { setupTouch } from './ui/touch.js';
import { howTo } from './ui/howto.js';
import './ui/art.css';
import './ui/polish.css';
import { World } from './render/world.js';
import { BillboardBatch, GroundDecals } from './render/billboards.js';
import { loadCreatures, makeEnemyAtlas, makeFxAtlas } from './render/atlas.js';
import { music } from './audio/music.js';
import { Game } from './game/game.js';
import { Grid, newItem } from './game/backpack.js';
import { CHARACTERS } from './game/data.js';
import { LEVELS, STASH_SIZE, bagSize } from './game/levels.js';
import { ITEMS, slotsOf } from './game/items.js';
import { Save } from './game/save.js';
import { Hud } from './ui/hud.js';
import { Shop } from './ui/shop.js';
import { Screens } from './ui/screens.js';
import { pickDifficulty } from './ui/difficulty.js';

const save = new Save();
const saveReady = save.init(); // B站 Toy 里换成当前账号的云存档
const world = new World(document.getElementById('stage'));
await loadCreatures();
const enemyAtlas = makeEnemyAtlas();
const fxAtlas = makeFxAtlas();

const batches = {
  decals: new GroundDecals(400),
  enemies: new BillboardBatch({ ...enemyAtlas, capacity: 600, anchorBottom: true }),
  fxNormal: new BillboardBatch({ ...fxAtlas, capacity: 6000, alphaCut: 0.08, depthWrite: false, renderOrder: 2 }),
  fxAdd: new BillboardBatch({ ...fxAtlas, capacity: 3000, additive: true, renderOrder: 3 }),
};
for (const b of Object.values(batches)) world.scene.add(b.mesh);

const hud = new Hud(document.getElementById('hud'), music);
const game = new Game({ world, music, batches, hud, save });
// 只有实际交换成功才会收到此钩子。画面另读 game.swaps 的位置和计时。
world.art.swap = (x1,z1,x2,z2,perfect) => music.sfx('swap', { right: x2===x1 ? z2>z1 : x2>x1, perfect });
world.art.onRelease = perfect => game.hitStop(perfect ? .105 : .073);
world.art.onHit = (critical, info) => {
  if (info?.armorHit >= .5) music.sfx('armor');
  if (critical) music.sfx('crit');
  else if (!(info?.armorHit >= .5)) music.sfx('hit');
  if (critical && !reducedMotion.matches) world.shake = Math.max(world.shake, .142);
};
hud.connect(game);
music.observe(game);
const shop = new Shop(document.getElementById('shop'), { game, music, onNext: () => nextWave() });
const screens = new Screens(document.getElementById('screens'), { save, music, enemyAtlas });
await saveReady;
music.setVolumes(save.data.settings.music, save.data.settings.sfx);

let mode = 'title'; // title | play | shop | pause | result
let paused = false;

function toTitle() {
  mode = 'title'; game.state = 'idle'; game.player = null;
  hud.show(false); shop.hide(); hud.setBoss(null);
  music.setMode('normal'); music.setIntensity(0);
  screens.title();
}

function startRun(charId, diff = save.data.lastDiff || 'normal') {
  const char = CHARACTERS[charId];
  const meta = save.data.upgrades;
  void meta;
  const [bw, bh] = bagSize(0, charId);
  const bag = new Grid(bw, bh);
  const stash = new Grid(STASH_SIZE[0], STASH_SIZE[1]);
  for (const id of char.start) bag.autoPlace(newItem(id));
  game.flowers = [];
  shop.offers = [];
  game.newRun(charId, bag, stash, diff);
  screens.hide(); hud.show(true); hud.clearFloats();
  mode = 'play';
  game.startLevel();
}

function nextWave() {
  shop.hide();
  game.run.levelIdx++;
  game.growBag();
  game.recompute();
  game.player.hp = Math.min(game.stats.maxHp, game.player.hp + Math.ceil(game.stats.maxHp * 0.35)); // 下午茶回一点血
  game.resetField();
  mode = 'play';
  music.setMode('normal');
  game.startLevel();
}

game.onWaveDone = (victory) => {
  if (victory) return finish(true);
  mode = 'shop';
  music.setMode('cafe');
  shop.show();
  // 鲸鱼娘打完第一关：邀请关注（每次打开页面最多弹一次，已关注不弹）
  if (game.charId === 'whale' && game.run.levelsCleared === 1 && !followAsked) {
    followAsked = true;
    checkFollow().then((r) => { if (!r.following) followDialog({ kind: 'thanks' }); });
  }
};
let followAsked = false;
game.onDefeat = () => setTimeout(() => finish(false), 1200);

function finish(win) {
  const r = game.run;
  if (game.state === 'combat' || game.state === 'arming' || game.state === 'clear') game.state = 'over'; // 放弃或结束后不再更新战斗、不再计拍
  const seeds = r.levelsCleared * 2 + (win ? 20 : 0) + Math.floor(r.kills / 120);
  const d = save.data;
  d.seeds += seeds; d.runs++; d.bestWave = Math.max(d.bestWave, r.levelsCleared); if (win) d.wins++;
  d.diffWins ||= {}; if (win) d.diffWins[r.diff] = (d.diffWins[r.diff] || 0) + 1;
  d.diffBest ||= {}; d.diffBest[r.diff] = Math.max(d.diffBest[r.diff] || 0, r.levelsCleared);
  save.flush();
  mode = 'result'; hud.show(false); shop.hide(); hud.setBoss(null);
  music.setMode('normal'); music.setIntensity(0);
  screens.result(win, r, seeds, game.charId);
}

function setPaused(p) {
  if (mode !== 'play' || game.state === 'dead') return;
  paused = p; game.paused = p;
  music.setPaused(p);
  if (p) { music.ctx.suspend(); screens.pause(); } else { music.ctx.resume(); screens.hide(); }
}

screens.on('start', async () => {
  await music.resume();
  // 第一次玩先看一眼操作说明
  if (!save.data.howtoSeen) { await howTo(); save.data.howtoSeen = true; save.flush(); }
  screens.charSelect();
});
screens.on('howto', () => howTo());
screens.on('pick', async (id) => {
  // B站 Toy：除鲸鱼娘外，关注作者才能玩
  if (!FREE_CHARS.has(id) && !(await checkFollow()).following) {
    if (!(await followDialog({ kind: 'unlock', charName: CHARACTERS[id]?.name || '' }))) return;
  }
  const diff = await pickDifficulty(save, music); if (diff) startRun(id, diff);
});
screens.on('back', () => toTitle());
screens.on('bestiary', async () => { await music.resume(); screens.bestiary(); });
screens.on('growth', async () => { await music.resume(); screens.growth(); });
screens.on('resume', () => setPaused(false));
screens.on('quit', () => { paused = false; game.paused = false; music.ctx.resume(); music.setPaused(false); finish(false); });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') setPaused(!paused);
});
setupTouch({ game, isPlaying: () => mode === 'play', onPause: () => setPaused(true) });
// 失焦自动暂停
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !paused) setPaused(true); });

// 标题画面也能听到音乐：第一次点击任意处开启声音
window.addEventListener('pointerdown', () => music.resume(), { once: true });

// ---------------- 主循环 ----------------
let last = performance.now();
const t0 = last;
const titleCam = { x: 0, z: 0 };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = (now - last) / 1000;
  const dt = Math.min(0.05, elapsed); last = now;
  const t = (now - t0) / 1000;
  if (!paused) game.update(dt);
  music.observe(game);
  // 全屏原画盖住场地时暂停场景绘制。
  if (mode === 'title' || mode === 'shop' || mode === 'result' || screens.stage) { save.tick(); return; }
  if (!paused && game.state === 'combat') world.sampleFrame(elapsed);

  const bf = music.started ? music.beatFloat() : t * music.bpm / 60;
  const phase = ((bf % 1) + 1) % 1;
  const down = Math.floor(bf) % 4 === 0;
  const pulseAmt = save.data.settings.pulse * (reducedMotion.matches ? .2 : 1);
  const lastNote = game.state === 'combat' && game.chart.notes.findLast(n => n.t <= bf * music.beatDur);
  const beat = pulseAmt * (lastNote
    ? Math.exp((lastNote.t - bf * music.beatDur) * 10) * (lastNote.type === 'a' ? 1 : .5)
    : Math.exp(-phase * 6) * (down ? 1 : .5));

  let player = game.player;
  let follow = null;
  if (!player || mode === 'title' || mode === 'result') {
    titleCam.x = Math.sin(t * 0.07) * 9; titleCam.z = Math.cos(t * 0.05) * 6;
    follow = titleCam;
  }
  const hurt = player && player.hurtT > 0 ? player.hurtT * 2 : 0;
  const restore = game.run && mode !== 'title' ? game.run.restore : 0.85;
  world.update(dt, t, { beat, beatFloat: bf, motion: pulseAmt, perfects: game.run?.perfects || 0,
    restore, player: player || titleCam, follow, hurt, glitch: game.boss ? 0.3 + (1 - game.boss.hp / game.boss.maxHp) * 0.3 : 0 });
  game.draw(t, phase, paused ? 0 : dt);
  if (mode === 'play' && player) hud.update(game, bf, dt);
  world.render();
  save.tick();
}
requestAnimationFrame(frame);
toTitle();
document.getElementById('loading').remove();

// 调试用
window.__game = { game, music, world, save, LEVELS, ITEMS, slotsOf, startRun, shop };
