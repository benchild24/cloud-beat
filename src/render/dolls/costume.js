import * as T from 'three';
import { joint, sides } from './sculpt.js';

const gold = '#ffca64', white = '#fffaf1', skin = '#ffddc6';

function ribbon(s, node, x, y, z, color, size) {
  const bow = joint(node,'蝴蝶结',x,y,z);
  bow.fixed = true;
  bow.scale.setScalar(size);
  for (const k of sides) {
    s.oval(bow,color,[.111*k,0,0],[.139,.09,.065],[0,0,k*.383]);
    s.strand(bow,color,[[0,0,0,.03],[.084*k,-.118,.035,.058],[.149*k,-.212,.094,.063]],.26,6);
  }
  s.oval(bow,gold,[0,0,.058],[.069,.069,.05]);
}

// 裙面以腰围角度和裙长为坐标，围裙、外套和金边都贴合透视和褶皱。
function panel(s,r,p,center,spread,depth,color,hem,braid) {
  const point=(t,u)=>{
    const a=center+spread*u*(1.075-.178*t);
    const y=1.105-(1.105-hem(u))*t;
    const f=.031*Math.cos(12*a)+.014*Math.cos(24*a);
    const R=depth+.413+.488*(1-Math.pow(Math.max(0,1-.96*t),1.39))+.044*t*(hem(0)-hem(u));
    return [R*Math.sin(a)*(1+f*t),y+.008*t*Math.cos(24*a),.834*R*Math.cos(a)*(1+f*t)];
  };
  const vertices=[],tri=[], nx=44,ny=10;
  for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++) {
    const u=j/nx*2-1,t=i/ny;
    vertices.push(...point(t,u));
    const a=i*(nx+1)+j;
    if(i<ny&&j<nx)tri.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);
  }
  const g=new T.BufferGeometry();
  g.setIndex(tri);g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.computeVertexNormals();
  const base=new T.Color(color);
  s.add(r.skirt,g,(x,y,z)=>base.clone().lerp(new T.Color(p.shadow),.145*T.MathUtils.smoothstep(y,.57,1.14)));
  for(const k of sides) {
    s.strand(r.skirt,braid,Array.from({length:14},(_,i)=>[...point(i/13,k*.991),.014]),1,16);
  }
  s.strand(r.skirt,braid,Array.from({length:nx+1},(_,i)=>[...point(.971,i*2/nx-1),.014]),1,48,[0,1,0]);
  return point;
}
function atelier(s,r,p) {
  const {torso,skirt,id}=r;
  const maid=id==='whale', clerk=id==='claude', queen=id==='gpt', mage=id==='gemini';
  const trim=queen?'#eac780':gold;
  const accent=maid?'#268ebb':clerk?'#ff7770':queen?'#1dbeb7':'#5a79fa';
  const pearl='#fff5e1';
  if(maid){
    const edge=panel(s,r,p,0,.696,.024,'#fffbf1',u=>.553+.216*u**4,'#d9c5d1');
    for(let i=-9;i<=9;i++){
      const [x,y,z]=edge(1,i/9);
      s.oval(skirt,pearl,[x,y,z],[.065,.055,.034],[0,i*.09,0],10);
    }
    s.oval(skirt,p.main,[-.023,.771,.745],[.136,.072,.023],[-.464,0,-.21],22);
    s.oval(skirt,p.main,[.124,.804,.716],[.071,.03,.024],[-.45,0,.7]);
    s.oval(skirt,p.main,[.096,.834,.704],[.058,.025,.022],[-.46,0,-.88]);
    s.oval(skirt,pearl,[-.092,.787,.764],[.012,.012,.009]);
    for(const k of sides){
      ribbon(s,torso,.394*k,1.038,.212,white,.712);
      s.star(skirt,p.trim,[.269*k,.801,.696],.038);
    }
  }
  if(clerk||queen)for(const k of sides) {
    const center=queen?1.262:1.213;
    const coat=panel(s,r,p,k*center,.846,.03,queen?'#f7f0ff':'#613139',
      u=> (queen?.49:.54)+.21*Math.pow((1-k*u)/2,3),trim);
    for(let j=1;j<=5;j++){
      const [x,y,z]=coat(.781+(j%2)*.066,k*(j/4-1.15));
      s.star(skirt,trim,[x,y,z+.021],j%2?.026:.046);
    }
    ribbon(s,skirt,k*.502,.925,.46,queen?'#b6a1da':'#de6334',.775);
    if(queen) {
      const pos=Array.from({length:6},(_,i)=>[k*(.28+.065*i),1.069-.257*Math.sin(.19+i*.388),.461+.146*Math.sin(.1+i*.49),.009]);
      s.strand(skirt,trim,pos,1,24,[0,1,0]);
      for(const [x,y,z] of pos) s.oval(skirt,pearl,[x,y,z],[.026,.029,.025]);
    }
  }
  if(mage)for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    for(let j=-1;j<=1;j+=2) {
      const b=a+j*.156;
      s.star(skirt,'#ffe9ad',[.753*Math.sin(b),.716,.616*Math.cos(b)],.028,4,.39);
    }
  }
  // 交领、灯笼袖肩带和领口悬饰
  for(const k of sides){
    const shade=clerk?'#733932':maid?'#263561':queen?'#c1a6e0':'#7391dd';
    s.oval(torso,mage?'#fffbeb':clerk?'#612e34':p.cloth,[k*.275,1.37,.013],[.238,.231,.273],[0,0,-k*.54],20);
    s.oval(torso,white,[k*.205,1.49,.268],[.226,.118,.099],[-.23,k*.417,k*.32],22);
    s.strand(torso,shade,[[k*.054,1.414,.381,.024],[k*.22,1.492,.382,.028],
      [k*.361,1.521,.258,.023],[k*.462,1.466,.115,.018],[k*.462,1.475,-.088,.012]],1,14,[0,1,0]);
    const y=1.219;
    for(let j=0;j<3;j++){
      const dx=.145*k,dy=y-.065*j;
      s.oval(torso,trim,[dx,dy,.327],[.023,.024,.02]);
    }
    for(let j=0;j<=5;j++) {
      const t=j/5;
      s.oval(torso,pearl,[k*(.109+.256*t),1.398+.054*t,.361-.076*t*t],[.034,.034,.036],undefined,9);
    }
  }
  const z=mage?.55:.439;
  ribbon(s,torso,0,1.403,z,p.trim,1.072);
  const rim=new T.TorusGeometry(.075,.014,7,24);
  s.add(torso,rim,trim,[0,1.402,z+.119]);
  s.oval(torso,accent,[0,1.4,z+.119],[.066,.067,.049],undefined,18);
  s.oval(torso,pearl,[-.019,1.425,z+.162],[.018,.014,.008]);
  s.oval(torso,trim,[0,1.282,z+.107],[.011,.054,.01]);
  s.star(torso,mage?gold:accent,[0,1.223,z+.113],.052);
  if(mage)s.star(torso,gold,[0,1.402,z+.172],.158);
}

function dress(s, r, p) {
  const { id, torso, skirt } = r;
  const dragon = id === 'gpt', mage = id === 'gemini';
  const trim = dragon ? '#dbaad9' : gold;
  s.oval(torso,p.cloth,[0,1.184,0],[.379,.435,.294],undefined,20);
  s.oval(torso,white,[0,1.297,.179],[.252,.257,.148]);
  // 腰带、裙撑和三层褶边，最底下封口。
  s.skirt(torso,p.shadow,[[1.125,.38],[1.01,.415]],.012);
  s.skirt(skirt,p.ice,[[1.07,.37],[.735,.704],[.491,.79],[.442,.75],[.467,0]],.046,.023);
  s.skirt(skirt,white,[[.671,.711],[.493,.849],[.467,.80]],.057,.03);
  s.skirt(skirt,p.cloth,[[1.072,.41],[.869,.621],[.588,.821],[.55,.79]],.037,.014);
  s.skirt(skirt,trim,[[.641,.803],[.617,.824]],.038,.014);
  if (dragon) {
    s.skirt(skirt,'#ede4f8',[[1.033,.45],[.838,.677],[.74,.761]],.042,.025);
    s.skirt(skirt,white,[[1.067,.43],[.894,.66],[.835,.718]],.031,.025);
  }
  for (let i=0;i<12;i++) {
    const a = Math.PI * i/6;
    const node = joint(skirt,'裙边');
    node.fixed = true;
    node.rotation.y = a;
    const radius = .766 / Math.sqrt(Math.sin(a)**2 + (Math.cos(a)/.82)**2);
    s.star(node,trim,[0,.718,radius+.008],mage ? .057 : .035,4);
  }
  if(mage) {
    s.skirt(torso,white,[[1.53,.215],[1.393,.475],[1.135,.628]],.034,.018);
    s.skirt(torso,gold,[[1.185,.617],[1.143,.651]],.034,.018);
    s.strand(torso,'#885241',[[.323,1.405,.38,.039],[0,1.164,.552,.042],[-.421,.915,.501,.041]],.39);
    const pouch = joint(skirt,'星邮包',-.494,.873,.487);
    pouch.fixed = true;
    pouch.rotation.set(-.063,-.334,-.215);
    s.box(pouch,p.shadow,[0,0,0],[.41,.288,.132]);
    s.box(pouch,gold,[0,.065,.077],[.414,.151,.032]);
    s.box(pouch,white,[0,.07,.094],[.386,.11,.02]);
    s.star(pouch,gold,[0,.006,.109],.058);
  }
  atelier(s,r,p);
}

function book(s,r) {
  const b = r.book = joint(r.torso,'星盘书',-.266,1.098,.624);
  s.box(b,'#f6d29b',[0,0,0],[.475,.56,.108]);
  for (const k of sides) {
    s.box(b,'#713833',[0,0,k*.065],[.508,.593,.043]);
    s.box(b,gold,[k*.213,0,.09],[.013,.53,.009]);
    s.box(b,gold,[0,k*.257,.09],[.437,.013,.009]);
    for (const j of sides) s.star(b,gold,[k*.184,.224*j,.091],.043);
  }
  s.box(b,'#593438',[-.246,0,0],[.056,.589,.166]);
  s.add(b,new T.TorusGeometry(.139,.012,6,24),gold,[0,0,.096]);
  s.star(b,gold,[0,0,.096],.111,8);
  s.oval(b,'#ff7131',[0,0,.112],[.044,.044,.028]);
  s.box(b,'#cc513a',[.11,-.337,0],[.069,.206,.021]);
}

function brush(s, hand) {
  const pen = joint(hand,'极光画笔',.035,-.012,.072);
  pen.rotation.z = -.555;
  s.strand(pen,'#985426',[[0,-.398,0,0],[0,-.245,0,.036],[0,.435,0,.05],[0,.531,0,.064]]);
  s.strand(pen,gold,[[0,.452,0,.064],[0,.615,0,.08]],1,4);
  s.strand(pen,(_,y)=>y>.81?'#ff80ad':y>.716?'#84ebe4':white,
    [[0,.602,0,.069],[0,.739,0,.121],[.028,.847,0,.084],[.109,.956,0,0]],.877);
  return pen;
}

function limb(s,r,p,k) {
  const arm = joint(r.torso,'肩',k*.39,1.346,.079);
  const fore = joint(arm,'肘',0,-.298,0);
  const hand = joint(fore,'手',0,-.288,0);
  const leg = joint(r.root,'髋',k*.208,.826,0);
  const shin = joint(leg,'膝',0,-.378,0);
  r.limbs.push({k,arm,fore,leg,shin});
  const sleeve = r.id === 'whale' ? p.cloth : white;
  s.oval(arm,sleeve,[0,-.121,0],[.197,.233,.191]);
  s.oval(fore,sleeve,[0,-.064,0],[.136,.176,.127]);
  s.oval(fore,p.trim,[0,-.179,0],[.142,.046,.149]);
  s.skirt(fore,white,[[-.196,.114],[-.257,.171],[-.272,.156]],.08,.01);
  s.oval(hand,skin,[0,-.059,0],[.105,.148,.11],undefined,20);
  for(let j=0;j<3;j++) s.oval(hand,skin,[(j-1)*.046,-.135+.014*j,.041],[.046,.067,.067],[-.32,0,.27*k]);
  s.oval(hand,skin,[-k*.079,-.05,.071],[.055,.082,.048],[.4,0,-.32*k]);
  if (r.id === 'gpt' && k>0) r.brush = brush(s,hand);
  s.oval(leg,p.ice,[0,-.2,0],[.135,.267,.139]);
  s.oval(shin,white,[0,-.086,0],[.128,.25,.136]);
  s.oval(shin,p.ice,[0,-.083,0],[.145,.05,.149]);
  s.oval(shin,p.boot,[0,-.298,.052],[.164,.146,.222],undefined,22);
  s.oval(shin,p.shadow,[0,-.384,.053],[.164,.065,.225],undefined,22);
  s.oval(shin,p.boot,[0,-.317,.134],[.167,.119,.165],undefined,22);
  s.oval(shin,p.boot,[0,-.208,0],[.155,.083,.172]);
  s.star(shin,gold,[0,-.264,.296],.051,4);
  s.oval(shin,p.trim,[0,-.196,.023],[.155,.029,.17],undefined,20);
  s.oval(shin,'#fff6db',[-.058,-.301,.29],[.032,.015,.008],[0,-.3,0]);
  for (const a of sides) {
    s.oval(fore,gold,[a*.129,-.182,.071],[.023,.021,.023]);
    s.oval(shin,p.trim,[a*.066,-.265,.264],[.071,.032,.02],[0,.44*a,a*.26]);
  }
}

function wing(s,r,k) {
  const wing = joint(r.torso,'龙翼',k*.33,1.337,-.411);
  r.wings.push({node:wing,k});
  const membrane = new T.Shape();
  membrane.moveTo(0,0);
  membrane.bezierCurveTo(.54,.23,.758,.576,.913,.701);
  membrane.quadraticCurveTo(1.288,.604,1.467,-.077);
  membrane.quadraticCurveTo(1.157,.016,1.049,-.238);
  membrane.quadraticCurveTo(.788,-.061,.653,-.357);
  membrane.quadraticCurveTo(.354,-.11,0,-.265);
  membrane.closePath();
  s.add(wing,new T.ExtrudeGeometry(membrane,{depth:.039,bevelSize:.025,bevelThickness:.023,bevelSegments:2}),'#c193d5');
  for (const [x,y] of [[1.464,-.077],[1.049,-.238],[.653,-.357]]) {
    s.strand(wing,white,[[.09,-.03,.05,.049],[.573,.28,.06,.045],[.91,.7,.06,.056],
      [.854+(x-.8)*.73,.315,.068,.031],[x,y,.055,.012]],1,20);
  }
  wing.scale.x = k;
}

function tail(s,r,p) {
  const whale = r.id === 'whale';
  const t = r.tail = joint(r.root,whale?'鲸尾':'龙尾',whale ? .173 : 0,.813,-.24);
  const c = whale ? p.main : '#ebd9f3';
  s.strand(t,c,[[0,0,0,.18],[.316,-.33,-.472,.267],[.925,-.502,-.534,.252],
    [1.353,-.393,-.381,.187],[1.477,-.068,-.206,.104],[1.436,.128,-.116,whale ? .098:0]],.91,28);
  if (whale) {
    for (const k of sides) {
      s.strand(t,c,[[1.45,.076,-.135,.06],[1.445+k*.104,.26,-.091,.177],
        [1.469+k*.31,.419,-.048,.123],[1.471+k*.463,.637-.141*k,.014,0]],.46);
    }
    s.strand(t,p.ice,[[.349,-.541,-.302,0],[.836,-.701,-.389,.074],
      [1.36,-.54,-.316,.05],[1.535,-.271,-.226,0]],.625,18,[0,1,0]);
  } else {
    for (let j=0;j<6;j++) s.star(t,white,[.49+j*.157,-.439+.057*Math.cos(j),-.272],.057,4);
  }
}

export function costume(s,r,p) {
  dress(s,r,p);
  for (const k of sides) {
    limb(s,r,p,k);
    if (r.id === 'gpt') wing(s,r,k);
  }
  if (r.id === 'whale' || r.id === 'gpt') tail(s,r,p);
  if (r.id === 'claude') book(s,r);
}

