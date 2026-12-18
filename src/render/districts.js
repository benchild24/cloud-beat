import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Workshop,ivory,gold,coal,pink,mint,tau} from './foes/parts.js';

export const districts={meadow:0,town:1,neon:2,server:3};
const accents=[ivory,'#ea9553','#ff7199','#43ffca'];

// 舞台外圈由同一排铺面、灯笼或机柜组成。接近镜头一侧限高，给玩家留出视线。
export function district(id,radius,uniforms){
  const area=districts[id], group=new T.Group(),accent=accents[area];
  const s=new Workshop(true);
  function repeat(n,r,build,lit=true) {
    const parts={};
    build(parts);
    const geo=mergeGeometries(parts.parts);
    const mat=lit?new T.MeshLambertMaterial({vertexColors:true}):new T.MeshBasicMaterial({vertexColors:true});
    if(!lit && uniforms){
      // 只提亮招牌、灯笼和机柜的彩色灯条，楼体暗面保持安静。
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{beat:uniforms.beat, barWave:uniforms.barWave});
        shader.vertexShader='uniform float beat; uniform vec2 barWave;\n'+shader.vertexShader.replace(
          '#include <color_vertex>', `
          #include <color_vertex>
          float lamp=smoothstep(.42,.84,max(max(color.r,color.g),color.b));
          float a=float(gl_InstanceID)*.89+position.y*.63;
          float wave=dot(barWave,vec2(cos(a),sin(a)));
          vColor.rgb*=1.+lamp*(.26*wave+beat*1.17);
        `);
      };
    }
    const mesh=new T.InstancedMesh(geo,mat,n);
    const m=new T.Matrix4(),sc=new T.Vector3();
    for(let i=0;i<n;i++){
      const a=i*tau/n, x=Math.sin(a)*r,z=-Math.cos(a)*r;
      const scale=r>radius+3?(.94+.085*Math.sin(33.2*i))*(1-.59*T.MathUtils.smoothstep(z,2,24)):1;
      m.makeRotationY(-a).scale(sc.set(1,scale,1)).setPosition(x,0,z);
      mesh.setMatrixAt(i,m);
    }
    group.add(mesh);
  }
  repeat(48,radius+.59,b=>{
    const stone=area===1?'#bf8871':'#323351';
    s.box(b,stone,[0,.157,0],[3.22,.314,.48]);
    s.box(b,area===1?'#ffe4b3':accent,[0,.269,.242],[3.1,.05,.016]);
    s.shell(b,stone,[0,.519,0],[.507,1.04,.499],.085);
    s.shell(b,area===1?'#ffeea1':accent,[0,.948,0],[.521,.254,.516],.069);
    if(area===1){
      for(let i=0;i<7;i++){
        const x=i*.336-1;
        s.oval(b,i%2?'#76ac51':'#478252',[x,.336,-.682],[.56,.502,.42]);
        s.oval(b,i%2?'#ff9359':'#fff1be',[x,.609,-.439],[.165,.158,.161]);
      }
    }else for(let i=0;i<3;i++)s.box(b,i===1?mint:gold,[1+i*.155,.353,.04],[.083,.073,.316]);
  });
  if(area===1){
    repeat(32,radius+5,b=>{
      s.box(b,'#fff2ca',[0,1.864,0],[5.268,3.721,4.61]);
      for(const k of [-1,1]){
        s.box(b,'#b96650',[k*1.351,4.121,0],[3.42,.385,5.27],[0,0,-.48*k]);
        s.box(b,'#7c493c',[k*2.582,1.81,2.314],[.2,3.63,.208]);
        s.shell(b,'#32606b',[k*1.522,1.52,2.316],[1.177,1.418,.106],.135);
        s.box(b,ivory,[k*1.522,1.52,2.411],[.07,1.409,.086]);
        s.box(b,ivory,[k*1.522,1.52,2.411],[1.181,.07,.074]);
      }
      s.shell(b,'#82504b',[0,1.16,2.32],[1.26,2.322,.12],.293);
      for(let i=-5;i<=5;i++){
        const tone=i%2?'#ed6a49':ivory;
        s.box(b,tone,[i*.45,2.8,2.928],[.451,.154,1.407],[.27,0,0]);
        s.oval(b,tone,[i*.45,2.574,3.575],[.224,.239,.091]);
      }
      s.box(b,'#ac6753',[1.66,4.123,-1.526],[.672,2.083,.664]);
    });
  }else if(area===2){
    repeat(28,radius+5,b=>{
      s.shell(b,'#34385e',[0,1.953,0],[6.13,3.87,4.35],.17);
      s.box(b,'#6d5185',[0,3.907,0],[6.341,.146,4.543]);
      for(let i=0;i<4;i++){
        s.box(b,'#101b46',[i*1.386-2.073,1.54,2.196],[1.184,2.532,.115]);
        s.box(b,i%2?accent:mint,[i*1.386-2.073,2.733,2.292],[1.13,.052,.082]);
      }
      for(const k of [-1,1]){
        s.shell(b,k>0?'#ffa565':pink,[k*2.31,2.67,2.961],[.622,1.106,.545],.214);
        s.box(b,coal,[k*2.31,3.266,2.961],[.42,.158,.42]);
      }
      s.shell(b,coal,[0,3.586,2.411],[3.225,1.463,.293],.192);
      s.ring(b,mint,[0,3.62,2.612],.52,.064);
      s.star(b,pink,[0,3.62,2.642],.371);
      for(const k of [-1,1])s.box(b,pink,[k*1.021,3.62,2.613],[.598,.106,.071]);
    },false);
  }else{
    repeat(60,radius+4.15,b=>{
      s.shell(b,'#102237',[0,2.165,0],[2.641,4.332,3.866],.115);
      for(let i=0;i<7;i++){
        const y=.493+i*.487;
        s.shell(b,i%2?'#203f56':'#2f526a',[0,y,1.941],[2.394,.413,.235],.054);
        s.box(b,i%3?mint:gold,[.734,y,2.071],[.291,.101,.045]);
        s.box(b,'#14243b',[-.284,y,2.071],[1.017,.135,.041]);
      }
      s.box(b,'#de9654',[0,4.33,0],[2.658,.137,3.616]);
      s.ring(b,coal,[0,4.46,0],.94,.181,[Math.PI/2,0,0]);
      s.ring(b,mint,[0,4.484,0],.737,.057,[Math.PI/2,0,0]);
    },false);
  }
  return group;
}

