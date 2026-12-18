// 先启动 5190 开发服务器。与 review-round5.mjs 一样使用 Playwright、Chrome 和 sharp。
// 独立临时浏览器上下文。只读战斗状态，所有操作走游戏菜单和键盘，按实际时钟打完第一关。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright'), sharp=require('sharp');
const folder='docs/art/round6', url='http://127.0.0.1:5190/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function play(){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[],warnings=new Set();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text());
    if(m.type()==='warning')warnings.add(m.text().slice(0,200));
  });
  // 避免开发服务器在整关过程中因文件保存而重新载入。
  await page.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  await page.goto(url);
  await page.click('[data-a=start]');
  await page.click('.roster [data-id=gemini]');
  await page.waitForSelector('.doll[data-loaded=gemini]');
  await page.click('.profile button');
  const spaceOnly=await page.evaluate(()=>window.__game.game.beatInput.length===0);
  await page.click(spaceOnly?'.diff-card.d-normal':'.diff-card.d-hard');
  await page.waitForFunction(()=>window.__game.game.state==='combat' && window.__game.world.hero.twins[0]?.loaded);
  assert.match(await page.locator('.help').innerText(),spaceOnly?/空格 踩拍 \/ 换位/:/K 重音 \/ 换位/);
  // 单键版另存，保留任务单指定的 v0.4.1 双键原图和记录。
  const destination=spaceOnly?folder+'/space':folder;
  const start=Date.now(), held=new Set(), shots=new Map();
  let pending=null, lastShot=0;
  // 在不暂停的情况下选择角色和目标分得开的帧，保存未经拼接或标注的完整视口。
  function capture(id,score,bar) {
    if(pending || Date.now()-lastShot<500 || (shots.get(id)?.score??-1)>=score)return;
    lastShot=Date.now();
    pending=page.screenshot().then(png=>shots.set(id,{png,score,bar})).finally(()=>{pending=null;});
  }
  async function move(keys){
    for(const k of held)if(!keys.includes(k)){await page.keyboard.up(k);held.delete(k);}
    for(const k of keys)if(!held.has(k)){await page.keyboard.down(k);held.add(k);}
  }
  let lastStep=-1, lastBar=-1, space=0, accent=0, casts=0, swaps=0, perfectSwaps=0;
  let reverse=[], turnUntil=0, prevSwap=Infinity, arrival=0, bossId;
  while(Date.now()-start<215000){
    const s=await page.evaluate(()=>{
      const {game:g,world}=window.__game, now=g.songNow(), p=g.player, twin=g.twins[0];
      const n=g.chart.notes.find(n=>!n.state && n.t>now-.075);
      const b=g.boss||g.bosses[0], swap=g.swaps[0], link=g.starLink;
      const a=now*(b?1.22:.89),r=b?(g.beatInput.length===0?5.8:4.2):6.4;
      const dx=(b?.x||0)+r*Math.cos(a)-p.x,dz=(b?.z||0)+r*Math.sin(a)-p.z;
      const keys=(x,z)=>[x<-.83?'a':x>.83?'d':'',z<-.83?'w':z>.83?'s':''].filter(Boolean);
      const target=b && world.project(b.x,1.7,b.z);
      return {state:g.state,bar:g.levelBar,now,hp:p.hp,skill:g.run.skill,hits:g.run.notesHit,
        next:n&&{left:n.t-now,step:n.step,accent:n.type==='a'},move:keys(dx,dz),
        reverse:keys(twin.x-p.x,twin.z-p.z), horizontal:Math.abs(twin.x-p.x),
        distance:Math.hypot(twin.x-p.x,twin.z-p.z),
        swap:swap&&{t:swap.t,perfect:swap.perfect,span:Math.abs(swap.x2-swap.x1),
          burst:g.rings.some(r=>!r.w && r.col[1]===.65 && r.x===swap.x1 && r.z===swap.z1)},
        link:link&&{t:link.t,paths:world.art.gemini.paths.filter(m=>m.visible).length},
        boss:g.boss&&{id:b.bossId,hp:b.hp/b.maxHp,x:target.x,y:target.y,born:b.born,
          flash:b.flash, hurt:p.hurtT, spread:Math.min(Math.hypot(b.x-p.x,b.z-p.z),Math.hypot(b.x-twin.x,b.z-twin.z))}};
    });
    if(errors.length)throw Error(errors.join('\n'));
    if(s.state!=='combat')break;
    if(s.bar!==lastBar){
      lastBar=s.bar;
      if(s.bar%8===0)console.log('bar',s.bar,'hp',s.hp,'hits',s.hits,'swaps',swaps,'casts',casts);
    }
    if(s.next && s.next.left<.012 && lastStep!==s.next.step){
      lastStep=s.next.step;
      if(s.next.accent && !spaceOnly){await page.keyboard.press('k');accent++;}
      else {await page.keyboard.press('Space');space++;}
      if(s.next.accent && (!spaceOnly || !s.boss)){
        // 换位后顺势折返，让两条攻击线分开。
        reverse=s.reverse;turnUntil=s.now+.235;
      }
      if(s.skill>=100 && lastStep%4===0 && (s.bar<36 || s.boss)){
        await page.keyboard.press('e');casts++;
      }
    }
    await move(s.now<turnUntil?reverse:s.move);
    if(s.swap && s.swap.t<prevSwap){swaps++;if(s.swap.perfect)perfectSwaps++;}
    prevSwap=s.swap?.t??Infinity;
    if(s.boss){
      arrival ||= s.now;bossId=s.boss.id;
      const {x,y,hp,born,flash,hurt,spread}=s.boss;
      if(born===1 && y>185 && y<755 && x>168 && x<1272){
        const score=(s.now-arrival>1.9?4:0)+(s.link?1:0)+Math.min(2,Math.abs(x-720)/125)
          +Math.min(5,spread)-flash*1.7-hurt*4+3*(1-Math.abs(hp-.58))+(s.horizontal>2.6?1:0);
        capture('boss',score,s.bar);
      }
    }else if(s.swap?.perfect && s.swap.burst && s.swap.t>.07 && s.swap.t<.17 && !s.link){
      capture('swap',Math.min(5,s.swap.span)+Math.min(4.2,s.horizontal),s.bar);
    }else if(s.link?.paths && !s.swap && s.link.t>.22 && s.distance>3.3){
      capture('star-link',Math.min(6,s.horizontal)+(s.link.t<1.25?1.6:0)+Math.min(2,s.distance/3),s.bar);
    }
    await wait(s.next?.left<.08?6:25);
  }
  await move([]);
  await pending;
  await page.waitForFunction(()=>['shop','dead'].includes(window.__game.game.state),null,{timeout:10000});
  const stats=await page.evaluate(()=>{
    const g=window.__game.game;
    const {diff,levelsCleared,kills,bosses,notesHit,notesMissed,maxStreak}=g.run;
    return {charId:g.charId,diff,levelsCleared,kills,bosses,notesHit,notesMissed,maxStreak,hp:g.player.hp,state:g.state};
  });
  const result={...stats,bossId,elapsedSeconds:Math.round((Date.now()-start)/1000),
    space,accent,swaps,perfectSwaps,casts,shotBars:Object.fromEntries([...shots].map(([id,s])=>[id,s.bar]))};
  console.log(result);
  assert.equal(stats.levelsCleared,1);
  assert.equal(stats.charId,'gemini');
  assert(perfectSwaps && casts && bossId);
  for(const id of ['swap','star-link','boss'])assert(shots.has(id),id);
  await page.waitForTimeout(1100);
  shots.set('clear',{png:await page.screenshot()});
  assert.deepEqual(errors,[]);
  if(warnings.size)console.warn([...warnings]);
  await mkdir(destination,{recursive:true});
  for(const [id,{png}] of shots)await sharp(png).webp({quality:95}).toFile(destination+'/'+id+'.webp');
  await writeFile(destination+'/play.json',JSON.stringify(result,null,2)+'\n');
}

// node tools/review-round6.mjs audio。独立导出音效，方便核对两个方向和半拍应答。
async function audio(){
  const page=await browser.newPage();
  await page.goto(url);
  const {rate,pcm,peak,levels}=await page.evaluate(async()=>{
    const {Music}=await import('/src/audio/music.js');
    const rate=32000, ctx=new OfflineAudioContext(2,rate*7.5,rate);
    const m=new Music();
    m.init(ctx);m.game={charId:'gemini'};
    for(const step of [1,9]){
      const time=step*m.stepDur;
      if(step===9)m.sfx('perfect',{time,step});
      m.sfx('swap',{time,step,right:step===1,perfect:step===9});
      m.sfx('dash',{time,step});
    }
    m.sfx('skill',{time:m.barDur,step:16});
    for(let step=16;step<48;step+=2)m.sfx('link',{time:step*m.stepDur,step});
    const out=await ctx.startRendering(), bytes=new Uint8Array(out.length*4);
    const view=new DataView(bytes.buffer), levels=[];
    let peak=0,bin='';
    for(let ch=0;ch<2;ch++){
      const samples=out.getChannelData(ch);
      for(let i=0;i<samples.length;i++){
        peak=Math.max(peak,Math.abs(samples[i]));
        view.setInt16(i*4+ch*2,Math.round(samples[i]*32767),true);
      }
      levels.push([1,9,16,30,44,46].map(step=>{
        const i=step*m.stepDur*rate,s=samples.subarray(i,i+rate*.2);
        return Math.sqrt(s.reduce((a,v)=>a+v*v,0)/s.length);
      }));
    }
    for(let i=0;i<bytes.length;i+=16384)bin+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return {rate,pcm:btoa(bin),peak,levels};
  });
  assert(peak>0 && peak<1 && levels.flat().every(v=>v>.001));
  assert(levels[0][4]>levels[1][4] && levels[0][5]<levels[1][5]);
  console.log('Stereo peak',peak,'RMS',levels);
  const data=Buffer.from(pcm,'base64'), header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);
  header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);
  header.write('data',36);header.writeUInt32LE(data.length,40);
  await mkdir(folder,{recursive:true});
  await writeFile(folder+'/gemini.wav',Buffer.concat([header,data]));
}
try{
  if(process.argv[2]==='audio')await audio();
  else await play();
}finally{await browser.close();}
