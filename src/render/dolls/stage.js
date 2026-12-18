import * as T from 'three';
import { foeSpec,makeFoe,poseFoe } from '../foes/index.js';
import { Sigils } from '../effects/sigils.js';
import { makeDoll, pose, preloadDoll } from './index.js';
import { accents } from './accents.js';

// 近景与战场各缓存一个细分级别，眼睑和嘴型由同一组表情编号驱动。
const dolls = new Map();
function getDoll(id, parent, preview) {
  const key = preview ? id : id + '_field';
  if (!dolls.has(key)) dolls.set(key,makeDoll(id,!preview));
  const rig = dolls.get(key);
  if (rig.model.parent !== parent) {
    parent.add(rig.model);
    rig.model.position.set(0,0,0);
    rig.model.rotation.set(0,0,0);
    rig.model.scale.setScalar(preview ? 1 : .666);
    rig.uniforms.edge.value = preview ? .0038 : .012;
    rig.uniforms.flash.value = 0;
  }
  return rig;
}

export class HeroStage {
  constructor(scene) {
    this.mount = new T.Group();
    scene.add(this.mount);
    this.mount.rotation.x = -.819;
    this.twins = [];
  }
  show(id,player,t,beat,flash,twins=[]) {
    if (this.rig?.id !== id || this.rig.model.parent !== this.mount) {
      this.mount.clear();
      this.rig = getDoll(id,this.mount,false);
      this.last = t;
    }
    const rig = this.rig, p = player;
    this.mount.position.set(p.x,.14,p.z);
    const dt = Math.min(.08,t-this.last);
    this.last = t;
    const yaw = p.face*(p.moving ? .57 : .133);
    rig.model.rotation.y = T.MathUtils.damp(rig.model.rotation.y,yaw,15,dt);
    rig.uniforms.flash.value = Math.min(.7,flash);
    const dashing = p.dash > 0;
    const time = dashing ? .22*(1-p.dash/.16) : p.anim==='hurt' ? .45-p.hurtT : p.animT;
    pose(rig,dashing ? 'dash' : p.anim,time,beat,t);

    // 分身复用同一份战斗 GLB，独立骨架与材质。共用动作时间，受击时仍走路或待机。
    for (const twin of twins) {
      let copy=this.twins[twin.idx];
      if (!copy) {
        copy=this.twins[twin.idx]=makeDoll('gemini',true,'starlight');
        this.mount.parent.add(copy.model);
      }
      const model=copy.model;
      model.visible=true;
      model.position.set(twin.x,.17,twin.z);
      model.rotation.set(this.mount.rotation.x,rig.model.rotation.y,0);
      model.scale.setScalar(.605);
      // 换位交叉时让出本体轮廓，即便分身处于镜头前方。
      const distance=Math.hypot(twin.x-p.x,twin.z-p.z);
      copy.uniforms.dissolve.value=.14+.86*T.MathUtils.smoothstep(distance,.45,2.05);
      copy.uniforms.scan.value=t;
      const anim=p.anim==='hurt' ? (p.moving?'walk':'idle') : p.anim;
      pose(copy,dashing?'dash':anim,dashing?time:p.animT,beat,t);
    }
    for (let i=twins.length;i<this.twins.length;i++) this.twins[i].model.visible=false;
  }
}

let renderer;
export function displayDoll(container) {
  // 透明画布让模型与手绘远景分层。反复返回选人页复用同一上下文。
  if (!renderer) {
    renderer = new T.WebGLRenderer({alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  }
  const canvas = renderer.domElement;
  container.appendChild(canvas);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-2.5,2.5,2.5,-2.5,.1,50);
  scene.background=null;
  const backdrop=new T.Group(), aura=new Sigils(backdrop);
  const detail=accents();
  // 正面的光环位于角色背后，转身检查建模时不会遮住表情。
  backdrop.rotation.x=Math.PI/2;
  backdrop.position.set(0,2,-1.36);
  let rig, angle=0, press, action, request, last=0, clock=0, start=0,paused=false;
  let elevation=.055, pitch=elevation, zoom=1, target=1, subject=1.964;
  function fit() {
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    const scale=Math.max(4.55/h,4.36/w)*.5;
    camera.left=-w*scale;camera.right=w*scale;
    camera.top=h*scale;camera.bottom=-h*scale;
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(fit);
  observer.observe(container);
  fit();
  function play(name) { action=name;start=clock;paused=false; }
  function select(id) {
    scene.clear();
    delete container.dataset.loaded;
    if(foeSpec(id)){
      container.dataset.loaded=id;
      if(!dolls.has(id))dolls.set(id,makeFoe(id));
      rig=dolls.get(id);scene.add(rig.model);
      const d=rig.def;
      const scale=Math.min(3.324/d.height,3.69/d.width);
      rig.model.scale.setScalar(scale);
      rig.model.position.set(0,1.968-scale*(d.height*.5+(id==='bat'?.147:0)),0);
      subject=id==='queen'?2.391:id==='slime'?1.762:2.007;
    }else{
      rig=getDoll(id,scene,true);subject=id==='gpt'?2.588:2.506;
      const current=rig;
      current.ready.then(()=>{
        if(current!==rig)return;
        container.dataset.loaded=id;
        if(!globalThis.cloudBeatModels)preloadDoll(id,true).catch(()=>{});
      }).catch(()=>{ if(current===rig)container.dataset.loaded='error'; });
      scene.add(backdrop,detail.mesh);
    }
    angle=-.156;
    pitch=elevation=.055;
    target=zoom=1;
    rig.model.rotation.y=angle;
    play(rig.def?'move':'idle');
    container.dataset.hero=id;
  }
  const duration={skill:1.65,hurt:1.14,dash:1.1};
  function frame(now) {
    request=requestAnimationFrame(frame);
    if(!rig)return;
    const dt=Math.min(.072,(now-last)/1000);last=now;
    if(!paused)clock+=dt;
    const t=clock-start;
    rig.model.rotation.y=T.MathUtils.damp(rig.model.rotation.y,angle,19,dt);
    pitch=T.MathUtils.damp(pitch,elevation,15,dt);
    zoom=T.MathUtils.damp(zoom,target,14,dt);
    const y=T.MathUtils.lerp(1.968,subject,T.MathUtils.smoothstep(zoom,1,rig.def?1.87:1.47));
    camera.position.set(0,y+12*Math.sin(pitch),12*Math.cos(pitch));camera.lookAt(0,y,0);
    camera.zoom=zoom;camera.updateProjectionMatrix();
    if(rig.def){
      const length=rig.duration[action],phase=action==='move'?t:t%(length+(action==='death'?.177:.538));
      if(action==='move'||phase<length)poseFoe(rig,action,phase);
      else if(action==='death')poseFoe(rig,'death',length);
      else poseFoe(rig,'move',phase);
    }else{
      const span=duration[action],phase=span?t%span:t;
      const current=(action==='hurt'&&phase>.38)||(action==='dash'&&phase>.28)?'idle':action;
      const beat=matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : .37*Math.exp(-6*((clock*1.6)%1));
      pose(rig,current,phase,beat,clock);
      aura.begin();
      detail.mesh.visible=false;
      if(action==='skill'){
        const u=phase/span, level=T.MathUtils.smoothstep(u,0,.15)*(1-T.MathUtils.smoothstep(u,.53,.92));
        const kind={whale:0,claude:1,gpt:2,gemini:3}[rig.id];
        detail.update(kind,u);
        aura.place(kind,0,0,(kind===1?1.46:1.76)*(.69+.23*level+.23*u),phase,.88*level,u);
      }
      aura.end();
    }
    renderer.render(scene,camera);
  }
  function reset(){angle=0;elevation=.044;target=1;}
  const setAngle=value=>{elevation=T.MathUtils.clamp(value,-.46,.69);};
  container.onpointerdown=e=>{
    container.setPointerCapture(e.pointerId);
    press={x:e.clientX,y:e.clientY,angle,elevation};
  };
  container.onpointermove=e=>{
    if(!press)return;
    angle=press.angle+(e.clientX-press.x)*.013;
    setAngle(press.elevation+(e.clientY-press.y)*.0051);
  };
  container.onlostpointercapture=()=>{press=null;};
  container.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')angle+=e.key==='ArrowLeft'?-.25:.25;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')setAngle(elevation+(e.key==='ArrowUp'?.105:-.105));
    else if(e.key==='Home')reset();
    else return;
    e.preventDefault();
  };
  request=requestAnimationFrame(frame);
  // Allow for horns, fin ears and the outer curl of the twin tails in close-up.
  return {select,play,reset,inspect(close){
      const closeZoom={whale:1.52,claude:1.64,gpt:1.52,gemini:1.37};
      target=close?(rig.def?1.53:closeZoom[rig.id]):1;
    },
    pause(stop){paused=stop;},
    close(){
      cancelAnimationFrame(request);observer.disconnect();
      aura.dispose();detail.dispose();
      scene.clear();canvas.remove();
    }
  };
}

