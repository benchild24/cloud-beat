// Real-time Chrome. No dev clock, chart, audio analyser or gameplay writes.
// Start the Vite server, then run node tools/review-round11.mjs [hero ...].
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), sharp = require('sharp');
const dir = process.env.REVIEW_PATH || 'docs/art/round11';
const base = process.env.REVIEW_URL || 'http://127.0.0.1:5190/';
await mkdir(dir,{recursive:true});
const browser = await chromium.launch({channel:'chrome',headless:true,
  args:['--mute-audio','--autoplay-policy=no-user-gesture-required']});
const wait = ms => new Promise(resolve=>setTimeout(resolve, ms));
const anticipate = process.env.REACTION_TEST==='1';

// Track the centre of the pale cyan / yellow note within the socket.
// The crop is in image pixels. Use a CPU readback canvas to avoid changing
// the renderer being tested. The only clock here is a keyboard debounce.
function watchSocket(anticipate) {
  const dial = document.querySelector('.beat-dial');
  const patch = document.createElement('canvas');
  patch.width = 88; patch.height = 40;
  const ctx = patch.getContext('2d',{willReadFrequently:true});
  let last = -Infinity, pending = false, frames = 0;
  function read(stamp) {
    requestAnimationFrame(read);
    if (dial.hidden || pending || stamp-last < 102) return;
    ctx.clearRect(0,0,88,40);
    // For the delayed pass watch the last tick just outside the socket.
    const lead=anticipate ? 24 : 0;
    ctx.drawImage(dial,dial.width/2-36+lead*2,anticipate?272:276,88,40,0,0,88,40);
    const pixels = ctx.getImageData(0,0,88,40).data;
    let weight = 0, sum = 0;
    for (let i=0;i<pixels.length;i+=4) {
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      if ((g>244 && b>249 && r>205 && b-r>10) ||
          (r>245 && g>219 && g<249 && b>80 && b<145)) {
        weight++; sum+=(i/4)%88;
      }
    }
    frames++;
    if (weight<320) return;
    const dx=(sum/weight-36)/2;
    if (dx>3.4 || dx < -12) return;
    pending=true; last=stamp;
    window.tapSocket(Math.round((dx+lead)*10)/10,frames).finally(()=>{pending=false;});
  }
  requestAnimationFrame(read);
}

async function open(id, checkSettings=false) {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[], warnings=new Set(), shots=[], taps=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  page.on('console',m=>{
    if (m.type()==='error') { errors.push(m.text()); console.error(m.text()); }
    if (m.type()==='warning') warnings.add(m.text().slice(0,240));
  });
  await page.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  await page.goto(base);
  await page.click('[data-a=start]');
  await page.click('.roster [data-id='+id+']');
  await page.waitForSelector('.doll[data-loaded='+id+']');
  await page.click('.profile button');
  await page.click('.diff-card.d-normal');
  await page.waitForSelector('.beat-dial:visible');
  assert.equal(await page.locator('.beat-strip').isVisible(),false);
  const start=Date.now();
  let done=false, held='';
  const move=async keys=>{
    for (const key of held) if (!keys.includes(key)) await page.keyboard.up(key);
    for (const key of keys) if (!held.includes(key)) await page.keyboard.down(key);
    held=keys;
  };
  let seen=0;
  await page.exposeFunction('tapSocket',async (dx,frame)=>{
    if (done) return;
    seen++;
    if(checkSettings && seen===1)return wait(215); // Deliberately demonstrate the missed-note feedback.
    const delay=checkSettings ? (!shots.includes('good') ? [152,164,143,171][seen%4] : 0) : anticipate ? 135+((taps.length*17)%56) : 0;
    if (delay) await wait(delay);
    if (done) return;
    await page.keyboard.press('Space');
    const grade = await page.evaluate(()=>document.querySelector('.judgement').dataset.grade);
    taps.push({ms:Date.now()-start,dx,frame,grade,...(delay?{delay}:{})});
  });
  await page.evaluate(watchSocket,anticipate);
  const snap=async name=>{
    const data=await page.screenshot();
    await sharp(data).webp({quality:96,smartSubsample:true}).toFile(dir+'/'+name+'.webp');
    shots.push(name);console.log('captured', name);
  };
  async function finish(name, data) {
    done=true;
    const report = {id,elapsedMs:Date.now()-start,...data,shots,errors,warnings:[...warnings]};
    console.log(JSON.stringify(report));
    await writeFile(dir+'/'+name+'.json', JSON.stringify({...report,taps},null,2)+'\n');
    await page.close();
    assert.deepEqual(errors,[]);
    return report;
  }
  return {page, taps, snap, shots, start, move, finish};
}

async function play() {
  const {page,taps,snap,shots,start,move,finish}=await open(process.env.REVIEW_HERO || (anticipate?'whale':'claude'));
  // A blind square patrol. No E in this run: a perfect skill would also
  // increment run.perfects. Read the counters only once the level is over.
  let lastLog=-1, direction=0;
  while (Date.now()-start<270000) {
    const ui=await page.evaluate(()=>({
      complete:!document.querySelector('#shop').classList.contains('hidden'),
      end:!!document.querySelector('.result-box'),
      boss:document.querySelector('.boss-phase').textContent.includes('第 1 关') &&
        !document.querySelector('.boss-bar').classList.contains('hidden'),
      hp:document.querySelector('.hp-text').textContent,
    }));
    if (ui.complete || ui.end) break;
    if (taps.length>=2 && taps.length>=direction*2+2) {
      const keys=['d','s','a','w'];
      await move(keys[direction++ % 4]);
    }
    if (Math.floor(taps.length/30)>lastLog) {
      lastLog=Math.floor(taps.length/30); console.log({inputs:taps.length,hp:ui.hp,last:taps.at(-1)});
    }
    if (ui.boss && !shots.includes('dial-boss') && Date.now()-start-taps.at(-1)?.ms<68) await snap('dial-boss');
    else if (taps.length>=16 && !shots.includes('dial-hit')) await snap('dial-hit');
    else if (taps.length>=31 && !shots.includes('dial-play')) {await wait(112);await snap('dial-play');}
    await wait(48);
  }
  await move('');
  const stats=await page.evaluate(()=>{
    const {run:r,state}=window.__game.game;
    return {state,difficulty:r.diff,cleared:r.levelsCleared,bosses:r.bosses,
      kills:r.kills,perfect:r.perfects,hits:r.notesHit,miss:r.notesMissed,maxStreak:r.maxStreak};
  });
  const total=stats.hits+stats.miss;
  await snap('dial-end');
  const result=await finish('play',{timing:anticipate?'last tick pixels + 135-190ms delay':'socket pixels only',sound:'muted',strip:false,skill:false,
    ...stats,total,good:stats.hits-stats.perfect,empty:taps.length-stats.hits,presses:taps.length,
    perfectRate: Number((100*stats.perfect/total).toFixed(2))});
  assert.equal(result.cleared,1);
  assert.equal(result.perfect,taps.filter(t=>t.grade==='perfect').length);
  assert.ok(result.perfectRate>=95);
}

async function settings() {
  const {page,snap,finish,taps}=await open('whale',true);
  const checkbox=page.locator('[data-k=beatStrip]');
  // Monitor each frame. The next note can replace a grade while a previous
  // screenshot is still being encoded. Keep trying the late input until saved.
  for (const grade of ['miss','good','perfect']) {
    await page.waitForFunction(g=>document.querySelector('.judgement').dataset.grade===g,
      grade, {timeout:15000});
    await snap(grade);
  }
  await page.keyboard.press('Escape');
  assert.equal(await checkbox.isChecked(),false);
  await checkbox.check();
  const offset=page.locator('[data-k=offset]');
  for(let i=0;i<16;i++)await offset.press('ArrowRight');
  assert.equal(await offset.inputValue(),'80');
  await snap('settings');
  await page.click('[data-a=resume]');
  await page.waitForSelector('.beat-strip:visible');
  await wait(920);
  await snap('strip');
  await page.setViewportSize({width:393,height:852});
  await wait(1200);await snap('mobile-strip');
  await page.keyboard.press('Escape');
  assert.ok(await checkbox.isChecked());
  await checkbox.uncheck();
  await page.click('[data-a=resume]');
  await page.waitForSelector('.beat-strip',{state:'hidden'});
  await wait(920);await snap('mobile');
  await finish('settings',{defaultStrip:false,toggle:true,offset:80});
}

async function skill(id) {
  const {page,snap,move,taps,finish}=await open(id);
  // Charge in combat, alternating the dash direction so the subject stays
  // close to the middle of the arena. No inventory or energy overrides.
  let dir='';
  const chargeStart=Date.now();
  while(!await page.locator('.skill.ready').count()) {
    if(Date.now()-chargeStart>45000)throw Error('No charged skill');
    const next=taps.length%2?'a':'d';
    if(dir!==next){dir=next;await move(dir);}
    if (await page.locator('.result-box').count()) throw Error('Player down');
    await wait(46);
  }
  await page.evaluate(()=>{
    const observed=window.observed={small:0,bursts:0,cut:0,projections:0,swaps:0,linked:false};
    function tick(){
      const g=window.__game.game;
      observed.small=Math.max(observed.small,g.onigiri.filter(o=>o.small).length);
      observed.bursts=Math.max(observed.bursts,g.rings.filter(o=>o.rice&&o.small).length);
      observed.cut=Math.max(observed.cut,g.slashes.length);
      observed.projections=Math.max(observed.projections,g.clones.length);
      observed.swaps=Math.max(observed.swaps,g.swaps.length);
      observed.linked ||= !!g.starLink;
      requestAnimationFrame(tick);
    }
    tick();
  });
  if(id==='whale'){
    // Wait for a clear shot across the screen with room for all six rolls.
    for(let tries=0;tries<300;tries++) {
      const {clear,x}=await page.evaluate(()=>{
        const g=__game.game,p=g.player;
        const near=g.enemies.filter(e=>e.hp>0).sort((a,b)=>
          Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
        return {x:p.x,clear:Math.hypot(p.x,p.z)<9 && (!near || Math.abs(near.z-p.z)<.29*Math.abs(near.x-p.x))};
      });
      if(clear)break;
      await move(x<0?'d':'a');await wait(42);
    }
  } else {
    const count=taps.length;
    while(taps.length===count)await wait(8);
  }
  await page.keyboard.press('e');
  await wait(55); await snap('cast-'+id);
  const until=fn=>page.waitForFunction(fn,undefined,{timeout:25000});
  if(id==='whale'){
    const keys=await page.evaluate(()=>{
      const o=__game.game.onigiri.find(o=>!o.small);
      return (o.vx>4?'d':o.vx< -4?'a':'')+(o.vz>4?'s':o.vz< -4?'w':'');
    });
    await move(keys);
    await until(()=>__game.game.onigiri.some(o=>!o.small && o.t>.43));
    await snap('rice-roll');
    await until(()=>__game.game.rings.some(w=>w.rice && !w.small && w.t>.198));
    await move('');
    await snap('rice-six');
    await until(()=>__game.game.rings.some(w=>w.rice && w.small && w.t>.11));
    await snap('rice-rain');
  } else if(id==='claude' || id==='gpt') {
    let shot=false;
    const start=Date.now();
    while(Date.now()-start<24500){
      const subject=await page.evaluate(id=>{
        const g=__game.game, obj=(id==='claude'?g.frames:g.clones)[0];
        if(!obj)return null;
        return {dx:obj.x-g.player.x,dz:obj.z-g.player.z,left:obj.dur-obj.t};
      },id);
      if(!subject)break;
      const {dx,dz,left}=subject;
      const aim=dx+(id==='gpt'?4.8:0);
      const horizontal=aim>.5?'d':aim<-.5?'a':dx>0?'d':'a';
      await move(horizontal+(dz>1?'s':dz< -1?'w':''));
      if(!shot && Date.now()-start>1190){await snap(id==='claude'?'freeze':'replay');shot=true;}
      if(left<.45)break;
      await wait(38);
    }
    if(id==='claude'){
      await until(()=>__game.game.slashes.length>0);
      await snap('cut');
      await until(()=>__game.game.slashes[0]?.t>.14);
      await snap('paper');
    }else{
      await until(()=>__game.game.clones.some(c=>c.dur-c.t<.34));
      await snap('replay-out');
    }
  }else{
    await move('d');
    await until(()=>__game.game.starLink?.t>1 && !__game.game.swaps.length);
    await snap('chain');
    await until(()=>__game.game.swaps.some(s=>s.t>.048));
    await snap('exchange');
  }
  await move('');
  const evidence=await page.evaluate(()=>({...window.observed,
    duration:getComputedStyle(document.querySelector('.cast-cue')).animationDuration,
    spent:!document.querySelector('.skill.ready'),mode:__game.game.state}));
  await finish('skill-'+id,evidence);
  assert.ok(evidence.spent);
  assert.ok(parseFloat(evidence.duration)<=.4);
  if(id==='whale')assert.ok(evidence.small===6 && evidence.bursts===6);
  if(id==='claude')assert.ok(evidence.cut);
  if(id==='gpt')assert.ok(evidence.projections);
  if(id==='gemini')assert.ok(evidence.swaps && evidence.linked);
}

try {
  if (process.argv.length<3) await play();
  else for (const id of process.argv.slice(2)) {
    if(id==='settings')await settings(); else await skill(id);
  }
} finally { await browser.close(); }

