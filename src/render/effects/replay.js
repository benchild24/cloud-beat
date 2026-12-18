import * as T from 'three';
import { makeDoll, pose } from '../dolls/index.js';
import { joint } from '../dolls/sculpt.js';
import { FX } from '../atlas.js';

// 回放与本体共用战斗网格和贴图，各自驱动骨架与扫描光。
function copy(scene) {
  const r=makeDoll('gpt',true,true), pivot=joint(scene,'回放投影');
  pivot.rotation.x=-.741;
  pivot.add(r.model);
  return {pivot,r};
}

export class Replays{
  constructor(scene){this.scene=scene;this.pool=[];}
  draw(art,clones,p,beat){
    let n=0;
    for(const c of clones){
      const {pivot,r}=this.pool[n]??=copy(this.scene);++n;
      const t=c.t,fade=T.MathUtils.smoothstep(t,0,.334)*T.MathUtils.smoothstep(c.dur-t,0,.52);
      const overlap=Math.hypot(c.x-p.x,c.z-p.z)<1.27;
      // 视觉投影悬在记录点上方，贴近本体时避免挡住玩家。
      pivot.visible=true;
      pivot.position.set(c.x,.319+(overlap?.079:0),c.z);
      pivot.scale.setScalar((overlap?.478:.592)*(.885+.115*fade));
      r.model.rotation.y=c.face*.27;
      r.uniforms.scan.value=t;
      r.uniforms.dissolve.value=fade*(overlap?.42:1);
      if(!art.motion.matches)this.expose(art,c,overlap);
      const cast=t<.95;
      pose(r,cast?'skill':'idle',t,beat,t);
    }
    for(let i=n;i<this.pool.length;i++)this.pool[i].pivot.visible=false;
  }
  expose(art,c,overlap){
    // The recording is anchored. Project the echoes from the recording
    // point, never from the player's later dash position.
    const {x,z,t,dur,face}=c;
    const into=1-T.MathUtils.smoothstep(t,0,.51);
    const out=1-T.MathUtils.smoothstep(dur-t,0,.58);
    const flare=Math.max(into,out), dir=face*(out>0?1:-1);
    const alpha=Math.min(1,t*12,(dur-t)*8)*(overlap?.52:1);
    const mint=[.08,1,1.26], lilac=[.69,.27,1.21];
    const count=art.quality?2:3;
    for(let j=count;j>0;j--){
      const lag=j*(.26+.13*Math.sin(t*3)+.67*flare);
      const y=.97+.096*j+.42*out;
      art.echoes.push(x+dir*lag,y,z-1.06-.078*j,face*2.69,2.69,2,
        ...(j%2?mint:lilac),alpha*(.39+.28*flare)*(1-j/(count+1)),t-.071*j);
    }
    if(!flare)return;
    const sweep=into>0?1-into:out;
    const wide=1.58-.54*flare;
    const Y=.28+1.56*sweep, Z=z-1.91*sweep;
    art.trails.ray(x-wide,Y,Z,x+wide,Y,Z,.26,mint,alpha);
    art.A.push(x,Y,Z,3.8,.61,FX.glow,...mint,flare);
    for(let j=0;j<(art.quality?12:26);j++){
      const phase=j*2.399, d=(.38+.63*(j%7)/7)*(1+flare);
      const y=.12+(j*.381%1)*2.1+.74*out;
      const X=x+Math.cos(phase)*d;
      art.N.push(X,y,z+Math.sin(phase)*d,.34,.29,FX.pixel,...(j%2?mint:lilac),flare*alpha);
      if(j%4===0)art.trails.ray(X,y-.49,z+Math.sin(phase)*d,X,y+.25,z+Math.sin(phase)*d,.093,mint,flare*alpha);
    }
  }
}
