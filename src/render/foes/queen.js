import * as T from 'three';
import { joint,sides } from '../dolls/sculpt.js';
import { plum,ivory,gold,ruby,pink,mint,gradient,visor } from './parts.js';

const wine='#671748', velvet='#c12463', coral='#ff5492', silk='#ffefcb';

function frame(s,n,w,h) {
  const top=h*.342;
  s.shell(n,plum,[0,0,0],[w+.052,h+.052,.077],.062);
  s.shell(n,gold,[0,0,.028],[w+.019,h+.018,.05],.053);
  s.shell(n,'#fff8e5',[0,0,.061],[w,h,.058],.041);
  s.box(n,coral,[0,top,.093],[w-.048,h*.234,.036]);
  s.box(n,ruby,[.37*w,top,.119],[h*.255,h*.232,.023]);
  for(const k of sides)s.box(n,'#fffce5',[.37*w,top,.141],[.025,h*.206,.022],[0,0,k*.761]);
  s.box(n,'#d9c3ea',[-.026,-.096,.094],[w*.59,.032,.017]);
  s.box(n,'#d9c3ea',[-.117,-.012,.094],[w*.386,.03,.017]);
  s.star(n,ruby,[w*.296,-.059,.11],.071);
  if(!s.lite)for(let i=0;i<3;i++)s.oval(n,ivory,[-w*.404+i*.046,top,.114],[.015,.015,.01]);
}

export function queen(s,r) {
  const b=r.core;
  r.gown=joint(b,'礼裙',0,0,0);
  const g=r.gown;
  s.skirt(g,plum,[[-.446,.401],[-1.037,.868],[-1.137,.948],[-1.178,.927],[-1.148,0]],.029,.034);
  s.skirt(g,'#e8bcfd',[[-.884,.813],[-1.116,1.012],[-1.134,1.017]],.019,.033);
  s.skirt(g,gradient('#727beb','#a7f9ff',-1.08,-.493),[[-.221,.284],[-.579,.664],[-.983,1.025],[-1.058,1.028]],.017);
  s.skirt(g,ivory,[[-.934,1.007],[-.988,1.051]],.017);
  s.skirt(g,velvet,[[-.211,.321],[-.446,.52],[-.509,.622]],.026,.016);
  s.skirt(g,gold,[[-.479,.596],[-.528,.651]],.031,.016);
  // The crown's pointed stone motif repeats on the moving outer hem.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8, x=Math.sin(a), z=Math.cos(a);
    s.star(g,i%2?ivory:gold,[x*.974,-.873,z*.801],i%2?.055:.089,4,0);
    if(!s.lite)s.oval(g,silk,[x*.907,-.79,z*.75],[.027,.027,.027]);
  }
  s.oval(b,wine,[0,-.145,0],[.444,.542,.399],undefined,22);
  r.arms=[];r.locks=[];
  for(const k of sides) {
    const arm=joint(b,'手臂',k*.347,-.026,.106);r.arms.push({arm,k});
    s.strand(arm,velvet,[[0,0,0,.132],[k*.255,-.116,0,.147],[k*.494,-.15,.02,.237]],.901,12,[0,1,0]);
    s.oval(arm,ivory,[k*.485,-.16,.03],[.096,.254,.227]);
    s.oval(arm,gold,[k*.553,-.16,.011],[.062,.222,.207]);
    s.oval(arm,silk,[k*.719,-.157,.058],[.183,.117,.136]);
    for(let i=-1;i<=1;i++)s.oval(arm,silk,[k*(.826+.022*i),-.137+i*.062,.066],[.104,.05,.081],[0,0,.266*i*k]);
    s.oval(arm,silk,[k*.696,-.052,.08],[.05,.146,.074],[0,0,.604*k]);
    s.oval(b,ivory,[k*.258,-.133,.368],[.297,.108,.076],[0,0,k*.28]);
    s.oval(b,wine,[k*.191,-.123,.432],[.213,.107,.067],[0,0,k*.244]);
  }
  s.gem(b,ruby,[0,-.17,.51],.175);
  const head=r.head=joint(b,'后冠',0,.586,0);
  s.oval(head,gradient(wine,velvet),[0,.008,-.156],[.93,.764,.827],undefined,36);
  s.oval(head,silk,[0,-.056,.078],[.758,.61,.609],undefined,36);
  visor(s,r,head,[0,-.001,.611],.652,.406,pink,'queen');
  for(const k of sides){
    const lock=joint(head,'卷发',k*.589,.14,-.018);r.locks.push({lock,k});
    for(let i=0;i<3;i++) {
      const y=-.239*i,d=.085*((i+1)%2);
      s.strand(lock,gradient(wine,i===0?coral:velvet,-.721,.45),[
        [k*-.23,.414+y,-.073,.161],[k*.074,.19+y,-.058,.288],
        [k*(.306+d),-.116+y,.006,.268],[k*(.567+d),-.116+y,.084,.17],
        [k*(.734+d),.036+y,.11,.124],[k*(.674+d),.213+y,.181,0]
      ],.989,26,[0,1,0]);
      s.strand(lock,coral,[[k*.039,.118+y,.191,.034],[k*(.302+d),-.064+y,.277,.024],
        [k*(.532+d),-.074+y,.249,.016],[k*(.73+d),.081+y,.212,0]],.72,16,[0,1,0]);
    }
    s.strand(head,gradient(wine,coral,-.02,.625),[[k*-.069,.617,.221,.107],[k*.269,.535,.533,.215],
      [k*.567,.361,.507,.173],[k*.795,.214,.366,.114],[k*.951,.312,.293,0]],.98,24,[0,1,0]);
    s.oval(head,'#ff84ac',[k*.388,.533,.689],[.121,.03,.026],[0,0,-k*.545]);
    s.ring(head,gold,[k*.752,-.147,.426],.128,.024);
    s.gem(head,mint,[k*.754,-.216,.474],.132);
    s.box(head,gold,[k*.694,.564,-.184],[.256,.36,.169],[0,0,-k*.607]);
    s.box(head,'#ff4983',[k*.695,.574,-.076],[.154,.227,.054],[0,0,-k*.607]);
  }
  s.strand(head,coral,[[.153,.656,.289,.117],[.008,.521,.637,.193],[-.149,.344,.694,.166],[-.367,.316,.689,0]],.76,22);
  const tiara=r.crown=joint(head,'王冠',0,.746,.029);
  s.ring(tiara,gold,[0,0,0],.316,.059,[1.571,0,0]);
  s.ring(tiara,wine,[0,.076,0],.342,.035,[1.571,0,0]);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3, z=.381*Math.cos(a),x=.381*Math.sin(a);
    const spike=joint(tiara,'冠尖',x,.054,z);spike.rotation.set(-.319,a,0,'YXZ');spike.fixed=true;
    const h=i?.331:.49;
    s.cut(spike,gold,[0,0,0],[[-.21,0],[0,h],[.21,0]],.026,.017);
    s.gem(spike,ruby,[0,.148,.028],.132);
    s.oval(spike,ivory,[0,h,.023],[.04,.041,.039]);
  }
  r.tabs=[];
  for(let i=-1;i<=1;i++){
    const win=joint(b,'悬浮弹窗',.831*i,-.938+.311*Math.abs(i),1-.376*Math.abs(i));
    r.tabs.push({win,i});
    frame(s,win,i?.755:.912,i?.514:.579);
  }
}
