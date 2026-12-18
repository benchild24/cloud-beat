import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { enamel } from '../dolls/sculpt.js';
import { makeFoe,poseFoe,foeSpec } from './index.js';
import { BillboardBatch } from '../billboards.js';
import { cameos } from '../portraits.js';
import { Workshop, gold } from './parts.js';

// 只为重甲首领生成一对三层护肩。按躯干矩阵定位，跟着转身、起跳和受击。
function armorShell(){
  const node=new T.Group(), s=new Workshop(true);
  node.name='重甲 · 护肩';
  for(const side of [-1,1]){
    for(let i=2;i>=0;i--){
      const x=side*(.397-.013*i),y=-.013-.068*i,z=.084+.012*(2-i);
      const rim=[[-.118,.039],[-.081,.102],[.053,.115],[.121,.052],[.101,-.039],[.018,-.094],[-.085,-.061]];
      const points=rim.map(([u,v])=>[side*u,v]);
      s.cut(node,'#303953',[x,y,z-.111],points,.112,.009);
      s.cut(node,i===0?'#b7d8ed':'#7994b1',[x,y,z],points,.025,.006);
      s.cut(node,'#405573',[x,y,z+.034],points.map(([u,v])=>[u*.81,v*.77]),.012,.003);
      s.cut(node,i===0?gold:'#9bd9fa',[x,y,z+.051],
        [[-.063,.019],[0,.044],[.063,.019],[.063,-.006],[0,.016],[-.063,-.006]],.007,.002);
      if(!i)for(const k of [-1,1])s.disc(node,gold,[x+k*.077,y+.05,z+.052],.012,.012);
    }
  }
  const uniforms={edge:{value:.0036},flash:{value:0}};
  s.finish(node,enamel(false,uniforms),enamel(true,uniforms));
  node.matrixAutoUpdate=false;
  return node;
}

// 每类怪物只提交两次绘制（着色和轮廓）。每一行纹理是一只怪的色调和刚性关节矩阵。
// 同种怪可以同时处于不同动作，保留独立的抖动、转身、受击和死亡时间。
class Crowd {
  constructor(scene,id) {
    const rig=this.rig=makeFoe(id,true);
    const parts=this.parts=[];
    rig.model.traverse(mesh=>{
      if(mesh.isMesh&&mesh.material.side!==T.BackSide)parts.push(mesh);
    });
    const source=mergeGeometries(parts.map((mesh,i)=>{
      const g=mesh.geometry;
      g.setAttribute('boneIndex',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i),1));
      return g;
    }));
    const geometry=this.geometry=new T.InstancedBufferGeometry();
    geometry.index=source.index;
    geometry.attributes=source.attributes;
    geometry.instanceCount=0;
    this.stride=1+4*parts.length;
    const uniforms={edge:{value:id==='queen'||rig.def.boss?.014:.022},transforms:{value:null}};
    this.texture=uniforms.transforms;
    this.resize(id==='queen'||rig.def.boss?4:32);
    this.group=new T.Group();
    for(const ink of [false,true]) {
      const mesh=new T.Mesh(geometry,enamel(ink,uniforms,false,true));
      mesh.frustumCulled=false;
      this.group.add(mesh);
    }
    this.group.name='敌群·'+rig.def.name;
    scene.add(this.group);
  }
  resize(count) {
    const old=this.texture.value, data=new Float32Array(count*this.stride*4);
    if(old){data.set(old.image.data);old.dispose();}
    this.texture.value=new T.DataTexture(data,this.stride,count,T.RGBAFormat,T.FloatType);
    this.capacity=count;
  }
  add(e,record) {
    const {rig,geometry,parts}=this;
    const index=geometry.instanceCount++;
    if(index===this.capacity)this.resize(this.capacity*2);
    const arr=this.texture.value.image.data;
    const off=index*this.stride*4;
    const {def,model,uniforms}=rig;
    const dying=record.death>=0;
    poseFoe(rig,dying?'death':'move',dying?record.death:record.clock,record);
    const size=e.def.size*e.scale;
    const scale=size*(e.def.boss?1.055:1.146)*Math.max(.015,e.born)/Math.max(def.height,def.width*.746);
    model.scale.setScalar(scale);
    model.position.set(e.x,.086+.106*scale,e.z);
    model.rotation.set(-.741,record.turn,0);
    model.updateMatrixWorld();
    // 新模型自带配色，原精灵复用的染色只给小首领保留。
    const tint=e.mini&&e.tint?e.tint:white;
    const icy=e.frozen>0&&!dying;
    const danger=(e.charging||e.enraged)&&!dying;
    arr[off]=icy?.61:tint[0];
    arr[off+1]=danger?.51:icy?1.08:e.elite?.842:tint[1];
    arr[off+2]=danger?.43:icy?1.52:e.elite?.564:tint[2];
    if(e.burn>0 && !icy && !dying){
      arr[off]*=1.38;
      arr[off+1]*=.69+.09*Math.sin(record.clock*15);
      arr[off+2]*=.54;
    }
    // 双线持续命中时保留首领本色。传送提示与死亡闪光不受影响。
    const hit=Math.max(uniforms.flash.value,dying?0:e.flash*.58);
    arr[off+3]=Math.max(e.bossDef&&!dying?hit*.4:hit,e.tele?.269+.229*Math.sin(record.clock*33):0);
    for(let i=0;i<parts.length;i++)parts[i].matrixWorld.toArray(arr,off+4+i*16);
  }
  commit(){
    this.group.visible=this.geometry.instanceCount!==0;
    if(this.group.visible)this.texture.value.needsUpdate=true;
  }
}

const white=[1,1,1];
function modelOf(e) {
  if(e.def.boss)return foeSpec(e.bossId)?e.bossId:'queen';
  if(e.type==='wormlet')return 'worm';
  return foeSpec(e.type)?e.type:null;
}
const point=new T.Vector3();
const shoulderOffset=new T.Matrix4();

export class FoeStage {
  constructor(scene,camera) {
    this.scene=scene;this.camera=camera;
    this.crowds=new Map();
    this.armor=[];
    this.quality=0;
    const texture=new T.TextureLoader().load('art/portraits.webp');
    texture.colorSpace=T.SRGBColorSpace;
    this.flats=new BillboardBatch({texture,cols:5,rows:5,capacity:512,anchorBottom:true,alphaCut:.24});
    this.flats.material.forceSinglePass=true;
    scene.add(this.flats.mesh);
    this.clear();
  }
  clear() {
    for(const shell of this.armor)shell.visible=false;
    this.flats.geometry.instanceCount=0;
    this.records=new WeakMap();
    this.dying=new Set();
    this.now=0;
    for(const c of this.crowds.values()) c.group.visible=false;
  }
  record(e) {
    let rec=this.records.get(e);
    if(!rec) {
      const id=modelOf(e);
      if(!id)return;
      if(!this.crowds.has(id))this.crowds.set(id,new Crowd(this.scene,id));
      const crowd=this.crowds.get(id);
      rec={crowd,turn:0,clock:e.ph,attackStart:-10,hurtStart:-10,death:-1,
        hop:0,attack:0,hurt:0,oldSpiral:e.spiral,tele:false,charge:false};
      this.records.set(e,rec);
    }
    return rec;
  }
  cue(e,event) {
    if(event==='hurt')this.onHurt?.(e);
    const r=this.record(e);
    if(!r||r.death>=0)return;
    if(event==='death') {
      r.death=0;
      this.dying.add(e);
    } else if(event==='attack') {
      if(this.now-r.attackStart>.49*r.crowd.rig.duration.attack)r.attackStart=this.now;
    } else r.hurtStart=this.now;
  }
  begin() {
    this.flats.begin();
    this.armored=0;
    for(const shell of this.armor)shell.visible=false;
    for(const c of this.crowds.values())c.geometry.instanceCount=0;
  }
  inView(e) {
    point.set(e.x,0,e.z).project(this.camera);
    return Math.abs(point.x)<1.32&&point.y<1.32&&point.y>-1.65;
  }
  show(e,player,dt) {
    if(!this.inView(e))return true;
    const r=this.record(e);
    if(!r)return false;
    if(r.death>=0||e.hp<=0)return true;
    const {duration,id}=r.crowd.rig;
    const dx=player.x-e.x, dz=player.z-e.z;
    const near=dx*dx+dz*dz<(e.r+.93)**2;
    if(!(e.frozen>0)){
      r.clock+=dt;
      // 倾向镜头的四分之三侧身让两侧靠近的敌人都露出眼睛。
      r.turn=T.MathUtils.damp(r.turn,.564*Math.tanh(dx*.57),9,dt);
      if((r.tele&&!e.tele)||(r.charge&&!e.charging)||e.spiral!==r.oldSpiral||
         (e.type==='bot'&&Math.hypot(e.kx||0,e.kz||0)>6)||
         (near&&id!=='queen'&&id!=='popup'&&this.now-r.attackStart>duration.attack+.17))
        this.cue(e,'attack');
      r.oldSpiral=e.spiral;r.tele=!!e.tele;r.charge=!!e.charging;
      r.hop=id==='slime'&&(!e.bossDef||e.bossDef.hop)?e.hop:undefined;
      r.attack=e.charging?.229:Math.min(1,(this.now-r.attackStart)/duration.attack);
    }else r.attackStart+=dt;
    r.hurt=Math.min(1,(this.now-r.hurtStart)/duration.hurt);
    // 降档保留近身怪、精英和首领的关节动画。远处用同一模型烘焙的图集，
    // 不回退到共用旧外观的染色精灵。冻结、转身、受击与跳跃仍跟随战斗状态。
    if(this.quality && !e.bossDef && !e.elite && dx*dx+dz*dz>(this.quality===2?35:100) && this.flats.texture.image?.width){
      const size=e.def.size*e.scale*e.born*1.24;
      const hop=r.hop==null?.044*Math.sin(r.clock*5):.32*Math.sin(r.hop*Math.PI);
      const ice=e.frozen>0;
      this.flats.push(e.x,hop,e.z,dx>0?-size:size,size,cameos.indexOf(r.crowd.rig.skin),
        ice?.61:1,ice||!(e.burn>0)?1:.65,ice?1.52:e.burn>0?.51:1,1,e.flash*.58,.043*Math.sin(r.clock*4));
    }else {
      r.crowd.add(e,r);
      if(e.affixes?.includes('armored') && !(e.crackT>0)){
        if(this.armored===this.armor.length){
          const shell=armorShell();
          this.armor.push(shell);this.scene.add(shell);
        }
        const shell=this.armor[this.armored++],rig=r.crowd.rig;
        // 巨像和列车的手臂前伸，肩甲上缘需越过拳套。
        const bulky=rig.id==='colossus'||rig.id==='trojantrain';
        shoulderOffset.makeTranslation(0,bulky?.39:.055,bulky?.82:.12);
        shell.matrix.copy(rig.core.matrixWorld).multiply(shoulderOffset)
          .scale(point.setScalar(rig.def.width*(bulky?.932:1)));
        shell.matrixWorldNeedsUpdate=true;
        shell.visible=true;
      }
    }
    return true;
  }
  end(dt) {
    this.flats.end();
    for(const e of this.dying) {
      const r=this.record(e);
      if(r.death>=r.crowd.rig.duration.death){this.dying.delete(e);continue;}
      if(this.inView(e))r.crowd.add(e,r);
      r.clock+=dt;
      r.attack=Math.min(1,r.attack+dt/r.crowd.rig.duration.attack);
      r.hurt=Math.min(1,r.hurt+dt/r.crowd.rig.duration.hurt);
      r.death+=dt;
    }
    this.now+=dt;
    for(const c of this.crowds.values())c.commit();
  }
}
