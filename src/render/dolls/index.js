// 云端小镇角色。原型「溟月」上善无形，女仆鲸鱼娘 ZipZipPipe，3D PekolandBBQ。
// GLB 与角色贴图改编自大肥鱼 v1.0.2，CC BY-NC-SA 4.0。详见 public/models/NOTICE.md。
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { porcelain } from './porcelain.js';

const cache=new Map(), loader=new GLTFLoader();

// Offline showroom embeds the same binaries. Clone only bones, so the two GPT
// replays have independent animation clocks but share texture and geometry.
export function preloadDoll(id,lite=false) {
  const file=id+(lite?'.field':'')+'.glb';
  if(!cache.has(file)){
    const embedded=globalThis.cloudBeatModels?.[file];
    const promise=embedded
      ? loader.parseAsync(Uint8Array.from(atob(embedded),ch=>ch.charCodeAt(0)).buffer,'')
      : loader.loadAsync('models/'+file);
    cache.set(file,promise);
    promise.catch(()=>cache.delete(file));
  }
  return cache.get(file);
}

export function makeDoll(id,lite=false,projection=false) {
  const model=new T.Group();model.name=id;
  const uniforms={portrait:{value:null},flash:{value:0},edge:{value:lite?.011:.0039},
    expression:{value:0},scan:{value:0},dissolve:{value:1}};
  const r={id,model,uniforms,links:[],clips:{},loaded:false};
  r.ready=preloadDoll(id,lite).then(gltf=>{
    const actor=clone(gltf.scene);
    actor.scale.setScalar(1.87);
    let body;
    actor.traverse(o=>{if(o.isSkinnedMesh)body=o;});
    uniforms.portrait.value=body.material.map;
    body.material=porcelain(uniforms,false,projection);
    body.frustumCulled=false;
    if(projection)body.renderOrder=1.45;
    else {
      const outline=new T.SkinnedMesh(body.geometry,porcelain(uniforms,true));
      outline.bind(body.skeleton,body.bindMatrix);outline.frustumCulled=false;
      actor.add(outline);
    }
    r.mixer=new T.AnimationMixer(actor);
    for(const clip of gltf.animations)r.clips[clip.name]=r.mixer.clipAction(clip);
    r.root=actor.getObjectByName('Pivot');r.head=actor.getObjectByName('Nape') ?? actor.getObjectByName('Head');
    r.torso=actor.getObjectByName('Body');r.skirt=actor.getObjectByName('Hem');
    for(const bone of body.skeleton.bones){
      const name=bone.name;
      if(!/^(SideWaves|Tendril|Bow|Drop|Wing|Crown|Frill|Hem|Flounce|FinBase|WhaleTail|TailBend|Flukes)/.test(name))continue;
      const side=/L$|-1$/.test(name)?-1:1, tail=/Tail|Flukes/.test(name);
      const weight=/Frill|Flounce|Drop/.test(name)?.096:tail?.115:/Hem/.test(name)?.045:.079;
      const frequency=/Flukes|Tendril|Bow/.test(name)?12:/TailBend|SideWaves/.test(name)?16:21;
      r.links.push({bone,side,tail,frequency,weight,angle:0,speed:0,rest:new T.Quaternion()});
    }
    r.headBase=new T.Quaternion();
    r.model.add(actor);r.loaded=true;
    pose(r,'idle',0);
    return r;
  });
  return r;
}

// Spring response to the current player's vertical impulses, turns and changes
// in velocity. Clip tracks supply the looping motion, springs survive clip cuts.
function follow(r,dt,beat) {
  const height=r.root.position.y+beat*.032, yaw=r.model.rotation.y;
  const snap=!(dt>=0&&dt<.18)||r.height===undefined;
  const pitch=r.root.rotation.x;
  const dy=snap?0:height-r.height,turn=snap?0:T.MathUtils.clamp(yaw-r.yaw,-.22,.22);
  const tilt=snap?0:pitch-r.tilt;
  r.height=height;r.yaw=yaw;r.tilt=pitch;
  r.root.position.y=height;
  r.headBase.copy(r.head.quaternion);
  r.head.rotateX(.049*beat);
  const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
  for(const s of r.links) {
    s.rest.copy(s.bone.quaternion);
    if(snap){s.speed=s.angle=0;continue;}
    const f=s.frequency;
    s.speed+=f*(.25*turn+s.side*(.46*tilt-1.47*dy))*(s.weight/.1);
    for(let i=0;i<steps;i++){
      s.speed-=h*(1.36*f*s.speed+f*f*s.angle);
      s.angle+=s.speed*h;
    }
    const delta=s.weight*Math.tanh(s.angle/s.weight);
    s.bone.rotateZ(delta);
    if(!s.tail)s.bone.rotateX(.57*delta*s.side);
  }
}

export function pose(r,anim,time,beat=0,clock=time) {
  if(!r.loaded)return;
  if(r.active){
    r.root.position.y=r.baseY;
    r.head.quaternion.copy(r.headBase);
    for(const link of r.links)link.bone.quaternion.copy(link.rest);
  }
  const clip=r.clips[anim]??r.clips.idle;
  if(r.active!==clip){
    r.active?.stop();
    r.active=clip.reset().play();
  }
  const length=clip.getClip().duration;
  const loop=anim==='idle'||anim==='walk'||anim==='happy';
  clip.time=loop?Math.max(0,time)%length:T.MathUtils.clamp(time,0,length-.00001);
  r.mixer.update(0);
  r.baseY=r.root.position.y;
  const dt=clock-(r.lastClock??clock);r.lastClock=clock;
  follow(r,dt,beat);
  const happy=anim==='happy'&&clip.time<.71;
  const close=(anim==='skill'&&time>.083&&time<.244)||(clock+1.09)%4.13<.117;
  r.uniforms.expression.value=anim==='hurt'?3:happy?2:close?1:0;
}

