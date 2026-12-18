// New patterns and accessories in the bind space of the supplied base rig.
// Dimensions are in metres. +Z faces the viewer, Head and Body are local frames.
import * as T from 'three';
const {cos,sin,PI}=Math, tau=2*PI, sides=[-1,1], gold={surface:'gold'}, silk={surface:'silk'};
const lerp=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);

export function seaRibbon(r){
  const x=.465,y=.01,z=.364;
  for(const k of sides){
    r.lock('Head',(t,u,v)=>lerp('#203064','#63c7ff',.19+.34*t+.24*v+.14*cos(u*5)),
      [[x,y,z,.014],[x+.034*k,y+.006,z-.009*k,.039],
       [x+.074*k,y+.007,z-.03*k,.061],[x+.093*k,y+.005,z-.032*k,.049],
       [x+.099*k,y+.003,z-.032*k,.007]],.55,{...silk,steps:10,axis:[0,1,0]});
    r.lock('Head','#344e92',[[x,y,z-.012,.018],[x+k*.022,y-.054,z-.018*k,.025],
      [x+k*.049,y-.096,z-.031*k,.003]],.32,{...silk,steps:6});
  }
  r.oval('Head','#edab54',[x,y,z+.012],[.028,.031,.024],nullRot,gold);
  r.oval('Head','#8beeff',[x,y,z+.026],[.018,.02,.018],nullRot,gold);
  r.lock('Head','#ffcf79',[[x,y,z,.004],[x+.03,y-.119,z-.008,.004]],1,{steps:4});
  r.star('Head','#ffda75',[x+.031,y-.13,z-.007],.034,5,[.08,.27,.23]);
  for(let i=0;i<3;i++){
    const t=i/2;
    r.oval('Head','#fef6e2',[x-.014-.055*t,y+.055+.067*t,z-.019+.024*t],
      [.012,.012,.012],nullRot,gold,8);
  }
}

function panels(r,id,p) {
  const artist=id==='claude', twin=id==='gemini';
  r.oval('Hem',p.dark,[0,-.43,0],[.343,.031,.272],nullRot,{},24);
  // Keep hardware and ribbons on the authored Body, Bow and Frill pivots.
  for(const k of sides){
    r.oval('Body',artist?p.dark:p.accent,[k*.055,.256,.174],[.062,.036,.022],[0,0,k*.25]);
    r.lock('Body',artist?p.dark:p.coat,[[.011*k,.263,.178,.016],[.045*k,.207,.178,.024],[.069*k,.16,.156,.019]],.21,{steps:5});
    for(let i=0;i<2;i++)r.oval('Body',p.gold,[k*.048,.134+i*.049,.161],[.01,.01,.01],nullRot,gold,8);
    const side=k<0?'L':'R',e='Elbow'+side;
    r.oval(e,p.dark,[k*.007,-.115,0],[.059,.039,.057]);
    r.ring(e,p.gold,[k*.007,-.113,0],.057,.006,[PI/2,0,0]);
    r.oval('Frill'+side,p.light,[0,-.021,0],[.054,.022,.055]);
    r.star(e,p.gold,[k*.009,-.119,.06],.022);
    const bow='Bow'+side;
    r.bone(bow,'Body',[k*.176,.066,-.054]);
    r.oval(bow,p.coat,[k*.063,.019,-.021],[.099,.047,.061],[.13,.1,k*.42]);
    r.lock(bow,twin?p.accent:p.hem,[[0,0,0,.032],[k*.111,-.121,-.098,.054],[k*.213,-.319,-.119,.033],[k*.305,-.368,-.109,.003]],.24,silk);
    r.lock(bow,p.gold,[[k*.012,0,.006,.007],[k*.145,-.121,-.097,.008],[k*.243,-.313,-.116,.006],[k*.305,-.368,-.107,.002]],.42,gold);
  }
  r.star('Body',p.gold,[0,.256,.197],.044,twin?4:6);
  r.oval('Body',p.accent,[0,.256,.207],[.023,.024,.016],nullRot,gold);
}
const nullRot=[0,0,0];
function storyboard(r,p){
  const book=r.bone('Book','ElbowL',[.006,-.151,.054]);
  book.rotation.set(1.23,-.22,.032);
  r.box('Book',p.ink,[0,0,.045],[.267,.29,.032]);
  r.box('Book','#efad63',[0,0,.061],[.256,.28,.011]);
  r.box('Book','#fff2cf',[0,0,.068],[.234,.254,.009]);
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const x=(i-.5)*.106,y=.047-j*.098;
    r.box('Book',p.dark,[x,y,.075],[.096,.083,.007]);
    r.box('Book',i===j?'#ffc075':'#a0d7ce',[x,y,.08],[.082,.068,.004]);
    if(i===j)r.star('Book','#fff9d3',[x,y,.082],.03);
    else r.oval('Book',p.ink,[x,y-.008,.083],[.022,.022,.003]);
  }
  for(let i=-2;i<=2;i++)r.ring('Book',p.gold,[i*.044,.134,.06],.021,.006,[0,PI/2,0]);
  r.lock('ElbowR',p.dark,[[-.013,-.274,.04,.013],[.016,-.16,.036,.015],[.074,.035,.041,.014]],1,{steps:6});
  r.lock('ElbowR',p.gold,[[.069,.022,.041,.015],[.082,.054,.04,.009],[.095,.079,.044,.001]],1,gold);
}
function lens(r,p){
  for(const k of sides)r.lock('Body',p.dark,[[k*.105,.296,.099,.012],[k*.13,.135,.122,.011],[k*.114,.032,.19,.014]],.52,{steps:8});
  r.box('Body',p.ink,[0,.021,.196],[.264,.146,.059]);
  r.box('Body','#796ead',[0,.018,.228],[.252,.107,.011]);
  r.box('Body',p.gold,[-.087,.101,.199],[.05,.022,.036]);
  r.box('Body',p.accent,[.088,.062,.24],[.038,.018,.013]);
  for(const [j,col] of [p.dark,p.gold,p.ink,'#235875',p.accent].entries()){
    const rad=[.087,.076,.067,.05,.038][j];
    r.shape('Body',new T.CylinderGeometry(rad,rad,.018,r.lite?16:40),col,[0,.018,.24+.014*j],[PI/2,0,0],gold);
  }
  r.oval('Body','#fffcf0',[-.015,.033,.307],[.013,.013,.006]);
  r.star('Body','#f7ffdf',[.016,.003,.307],.011);
}
export function dress(r,id,p) {
  panels(r,id,p);
  if(id==='claude')storyboard(r,p);
  if(id==='gpt')lens(r,p);
  if(id==='gemini')for(const k of sides){
    const name='Star'+(k<0?'L':'R');
    r.bone(name,'Body',[k*.385,.013,.21]);
    r.ring(name,k>0?p.accent:p.gold,[0,0,0],.091,.005,[.38,-.45,k*.29]);
    r.star(name,k>0?p.accent:p.gold,[0,0,0],.119,4,[0,0,.18*k]);
    r.star(name,'#fffde7',[0,0,.017],.057,4,[0,0,.18*k]);
    r.star(name,p.light,[k*.092,.063,.024],.03);
  }
}

function dragon(r,p){
  for(const k of sides){
    const horn=[[k*.337,.28,-.074,.099],[k*.45,.374,-.089,.096],[k*.505,.494,-.095,.07],[k*.489,.608,-.048,.039],[k*.427,.707,.027,.001]];
    r.lock('Head',(t,u,v)=>lerp('#453263',t>.6?'#bb79b5':'#86548e',t*.84+.13*v),horn,.97,{steps:20});
    for(const [x,y,z,s,angle] of [[.412,.345,-.087,.101,-.77],[.487,.449,-.095,.08,-.34],[.5,.552,-.08,.059,.11]]){
      r.ring('Head',p.gold,[k*x,y,z],s,.009,[PI/2,angle*k,0]);
    }
    const side=k<0?'L':'R',name='Wing'+side;
    r.bone(name,'Body',[k*.129,.16,-.181]);
    const fan=new T.Shape();
    fan.moveTo(0,0);fan.bezierCurveTo(.26,.03,.404,.26,.567,.259);
    fan.quadraticCurveTo(.471,.059,.61,-.091);fan.quadraticCurveTo(.456,-.036,.413,-.184);
    fan.quadraticCurveTo(.282,-.096,.237,-.237);fan.lineTo(0,-.124);fan.closePath();
    const wing=new T.ExtrudeGeometry(fan,{depth:.023,bevelThickness:.01,bevelSize:.01,bevelSegments:1,curveSegments:r.lite?4:12});
    r.shape(name,wing,'#a989d7',[0,0,0],[0,k>0?0:PI,0]);
    for(const path of [[[0,0,0,.031],[.3,.148,.018,.038],[.468,.253,.018,.028],[.606,.28,.018,.001]],
      [[.49,.242,.029,.016],[.5,.101,.034,.013],[.603,-.083,.03,.004]],[[.485,.223,.034,.013],[.409,.052,.039,.015],[.414,-.18,.034,.003]]]){
      r.lock(name,p.dark,path.map(([x,...v])=>[x*k,...v]),.87,{steps:9,axis:[0,0,1]});
    }
    r.star(name,p.gold,[.494*k,.235,.05],.048);
  }
  r.bone('WhaleTail','Body',[0,0,-.18]);r.bone('TailBend','WhaleTail',[.45,-.229,-.154]);r.bone('Flukes','TailBend',[.34,.123,-.034]);
  const path=[[0,0,0,.123],[.204,-.157,-.109,.111],[.45,-.229,-.154,.084],[.637,-.205,-.19,.07],[.79,-.106,-.188,.047],[.864,.05,-.167,.026],[.837,.15,-.157,.011]];
  const bind=local=>['TailBend',T.MathUtils.smoothstep(local.x,.30,.57)];
  r.lock('WhaleTail',(t,u,v)=>lerp('#614674','#b497e4',.36+t*.44+v*.19),path,1,{bind,steps:24,axis:[0,1,0],cols:12});
  r.lock('WhaleTail',p.light,path.map(([x,y,z,d])=>[x,y-d*.43,z+d*.61,d*.38]),.64,{bind,steps:20,axis:[0,1,0]});
  for(const [x,y] of [[.14,-.03],[.23,.016],[.31,.061],[.369,.12]]){
    r.lock('TailBend',p.gold,[[x,y,.004,.026],[x+.047,y+.071,.019,.001]],.54,{steps:3});
  }
  r.star('Flukes',p.dark,[.056,.239,.022],.116,4,[0,0,.37]);
  r.star('Flukes',p.accent,[.056,.239,.044],.085,4,[0,0,.37]);
}

function beret(r,p){
  const cap=r.bone('Beret','Head',[-.066,.354,-.045]);cap.rotation.z=.197;
  r.lock('Beret',p.dark,[[-.131,.225,-.069,.028],[-.139,.28,-.06,.024],[-.184,.314,-.057,.017],[-.192,.317,-.055,.002]],1,{steps:8});
  const pin=r.bone('Sunburst','Beret',[-.241,.036,.415]);pin.rotation.y=-.32;
  r.oval('Sunburst',p.ink,[0,0,.035],[.151,.147,.036],nullRot,{},24);
  r.ring('Sunburst',p.gold,[0,0,.05],.14,.006,nullRot);
  for(let j=0;j<12;j++){
    const angle=tau*j/12+(j%2?.073:0),d=j%3?.121:.137;
    r.lock('Sunburst',p.gold,[[0,0,.082,.02],[sin(angle)*d*.66,cos(angle)*d*.66,.081,.016],[sin(angle)*d,cos(angle)*d,.079,.009]],.44,{steps:3,axis:[0,0,1]});
  }
  r.oval('Sunburst','#ffd68b',[0,0,.091],[.039,.039,.012]);
  for(const k of [0,1])r.box('Head',k?p.gold:'#fff6d7',[.429+k*.027,-.056+k*.053,.386-k*.017],[.165,.019,.02],[.12,.63,.36]);
}

export function style(r,id,p) {
  const artist=id==='claude',twin=id==='gemini', dragonGirl=id==='gpt';
  const paint=(t,u,v)=>lerp('#3443b2','#8bcaff',.32+.28*v+.38*t);
  for(let j=0;j<9;j++){
    r.bone('RearLock'+j,'Head',[(j-4)/4*.283,.208,-.31]);
  }
  for(const k of sides){
    const side=k<0?'L':'R',parent='SideWaves'+side;
    r.bone(parent,'Head',[.399*k,-.038,-.012]);
    const drop='Drop'+side;r.bone(drop,'Head',[k*.471,-.078,.213]);
    r.lock(drop,p.gold,[[-k*.011,0,.119,.006],[k*.012,-.147,.115,.004]],1,{steps:3});
    r.star(drop,artist?p.gold:p.accent,[k*.012,-.153,.115],.041,twin?4:5);
    r.oval(drop,p.gold,[-k*.011,0,.113],[.016,.016,.026],nullRot,gold,10);
    if(twin){
      r.bone('Tendril'+side,'Head',[k*.388,.205,-.172]);
      const pos=[k*.491,.186,.316];
      r.ring('Head',p.gold,pos,.121,.011,[.39,k*.4,.13]);
      r.star('Head',k<0?p.gold:p.accent,[pos[0],pos[1],.345],.165,4,[.16,k*.41,k*.19]);
      r.star('Head',p.light,[pos[0],pos[1],.373],.088,4,[.16,k*.41,k*.19]);
      r.star('Head',p.light,[k*.588,.286,.196],.054,4,[.17,k*.46,0]);
    }
  }
  if(artist)beret(r,p);
  if(dragonGirl)dragon(r,p);
  if(twin){
    for(const k of sides)r.lock('Crown',paint,[[0,0,-.029,.026],[.061*k,.128,-.024,.02],[.192*k,.138,.036,.015],[.261*k,.049,.051,.001]],.67,silk);
    r.oval('Head',p.ink,[0,.209,.503],[.052,.048,.032],nullRot);
    r.star('Head',p.gold,[0,.209,.527],.075,4,[-.37,0,0]);
    r.star('Head','#fffeef',[0,.209,.544],.039,4,[-.37,0,0]);
  }
}
