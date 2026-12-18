import * as T from 'three';
import {joint,enamel,sides} from '../dolls/sculpt.js';
import {Workshop,tau,mint,pink,gold,ivory} from './parts.js';
import {slime,bat,popup,snail,ghost} from './small.js';
import {worm,carrier,crawler} from './variants.js';
import {bossSpecs,poseBoss} from './bosses.js';
import {queen} from './queen.js';

// 公用尺度是模型的可见高度。关节原点保留在身体中央，便于翻滚或坍缩。
export const foes={
  ...bossSpecs,
  slime:{build:slime,name:'乱码团子',center:.814,height:2.38,width:2.21,period:1.24},
  bat:{build:bat,name:'垃圾邮件蝙蝠',center:1.276,height:2.5,width:3.42,period:1.2},
  popup:{build:popup,name:'弹窗小精灵',center:1.432,height:2.37,width:2.47,period:1.6},
  snail:{build:snail,name:'卡顿蜗牛',center:.784,height:2.06,width:2.86,period:2.4},
  ghost:{build:ghost,name:'404 幽灵',center:1.423,height:2.58,width:2.45,period:2.08},
  queen:{build:queen,name:'无限弹窗女王',center:1.406,height:3.39,width:3.11,period:2.88}
};

export function lengths(id){
  const boss=foes[id].boss||id==='queen';
  return {move:foes[id].period,attack:boss?1.17:.677,hurt:.378,death:boss?1.42:.828};
}
// 每种外观都明确标明复用的动作类型，方便头像和战斗调用同一个模型。
export const skins={
  worm:{base:'slime',build:worm,name:'蠕虫病毒',width:2.78},
  trojan:{base:'snail',build:carrier,name:'特洛伊木马',height:2.25},
  bot:{base:'popup',build:crawler,name:'爬虫机器人',width:3.72,height:2.46},
  firewall:{base:'snail',build:carrier,name:'防火墙'}
};
export function foeSpec(key){
  const skin=skins[key];
  return skin?{...foes[skin.base],...skin}:foes[key];
}
export function makeFoe(key,lite=false) {
  const id=skins[key]?.base??key;
  const def=foeSpec(key),model=new T.Group(),s=new Workshop(lite);
  model.name=key;
  const root=joint(model,'旋身'), core=joint(root,'躯干',0,def.center,0);
  const uniforms={edge:{value:lite?.024:.011},flash:{value:0}};
  const r={model,root,core,id,skin:key,def,uniforms,duration:lengths(id)};
  def.build(s,r);
  const group=r.sparks=joint(root,'散落像素',0,def.center,0);
  for(let i=0;i<(id==='queen'?17:9);i++){
    const a=i*2.39996;
    const pos=[Math.cos(a)*(.903+.14*(i%3)),Math.sin(a)*.747+.271,.34+.594*Math.sin(i*5)];
    if(i%3===2)s.star(group,ivory,pos,.128,4,a);
    else s.pixel(group,[mint,pink,gold][i%3],pos,.135+.039*(i%2),[i,a,a*.47]);
  }
  s.finish(root,enamel(false,uniforms),enamel(true,uniforms));
  poseFoe(r,'move',0);
  return r;
}

const {sin,cos,max,min,PI}=Math, step=T.MathUtils.smoothstep;
const pulse=(t,a,b,c)=>step(t,a,b)*(1-step(t,b,c));

/** 可在移动或施法的基础上叠加受击。展示、游戏和 glTF 共用姿态曲线。 */
export function poseFoe(r,mode,t,live) {
  const {core:b,def,id,root,duration}=r;
  const clock=live?.clock??t, p=tau*clock/def.period;
  const attack=live?.attack??(mode==='attack'?t/duration.attack:0);
  const hurt=live?.hurt??(mode==='hurt'?t/duration.hurt:0);
  const die=mode==='death'?min(t/duration.death,1):0;
  const wind=pulse(attack,0,.245,.433),snap=pulse(attack,.22,.467,.856),follow=pulse(attack,.487,.736,1);
  const hit=pulse(hurt,0,.156,.63), settle=pulse(hurt,.331,.68,1);
  const split=step(die,.175,.923),tight=pulse(die,0,.154,.352);
  const playing=1-step(die,0,.235);
  let y=def.center,z=0,x=0,rx=0,ry=0,rz=0;
  let sx=1,sy=1,sz=1;
  r.uniforms.flash.value=max(hit*.629,tight*.77);
  root.position.set(0,0,0);root.rotation.set(0,0,0);
  for(const {eye,k} of r.eyes) {
    const blink=pulse(clock%3.42,2.86,2.956,3.026);
    eye.scale.set(1+.224*snap,max(.043,(1-blink*.939)*(1-.88*hit)*(1-.32*wind+.139*snap)*(1-step(die,.091,.246))),1);
    eye.rotation.z=k*(-.367*wind+.69*hit+.52*step(die,.092,.214));
  }
  if(id==='slime'){
    const u=live?.hop??((clock*2/def.period)%1);
    const jump=sin(PI*u),land=pulse(u,0,.078,.217)+pulse(u,.808,.935,1);
    const squeeze=.151*land+.263*wind+.315*hit+.47*tight;
    y+=.412*jump*playing-.52*squeeze+.142*snap;
    sx+=squeeze-.083*jump-.074*snap+.395*split;
    sy+=.141*jump-squeeze+.207*snap- .716*split;
    sz+=.62*squeeze+.348*snap;
    rx=.171*cos(p*2)*jump-.238*wind+.394*snap-.478*hit;
    rz=.069*sin(p)+.189*settle;
    z=.263*snap-.16*hit;
    r.shoot.rotation.set(.242*sin(2*p-.589)+.706*wind-.887*snap+.93*split,0,.188*sin(p-.7)+1.053*hit+split);
    r.bits.rotation.y=.262*sin(p*2);r.bits.position.y=.274+.069*cos(p*3)+.631*split;
  }else if(id==='bat'){
    y+=.132*sin(3*p)*playing+.33*wind-.486*snap+.219*hit-.711*split;
    rx=.118*cos(p*3)-.42*wind+.403*snap-.634*hit;
    rz=.124*sin(p)+.476*hit-.218*settle+split*PI*1.14;
    z=.366*snap-.195*wind-.213*hit;
    for(const {wing,k} of r.wings) {
      wing.rotation.z=k*(.626*sin(3*p+.164)*playing+.641*wind-1.16*snap+.345*follow-.67*hit-1.677*split);
      wing.rotation.y=k*(.301*cos(3*p)+.682*snap+.456*hit+1.119*split);
      wing.scale.x=k;
    }
    r.mail.rotation.x=-.188+.088*sin(3*p-.8)-.349*snap-.64*hit-.954*split;
    r.mail.position.y=-.302+.108*wind-.41*split;
  }else if(id==='popup'){
    y+=.105*cos(p*2)-.236*wind+.288*snap+.185*hit-.719*split;
    rx=.045*sin(p)+.316*wind-.358*snap-.427*hit+split*1.473;
    ry=.158*sin(p)+.319*hit+split*4.5;
    rz=.089*sin(p+.413)+.212*settle+.167*hit*cos(hurt*41);
    z=-.237*snap-.195*hit;
    sy+=-.138*wind+.149*snap-.226*hit;
    r.jet.scale.set(1+.348*wind-.36*snap,max(.106,1+.185*cos(4*p)+.751*snap-.212*hit-.851*split),1);
    if(r.legs)for(const {leg,k,i} of r.legs) {
      const a=4*p+i*2.12+k*1.57;
      leg.rotation.set(.183*cos(a),.32*k*sin(a)+.325*k*wind,k*(.169*cos(a)+.379*snap-.852*split));
    }
    for(const {arm,k} of r.arms) {
      arm.position.set(k*(.676+.261*wind-.268*snap+.662*split),-.516+.067*sin(2*p+k)+.295*snap+.31*hit-.27*split,.701-.429*wind+.586*snap);
      arm.rotation.x=-1.141*snap-.51*hit;arm.rotation.z=k*(.193+wind-.715*hit);
    }
  }else if(id==='snail'){
    const crawl=sin(3*p);
    y+=.037*sin(6*p)-.101*hit-.122*wind-.255*split;
    sx+=.056*crawl+.145*snap-.123*wind;
    sy+=-.047*crawl-.162*hit+.177*snap;
    rx=.054*sin(p*3)-.27*hit+.244*snap;
    rz=.049*sin(3*p)+.139*settle;
    r.head.position.set(-.728-.068*crawl+.397*wind-.32*snap+.416*hit+.506*split,.069+.075*cos(3*p)+.142*wind-.163*snap-.255*hit,.186+.427*snap-.155*wind);
    r.head.rotation.z=.073*sin(3*p)-.144*wind+.198*snap-.29*hit;
    for(const {antenna,k} of r.antennae) {
      antenna.rotation.x=.115*cos(3*p+k)+.464*wind-.901*snap+.641*hit;
      antenna.rotation.z=k*(.12*sin(3*p-.64)+.609*hit+split);
    }
    for(const {foot,i,k} of r.feet) {
      const a=3*p-1.34*i+k*1.57;
      if(r.lid||r.flame)foot.rotation.z=p*3.14159+snap*3;
      foot.position.set(-.81+.816*i-.107*cos(a),-.596+.115*max(sin(a),0),k*.341);
    }
    r.shell.position.set(.42+.037*sin(3*p)+.236*hit+.755*split,.198+.049*cos(3*p)+.65*sin(split*PI),-.108);
    r.shell.rotation.z=.049*cos(3*p)+.128*wind-.193*hit-split*5.7;
    if(r.lid)r.lid.rotation.x=-.069*max(0,sin(p*3))-.936*snap-.429*hit-1.731*split;
    if(r.flame)r.flame.scale.set(1+.134*sin(p*4),.936+.119*cos(p*7)+.417*snap-.391*wind,1);
    for(const {dial,k} of r.dials)dial.rotation.z=k*(p+.208*sin(6*p)+tau*step(attack,.095,.702)-.581*hit);
  }else if(id==='ghost'){
    const float=sin(p);
    y+=.157*float-.286*wind+.216*snap+.205*hit+split*.851;
    rz=.116*sin(2*p)+.314*hit-.23*settle;
    ry=.137*cos(p)+.506*wind-.47*snap+split*8.42;
    sx+=-.235*wind+.266*snap+.233*hit-.596*split;
    sy+=.125*wind-.209*snap-.148*hit+.589*split;
    z=.362*snap-.247*wind-.337*hit;
    r.veil.rotation.set(.126*sin(p-.801)+.446*snap,.262*sin(p*2),-.076*cos(2*p)+.35*hit);
    r.veil.scale.set(1+.078*float+.336*snap,1+.082*cos(p)-.216*hit,1);
    r.bits.rotation.y=.401*cos(p)+3.99*snap+split*4.476;r.bits.position.y=.103*cos(3*p)+split*.655;
    for(const {arm,k} of r.arms) {
      arm.position.set(k*(.556-.289*wind+.23*snap+.523*split),-.336+.088*sin(2*p+k)+.429*snap+.285*hit+.524*split,.69+.165*wind+.458*snap);
      arm.rotation.set(-.49-.876*snap,.12*k,k*(.056-.601*wind+.485*hit));
    }
  }else if(def.boss){
    const heavy=poseBoss(r,p,{wind,snap,hit,split,follow});
    y+=(heavy?.051:.139)*sin(p*2)+.207*wind+.121*snap+.124*hit-.628*split;
    ry=.099*sin(p)-.213*wind+.181*snap+split*3.76;
    rz=.061*cos(p)+.258*hit-.173*settle+split*.58;
    rx=.081*cos(p*2)+.149*wind-.246*snap-.332*hit;
    z=.421*snap-.224*wind;
    sy+=-.118*wind+.093*snap+.083*settle-.211*hit;
  }else {
    y+=.101*sin(p*2)+.105*wind+.224*snap+.203*hit+.26*tight-.716*split;
    ry=.121*sin(p)-.312*wind+.26*snap+split*4.457;
    rx=.039*sin(2*p)+.136*wind-.165*snap-.264*hit+.48*split;
    rz=.054*sin(p)+.124*hit-.061*settle;
    r.head.rotation.set(.055*cos(2*p)+.252*wind-.231*snap-.149*hit,-.178*sin(p),.057*sin(p-.28));
    r.crown.position.y=.769+.051*cos(2*p+.454)+.215*wind+.174*hit+1.212*split;
    r.crown.rotation.set(-.114+.371*hit,split*6.5,.061*cos(p+.55)+.234*hit-.837*split);
    r.gown.rotation.y=.142*sin(p)+.513*snap-split*3.6;
    for(const {lock,k} of r.locks)lock.rotation.z=k*(.094*sin(p*2+k)+.339*wind-.389*snap+.32*hit+.644*split);
    for(const {arm,k} of r.arms){
      arm.rotation.set(-.132*wind-.476*snap,k*(.13-.686*snap+.213*wind),k*(.062*sin(2*p+k)+.312+1.151*wind+.525*snap-.403*hit-.97*split));
    }
    for(const {win,i} of r.tabs) {
      const j=Math.abs(i),l=step(die,.185+.058*(i+1),.771+.077*(i+1));
      const fire=pulse(attack,.185+.054*(i+1),.49+.057*(i+1),.902+.048*(i+1));
      win.position.set(i*(.841+.085*sin(2*p+i)+.413*wind+.26*fire+1.391*l),
        -.956+.316*j+.083*sin(2*p+i)+(.363+.313*j)*wind+.421*fire+.413*hit+sin(l*3.14)*1.063-l*.758,
        1.001-.382*j+.126*cos(2*p+i)+.827*fire-.333*wind);
      win.rotation.set(-.175-.239*wind+.143*fire,-i*.369+.521*hit+6.7*l,-i*.186+.09*cos(2*p+i)+.151*hit+i*3.2*l);
      win.scale.setScalar(1+.218*fire-.84*l);
    }
  }
  const fade=max(.0001,1-step(die,.34,.914));
  b.position.set(x,y,z);b.rotation.set(rx,ry,rz);
  b.scale.set(max(.02,sx)*fade,max(.02,sy)*fade,max(.02,sz)*fade);
  const bloom=step(die,.092,.584);
  r.sparks.scale.setScalar(max(.0001,(1.18+bloom*.766)*pulse(die,.158,.456,1)));
  r.sparks.rotation.set(.33*bloom,bloom*1.371,bloom*.88);
  r.sparks.position.y=def.center+.499*bloom;
}
