import * as T from 'three';
import { FX } from '../atlas.js';

const {sin,cos,PI,min,max}=Math, tau=PI*2, smooth=T.MathUtils.smoothstep;
const gold=[1.42,.69,.18], blue=[.15,.82,1.35], violet=[.73,.33,1.32];

// 星链和换位共用一张沿两端连线铺开的平面。横向坐标按距离归一，
// 纵向保留世界单位。用靛色底衬亮线，关闭泛光或经过浅色地表仍然清楚。
const vertexShader=`
  varying vec2 uvStar;
  uniform bool exchange;
  void main(){
    uvStar=vec2(position.x+.5,position.z*2.);
    vec3 p=position;
    if(!exchange)p.y=1.22*sin(3.141593*uvStar.x);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragmentShader=`
  varying vec2 uvStar;
  uniform float age, pulse, strength, span, flow;
  uniform bool exchange;
  float line(float d,float w){return 1.-smoothstep(.36*w,w,abs(d));}
  void main(){
    float u=uvStar.x,v=uvStar.y;
    float arch=sin(3.141593*u);
    float extent=min(span*.31,1.);
    float wave=exchange ? .58*arch : .17*sin(u*12.56637-age)*arch;
    wave*=extent;
    float a=abs(v-wave), b=abs(v+wave), d=min(a,b);
    float aa=clamp(fwidth(v)*.7,.009,.039);
    float core=line(d,.034+aa);
    float rim=line(d,.085+aa);
    float glow=exp(-d*9.);
    vec3 amber=vec3(1.37,.47,.085), sky=vec3(.024,.82,1.43);
    vec3 tint=mix(amber,sky,smoothstep(-.038,.038,a-b));
    float base=exchange ? 0. : line(v,.205+aa);
    float flash=exchange ? 0. : exp(-abs(u-age)*span*3.);
    float spine=line(v,.027+aa)*base;
    vec3 c=mix(vec3(.046,.019,.24),tint,.65*glow);
    c+=vec3(.94,.81,.69)*core+vec3(.28,.49,.85)*spine;
    c+=vec3(.35,.42,.89)*(pulse*.28+flash*.73)*(glow+base);
    float opacity=.84*rim+.86*base+.67*glow+.21*exp(-d*4.);
    if(!exchange){
      // Two rows of interlocking, travelling elliptical links.
      float link=u*span/.86-flow;
      float even=length(vec2((fract(link)-.5)*2.38,v*5.2));
      float odd=length(vec2((fract(link+.5)-.5)*2.38,v*8.9));
      float e=line(even-1.,.24+aa), o=line(odd-1.,.33+aa);
      float outline=max(line(even-1.,.46+aa),line(odd-1.,.58+aa));
      c=mix(c,vec3(.04,.036,.235),.86*outline);
      c+=e*vec3(.18,.86,1.33)+o*vec3(1.5,.75,.18)+.53*flash;
      opacity=max(.74*opacity,outline)*smoothstep(0.,.12,min(u,1.-u));
    }
    gl_FragColor=vec4(c,clamp(opacity,0.,1.)*strength);
    #include <colorspace_fragment>
  }`;

function star(art,x,y,z,size,cool,alpha=1,turn=0) {
  art.badge(cool?'star-dusk':'star-dawn',x,y,z,size,alpha,turn);
  art.A.push(x,y,z,size*1.87,size*1.87,FX.glow,...(cool?blue:gold),.24*alpha);
}

export class GeminiEffects {
  constructor(scene) {
    this.scene=scene;
    this.plane=new T.PlaneGeometry(1,1,32,1).rotateX(-PI/2);
    this.paths=[];
  }
  reset() {
    for(const path of this.paths)path.visible=false;
    this.link=null;
  }
  path(a,b,exchange,age,pulse,strength,flow=0) {
    const dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz);
    if(span<.12 || strength<.01)return;
    let mesh=this.paths[this.n++];
    if(!mesh){
      const uniforms={age:{value:0},flow:{value:0},pulse:{value:0},strength:{value:0},span:{value:0},exchange:{value:false}};
      mesh=new T.Mesh(this.plane,new T.ShaderMaterial({
        transparent:true,depthWrite:false,uniforms,vertexShader,fragmentShader
      }));
      mesh.renderOrder=1.14;
      this.paths.push(mesh);this.scene.add(mesh);
    }
    mesh.visible=true;
    mesh.position.set((a.x+b.x)/2,exchange?.39:.83,(a.z+b.z)/2);
    mesh.rotation.y=-Math.atan2(dz,dx);
    mesh.scale.set(span,1,2);
    const u=mesh.material.uniforms;
    u.age.value=age;u.pulse.value=pulse;u.strength.value=strength;
    u.span.value=span;u.exchange.value=exchange;u.flow.value=flow;
  }
  draw(art,g) {
    this.n=0;
    const p=g.player, active=g.state==='combat';
    const motion=art.motion.matches?0:g.save.data.settings.pulse;
    const link=active?g.starLink:null;
    // 只在真正扫击时重启脉冲。中途释放、暂停和低帧率都不另起节拍器。
    if(link && (this.link!==link || this.step!==link.lastStep)){
      this.step=link.lastStep;this.sweptAt=link.t;
    }
    this.link=link;
    const phase=link?min(1,(link.t-this.sweptAt)*2/g.music.beatDur):1;
    const pulse=(1-phase)**3*motion;
    const swap=active && g.swaps.length>0;
    for(const twin of g.twins){
      const {x,z,idx}=twin;
      const dist=Math.hypot(x-p.x,z-p.z), fade=smooth(dist,.46,1.92);
      g.batches.decals.push(x,z,1.72,7,0,.075,.036,.25,.44*fade);
      art.sigils.place(3,x,z,.63+.12*pulse,art.clock*motion,.68*fade,phase);
      if(!art.quality && !swap && motion){
        for(let i=0;i<6;i++){
          const a=i*2.4+idx+art.clock, u=(i*.38+art.clock*.53)%1;
          const s=.12+.12*sin(PI*u);
          art.N.push(x+.93*cos(a),.23+u*1.43,z+.54*sin(a),s,s,FX.twin,
            ...(i%2?blue:violet),sin(PI*u)*fade,0,.21*sin(a));
        }
      }
      if(!link)continue;
      const glow=.55+.45*smooth(link.dur-link.t,0,.4);
      const travel=motion?(this.step%2?1-phase:phase):.5;
      this.path(p,twin,false,travel,pulse,glow,link.t*1.64*motion);
      if(dist>.7){
        // 星结均匀铺在两端之间，金色脉冲在每个半拍交替往返。
        const count=min(13,max(2,Math.round(dist/1.08)));
        const height=u=>.87+1.22*sin(PI*u);
        for(let j=1;j<count;j++){
          const u=j/count, hot=max(0,1-Math.abs(travel-u)*count);
          const s=(j%2?.59:.67)+.17*hot+.07*pulse;
          star(art,p.x+(x-p.x)*u,height(u),p.z+(z-p.z)*u,s,j%2===0,glow,.24*sin(link.t*4+j));
        }
        const s=.92+.59*pulse;
        art.A.push(p.x+(x-p.x)*travel,height(travel),p.z+(z-p.z)*travel,s,s,FX.sparkle,...gold,.83*glow);
      }
      star(art,x,.41,z,.62+.21*pulse,true,fade*glow);
    }
    if(link)star(art,p.x,.41,p.z,.66+.2*pulse,false);
    if(swap)for(const s of g.swaps)this.exchange(art,s,motion);
    if(!link && !swap){
      const a=art.beats*PI/2*motion;
      for(const side of [-1,1]){
        star(art,p.x+side*cos(a)*1.31,1.17+side*.54*sin(a),p.z+side*.6*sin(a),.44,side<0,.96,a*.24);
      }
    }
    for(let i=this.n;i<this.paths.length;i++)this.paths[i].visible=false;
  }
  exchange(art,s,motion){
    const {x1,z1,x2,z2,t,perfect}=s;
    const dx=x2-x1,dz=z2-z1,dist=Math.hypot(dx,dz);
    const fade=1-smooth(t,.14,.5), travel=motion?smooth(t,0,.31):.5;
    this.path({x:x1,z:z1},{x:x2,z:z2},true,travel,0,fade);
    for(const side of [-1,1]){
      const cool=side<0,x=cool?x1:x2,z=cool?z1:z2,dye=cool?blue:gold;
      const size=(perfect?1.77:1.23)*(.76+.54*motion*fade);
      art.A.push(x,.59,z,size*.74,size*1.5,FX.sparkle,...dye,fade*.86);
      art.A.push(x,.54,z,size*1.36,size*.54,FX.sparkle,...dye,fade*.88);
      if(dist<.12)continue;
      // Leave a pair of tinted exposures along each crossing arc.
      if(motion && dist>.75)for(let j=0;j<(art.quality?1:2);j++){
        const q=max(0,travel-.19-j*.17), u=cool?1-q:q;
        const bow=side*.67*sin(PI*u)/dist;
        const w=(cool?-1:1)*(2.65-.25*j);
        art.echoes.push(x1+dx*u-dz*bow,1.05+.28*j,z1+dz*u+dx*bow-1.07,w,Math.abs(w),3,
          ...(cool?blue:violet),fade*(.51-.14*j),t);
      }
      const steps=art.quality||!motion?1:7;
      for(let i=0;i<steps;i++){
        const u=cool?1-travel+i*.039:travel-i*.039;
        if(u<0||u>1)continue;
        const d=.58*side*sin(u*PI)*min(.31,1/dist);
        const X=x1+dx*u-dz*d,Z=z1+dz*u+dx*d;
        if(!i)star(art,X,.45,Z,perfect?.87:.72,cool,fade,side*.23);
        else {
          const k=1-i/steps;
          art.N.push(X,.45,Z,.32*k,.35*k,FX.twin,...dye,fade*k);
        }
      }
    }
  }
  release(art,c) {
    const {x,z,t,perfect}=c, fade=1-smooth(t,.25,1);
    const travel=art.motion.matches?0:smooth(t,0,.91);
    const radius=(perfect?2.87:2.32)*(.4+.6*smooth(t,0,.33));
    art.sigils.place(5,x,z,radius,travel,fade,travel,perfect?gold:blue);
    // 两颗主星从施法点沿相反的螺旋升起。星屑只在外围展开，避开脸部。
    const count=art.quality||art.motion.matches?4:12;
    for(const side of [-1,1]){
      for(let i=0;i<count;i++){
        const a=travel*4.8-i*.18, r=side*radius*(.78+.19*travel-.021*i);
        const X=x+cos(a)*r,Z=z+sin(a)*r,h=.35+1.82*travel*(1-i/count);
        if(!i)star(art,X,h,Z,1.07,side<0,fade,a);
        else{
          const s=(1-i/count)*.44;
          art.N.push(X,h,Z,s,s*1.15,FX.twin,...(side<0?blue:gold),fade,0,a);
        }
      }
    }
  }
}
