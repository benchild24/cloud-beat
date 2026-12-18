// Six new game clips. Angles are offsets from the fitted bind pose.
// Secondary motion is keyed here for GLB playback, with additional inertial
// follow-through in the game for stopping, changing direction and beat accents.
import * as T from 'three';
const {sin,cos,max,PI}=Math, smooth=T.MathUtils.smoothstep, tau=2*PI;
export const lengths={idle:5,walk:.56,dash:.22,hurt:.38,happy:1.25,skill:.9};

function sample(r,id,action,t) {
  const f=t/lengths[action], cycle=f*tau;
  const walk=action==='walk', idle=action==='idle', hurt=action==='hurt'?sin(PI*Math.pow(f,.56)):0;
  const dash=action==='dash'?sin(PI*Math.pow(f,.82)):0;
  const joy=action==='happy'?max(0,sin(cycle))**1.3:0;
  const wave=action==='happy'?.5-.5*cos(cycle):0;
  const spell=action==='skill'?smooth(f,.18,.43)*(1-smooth(f,.64,1)):0;
  const wind=action==='skill'?sin(PI*Math.min(1,f/.32)):0;
  const stride=walk?sin(cycle):0, kick=walk?cos(cycle):0;
  const b=idle?sin(2*cycle):sin(cycle), a=sin(cycle), breathe=idle?b*.01:0;
  const rise=breathe+.049*stride*stride+.157*joy+.058*spell-.055*wind+.022*dash-.031*hurt;
  const q=new T.Quaternion(),angles=new T.Euler();
  function rotate(name,x,y,z){
    const o=r.byName[name];
    if(!o)return;
    o.quaternion.copy(o.rest).multiply(q.setFromEuler(angles.set(x,y,z,'YXZ')));
  }
  const pivot=r.byName.Pivot, actor=id==='claude', dragon=id==='gpt';
  pivot.position.set(.018*stride-.047*hurt+.016*wave,rise+.012,.034*dash-.06*hurt);
  rotate('Pivot',.31*dash+.11*Number(walk)-.112*hurt+.092*wind-.032*spell,
    .11*stride-.26*spell+.12*wind-.19*dash,-.054*stride-.14*hurt+.04*joy);
  rotate('Body',.014*b-.07*spell,.063*stride+.027*a+.09*wave,-.017*a+.05*hurt);
  rotate('Nape',-.022*b-.091*Number(walk)+.112*wind-.068*spell+.10*hurt-.144*dash,
    .09*a-.17*stride+.18*spell-.035*wave,.04*sin(cycle+.18)+.076*joy-.081*hurt+(actor?.028:-.021));
  rotate('Hem',.032*stride*stride+.046*dash+.028*joy,.058*a-.1*stride+.15*spell,.024*b+.035*stride-.08*hurt);
  rotate('Flounce',.024*b+.02*dash, .047*a,.024*stride+.024*spell);
  rotate('Crown',.04*b+.08*stride-.13*joy,0,.07*sin(cycle-.5)-.17*dash);
  rotate('WhaleTail',.095*b,.16*sin(cycle-.2),.115*sin(cycle+.41)+.29*spell+.18*joy);
  rotate('TailBend',.061*b,.09*a,.15*sin(cycle-.7)+.085*stride-.13*dash);
  rotate('Flukes',.1*b,0,.136*sin(cycle-1.12));
  rotate('Book',.126*spell,-.13*stride,.13*spell-.094*wave);
  for(const [side,k] of [['L',-1],['R',1]]) {
    const step=stride*k,knee=max(0,-kick*k), carry=actor&&k===-1;
    rotate('Leg'+side,-.47*step-.29*knee-.2*joy+k*.41*dash+.04*hurt,0,k*(.022+.08*joy+.038*spell));
    rotate('Knee'+side,.045+.783*knee+(k>0?.25:.62)*joy+(k>0?.28:0)*dash+.1*spell,0,0);
    const reach=(carry?.38:dragon?.54:.69)*spell+(carry?.29:.78)*wave+.22*joy;
    const armX=carry?-.68+.16*step-.14*wind-.17*spell:-.087+.52*step+.65*dash-.66*wind-(k>0?.95:.64)*spell-.41*hurt-.83*wave;
    rotate('Arm'+side,armX,-k*(.096*spell+.12*wave),k*((carry?.21:.235)+.037*b+reach+.27*hurt+.17*dash));
    rotate('Elbow'+side,carry?-.64:-.132-.23*Math.abs(step)-.64*wave-.45*wind-.58*hurt-.41*spell,0,k*(.042+.04*a+(carry?.1:.71)*wave+(k>0?.54:.17)*spell));
    rotate('Frill'+side,.077*b+.12*stride,0,-k*.06*wave);
    rotate('FinBase'+k,.04*b,0,k*(.059*sin(2*cycle-.28)+.12*spell-.11*hurt));
    rotate('SideWaves'+side,.034+.043*sin(cycle-.38*k)+.145*Number(walk)+.25*dash,0,k*(.028+.045*b+.09*spell+.082*joy));
    rotate('Bow'+side,.053*b+.246*dash,.13*stride,k*(.109*sin(cycle-.44)+.15*spell));
    rotate('Wing'+side,0,k*(.19*sin(cycle*2)+.36*spell+.26*joy),k*.132*a);
    rotate('Drop'+side,.088*a+.193*stride+.18*dash,0,k*.084*sin(2*cycle-.71)+.14*hurt);
    rotate('Star'+side,.05*b,0,k*(.19*a+.61*spell+.18*joy));
  }
  for(const bone of r.bones){
    if(!/^(RearLock|RearWavePivot|FaceCurlPivot|OuterForkPivot|LowerCurlPivot|SideMantlePivot|OuterLoopPivot|Tendril)/.test(bone.name))continue;
    const lag=bone.slot*.57;
    rotate(bone.name,.045*sin(cycle+lag)+.06*Number(walk)+.083*dash,.019*b,.038*sin(cycle+lag-.46)+.055*stride);
  }
}

export function bake(r,id,doc,attribute){
  const bones=r.bones;
  bones.forEach(b=>{b.rest=b.quaternion.clone();});
  for(const [name,duration] of Object.entries(lengths)){
    const animation={name,channels:[],samplers:[]},count={idle:60,walk:20,dash:10,hurt:13,happy:30,skill:25}[name];
    const times=Array.from({length:count+1},(_,i)=>duration*i/count),input=attribute(times,'SCALAR',Float32Array,true);
    const samples=bones.map(()=>[]),offset=[];
    for(const t of times){
      sample(r,id,name,t);
      bones.forEach((b,i)=>samples[i].push(...b.quaternion.toArray()));
      offset.push(...bones[0].position.toArray());
    }
    function add(node,path,values,type) {
      const output=attribute(values,type);
      animation.channels.push({sampler:animation.samplers.length,target:{node,path}});
      animation.samplers.push({input,output,interpolation:'LINEAR'});
    }
    add(0,'translation',offset,'VEC3');
    samples.forEach((values,i)=>{
      const first=bones[i].rest.toArray();
      if(values.some((v,k)=>Math.abs(v-first[k%4])>.00001))add(i,'rotation',values,'VEC4');
    });
    doc.animations.push(animation);
  }
}
