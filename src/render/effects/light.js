import * as T from 'three';

// 连续光带。每段由两个世界空间端点决定，不依赖屏幕大小或横竖屏方向。
const vertex=`
attribute vec3 startPoint,endPoint,radiance;
attribute vec4 params;
varying vec2 local;
varying vec3 power;
varying vec4 style;
void main(){
  vec4 a=viewMatrix*vec4(startPoint,1.);
  vec4 b=viewMatrix*vec4(endPoint,1.);
  vec2 v=b.xy-a.xy;
  vec2 n=vec2(-v.y,v.x)/max(length(v),.00001);
  vec4 point=mix(a,b,uv.x);
  point.xy+=n*position.y*params.x;
  gl_Position=projectionMatrix*point;
  local=vec2(uv.x,position.y*2.);
  style=params;power=radiance;
}`;
const fragment=`
varying vec2 local;
varying vec3 power;
varying vec4 style;
void main(){
  float u=local.x,v=abs(local.y);
  float core=1.-smoothstep(.055,.218,v);
  float hot=exp(-v*3.46);
  float feather=1.-smoothstep(.5,.999,v);
  float striation=.061*sin(u*51.-style.z*12.);
  float edge=1.-smoothstep(.023,.084,abs(v-.476-striation));
  float taper=style.w<.5?1.:smoothstep(0.,.82,u);
  float energy=core*.762+hot*.96+.39*edge*step(1.5,style.w);
  vec3 c=power*(.754+.929*hot)+vec3(.661,.834,.998)*core;
  c+=vec3(.853,.482,.372)*edge;
  gl_FragColor=vec4(c,clamp(energy*feather*taper*style.y,0.,1.));
  #include <colorspace_fragment>
}`;

export class LightRibbons {
  constructor(parent,cap=2600) {
    const geo=this.geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry();
    geo.index=plane.index;geo.attributes=plane.attributes;
    for(const [name,n] of [['startPoint',3],['endPoint',3],['radiance',3],['params',4]]) {
      geo.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(cap*n),n).setUsage(T.DynamicDrawUsage));
    }
    this.cap=cap;
    this.mesh=new T.Mesh(geo,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=2;
    geo.instanceCount=0;parent.add(this.mesh);
  }
  begin(){this.n=0;}
  ray(x,y,z,X,Y,Z,width,rgb,alpha=1,phase=0,type=0){
    if(this.n>=this.cap||width<.002||alpha<.01)return;
    const p=this.geo.attributes,j=this.n++;
    p.startPoint.setXYZ(j,x,y,z);p.endPoint.setXYZ(j,X,Y,Z);
    p.radiance.setXYZ(j,...rgb);p.params.setXYZW(j,width,alpha,phase,type);
  }
  end(){
    this.geo.instanceCount=this.n;
    if(!this.n)return;
    for(const name of ['startPoint','endPoint','radiance','params']){
      const v=this.geo.attributes[name];
      v.clearUpdateRanges();v.addUpdateRange(0,this.n*v.itemSize);v.needsUpdate=true;
    }
  }
}

const sky=[.16,.72,1.47],snow=[.69,.923,1.48],lilac=[.716,.287,1.29],candy=[1.39,.291,.473];
export function lightning(light,b,quality=0) {
  const dx=b.x2-b.x1,dz=b.z2-b.z1,dist=Math.hypot(dx,dz);
  if(dist<.01)return;
  const backbone=b.artId==='backbone';
  const segments=Math.min(24,Math.max(4,Math.ceil(dist*(quality===2?1.4:2.47))));
  const k=1-b.t/b.dur,phase=Math.floor(b.t*26);
  let x=b.x1,z=b.z1,prevOff=0;
  for(let i=1;i<=segments;i++){
    const u=i/segments;
    const j=i===segments?0:(Math.sin(141.65*i+phase*7.7+dx)*.21+Math.sin(2.03*i)*.18)*Math.sin(Math.PI*u);
    const X=b.x1+dx*u+j*dz/dist,Z=b.z1+dz*u-j*dx/dist;
    light.ray(x,.793,z,X,.793,Z,(.235+(b.tier||0)*.038)*k+.056,backbone?lilac:b.tier===3?candy:sky,k);
    if(backbone){
      const off=.414*Math.sin(u*Math.PI);
      light.ray(x+prevOff*dz/dist,.857,z-prevOff*dx/dist,X+off*dz/dist,.857,Z-off*dx/dist,.235,sky,k);
      prevOff=off;
    }
    if(backbone&&i%3===0)light.ray(X,.795,Z,X+.15,.91,Z,.498,snow,k*.76);
    if(!quality&&i%5===2)light.ray(x+dzi(dz,dist),.63,z-dzi(dx,dist),X,.793,Z,.133,lilac,k*.776,0,1);
    x=X;z=Z;
  }
  function dzi(v,d){return .62*v/d;}
}

export function laser(light,b,clock) {
  const fade=1-b.t/b.dur, width=b.width*(.32+fade);
  const X=b.x+b.dx*b.len,Z=b.z+b.dz*b.len;
  const cluster=b.artId==='aicluster';
  const color=cluster?lilac:b.width>1?candy:b.width<.52?lilac:sky;
  if(cluster){
    // 成对的收束棱镜沿光束传播。
    for(let j=0;j<5;j++){
      const d=((j/5+b.t*1.22)%1)*b.len, x=b.x+b.dx*d,z=b.z+b.dz*d;
      for(const side of [-1,1]){
        const off=side*width*.72;
        light.ray(x+b.dz*off,.83,z-b.dx*off,x+b.dx*.92,.83,z+b.dz*.92,.357,side>0?candy:sky,fade);
      }
    }
  }
  if(b.tier>=2)light.ray(b.x,.78,b.z,X,.78,Z,width*2.632,b.col,.235*fade,clock,2);
  light.ray(b.x,.793,b.z,X,.793,Z,width*1.96,color,.872*fade,clock,2);
  for(const k of [-1,1]){
    const a=k*(width*.39+.051);
    if(cluster){
      const side=a*(.72+.18*Math.sin(clock*7));
      light.ray(b.x+b.dz*side,.77,b.z-b.dx*side,X+b.dz*side,.77,Z-b.dx*side,.21,candy,fade);
    }
    light.ray(b.x+b.dz*a,.79,b.z-b.dx*a,X+b.dz*a,.79,Z-b.dx*a,.132,snow,fade*.729);
    const n=(clock*2.18+k*.228+1)%1, l=n*b.len, start=Math.max(0,l-1.92);
    light.ray(b.x+b.dx*start,.798,b.z+b.dz*start,b.x+b.dx*l,.798,b.z+b.dz*l,.73,b.col,fade,0,1);
  }
}
