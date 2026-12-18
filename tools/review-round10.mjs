// npm run dev on 5190. Fresh, isolated Chrome profile. The two-level run
// uses only keyboard and shop clicks. Read __game for timing and assertions.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const require=createRequire(import.meta.url),sharp=require('sharp');
const {chromium}=require('playwright');
const studio=process.argv[2]==='fusion', shopping=process.argv[2]==='purchase';
const out=process.env.REVIEW_PATH||(shopping?'.tools/models-v4/purchase':'docs/art/round10');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const p=await browser.newPage({viewport:{width:1440,height:900}});
const errors=[],warnings=new Set(),snapshots=[],levels=[],shopVisits=[];
p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
p.on('console',m=>{
  if(m.type()==='error'){errors.push(m.text());console.error(m.text());}
  if(m.type()==='warning')warnings.add(m.text().slice(0,240));
});
await p.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const snap=async name=>{
  const bytes=await p.screenshot();
  await sharp(bytes).webp({quality:95,smartSubsample:true}).toFile(out+'/'+name+'.webp');
  snapshots.push(name);
  console.log('saved',name);
};
async function open() {
  await mkdir(out,{recursive:true});
  await p.goto('http://127.0.0.1:5190/');
  await p.waitForFunction(()=>window.__game);
  await p.click('[data-a=start]');
  await p.click('.roster [data-id=whale]');
  await p.waitForSelector('.doll[data-loaded=whale]');
  await p.click('.profile button');
  await p.click('.diff-card.d-normal');
  await p.waitForFunction(()=>__game.game.state==='combat');
}

function observe() {
  const {game:g,shop}=window.__game, {run:r,player:p}=g;
  const now=g.songNow(), note=g.chart.notes.find(n=>!n.state && n.t>now-.116);
  const flight=g.onigiri.find(o=>o.t>=0),wave=g.rings.find(o=>o.rice);
  const info={mode:g.state,level:g.levelNo,bar:g.levelBar,diff:r.diff,cleared:r.levelsCleared,
    kills:r.kills,bosses:r.bosses,perfects:r.perfects,hits:r.notesHit,misses:r.notesMissed,
    hp:Math.ceil(p.hp),shards:r.shards,boss:g.boss?.bossId,skill:r.skill,
    flight:flight?.t,riceTime:wave?.t,pickups:g.pickups.filter(o=>o.rice).length,
    enemies:g.enemies.length,now,step:note?.step,left:note?.t-now,type:note?.type,
    rings:now<g.hud.dial.until?g.hud.dial.state:0,shop:shop.open};
  if(g.state!=='combat')return info;
  // Prefer a tangential dash at close range. Score potential landing points
  // against the visible enemy and projectile positions and the arena edge.
  let best=-Infinity;
  const boss=g.bosses[0];
  const near=g.enemies.filter(e=>e.hp>0);
  const focus=boss || near.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4,dx=Math.cos(angle),dz=Math.sin(angle);
    const stride=note?.t-now<.096?4.5:1.8;
    const x=p.x+dx*stride,z=p.z+dz*stride,radius=Math.hypot(x,z);
    let score=-Math.abs(radius-6)*.36-Math.max(0,radius-16)*3;
    if(focus) {
      const d=Math.hypot(x-focus.x,z-focus.z);
      score-=Math.abs(d-(focus.bossDef?4.3:3.25))*(boss?2:.86);
      score+=.2*((x-focus.x)*dz-(z-focus.z)*dx);
    }
    for(const e of near)score-=Math.max(0,2.7+e.r-Math.hypot(x-e.x,z-e.z))**2*4;
    if(p.hp<g.stats.maxHp-2)for(const item of g.pickups)if(item.heal) {
      score+=Math.max(0,7-Math.hypot(x-item.x,z-item.z))*(item.rice?.34:.86);
    }
    for(const b of g.ebullets)score-=Math.max(0,1.75-Math.hypot(x-b.x-b.vx*.3,z-b.z-b.vz*.3))*2;
    for(const a of g.xmarks)if(!a.done)score-=Math.max(0,a.r+1-Math.hypot(x-a.x,z-a.z))*6;
    if(score>best){best=score;info.keys=(dx>.45?'d':dx<-.45?'a':'')+(dz>.45?'s':dz<-.45?'w':'');}
  }
  return info;
}

let held='',casts=0;
async function move(keys) {
  for (const key of held)if(!keys.includes(key))await p.keyboard.up(key);
  for (const key of keys)if(!held.includes(key))await p.keyboard.down(key);
  held=keys;
}
async function battle(level) {
  let lastStep=-1,lastLog=-10,lastDir=-1,castTime=-10;
  const deadline=Date.now()+280000;
  while(Date.now()<deadline) {
    const s=await p.evaluate(observe);
    if(s.shop) {await move('');levels.push(s);return;}
    if(s.mode==='dead'||s.mode==='over')throw Error('Run ended '+JSON.stringify(s));
    if(s.mode!=='combat'){await move('');await wait(80);continue;}
    if(s.bar>=lastLog+6){lastLog=s.bar;console.log(JSON.stringify(s));}
    if(s.now-lastDir>.12 || (s.left<.05&&s.step!==lastStep)) {await move(s.keys);lastDir=s.now;}
    if(s.left<=.042 && s.left>=-.106 && s.step!==lastStep) {
      if(s.skill>=100&&s.enemies>0&&s.step%4===0){
        await p.keyboard.press('e');casts++;castTime=s.now;
      }
      await p.keyboard.press('Space');lastStep=s.step;
    }
    if(s.flight>.516 && s.flight<.69 && !snapshots.includes('onigiri-roll'))await snap('onigiri-roll');
    else if(s.riceTime>=.138 && s.riceTime<.29 && !snapshots.includes('onigiri-burst'))await snap('onigiri-burst');
    else if(s.pickups && s.now-castTime>1.7 && !snapshots.includes('rice-pickups'))await snap('rice-pickups');
    else if(s.boss && !snapshots.includes('boss-'+level) && s.bar>=46)await snap('boss-'+level);
    else if(s.now-castTime>2.6 && s.skill<93 && s.bar>=5 && s.bar<39 && s.enemies>1 && s.type==='a' && s.left>.36 && s.left<.59 && !snapshots.includes('beat-'+level))await snap('beat-'+level);
    else if(s.rings===1&&s.bar>=8&&s.enemies>1&&s.left>.4&&!snapshots.includes('perfect-'+level))await snap('perfect-'+level);
    else if(s.mode==='combat'&&s.bar>=6 && s.flight>.055&&s.flight<.21&&!snapshots.includes('cast-'+level))await snap('cast-'+level);
    await wait(15);
  }
  throw Error('Level timeout');
}
async function choices() {
  await p.waitForSelector('#shop:not(.hidden)');
  const selector='.talent-pick:not(.hidden) .talent-card:not(:disabled)';
  for(let n=0;n<12;n++){
    await wait(245);
    const cards=p.locator(selector);
    if(!await cards.count())break;
    const index=await cards.evaluateAll(nodes=>{
      const weights=nodes.map(e=>Number(e.className.match(/\bt(\d)/)?.[1]||0)*4+
        (/回血|生命再生|护甲/.test(e.textContent)?9:/生命|伤害|加饭|吃饱饱|穿透/.test(e.textContent)?4:0));
      return weights.indexOf(Math.max(...weights));
    });
    await cards.nth(index).click();
  }
  await p.waitForSelector('.talent-pick.hidden',{state:'attached'});
  await wait(2150);
}
async function inventory() {
  return await p.evaluate(()=>{
    const {game:g,shop}=__game, item=i=>[i.id,i.tier,i.x,i.y];
    return {coins:g.run.shards,bag:g.bag.items.map(item),stash:g.stash.items.map(item),
      offers:shop.offers.map(o=>[o.it.id,o.it.tier,o.sold]),toast:g.hud.el.toast.innerText,
      flights:document.querySelectorAll('.loadout-flight').length,merges:document.querySelectorAll('.triple-rise').length};
  });
}
async function visit(level) {
  await choices();
  await snap('shop-'+level);
  const before=await inventory();
  await p.click('.auto-build');
  const after=await inventory();
  console.log('shop',JSON.stringify({before,after}));
  shopVisits.push({level,before,after});
  await wait(267); await snap('ai-flight-'+level);
  if(after.merges){await wait(340);await snap('ai-merge-'+level);}
  await wait(2190);await snap('ai-result-'+level);
  if(level===1){await p.click('.next');await p.waitForFunction(()=>__game.game.state==='combat');}
}

// Record both phases in real time. Encode after the animation to keep the
// short gathering phase independent of disk and WebP compression time.
async function mergeFrames(prefix) {
  const images=[];
  for(const [phase,at] of [['in',175],['up',590]]) {
    await p.waitForFunction(t=>(document.querySelector('.triple-result')?.getAnimations()[0]?.currentTime??0)>t,at,{timeout:2300});
    const count=await p.evaluate(phase=>{
      const selector=phase==='in'?'.triple-piece':'.triple-result';
      return Array.from(document.querySelectorAll(selector)).filter(el=>Number(getComputedStyle(el).opacity)>.85).length;
    },phase);
    assert.equal(count,phase==='in'?3:1,prefix+phase);
    images.push([prefix+phase,await p.screenshot({type:'jpeg',quality:98})]);
  }
  for(const [name,bytes] of images) {
    await sharp(bytes).webp({quality:96,smartSubsample:true}).toFile(out+'/'+name+'.webp');
    snapshots.push(name);
    console.log('saved',name);
  }
  await wait(1300);
}

// Isolated coverage for both merge entry points, independent of shop RNG.
// Prepare two copies, then use the same pickup and purchase as a regular run.
async function fusionStudy(){
  await p.waitForTimeout(3600);
  await p.evaluate(async()=>{
    const {newItem}=await import('/src/game/backpack.js');
    __game.game.gainItem(newItem('speaker'));
    __game.game.gainItem(newItem('speaker'));
  });
  await mergeFrames('field-merge-');
  await p.evaluate(()=>__game.game.endLevel());
  await choices();
  await p.evaluate(async()=>{
    const {game:g,shop}=__game, {newItem}=await import('/src/game/backpack.js');
    g.stash.autoPlace(newItem('floppy'));
    shop.offers[0]={it:newItem('floppy'),sold:false,locked:false};
    shop.render();
  });
  const before=await inventory();
  await p.click('.offer:first-child .buy');
  await p.mouse.move(750,66);
  await mergeFrames('merge-');
  const after=await inventory();
  assert(after.bag.some(([id,tier])=>id==='floppy'&&tier===1));
  assert(after.bag.some(([id,tier])=>id==='speaker'&&tier===1));
  assert.equal(after.merges,0);
  shopVisits.push({before,after});
}
// Optional unseeded shop run. Spend only earned shards on available stock.
// This can take more than one shop, depending on the drops and offered tiers.
async function buyThird(level) {
  await choices();
  for(let step=0;step<32;step++) {
    const plan=await p.evaluate(async()=>{
      const {game:g,shop}=__game, {ITEMS}=await import('/src/game/items.js');
      const owned=[...g.bag.items,...g.stash.items];
      const options=shop.offers.map(({it,sold},index)=>({
        id:it.id,index,tier:it.tier,price:shop.price(it.id,it.tier),sold,
        count:owned.filter(o=>o.id===it.id&&o.tier===it.tier).length,
        pairs:shop.offers.filter(o=>!o.sold&&o.it.id===it.id&&o.it.tier===it.tier).length
      })).filter(o=>!o.sold&&o.tier<3&&o.price<=g.run.shards&&['weapon','gem'].includes(ITEMS[o.id].kind)
        && (o.count||o.pairs>=2));
      const priority=o=>o.count*10+o.pairs*4-o.price*.14;
      return options.sort((a,b)=>priority(b)-priority(a))[0] ||
        (shop.rerollCost()<=g.run.shards ? {refresh:true}: null);
    });
    if(!plan)break;
    if(plan.refresh){await p.click('#shop .reroll');continue;}
    const before=await inventory();
    console.log('buy',level,JSON.stringify(plan));
    if(plan.count===2)await snap('purchase-before');
    await p.locator('.offer').nth(plan.index).locator('.buy').click();
    if(plan.count===2) {
      await mergeFrames('purchase-');
      const after=await inventory();
      assert([...after.bag,...after.stash].some(([id,t])=>id===plan.id&&t===plan.tier+1));
      shopVisits.push({level,plan,before,after});
      await snap('purchase-result');
      return true;
    }
  }
  await p.click('.next');
  await p.waitForFunction(()=>__game.game.state==='combat');
  return false;
}
try{
  await open();
  if(studio)await fusionStudy();
  else if(shopping){
    for(const level of [1,2,3]) {
      await battle(level);
      if(await buyThird(level))break;
    }
    assert(snapshots.includes('purchase-result'),'No matching third copy offered');
  }else {
    for(const level of [1,2]){await battle(level);await visit(level);}
    assert(levels[1].cleared===2&&levels[1].diff==='normal'&&levels[1].bosses>=6);
    assert(casts>0&&snapshots.includes('onigiri-roll')&&snapshots.includes('onigiri-burst'));
  }
  assert.deepEqual(errors,[]);
}finally{
  const summary={mode:studio?'isolated merge fixtures':'normal · keyboard and pointer only',levels,casts,shopVisits,snapshots,errors,warnings:[...warnings]};
  await writeFile(out+'/'+(studio?'fusion':shopping?'purchase':'play')+'.json',JSON.stringify(summary,null,2)+'\n');
  console.log('finished',JSON.stringify({levels,casts,errors,warnings:[...warnings]}));
  await browser.close();
}