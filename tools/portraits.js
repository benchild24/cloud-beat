// 开发页调用 renderPortraits()。返回透明底 5 列的静态头像图集。
import * as T from 'three';
import {makeDoll,pose} from '../src/render/dolls/index.js';
import {makeFoe,foeSpec,poseFoe} from '../src/render/foes/index.js';
import {cameos} from '../src/render/portraits.js';

export async function renderPortraits(){
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=Math.ceil(cameos.length/5)*256;
  const g=canvas.getContext('2d'),r=new T.WebGLRenderer({alpha:true,antialias:true});
  r.setSize(512,512);g.imageSmoothingQuality='high';
  for(const [i,id] of cameos.entries()){
    const mob=foeSpec(id),scene=new T.Scene();
    const rig=mob?makeFoe(id):makeDoll(id);
    if(mob)poseFoe(rig,'move',.106);
    else {await rig.ready;pose(rig,'idle',.742);}
    const h=mob?Math.max(mob.width,mob.height)*.568:id==='gpt'?1.405:1.32;
    const y=mob?mob.height*.544:2.54;
    const camera=new T.OrthographicCamera(-h,h,h,-h,.01,50);
    camera.position.set(0,y+.573,12);camera.lookAt(0,y,0);
    rig.model.rotation.y=mob?-.135:-.089;
    scene.add(rig.model);r.render(scene,camera);
    g.drawImage(r.domElement,i%5*256,Math.floor(i/5)*256,256,256);
  }
  r.dispose();
  return canvas.toDataURL('image/webp',.977);
}
