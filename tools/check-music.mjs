// 不需要浏览器。记录编曲产生的音符和时间，检查分层、切段、装备配音和首领预警。
import assert from 'node:assert/strict';
import { Music, CHORDS } from '../src/audio/music.js';
import { attackOn, warnOnBeat } from '../src/audio/cues.js';
import { BOSSES, LEVELS, LEVEL_BARS, MINI_BARS } from '../src/game/levels.js';
import { ITEMS, EVOLUTIONS } from '../src/game/items.js';
import { Chart, PATTERNS } from '../src/game/rhythm.js';

function score() {
  const m = new Music(), log = [];
  m.layers = [0, 1, 2, 3];
  m.guitars = [9,10]; m.kit = 11;
  m.seats = [4, 5, 6, 7, 8];
  for (const voice of ['guitar','flute','piano','accordion','synth','chip','upright','bass','strings','brush',
    'drive','duck','shaker','kick','snare','hat','arp','tom','marimba','bell','_tone','_noiseHit','sfx']) {
    m[voice] = (...args) => log.push([voice,...args]);
  }
  const g = {
    state:'arming', level:LEVELS[0], levelBar:-1, enemies:[], warnings:[], weapons:[],
    chart:new Chart(), bosses:[], xmarks:[], sets:[], run:{loot:[]}, isFrozen:e=>e.frozen>0, bossMods:e=>e.mods,
  };
  m.observe(g);
  m.setIntensity(1);
  const play = (start, n) => {
    log.length = 0;
    for (let i=start; i<start+n; i++) m._composeStep(i, i*m.stepDur);
    return log.map(event=>event[0]);
  };
  return {m,g,play,log};
}

const clock = new Music();
assert.deepEqual([clock.bpm,clock.stepDur,clock.beatDur,clock.barDur],[96,.15625,.625,2.5]);
clock.started=true; clock.startTime=.15; clock.nextStep=0;
clock.ctx={currentTime:.05,baseLatency:.01,outputLatency:.02};
const ticks=[];
clock.onStep=(s,t)=>ticks.push([s,t]);
clock._composeStep=()=>{};
clock._schedule();
clock.ctx.currentTime=2.68; clock._schedule();
assert.equal(ticks.length,17);
ticks.forEach(([s,t],i)=>assert.deepEqual([s,t],[i,.15+i*.15625]));
assert(Math.abs(clock.beatFloat()-4)<1e-8 && Math.abs(clock.beatOffset())<1e-8);

{
  const {g,m,log,play}=score();
  g.state='combat';g.charId='gemini';g.starLink={t:0,dur:m.barDur};
  m.ctx={currentTime:0};m._mix=()=>{}; // 只核对排音，不创建浏览器混音节点
  play(0,16);
  assert.deepEqual(log.filter(e=>e[1]==='link').map(e=>e[2].step),[0,2,4,6,8,10,12,14]);
  g.starLink=null;play(16,16);
  assert(!log.some(e=>e[1]==='link'));
}

const themes = {meadow:['guitar','flute'],town:['accordion','piano'],neon:['synth','bass'],server:['chip','bass']};
for (const [area, voices] of Object.entries(themes)) {
  const {g,m,play,log}=score();
  g.level=LEVELS.find(l=>l.area===area);
  play(80,1);
  assert.equal(m.area,area);
  assert.equal(m.chordAt(80),CHORDS[0]);
  g.state='combat';g.levelBar=0;
  g.chart.fill(20,m.stepDur,()=>1);
  const names=play(80,16*16);
  for(const v of voices)assert(names.includes(v),area+' '+v);
  assert(log.every(event=>event.slice(1).every(n=>typeof n!=='number'||Number.isFinite(n))));
  assert(names.includes('kick'));
  g.chart.reset();
  g.enemies.length=25;assert(!play(4,1).includes('snare'));
  g.enemies.length=0;g.levelBar=LEVEL_BARS-4;play(8,1);assert.equal(m.depth,3);
  g.state='shop';m.setMode('cafe');
  const cafe=play(0,32);
  assert(['piano','upright','brush'].every(v=>cafe.includes(v)));
  assert(cafe.every(v=>['piano','upright','brush'].includes(v)));
}
{
  const {m,g,play,log}=score();
  g.state='combat';
  for(const bar of MINI_BARS) {
    g.levelBar=bar-1;
    const count = step => play(step,16).filter(v=>v==='drive').length;
    const mini=count(bar*16);
    g.levelBar=bar;assert(count((bar+1)*16)>=8);
    g.levelBar=bar+1;assert(count((bar+2)*16)<mini);
  }
  g.levelBar=LEVEL_BARS-1;
  play(976,1);
  assert.equal(m.chordAt(976).name,'Dm');
  m.setMode('boss');g.levelBar++;g.boss={};
  assert(!play(976,16).includes('chip'));
  g.boss.enraged=true;assert(play(976,16).includes('chip'));
  m.setMode('normal');assert.equal(m.chordAt(976),CHORDS[5]);
  log.length=0;
  g.sets=[{tag:'gpu',lv:3}];g.run.loot.push({id:'hbm',tier:3});
  m.observe(g);m.observe(g);
  assert.deepEqual(log.map(e=>e[1]),['legendary','complete']);
}
for(const {from,into} of EVOLUTIONS) {
  const {g,m,log}=score();
  m.ctx={}; // 乐器已改为记录器，允许 weaponNote 通过音频初始化检查。
  const note=(id,tier)=>{
    const def=ITEMS[id];
    g.weapons=[{def,tier,pattern:def.pattern}];
    m.nextSeat=0;log.length=0;
    m.weaponNote(def.voice,def.pattern.indexOf(true),1,def.tone,1);
    return log.length;
  };
  const blue=note(from,2),orange=note(from,3),evolved=note(into,3);
  assert(blue>0 && orange>blue && evolved>orange,into);
}
{
  const {g,m,log}=score();
  g.state='combat';m.startTime=0;
  const e={hp:1,bars:1,mods:BOSSES.queen.phases[0]};
  g.bosses=[e,e];
  warnOnBeat(m,4,.625);warnOnBeat(m,8,1.25);
  assert.deepEqual(log,[['sfx','warning',{time:.625}],['sfx','strike',{time:1.25}]]);
  assert.equal(m.warningBeat,m.strikeBeat);
  e.frozen=1;assert.equal(attackOn(g,e,8),null);
  e.frozen=0;e.mods=BOSSES.trojantrain.phases[0];
  assert.equal(attackOn(g,e,0,true).k,'charge');
  e.charging=true;assert.equal(attackOn(g,e,0).k,'charge');
  g.bosses=[];log.length=0;
  g.xmarks=[{t:.5,dur:1.25}];m.songTime=()=>.5;
  warnOnBeat(m,4,.625);
  g.xmarks[0].t=1.125;m.songTime=()=>1.125;
  warnOnBeat(m,8,1.25);
  assert.deepEqual(log.map(event=>event[1]),['warning','strike']);
}
// 用玩法的原始 Chart 逐条检查所有小节，包括已提前判定的拍点和空拍。
for(const [lv,patterns] of PATTERNS.entries())for(const [i,pattern] of patterns.entries()){
  const {g,m,play,log}=score();
  g.inputConfig={beat:' ',beatLabel:'空格',skillLabel:'E',lanes:1};
  g.state='combat';g.levelBar=48;g.boss={enraged:true};m.setMode('boss');
  g.chart=new Chart();
  g.chart.lastBar=3;
  g.chart.fill(4,m.stepDur,()=>lv,()=>(i+.5)/patterns.length);
  g.chart.notes[0].state=1;
  const original=structuredClone(g.chart.notes);
  g.run.resonance=0;
  const base=play(64,16).length;
  const beats=()=>log.filter(e=>['kick','snare'].includes(e[0])).map(([v,,t])=>[v,t]);
  const drums={a:'kick',t:'snare'};
  const expected=Array.from(pattern,(key,j)=>key==='.'?null:[drums[key],(64+j)*m.stepDur]).filter(Boolean);
  assert.deepEqual(beats(),expected,pattern);
  assert(!log.some(([v])=>['shaker','hat','tom','brush'].includes(v)));
  let size=base;
  for(let tier=1;tier<=7;tier++) {
    g.run.resonance=tier;
    const count=play(64,16).length;
    assert(count>size,'连击声部 '+tier);
    size=count;
    assert.deepEqual(beats(),expected,pattern);
  }
  assert.deepEqual(beats(),expected,pattern);
  assert.deepEqual(g.chart.notes,original);
}
// 真实时钟有非零起点。用同一份谱面跨段切换，再替换下一小节，不能复用旧鼓谱。
{
  const {g,m,log}=score();
  g.state='combat';m.startTime=2.345;g.run.resonance=3;
  g.chart.fill(3,m.stepDur,()=>0,()=>0);
  for(let b=0;b<4;b++){
    if(b===1) m.miniStart=1;
    if(b===2){m.bossStart=2;g.boss={};}
    if(b===3){
      g.boss.enraged=true;
      g.chart.notes=g.chart.notes.filter(n=>n.step<48);
      g.chart.lastBar=2;
      g.chart.fill(3,m.stepDur,()=>6,()=>.1);
    }
    for(let s=16*b;s<16*(b+1);s++)m._composeStep(s,m.stepTime(s));
  }
  const events=log.filter(([kind])=>kind==='kick'||kind==='snare');
  assert.deepEqual(events.map(([v,bus,t])=>[v,bus,t]),g.chart.notes.map(n=>[n.type==='a'?'kick':'snare',m.kit,m.startTime+n.t]));
}
{
  const {g,m,log}=score();
  g.run={streak:13,loot:[],elites:0,bosses:0};g.state='combat';
  g.boss={};g.drones=['roomba','uav','robodog'].map(id=>({id,fireT:0,face:1}));
  m.observe(g);
  g.run.streak=0;g.run.elites++;g.run.bosses++;g.boss=null;
  g.drones.forEach(d=>d.fireT=.15);
  m.observe(g);m.observe(g);
  assert.deepEqual(log.filter(e=>e[0]==='sfx').map(e=>e[1]),['eliteDown','bossDown','drop','drone','drone','drone']);
  assert.equal(log.find(e=>e[1]==='bossDown')[2].mini,false);
}
console.log('96 BPM 时钟、四区变奏、首领与狂暴、咖啡馆、进化声部、拾取、拍点预警与 7 级谱面检查通过');
