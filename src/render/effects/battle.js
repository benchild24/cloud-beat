import * as T from 'three';
import { BillboardBatch } from '../billboards.js';
import { columns,rows,pictureIndex } from '../collection.js';
import { FX } from '../atlas.js';
import { Sigils } from './sigils.js';
import { Replays } from './replay.js';
import { GeminiEffects } from './gemini.js';
import { Drones } from './drones.js';
import { encore, ailments } from './encore.js';
import { Onigiri } from './onigiri.js';
import { LightRibbons,laser,lightning } from './light.js';
import { attackOn } from '../../audio/cues.js';

const tau=2*Math.PI,{sin,cos,min,max}=Math, smooth=T.MathUtils.smoothstep;
const cool=[.157,.82,1.41],warm=[1.45,.631,.118],purple=[.67,.373,1.4],ice=[.36,.84,1.36],red=[1.41,.179,.264];
const palette={whale:cool,claude:warm,gpt:purple,gemini:ice};
const light=[1,1,1];
const herald={queen:purple,loader:warm,mothership:red,duke404:ice,wormmother:[.527,1.33,.174],
  trojantrain:warm,ddos:purple,colossus:red,ransom:[1.3,.193,1.041],llm:cool};
const healing=[.183,1.22,.481];
const supplyColors={
  medkit:healing,energy:healing,antivirus:healing,restore:purple,overclock:red,
  fortune:purple,battery:cool,patch:ice,reroll:cool
};

// 模型、光带、图标和地面纹样共用世界坐标。所有持续时间与作用范围以战斗对象为准。
export class BattleArt {
  constructor(scene) {
    this.quality=0;
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.robots=new Drones(scene);
    this.sigils=new Sigils(scene);
    this.trails=new LightRibbons(scene);
    this.rice=new Onigiri(scene);
    this.copies=new Replays(scene);
    const poses=new T.TextureLoader().load('art/soloists.webp');
    poses.colorSpace=T.SRGBColorSpace;
    this.echoes=new BillboardBatch({texture:poses,cols:4,rows:1,capacity:28,alphaCut:.018,depthWrite:false,renderOrder:1.38});
    this.echoes.material.defines={AFTERIMAGE:1};
    this.echoes.material.forceSinglePass=true;
    scene.add(this.echoes.mesh);
    this.gemini=new GeminiEffects(scene);
    const texture=new T.TextureLoader().load('art/collection.webp');
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    this.icons=new BillboardBatch({texture,cols:columns,rows,capacity:320,alphaCut:.054,depthWrite:false,renderOrder:2.35});
    scene.add(this.icons.mesh);
    this.icons.material.forceSinglePass=true;
    this.reset();
  }
  reset() {
    this.gemini.reset();
    this.clock=0;
    this.impact=[];
    this.shards=[];
    this.embers=new WeakMap();
    this.tier=0;this.rise=1;
    this.dashes=[];
    this.supplies=[];
    this.cast=null;
    this.leader=null;
  }
  release(id,x,z,perfect){
    this.onRelease?.(perfect);
    this.cast={id,x,z,perfect,t:0};
  }
  hit(x,z,size,critical,ice,info){
    this.onHit?.(critical,info);
    if(this.impact.length<98)this.impact.push({x,z,size,critical,ice,t:0});
  }
  collect(id,x,z){
    this.supplies.push({id,x,z,t:0});
    if(this.supplies.length>6)this.supplies.shift();
  }
  step(x,z,dx,dz,perfect){
    this.dashes.push({x,z,dx,dz,perfect,t:0});
  }
  badge(id,x,y,z,w,opacity=1,angle=0,h=w){
    const frame=pictureIndex(id);
    if(frame>=0)this.icons.push(x,y,z,w,h,frame,1,1,1,opacity,0,angle);
  }
  loot(item,x,y,z,dye){
    const grade=item.tier||0;
    this.badge(item.id,x,y,z,1.04+grade*.054);
    if(grade===0)return;
    // 非加色的晶片在浅色石板和暗色机房里都能分辨，数量同时指示品阶。
    for(let i=0;i<grade;i++){
      const a=this.clock*1.64+tau*i/grade;
      this.N.push(x+cos(a)*.738,.421+.131*sin(this.clock*4+i),z+sin(a)*.713,.205,.307,FX.crystal,...dye,1,0,.17*sin(a));
    }
    if(grade>=2)this.trails.ray(x,y+grade*.596,z,x,.187,z,.149*grade,dye,.484,0,1);
    if(grade===3)this.A.push(x+.31,y+.48,z,.705,.705,FX.sparkle,...warm,.798,0,this.clock*.71);
  }
  begin(g,dt) {
    this.clock+=dt;
    this.A=g.batches.fxAdd;this.N=g.batches.fxNormal;
    this.sigils.begin();this.trails.begin();this.icons.begin();this.echoes.begin();
    this.beats=g.music.beatFloat();
    g.batches.decals.material.uniforms.time.value=this.beats;
    this.telegraph(g);
    this.robots.draw(this,g);
    if(this.shards.length)this.shieldBreaks(dt);
    this.resonance(g,dt);
    if(g.charId==='gemini')this.gemini.draw(this,g);
    if(g.boss?.hp>0){
      if(this.leader!==g.boss){this.leader=g.boss;this.entered=this.clock;}
      if(this.clock-this.entered<1.58)this.arrive(g.boss,this.clock-this.entered);
    }
    this.copies.draw(this,g.clones,g.player,g.world.uniforms.beat.value);
    this.rice.draw(this,g);
    for(const wave of g.rings)if(wave.rice&&wave.t>=0)this.rice.burst(this,wave);
    for(const f of g.frames)this.freeze(f);
    for(const c of g.clones)this.replay(c);
    for(const r of g.rings)if(!r.big&&r.t>=0) {
      const alpha=1-smooth(r.t-r.dur,0,.244);
      // 玩法对完美换位和星光闪现都发出同色的两圈。沿用实际波前，重音通用圈仍单独绘制。
      if(g.charId==='gemini' && !r.w && r.col[0]===.75 && r.col[1]===.65 && r.col[2]===1){
        this.sigils.place(5,r.x,r.z,r.r,r.t,alpha,r.t/r.dur,r.col);
        continue;
      }
      const concert=r.w?.id==='stadium',tier=r.w?.tier||0;
      const tint=tier===3?warm:tier===2?ice:r.col;
      this.sigils.place(4,r.x,r.z,r.r,r.t,alpha,r.t/r.dur,concert?[1.33,.275,.453]:tint);
      if(concert){
        this.sigils.place(4,r.x,r.z,r.r*.81,r.t,.63*alpha,r.t/r.dur,warm);
        // 舞台的环形均衡器，灯柱始终在有效半径以内。
        const count=this.quality?12:24;
        for(let j=0;j<count;j++){
          const a=j*tau/count, x=r.x+cos(a)*r.r*.91, z=r.z+sin(a)*r.r*.91;
          const h=.45+1.17*Math.abs(sin(a*5+this.beats*Math.PI));
          this.trails.ray(x,.13,z,x,h,z,.163,j%2?warm:purple,alpha*.84,0,1);
        }
      }
      if(r.w)for(let i=0;i<7+r.w.tier*2;i++){
        const a=i*tau/(7+r.w.tier*2)+r.t;
        this.N.push(r.x+cos(a)*r.r,.453+r.t,r.z+sin(a)*r.r,.438,.438,FX.note,...tint,alpha,0,sin(a)*.284);
      }
    }
    if(this.cast){
      encore(this,this.cast);
      if(this.cast.id==='gemini')this.gemini.release(this,this.cast);
      else if(this.cast.id!=='whale')this.flourish(this.cast);
      this.cast.t+=dt;
      if(this.cast.t>1.021)this.cast=null;
    }
    if(this.supplies.length)this.collectGlow(dt);
    for(const bolt of g.bolts){
      lightning(this.trails,bolt,this.quality);
      if(bolt.artId==='backbone'){
        const k=bolt.t/bolt.dur, size=.83+1.15*k;
        this.A.push(bolt.x2,.89,bolt.z2,size,size,FX.ring,...cool,1-k);
        const x=bolt.x1+(bolt.x2-bolt.x1)*k,z=bolt.z1+(bolt.z2-bolt.z1)*k;
        this.N.push(x,.962,z,.68,.85,FX.crystal,...ice,1-k*.63,0,this.clock*4);
      }
      if(bolt.tier>=2)this.A.push(bolt.x2,.779,bolt.z2,.967,.967,FX.sparkle,...(bolt.tier===3?warm:ice),1-bolt.t/bolt.dur);
    }
    for(const beam of g.beams)laser(this.trails,beam,this.clock);
    this.dashTrail(g,dt);
    this.impacts(dt);
    for(const strike of g.strikes) {
      const grade=strike.w?.tier||0;
      const dye=grade===2?ice:warm;
      if(strike.done){
        if(strike.w?.id==='supercomp')this.sigils.place(3,strike.x,strike.z,strike.r,strike.t,1-(strike.t-strike.dur)*10,1,purple);
        continue;
      }
      const f=1-strike.t/strike.dur;
      for(let k=0;k<grade;k++){
        const a=k*2.4+f*3.71;
        this.A.push(strike.x+f*3+.414*cos(a),.877+10*f,strike.z-f*2+.414*sin(a),.463,.63,FX.sparkle,...dye,1,0,a);
      }
      if(strike.w?.id==='supercomp'){
        const a=this.clock*5;
        this.sigils.place(4,strike.x,strike.z,strike.r,strike.t,.72,1-f,purple);
        for(let k=0;k<3;k++){
          const w=a+k*tau/3;
          this.trails.ray(strike.x+3*f+.72*cos(w),.44+10*f,strike.z-2*f+.72*sin(w),
            strike.x+3*f+1.2+cos(w),3.37+10*f,strike.z-2*f-.62+sin(w),.324,k?purple:cool,.9,this.clock,2);
          this.N.push(strike.x+3*f+.41*cos(w),.44+10*f,strike.z-2*f+.41*sin(w),.473,.647,FX.crystal,.92,.53,1,1,0,a);
        }
      }
      this.trails.ray(strike.x+3*f+2.16,10*f+4.43,strike.z-2*f-.54,strike.x+3*f,.4+10*f,strike.z-2*f,1.264,warm,1,this.clock,2);
    }
    for(const t of g.turrets){
      const farm=t.w?.id==='printfarm',a=t.sticker?purple:t.w?.tier===3?warm:cool;
      this.sigils.place(4,t.x,t.z,.65+.12*t.pop,this.clock,min(.75,t.life*2),1,a);
      const h=(farm?1.71:1.38)+.214*t.pop;
      if(t.w?.tier>=2)this.A.push(t.x-.46,.88+.439*sin(this.clock*3),t.z,.483,.483,FX.sparkle,...a,.873);
      if(farm){
        // 双滑轨之间扫描，喷头按反拍印出一张小纸片。
        const y=.26+1.43*(this.beats%1);
        for(const k of [-1,1]){
          this.trails.ray(t.x+.92*k,.14,t.z,t.x+.92*k,1.84,t.z,.252,cool,.94);
          this.badge('paper',t.x+.81*k,1.55+.67*t.pop,t.z-.17,.736,.86,-k*.29);
        }
        this.trails.ray(t.x-.93,y,t.z+.26,t.x+.93,y,t.z+.26,.362,warm,.98);
        this.sigils.place(3,t.x,t.z,1.17+.23*t.pop,this.clock,.74,1,cool);
      }
      const item=t.sticker?'brush':(t.w?.id || 'printer');
      this.badge(item,t.x,.62+.091*sin(this.clock*4+t.x),t.z,h,min(1,t.life*2),t.pop*-.18,h);
      if(t.pop>.04)this.A.push(t.x,1.09,t.z,.768,.768,FX.sparkle,...a,t.pop);
    }
    if(g.satPos)for(const [x,z,id,tier] of g.satPos) {
      const dx=x-g.player.x,dz=z-g.player.z;
      const spin=id==='dish'?.126*sin(this.clock*2):this.clock*(id==='disc'?3:-7);
      const cold=id==='cryostorm';
      if(tier>=2)this.A.push(x,.86,z,1.426,1.426,FX.glow,...(tier===3?warm:ice),.403);
      if(cold){
        this.N.push(x,.855,z,1.73,1.73,FX.flake,.614,.977,1,.92,0,-this.clock);
        this.trails.ray(x-dx*.19,.813,z-dz*.19,x+dx*.22,.887,z+dz*.22,.361,ice,.83,this.clock,2);
      }
      this.badge(id,x,.863,z,.965,1,spin);
      let X=x,Z=z;
      for(let i=1;i<=(this.quality===2?4:8);i++) {
        const a=-i*.094, U=g.player.x+cos(a)*dx-sin(a)*dz, V=g.player.z+cos(a)*dz+sin(a)*dx;
        this.trails.ray(U,.816,V,X,.816,Z,.284-.018*i,cold?ice:tier===3?warm:id==='disc'?purple:cool,.913-i*.104);
        if(cold&&i%3===1)this.N.push(U,.869,V,.179,.29,FX.crystal,.697,.961,1,1-i*.09,0,i+this.clock);
        X=U;Z=V;
      }
    }
  }
  telegraph(g) {
    if(g.state!=='combat')return;
    const beat=Math.floor(this.beats), k=this.beats-beat, next=((beat+1)*4)%16;
    const D=g.batches.decals;
    for(const e of g.bosses){
      const move=attackOn(g,e,next);
      if(!move)continue;
      const x=e.x,z=e.z,r=e.r, spiral=move.k==='spiral';
      // 橘红虚线向内合拢。持续螺旋弹只给轻提示，随机环弹不虚构方向。
      const fade=spiral?.32:.53+.39*k;
      D.push(x,z,2*(r+.22+(1-k)*1.27),1,.051,1,.203,.145,fade);
      const aim=move.k==='charge'?e.chargeDir:Math.atan2(g.player.z-z,g.player.x-x);
      if(move.k==='charge' && Number.isFinite(aim)){
        const dx=cos(aim),dz=sin(aim);
        for(const side of [-1,1]){
          const a=x+dz*side*.52,b=z-dx*side*.52;
          this.trails.ray(a,.147,b,a+dx*6,.147,b+dz*6,.157,red,fade);
        }
        for(let i=0;i<4;i++){
          const d=r+.62+i*1.12+k*.93,X=x+dx*d,Z=z+dz*d;
          for(const j of [-1,1])this.trails.ray(X-dx*.39+dz*j*.38,.16,Z-dz*.39-dx*j*.38,X,.16,Z,.224,red,fade);
        }
      }else if(move.k==='fan'){
        for(let i=0;i<move.n;i++){
          const a=aim+(i-(move.n-1)/2)*move.spread;
          const d=r+1.27+k;
          this.trails.ray(x+r*cos(a),.31,z+r*sin(a),x+d*cos(a),.31,z+d*sin(a),.177,red,fade,0,1);
        }
      }else{
        const n=spiral?move.arms:8;
        for(let i=0;i<n;i++){
          const a=i*tau/n+(spiral?e.spiral:0),d=r+.31+(1-k)*.8;
          this.N.push(x+d*cos(a),.31,z+d*sin(a),.254,.377,FX.crystal,...red,fade,0,-a-1.57);
        }
      }
    }
    for(const x of g.xmarks)if(!x.done){
      const last=(x.hitTime!=null?x.hitTime-g.music.songTime():x.dur-x.t)<=g.music.beatDur;
      D.push(x.x,x.z,x.r*2,1,last?.105:.064,1,last?.49:.22,.14,(last?.57:.33)+.4*(1-k)**4);
    }
  }
  arrive(b,t) {
    const dye=herald[b.bossId]||red;
    const fade=1-smooth(t,.602,1.58);
    const scale=b.def.size*b.scale*.55;
    this.sigils.place(4,b.x,b.z,scale*(1.7-.62*smooth(t,0,.613)),t,fade,.8,dye);
    for(let i=0;i<16;i++){
      const a=i*tau/16+t*.286;
      const l=scale*(1.04+.164*sin(i*13+t*5)),x=b.x+cos(a)*l,z=b.z+sin(a)*l;
      const h=.132+Math.sin(Math.PI*min(t/(1.017+.48*(i%3)/2),1))*(1.1+Math.cos(i*6.7));
      this.trails.ray(x,.11,z,x,h+.152,z,.146,dye,fade*.82,0,1);
      this.N.push(x,h,z,.265,.344,FX.crystal,...(i%3?dye:warm),fade,0,t+a);
    }
  }
  end(){
    this.icons.end();this.sigils.end();this.trails.end();this.echoes.end();
  }
  collectGlow(dt) {
    for(const f of this.supplies) {
      const {id,x,z}=f,t=f.t/.745,a=1-smooth(t,.206,1);
      const color=supplyColors[id]||warm;
      const size=.27+.69*Math.sin(Math.min(t*4,1.57));
      this.badge(id,x,2.12+t*1.42,z-.769,size,a,.132*sin(t*7));
      for(let i=0;i<9;i++){
        const turn=i*tau/9+t*2.17,r=.561+.898*t;
        this.A.push(x+cos(turn)*r,.17+((i*17)%7/7)*1.51+t,z+sin(turn)*r,.441,.441,FX.sparkle,...color,a);
      }
      this.sigils.place(4,x,z,1.22*size,f.t,.591*a,t,color);
      f.t+=dt;
    }
    this.supplies=this.supplies.filter(f=>f.t<.745);
  }
  flourish(c) {
    const {x,z,t,id}=c, dye=palette[id]||cool;
    const fade=1-smooth(t,.189,1.019);
    // 三重升起的光弧和上行微尘中间留空，角色脸部始终可见。
    for(let k=0;k<3;k++){
      let last;
      for(let j=0;j<=21;j++){
        const a=k*tau/3+t*4+j*.066,r=(.638+t*1.418+.2*k)*(1+.091*sin(a*3));
        const q=[x+r*cos(a),.361+(j/21)*(1.39+1.35*t),z+r*sin(a)];
        if(last)this.trails.ray(...last,...q,.104+(.047*k),k===1?warm:dye,fade*j/21);
        last=q;
      }
    }
    for(let i=0;i<44;i++) {
      const u=(i*7%41)/41, a=i*2.399+t*(1.001+u);
      const d=.885+u*1.171+t*1.563;
      const h=.221+u*t*4+sin(2.89*t)*.846;
      const w=.097+.337*(.5+.5*cos(t*9+i));
      this.A.push(x+cos(a)*d,h,z+sin(a)*d,w,w,FX.sparkle,...(i%3?dye:warm),fade);
    }
    if(c.perfect)this.sigils.place(4,x,z,1.6+2.4*t,t,.864*fade,1,warm);
  }
  freeze(f){
    const {x,z,half:h,t,dur}=f,alpha=smooth(t,0,.112)*smooth(dur-t,0,.465);
    this.sigils.place(1,x,z,h,t,alpha,t/dur);
    const shine=max(0,1-t/1.448);
    for(let i=0;i<4;i++) {
      const sx=i&1?1:-1, sz=i&2?1:-1;
      const X=x+h*sx,Z=z+h*sz;
      for(const [dx,dz] of [[-sx,0],[0,-sz]]) {
        this.trails.ray(X+dx*1.28,.15,Z+dz*1.28,X,.15,Z,.186,warm,alpha);
      }
      const size=.66+.23*sin(t*4+i);
      this.N.push(X,.32,Z,size,size,FX.flake,1,1,1,alpha,0,t*.255);
    }
    for(let i=0;i<(this.quality?18:44);i++){
      const px=2*(i*.618%1)-1,pz=2*(i*.4123%1)-1;
      const drift=(i*.406+t*.346)%1;
      const w=.149+.34*(.46+.5*cos(i))+.122*shine;
      this.N.push(x+h*px,.176+drift*1.83,z+h*pz,w,w,i%4===0?FX.flake:FX.crystal,.78,.985,1,
        (.49+.49*shine)*alpha*sin(Math.PI*drift),0,i+t*.76);
    }
  }
  shatter(x,z,size) {
    this.shards.push({x,z,size,t:0});
  }
  shieldBreaks(dt) {
    const count=this.quality?8:16;
    for(const f of this.shards) {
      const u=min(1,f.t/.52), a=1-u*u;
      for(let i=0;i<count;i++){
        const angle=tau*i/count+.21, d=f.size*(.42+.54*u), s=f.size*.13*a;
        const x=f.x+d*cos(angle), z=f.z+d*sin(angle);
        const y=f.size*(.43+u*(1.22+.35*sin(i*14))-1.49*u*u);
        this.N.push(x,y,z,s,s*1.69,FX.crystal,...ice,a,0,angle+u*5);
        if(!this.quality)this.A.push(x,y,z,s*1.68,s*1.68,FX.sparkle,...cool,a,0,u*4);
      }
      f.t+=dt;
    }
    this.shards=this.shards.filter(f=>f.t<.52);
  }
  status(e,size) {
    const x=e.x,z=e.z,w=size*e.born;
    if(w<.1)return;
    if(e.poisoned>0 || e.slowT>0)ailments(this,e,w);
    if(e.crackT>0){
      const s=min(.81,max(.53,.39*w))*e.born;
      this.N.push(x+w*.32,w*1.14,z-w*.37,s,s,FX.cracked);
    }else if(e.armor>0){
      const s=min(.65,max(.35,.32*w))*e.born;
      this.N.push(x+w*.32,w*1.14,z-w*.37,s,s,FX.armor);
      if(e.armorHit>0 && e.flash>0 && !this.quality){
        this.A.push(x+w*.32,w*1.14,z-w*.37,s*1.64,s*1.9,FX.sparkle,...ice,e.flash*min(1,e.armorHit*3),0,-.65);
      }
    }
    if(e.shieldHp>0){
      const strength=min(1,e.shieldHp/e.shieldMax);
      const span=w*(1.46+.018*cos(this.beats*tau));
      // 模型沿斜俯视方向倾斜。把晶面放在模型中心附近，避免透视放大和横向漂移。
      this.N.push(x,.55*w,z-.257*w,span,span,FX.barrier,1,1,1,.49+.42*strength,0,this.clock*.29);
      for(let i=0;i<6;i++){
        const a=this.clock*1.32+i*tau/6, s=w*(.08+.045*strength);
        this.N.push(x+cos(a)*w*.55,.24*w,z+sin(a)*w*.51,s,s*1.44,FX.crystal,...ice,.49+strength*.48,0,sin(a)*.19);
      }
    }
    // burning 在游戏侧可能停在 0.3。用剩余灼烧量跟踪持续时间，余焰只衰减一次。
    if(e.burn>0)this.embers.set(e,this.clock);
    const fire=e.burn>0?1:e.burning>0?max(0,1-(this.clock-(this.embers.get(e)??-1))/.3):0;
    if(fire>0){
      const count=e.bossDef?8:this.quality?1:3;
      for(let i=0;i<count;i++){
        const u=(this.clock*1.72+e.ph+i*.381966)%1;
        const dx=count===1?.24:((i*.618)%1-.47)*.756;
        const phase=this.clock*9+e.ph+4.3*i;
        const s=(e.bossDef?.159:.276)*w*(1-.45*u);
        const px=x+w*(dx+.03*sin(phase)),py=w*(.51+.286*u-.069*cos(i*4)),pz=z+w*.148;
        const opacity=(count===1?1:sin(u*Math.PI)**.59)*fire;
        this.N.push(px,py,pz,s,s*(1.4+.31*sin(phase)),FX.flame,1,1,1,opacity,0,.24*cos(phase));
        if(!this.quality){
          this.A.push(px,py,pz,s*1.72,s*1.93,FX.glow,1,.146,.01,opacity*.38);
          this.A.push(px,py+w*.25*u,pz,.132,.225,FX.sparkle,1.5,.43,.09,(1-u)*fire);
        }
      }
    }
  }
  resonance(g,dt) {
    const tier=g.run.resonance, {x,z}=g.player;
    if(tier>this.tier)this.rise=0;
    this.tier=tier;
    if(!tier||g.state!=='combat')return;
    const color=tier>=5?warm:tier>=3?purple:cool;
    const time=this.beats*tau/8, motion=this.motion.matches?0:g.save.data.settings.pulse;
    const count=this.quality===2?min(tier,3):tier;
    for(let i=0;i<count;i++){
      const a=i*tau/count+time*motion, k=.5+.5*cos(this.beats*tau)*motion;
      const r=1.03+.035*tier;
      const s=.146+.072*k;
      this.N.push(x+cos(a)*r,.13,z+sin(a)*r,s,s*1.57,FX.twin,...color,.9,0,-a);
    }
    if(this.rise<.53 && motion>0){
      const u=this.rise/.53;
      for(let i=0;i<6+tier;i++){
        const a=i*tau/(6+tier)+u*.32,d=1.04+u*.62,s=.36*(1-u*u);
        this.A.push(x+d*cos(a),.22+1.91*u,z+d*sin(a),s,s*1.38,FX.sparkle,...color,(1-u)*motion,0,-u);
      }
      this.rise+=dt;
    }
  }
  frozen(e) {
    const w=e.scale*e.def.size,a=min(1,e.frozen*4);
    for(let j=-1;j<=1;j++){
      const s=(.257+.037*cos(j+this.clock*4))*w;
      this.N.push(e.x+w*j*.309,.158,e.z+.123*w,s,s*(j===0?1.732:1.189),FX.crystal,.64,.974,1,.891*a,0,-j*.407);
    }
    this.N.push(e.x,.81*w,e.z-.329*w,.482,.482,FX.flake,.737,.996,1,a,0,.29*sin(this.clock));
  }
  replay(c) {
    const {x,z,t,dur}=c;
    const a=smooth(t,0,.248)*smooth(dur-t,0,.426);
    this.sigils.place(2,x,z,1.49,t,.86*a,t/dur);
    this.N.push(x+.098,1.986,z-1.401,.594,.594,FX.play,1,1,1,a);
    for(let i=0;i<19;i++){
      const angle=i*tau/19-t*.697;
      const d=1.126+.224*Math.cos(angle*2+t);
      const s=.096+.106*(.5+.5*sin(t*5+i));
      this.A.push(x+cos(angle)*d,.21+(i*.456+t*.534)%1*1.502,z+sin(angle)*d,s,s,FX.pixel,...(i%2?cool:purple),a);
    }
  }
  impacts(dt) {
    for(const f of this.impact){
      const v=f.t/.299,a=1-v,dye=f.ice?ice:f.critical?warm:cool;
      const hit=(f.critical?1.59:.884)*min(1.4,.9+f.size*.18);
      const y=min(2.3,.53+f.size*.36);
      if(v<.32)this.A.push(f.x,y,f.z,hit*1.54,hit*.77,FX.glow,...light,1-v/.32);
      if(f.critical&&!this.quality)for(let j=0;j<6;j++){
        const angle=j*2.4+f.z, d=(.33+1.34*v)*hit;
        this.N.push(f.x+cos(angle)*d,y+v*(2.36-2.86*v),f.z+sin(angle)*d,.138*a,.38*a,FX.crystal,...warm,a,0,angle+v*4);
      }
      const rays=this.quality===2?2:this.quality===1?3:f.critical?7:4;
      for(let i=0;i<rays;i++){
        const angle=i*2.399+f.x+.46;
        const dx=cos(angle)*hit,dz=sin(angle)*hit;
        this.trails.ray(f.x+dx*.733*v,.642,f.z+dz*.733*v,f.x+dx*(.496+.803*v),.879+v*.23,f.z+dz*(.496+.803*v),.167*a,dye,a);
      }
      if(f.ice)this.N.push(f.x,.988,f.z,.677*a,.677*a,FX.flake,.728,.971,1,a,0,v);
      this.A.push(f.x,.774,f.z,hit*1.41*a,hit*a,FX.sparkle,...dye,a);
      f.t+=dt;
    }
    this.impact=this.impact.filter(f=>f.t<.299);
  }
  dashTrail(g,dt){
    for(const dash of this.dashes){
      const {x,z,t,dx,dz,perfect}=dash, a=1-smooth(t,.11,.36);
      const p=g.player,to=min(1,t/.16);
      if(!dash.end||p.dash>0)dash.end=[p.x,p.z];
      const [X,Z]=dash.end;
      for(let i=-2;i<=2;i++) {
        const off=i*.18;
        this.trails.ray(x+dz*off,.523,z-dx*off,X+dz*off*.41,.676,Z-dx*off*.41,.149+(2-Math.abs(i))*.101,
          i===0&&perfect?warm:palette[g.charId],a*.784,to,1);
        this.A.push(x+dz*off,.617+a*.184,z-dx*off,.451,.451,FX.sparkle,...warm,a);
      }
      dash.t+=dt;
    }
    this.dashes=this.dashes.filter(f=>f.t<.36);
  }
  bullet(b){
    const angle=Math.atan2(-b.vz*.828,b.vx), d=Math.hypot(b.vx,b.vz)||1;
    const tail=b.boomer?1.407:b.trail?1.233:b.w?.type==='spread'?.751:1.034;
    const col=b.boomer?purple:b.trail?warm:b.boom?red:b.w?.type==='spread'?cool:b.col;
    const grade=b.w?.tier||0, dye=grade===3?warm:ice;
    this.trails.ray(b.x-b.vx/d*tail,.704,b.z-b.vz/d*tail,b.x,.704,b.z,(.29+.04*grade)*b.size,grade>=2?dye:col,.725,this.clock,grade>=2?2:1);
    if(grade===3 && this.quality<2){
      this.trails.ray(b.x-b.vx/d*tail*1.44,.699,b.z-b.vz/d*tail*1.44,b.x,.699,b.z,.122,col,.87);
    }
    if(b.w?.tier>=2)this.A.push(b.x-b.vx/d*.442,.745,b.z-b.vz/d*.442,.386*b.size,.386*b.size,FX.sparkle,...(b.w.tier===3?warm:ice),.8,0,this.clock);
    if(b.boomer) {
      const archive=b.w?.id==='archive';
      this.badge(b.w?.id||'cd',b.x,.729,b.z,.88*b.size,1,b.rot||0);
      if(archive){
        this.A.push(b.x,.71,b.z,1.94,1.94,FX.glow,...warm,.439);
        this.sigils.place(2,b.x,b.z,.81,this.clock,.83,.68,purple,.69);
        for(const side of [-1,1]){
          const phi=(b.rot||0)+side*1.571;
          this.A.push(b.x+.626*cos(phi),.728,b.z+.626*sin(phi),.467,.467,FX.sparkle,...warm,1,0,phi);
        }
      }
    }else{
      if(b.w?.id==='macrokb'){
        // 一串交错的方形键帽跟随追踪方向转弯。
        for(let i=1;i<=3;i++){
          const u=.563*i,off=.336*sin(this.clock*21-i*1.44);
          this.N.push(b.x+(-b.vx*u+b.vz*off)/d,.721,b.z+(-b.vz*u-b.vx*off)/d,
            .94,.94,FX.pixel,...(i%2?purple:cool),1-.126*i,0,angle);
        }
        for(const side of [-1,1]){
          this.trails.ray(b.x+(-b.vx*1.32+b.vz*side*.54)/d,.722,b.z+(-b.vz*1.32-b.vx*side*.54)/d,
            b.x,.722,b.z,.298,side<0?cool:purple,.94,0,1);
        }
        this.N.push(b.x,.723,b.z,.441,.441,FX.pixel,...purple,1,0,angle);
        this.A.push(b.x,.731,b.z,.94,.94,FX.sparkle,...warm,.872,0,angle);
      }
      this.A.push(b.x,.71,b.z,b.size,b.size,b.frame,...b.col,1,0,angle);
      this.N.push(b.x,.72,b.z,.236*b.size,.374*b.size,FX.crystal,...light,.887,0,angle-Math.PI/2);
    }
  }
  hostile(b) {
    this.trails.ray(b.x-b.vx*.087,.531,b.z-b.vz*.087,b.x,.531,b.z,.298,red,.71,0,1);
    this.N.push(b.x,.526,b.z,.834,.834,FX.ad,1,1,1,1,0,.081*sin(this.clock*5+b.x));
  }
}
