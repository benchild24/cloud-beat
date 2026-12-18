import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright'), sharp=require('sharp');
const byEar = process.argv[2]==='mix';
const folder='docs/art/round7'+(byEar?'/mix':''), url='http://127.0.0.1:5190/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));


// 游戏原音源，固定选取谱面中的小节，读回实际排入的每一声鼓。
async function audio() {
  const page = await browser.newPage();
  await page.goto(url);
  const {rate, pcm, peak, levels, score} = await page.evaluate(async () => {
    const {Music} = await import('/src/audio/music.js');
    const {Chart, PATTERNS} = await import('/src/game/rhythm.js');
    const rate = 44100, ctx = new OfflineAudioContext(2, rate*30, rate);
    const m = new Music();
    m.init(ctx); m.startTime = 0;
    const chart = new Chart(), score = [];
    const g = {state:'combat', chart, run:{resonance:0}, levelBar:1, enemies:[], weapons:[], bosses:[], warnings:[], xmarks:[]};
    m.game = g;
    const drums = [];
    for (const name of ['kick','snare']) {
      const original = m[name].bind(m);
      m[name] = (dest,t,v) => { drums.push([name,t]); original(dest,t,v); };
    }
    const plan = [1,1,2,2,3,3,4,4,5,5,6,6];
    for (const [bar,lv] of plan.entries()) {
      const variation = bar % 3;
      chart.fill(bar,m.stepDur,()=>lv,()=>(variation+.5)/3);
      g.run.resonance = [0,1,2,3,4,5,0,3,4,5,6,7][bar];
      if (bar===4) { m.bossStart=4; g.boss={}; }
      if (bar===6) m.sfx('drop',{time:bar*m.barDur});
      if (bar===8) g.boss.enraged=true;
      for(let s=bar*16;s<(bar+1)*16;s++) m._composeStep(s,s*m.stepDur);
      score.push({at:bar*m.barDur,lv,pattern:PATTERNS[lv][variation],tier:g.run.resonance});
    }
    if (JSON.stringify(drums)!==JSON.stringify(chart.notes.map(n=>[n.type==='a'?'kick':'snare',n.t]))) throw Error('鼓谱不一致');
    const out = await ctx.startRendering(), bytes = new Uint8Array(out.length*4);
    const view = new DataView(bytes.buffer), levels = [];
    let peak=0,bin='';
    for(let ch=0;ch<2;ch++){
      const samples=out.getChannelData(ch);
      for(let i=0;i<samples.length;i++){
        const tail=Math.min(1,(samples.length-i)/(rate*.19));
        peak=Math.max(peak,Math.abs(samples[i]));
        view.setInt16(i*4+ch*2,Math.round(tail*samples[i]*32767),true);
      }
      levels.push(plan.map((_,bar)=>{
        const i=bar*rate*m.barDur,s=samples.subarray(i,i+rate*m.barDur);
        return +Math.sqrt(s.reduce((a,v)=>a+v*v,0)/s.length).toFixed(4);
      }));
    }
    for(let i=0;i<bytes.length;i+=16384)bin+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return {rate,pcm:btoa(bin),peak,levels,score};
  });
  console.log('Stereo peak',peak,'RMS',levels);
  assert(peak>0 && peak<1 && levels.flat().every(v=>v>.001));
  const data=Buffer.from(pcm,'base64'), header=Buffer.alloc(44);
  // 独立核对成品而非仅检查发声回调。读取每格最初 36ms 的高频瞬态，计入压限器的前瞻延迟。
  const bins={a:[],t:[],'.':[]};
  const pattern=score.map(o=>o.pattern).join('');
  for(let i=0;i<pattern.length;i++){
    const start=Math.round((i*2.5/16+.006)*rate),count=Math.floor(.036*rate);
    let power=0,prev=0;
    for(let j=start;j<start+count;j++){
      const value=(data.readInt16LE(j*4)+data.readInt16LE(j*4+2))/65536;
      if(j!==start)power+=(value-prev)**2;
      prev=value;
    }
    bins[pattern[i]].push(10*Math.log10(power/count));
  }
  const transients={};
  for(const [key,a] of Object.entries(bins)){
    a.sort((x,y)=>x-y);
    transients[key]={steps:a.length,medianDb:+a[a.length>>1].toFixed(2)};
  }
  const separationDb=+(Math.min(...bins.a,...bins.t)-Math.max(...bins['.'])).toFixed(2);
  console.log({transients,separationDb});
  assert(separationDb>3,'混音瞬态与空格相差不足 3 dB');
  await writeFile(folder+'/score.json',JSON.stringify({peak,levels,score,transients,separationDb},null,2)+'\n');
  header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);
  header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);
  header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);
  header.write('data',36);header.writeUInt32LE(data.length,40);
  await mkdir(folder,{recursive:true});
  await writeFile(folder+'/battle.wav',Buffer.concat([header,data]));
  const html=await readFile(folder+'/index.html','utf8');
  await writeFile(folder+'/index.html',html.replace(/const patterns = .+?;/,'const patterns = '+JSON.stringify(score.map(o=>o.pattern))+';'));
}

await mkdir(folder,{recursive:true});
try {
  if(process.argv[2]==='audio') await audio();
  else if (process.argv[2]==='listen') await listen();
  else if (process.argv[2]==='assets') await assets();
  else if (process.argv[2]==='models') await models();
  else if (process.argv[2]==='studio') await studio();
  else if (process.argv[2]==='bag') await bagCheck();
  else await play();
} finally { await browser.close(); }

// 独立 Chrome 配置。只读取运行状态，用菜单、键盘和鼠标完成两关。
async function openGame() {
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[], warnings=new Set();
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  p.on('console',m=>{
    if(m.type()==='error'){console.error(m.text());errors.push(m.text());}
    if(m.type()==='warning')warnings.add(m.text().slice(0,180));
  });
  await p.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  await p.goto(url);
  await p.waitForFunction(()=>!!window.__game);
  await p.click('[data-a=start]');
  return {p,errors,warnings};
}
async function choose(p,id) {
  await p.click('.roster [data-id='+id+']');
  await p.waitForSelector('.doll[data-loaded='+id+']');
  await p.click('.profile button');
  await p.click('.diff-card.d-normal');
  await p.waitForFunction(()=>window.__game.game.state==='combat' && window.__game.world.hero.rig?.loaded);
}
async function save(p,name) {
  const png=await p.screenshot();
  await sharp(png).webp({quality:94}).toFile(folder+'/'+name+'.webp');
}
async function cards(p,round){
  await p.waitForSelector('#shop:not(.hidden)');
  await p.mouse.move(0,0);
  await wait(490);
  let steps=0;
  while (await p.locator('.talent-pick:not(.hidden)').count()) {
    if(++steps>8) throw Error('升级面板未退出');
    const upgrade=await p.locator('.upgrade-box:visible').count();
    if(upgrade && steps===1)await save(p,'upgrade');
    const options=p.locator('.talent-card:visible');
    const selected=await options.evaluateAll(xs=>xs.map((b,i)=>({i,score:(b.textContent.includes('伤害')?3:0)+(b.textContent.includes('生命')?2:0)+Number(b.className.match(/ t(\d)/)?.[1]||0)})).sort((a,b)=>b.score-a.score)[0].i);
    await options.nth(selected).click();
    await wait(420);
  }
  console.log('choices',round,steps);
}
async function trade(p) {
  const before=await p.evaluate(()=>{
    const {game:g}=window.__game;
    const single=g.bag.items.filter(it=>window.__game.ITEMS[it.id].shape.length===1);
    return (single.length>=2?single:g.bag.items.filter(it=>['keycap','projector'].includes(it.id))).map(({uid,id,x,y})=>({uid,id,x,y}));
  });
  const [a,b]=before;
  assert(b, '需要两件能交换的物品');
  const pos=async it=>{
    const r=await p.locator('.grid [data-uid="'+it.uid+'"]').boundingBox();
    return [r.x+Math.min(r.width,r.height)/2,r.y+Math.min(r.width,r.height)/2];
  };
  const src=await pos(a),dst=await pos(b);
  await p.mouse.move(...src);await p.mouse.down();await p.mouse.move(...dst,{steps:20});
  await p.mouse.up();
  const swapped=await p.evaluate(([a,b])=>{
    const g=window.__game.game;
    return g.bag.occupant(a.x,a.y)?.uid===b.uid&&g.bag.occupant(b.x,b.y)?.uid===a.uid;
  },[a,b]);
  console.log('backpack exchange',a,b,swapped);
  assert(swapped);
  const offers=p.locator('.offer:not(.poor):not(.sold)');
  const weapon=offers.filter({has:p.locator('.o-kind',{hasText:'武器'})});
  const offer=(await weapon.count()?weapon:offers).first();
  let bought;
  if(await offer.count()){
    bought=await offer.locator('.o-name').innerText();
    await offer.locator('.buy').click();
    await p.waitForSelector('.offer.sold');
  }
  await p.mouse.move(0,0);
  await wait(2410);
  await save(p,'backpack');
  return {a,b,swapped,bought};
}
async function play(){
  const {p,errors,warnings}=await openGame();
  const character=byEar?'claude':process.argv[2]||'claude';
  await choose(p,character);
  const report={difficulty:'normal',character,stages:[],errors};
  let onDrum=null;
  if(byEar){
    report.input='Web Audio master mix transients only for Space, no chart access';
    await p.exposeFunction('pressWhenHeard',()=>onDrum?.());
    await attachListener(p);
  }
  const held=new Set();
  const move=async keys=>{
    for(const k of held)if(!keys.includes(k)){await p.keyboard.up(k);held.delete(k);}
    for(const k of keys)if(!held.has(k)){await p.keyboard.down(k);held.add(k);}
  };
  for(const level of [1,2]){
    await p.waitForFunction(()=>window.__game.game.state==='combat');
    const start=Date.now(), seen=new Set(), captures=new Map();
    let casts=0,space=0,boss,bar=-1,shot,lastShot=0;
    let skillReady=false;
    if(byEar)onDrum=async()=>{
      space++;
      await p.keyboard.press('Space');
      if(skillReady){skillReady=false;await p.keyboard.press('e');casts++;}
    };
    const capture=(name,score)=>{
      if(shot || Date.now()-lastShot<670 || captures.get(name)?.score>=score)return;
      lastShot=Date.now();
      shot=p.screenshot().then(png=>captures.set(name,{score,png})).finally(()=>shot=null);
    };
    while(Date.now()-start<245000){
      const s=await p.evaluate(byEar=>{
        const {game:g,world:w}=window.__game,now=byEar?performance.now()/1000:g.songNow(),p=g.player;
        const b=g.boss||g.bosses[0];
        const angle=now*(b?1.02:.86),r=b?5.45:7.6;
        const dx=(b?.x||0)+r*Math.cos(angle)-p.x,dz=(b?.z||0)+r*Math.sin(angle)-p.z;
        const n=byEar?null:g.chart.notes.find(n=>!n.state&&n.t>now-.086);
        const screen=b&&w.project(b.x,1.6,b.z);
        const cast=w.art.cast;
        return {state:g.state,bar:g.levelBar,hp:p.hp,skill:g.run.skill,hits:g.run.notesHit,
          move:[dx<-.8?'a':dx>.8?'d':'',dz<-.8?'w':dz>.8?'s':''].filter(Boolean),
          note:n&&{left:n.t-now,step:n.step}, enemies:g.enemies.length,
          boss:g.boss&&{id:b.bossId,life:b.hp/b.maxHp,x:screen.x,y:screen.y,born:b.born,flash:b.flash},
          cast:cast&&{t:cast.t,perfect:cast.perfect},hurt:p.hurtT,hero:w.project(p.x,1,p.z).x};
      },byEar);
      skillReady=s.skill>=100 && (s.bar<36 || s.boss);
      if(errors.length)throw Error(errors.join('\n'));
      if(s.state!=='combat')break;
      if(bar!==s.bar){bar=s.bar;if(bar%8===0)console.log('stage',level,'bar',bar,'hp',s.hp,'hits',s.hits);}
      if(s.note&&s.note.left<.014&&!seen.has(s.note.step)){
        seen.add(s.note.step);space++;
        await p.keyboard.press('Space');
        if(s.skill>=100&&s.note.step%4===0&&(bar<36||s.boss)){
          await p.keyboard.press('e');casts++;
        }
      }
      await move(s.move);
      if(s.cast?.t>.135&&s.cast.t<.46)capture('skill',s.enemies*.1+(s.cast.perfect?3:0)-Math.abs(.23-s.cast.t)*4);
      else if(s.boss){
        boss=s.boss.id;
        const {x,y,life,born,flash}=s.boss;
        if(born>=1&&y>181&&y<740&&x>132&&x<1310)capture('boss',Math.abs(x-s.hero)/115+3-3*Math.abs(.54-life)-s.hurt*3-flash-(s.cast?2:0));
      }else if(bar>5&&bar<43&&!s.cast&&s.enemies>7)capture('combat',s.enemies-s.hurt*4);
      await wait(s.note?.left<.085?5:21);
    }
    onDrum=null;
    await move([]);await shot;
    await p.waitForFunction(()=>['shop','dead'].includes(window.__game.game.state),null,{timeout:13000});
    const stats=await p.evaluate(()=>{
      const {game:g}=window.__game;
      const {levelsCleared,kills,bosses,notesHit,notesMissed,maxStreak,plv,diff}=g.run;
      return {levelsCleared,kills,bosses,notesHit,notesMissed,maxStreak,plv,diff,hp:g.player.hp};
    });
    console.log(stats,{casts,space,boss});
    if (stats.levelsCleared!==level) {
      await writeFile(folder+'/'+character+'-attempt.json', JSON.stringify({...report,defeat:stats},null,2)+'\n');
    }
    assert.equal(stats.levelsCleared,level);
    assert.equal(stats.diff,'normal');assert(boss&&casts);
    for(const [id,{png}] of captures)await sharp(png).webp({quality:94}).toFile(folder+'/'+id+'-'+level+'.webp');
    report.stages.push({...stats,seconds:Math.round((Date.now()-start)/1000),boss,space,casts});
    await cards(p,level);
    if(level===1){
      report.shop=await trade(p);
      await p.click('.shop-right .next');
    }else{
      await p.mouse.move(0,0);await wait(1000);await save(p,'clear-2');
    }
    report.warnings=[...warnings];
    await writeFile(folder+'/play.json',JSON.stringify(report,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);console.log('two stages complete',report);
}

// 单独的模型检视，直接调用游戏渲染器的蒙皮和动作。
async function models(){
  const {p,errors}=await openGame();
  const data=await p.evaluate(async()=>{
    const {makeDoll,pose}=await import('/src/render/dolls/index.js');
    const T=await import('/node_modules/three/build/three.module.js');
    const sheet=document.createElement('canvas');
    sheet.width=4*384;sheet.height=3*240;
    const g=sheet.getContext('2d');
    const r=new T.WebGLRenderer({antialias:true});
    r.setSize(768,480);r.setClearColor(0x98b9ce);
    const cam=new T.OrthographicCamera(-.74,.74,.4625,-.4625,.01,50);
    for(const [i,id] of ['whale','claude','gpt','gemini'].entries()){
      const rig=makeDoll(id);
      await rig.ready;
      const scene=new T.Scene();scene.add(rig.model);
      for(const [j,[action,time,yaw]] of [['idle',.13,0],['walk',.28,.64],['skill',.47,-.51]].entries()){
        pose(rig,action,time,.23,time);
        rig.model.rotation.y=yaw;
        const y=1.67+rig.root.position.y*1.87;
        cam.position.set(0,y-1.2,12);cam.lookAt(0,y,0);
        r.render(scene,cam);
        g.drawImage(r.domElement,i*384,j*240,384,240);
      }
    }
    r.dispose();
    return sheet.toDataURL('image/webp',.96);
  });
  await writeFile(folder+'/'+(process.argv[3]||'collars')+'.webp',Buffer.from(data.split(',')[1],'base64'));
  assert.deepEqual(errors,[]);
}

// 与实玩互相隔离的展示存档，用固定物品核对形状、专属套装和拖动目标。
async function bagCheck(){
  const {p,errors}=await openGame();
  await choose(p,'claude');
  await p.evaluate(async()=>{
    const {game:g,shop}=window.__game, {Grid,newItem}=await import('/src/game/backpack.js');
    g.run.levelIdx=5;g.run.levelsCleared=6;g.run.shards=372;
    g.bag=new Grid(4,4);g.stash=new Grid(6,2);
    const add=(grid,id,tier,x,y,rot=0)=>{
      const it=newItem(id,tier);
      if(!grid.canPlace(it,x,y,rot))throw Error(id);
      grid.place(it,x,y,rot);
    };
    add(g.bag,'robodog',2,0,0);
    add(g.bag,'arm',0,2,0);
    add(g.bag,'c_scroll',0,3,1);
    add(g.bag,'c_lens',0,0,2);
    add(g.bag,'c_amulet',0,2,2);
    add(g.bag,'glasscannon',0,3,2);
    add(g.bag,'curved',1,0,3);
    add(g.bag,'roomba',1,3,3);
    add(g.stash,'cryolite',1,0,0);
    add(g.stash,'malachite',1,1,0);
    add(g.stash,'uav',1,2,0);
    add(g.stash,'chiller',1,4,0,1);
    add(g.stash,'lipo',0,5,0);
    add(g.stash,'malware',2,0,1);
    add(g.stash,'cryogun',1,1,1);
    g.recompute();g.state='shop';g.onWaveDone(false);
    shop.offers=['miner','c_lens','firmware','robodog','malachite'].map(id=>({it:newItem(id,2),locked:false,sold:false}));
    shop.render();
  });
  await wait(470);
  const position=async(grid,x,y)=>p.evaluate(([grid,x,y])=>{
    const {game,shop}=window.__game,rect=shop.el[grid].getBoundingClientRect(),c=rect.width/game[grid].w;
    return [rect.left+(x+.5)*c,rect.top+(y+.5)*c];
  },[grid,x,y]);
  const drag=async(src,dst)=>{
    await p.mouse.move(...src);await p.mouse.down();await p.mouse.move(...dst,{steps:13});await p.mouse.up();
    await p.mouse.move(0,0);
  };
  const occupant=async(grid,x,y)=>p.evaluate(([grid,x,y])=>window.__game.game[grid].occupant(x,y)?.id,[grid,x,y]);
  const checkLayout=async()=>{
    const info=await p.evaluate(()=>{
      const root=document.querySelector('#shop');
      const art=[...root.querySelectorAll('.item .icon img')];
      return {width:root.scrollWidth,window:innerWidth,overflow:[...root.querySelectorAll('*')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).slice(0,5).map(el=>[el.className,el.getBoundingClientRect().right]),missing:art.filter(el=>!el.naturalWidth).map(el=>el.dataset.art),
        cost:root.querySelector('.offer .cost')?.textContent,gear:root.querySelector('.exclusives').innerText};
    });
    console.log(info);assert.deepEqual(info.missing,[]);assert.match(info.cost,/代价/);assert.match(info.gear,/3\/3/);
    assert(info.width<=info.window+1);
  };
  await p.mouse.move(0,0);await checkLayout();
  await save(p,'equipment');
  // L 形空位中的单格装备拖到暂存栏互换，然后换回。
  const slot=await position('bag',3,1), temp=await position('stash',5,0);
  await drag(slot,temp);assert.equal(await occupant('bag',3,1),'lipo');
  await drag(temp,slot);assert.equal(await occupant('bag',3,1),'c_scroll');
  await drag(await position('stash',0,0),await position('bag',0,0));
  assert.equal(await p.evaluate(()=>window.__game.game.bag.occupant(0,0).gems[0]?.id),'cryolite');
  await p.mouse.move(...await position('stash',2,0));await p.mouse.down();await p.keyboard.press('r');
  await p.mouse.move(...await position('stash',3,0),{steps:9});await p.mouse.up();
  assert.equal(await occupant('stash',3,1),'uav');
  const coins=await p.evaluate(()=>window.__game.game.run.shards);
  const sale=await p.locator('.sell-zone').boundingBox();
  await drag(await position('stash',0,1),[sale.x+sale.width/2,sale.y+sale.height/2]);
  assert(await p.evaluate(()=>window.__game.game.run.shards)>coins);
  await p.evaluate(async()=>{
    const {game:g,shop}=window.__game,{newItem}=await import('/src/game/backpack.js');
    for(let i=0;i<2;i++)g.stash.autoPlace(newItem('malachite',1));
    shop.changed();
  });
  assert.equal(await p.evaluate(()=>window.__game.game.stash.items.find(it=>it.id==='malachite')?.tier),2);
  await p.mouse.dblclick(...await position('bag',0,0),{delay:42});
  assert(await p.evaluate(()=>{
    const g=window.__game.game;
    return !g.bag.occupant(0,0).gems.length && g.stash.items.some(it=>it.id==='cryolite');
  }),'双击取回宝石');
  await wait(2450);await p.mouse.move(0,0);
  for(const width of [1366,393,320]){
    await p.setViewportSize({width,height:width===1366?768:844});await wait(150);
    if(width===393)await save(p,'bag-mobile');
    await checkLayout();
  }
  assert.deepEqual(errors,[]);
  console.log('L gap, cross-grid swap, socket, double-click unsocket, rotation, sale, merge, 4 viewport sizes passed');
}

async function studio(){
  const {p,errors,warnings}=await openGame();
  const report={errors,casts:[],droneShots:[],sounds:[]};
  // 独立调试局，只为比较四种演出和后期装备。原声回调照常执行。
  await p.evaluate(()=>{
    const {music:m}=window.__game;
    window.review={sounds:new Set(),shots:new Set(),chart:[],drums:[],misses:[]};
    const log=window.review;
    for(const k of ['kick','snare']){
      const orig=m[k].bind(m);
      m[k]=(dest,t,v)=>{
        const g=m.game, step=Math.round((t-m.startTime)/m.stepDur);
        const n=g.chart.notes.find(n=>n.step===step);
        if (!n || Math.abs(n.t+m.startTime-t)>1e-6 || (n.type==='a')!==(k==='kick'))log.misses.push([step,n?.type,k]);
        log.drums.push([step,k]);return orig(dest,t,v);
      };
    }
    const orig=m.sfx.bind(m);
    m.sfx=(name,opt)=>{log.sounds.add(name);if(name==='drone')log.shots.add(opt.id);return orig(name,opt);};
  });
  for(const [i,id] of ['whale','claude','gpt','gemini'].entries()){
    await p.evaluate(([id,i])=>{
      const {startRun,game:g}=window.__game;
      startRun(id,'normal');
      if (i) { g.run.levelIdx=[0,3,6,9][i];g.startLevel(); }
    },[id,i]);
    await p.waitForFunction(id=>{const {game:g,world:w}=window.__game;return g.state==='combat'&&w.hero.rig.id===id&&w.hero.rig.loaded;},id);
    await p.waitForTimeout(2750);
    await p.evaluate(()=>{
      const {game:g}=window.__game;
      for(let i=0;i<13;i++){
        const a=i*2*Math.PI/13, r=5.8+(i%3)*1.2;
        const e=g.spawnEnemy(['slime','snail','worm','bot','bat'][i%5],g.player.x+Math.cos(a)*r,g.player.z+Math.sin(a)*r*.75,null,true);
        e.born=1;
      }
      g.run.skill=100;
    });
    await p.waitForFunction(()=>Math.abs(window.__game.music.beatOffset())<.036);
    await p.keyboard.press('e');
    const shot=await p.waitForFunction(()=>{
      const {game:g,world:w}=window.__game, c=w.art.cast;
      const zoom=w.finalPass.uniforms.castAmount.value;
      if(c?.t>.144 && zoom>.04)return {id:g.charId,area:g.level.area,cast:c.id,perfect:c.perfect,zoom};
    },null,{timeout:3500});
    await save(p,'cast-'+id);
    report.casts.push(await shot.jsonValue());
    assert.equal(report.casts.at(-1).cast,id);
  }
  await p.evaluate(async()=>{
    const {game:g,startRun}=window.__game, {Grid,newItem}=await import('/src/game/backpack.js');
    startRun('gpt','normal');
    g.bag=new Grid(4,4);
    for(const id of ['robodog','uav','roomba','malware','chiller','dirtydata','coldplate','rootkit'])g.bag.autoPlace(newItem(id,1));
    g.recompute();
  });
  await p.waitForFunction(()=>window.__game.game.state==='combat');
  await p.waitForTimeout(2750);
  // 等机械狗从角色身后走到侧面，三个轮廓都不被遮挡时再抓取状态特效。
  await p.waitForFunction(()=>{
    const {drones,player:p}=window.__game.game;
    return drones.length===3 && drones.every(d=>Math.abs(d.x-p.x)>(d.id==='robodog'?1.75:.99)||d.z-p.z>1.34);
  });
  await p.evaluate(()=>{
    const {game:g}=window.__game, p=g.player;
    for(let i=0;i<12;i++){
      const a=i*2*Math.PI/12;
      const e=g.spawnEnemy(i%2?'snail':'trojan',p.x+Math.cos(a)*6.8,p.z+Math.sin(a)*5.4,null,true);
      e.born=1;g.damage(e,6,g.weapons[i%g.weapons.length]);
    }
  });
  await p.waitForFunction(()=>window.__game.game.enemies.some(e=>e.slowT>0&&e.poisoned>0),null,{timeout:3000});
  await p.waitForTimeout(255);
  await save(p,'drones');
  await p.waitForFunction(()=>window.review.shots.size===3,null,{timeout:7500});
  await p.waitForFunction(()=>window.__game.game.drones.some(e=>e.fireT>.085));
  await save(p,'volley');
  Object.assign(report,await p.evaluate(()=>{
    const q=window.review;
    return {sounds:[...q.sounds],droneShots:[...q.shots],drums:q.drums.length,mismatches:q.misses};
  }));
  report.warnings=[...warnings];
  console.log(report);
  await writeFile(folder+'/studio.json',JSON.stringify(report,null,2)+'\n');
  assert.deepEqual(errors,[]);assert.deepEqual(report.mismatches,[]);
}

// 只监听总混音（含武器音、打怪音效，压限器之前）。不读谱面、游戏时间、BPM 或单独的鼓轨。
// 识别宽频瞬态后发一个真实键盘事件，最后才取回游戏计数器。用于发现被伴奏盖住的拍点。
async function attachListener(p) {
  await p.evaluate(async()=>{
    const {ctx,master}=window.__game.music;
    const script=`class Onsets extends AudioWorkletProcessor {
      last=-1; prev=0; n=0;
      process(inputs) {
        const a=inputs[0][0], b=inputs[0][1]||a;
        if (!a) return true;
        let power=0;
        for(let i=0;i<a.length;i++){
          const v=(a[i]+b[i])*.5, diff=v-this.prev;
          power+=diff*diff;
          this.prev=v;
        }
        this.n=power/a.length>.065**2?this.n+1:0;
        if(this.n===2 && currentTime-this.last>.125) {
          this.last=currentTime;
          this.port.postMessage(true);
        }
        return true;
      }
    }
    registerProcessor('onsets',Onsets);`;
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const listener=new AudioWorkletNode(ctx,'onsets',{numberOfOutputs:0});
    listener.port.onmessage=()=>window.pressWhenHeard();
    master.connect(listener);window.listener=listener;
  });
}
async function listen() {
  const {p,errors,warnings}=await openGame();
  let presses=0;
  await p.exposeFunction('pressWhenHeard',async()=>{presses++;await p.keyboard.press('Space');});
  await choose(p,'claude');
  await attachListener(p);
  await wait(43200);
  const result=await p.evaluate(()=>{
    window.__game.music.master.disconnect(window.listener);
    const {notesHit,notesMissed,maxStreak}=window.__game.game.run;
    return {notesHit,notesMissed,maxStreak};
  });
  Object.assign(result,{presses,seconds:43.2,source:'master mix before limiter, 2 consecutive 128-frame blocks',errors,warnings:[...warnings]});
  console.log(result);
  await writeFile(folder+'/listen.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  assert(result.notesHit>50 && result.notesHit/presses>.9,'混音中存在误触发或不够突出的鼓点');
}

// 两张校样直接使用游戏图集和背包 SVG。角色头像同样从运行时模型重新烘焙。
async function assets(){
  const p=await browser.newPage({viewport:{width:1560,height:1400}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  await p.goto(url);
  await p.waitForFunction(()=>!!window.__game);
  const data=await p.evaluate(async()=>{
    const {renderPortraits}=await import('/tools/portraits.js');
    return renderPortraits();
  });
  await writeFile('public/art/portraits.webp',Buffer.from(data.split(',')[1],'base64'));
  await p.evaluate(async()=>{
    const {ITEMS,CHARACTERS}=await import('/src/game/data.js');
    const {icon}=await import('/src/ui/art.js');
    const {shapeSize}=await import('/src/game/backpack.js');
    const {equipmentArt}=await import('/src/render/equipment.js');
    const sheet=document.createElement('aside');
    sheet.id='proof';
    document.body.appendChild(sheet);
    const style=document.createElement('style');
    style.textContent=`
      #proof{position:fixed;inset:0 auto auto 0;z-index:9000;width:1540px;background:#f7edda;
        padding:34px 42px 40px;color:#163755;font:600 19px "Microsoft YaHei",sans-serif;box-sizing:border-box}
      #proof header{font-size:33px;font-weight:900;display:flex;align-items:center;gap:18px}
      #proof header span{font-size:16px;letter-spacing:2px;color:#487777;font-weight:bold}
      #proof .paint-icon{width:92px;height:92px}
      #proof section{display:grid;gap:10px;margin-top:16px}
      #proof article{display:grid;justify-items:center;align-content:center;gap:6px;border:2px solid var(--ink,#dbc6a0);
        box-sizing:border-box;border-radius:17px;background:#fffaf0;padding:10px 5px;min-height:143px}
      #proof article:nth-child(2n){background:#fffdf7}
      #proof img{height:84px;width:225px;object-fit:contain}
      #proof small{color:#347775;letter-spacing:1px;font-size:14px;margin-left:10px}
      #proof h3{font-size:18px;margin:14px 0 -6px 0;color:#337570}
      #proof .group{display:flex;align-items:flex-start;gap:18px} #proof .group>div{flex:1}
    `;
    document.head.appendChild(style);
    const card=(id,wide)=>{
      const d=ITEMS[id], [w,h]=shapeSize(d.shape);
      const pic=wide?equipmentArt(id,w,h):icon(id);
      const label=wide?'<small>'+(id==='arm'?'L':w+'×'+h)+'</small>':'';
      const ink=d.owner?CHARACTERS[d.owner].color:'#dfcda9';
      return '<article style="--ink:'+ink+'">'+pic+'<div>'+d.name+label+'</div></article>';
    };
    const group=(ids,cols,wide=false)=>'<section style="grid-template-columns:repeat('+cols+',1fr)">'+ids.map(id=>card(id,wide)).join('')+'</section>';
    const ids=s=>s.split(' ');
    const heading=(name,legend)=>'<header>'+name+'<span>云端小镇 · 节拍守护  /  '+legend+'</span></header>';
    sheet.innerHTML=heading('新装备与专属套装','第 7 轮  ·  37 件')+
      '<h3>武器与宝石</h3>'+group(ids('lipo malware chiller cryogun roomba uav robodog malachite cryolite'),9)+
      '<h3>饰品</h3>'+group(ids('leak dirtydata rootkit underclock condenser coldplate charger firmware miner jailbreak allnight gacha glasscannon course docs mentor'),8)+
      '<div class="group">'+['whale','claude','gpt','gemini'].map(key=>'<div><h3>'+CHARACTERS[key].name+'</h3>'+group(Object.keys(ITEMS).filter(id=>ITEMS[id].owner===key && ITEMS[id].excl),3)+'</div>').join('')+'</div>';
    const atlas=new Image();atlas.src='/art/collection.webp';await atlas.decode();
    const all=Object.keys(ITEMS).filter(id=>{const d=ITEMS[id],[w,h]=shapeSize(d.shape);return w!==h||d.shape.length!==w*h;});
    window.wideProof=heading('多格装备','背包长幅  ·  '+all.length+' 张')+group(all,6,true);
  });
  const capture=async name=>{
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('#proof img')].map(e=>e.decode()));});
    const buf=await p.locator('#proof').screenshot();
    await sharp(buf).webp({quality:95}).toFile(folder+'/'+name+'.webp');
  };
  await capture('items');
  await p.evaluate(()=>document.querySelector('#proof').innerHTML=window.wideProof);
  await capture('wide');
  assert.deepEqual(errors,[]);
}
