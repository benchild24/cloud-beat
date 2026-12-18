// Run after npm run dev. Optional authoring/test dependencies: Playwright, sharp,
// installed Chrome. Each test uses a new browser profile, never a player save.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { cameos } from '../src/render/portraits.js';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright'),sharp=require('sharp');
const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling']});
const base='http://127.0.0.1:5190/',folder=process.argv[3] || 'docs/art/round4';
const ids=['whale','claude','gpt','gemini'],errors=[],warnings=new Set();
const mode=process.argv[2]??'shots';
await mkdir(folder,{recursive:true});
async function open(url=base,viewport={width:1440,height:900}){
  const p=await browser.newPage({viewport,deviceScaleFactor:1});
  // A teammate may be saving gameplay code while these captures run. Keep
  // each tab on the JS it loaded until the next explicit navigation.
  if(url===base)await p.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  p.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text());console.error(m.text());}
    if(m.type()==='warning')warnings.add(m.text().slice(0,165));
  });
  await p.goto(url);
  if(url===base)await p.waitForFunction(()=>!!window.__game);
  return p;
}
const decode=uri=>Buffer.from(uri.split(',')[1],'base64');
async function bake(){
  const page=await open();
  const atlas=await page.evaluate(async()=> (await import('/tools/portraits.js')).renderPortraits());
  // Buffer before writing so that Vite's public-file refresh can't interrupt a bake.
  const files=[];
  for(const id of cameos.slice(4)){
    const glb=await page.evaluate(async key=>{
      const {exportDoll}=await import('/tools/export-models.js');
      const bytes=await exportDoll(key);
      const reader=new FileReader();
      return new Promise((res,rej)=>{
        reader.onload=()=>res(reader.result);reader.onerror=rej;
        reader.readAsDataURL(new Blob([bytes]));
      });
    },id);
    files.push([id,decode(glb)]);
  }
  await page.close();
  assert.equal(errors.length,0);
  for(const [id,b] of files)await writeFile('docs/art/models/'+id+'.glb',b);
  await writeFile('public/art/portraits.webp',decode(atlas));
  console.log('Baked portraits and',files.length,'enemy models');
}
async function shot(page,name) {
  const png=await page.screenshot({type:'png'});
  await sharp(png).webp({quality:92}).toFile(folder+'/'+name+'.webp');
  return png;
}
async function select(p,id) {
  await p.click('[data-id="'+id+'"]');
  await p.waitForSelector('.doll[data-loaded="'+id+'"]');
}
async function battle(p,id,area){
  if(id!=='gemini'){
    await p.click('.profile button');
    await p.waitForSelector('.diff-card.d-normal');
    if(id==='whale'){
      await shot(p,'difficulty');
      const viewport=p.viewportSize();
      await p.setViewportSize({width:393,height:852});
      await shot(p,'difficulty-mobile');
      await p.setViewportSize(viewport);
    }
    await p.click('.diff-card.d-normal');
  }
  else {
    assert(await p.locator('.profile button').isDisabled());
    await p.evaluate(()=>{
      // Appearance-only preview. The original playable roster is untouched.
      const {world,startRun}=window.__game;
      const show=world.hero.show.bind(world.hero);
      world.hero.show=(_, ...args)=>show('gemini',...args);
      startRun('whale');
    });
  }
  await p.evaluate(level=>{
    const {game:g}=window.__game;
    if(level){g.run.levelIdx=level;g.startLevel();}
  },area);
  await p.waitForFunction(id=>{
    const {world:w,game:g}=window.__game;
    return g.state==='combat'&&w.hero.rig?.id===id&&w.hero.rig?.loaded;
  },id);
  await p.waitForSelector('.banner.hidden',{state:'attached'});
  await p.evaluate(async id=>{
    const {game:g}=window.__game;
    if(id==='gemini'){
      const {portrait}=await import('/src/render/portraits.js');
      portrait(g.hud.el.avatar,'gemini');
      g.hud.el.art.innerHTML=(await import('/src/ui/art.js')).icon('skill-gemini');
      g.hud.el.skillName.textContent='形象预览';
      const label=document.createElement('div');
      label.textContent='Gemini 战斗外观测试 · 沿用鲸鱼娘玩法';
      label.style.cssText='position:fixed;right:20px;top:80px;font:600 14px Microsoft YaHei;color:white;padding:9px 14px;background:#351c64cf;border-radius:20px;z-index:1000';
      document.body.append(label);
    }
    // Leave a sight line to the actor while the arranged test group enters.
    for(const e of g.enemies){
      const distance=Math.hypot(e.x-g.player.x,e.z-g.player.z);
      if(distance>10)continue;
      e.x=g.player.x+11*Math.cos(e.ph);e.z=g.player.z+9*Math.sin(e.ph);
    }
    const types=g.level.pool.map(row=>row[0]);
    for(let i=0;i<17;i++){
      const theta=i*Math.PI*2/17+.36,r=6.2+(i%4)*1.35;
      const e=g.spawnEnemy(types[i%types.length],g.player.x+r*Math.cos(theta),g.player.z+.67*r*Math.sin(theta),i===3?'tough':null,true);
      e.born=1;e.spd=.52;
    }
  },id);
  await p.waitForTimeout(165);
  await shot(p,id+'-battle');
  if(id==='gemini')return;
  await p.evaluate(()=>{const g=window.__game.game;g.run.skill=100;g.castSkill();});
  await p.waitForTimeout(id==='gpt'?355:265);
  await shot(p,id+'-cast');
  if(id==='gpt'){
    await p.waitForFunction(()=>window.__game.game.clones.length>0);
    await p.keyboard.down('a');await p.waitForTimeout(505);await p.keyboard.up('a');
    await shot(p,'gpt-replay');
  }
  if(id==='whale'){
    await p.evaluate(()=>{const g=window.__game.game;g.levelBar=44;const boss=g.spawnBoss(g.level.boss,false);boss.x=6;boss.z=1;});
    await p.waitForTimeout(1700);
    await p.waitForFunction(()=>window.__game.game.boss.flash<.1);
    await shot(p,'queen');
    await p.evaluate(()=>{
      const g=window.__game.game,b=g.boss;
      b.shieldHp=b.shieldMax=b.maxHp*.15;b.burn=4;b.burnT=1.875;g.updateBossBar();
    });
    await p.waitForTimeout(120);
    await shot(p,'shield');
    await p.evaluate(()=>{const g=window.__game.game;g.state='clear';g.onWaveDone(false);});
    await p.locator('.upgrade-card').first().click();await p.waitForTimeout(2410);
    await shot(p,'shop');
  }
}
async function review(id,index){
  const p=await open();
  if(!index){
    await p.click('[data-a=credits]');await shot(p,'credits');await p.click('dialog button');
  }
  await p.click('[data-a=start]');
  await select(p,id);
  const bounds=await p.locator('.doll').boundingBox();
  const tiles=[];
  for(const [motion,delay] of Object.entries({idle:360,walk:114,dash:55,hurt:68,happy:300,skill:430})){
    // Dispatch at the next paint so that the short dash can be inspected mid-clip.
    await p.evaluate(name=>document.querySelector('[data-motion="'+name+'"]').click(),motion);
    await p.waitForTimeout(delay);
    const png=await shot(p,id+'-'+motion);
    const size=Math.floor(Math.min(bounds.width,bounds.height));
    const input=await sharp(png).extract({left:Math.round(bounds.x+(bounds.width-size)/2),top:Math.round(bounds.y),width:size,height:size})
      .resize(350,350).png().toBuffer();
    tiles.push({input,top:index*350,left:tiles.length*350});
  }
  await p.click('[data-motion=idle]');await p.click('.portrait-zoom');
  await p.waitForTimeout(470);await shot(p,id+'-close');
  await p.click('.orbit');
  await p.mouse.move(bounds.x+80,bounds.y+150);
  await p.mouse.down();await p.mouse.move(bounds.x+320,bounds.y+127,{steps:10});await p.mouse.up();
  await p.waitForTimeout(340);await shot(p,id+'-back');
  await battle(p,id,[0,3,6,9][index]);
  await p.close();console.log(id,'6 motions, close, back and field OK');
  return tiles;
}
async function gallery(){
  const p=await open(pathToFileURL(resolve('docs/art/showroom.html')).href);
  for(const id of ids) {
    await p.click('[data-id="'+id+'"]');
    await p.waitForSelector('main[data-loaded="'+id+'"]');
  }
  await p.click('[data-key=skill]');await p.waitForTimeout(441);
  await shot(p,'showroom');
  await p.click('[data-group=late]');await p.click('[data-id=llm]');await p.waitForTimeout(395);
  await shot(p,'llm');await p.close();
}
async function stress(){
  const p=await open(base,{width:1366,height:768});
  await p.click('[data-a=start]');await select(p,'claude');await p.click('.profile button');
  await p.click('.diff-card.d-normal');
  await p.waitForFunction(()=>window.__game.game.state==='combat');
  const result=await p.evaluate(async()=>{
    const {game:g,world:w}=window.__game;
    const {newItem,Grid}=await import('/src/game/backpack.js');
    const {EVOLUTIONS}=await import('/src/game/items.js');
    const gl=w.renderer.getContext(),gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    g.run.levelIdx=5;g.bag=new Grid(4,4);
    for(const {into} of EVOLUTIONS)g.bag.autoPlace(newItem(into,3));
    g.recompute();w.setArea('server');g.levelBar=44;
    const boss=g.spawnBoss('llm',false);boss.enraged=true;boss.hp=boss.maxHp=1000000;
    g.player.inv=60;
    let i=0;
    function fill(){
      while(g.enemies.length<166){
        const a=i*2.39996,d=4+(i%21)*.37;
        const e=g.spawnEnemy(g.level.pool[i%g.level.pool.length][0],d*Math.cos(a),g.player.z+d*.66*Math.sin(a),null,true);
        e.born=1;e.hp=e.maxHp=25000;i++;
      }
    }
    fill();
    const step=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const warm=await step();
    // Warm shaders and allow the normal quality controller to recover from
    // scene loading. Do not override quality, clocks or renderer settings.
    let elapsed=0;
    do {fill();elapsed=(await step())-warm;} while(elapsed<3000||(w.quality!==0&&elapsed<17000));
    const start=await step(),deltas=[],quality=new Set();
    let last=start,min=1e6,max=0;
    while(last-start<8500){
      fill();
      const t=await step();deltas.push(t-last);last=t;
      min=Math.min(min,g.enemies.length);max=Math.max(max,g.enemies.length);quality.add(w.quality);
    }
    deltas.sort((a,b)=>a-b);
    return {gpu,viewport:[innerWidth,innerHeight],warmupSeconds:Math.round(elapsed)/1000,seconds:Math.round(last-start)/1000,frames:deltas.length,
      fps:Math.round(deltas.length*10000/(last-start))/10,p95:Math.round(10*deltas[Math.floor(.95*deltas.length)])/10,
      min,max,quality:[...quality],boss:boss.bossId,weapons:g.weapons.map(w=>w.id)};
  });
  console.log(result);
  assert(result.min>150&&result.weapons.length===8);
  await shot(p,'stress');await p.close();
  await writeFile(folder+'/performance.json',JSON.stringify(result,null,2)+'\n');
}
try{
  if(mode==='bake')await bake();
  else if(mode==='stress')await stress();
  else if(mode==='gallery')await gallery();
  else if(mode==='shots'){
    const tiles=[];
    for(const [index,id] of ids.entries())tiles.push(...await review(id,index));
    await sharp({create:{width:2100,height:1400,channels:3,background:'#fff'}}).composite(tiles)
      .webp({quality:94}).toFile(folder+'/motions.webp');
    const fields=await Promise.all(ids.map(async(id,i)=>({
      input:await sharp(folder+'/'+id+'-battle.webp').resize(800,500).png().toBuffer(),
      left:i%2*800,top:Math.floor(i/2)*500
    })));
    await sharp({create:{width:1600,height:1000,channels:3,background:'#fff'}}).composite(fields)
      .webp({quality:94}).toFile(folder+'/fields.webp');
  } else if(ids.includes(mode))await review(mode,ids.indexOf(mode));
  else throw Error('Expected bake, gallery, shots, stress or a hero ID');
  console.log('Console warnings:',[...warnings]);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
