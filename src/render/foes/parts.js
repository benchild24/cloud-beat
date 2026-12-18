import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Sculpt,joint,sides } from '../dolls/sculpt.js';

export const plum='#42203e', coal='#252440', ivory='#fff0cb', gold='#ffb242', ruby='#fd3769';
export const mint='#60ffed', pink='#ff71bd', teal='#17879d', violet='#8c5bf5';
export const tau=Math.PI*2;

export class Workshop extends Sculpt {
  constructor(lite){super(lite);this.lite=lite;}
  // Reuse the material channel already present in the instanced crowd. Keep
  // polished glass, metallic rims and soft vinyl in the same draw call.
  add(node,g,col,pos,rot) {
    const kind=node.name==='灯瞳'?-3:node.name==='晶面'&&typeof col==='function'?-2:col===gold?-1:0;
    if(kind){
      const data=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for(let i=0;i<data.count;i++)data.setZ(i,kind);
      g.setAttribute('silk',data);
    }
    super.add(node,g,col,pos,rot);
  }
  shell(node,col,pos,dims,radius=.09,rot) {
    const geo=this.lite ? rounded(...dims,radius) : new RoundedBoxGeometry(...dims,3,radius);
    this.add(node,geo,col,pos,rot);
  }
  disc(node,col,pos,r,d) {
    this.add(node,new T.CylinderGeometry(r,r,d,this.lite?16:44),col,pos,[Math.PI*.5,0,0]);
  }
  ring(node,col,pos,r,w,rot) {
    this.add(node,new T.TorusGeometry(r,w,this.lite?4:10,this.lite?16:52),col,pos,rot);
  }
  cut(node,col,pos,points,depth=.08,bevel=.018,rot) {
    const shape=new T.Shape();
    for(const [i,pt] of points.entries()) {
      if(!i)shape.moveTo(...pt);
      else if(pt.length===2)shape.lineTo(...pt);
      else if(pt.length===4)shape.quadraticCurveTo(...pt);
      else shape.bezierCurveTo(...pt);
    }
    shape.closePath();
    this.add(node,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:this.lite?1:2,
      bevelSize:bevel,bevelThickness:bevel,curveSegments:this.lite?3:10}),col,pos,rot);
  }
  gem(node,col,pos,r) {
    const [x,y,z]=pos;
    this.add(node,new T.OctahedronGeometry(r).scale(.796,1,.61),gold,[x,y,z]);
    this.add(node,new T.OctahedronGeometry(r*.77).scale(.796,1,.61),col,[x,y,z+.066]);
    if(!this.lite||r>.145){
      this.star(node,ivory,[x-r*.214,y+r*.301,z+r*.295+.065],r*.187);
      this.oval(node,'#fff9da',[x+r*.121,y-r*.32,z+r*.26+.065],[.075*r,.089*r,.046*r]);
    }
  }
  pixel(node,col,pos,size=.115,rot) {
    this.box(node,col,pos,[size,size,size],rot);
  }
}

// 正面圆角加一圈侧壁，战斗距离下减少壳体细分。
function rounded(w,h,d,r) {
  r=Math.min(w*.5,h*.5,r);
  const x=w/2,y=h/2;
  const s=new T.Shape();
  s.moveTo(-x+r,y);s.lineTo(x-r,y);s.quadraticCurveTo(x,y,x,y-r);
  s.lineTo(x,-y+r);s.quadraticCurveTo(x,-y,x-r,-y);
  s.lineTo(-x+r,-y);s.quadraticCurveTo(-x,-y,-x,-y+r);
  s.lineTo(-x,y-r);s.quadraticCurveTo(-x,y,-x+r,y);
  return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:2}).translate(0,0,-d/2);
}

// 面罩下方的薄光条与眼睛都是实体，合眼和挨打时可单独驱动。
export function visor(s,r,node,pos,w,h,led=mint,shape='round') {
  const plate=joint(node,'晶面',...pos);
  plate.scale.set(w,h,w);
  const square=shape==='screen';
  const bot=shape==='queen';
  const back=square?'#154055':bot||shape==='bat'?'#311431':'#281e49';
  const dye=gradient(square?'#17586e':bot?'#69294b':'#483066',square?'#081729':'#110f29',-.88,.48);
  const cover=(col,z,scale,thick)=>{
    if(square)s.shell(plate,col,[0,0,z],[2*scale,2*scale,thick],.255);
    else s.oval(plate,col,[0,0,z],[scale,scale,thick*.5],undefined,42);
  };
  cover(square?teal:bot?'#81234a':'#65457f',-.062,1.075,.416);
  if(!s.lite||bot)cover(bot?'#ffc271':square?'#76e0f4':'#ad91de',-.027,1.036,.406);
  cover(dye,0,1,.401);
  if(!square&&!s.lite) {
    s.oval(plate,'#533956',[-.555,.661,.109],[.214,.049,.027],[.12,-.2,.5],18);
    s.oval(plate,'#fff2e1',[-.752,.421,.108],[.042,.061,.024]);
  }
  r.eyes=[];
  for(const k of sides) {
    const eye=joint(plate,'灯瞳',k*.404,square?-.101:.064,.198);
    r.eyes.push({eye,k});
    if(shape==='bat') {
      s.strand(eye,led,[[-.138,-.127,.02,.032],[-.104,.126,.02,.062],[0,.226,.02,.074],[.11,.119,.011,.069],[.142,-.131,0,.036]],.88,18);
    }else{
      s.oval(eye,gradient('#fff8e0',led,-.31,.12),[0,0,0],[bot?.149:.136,bot?.264:.35,.044],undefined,24);
      s.oval(eye,'#f5ffff',[-.03,.107,.044],[.054,.085,.014],undefined,14);
      if(!s.lite||bot)s.star(eye,'#ffffff',[.04,-.101,.042],.056);
      if(square||bot) s.shell(eye,led,[0,.223,.02],[.464,.146,.058],.058,[0,0,k*.435]);
    }
    if(!square){
      s.oval(plate,bot?'#f45368':'#ff6393',[k*.643,-.333,.147],[.14,.095,.028],[0,k*.162,0],14);
      if(!s.lite)for(let j=-1;j<=1;j++)s.oval(plate,'#ffbac3',[k*(.64+.057*j),-.333,.171],[.014,.057,.014],[0,0,-.41]);
    }
  }
  if(!square)s.strand(plate,ivory,[[-.105,-.228,.22,.019],[-.055,-.339,.22,.023],[.048,-.344,.22,.022],[.115,-.214,.213,.011]],.94,12);
  if(!s.lite && !square) {
    for(const k of sides) for(let i=0;i<4;i++){
      s.box(plate,led,[k*(.791-i*.048),.073,.154],[.019,.021,.009]);
    }
  }
  return plate;
}

export function gloves(s,r,parent,x,y,z,color) {
  r.arms=[];
  for(const k of sides) {
    const arm=joint(parent,'机械手',x*k,y,z);
    r.arms.push({arm,k});
    s.oval(arm,plum,[0,-.064,-.012],[.178,.19,.143]);
    s.oval(arm,color,[0,-.126,.058],[.209,.193,.192],undefined,18);
    for(let i=-1;i<=1;i++)s.oval(arm,color,[i*.093,-.217+.025*i*k,.133],[.087,.124,.099],[.22,0,i*.233]);
    s.oval(arm,color,[-k*.155,-.149,.185],[.093,.118,.088],[.356,0,k*-.31]);
  }
}
export function gradient(a,b,floor=-.5,top=.5) {
  const low=new T.Color(a),high=new T.Color(b),out=new T.Color();
  return (_,y)=>out.copy(low).lerp(high,T.MathUtils.smoothstep(y,floor,top));
}
