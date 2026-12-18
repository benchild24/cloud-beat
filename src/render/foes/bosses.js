import * as T from 'three';
import {joint,sides} from '../dolls/sculpt.js';
import {coal,ivory,gold,ruby,mint,pink,teal,violet,gradient,visor,tau} from './parts.js';

// 以钟表、信封、礼盒、门锁等大形状区分关底首领。
// 身体、两侧机构、头饰、轮盘和卫星有单独的枢轴，出招时有意错开时间。
export const bosses={
  loader:     ['加载之王',     '#ff9252', '#9d4772', 3.52,3.71, 2.31],
  mothership: ['垃圾邮件母舰', '#ff648d', '#711952', 3.32,4.81, 2.59],
  duke404:    ['404 公爵',    '#aa89ff', '#473786', 4.09,3.57, 2.88],
  wormmother: ['蠕虫之母',     '#a7e158', '#158d85', 3.63,3.93, 2.56],
  trojantrain:['木马列车',     '#ff7656', '#59709f', 3.31,4.23, 2.27],
  ddos:       ['霓虹 DDoS 云','#f062d3', '#5257b9', 3.54,4.76, 2.89],
  colossus:   ['防火墙巨像',   '#fc7436', '#83304e', 3.57,4.71, 3.06],
  ransom:     ['勒索软件魔女', '#df7dea', '#572877', 4.36,4.03, 2.7],
  llm:        ['失控的大模型', '#55eaf8', '#325ab7', 4.32,4.59, 3.4]
};
export const bossSpecs=Object.fromEntries(Object.entries(bosses).map(([key,[name,,,height,width,period]])=>
  [key,{name,height,width,period,center:height*.461,build:assemble,boss:true}]));

function assemble(s,r){
  const {id,core:b}=r, [,tone,dark]=bosses[id], gradientBody=gradient(dark,tone,-.71,.81);
  const hat=r.hat=joint(b,'冠饰',0,.576,0);
  const rotor=r.rotor=joint(b,'轮盘',0,.039,-.586);
  r.wings=[];r.satellites=[];
  const orb=(n,col,x,y,z,a,b=a,c=a)=>s.oval(n,col,[x,y,z],[a,b,c],undefined,25);
  const box=(n,col,x,y,z,w,h,d,rad=.094)=>s.shell(n,col,[x,y,z],[w,h,d],rad);
  const disk=(n,col,x,y,z,size,d=.12)=>s.disc(n,col,[x,y,z],size,d);
  const ring=(n,col,x,y,z,size,w=.046)=>s.ring(n,col,[x,y,z],size,w);
  const star=(n,col,x,y,z,size)=>s.star(n,col,[x,y,z],size);
  const arms=(x,y,fn)=>{
    for(const k of sides){
      const wing=joint(b,'侧翼',x*k,y,0);r.wings.push({k,wing});
      fn(wing,k);
    }
  };
  const satellites=(count,radius,fn)=>{
    for(let i=0;i<count;i++){
      const node=joint(b,'伴星');
      r.satellites.push({node,radius,phase:i*tau/count});
      fn(node,i);
    }
  };
  function crown(node,dy,col){
    for(let i=-1;i<=1;i++){
      const h=i===0?.46:.29;
      s.cut(node,col,[i*.26,dy,.289],[[-.166,0],[.166,0],[i*.086,h]],.111);
      orb(node,ivory,i*.346,dy+h,.329,.072);
    }
    box(node,gold,0,dy,.353,.911,.137,.289);
    s.gem(node,ruby,[0,dy+.093,.51],.124);
  }

  if(id==='loader'){
    orb(b,gradientBody,0,-.044,0,.959,.914,.825);
    ring(rotor,coal,0,0,0,1.343,.23);
    ring(rotor,gold,0,0,.179,1.409);
    for(let j=0;j<14;j++){
      const a=j*tau/14;
      s.shell(rotor,j<9?gold:ivory,[Math.sin(a)*1.345,Math.cos(a)*1.345,.186],[.338,.316,.134],.067,[0,0,-a]);
    }
    visor(s,r,b,[0,.064,.738],.742,.495,gold,'queen');
    crown(hat,.366,gold);
    arms(.791,-.305,(n,k)=>{
      orb(n,dark,.397*k,0,.318,.302,.341,.294);
      disk(n,ivory,.397*k,0,.605,.232);
      ring(n,gold,.397*k,0,.671,.249);
      s.box(n,ruby,[.417*k,.035,.699],[.042,.253,.074],[0,0,k*.63]);
    });
    satellites(3,1.668,(n,i)=>s.gem(n,i===0?mint:gold,[0,0,0],.167));
  }
  if(id==='mothership'){
    orb(b,gradient('#8075e1','#fff5fb'),0,.207,0,1.059,.962,.976);
    orb(b,dark,0,-.369,0,1.553,.521,1.161);
    orb(b,tone,0,-.247,.066,1.632,.324,1.18);
    visor(s,r,b,[0,.347,.907],.76,.414,pink,'bat');
    for(let i=-4;i<=4;i++)orb(b,i%2===0?ivory:gold,i*.311,-.329,1.248-i*i*.026,.071);
    s.strand(hat,gold,[[0,.282,0,.064],[.169,.67,0,.056],[.275,.802,0,.041]],1,12);
    orb(hat,ruby,.281,.819,0,.167);
    arms(.96,.117,(n,k)=>{
      const fold=(col,z,pts)=>s.cut(n,col,[0,0,z],pts.map(([x,y])=>[k*x,y]),.091);
      fold(dark,0,[[0,-.473],[1.393,.963],[1.114,-.127],[.707,-.027],[.493,-.363]]);
      fold(ivory,.122,[[0,-.428],[1.371,.918],[.73,-.048]]);
      fold(tone,.234,[[.228,-.25],[1.258,.79],[.587,-.058]]);
    });
    satellites(3,1.39,n=>{
      box(n,ruby,0,0,0,.702,.438,.151);
      box(n,ivory,0,0,.081,.642,.375,.132);
      s.cut(n,'#ffc997',[0,0,.16],[[-.299,.16],[.299,.16],[0,-.07]],.041);
      s.gem(n,ruby,[0,0,.21],.093);
    });
  }
  if(id==='duke404'||id==='ransom'){
    const mage=id==='ransom';
    const silk=mage?'#9034a7':'#5552ab';
    s.add(b,new T.CylinderGeometry(.432,1.161,1.182,16),gradientBody,[0,-.711,-.039]);
    s.ring(b,gold,[0,-1.294,0],1.132,.067,[Math.PI/2,0,0]);
    orb(b,silk,0,.209,0,.923,.91,.823);
    visor(s,r,b,[0,.21,.749],.753,.503,mage?pink:mint,'queen');
    s.add(hat,new T.CylinderGeometry(mage?1.28:1.047,mage?1.33:1.069,.16,28),coal,[0,.357,0]);
    if(mage){
      s.strand(hat,silk,[[0,.324,0,.86],[-.086,.73,0,.598],[-.135,1.13,0,.379],[.245,1.41,0,.164],[.58,1.276,0,.018]],.914,24);
      star(hat,gold,.568,1.193,.025,.15);
      s.ring(hat,gold,[0,.481,0],.726,.067,[Math.PI/2,0,0]);
      s.gem(hat,mint,[-.285,.632,.746],.291);
    }else{
      s.add(hat,new T.CylinderGeometry(.746,.625,.858,26),coal,[0,.852,0]);
      s.add(hat,new T.CylinderGeometry(.677,.671,.22,26),ruby,[0,.604,0]);
      s.ring(hat,gold,[0,1.257,0],.741,.043,[Math.PI/2,0,0]);
      ring(b,gold,.316,.203,.991,.296,.038);
      s.strand(b,gold,[[.579,.137,.991,.018],[.668,-.254,.968,.023],[.891,-.176,.696,.025]],1,13);
      for(const k of sides)orb(b,ruby,k*.211,-.417,.729,.249,.164,.123);
    }
    s.gem(b,mage?mint:violet,[0,-.454,.814],.2);
    arms(.642,-.18,(n,k)=>{
      s.cut(n,silk,[0,0,.202],[[0,.148],[k*.653,.468],[k*.944,.081],[k*.627,-.516],[k*.261,-.296],[0,-.711]],.244);
      orb(n,ivory,k*.716,.163,.626,.214,.253,.195);
      if(k===1){
        box(n,gold,k*.759,.162,.529,.079,1.463,.097);
        ring(n,gold,k*.759,1.006,.52,.225,.075);
        if(mage){for(let i=0;i<2;i++)box(n,gold, .848,-.547+i*.185,.55,.244,.097,.076);}
        else s.gem(n,mint,[.759,1.007,.603],.168);
      }
    });
    satellites(3,1.411,n=>{
      if(mage){
        ring(n,gold,0,.115,0,.176,.071);box(n,gold,0,-.059,.037,.499,.369,.222);
        disk(n,coal,0,-.059,.142,.075);box(n,coal,0,-.122,.161,.057,.116,.05);
      }else{
        box(n,ivory,0,0,0,.429,.366,.153);disk(n,dark,0,0,.093,.126);
        for(const k of sides)box(n,mint,.051*k,0,.177,.041,.098,.029);
      }
    });
  }
  if(id==='wormmother'){
    for(let i=0;i<9;i++){
      const a=i*tau/9;
      s.oval(rotor,i%2?tone:'#5ad489',[1.041*Math.sin(a),1.041*Math.cos(a),0],[.433,.742,.305],[0,0,-a],25);
      star(rotor,ivory,1.398*Math.sin(a),1.398*Math.cos(a),.267,.094);
    }
    orb(b,gradientBody,0,0,0,1.011,.954,.931);
    visor(s,r,b,[0,.036,.829],.794,.493,'#dcff8a');
    for(const k of sides){
      s.strand(hat,teal,[[k*.22,.147,0,.107],[k*.33,.601,.083,.062],[k*.598,.811,.27,.051]],1,13);
      orb(hat,gold,k*.598,.813,.271,.203);
    }
    arms(.615,-.419,(n,k)=>{
      for(let i=0;i<3;i++)orb(n,i%2?tone:dark,(.266+i*.354)*k,.175*i,.344,.282+i*.041);
      disk(n,coal,1.006*k,.348,.681,.26);
      for(const j of sides)orb(n,ivory,1.006*k+.102*j,.37,.752,.041,.106,.042);
    });
    satellites(4,1.552,n=>orb(n,'#ffcb60',0,0,0,.127,.174,.14));
  }
  if(id==='trojantrain'||id==='colossus'){
    const train=id==='trojantrain';
    box(b,coal,0,-.092,0,2.056,1.876,1.651,.238);
    box(b,gradientBody,0,.032,.186,2.003,1.819,1.556,.196);
    visor(s,r,b,[0,.09,.913],.848,.538,train?mint:gold,'screen');
    box(b,train?ruby:coal,0,-.746,.03,2.444,.466,1.969);
    for(let i=-2;i<=2;i++)box(b,ivory,i*.357,-.777,1.044,.172,.209,.077);
    for(const k of sides)orb(b,gold,k*.948,-.701,1.083,.117);
    if(train){
      box(hat,dark,0,.411,0,2.36,.276,1.986);
      s.add(hat,new T.CylinderGeometry(.331,.258,.694,18),coal,[.443,.843,.116]);
      s.add(hat,new T.CylinderGeometry(.418,.413,.163,18),gold,[.443,1.192,.116]);
      disk(hat,gold,0,.296,1.037,.282);disk(hat,ivory,0,.306,1.12,.179);
      for(let i=0;i<3;i++)orb(hat,ivory,-.991+i*.324,.881-i*.096,-.384,.296);
    }else{
      for(let i=-1;i<=1;i++)box(hat,coal,i*.782,.537,0,.521,.541,1.566);
      s.cut(hat,ruby,[0,.223,.813],[[0,0],[-.493,.048,-.486,.754],[-.249,.448],[-.146,.897,.174,1.083],[.467,.637,.356,.416],[.527,.611],[.692,.059,0,0]],.103);
      s.gem(hat,gold,[0,.542,.94],.292);
    }
    arms(.891,-.104,(n,k)=>{
      const x=k*.73;
      if(train){
        disk(n,coal,x,-.493,.376,.56,.853);
        disk(n,ruby,x,-.493,.891,.454);
        ring(n,gold,x,-.493,.94,.357,.05);
        star(n,ivory,x,-.493,1.025,.265);
        box(n,dark,x,.132,0,.967,.753,1.116);
        for(let j=0;j<2;j++)box(n,mint,x+(j-.5)*.393,.233,.586,.319,.249,.083);
      }else{
        box(n,dark,x,0,0,1.07,1.718,1.274,.187);
        for(let j=-1;j<=1;j++)box(n,tone,x,j*.469,.372,1.18,.411,1.006);
        s.gem(n,gold,[x,0,.917],.285);
      }
    });
  }
  if(id==='ddos'){
    for(let j=-2;j<=2;j++){
      const y=.397-.096*j*j;
      orb(b,gradient('#6c55c4','#e4bbff'),j*.61,y,-.126,.786,.814,.869);
      orb(b,pink,j*.621,y*.81-.171,-.286,.716,.826,.684);
    }
    visor(s,r,b,[0,.208,.784],.961,.582,mint,'screen');
    for(let i=-1;i<=1;i++){
      s.cut(b,i?mint:gold,[i*.669,-.306,.066],[[-.139,0],[.303,0],[.005,-.401],[.255,-.396],[-.215,-1.084],[-.061,-.588],[-.291,-.572]],.179);
    }
    for(let j=0;j<3;j++)s.add(hat,new T.TorusGeometry(.229+.22*j,.074,6,26,1.682),mint,[0,.387,.661],[0,0,.73]);
    arms(1.497,-.201,(n,k)=>{
      orb(n,dark,k*.363,0,0,.438);
      ring(n,mint,k*.363,0,.351,.267);
      orb(n,ivory,k*.363,0,.411,.163);
    });
    satellites(4,1.857,(n,i)=>s.pixel(n,i%2?mint:pink,[0,0,0],.203,[.5,.2,.34]));
  }
  if(id==='llm'){
    for(const rad of [1.41,1.735,1.889])ring(rotor,rad===1.735?gold:mint,0,0,0,rad,rad===1.41?.093:.033);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      s.gem(rotor,i%2?tone:violet,[1.736*Math.sin(a),1.736*Math.cos(a),.115],i%3?.117:.255);
    }
    s.add(b,new T.IcosahedronGeometry(1.178,1),gradientBody);
    ring(b,gold,0,0,.76,.835,.061);
    visor(s,r,b,[0,.021,1.073],.817,.634,mint,'queen');
    crown(hat,.511,ivory);
    arms(.686,.095,(n,k)=>{
      for(let i=0;i<4;i++){
        const x=k*(1.503-.189*i),y=.92-.51*i;
        s.cut(n,i%2?'#e7fffe':'#93ceff',[0,0,.05*(4-i)],[[0,-.391],[k*.188,.206],[x,y+.461],[x*.918,y-.141],[k*.58,y*.349-.271]],.155,.034);
        s.strand(n,gold,[[.32*k,0,.426,.05],[x*.74,.745*y,.41,.036],[x,y+.4,.343,.022]],1,12,[0,1,0]);
      }
    });
    satellites(5,1.876,(n,i)=>s.gem(n,i%2?pink:mint,[0,0,0],.18));
  }
}

export function poseBoss(r,p,a) {
  const {wind,snap,hit,split,follow}=a;
  const {sin,cos}=Math;
  const heavy=r.id==='colossus'||r.id==='trojantrain';
  r.rotor.rotation.z=(r.id==='loader'?2:1)*p+snap*2.01+split*3;
  r.hat.position.y=.576+.045*sin(p*2)+.087*wind-.113*snap+.628*split;
  r.hat.rotation.z=.085*cos(p)+.37*hit-.762*split;
  for(const {wing,k} of r.wings){
    const flap=r.id==='mothership'?.217:heavy?.043:.102;
    wing.rotation.set(.304*wind-.411*snap,k*(.373*wind-.511*snap),
      k*(flap*sin(2*p+k*.2)+.486*wind-.417*snap+.167*follow-.471*hit+split*1.79));
    wing.position.z=.067+.655*snap-.267*wind+.196*hit;
  }
  for(const {node,radius,phase} of r.satellites){
    const t=p+phase+.27*wind-.41*snap+split*1.8;
    const dist=radius*(1-.319*wind+.338*snap+split);
    node.position.set(dist*cos(t),-.839+.357*sin(t*2)+.632*wind+1.131*split,dist*sin(t)+.61*snap);
    node.rotation.set(.175*sin(t),.258*cos(t)+split*5,.27*sin(t)+.768*snap);
  }
  return heavy;
}

