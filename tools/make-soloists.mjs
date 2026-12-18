// Export the four skinned skill poses onto one transparent strip. Reused for
// both the enamel cut-ins and the blue/violet trailing exposures in battle.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const p=await browser.newPage();
  await p.goto(process.env.REVIEW_URL || 'http://127.0.0.1:5190/');
  await p.waitForFunction(()=>window.__game);
  const image=await p.evaluate(async()=>{
    const {makeDoll,pose}=await import('/src/render/dolls/index.js');
    const T=await import(performance.getEntriesByType('resource').find(r=>r.name.includes('/deps/three.js?')).name);
    const sheet=document.createElement('canvas'), size=512;
    sheet.width=4*size; sheet.height=size;
    const c=sheet.getContext('2d'),renderer=new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setSize(size*2,size*2); c.imageSmoothingQuality='high';
    const span=2.26,cam=new T.OrthographicCamera(-span,span,span,-span,.01,50);
    for(const [j,id] of ['whale','claude','gpt','gemini'].entries()){
      const actor=makeDoll(id), scene=new T.Scene();
      await actor.ready;
      const t=[.37,.49,.39,.45][j];
      pose(actor,'skill',t,.12,t);
      actor.model.rotation.y=[.3,.38,.27,.29][j];
      scene.add(actor.model);
      const y=[1.95,2.02,2.08,1.98][j];
      cam.position.set(0,y+.51,12);cam.lookAt(0,y,0);
      renderer.render(scene,cam);
      c.drawImage(renderer.domElement,j*size,0,size,size);
    }
    renderer.dispose();
    return sheet.toDataURL('image/webp',.982);
  });
  await writeFile('public/art/soloists.webp',Buffer.from(image.split(',')[1],'base64'));
} finally {await browser.close();}
