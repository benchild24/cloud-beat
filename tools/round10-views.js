// Browser-only inspection. Render the supplied reference directly, at the
// same scale and with the same orthographic projection as the four heroes.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeDoll,pose} from '../src/render/dolls/index.js';

export async function compareHeads() {
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  const W=600,H=496,margin=28,gap=8,header=160;
  canvas.width=2*margin+5*W+4*gap;
  canvas.height=header+4*H+3*gap+78;
  ctx.fillStyle='#102d42';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#fff4d6';ctx.font='bold 39px "Microsoft YaHei"';
  ctx.fillText('云端小镇   /   头型与五官',margin,61);
  ctx.textAlign='right';ctx.font='25px "Microsoft YaHei"';ctx.fillStyle='#a0e1df';
  ctx.fillText('正面     ·     45°     ·     90°     ·     全身                 等比例正交视图     /     10',canvas.width-margin,59);
  ctx.fillStyle='#d8ffff';ctx.fillRect(margin,87,canvas.width-2*margin,1);
  ctx.textAlign='center';
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setSize(2*W,2*H);renderer.setClearColor(0xd9e8ed);
  const ref=(await new GLTFLoader().loadAsync('/ref/dafeiyu/assets/大肥鱼.glb')).scene;
  ref.scale.multiplyScalar(1.87);
  const ids=['dafeiyu','whale','claude','gpt','gemini'];
  const labels=['大肥鱼 · 原始 GLB','鲸鱼娘','Claude 娘','GPT 龙娘','Gemini 娘'];
  for (const [j,id] of ids.entries()) {
    const scene=new T.Scene();
    const sun=new T.DirectionalLight(0xfff3dc,1.8);
    sun.position.set(-4,6,4);
    scene.add(sun,new T.HemisphereLight(0xfffffa,0xffdfd6,1.83));
    const rig=j?makeDoll(id):null;
    if(rig){await rig.ready;pose(rig,'idle',0,0,0);}
    const actor=rig?rig.model:ref;
    scene.add(actor);
    const x=margin+(W+gap)*j;
    ctx.fillStyle=j?'#fff9ea':'#8fe4d9';ctx.font='bold 29px "Microsoft YaHei"';
    ctx.fillText(labels[j],x+W/2,135);
    for(const [i,yaw] of [0,45,90,0].entries()) {
      const half=i===3?2.22:1.68, view=half*W/H, y=i===3?1.97:2.51;
      const cam=new T.OrthographicCamera(-view,view,half,-half,.01,50);
      cam.position.set(0,y,12);cam.lookAt(0,y,0);
      actor.rotation.y=yaw*Math.PI/180;
      renderer.render(scene,cam);
      ctx.drawImage(renderer.domElement,x,header+i*(H+gap),W,H);
    }
  }
  renderer.dispose();
  ctx.textAlign='left';ctx.font='22px "Microsoft YaHei"';ctx.fillStyle='#bbd2dd';
  ctx.fillText('参考模型取自 ref/dafeiyu/assets/大肥鱼.glb     ·     上善无形 / ZipZipPipe / PekolandBBQ     ·     CC BY-NC-SA 4.0',margin,canvas.height-29);
  return canvas.toDataURL('image/webp',.971);
}