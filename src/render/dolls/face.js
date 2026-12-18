import * as T from 'three';
import { enamel } from './sculpt.js';

// 横截面的宽度、唇鼻侧轮廓和枕骨分别控制。下颌收向颏点，颏下留出到颈部的回折。
const contour = [
  // 高度、半宽、正中前缘、后缘
  [-.757,0,.564,.564],[-.751,.079,.625,.484],[-.727,.188,.697,.321],
  [-.689,.316,.755,.108],[-.635,.457,.803,-.099],[-.569,.594,.842,-.251],
  [-.487,.711,.879,-.383],[-.392,.798,.905,-.479],[-.278,.861,.922,-.564],
  [-.142,.896,.934,-.639],[.03,.917,.938,-.71],[.201,.921,.921,-.735],
  [.395,.864,.874,-.712],[.572,.765,.764,-.667],[.736,.592,.591,-.528],
  [.86,.366,.365,-.317],[.923,.178,.172,-.124],[.947,0,.02,.02],
];
const bell = (x,w) => Math.exp(-x*x/(w*w));
function headSculpt(id,lite) {
  const steps=lite?2:6,cols=lite?48:120, rows=(contour.length-1)*steps;
  const xyz=[], tex=[], idx=[];
  for(let i=0;i<=rows;i++) {
    const q=Math.min(contour.length-2,Math.floor(i/steps)), t=i/steps-q;
    const [y,w,f,b]=contour[q].map((v,j)=>{
      const a=contour[Math.max(0,q-1)][j], u=contour[q+1][j], d=contour[Math.min(q+2,contour.length-1)][j];
      return v+.5*t*(u-a+t*(2*a-5*v+4*u-d+t*(3*(v-u)+d-a)));
    });
    for(let j=0;j<cols;j++) {
      const theta=j*2*Math.PI/cols, u=Math.sin(theta), v=Math.cos(theta);
      const x=w*u*(1+(id==='whale'?.021:id==='claude'?-.022:0)*bell(y+.46,.32));
      const forward=Math.max(0,v);
      const depth=(f-b)*.5;
      let z=(b+f)*.5+v*depth;
      if(v>0) {
        // 微凸的颧部、浅眼窝、鼻梁和唇下沟。收敛到耳前时与后脑相切。
        const ax=Math.abs(x);
        z+=depth*.234*forward*forward*u*u;
        z+=v*v*(
          .043*bell(ax-.46,.202)*bell(y+.363,.14)
          -.032*bell(ax-.349,.208)*bell(y+.153,.13)
          +.027*bell(x,.069)*bell(y+.196,.139)
          +.054*bell(x,.059)*bell(y+.293,.048)
          -.009*bell(x,.046)*bell(y+.352,.025)
          +.018*bell(x,.115)*bell(y+.427,.033)
          +.016*bell(x,.093)*bell(y+.474,.026)
          -.009*bell(x,.113)*bell(y+.525,.023)
          +.027*bell(x,.212)*bell(y+.617,.055));
      }
      xyz.push(x,y,z);
      // 背侧取无五官的肤色区域。
      tex.push(.5+.5*x, .5+.5*y+Math.min(.5,Math.max(0,-v-.03)*2.1));
      if(i!==rows) {
        const a=i*cols+j,d=i*cols+(j+1)%cols;
        if(i>0)idx.push(a,d,a+cols);
        if(i<rows-1)idx.push(d,d+cols,a+cols);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  geo.computeVertexNormals();
  for(let i=0;i<cols;i++) {
    geo.attributes.normal.setXYZ(i,0,-1,0);
    geo.attributes.normal.setXYZ(rows*cols+i,0,1,0);
  }
  return geo;
}

const features = {
  whale: {x:94,y:40,h:1.02,w:1,slant:.05, brow:'#533c56',lash:'#27223c',iris:'#83eeff'},
  claude:{x:96,y:43,h:.79,w:1.015,slant:-.114,brow:'#994122',lash:'#3a1c20',iris:'#ffdc75'},
  gpt:   {x:93,y:43,h:.81,w:1.012,slant:.066,brow:'#885985',lash:'#38243e',iris:'#ffbae7'},
  gemini:{x:92,y:40,h:.946,w:1.03,slant:-.036,brow:'#594174',lash:'#241933',iris:'#62fbf0'},
};

function drawFace(palette,mood,id) {
  const c=document.createElement('canvas'), g=c.getContext('2d');
  c.width=c.height=1024;
  g.scale(2,2);g.translate(256,256);
  const {lash,brow,iris,x,y,w,h,slant}=features[id], [dark,mid,lit]=palette.eye;
  const ellipse=(x,y,w,h,color,angle=0)=>{
    g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fillStyle=color;g.fill();
  };
  const path=(d,color,width)=>{
    const p=new Path2D(d);
    if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke(p);}
    else{g.fillStyle=color;g.fill(p);}
  };
  const grad=(a,b,colors)=>{
    const v=g.createLinearGradient(0,a,0,b);
    colors.forEach(([t,co])=>v.addColorStop(t,co));
    return v;
  };
  const wash=(x,y,rx,ry,color)=>{
    g.save();g.translate(x,y);g.scale(rx,ry);
    const v=g.createRadialGradient(0,0,0,0,0,1);
    v.addColorStop(0,color);v.addColorStop(1,color.substring(0,7)+'00');
    g.fillStyle=v;g.fillRect(-1,-1,2,2);g.restore();
  };
  const spark=(x,y,r,color)=>{
    g.save();g.translate(x,y);g.scale(r,r);
    path('M0 -1 Q.092 -.12 .78 0 Q.09 .16 0 1 Q-.089 .122 -.78 0 Q-.12 -.13 0 -1',color);
    g.restore();
  };
  g.lineCap='round';g.lineJoin='round';
  g.fillStyle=grad(-140,204,[[0,'#ffceb9'],[.31,'#ffc6b5'],[.49,'#ffe4d5'],[.74,'#fff0de'],[.91,'#ffead7'],[1,'#feb296']]);
  g.fillRect(-256,-256,512,512);
  wash(-10,53,175,166,'#fff7e39a');
  for(const side of [-1,1]){
    g.save();g.scale(side,1);
    wash(195,48,73,145,'#e97c6d63');
    wash(119,91,78,48,'#ff827977');
    wash(127,91,52,26,'#ff74734a');
    for(let i=0;i<4;i++){
      const px=110+8*i;
      path('M'+px+' 96 l5 -10','#d85e6061',1.8);
    }
    ellipse(134,83,5,2.4,'#fff7e7ec',-.14);ellipse(143,81,1.9,1.7,'#fff7e7ed');
    g.translate(x,y);g.scale(w,h);g.rotate(slant);
    wash(4,-32,73,42,'#d7746d73');
    const hurt=mood==='ouch',joy=mood==='joy';
    g.save();g.translate(0,hurt?8:0);
    path(hurt?'M-39 -77 Q-12 -51 41 -72 Q3 -45 -39 -77':
      id==='claude'?'M-42 -62 Q-4 -80 36 -77 Q15 -83 -6 -81 Q-35 -75 -42 -62':
      'M-36 -69 Q-3 -94 38 -68 Q1 -87 -22 -68 Q-33 -62 -36 -69',brow);
    g.restore();
    if(mood==='blink'||joy||hurt) {
      path(hurt?'M36 -31 L-31 2 L34 27':joy?'M-45 12 Q-8 -29 40 2 Q51 7 55 -1':'M-43 7 Q0 39 46 6 L56 2',lash,7);
      path(hurt?'M-14 -14 L31 -41':'M33 13 Q46 18 52 13',lash,3);
      g.restore();continue;
    }
    const shape=id==='gpt'?'M-50 -18 C-29 -44 30 -43 55 -24 C55 16 36 47 -4 48 Q-40 43 -50 -18':
      id==='claude'?'M-51 -20 C-27 -42 26 -44 56 -34 Q54 42 0 45 Q-44 45 -51 -20':
      'M-53 -6 C-41 -66 34 -63 53 -14 Q52 38 7 47 Q-38 54 -53 -6';
    const upper=id==='gpt'?'M-51 -12 Q-32 -47 49 -36 L61 -41 56 -31 67 -31 Q63 -24 53 -18 L47 9 Q44 -24 34 -25 Q-33 -43 -51 -12':
      id==='claude'?'M-52 -13 Q-37 -44 46 -44 L61 -51 57 -40 68 -42 Q64 -34 55 -29 L47 6 Q48 -20 42 -30 Q-30 -35 -52 -13':
      'M-54 0 C-49 -48 9 -75 48 -36 L59 -40 56 -30 68 -31 Q65 -24 54 -17 L49 8 C45 -47 -29 -63 -54 0';
    path(shape,grad(-40,40,[[0,'#b4a1bc'],[.55,'#fffcff'],[1,'#fffefd']]));
    g.save();g.clip(new Path2D(shape));
    const boost=mood==='cast'?1.04:1;
    g.translate(-5,0);g.scale(boost,boost);
    ellipse(0,0,40,48,lash);
    ellipse(0,0,37.1,45,grad(-43,46,[[0,lash],[.29,dark],[.56,mid],[.85,lit],[1,iris]]));
    wash(0,24,34,18,iris+'b2');
    for(let i=0;i<23;i++){
      const a=i*.258+.04, c=Math.sin(a),s=Math.cos(a);
      const k=31+4*Math.sin(i*75);
      path('M'+(22*c)+' '+(s*30)+' L'+(k*c)+' '+(s*(k+9)),i%3?lit+'a1':dark+'80',1.3+i%2);
    }
    ellipse(0,-8,20,35,dark);
    ellipse(0,-10,15,29,lash);
    path('M-30 18 Q-7 50 30 18 C19 51 -24 49 -30 18',iris+'dd');
    ellipse(2,29,12,6,'#fff0c899',-.08);
    wash(0,-23,42,32,lash+'ce');
    ellipse(1,-20,31,11,mid+'53',-.27);
    g.scale(side,1);
    ellipse(-19,-19,10.4,12.3,'#fffefa',.4);
    ellipse(-6,-27,3.1,3.1,'#fffef7');ellipse(-31,-4,4,3,'#fff8ddea');
    ellipse(20,22,5,4,'#fffbd9');
    ellipse(-13,34,4,2.1,'#fffce5d7');
    spark(26,-5,id==='gemini'?11:6,'#fffbe6');
    if(id==='gemini')spark(-9,14,6,'#c8feff');
    if(mood==='cast')spark(0,1,20,'#fffac1');
    g.restore();
    path(upper,lash);
    path('M32 -34 Q45 -44 47 -53 Q47 -44 41 -35',lash);
    path('M43 -24 Q57 -14 65 -18 Q58 -10 45 -15',lash);
    path('M-40 -42 Q-14 -65 19 -58 Q-10 -61 -40 -42','#ae574bd4');
    path('M12 47 Q37 42 46 28 Q39 40 26 46 Z','#763c49');
    path('M34 40 l7 2 M40 35 l6 1',brow,1.5);
    g.restore();
  }
  // 唇峰、鼻下色和下唇高光
  wash(1,79,13,10,'#ee836782');ellipse(-2.4,72,2.9,2.3,'#fffef5');
  path('M-3 79 Q-1 82 4 79','#cf725b',1.2);
  wash(0,115,24,9,'#ef79725e');
  if(mood==='cast'||mood==='joy'||(id==='whale'&&mood==='smile')){
    g.save();g.translate(0,113);
    if(mood==='smile')g.scale(.79,.71);
    const lips='M-29 -6 Q-2 -17 29 -6 Q23 30 0 30 Q-24 29 -29 -6';
    path(lips,'#a0404d');g.clip(new Path2D(lips));
    ellipse(2,23,26,19,'#ff8e84');ellipse(-10,16,5,2.7,'#ffc1a4');
    path('M-30 -8 Q0 -21 30 -8 Q3 0 -30 -8','#fffaf2');g.restore();
  }else if(mood==='ouch'){
    path('M-18 119 Q-13 103 0 110 Q14 102 19 119 Z','#ae4853');
  }else{
    path(id==='claude'?'M-18 110 Q-4 119 18 107':id==='gpt'?'M-13 112 Q2 116 14 111':'M-17 109 Q-3 123 17 109','#934043',2.7);
    ellipse(0,121,5.5,1.8,'#fffcf0');
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

const portraits={};
export function face(head,palette,uniforms,id,lite=false) {
  const geo=headSculpt(id,lite), maps=portraits[id]??={};
  const mesh=new T.Mesh(geo,enamel(false,uniforms,true));
  const ink = new T.ShaderMaterial({
    uniforms,
    side:T.BackSide,
    vertexShader:`uniform float edge;
      void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*edge*.78,1.);}`,
    fragmentShader:`void main(){gl_FragColor=vec4(.341,.082,.078,1.);
      #include <colorspace_fragment>
    }`
  });
  head.add(mesh,new T.Mesh(geo,ink));
  return name=>{uniforms.portrait.value=maps[name]??=drawFace(palette,name,id);};
}

