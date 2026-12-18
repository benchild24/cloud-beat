// 先启动 5190 开发服务器。使用与 review-art.mjs 相同的 Playwright、Chrome 和 sharp。
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), sharp = require('sharp');
const folder = 'docs/art/round5', base = 'http://127.0.0.1:5190/';
const errors = [], warnings = new Set();
await mkdir(folder,{recursive:true});
const browser = await chromium.launch({channel:'chrome',headless:true});
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));

async function open(diff, id='claude', scale=1) {
  const p = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:scale});
  await p.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  p.on('pageerror',e=>{errors.push(e.message); console.error(e);});
  p.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text()); console.error(m.text());}
    if(m.type()==='warning')warnings.add(m.text().slice(0,200));
  });
  await p.goto(base);
  await p.click('[data-a=start]');
  await p.click('.roster [data-id="'+id+'"]');
  await p.waitForSelector('.doll[data-loaded="'+id+'"]');
  await p.click('.profile button');
  await p.click('.diff-card.d-'+diff);
  await p.waitForFunction(()=>window.__game.game.state==='combat' && window.__game.world.hero.rig?.loaded);
  return p;
}

async function shot(p,name) {
  const png = await p.screenshot({type:'png'});
  await sharp(png).webp({quality:93}).toFile(folder+'/'+name+'.webp');
}

// 这一路只读游戏状态。走位、踩拍、技能全部用 Chrome 键盘，不跳小节、不改存档或数值。
async function play() {
  const p = await open('normal');
  const start = Date.now(), down = new Set(), seen = new Set();
  let lastStep=-1, bar=-1, space=0, accent=0, skill=0, arrival=0;
  const pending=[];
  const capture = name => {
    if(seen.has(name))return;
    seen.add(name);
    pending.push(shot(p,name));
  };
  while(Date.now()-start<220000) {
    const s = await p.evaluate(()=>{
      const {game:g}=window.__game, now=g.songNow(), r=g.run;
      const note=g.chart.notes.find(n=>!n.state && n.t>now-.067);
      const b=g.boss||g.bosses[0], p=g.player;
      // 平时绕场，遇到首领后在附近转圈，避免一路冲到边缘。
      const a=now*(b?1.33:.89), radius=b?3.55:6;
      const dx=(b?.x||0)+radius*Math.cos(a)-p.x, dz=(b?.z||0)+radius*Math.sin(a)-p.z;
      return {state:g.state, bar:g.levelBar, boss:g.boss?.bossId, mini:b?.mini, bossBar:g.bossBar,
        hp:p.hp, skill:r.skill, streak:r.streak, hit:r.notesHit, missed:r.notesMissed, bossHP:b?.hp/b?.maxHp,
        move:[dx<-.86?'a':dx>.86?'d':'',dz<-.86?'w':dz>.86?'s':''].filter(Boolean),
        next:note&&{left:note.t-now,step:note.step,type:note.type,lv:note.lv}};
    });
    if(s.state!=='combat')break;
    if(s.bar!==bar) {
      bar=s.bar;
      if(bar%4===0)console.log('bar',bar,'HP',s.hp,'hits',s.hit,'misses',s.missed,s.boss||'');
    }
    if(errors.length)throw Error(errors[0]);
    if(s.next && s.next.left<.012 && lastStep!==s.next.step){
      lastStep=s.next.step;
      if(s.next.type==='a'){await p.keyboard.press('k'); accent++;}
      else {await p.keyboard.press('Space'); space++;}
      if(s.skill>=100 && (s.mini||s.boss||bar<40)) {await p.keyboard.press('e');skill++;}
      if(s.streak===9)capture('tier-up');
    }
    for(const k of down)if(!s.move.includes(k)){await p.keyboard.up(k);down.delete(k);}
    for(const k of s.move)if(!down.has(k)){await p.keyboard.down(k);down.add(k);}
    if(s.mini && s.bossHP<.84)capture('normal-mini');
    if(s.boss){
      arrival ||= Date.now();
      if(Date.now()-arrival>2000 || s.bossHP<.45)capture('normal-boss');
      if(s.next?.type==='a' && s.next.left>.2)capture('normal-accent');
    }
    await sleep(s.next?.left<.07?7:30);
  }
  await Promise.all(pending);
  for(const key of down)await p.keyboard.up(key);
  await p.waitForFunction(()=>['shop','dead'].includes(window.__game.game.state),null,{timeout:9000});
  const result=await p.evaluate(()=>{
    const g=window.__game.game, {diff,levelsCleared,kills,bosses,notesHit,notesMissed,maxStreak}=g.run;
    return {diff,levelsCleared,kills,bosses,notesHit,notesMissed,maxStreak,hp:g.player.hp,state:g.state};
  });
  Object.assign(result,{elapsedSeconds:Math.round((Date.now()-start)/1000),space,accent,skill});
  console.log(result);
  await p.waitForTimeout(1400);
  await shot(p,result.state==='shop'?'normal-clear':'normal-defeat');
  assert.equal(result.levelsCleared,1);
  assert(seen.has('normal-boss') && space && skill);
  await writeFile(folder+'/play.json',JSON.stringify(result,null,2)+'\n');
  await p.close();
}

// 第二条路径用任务单里的跳小节方法，先看随机噩梦首领，再布置可重复的护盾场景。
async function inspectNightmare(){
  const p=await open('nightmare');
  await p.evaluate(()=>{window.__game.game.levelBar=43;});
  await p.waitForFunction(()=>window.__game.game.boss?.born===1);
  await p.keyboard.down('a');
  await p.waitForTimeout(180);
  await p.keyboard.up('a');
  await shot(p,'nightmare-arrival');
  const boss=await p.evaluate(()=>{
    const g=window.__game.game, b=g.boss;
    return {id:b.bossId,affixes:b.affixes,level:g.levelNo,
      bar:[...document.querySelectorAll('.boss-bar .affix')].map(e=>e.dataset.affix),
      banner:[...document.querySelectorAll('.banner .affix')].map(e=>e.dataset.affix)};
  });
  assert.deepEqual(boss.affixes,boss.banner);
  assert.deepEqual(boss.affixes,boss.bar);
  console.log('Nightmare',boss);
  const held=new Set();
  let grade='', pressedK=0;
  for(let i=0;i<28;i++){
    const n=await p.evaluate(()=>{
      const g=window.__game.game,b=g.boss,p=g.player,now=g.songNow();
      const next=g.chart.notes.find(n=>!n.state && n.t>now-.04);
      if(!b || g.state!=='combat' || !next)return null;
      const t=now*1.1;
      return {left:next.t-now,lv:next.lv,type:next.type,
        dx:b.x-p.x+3.97*Math.cos(t),dz:b.z-p.z+3.97*Math.sin(t)};
    });
    if(!n)break;
    const move=[n.dx>.8?'d':n.dx<-.8?'a':'',n.dz>.8?'s':n.dz<-.8?'w':''].filter(Boolean);
    for(const k of held)if(!move.includes(k)){await p.keyboard.up(k);held.delete(k);}
    for(const k of move)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}
    await sleep(Math.max(0,n.left*1000-8));
    await p.keyboard.press(n.type==='a'?'k':'Space');
    if(n.type==='a')pressedK++;
    if(n.lv>=4 && n.type==='a' && !grade){
      await p.waitForTimeout(103);
      grade=await p.locator('.judgement').innerText();
      await shot(p,'nightmare-boss');
      break;
    }
  }
  console.log('Nightmare accents',pressedK,'grade',grade);
  assert(pressedK>0 && grade);
  for(const k of held)await p.keyboard.up(k);
  await p.keyboard.press('Escape');
  // 暂停时读结算快照。放弃后游戏仍可能在后台累计漏拍。
  const {max,accuracy}=await p.evaluate(()=>{
    const r=window.__game.game.run;
    return {max:r.maxStreak,accuracy:(100*r.notesHit/(r.notesHit+r.notesMissed)).toFixed(1)+'%'};
  });
  await p.click('[data-a=quit]');
  await p.waitForSelector('.performer[data-loaded]');
  await p.waitForTimeout(420);
  const stats=await p.evaluate(()=>Object.fromEntries(Array.from(document.querySelectorAll('.r-stats div'),n=>[n.firstChild.textContent,n.lastChild.textContent])));
  assert.equal(stats['最高连击'],String(max));
  assert.equal(stats['踩中率'],accuracy);
  assert.equal(stats['难度'],'噩梦');
  await checkResult(p,'result');
  await p.close();
}

async function checkResult(p,name){
  for(const [width,height] of [[1440,900],[920,600],[393,852],[320,568]]){
    await p.setViewportSize({width,height});
    await p.waitForTimeout(280);
    const bounds=await p.evaluate(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect();
      const a=r('.performer canvas'), b=r('.result-box');
      return {overlap:a.right>b.left && a.bottom>b.top, top:b.top, right:b.right, left:b.left,
        scroll:document.querySelector('.screen.result').scrollHeight};
    });
    assert(!bounds.overlap && bounds.left>=0 && bounds.right<=width && bounds.top>=0,JSON.stringify(bounds));
    if(width===1440 || width===393)await shot(p,name+(width===393?'-mobile':''));
  }
}

async function statusReview(){
  const p=await open('nightmare','whale');
  await p.evaluate(()=>{
    const {game:g}=window.__game;
    g.run.levelIdx=7;
    g.resetField();g.startLevel();
  });
  await p.waitForFunction(()=>window.__game.game.state==='combat');
  await p.evaluate(()=>{
    const {game:g}=window.__game;
    g.levelBar=44;
    const b=g.spawnBoss(g.level.boss,false);
    b.x=6.4;b.z=g.player.z+1.6;
    // 集中检查三个词缀。独立调试局的布景不作为通关数据。
    const traits=['armored','huge','shield'];
    g.applyBossAffixes(b,traits.filter(id=>!b.affixes.includes(id)));
    b.affixes=traits;
    b.shieldMax=b.maxHp*.15;b.shieldHp=b.shieldMax*.74;
    g.hud.banner(b.bossDef.name,'');g.updateBossBar();
    g.player.inv=35;
  });
  await p.waitForTimeout(640);
  await shot(p,'fortress-arrival');
  await p.waitForTimeout(1860);
  await p.waitForFunction(()=>window.__game.game._numT<=0);
  const hit=await p.evaluate(()=>{
    const g=window.__game.game, b=g.boss, p=g.player;
    b.x=p.x+5.2;b.z=p.z+1.2;
    b.shieldHp=b.shieldMax*.68;
    let hit;
    const types=['slime','bot','firewall','trojan','bat','worm','snail'];
    for(const [i,t] of types.entries()) {
      const a=1.5+Math.PI*i/6;
      const e=g.spawnEnemy(t,p.x+Math.cos(a)*7.4,p.z+Math.sin(a)*4.9,null,true);
      e.born=1;
      if(i%2===1){e.burn=13;e.burnT=1.875;}
      if(t==='firewall'){
        g.damage(e,19,null);
        hit={armor:e.armor,reduction:e.armorHit,number:g.hud.floats.find(f=>f.el.classList.contains('blocked'))?.el.textContent};
      }
    }
    return hit;
  });
  console.log('Armor hit',hit);
  await p.waitForTimeout(124);
  await shot(p,'armor-shield');
  assert(await p.locator('.firewall').isVisible());
  assert(await p.locator('.float.blocked').count());
  await p.evaluate(()=>{
    const {game:g}=window.__game,b=g.boss;
    g.damage(b,b.shieldHp+130,null);
  });
  await p.waitForTimeout(132);
  await shot(p,'shield-break');
  assert(await p.locator('.firewall').isHidden());
  assert(await p.locator('.float.shatter').count());
  await p.waitForFunction(()=>window.__game.game.chart.notes.some(n=>!n.state && n.lv===6 && n.t-window.__game.game.songNow()<1));
  await p.setViewportSize({width:393,height:852});
  await p.waitForTimeout(310);
  await shot(p,'compact');
  await p.close();
}

// 结算高像素密度回归、独立的 Gemini 外观检验与物品图集校样。
async function extras(){
  const p=await open('hard','whale',2);
  await p.setViewportSize({width:920,height:600});
  await p.keyboard.press('Escape');
  await p.click('[data-a=quit]');
  await p.waitForSelector('.performer[data-loaded]');
  await p.waitForTimeout(320);
  assert.equal(await p.locator('.r-stats b').last().innerText(),'—');
  const size=await p.locator('.performer canvas').evaluate(c=>({
    buffer:c.width, display:c.clientWidth, right:c.getBoundingClientRect().right,
    card:document.querySelector('.result-box').getBoundingClientRect().left
  }));
  assert(size.buffer===2*size.display && size.right<size.card,JSON.stringify(size));
  console.log('DPR 2 result',size);
  await shot(p,'result-2x');
  await p.close();

  const q=await open('normal','whale');
  await q.evaluate(async()=>{
    const {world,game:g}=window.__game;
    const draw=world.hero.show.bind(world.hero);
    world.hero.show=(_, ...args)=>draw('gemini',...args);
    const {portrait}=await import('/src/render/portraits.js');
    portrait(g.hud.el.avatar,'gemini');
    g.hud.el.art.innerHTML=(await import('/src/ui/art.js')).icon('skill-gemini');
    g.hud.el.skillName.textContent='双生 · 外观预览';
    const label=document.createElement('div');
    label.textContent='Gemini 外观预览 · 沿用鲸鱼娘玩法';
    label.style.cssText='position:fixed;right:18px;top:76px;font:bold 14px Microsoft YaHei;color:white;padding:8px 14px;background:#351c64db;border-radius:20px';
    document.body.append(label);
  });
  await q.waitForFunction(()=>window.__game.world.hero.rig.id==='gemini' && window.__game.world.hero.rig.loaded);
  await q.waitForSelector('.banner.hidden',{state:'attached'});
  await q.waitForFunction(()=>Math.abs(window.__game.music.beatFloat()%2-1)>.8);
  await shot(q,'gemini');
  // 在正常判定窗口内分别打出完美、不错、断连。
  const tap=async(good=false,wrong=false)=>{
    const handle=await q.waitForFunction(good=>{
      const g=window.__game.game, now=g.songNow();
      const n=g.chart.notes.find(n=>!n.state && n.t>now-.01);
      if(!n || n.t-now>(good ? .15 : .015)) return false;
      return n.type;
    },good);
    const type=await handle.jsonValue();
    await q.keyboard.press((type==='a')!==wrong?'k':'Space');
  };
  for(let i=0;i<6;i++)await tap();
  await tap(true);
  await q.waitForTimeout(40);
  assert.equal(await q.locator('.judgement').getAttribute('data-grade'),'good');
  await shot(q,'good');
  // 截图与编码可能跨过下一个音符，先确认本次断连前确实已升档。
  for(let i=0;i<12 && await q.evaluate(()=>window.__game.game.run.streak<5);i++)await tap();
  await tap(false,true);
  await q.waitForTimeout(45);
  assert.equal(await q.locator('.judgement').getAttribute('data-grade'),'miss');
  assert.equal(await q.locator('.counter strong').innerText(),'0');
  assert.match(await q.locator('.tier-cue').innerText(),/连击中断/);
  await shot(q,'break');
  const quality=await q.evaluate(()=>{
    const {world:w}=window.__game;
    const sample=(count,dt)=>{
      for(let i=0;i<count;i++)w.sampleFrame(dt);
      return [w.quality,w.art.quality,w.foes.quality,w.bloom.enabled];
    };
    return [sample(95,1/30),sample(850,1/60)];
  });
  assert.deepEqual(quality,[[2,2,2,false],[0,0,0,true]]);
  console.log('Quality downgrade and recovery',quality);
  await q.close();

  const sheet=await browser.newPage({viewport:{width:1220,height:220}});
  await sheet.goto(base+'docs/art/catalog.html');
  await sheet.evaluate(async()=>{
    const ids=['fireopal','spinel','heatgun','screwdriver','pentest','overvolt','quantum'];
    const cards=ids.map(id=>document.querySelector('[data-art="'+id+'"]').closest('button'));
    document.body.replaceChildren(...cards);
    document.body.style.cssText='display:grid;grid-template-columns:repeat(7,1fr);gap:10px;padding:20px;height:220px';
    for(const c of cards)c.firstElementChild.style.cssText+=';width:116px;height:116px';
    await document.fonts.ready;
  });
  await sheet.waitForTimeout(260);
  await shot(sheet,'workbench');
  await sheet.close();
}

// 浏览器原生 Web Audio 离线渲染。前三段每段两小节，末尾依次独奏护甲、破盾和断连。
async function audioReview(){
  const p=await browser.newPage();
  await p.goto(base);
  const {rate,pcm,peak,rms}=await p.evaluate(async()=>{
    const {Music}=await import('/src/audio/music.js');
    const {Chart}=await import('/src/game/rhythm.js');
    const rate=24000, ctx=new OfflineAudioContext(1,rate*18,rate);
    const m=new Music(), chart=new Chart();
    m.init(ctx); m.started=true; m.startTime=0;
    const g={state:'combat',levelBar:0,chart,run:{loot:[],resonance:0},sets:[],weapons:[],
      bosses:[],xmarks:[],enemies:[],warnings:[],boss:null};
    m.observe(g);
    m.setIntensity(2);
    chart.fill(5,m.stepDur,bar=>[1,1,3,3,6,6][bar],()=>.4);
    for(let step=0;step<96;step++){
      const bar=Math.floor(step/16), t=step*m.stepDur;
      g.levelBar=bar;
      if(step===64){m.bossStart=bar;g.boss={enraged:true};}
      g.run.resonance=[0,0,1,3,5,7][bar];
      // 离线安排音效时当前时钟固定为零，读当前正在写入的小节和弦。
      m.currentChord=()=>m.chordAt(step);
      m._composeStep(step,t);
      if(step>=32 && step%16===0)m.sfx('synergy',{time:t});
    }
    m.sfx('armor',{time:15.35});
    m.sfx('shatter',{time:15.98});
    m.sfx('drop',{time:16.88});
    const samples=(await ctx.startRendering()).getChannelData(0);
    const bytes=new Uint8Array(2*samples.length), view=new DataView(bytes.buffer);
    let peak=0, bin='';
    for(const [i,x] of samples.entries()){
      peak=Math.max(peak,Math.abs(x));
      view.setInt16(i*2,Math.round(32767*x),true);
    }
    const rms=[[0,5],[5,10],[10,15],[15.35,15.55],[15.98,16.4],[16.88,17.14]].map(([a,b])=>{
      const s=samples.subarray(Math.round(a*rate),Math.round(b*rate));
      return Math.sqrt(s.reduce((sum,x)=>sum+x*x,0)/s.length);
    });
    for(let i=0;i<bytes.length;i+=16384)bin+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return {rate,pcm:btoa(bin),peak,rms};
  });
  console.log('Audio peak',peak,'RMS',rms);
  assert(peak>0 && peak<1 && rms.every(v=>v>.001));
  const data=Buffer.from(pcm,'base64'), header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);
  header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
  header.write('data',36);header.writeUInt32LE(data.length,40);
  await writeFile(folder+'/rhythm.wav',Buffer.concat([header,data]));
  await p.close();
}

try {
  const mode=process.argv[2] || 'play';
  if(mode==='play')await play();
  else if(mode==='nightmare')await inspectNightmare();
  else if(mode==='status')await statusReview();
  else if(mode==='extras')await extras();
  else if(mode==='audio')await audioReview();
  else throw Error('Expected play, nightmare, status, extras or audio');
  console.log('Warnings:',[...warnings]);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
