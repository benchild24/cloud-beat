import { FX } from '../atlas.js';

const { min, max, sin, cos, PI } = Math, tau = 2*PI;
const ice=[.36,.84,1.36], gold=[1.45,.631,.118], purple=[.67,.373,1.4], white=[1,1,1];
const curve = v => (v=min(1,max(0,v)), v*v*(3-2*v));

// 装饰落在实际技能圈内侧。地面上的有效范围仍由玩法提供。
export function encore(art,{id,x,z,t,perfect}){
  const fade=1-curve((t-.27)/.64);
  if(!fade)return;
  const u=art.motion.matches?.5:curve(t/.79);
  const size=(perfect?1.12:1)*(.58+.42*curve(t/.163));
  const radius=size*(2.59+u*2.05);
  const ray=(p,q,w,col,opacity=1)=>art.trails.ray(...p,...q,w,col,fade*opacity,0,1);
  if(id==='claude'){
    // 取景框扣紧后向外弹开，快门横穿画幅。
    const h=(3.26+.93*Math.abs(2*u-.57))*size;
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const X=x+dx*h,Z=z+dz*h, y=.28+u*.48;
      for(const off of [0,.15]){
        ray([X-dx*1.34,y+off,Z],[X,y+off,Z],.164,off?white:gold);
        ray([X,y+off,Z-dz*1.34],[X,y+off,Z],.164,off?white:gold);
      }
      art.A.push(X,y,Z,1.29,1.29,FX.sparkle,...gold,fade);
    }
    const line=z+h*(1-2*u);
    ray([x-h,.36,line],[x+h,.36,line],.24,gold,.82);
  }else if(id==='gpt'){
    // 旋转胶片，两道齿孔与回放键。
    for(const side of [-1,1]){
      let prev;
      for(let i=0;i<=28;i++){
        const a=(i/28-.5)*2.32+u*1.7, Y=.26+sin(i/28*PI)*1.43;
        const X=x+side*radius*cos(a),Z=z+side*radius*sin(a);
        if(prev){
          for(const h of [0,.66])ray([prev[0],prev[1]+h,prev[2]],[X,Y+h,Z],.117,purple);
          if(i%3===0)ray([X,Y,Z],[X,Y+.66,Z],.079,ice);
        }
        art.N.push(X,Y+.07,Z,.09,.093,FX.pixel,...white,fade);
        if(i%6===0)art.N.push(X,Y+.36,Z,.52,.52,FX.play,...ice,fade);
        prev=[X,Y,Z];
      }
    }
  }else if(id==='whale'){
    // 蒸汽与米花沿碗沿升起，给滚动中的饭团留出正面。
    art.sigils.place(0,x,z,radius*.71,t,.76*fade,u);
    for(let i=0;i<9;i++){
      const a=i*tau/9+u*.55, r=radius*(.6+.12*cos(i*3.2));
      const X=x+r*cos(a), Z=z+r*sin(a), Y=.2+sin(PI*u)*(1.8+.76*sin(i*4));
      art.N.push(X,Y,Z,.67,.73,FX.rice,1,1,1,fade,0,a+u*2);
      art.A.push(X,Y+.12,Z,.76,.76,FX.sparkle,...gold,fade);
    }
  }else{
    let prev;
    for(let i=0;i<=10;i++){
      const a=i*tau/10+u*.53, r=radius*(i%2?.71:1);
      const p=[x+r*cos(a),.186+.54*(i%2),z+r*sin(a)];
      if(prev)ray(prev,p,.09,i%2?gold:ice,.83);
      if(i)art.badge(i%2?'star-dawn':'star-dusk',...p,.56,fade,a);
      prev=p;
    }
  }
}

export function ailments(art,e,w){
  const {x,z}=e;
  if(e.poisoned>0){
    const amount=min(1,(e.tox||0)/max(1,e.maxHp*.28)), a=min(1,e.poisoned*5);
    const n=art.quality?2:3+Math.round(amount*2);
    for(let i=0;i<n;i++){
      const u=(art.clock*1.42+e.ph+i*.38)%1;
      const X=x+w*(-.51+.109*sin(7*u+i*1.9)),Z=z+w*.29,Y=w*(.32+1.05*u);
      const d=min(.53,w*(.174+.085*amount+.045*sin(i*2.1)))*(1-.26*u);
      art.N.push(X,Y,Z,d,d,FX.disc,.22,.87,.092,.97*a);
      art.N.push(X,Y,Z,d,d,FX.ring,.74,1,.43,.91*a);
      art.A.push(X-d*.16,Y+d*.19,Z,d*.44,d*.44,FX.glow,...white,a);
    }
    art.N.push(x,.27*w,z+.16*w,1.37*w,.68*w,FX.glow,.59,.083,.86,.4*a);
  }
  if(e.slowT>0){
    const a=min(1,e.slowT*4), k=e.slowK||.1;
    const len=Math.hypot(e.vx||0,e.vz||0)||1;
    for(const side of [-1,1]){
      const X=x+w*.23*side, Z=z+.14*w;
      const l=(.51+k)*w;
      if(e.vx||e.vz)art.trails.ray(X,.29,Z,X-(e.vx||0)/len*l,.12,Z-(e.vz||0)/len*l,.21,ice,.66*a);
      art.N.push(X,.21*w,Z,.32*w,(.29+k*.56)*w,FX.crystal,.39,.87,1,.85*a,0,side*.45);
    }
    const s=min(.85,w*.41);
    art.N.push(x+w*.43,.59*w,z+w*.19,s,s,FX.flake,1,1,1,a,0,art.clock*.48);
  }
}
