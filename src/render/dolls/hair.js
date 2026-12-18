import * as T from 'three';
import { joint, sides } from './sculpt.js';

const white = '#fff9ed', gold = '#ffc34e';
function flower(s, node, pos, color, size, count) {
  const pin = joint(node,'花饰',...pos);
  pin.fixed = true;
  pin.rotation.y = .58;
  pin.rotation.x = -.32;
  for (let j=0;j<count;j++) {
    const a = 2 * Math.PI * j / count;
    s.oval(pin,color,[Math.sin(a)*size*.58,Math.cos(a)*size*.58,0],[size*.29,size*.52,size*.24],[.25,0,-a]);
  }
  s.oval(pin,gold,[0,0,.056],[size*.42,size*.42,.06]);
}

function frill(s, head, p) {
  for (let j=-7;j<=7;j++) {
    const a = j * .158;
    s.oval(head, white, [1.102*Math.sin(a),.244+1.072*Math.cos(a),.516],
      [.151,.15+(j%2)*.02,.072],[-.1,0,-a]);
    s.oval(head, p.ice, [1.106*Math.sin(a),.251+1.066*Math.cos(a),.581],[.043,.084,.012],[0,0,-a]);
  }
  const path = Array.from({length:15},(_,i) => {
    const a = (i-7)*.158;
    return [1.091*Math.sin(a),.195+1.029*Math.cos(a),.614,.035];
  });
  s.strand(head, p.shadow, path, 1, 36, [0,1,0]);
}

function fin(s, head, p, k) {
  const pos = joint(head, '耳鳍',k*.93,-.025,.34);
  pos.fixed = true;
  s.strand(pos,p.shadow,[[0,0,0,.19],[.25*k,-.065,0,.19],[.53*k,-.16,0,.09],[.69*k,-.15,0,0]],.64,16,[0,1,0]);
  s.strand(pos,p.ice,[[.03*k,-.07,.05,.123],[.22*k,-.17,.04,.124],[.51*k,-.23,.018,.045],[.65*k,-.17,0,0]],.68,16,[0,1,0]);
  s.oval(pos,p.trim,[.16*k,.06,.11],[.13,.082,.066],[0,0,.5*k]);
  s.oval(pos,p.trim,[.04*k,.13,.11],[.076,.13,.064],[0,0,.35*k]);
  s.oval(pos,gold,[.09*k,.04,.17],[.046,.046,.039]);
}

function horn(s, head, k) {
  const base = joint(head,'螺旋角',k*.74,.79,-.06);
  base.fixed = true;
  for (let i=0; i<5; i++) {
    const t = i/5, u = (i+1)/5;
    const loc = d => [k*(.24*Math.sin(d*2.68)),.686*d,-.26*d*d];
    const radius = .208 * (1-t);
    s.strand(base, i%2 ? '#eddfed' : '#fff4ef',
      [[...loc(t-.05),radius*.9],[...loc(t+.06),radius],[...loc(u),radius-.041]],.92,7);
  }
  s.strand(head,'#ffdac5',[[.86*k,-.16,.028,.112],[1.06*k,-.18,.048,.124],[1.303*k,-.025,0,0]],.6,12,[0,1,0]);
  s.oval(head,gold,[1.093*k,-.283,.075],[.036,.064,.037]);
}

function comet(s, head, p, k, tails) {
  const node = joint(head,'彗尾', k*.97,.669,.033);
  tails.push({ node, k });
  const dye = silk(p,'comet',k,k<0 ? '#65e9ff' : '#ff9cdf');
  s.oval(node,p.trim,[0,.04,.02],[.198,.19,.191]);
  for (let i=0;i<3;i++) {
    const x = i*.143;
    node.scale.set(1.025,1.168,1);
    s.strand(node,dye,[[0,.03,0,.09],[k*.23,.09-x,-x,.185],[k*(.4-x),-.18,-x,.196],
      [k*(.551-x),-.498,.196-x,.233],[k*(.766-x),-.68-x,.229-x,.182],[k*(.72-x),-.89-x,.323-x,.084],[k*(.538-x),-.94-x,.374-x,0]],.67,31);
  }
}

// 每束发片沿流向和横截面着色，发根压暗、转折处有断开的丝带状反光。
function silk(p,kind,phase=0,end=p.end) {
  const root=new T.Color(p.main), shade=new T.Color(p.shadow), tip=new T.Color(end);
  const light=new T.Color(p.shine), glint=new T.Color('#fff9e8'), surface=new T.Color();
  const fair=p.main==='#eedfed';
  const smooth=T.MathUtils.smoothstep;
  const tint=(x,y,z,t,u,v)=>{
    const a=Math.abs(u), fine=Math.sin(u*23+phase+1.8*t), long=kind==='long'||kind==='fall';
    const band=y+.24*x*x+.020*Math.sin(31*x+phase)+.055*Math.sin(6*x)- (long?-.72:kind==='comet'?-.33:.576);
    let brightness=1-smooth(Math.abs(band),.005,.076+.036*Math.sin(11*x));
    brightness*=.48+.38*Math.sin(12*u+phase+t*5)+.11*fine;
    const gleam=(1-smooth(Math.abs(band-.014),.0,.042)) * Math.max(0,fine);
    const edge=smooth(a,.512,1);
    const sweep=1-smooth(Math.abs(u-.41+.16*t),.005,.214);
    surface.copy(root).lerp(tip,(long?.88:kind==='comet'?1:.14)*smooth(t,.35,.996));
    surface.lerp(shade,(fair?.52:.72)*edge+.11*(1-smooth(t,0,.28))+.05*(.5+.5*fine));
    surface.lerp(light,.068*sweep+.045*(fine*.5+.5)+brightness*(long?.25:.5));
    surface.lerp(glint,.155*gleam+.027*sweep);
    return surface;
  };
  tint.silk=kind==='bang'?1:kind==='fall'?2:kind==='long'?3:4;
  return tint;
}

function tresses(s,r,p) {
  const {head,id}=r, short=id==='gemini', whale=id==='whale', scholar=id==='claude', dragon=id==='gpt';
  const len=short?1.04:dragon?1.946:whale?2.025:2.12;
  const fade=new T.Color(p.main).lerp(new T.Color(p.shadow),.26);
  s.oval(head,(x,y)=>fade.clone().lerp(new T.Color(p.main),T.MathUtils.smoothstep(y,.01,.72)),
    [0,.27,-.215],[1.061,.91,.996],undefined,56);
  // 从发旋向后铺开，使侧面和后面也有连续的发流
  for(let i=-6;i<=6;i++){
    const a=i*.233, k=Math.sin(a), q=-Math.cos(a), j=(i+8)%5;
    const grp=joint(head,'流苏发束',0,.97,-.139);
    r.locks.push({node:grp,k:k*.46,back:true});
    const L=len+.22-.084*Math.sin(i*8.4);
    const wave=(y,rad,w,curl=0)=>[k*rad+q*curl,y-.97,q*rad-k*curl,w];
    const amount=.108*Math.cos(2.2*i)+.05;
    const path=[
      wave(1.155,.014,.042,.034),wave(1.101,.428,.189,.044),wave(.857,.798,.237,.062),
      wave(.528,.986,.249,.056),wave(.17,1.035,.241,.025),
      wave(.16-L*.198,1.038,.269,-.03),wave(.16-L*.372,.992+amount*.4,.255,.026),
      wave(.16-L*.548,1.01,.235,.071),wave(.16-L*.733,1.145+amount,.22,.022),
      wave(.16-L*.836,1.196+amount,.15,-.064),wave(.16-L*.9,1.144+amount,.081,-.176),
      wave(.16-L*.919,1.035+amount,0,-.253)
    ];
    s.strand(grp,silk(p,'fall',i*.87),path,.779,42,[-q,0,k]);
    if(i%2===0)s.strand(grp,silk(p,'fall',i*1.9),[
      wave(.764,.735,0,.213),wave(.36,1.143,.068,.082),wave(.22-L*.366,1.149,.085,.164),
      wave(.22-L*.56,1.168,.072,.267),wave(.22-L*.748,1.334,.05,.221),wave(.22-L*.871,1.286,0,.136)
    ],.723,25,[-q,0,k]);
  }
  for(const k of sides) {
    const h=short?1.09:scholar?1.968:dragon?1.85:1.976;
    const curl=joint(head,'鬓发',.879*k,.314,.218);
    r.locks.push({node:curl,k});
    const loc=(x,y,z,w)=>[k*x,-h*y,z,w];
    s.strand(curl,silk(p,'long',k-.4),[
      loc(-.15,-.176,-.21,.12),loc(.084,.105,-.093,.231),loc(.152,.376,-.063,.234),
      loc(.084,.517,.005,.171),loc(.129,.701,.161,.169),loc(.284,.868,.216,.13),
      loc(.367,.939,.306,.079),loc(.309,.989,.344,.031),loc(.193,.975,.349,0)
    ],.82,31);
    s.strand(curl,silk(p,'long',k*1.7),[
      loc(.045,.12,.152,.067),loc(.122,.327,.184,.125),loc(.034,.528,.219,.073),
      loc(.056,.684,.307,.06),loc(.17,.799,.402,.052),loc(.151,.846,.431,.022),loc(.055,.858,.422,0)
    ],.76,26);
    s.strand(curl,silk(p,'long',k+1),[
      loc(.047,.08,.06,0),loc(.181,.386,.173,.027),loc(.441,.703,.163,.031),
      loc(.476,.817,.194,.014),loc(.365,.866,.2,0)
    ],.91,23);
    const base=[
      [.106,1.148,-.078,.087],[.56,1.027,.273,.241],[.874,.716,.343,.218],
      [.996,.267,.323,.197],[.97,-.128,.342,.148],[.87,-.423,.45,.116],[.865,-.542,.469,.046],[.966,-.603,.398,0]
    ];
    const hair=(points,depth,n=30,seed=0)=>s.strand(head,silk(p,'bang',seed+k*2),
      points.map(([x,y,z,w])=>[k*x,y,z,w]),depth,n);
    hair(base,.92);
    hair([[.121,1.146,-.047,.063],[.419,1.053,.35,.221],[.69,.763,.569,.247],
      [.815,.331,.603,.193],[.813,-.112,.589,.122],[.73,-.388,.708,.083],
      [scholar?.762:.647,dragon?-.699:-.531,.757,.035],[scholar?.839:.561,dragon?-.752:-.589,.711,0]
    ],.705,32,.807);
    hair([[.39,.988,.282,.022],[.779,.627,.54,.104],[.949,.091,.491,.098],
      [.94,-.309,.519,.062],[.824,-.486,.509,0]],.52,23,2.1);
    hair([[.732,.608,.641,.021],[.717,.163,.759,.036],[.725,-.265,.734,.027],
      [.702,-.426,.741,.016],[.618,-.489,.755,0]],.62,24,4.9);
    hair([[.043,1.154,-.007,.076],[.314,1.003,.529,.211],[.534,.696,.746,.209],
      [.61,.339,.801,.165],[.657,.082,.785,.082],[.731,-.034,.69,0]],.667,30,3.7);
    if(whale) fin(s,head,p,k);
    if(dragon) horn(s,head,k);
    if(short) comet(s,head,p,k,r.comets);
  }
  const front=(points,depth,seed=0)=>s.strand(head,silk(p,'bang',seed),points,depth,34);
  const sign=dragon?-1:1;
  const part=scholar?-.041:short?-.168:whale?.117:-.186;
  // 弧形的前刘海与两侧短碎发，保留眉弓上方的开口
  for(const k of sides){
    const outward=k===sign;
    const a=part+.04*k, tip=whale?.264:short?.401:scholar?.228:.189;
    front([[part*.6,1.138,.034,.048],[a+.146*k,.978,.542,.24],
      [k*.342,.684,.795,.249],[k*.411,.327,.902,.167],
      [k*(outward?.448:.353),.158,.914,.107],[k*(outward?.58:tip),.062,.895,0]],.57,k*2.021);
    front([[part*.45,1.127,.09,.08],[a,.96,.62,.143],[a+k*.26,.61,.873,.129],
      [k*.462,.263,.936,.075],[k*.538,.126,.895,.046],[k*.645,.057,.781,0]],.56,k+1.33);
  }
  const d=sign;
  front([[part,1.117,.121,.105],[part-.146*d,.908,.652,.228],
    [-d*.194,.579,.917,.217],[-d*.259,.26,.973,.138],
    [-d*(whale?.165:.224),.079,.977,.048],[-d*(whale?.127:.08),.028,.961,0]],.55,3);
  const peak=scholar?-.084:short?-.013:whale?-.068:-.098;
  front([[part,1.155,.023,.034],[part+.025*d,1.029,.521,.203],
    [part*.3+.038*d,.774,.816,.236],[.105*d,.481,.976,.207],
    [d*.059,.192,.997,.181],[d*(short?.144:.085),peak+.088,.99,.075],
    [d*(short?.269:scholar?-.012:whale?.194:.02),peak,.946,0]],.609,1.6);
  front([[part,1.167,.161,.021],[part+.165*d,.897,.724,.073],[d*.238,.59,.965,.092],
    [d*.239,.256,.999,.064],[d*.278,.169,.978,.021],[d*.36,.095,.965,0]],.619,.17);
  front([[part*.7,.965,.651,.028],[-d*.17,.613,.957,.073],[-d*.242,.238,1.02,.03],
    [-d*.191,.082,1.006,.012],[-d*.111,.032,.977,0]],.55,2.045);
}

// 侧边留下一两缕细发打破外轮廓，饰品底部的坠珠有轻微的跟随摆动。
function finishHair(s,r,p) {
  const {id,head}=r;
  const maid=id==='whale', clerk=id==='claude', frost=id==='gpt', stars=id==='gemini';
  r.drops=[];
  for(const k of sides) {
    if(!s.lite) {
      s.strand(head,silk(p,'bang',k),[
        [.163*k,1.171,.016,.008],[.696*k,1.052,.139,.017],[1.031*k,.733,.284,.023],
        [1.154*k,.369,.19,.018],[1.067*k,.081,.285,0]
      ],.65,26);
      s.strand(head,silk(p,'bang',k*.724),[
        [.569*k,.864,.602,.013],[.803*k,.539,.753,.025],[.923*k,.176,.661,.019],
        [.884*k,-.114,.669,.011],[.777*k,-.212,.701,0]
      ],.78,22);
      if(!stars)s.strand(head,silk(p,'long',k*1.85),[
        [1.047*k,.088,.262,.018],[1.167*k,-.408,.23,.019],[1.121*k,-.736,.25,.013],
        [1.321*k,-1.229,.236,.021],[1.444*k,-1.383,.218,.008],[1.403*k,-1.545,.293,0]
      ],.88,30);
    }
    if(clerk && k===-1){
      for(let i=0;i<2;i++){
        s.strand(head,gold,[[-.688,.426+.09*i,.832,.013],[-.769,.368+.09*i,.811,.018],[-.891,.288+.09*i,.742,.011]],1,11,[0,1,0]);
      }
      s.star(head,white,[-.8,.395,.826],.063);
    }
    if(stars){
      const color=k===1?'#fcc3f6':'#a1fbff';
      s.star(head,color,[k*1.283,.617,.251],.109,4,-.21*k);
      s.star(head,white,[k*1.389,.424,.331],.058);
      if(k<0)for(const i of [0,1,2])s.star(head,i===0?gold:color,[-.622-.107*i,.35-.067*i,.933-.044*i],i?.032:.064);
    }
    if(maid){
      s.star(head,'#fff9da',[1.078*k,.034,.551],.084,4,k*.21);
      for(let j=0;j<3;j++)s.oval(head,j===1?white:p.trim,[k*(.934+.057*j),.175+.032*j,.557-.029*j],[.031,.029,.028]);
    }
    if(frost){
      s.strand(head,'#f3c772',[[.783*k,.802,.161,.015],[.933*k,.839,.089,.021],[1.037*k,.921,-.01,.013]],1,16,[0,1,0]);
      s.star(head,white,[k*.902,.859,.117],.075);
      s.strand(head,'#fffaf1',[[k*.905,.11,.312,.082],[k*1.135,.108,.31,.087],[k*1.372,.241,.207,0]],.582,18,[0,1,0]);
    }
    const pendant=joint(head,'流苏耳坠',k*(clerk?.998:maid?1.108:.952),clerk&&k>0?.383:maid?-.166:-.236,clerk&&k>0?.596:.508);
    r.drops.push({pendant,k});
    const tone=maid?'#81dffc':clerk?'#fb9634':frost?'#86e9db':k===1?'#ffaacc':'#75eeff';
    s.oval(pendant,gold,[0,-.014,0],[.035,.041,.033]);
    s.oval(pendant,gold,[0,-.082,0],[.009,.085,.011]);
    s.oval(pendant,white,[0,-.103,0],[.024,.026,.025]);
    s.star(pendant,gold,[0,-.181,0],.071);
    s.oval(pendant,tone,[0,-.186,.026],[.032,.062,.029],undefined,15);
    if(clerk&&k>0) {
      s.strand(head,p.shadow,[[.821,.542,.627,.082],[1.072,.609,.496,.105],[1.143,.541,.422,.08],[.839,.471,.671,.029]],.498,17,[0,1,0]);
      s.strand(head,p.shadow,[[.832,.521,.677,.062],[1.022,.248,.553,.063],[1.121,-.065,.471,.084],[1.241,-.144,.42,.025]],.453,18);
      s.strand(head,white,[[.867,.501,.68,.045],[1.055,.269,.601,.049],[1.129,.023,.553,.068],[1.212,-.097,.473,.043]],.44,18);
    }
  }
}

export function hair(s,r,p) {
  const {head,id}=r;
  tresses(s,r,p);
  finishHair(s,r,p);
  const curl = joint(head,'呆毛',0,1.08,.03);
  r.curl = curl;
  if (id !== 'claude' && id !== 'whale') {
    s.strand(curl,p.main,[[0,0,0,.042],[.11,.241,-.014,.053],[-.108,.382,0,.058],
      [-.363,.293,.034,.068],[-.403,.139,.074,.039],[-.302,.093,.09,0]],.81,26);
  }
  switch (id) {
    case 'whale':
      frill(s,head,p);
      break;
    case 'claude':
      for (const k of sides) {
        s.strand(head,p.shadow,[[.81,.46,.54,.06],[1.045,.35*k,.31,.093],[1.19,.02*k,.174,.078],[1.234,-.18,-.068,.06]],.37);
        s.oval(head,p.shadow,[.87+.12*k,.53-.07*k,.51],[.166,.098,.064],[0,.5,-.52]);
      }
      flower(s,head,[.75,.532,.858],'#ff9344',.275,12);
      break;
    case 'gpt':
      flower(s,head,[.719,.523,.889],white,.234,7);
      flower(s,head,[.915,.204,.73],p.ice,.119,6);
      break;
    case 'gemini':
      s.star(head,gold,[.652,.621,.924],.273,4,.23);
      s.star(head,'#fff4ad',[.652,.621,.982],.149,4,.23);
      s.star(head,'#86f4ff',[.873,.328,.804],.122,4,-.24);
  }
}

