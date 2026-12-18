// Run against npm run dev, with an isolated Chrome profile. See blender/README.md.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {comparisons} from './model-boards.mjs';
const require=createRequire(import.meta.url);
const sharp=require('sharp'),{chromium}=require('playwright');
const mode=process.argv[2]||'shots',ids=process.argv.length>3?process.argv.slice(3):['whale','claude','gpt','gemini'];
const version = process.env.MODEL_REV || (['reference','boards'].includes(mode) ? 'models-v3' : 'models-v4');
const out='docs/art/'+version,work='.tools/'+version;
const url='http://127.0.0.1:5190/',errors=[],warnings=new Set();
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const decode=uri=>Buffer.from(uri.split(',')[1],'base64');
async function tab(){
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:['shots','reference'].includes(mode)?1.5:1});
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  p.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text());console.error(m.text());}
    if(m.type()==='warning')warnings.add(m.text().slice(0,200));
  });
  await p.routeWebSocket('ws://127.0.0.1:5190/**',()=>{});
  await p.goto(url);
  await p.waitForFunction(()=>window.__game);
  return p;
}

// A neutral background makes small cracks and silhouette chatter easier to see.
async function study(){
  const p=await tab();
  for(const id of ids){
    const shot=await p.evaluate(async id=>{
      const {makeDoll,pose}=await import('/src/render/dolls/index.js');
      const T=await import(performance.getEntriesByType('resource').find(r=>r.name.includes('/deps/three.js?')).name);
      const sheet=document.createElement('canvas');
      sheet.width=1800;sheet.height=1200;
      const ctx=sheet.getContext('2d'),renderer=new T.WebGLRenderer({antialias:true});
      renderer.setClearColor(0x91adc4);
      const scene=new T.Scene(),rig=makeDoll(id);
      await rig.ready;scene.add(rig.model);
      for(const [i,[yaw,motion,time,scale]] of [[0,'idle',0,1.28],[45,'idle',0,1.28],[90,'idle',0,1.28],
        [-18,'idle',0,2.14],[153,'walk',.17,2.14],[4,'happy',.205,2.22],[-14,'hurt',.13,2.18]].entries()){
        const w=i<3?600:450;
        renderer.setSize(w*2,1200);
        const x=scale*w/600,cam=new T.OrthographicCamera(-x,x,scale,-scale,.01,50);
        pose(rig,motion,time,0,time);
        rig.model.rotation.y=yaw*Math.PI/180;
        const y=i<3?2.535:i===5?2.2:1.935;
        cam.position.set(0,y+.31,12);cam.lookAt(0,y,0);
        renderer.render(scene,cam);
        ctx.drawImage(renderer.domElement,(i<3?i:i-3)*w,i<3?0:600,w,600);
      }
      renderer.dispose();return sheet.toDataURL('image/webp',.98);
    },id);
    await writeFile(work+'/'+id+'-study.webp',decode(shot));console.log(id);
  }
  await p.close();
}

async function clay(){
  // Show the actual head without hair, first bare and then with the orbital inserts.
  const p=await tab();
  const data=await p.evaluate(async ids=>{
    const {makeDoll,pose}=await import('/src/render/dolls/index.js');
    const T=await import(performance.getEntriesByType('resource').find(r=>r.name.includes('/deps/three.js?')).name);
    const renderer=new T.WebGLRenderer({antialias:true});
    const sheet=document.createElement('canvas');
    const w=490,h=424;sheet.width=4*w;sheet.height=ids.length*h;
    const ctx=sheet.getContext('2d');
    renderer.setSize(w*2,h*2);renderer.setClearColor(0x384860);
    const scene=new T.Scene();
    const lamp=new T.DirectionalLight(0xfff4df,2.31);
    lamp.position.set(-4,6,4);
    const rim=new T.DirectionalLight(0xcfe8ff,3.25);
    rim.position.set(4,3,-4);
    scene.add(lamp,rim,new T.HemisphereLight(0xcfe3ff,0xe2bec0,1.05));
    const mat=new T.MeshStandardMaterial({color:0xe1d7cd,roughness:.64,side:T.DoubleSide});
    for(const [row,id] of ids.entries()){
      const rig=makeDoll(id);
      await rig.ready;scene.add(rig.model);
      let body;
      rig.model.traverse(o=>{
        if(!o.isSkinnedMesh)return;
        if(o.material.defines.OUTLINE)o.visible=false;
        else body=o;
      });
      body.material=mat;
      const g=body.geometry,uv=g.attributes.uv;
      const full=Array.from(g.index.array),bare=[],features=[];
      pose(rig,'idle',0);
      for(let i=0;i<full.length;i+=3){
        const x=uv.getX(full[i]),y=uv.getY(full[i]);
        if(y<.377)bare.push(full[i],full[i+1],full[i+2]);
        else if((y>.965&&x<.25)||(x>.30&&x<.50&&y>.4&&y<.94))features.push(full[i],full[i+1],full[i+2]);
      }
      for(const [col,yaw] of [0,0,45,90].entries()){
        if(col===0)g.setIndex(bare);
        if(col===1)g.setIndex(bare.concat(features));
        const cam=new T.OrthographicCamera(-1.1,1.1,1.1*h/w,-1.1*h/w,.01,50);
        const y=2.495;cam.position.set(0,y,12);cam.lookAt(0,y,0);
        rig.model.rotation.y=yaw*Math.PI/180;
        renderer.render(scene,cam);
        ctx.drawImage(renderer.domElement,col*w,row*h,w,h);
      }
      scene.remove(rig.model);
    }
    renderer.dispose();return sheet.toDataURL('image/webp',.98);
  },ids);
  await mkdir(out,{recursive:true});
  await writeFile(out+'/clay.webp',decode(data));
  await p.close();
}

async function shots(){
  await mkdir(out,{recursive:true});
  const summary=[];
  for(const id of ids){
    const p=await tab();
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.click('[data-a=start]');
    await p.click('.roster [data-id='+id+']');
    const viewer=p.locator('.doll[data-loaded='+id+']');
    await viewer.waitFor();
    const box=await viewer.boundingBox();
    const capture=async suffix=>{
      const bytes=await p.screenshot();
      await sharp(bytes).webp({quality:94,smartSubsample:true}).toFile(out+'/'+id+'-'+suffix+'.webp');
    };
    await p.waitForTimeout(300);
    await capture('full');
    await p.click('.orbit');
    await p.click('.portrait-zoom');
    // Use the real turntable's pointer response (0.013 radians per CSS px).
    const x=box.x+box.width*.45,y=box.y+box.height*.53;
    for(const [angle,name] of [[0,'front'],[45,'three-quarter'],[90,'profile']]){
      await p.mouse.move(x,y);await p.mouse.down();
      await p.mouse.move(x+(angle?Math.PI/4/.013:0),y-(angle?0:.044/.0051),{steps:8});
      await p.mouse.up();
      await p.waitForTimeout(510);
      await p.evaluate(()=>document.querySelector('[data-motion=idle]').click());
      await capture(name);
    }
    await p.click('.orbit');
    await p.waitForTimeout(450);
    for(const [name,delay] of Object.entries({walk:110,dash:60,hurt:77,happy:209,skill:424,idle:150})){
      await p.click('[data-motion='+name+']');
      await p.waitForTimeout(delay);
      await sharp(await p.screenshot({clip:box})).resize(350,320,{fit:'contain'}).png().toFile(work+'/'+id+'-'+name+'.png');
    }
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.click('.profile button');
    await p.click('.diff-card.d-normal');
    await p.waitForFunction(id=>{
      const {game,world}=window.__game;
      return game.state==='combat'&&world.hero.rig?.id===id&&world.hero.rig.loaded;
    },id);
    await p.waitForSelector('.banner.hidden',{state:'attached'});
    await p.waitForTimeout(1500);
    await p.keyboard.down('KeyD');await p.waitForTimeout(450);
    // Keep the walk and the game's normal blink timing. Choose a frame
    // with enough time before the next blink for the browser screenshot.
    await p.waitForFunction(()=>{
      const r=window.__game.world.hero.rig;
      return r.uniforms.expression.value===0 && (r.lastClock+1.09)%4.13<3.4;
    });
    await capture('battle');
    await p.keyboard.up('KeyD');
    const check=await p.evaluate(()=>{
      const {game:g,world:w}=window.__game;
      const rig=w.hero.rig;
      let mesh;rig.model.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});
      return {id:rig.id,state:g.state,triangles:mesh.geometry.index.count/3,bones:mesh.skeleton.bones.length,
        clips:Object.keys(rig.clips),loaded:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).map(r=>r.name.split('/').pop())};
    });
    assert(check.loaded.includes(id+'.field.glb')&&check.loaded.includes(id+'.glb'));
    assert(check.triangles<=40000&&check.clips.length===6);
    summary.push(check);console.log(check);
    await p.close();
  }
  if(ids.length===4)await writeFile(out+'/checks.json',JSON.stringify({summary,errors,warnings:[...warnings]},null,2)+'\n');
}

// Reference views are estimates. Only the archived frontal column is an
// original round-four capture. Mark each reconstructed view in the boards.
async function reference(){
  for(const id of ids){
    const p=await tab();
    await p.click('[data-a=start]');
    await p.click('.roster [data-id='+id+']');
    await p.locator('.doll[data-loaded='+id+']').waitFor();
    await p.click('.orbit');
    await p.click('.portrait-zoom');
    await p.evaluate(async id=>{
      window.drawReference=await (await import('/tools/round4-reference.js')).reference(id);
    },id);
    for(const [name,yaw] of [['front',0],['three-quarter',45],['profile',90]]){
      await p.evaluate(angle=>window.drawReference(angle),yaw);
      await sharp(await p.screenshot()).extract({left:476,top:126,width:1100,height:1026})
        .webp({quality:96}).toFile(work+'/reference-'+id+'-'+name+'.webp');
    }
    console.log('Reference',id);
    await p.close();
  }
}

async function boards(){
  const roster=['whale','claude','gpt','gemini'];
  async function sheet(file,columns,w,h,read){
    const gap=6,width=columns.length*(w+gap)-gap,height=58+4*(h+gap)-gap;
    const heading='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="58">'+
      columns.map((c,i)=>'<text x="'+((w+gap)*i+w/2)+'" y="37" fill="#f4f6ff" font-family="Microsoft YaHei" font-weight="bold" font-size="22" text-anchor="middle">'+c+'</text>').join('')+'</svg>';
    const layers=[{input:Buffer.from(heading),left:0,top:0}];
    for(const [i,id] of roster.entries()){
      for(let j=0;j<columns.length;j++){
        const image=await read(id,j);
        const input=await image.resize(w,h,{fit:'cover'}).png().toBuffer();
        layers.push({input,left:j*(w+gap),top:58+i*(h+gap)});
      }
    }
    await sharp({create:{width,height,channels:3,background:'#163046'}}).composite(layers)
      .webp({quality:95,smartSubsample:true}).toFile(out+'/'+file+'.webp');
  }
  const turn=(id,name)=>sharp(out+'/'+id+'-'+name+'.webp').extract({left:476,top:126,width:1100,height:1026});
  const old=(id,name)=>sharp('docs/art/round4/'+id+'-'+name+'.webp').extract({left:317,top:84,width:734,height:684});
  await comparisons(out,work);
  await sheet('full-body',['第 4 轮全身','第 8 轮全身','本轮全身','本轮战斗局部'],466,434,
    (id,j)=>j===0?old(id,'idle'):j===1?
      sharp('docs/art/models-v2/'+id+'-full.webp').extract({left:476,top:126,width:1100,height:1026}):
      j===2?turn(id,'full'):sharp(out+'/'+id+'-battle.webp').extract({left:835,top:258,width:642,height:598}));
  const motions=['idle','walk','dash','hurt','happy','skill'];
  await sheet('actions',['待机','跑步','闪避','受击','庆祝','技能'],332,318,
    (id,j)=>sharp(work+'/'+id+'-'+motions[j]+'.png'));
}
try {
  await mkdir(work,{recursive:true});
  if(mode==='compare-heads'){
    const p=await tab();
    const image=await p.evaluate(async()=>(await import('/tools/round10-views.js')).compareHeads());
    await mkdir(out,{recursive:true});
    await writeFile(out+'/compare.webp',decode(image));
    await p.close();
  } else if(mode==='study')await study();
  else if(mode==='reference')await reference();
  else if(mode==='clay')await clay();
  else if(mode==='boards')await boards();
  else if(mode==='shots')await shots();
  else if(mode==='portraits'){
    const p=await tab();
    const data=await p.evaluate(async()=>(await import('/tools/portraits.js')).renderPortraits());
    await p.close();
    assert.deepEqual(errors,[]);
    await writeFile('public/art/portraits.webp',decode(data));
  }
  assert.deepEqual(errors,[]);
  console.log('Browser warnings',Array.from(warnings));
} finally {await browser.close();}
