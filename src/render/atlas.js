// 手绘怪物和实时绘制的战斗特效合并到原有图集，保留精灵批次使用的帧编号。
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

let noise;
export async function loadCreatures() {
  noise = new Image();
  noise.src = 'art/noise.webp';
  await noise.decode();
}
function creature(g,i,size) {
  const w = noise.width / 4;
  g.drawImage(noise,(i%4)*w,Math.floor(i/4)*w,w,w,0,0,size,size);
}

function neon(g, color, blur = 10) { g.shadowColor = color; g.shadowBlur = blur; }
function noNeon(g) { g.shadowBlur = 0; }

// ---------- 怪物 ----------
const C = 128;
function drawTurret(g, f, gpt) {
  g.save(); g.translate(64, 110);
  // 画出来的炮台：蜡笔线条感
  const col = gpt ? '#7fc8b8' : '#ffb35c';
  g.fillStyle = gpt ? '#eafff9' : '#fff3df'; g.strokeStyle = col; g.lineWidth = 4; g.lineJoin = 'round';
  g.beginPath(); g.roundRect(-30, -40, 60, 40, 8); g.fill(); g.stroke();
  g.beginPath(); g.arc(0, -46, 20, Math.PI, 0); g.fill(); g.stroke();
  g.lineWidth = 7; g.beginPath(); g.moveTo(0, -52); g.lineTo(f ? 34 : 30, f ? -72 : -76); g.stroke();
  g.fillStyle = gpt ? '#ff9bd2' : '#6fb8ff';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-16 + i * 16, -20, 5, 0, Math.PI * 2); g.fill(); }
  if (gpt) { g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('★', 0, -42); }
  g.restore();
}
function drawFrozen(g) {
  // 分镜框：定格时盖在怪物身上
  g.save(); g.strokeStyle = 'rgba(255,250,230,0.95)'; g.lineWidth = 5; g.setLineDash([12, 8]);
  g.strokeRect(10, 14, 108, 100); g.setLineDash([]);
  g.fillStyle = 'rgba(190,220,255,0.28)'; g.fillRect(10, 14, 108, 100);
  g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText('II', 16, 32);
  g.restore();
}
function drawHelperClone(g) {
  // 录像分身的胶片框
  g.save(); g.strokeStyle = 'rgba(40,40,60,0.85)'; g.lineWidth = 8; g.strokeRect(8, 8, 112, 112);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 6; i++) { g.fillRect(14 + i * 18, 2, 8, 6); g.fillRect(14 + i * 18, 120, 8, 6); }
  g.fillStyle = '#ff4f6a'; g.beginPath(); g.arc(104, 22, 6, 0, Math.PI * 2); g.fill();
  g.restore();
}

export function makeEnemyAtlas() {
  const cols = 8, rows = 2;
  const [c, g] = canvas(C * cols, C * rows);
  const draw = [
    ...Array.from({length:10}, (_,i) => g => creature(g,i,C)),
    (g) => drawTurret(g, 0, false), (g) => drawTurret(g, 1, false),
    (g) => drawTurret(g, 0, true), (g) => drawTurret(g, 1, true),
    (g) => drawFrozen(g), (g) => drawHelperClone(g),
  ];
  draw.forEach((fn, i) => {
    g.save(); g.translate((i % cols) * C, Math.floor(i / cols) * C);
    g.beginPath(); g.rect(0, 0, C, C); g.clip();
    fn(g); g.restore();
  });
  return { canvas: c, texture: tex(c), cols, rows };
}

// Boss：无限弹窗女王
export function makeBossAtlas() {
  const W = 256;
  const [c, g] = canvas(W * 2, W);
  for (let f = 0; f < 2; f++) {
    g.save(); g.translate(f * W, 0);
    creature(g,10 + f,W); g.restore();
  }
  return { canvas: c, texture: tex(c), cols: 2, rows: 1 };
}

// ---------- 子弹 / 粒子 ----------
export const FX = {
  glow: 0, dart: 1, missile: 2, ad: 3, petalPink: 4, petalWhite: 5, shard: 6, sparkle: 7,
  note: 8, heart: 9, ring: 10, disc: 11, leaf: 12, closeX: 13, pixel: 14, beam: 15, satellite: 16, wave: 17,
  coin: 18, frame: 19, flake:20, crystal:21, play:22, starfall:23,
  armor:24, flame:25, barrier:26, twin:27, cracked:28, rice:29, nori:30, pop:31,
};
export function makeFxAtlas() {
  const S = 128, cols = 8, rows = 4;
  const [c, g] = canvas(S * cols, S * rows);
  const at = (i, fn) => { g.save(); g.translate((i % cols + .5) * S, (Math.floor(i / cols) + .5) * S); g.scale(S/64,S/64); fn(g); g.restore(); };
  const radial = (g, r, stops) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); };
  at(FX.glow, (g) => radial(g, 30, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]));
  at(FX.dart, (g) => {
    radial(g, 30, [[0, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(26, 0); g.lineTo(-14, -9); g.lineTo(-6, 0); g.lineTo(-14, 9); g.closePath(); g.fill();
  });
  at(FX.missile, (g) => { radial(g, 22, [[0, '#fff'], [0.4, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']]); });
  at(FX.ad, (g) => {
    neon(g, '#ff6fb8', 10); g.fillStyle = '#ffe1f0'; g.strokeStyle = '#ff4f9a'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(-16, -14, 32, 28, 6); g.fill(); g.stroke(); noNeon(g);
    g.fillStyle = '#ff4f9a'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AD', 0, 1);
  });
  const petal = (col) => (g) => { g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 18, 10, 0.5, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(-4, -2, 7, 3, 0.5, 0, Math.PI * 2); g.fill(); };
  at(FX.petalPink, petal('#ffb7d5'));
  at(FX.petalWhite, petal('#fff6e0'));
  at(FX.shard, (g) => { radial(g, 30, [[0, 'rgba(255,255,220,1)'], [0.18, 'rgba(255,240,150,0.95)'], [0.5, 'rgba(255,220,100,0.3)'], [1, 'rgba(255,220,100,0)']]); });
  at(FX.sparkle, (g) => {
    g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 6 : 28; const a = i / 8 * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  });
  at(FX.note, (g) => {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-6, 14, 10, 7, -0.4, 0, Math.PI * 2); g.fill();
    g.fillRect(2, -20, 4, 34); g.beginPath(); g.moveTo(6, -20); g.quadraticCurveTo(22, -12, 16, 0); g.quadraticCurveTo(18, -10, 6, -12); g.fill();
  });
  at(FX.heart, (g) => {
    g.fillStyle = '#ff7fa8'; g.beginPath(); g.moveTo(0, 18); g.bezierCurveTo(-30, -4, -14, -26, 0, -10); g.bezierCurveTo(14, -26, 30, -4, 0, 18); g.fill();
  });
  at(FX.ring, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.stroke(); });
  at(FX.disc, (g) => radial(g, 31, [[0, 'rgba(0,0,0,1)'], [0.6, 'rgba(0,0,0,0.6)'], [1, 'rgba(0,0,0,0)']]));
  at(FX.leaf, (g) => { g.fillStyle = '#9fdc7c'; g.beginPath(); g.ellipse(0, 0, 16, 8, -0.6, 0, Math.PI * 2); g.fill(); });
  at(FX.closeX, (g) => {
    neon(g, '#ff4f6a', 12); g.fillStyle = '#ff6f8a'; g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fill(); noNeon(g);
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, -10); g.lineTo(10, 10); g.moveTo(10, -10); g.lineTo(-10, 10); g.stroke();
  });
  at(FX.pixel, (g) => { g.fillStyle = '#fff'; g.fillRect(-12, -12, 24, 24); });
  at(FX.beam, (g) => {
    const gr = g.createLinearGradient(0, -30, 0, 30);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(0.6, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-32, -30, 64, 60);
  });
  at(FX.satellite, (g) => {
    radial(g, 30, [[0, 'rgba(200,240,255,0.9)'], [1, 'rgba(200,240,255,0)']]);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8fd8ff'; g.fillRect(-26, -5, 13, 10); g.fillRect(13, -5, 13, 10);
  });
  at(FX.wave, (g) => { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 0, 10 + i * 8, -0.7, 0.7); g.stroke(); } });
  at(FX.coin, (g) => {
    radial(g, 30, [[0, 'rgba(255,230,140,0.9)'], [1, 'rgba(255,230,140,0)']]);
    g.fillStyle = '#ffd25c'; g.strokeStyle = '#e8a52c'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 13, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#e8a52c'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('◆', 0, 1);
  });
  at(FX.nori,g=>{
    g.fillStyle='#173438'; g.strokeStyle='#0f202e'; g.lineWidth=2.5;
    g.beginPath();g.moveTo(-18,-13);g.lineTo(-8,-20);g.lineTo(17,-14);
    g.lineTo(11,-6);g.lineTo(17,3);g.lineTo(4,21);g.lineTo(-17,16);
    g.lineTo(-13,4);g.closePath();g.fill();g.stroke();
    g.fillStyle='#437960';g.fillRect(-10,-10,4,15);g.fillRect(-2,5,5,8);
    g.fillStyle='#91b25d';g.fillRect(3,-9,5,3);
  });
  at(FX.pop,g=>{
    // A little scalloped rice-cloud stamp with a tangerine drop shadow.
    g.lineJoin='round'; g.rotate(-.14);
    g.beginPath();
    for(let i=0;i<22;i++){
      const a=i*Math.PI/11, r=i%2?19:27+2*Math.cos(i*5);
      g.lineTo(r*Math.cos(a),r*Math.sin(a)*.93);
    }
    g.closePath();g.strokeStyle='#602c33';g.lineWidth=3;g.stroke();
    g.fillStyle='#ffb328';g.fill();
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9;
      g.fillStyle='#fff5c4';g.beginPath();g.arc(13*Math.cos(a),12*Math.sin(a),8,0,Math.PI*2);g.fill();
    }
    g.fillStyle='#fff8dc';g.beginPath();g.arc(0,0,15,0,Math.PI*2);g.fill();
    g.textAlign='center';g.textBaseline='middle';g.font='900 29px "Microsoft YaHei UI",sans-serif';
    g.lineWidth=3;g.strokeStyle='#842d2e';g.strokeText('砰',0,2);
    g.fillStyle='#ff5e29';g.fillText('砰',0,1);
  });
  at(FX.rice,g=>{
    g.fillStyle='#fff9df'; g.strokeStyle='#995e3e'; g.lineWidth=3;
    g.beginPath(); g.moveTo(-14,-3); g.bezierCurveTo(-15,-29,8,-30,12,-17);
    g.bezierCurveTo(21,10,6,30,-7,23); g.bezierCurveTo(-18,18,-14,8,-14,-3);
    g.fill(); g.stroke();
    g.strokeStyle='#ffc872'; g.lineWidth=4; g.lineCap='round';
    g.beginPath(); g.moveTo(9,1); g.quadraticCurveTo(7,18,-4,18); g.stroke();
    g.fillStyle='white'; g.beginPath(); g.ellipse(-5,-9,5,9,.2,0,2*Math.PI); g.fill();
  });
  at(FX.flake,g=>{
    g.lineCap='round';g.strokeStyle='#f1ffff';g.lineWidth=3.5;
    neon(g,'#29bcff',6);
    for(let i=0;i<6;i++){
      g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(26,0);
      g.moveTo(18,-6);g.lineTo(12,0);g.lineTo(18,6);g.stroke();
    }
  });
  at(FX.crystal,g=>{
    const facet=(d,c)=>{g.fillStyle=c;g.fill(new Path2D(d));};
    facet('M0 -31L17 -4L1 31L-16 -4Z','#ffffff');
    facet('M0 -29L14 -4L1 27Z','#89deff');
    facet('M-14 -4L0 -29L1 0Z','#c4f5ff');
    facet('M0 1L14 -4L1 27Z','#3b91ff');
  });
  at(FX.play,g=>{
    neon(g,'#5d20f2',6);g.fillStyle='#5244a5';g.beginPath();g.arc(0,0,26,0,Math.PI*2);g.fill();
    g.strokeStyle='#9cfff4';g.lineWidth=4;g.stroke();
    g.fillStyle='white';g.fill(new Path2D('M-7 -15L15 0L-7 15Z'));
  });
  at(FX.frame, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([8, 6]); g.strokeRect(-28, -22, 56, 44); });
  // 护甲是钢蓝色实体，防火墙是半透明晶面。两者可同时出现。
  const paint = (path, fill, outline, width=2) => {
    const p = new Path2D(path);
    g.fillStyle = fill; g.fill(p);
    if(outline){ g.lineJoin='round'; g.lineWidth=width; g.strokeStyle=outline; g.stroke(p); }
  };
  const steel = g.createLinearGradient(-18,-24,14,26);
  steel.addColorStop(0,'#f6ffff'); steel.addColorStop(.39,'#aecce6');
  steel.addColorStop(.45,'#eaf8ff'); steel.addColorStop(1,'#51668b');
  at(FX.armor, () => {
    paint('M0 -26L24 -17 21 9Q18 19 0 28Q-18 19 -21 9L-24 -17Z',steel,'#26324c',5);
    paint('M0 -17L15 -11 13 6Q10 13 0 18Q-10 13 -13 6L-15 -11Z','#526b96','#f7ffff',2.5);
    paint('M0 -13L11 -9 9 5 0 14Z','#e0f1ff');
  });
  at(FX.cracked, () => {
    // 星座解析。错开的两半和中间的金色裂痕，小尺寸也能与护甲区分。
    paint('M-4 -27L-26 -18L-23 6Q-20 16 -9 22L-1 5L-13 1Z','#88eaff','#392556',5);
    paint('M7 -22L27 -15L23 10Q19 18 -1 27L12 2L2 -2Z','#bd99ff','#392556',5);
    paint('M4 -29L-9 2L3 4L-5 25L10 0L-1 -3Z','#fff5a9','#ffbf58',2);
  });
  at(FX.flame, () => {
    const f=g.createLinearGradient(0,-28,0,29);
    f.addColorStop(0,'#ff3b4e'); f.addColorStop(.5,'#ff6a17'); f.addColorStop(1,'#ffc638');
    paint('M-4 -29Q14 -21 13 -4L20 -12C31 3 20 28 0 28S-30 8 -16 -9L-12 1Q-2 -7 -4 -29Z',f,'#d6392f',1.5);
    paint('M0 -10C14 1 13 21 1 24Q-15 24 -13 6L-8 11Z','#fff392');
    paint('M5 4Q12 22 -2 21L-4 15Z','#fffce2');
  });
  at(FX.barrier, () => {
    radial(g,30,[[0,'#65eaff00'],[.63,'#83efff0a'],[.9,'#55dbff44'],[.96,'#73eeffcb'],[1,'#338ccf66']]);
    g.beginPath();
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      g.lineTo(28*Math.cos(a),28*Math.sin(a));
    }
    g.closePath(); g.lineWidth=1; g.strokeStyle='#d5ffff'; g.stroke();
    for(let i=0;i<6;i++){
      g.rotate(Math.PI/3);
      paint('M-10 -24L0 -29 10 -24 0 -21Z','#a5fcff88');
      paint('M-3 -26L0 -30 3 -26 0 -22Z','#fff');
    }
  });
  at(FX.twin, () => {
    paint('M0 -29Q5 -7 24 -2Q5 6 0 29Q-5 7 -24 0Q-5 -6 0 -29Z','#fff','#fcf5b8',3);
    paint('M0 -19L4 -2 13 0 2 5 0 17 -3 4 -14 0 -4 -3Z','#ffe4b5');
  });
  return { canvas: c, texture: tex(c), cols, rows };
}

function tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// 图鉴用：把图集里某一帧画到一个小 canvas
export function cellToCanvas(atlas, frame, size = 96) {
  const [c, g] = canvas(size, size);
  const cw = atlas.canvas.width / atlas.cols, ch = atlas.canvas.height / atlas.rows;
  g.drawImage(atlas.canvas, (frame % atlas.cols) * cw, Math.floor(frame / atlas.cols) * ch, cw, ch, 0, 0, size, size);
  return c;
}
