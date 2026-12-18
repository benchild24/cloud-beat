import {joint,sides} from '../dolls/sculpt.js';
import {coal,ivory,gold,ruby,mint,teal,gradient,visor} from './parts.js';

// 后续关卡沿用初始五类怪物的动作关节。细节区分虫体、运输舱、爬虫与防火墙。
export function worm(s,r) {
  const b=r.core;
  const jade=gradient('#1ba779','#bdff77');
  for(let j=2;j>=0;j--){
    const size=1-j*.178;
    const x=.61*j-.49,y=-.361+j*.046;
    s.oval(b,jade,[x,y,-j*.151],[size*.712,size*.424,size*.668],undefined,24);
    s.oval(b,teal,[x,-.661,-j*.151],[size*.414,.109,size*.445]);
    if(j)s.oval(b,'#f8ff9c',[x+.069,y+.325*size,.246-j*.14],[.08,.067,.054]);
  }
  s.oval(b,jade,[-.41,.149,0],[.846,.77,.754],undefined,28);
  visor(s,r,b,[-.381,.155,.692],.667,.445,'#d3ff78');
  r.shoot=joint(b,'接收器',-.41,.749,0);
  for(const k of sides) {
    s.strand(r.shoot,teal,[[k*.153,0,0,.106],[k*.244,.29,0,.061],[k*.393,.456,0,.048]],1,9);
    s.oval(r.shoot,k>0?gold:mint,[k*.406,.49,0],[.143,.143,.143]);
    s.oval(r.shoot,ivory,[k*.42-.045,.54,.11],[.045,.041,.032]);
    s.oval(b,'#ffffb8',[-.4+k*.493,-.416,.522],[.201,.169,.176]);
  }
  r.bits=joint(b,'分裂像素',.689,.24,-.08);
  s.pixel(r.bits,mint,[-.13,.16,0],.171,[.08,.296,.262]);
  s.pixel(r.bits,gold,[.097,.042,0],.113);
  s.pixel(r.bits,ivory,[.081,.316,0],.114);
}

export function crawler(s,r){
  const b=r.core;
  s.oval(b,coal,[0,.2,-.35],[.967,.812,.741],undefined,28);
  s.oval(b,gradient('#38429d','#9badff'),[0,.344,-.382],[.963,.764,.736],undefined,26);
  s.shell(b,coal,[0,-.087,.224],[1.749,1.205,1.044],.36);
  s.shell(b,'#c3d8ff',[0,-.041,.326],[1.723,1.199,.896],.339);
  visor(s,r,b,[0,-.035,.744],.732,.443,'#ffd165','screen');
  r.arms=[];r.legs=[];
  for(const k of sides){
    const arm=joint(b,'数据钳',0,0,0);r.arms.push({arm,k});
    s.oval(arm,coal,[0,0,0],[.209,.194,.211]);
    s.cut(arm,gold,[0,-.051,.08],[[k*.144,.02],[k*.227,-.076,k*.088,-.292],[k*-.151,-.361],[k*-.064,-.166],[k*-.137,-.106],[k*-.139,.065]],.147);
    for(let i=0;i<3;i++){
      const leg=joint(b,'爬行足',k*.613,.004,.388-i*.424);
      r.legs.push({leg,k,i});
      const x=1-Math.abs(i-1)*.228,z=.486*(1-i);
      s.strand(leg,coal,[[0,0,0,.159],[k*x*.632,.066,z*.37,.102],[k*x,.002,z,.142]],1,8);
      s.oval(leg,'#9bc0ed',[k*x,0,z],[.206,.2,.216]);
      s.strand(leg,'#334975',[[k*x,0,z,.149],[k*(x+.118),-.382,z+.169,.116],[k*(x+.116),-.788,z+.181,.037]],1,10);
      s.oval(leg,gold,[k*x,-.02,z+.181],[.101,.105,.076]);
    }
  }
  r.jet=joint(b,'信号灯',0,.719,.254);
  for(let i=-1;i<=1;i++)s.oval(r.jet,i?mint:ruby,[i*.239,0,0],[.088,.091,.087]);
}

function gift(s,r) {
  const p=r.shell;
  s.shell(p,gradient('#bc5240','#ffb178'),[0,0,0],[1.52,1.328,1.266],.124);
  s.box(p,ruby,[0,-.02,0],[.311,1.363,1.287]);
  s.box(p,ruby,[0,0,0],[1.566,1.351,.31]);
  const lid=r.lid=joint(p,'弹开盒盖',0,.484,-.64);
  s.shell(lid,gold,[0,.02,.64],[1.669,.29,1.396],.069);
  s.box(lid,ruby,[0,.02,.64],[.316,.313,1.43]);
  for(const k of sides){
    s.strand(lid,ruby,[[0,.219,.677,.075],[k*.41,.518,.697,.097],[k*.566,.319,.69,.09],
      [k*.312,.243,.705,.075],[0,.222,.731,.072]],1.45,19,[0,1,0]);
  }
  s.gem(lid,ivory,[0,.26,.862],.19);
  s.disc(p,coal,[0,-.092,.664],.273,.087);
  s.star(p,gold,[0,-.093,.721],.221,5);
}
function furnace(s,r){
  const p=r.shell;
  s.shell(p,coal,[0,.014,0],[1.696,1.366,1.292],.123);
  for(let i=0;i<3;i++){
    const tiles=i%2===0?2:3, w=1.75/tiles;
    for(let j=0;j<tiles;j++)s.shell(p,i===1?'#e85736':'#ff8951',[(j-(tiles-1)/2)*w,i*.431-.396,.066],[w-.029,.392,1.309],.069);
    s.shell(p,coal,[i*.633-.633,.715,.015],[.471,.419,1.431],.066);
  }
  const flame=r.flame=joint(p,'火苗',0,-.47,.801);
  const shape=[[0,0],[-.457,.043,-.525,.302,-.381,.684],[-.265,.37,-.147,.429],
    [-.231,.797,.108,1.078],[.12,.659,.329,.699],[.362,.534,.261,.394],[.412,.452,.433,.591],[.606,.173,.256,-.008,0,0]];
  s.cut(flame,ruby,[0,0,0],shape,.09,.024);
  s.cut(flame,gold,[0,.031,.129],[[0,0],[-.338,.055,-.185,.475],[0,.272],[.144,.627],[.403,.142,.18,.015,0,0]],.039);
  for(const k of sides)s.box(p,'#fff380',[k*.634,.719,.75],[.277,.056,.031]);
}
export function carrier(s,r) {
  const b=r.core,isGift=r.skin==='trojan', shellColor=isGift?'#f7be76':'#8784a8';
  r.dials=[];r.antennae=[];r.feet=[];
  s.shell(b,coal,[0,-.447,-.106],[2.441,.318,1.314],.148);
  const head=r.head=joint(b,'信使',-.728,.069,.186);
  s.oval(head,shellColor,[0,.022,.121],[.62,.609,.664],undefined,29);
  visor(s,r,head,[0,.024,.735],.518,.336,isGift?mint:gold);
  for(const k of sides){
    const ear=joint(head,'装甲耳',k*.276,.404,.031);r.antennae.push({antenna:ear,k});
    if(isGift){
      s.cut(ear,'#e69a50',[0,0,0],[[-.149,.026],[-.147,.312,k*.09,.503],[.173,.284,.14,.012]],.16,.032);
      s.cut(ear,ivory,[0,.021,.189],[[-.076,0],[k*.079,.333],[.098,.012]],.029,.01);
    }else{
      s.shell(ear,coal,[0,.1,0],[.233,.378,.29],.07);
      s.box(ear,gold,[0,.173,.15],[.163,.064,.032]);
    }
    for(let i=0;i<3;i++){
      const foot=joint(b,'履带轮',0,0,0);r.feet.push({foot,i,k});
      s.disc(foot,'#3d3252',[0,0,k*.194],.259,.342);
      s.disc(foot,isGift?gold:ruby,[0,0,k*.372],.158,.053);
      s.box(foot,ivory,[0,0,k*.418],[.147,.056,.038]);
    }
  }
  r.shell=joint(b,'货舱',.42,.198,-.108);
  if(isGift)gift(s,r);else furnace(s,r);
}

