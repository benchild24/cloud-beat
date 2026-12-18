import * as T from 'three';
import {joint,sides} from '../dolls/sculpt.js';
import {plum,coal,ivory,gold,ruby,mint,pink,teal,violet,tau,gradient,visor,gloves} from './parts.js';

export function slime(s,r) {
  const b=r.core;
  const violetGel=gradient('#efcbff','#9446e8',-.77,.66);
  const g=new T.SphereGeometry(1,s.lite?18:56,s.lite?12:36);
  const v=g.attributes.position;
  for(let i=0;i<v.count;i++){
    const y=v.getY(i), w=(1-.28*y)*1.017;
    v.setXYZ(i,v.getX(i)*w,y*.787+.164*Math.pow(Math.max(0,y),12),v.getZ(i)*w*.862);
  }
  g.computeVertexNormals();
  const ring=s.lite?19:57;
  for(let i=0;i<ring;i++){
    g.attributes.normal.setXYZ(i,0,1,0);
    g.attributes.normal.setXYZ(v.count-1-i,0,-1,0);
  }
  s.add(b,g,violetGel);
  visor(s,r,b,[0,-.048,.837],.659,.411);
  r.shoot=joint(b,'萌芽',0,.791,0);
  s.strand(r.shoot,'#694678',[[0,0,0,.049],[.051,.189,0,.051],[.017,.272,0,.031]],1,9);
  for(const k of sides){
    const leaf=joint(r.shoot,'叶片',.044,.147,0);
    leaf.fixed=true;
    leaf.rotation.z=k*(k===1?-.09:.133);
    s.strand(leaf,gradient('#58bb72','#e5fe73',.037,.42),[
      [0,0,0,.009],[.207*k,.196,0,.141],[.446*k,.286,.02,.161],[.677*k,.379,-.03,0]],.599,18,[0,1,0]);
    s.strand(leaf,'#fffba6',[[0,.01,.009,.006],[.21*k,.157,.085,.019],[.429*k,.266,.121,.017],[.56*k,.305,.061,0]],.8,12,[0,1,0]);
    s.oval(b,violetGel,[k*.447,-.572,.499],[.238,.209,.233],undefined,22);
    s.oval(b,ivory,[k*.447-.065,-.484,.694],[.064,.033,.017]);
    for(let j=0;j<4;j++) {
      const a=j*.219-.35;
      s.oval(b,'#e9bfff',[k*(.907-.091*Math.cos(j*2)),a-.106,.469-.052*j],[.069,.064,.058]);
    }
  }
  s.oval(b,'#f7edff',[-.485,.49,.416],[.195,.061,.058],[-.127,-.265,.606],22);
  s.oval(b,'#ffffff',[-.719,.266,.499],[.063,.065,.038]);
  r.bits=joint(b,'乱码字符',.725,.254,.577);
  for(let i=0;i<3;i++)s.pixel(r.bits,i===2?ivory:mint,[i===1?.139:0,i===2?-.148:0,.035],.107);
}

export function bat(s,r) {
  const b=r.core;
  r.wings=[];
  for(const k of sides) {
    const wing=joint(b,'信封蝠翼',k*.449,.148,-.066);
    r.wings.push({wing,k});
    const outline=[[0,.092],[.266,.699,.654,.919,1.141,.731],
      [.881,.626,1.089,.287,1.173,.075],[.786,.162,.748,-.119],[.434,.062,.368,-.238],[.169,-.134,0,-.369]];
    s.cut(wing,plum,[0,0,0],outline,.071,.034);
    const skin=joint(wing,'玫红翼膜',.033,.021,.092);skin.scale.set(.918,.912,.607);skin.fixed=true;
    s.cut(skin,gradient('#a32360','#ff4d90',-.116,.738),[0,0,0],outline,.028,.018);
    for(const [x,y] of [[1.086,.726],[.741,-.111],[.367,-.249]]) {
      s.strand(wing,'#641640',[[.022,.006,.132,.042],[.313,.292,.127,.036],[x*.73+.12,y*.49+.27,.122,.023],[x,y,.122,0]],.755,13,[0,1,0]);
    }
    s.strand(wing,'#ff9fbd',[[.019,.083,.105,.038],[.296,.559,.097,.042],[.673,.771,.086,.038],[1.066,.728,.091,.004]],.9,17,[0,1,0]);
    const ear=joint(b,'猫耳',k*.397,.392,-.093);
    ear.fixed=true;ear.rotation.z=-k*.338;
    s.cut(ear,ivory,[0,0,0],[[-.204,0],[-.084,.438,0,.5],[.175,.306,.186,-.012]],.14,.04);
    s.cut(ear,ruby,[0,.048,.193],[[-.119,0],[0,.307],[.125,0]],.014);
    s.oval(b,plum,[k*.342,-.406,-.033],[.167,.224,.169]);
    s.oval(b,'#eb7785',[k*.342,-.511,.041],[.132,.121,.131]);
  }
  s.oval(b,ivory,[0,.174,0],[.754,.581,.616],undefined,28);
  visor(s,r,b,[0,.288,.55],.628,.359,pink,'bat');
  r.mail=joint(b,'邮件',0,-.284,.596);
  s.shell(r.mail,'#cd5569',[0,0,0],[1.543,.788,.218],.103);
  s.shell(r.mail,'#ffe2b6',[0,0,.034],[1.473,.711,.211],.076);
  s.cut(r.mail,ivory,[0,0,.161],[[-.692,.319],[.692,.319],[.095,-.129],[0,-.201,-.11,-.121]],.036,.011);
  for(const k of sides) {
    s.strand(r.mail,'#d97b7a',[[k*.701,-.335,.144,.018],[0,.081,.144,.016],[k*.685,.319,.174,.012]],1,11,[0,1,0]);
  }
  s.cut(r.mail,ruby,[0,-.194,.204],[[0,0],[-.285,.199,-.109,.323,0,.212],[.11,.323,.286,.194,0,0]],.042,.022);
  s.oval(r.mail,'#ffece0',[-.083,.014,.271],[.038,.023,.017]);
}

export function popup(s,r) {
  const b=r.core;
  s.shell(b,'#263b65',[0,0,-.102],[1.821,1.481,1.341],.326);
  s.shell(b,gradient('#32aebb','#e5fff5',-.813,.719),[0,0,.083],[1.926,1.551,1.273],.302);
  s.shell(b,'#e2fff0',[0,.029,.547],[1.826,1.411,.455],.218);
  visor(s,r,b,[0,.044,.685],.816,.609,mint,'screen');
  s.shell(b,'#12c4cc',[0,.496,.878],[1.439,.231,.061],.052);
  for(let i=0;i<3;i++)s.oval(b,[ivory,gold,pink][i],[-.579+.153*i,.503,.92],[.051,.052,.033]);
  s.shell(b,ruby,[.583,.506,.927],[.268,.25,.061],.054);
  for (const k of sides) {
    s.box(b,ivory,[.585,.506,.971],[.046,.211,.029],[0,0,k*.769]);
    s.shell(b,coal,[k*.953,-.07,-.024],[.326,.729,.728],.151);
    s.shell(b,'#5bd7ef',[k*1.026,-.055,-.024],[.245,.608,.627],.102);
    for(let i=0;i<3;i++)s.box(b,'#35738e',[k*.407,.311-i*.143,-.769],[.551,.053,.027]);
  }
  s.strand(b,mint,[[-.383,-.076,-.787,.018],[-.164,-.076,-.787,.016],[-.095,.023,-.787,.014],[.032,-.224,-.787,.021],[.105,-.05,-.787,.018],[.36,-.066,-.787,.017]],1,17,[0,1,0]);
  gloves(s,r,b,.666,-.502,.697,'#e7eafa');
  r.jet=joint(b,'悬浮环',0,-.78,0);
  s.oval(r.jet,coal,[0,0,0],[.523,.174,.503]);
  for(let i=0;i<3;i++)s.ring(r.jet,i===1?teal:mint,[0,-.117-.113*i,0],.368-.107*i,.034,[Math.PI/2,0,0]);
}

export function snail(s,r) {
  const b=r.core;
  s.oval(b,gradient('#72ba6b','#d8f29b'),[0,-.326,0],[1.264,.443,.609],undefined,32);
  s.oval(b,ivory,[-.26,-.424,.302],[.937,.291,.387],undefined,24);
  const head=r.head=joint(b,'探头',-.728,.069,.186);
  s.oval(head,gradient('#88c977','#cff5a2'),[0,-.04,0],[.62,.646,.658],undefined,32);
  visor(s,r,head,[0,-.006,.614],.511,.362,mint);
  r.antennae=[];r.feet=[];
  for(const k of sides) {
    const antenna=joint(head,'触角',k*.246,.377,0);r.antennae.push({antenna,k});
    const stem=[[0,0,0,.076],[k*.036,.28,0,.053],[k*.146,.55,.091,.069]];
    s.strand(antenna,teal,stem,1,15);
    s.oval(antenna,'#c37524',[k*.146,.55,.091],[.199,.204,.191],undefined,20);
    s.oval(antenna,gold,[k*.146,.597,.131],[.159,.162,.174],undefined,22);
    s.oval(antenna,ivory,[k*.146-.043,.666,.271],[.062,.058,.026]);
    for(let i=0;i<3;i++){
      const foot=joint(b,'腹足',-.813+.816*i,-.596,k*.341);
      r.feet.push({foot,i,k});
      s.oval(foot,'#a7da75',[0,0,0],[.249,.177,.217]);
    }
  }
  const shell=r.shell=joint(b,'螺壳',.42,.198,-.108);
  s.oval(shell,'#ffbb8c',[0,0,0],[.924,.92,.77],undefined,36);
  r.dials=[];
  for (const k of sides) {
    const dial=joint(shell,'加载环',0,0,.652*k);
    r.dials.push({dial,k});
    s.disc(dial,'#fff1bc',[0,0,0],.688,.285);
    s.ring(dial,'#f29264',[0,0,.12*k],.665,.045);
    s.ring(dial,'#fff7ef',[0,0,.166*k],.621,.044);
    s.disc(dial,'#f6ac78',[0,0,.15*k],.269,.075);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      const col=new T.Color('#ff432c').lerp(new T.Color('#fff096'),i/12);
      s.box(dial,col,[Math.sin(a)*.428,Math.cos(a)*.428,.17*k],[.153,.288,.06],[0,0,-a]);
    }
    s.star(dial,ivory,[0,0,.205*k],.161,4);
  }
  s.strand(b,mint,[[-.263,.023,.867,.017],[-.075,-.038,.867,.022],[-.112,-.164,.867,.021],[.111,-.223,.867,.018]],1,14,[0,1,0]);
}

export function ghost(s,r) {
  const b=r.core;
  const lavender=gradient('#aea2fa','#fff9ee',-.626,.745);
  s.oval(b,lavender,[0,.175,0],[.846,.842,.773],undefined,36);
  visor(s,r,b,[0,.155,.751],.618,.498);
  r.veil=joint(b,'漂浮斗篷',0,.138,0);
  s.skirt(r.veil,lavender,[[.38,.687],[.138,.819],[-.133,.815],[-.569,.932],[-.916,1.066],[-.958,1.03],[-.937,0]],.054,.064);
  s.skirt(r.veil,'#8f6ecb',[[-.818,1.067],[-.858,1.091]],.036,.052);
  for(const k of sides){
    s.strand(b,lavender,[[.018*k,.911,.214,.114],[.489*k,.678,.31,.221],[.712*k,.283,.318,.173],[.802*k,.06,.297,.16],[.984*k,-.03,.259,0]],.81,20);
    s.strand(b,'#fffaf6',[[0,.716,.716,.031],[k*.412,.559,.766,.049],[k*.613,.257,.731,.036],[k*.642,.111,.623,0]],.86,18);
    s.gem(b,mint,[k*.763,-.432,.494],.087);
  }
  s.star(b,gold,[0,-.381,.783],.128);
  gloves(s,r,b,.569,-.333,.708,'#f6ecff');
  r.bits=joint(b,'丢失片段',0,0,0);
  for(let j=0;j<6;j++){
    s.pixel(r.bits,j%3===0?mint:j%3===1?'#f8fbff':violet,[(.921+.09*Math.sin(j*3.8))*(j<3?1:-1),.633-.263*j,.518],.123,[.231*j,.6,j*.09]);
  }
}
