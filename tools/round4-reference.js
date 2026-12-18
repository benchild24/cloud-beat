// Inspection only. The archive has the front and back, but no side shots or
// round-four binaries. Recover the old continuous head from the supplied GLB,
// register the archived frontal colours, then reconstruct the missing hair
// volumes from the two elevations. Never put these estimates in public/models.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeDoll,pose} from '../src/render/dolls/index.js';

const source=new GLTFLoader().loadAsync('/ref/dafeiyu/assets/大肥鱼.glb');
const palette={
  whale:['#1f2c55','#50689c','#5d88ba'],
  claude:['#8d3928','#e97b35','#ffae61'],
  gpt:['#72588f','#c5afe3','#ebd9ff'],
  gemini:['#211958','#4643ad','#9453e6']
};

function paintFace(mesh,id,archive){
  const [shadow,base,tip]=palette[id].map(h=>new T.Color(h));
  mesh.material=new T.ShaderMaterial({
    uniforms:{archive:{value:archive},baseMap:{value:mesh.material.map},base:{value:base},
      tint:{value:tip},shade:{value:shadow},blue:{value:id==='whale'?1:0}},
    vertexShader:`varying vec3 p; varying vec2 t;
      void main(){p=position;t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p; varying vec2 t;
      uniform sampler2D archive,baseMap;uniform vec3 base,tint,shade;uniform float blue;
      void main(){
        vec3 c=texture2D(baseMap,t).rgb;
        vec3 dye=mix(shade,base,smoothstep(.012,.26,c.b))+.24*tint*smoothstep(.21,.58,c.b);
        if(c.b>c.r*1.18 && blue<.5)c=dye;
        vec2 screen=vec2(684.+563.*p.x,415.-563.*p.y);
        vec3 front=texture2D(archive,screen/vec2(1440.,900.)).rgb;
        float weight=smoothstep(.085,.231,p.z)*(1.-smoothstep(.299,.376,abs(p.x)));
        weight*=1.-smoothstep(.18,.275,p.y);
        weight*=smoothstep(-.429,-.397,p.y);
        gl_FragColor=vec4(mix(c,front,weight),1.);
        #include <colorspace_fragment>
      }`
  });
}

function mass(head,path,colors,thickness){
  const spline=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)),false,'catmullrom',.47);
  const geometry=new T.TubeGeometry(spline,28,1,14,false);
  const a=geometry.attributes.position, tint=[], v=new T.Vector3();
  const [base,tip]=colors.map(h=>new T.Color(h));
  for(let i=0;i<a.count;i++){
    const t=Math.floor(i/15)/28,z=t*(path.length-1),k=Math.min(path.length-2,Math.floor(z));
    const w=T.MathUtils.lerp(path[k][3],path[k+1][3],z-k),p=spline.getPointAt(t);
    v.fromBufferAttribute(a,i).sub(p).multiplyScalar(w);v.z*=thickness;v.add(p);
    a.setXYZ(i,v.x,v.y,v.z);
    tint.push(...base.clone().lerp(tip,T.MathUtils.smoothstep(t,.25,1)).toArray());
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  head.add(new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true})));
}

function rebuildHair(head,id){
  const short=id==='gemini', bob=id==='claude', [,base,tip]=palette[id];
  const h=short?-.438:bob?-.568:-.937;
  for(let j=-4;j<=4;j++){
    const a=j*.353,x=Math.sin(a),z=-Math.cos(a),drop=h+.051*Math.sin(3.7*j);
    mass(head,[[.03*x,.439,.04*z,.043],[.283*x,.359,.32*z,.129],
      [.431*x,.169,.45*z-.058,.143],[.443*x,-.112,.46*z-.058,.14],
      [.442*x,drop*.79,.45*z-.03,.144],[.431*x,drop,.409*z,.082],
      [.395*x+.034,drop-.059,.34*z,.002]],[base,bob?'#f69847':short?'#985ddd':'#cfb7ec'],.88);
  }
  for(const k of [-1,1]){
    mass(head,[[.169*k,.381,.058,.028],[.378*k,.247,.139,.093],
      [.455*k,.033,.186,.103],[.446*k,-.171,.257,.055],[.407*k,-.235,.276,.001]],
      [base,tip],.63);
    if(short){
      for(let j=0;j<3;j++)mass(head,[[.391*k,.219,-.128,.059],[.584*k,.276,-.174+.096*j,.105],
        [.748*k,.114,-.217+.113*j,.149],[.746*k,-.224,-.219+.101*j,.139],
        [.668*k,-.521,-.153+.11*j,.109],[.723*k,-.729+.067*j,-.071+.113*j,.062],
        [.849*k,-.678+.067*j,-.03+.112*j,.002]],[k<0?'#6245af':'#386ca7',k<0?'#f38ff8':'#69e7ff'],.8);
    }else{
      for(let j=0;j<2;j++)mass(head,[[.289*k,.334,0,.048],[.457*k,.189,.027-.176*j,.116],
        [.525*k,-.117,.068-.181*j,.121],[.528*k,h*.78,.07-.176*j,.121],
        [k*(bob?.473:.571),h,.113-.171*j,.077],[k*(bob?.35:.645),h+.018,.142-.16*j,.002]],[base,tip],.82);
    }
  }
}

// Match the selection camera and preserve the original backdrop. No changes
// to the live turntable or to the skeleton, only an isolated review page.
export async function reference(id){
  const canvas=document.querySelector('.doll canvas'), scene=new T.Scene();
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(canvas.width,canvas.height,false);
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.max(4.55/h,4.36/w)*.5;
  const cam=new T.OrthographicCamera(-w*scale,w*scale,h*scale,-h*scale,.1,50);
  cam.zoom={whale:1.62,claude:1.76,gpt:1.66,gemini:1.46}[id];
  cam.updateProjectionMatrix();
  const y=id==='gpt'?2.588:2.506;
  cam.position.set(0,y,12);cam.lookAt(0,y,0);
  const rig=makeDoll(id);
  const [ref,archive]=await Promise.all([source,new T.TextureLoader().loadAsync('/docs/art/round4/'+id+'-close.webp'),rig.ready]);
  archive.colorSpace=T.SRGBColorSpace;archive.flipY=false;
  pose(rig,'idle',0);
  let body;
  rig.model.traverse(m=>{if(m.isSkinnedMesh&&!m.material.defines.OUTLINE)body=m;});
  const g=body.geometry.clone(),{uv,position,skinIndex,skinWeight}=g.attributes;
  const idx=g.index.array,kept=[];
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],u=uv.getX(a),v=uv.getY(a);
    const bone=body.skeleton.bones[skinWeight.getX(a)>.5?skinIndex.getX(a):skinIndex.getY(a)].name;
    if(v<.377 || (u<.5&&v>.4) || (Math.abs(u-.94)<.005&&bone==='Head'))continue;
    if(id==='whale'&&position.getY(a)>1.01&&/^(Head|Crown|FinBase)/.test(bone))continue;
    kept.push(idx[i],idx[i+1],idx[i+2]);
  }
  g.setIndex(kept);
  // The original support surface ends further back than the new fringe.
  for(let i=0;i<position.count;i++){
    const bone=body.skeleton.bones[skinWeight.getX(i)>.5?skinIndex.getX(i):skinIndex.getY(i)].name;
    if((bone==='Head'||bone.startsWith('Drop'))&&position.getZ(i)>.19){
      position.setZ(i,position.getZ(i)-(id==='gemini'&&Math.abs(position.getX(i))<.15?.22:.112));
    }
  }
  rig.model.traverse(o=>{if(o.isSkinnedMesh)o.geometry=g;});
  const head=rig.model.getObjectByName('Head');
  const base=ref.scene.getObjectByName('Head').clone();
  base.position.set(0,0,0);base.quaternion.identity();base.scale.setScalar(1);
  for(const o of [...base.children]){
    if(['Smile','ClosedEyes','Blink','SmileBlink'].includes(o.name))o.removeFromParent();
    else if(o.name==='FaceInk')o.material=new T.MeshBasicMaterial({color:0x392945});
    else if(o.name==='WhaleFace')paintFace(o,id,archive);
    else if(id!=='whale'&&o.name.startsWith('鬓发')){
      o.material=new T.MeshLambertMaterial({color:palette[id][1],side:T.DoubleSide});
    }else if(id!=='whale'||o.name==='Ear-1'||o.name==='Ear1')o.removeFromParent();
  }
  if(id!=='whale')rebuildHair(base,id);
  head.add(base);scene.add(rig.model);
  const key=new T.DirectionalLight(0xfff5ec,1.67);key.position.set(-3,5,4);
  scene.add(new T.HemisphereLight(0xfff9fd,0xffe1ee,1.95),key);
  canvas.style.visibility='hidden';canvas.parentNode.append(renderer.domElement);
  return angle=>{rig.model.rotation.y=angle*Math.PI/180;renderer.render(scene,cam);};
}
