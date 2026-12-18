// Offline geometry compiler. The two v1.0.2 GLBs are read-only model inputs.
// 溟月：上善无形 / 女仆鲸鱼娘：ZipZipPipe / 3D：PekolandBBQ · CC BY-NC-SA 4.0
import * as T from 'three';
import { MeshoptSimplifier as optimizer } from 'three/addons/libs/meshopt_simplifier.module.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { readFileSync } from 'node:fs';
await optimizer.ready;
const xyz = v => new T.Vector3(...v);
// Flat material swatches in the untinted strip, also used by porcelain.js.
const swatch={eye:.06,iris:.12,detail:.18,mouth:.24,blink:.30,joy:.36,ouch:.42,pain:.48,silk:.94,gold:.90};
const channels = {POSITION:'position', NORMAL:'normal', TEXCOORD_0:'uv', COLOR_0:'color', JOINTS_0:'skinIndex', WEIGHTS_0:'skinWeight'};
const storage = {5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
const rank = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};

export function readGLB(file) {
  const data=readFileSync(file), end=20+data.readUInt32LE(12);
  const doc=JSON.parse(data.toString('utf8',20,end));
  const view=i=>{
    const v=doc.bufferViews[i], byte=end+8+(v.byteOffset||0);
    return data.subarray(byte,byte+v.byteLength);
  };
  const attr=i=>{
    const a=doc.accessors[i], b=view(a.bufferView);
    const array=new storage[a.componentType](b.buffer,b.byteOffset+(a.byteOffset||0),a.count*rank[a.type]);
    return new T.BufferAttribute(array,rank[a.type],a.normalized);
  };
  const nodes=doc.nodes.map(n=>{
    const o=new T.Object3D();
    o.name=n.name??'';
    if(n.translation)o.position.fromArray(n.translation);
    if(n.rotation)o.quaternion.fromArray(n.rotation);
    if(n.scale)o.scale.fromArray(n.scale);
    return o;
  });
  doc.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
  nodes[0].updateMatrixWorld();
  function part(i) {
    const n=doc.nodes[i], p=doc.meshes[n.mesh].primitives[0];
    const g=new T.BufferGeometry();
    for(const [key,index] of Object.entries(p.attributes)) g.setAttribute(channels[key],attr(index));
    if(p.indices!=null)g.setIndex(attr(p.indices));
    const m=doc.materials[p.material].pbrMetallicRoughness;
    const tex=m.baseColorTexture?.index;
    return {g: g.index?g:mergeVertices(g), tex, color:tex!=null?'#ffffff':new T.Color().fromArray(m.baseColorFactor??[1,1,1]),
      joints:doc.skins[n.skin]?.joints.map(j=>nodes[j].name)};
  }
  return {nodes,part,images:doc.images.map(m=>view(m.bufferView))};
}

// Preserve the normal bake and garment seams. Only indices change, so a surviving
// vertex always carries its original UV, normal, joint indices and skin weights.
function reduce(g,budget) {
  const {position:p,normal:n,uv}=g.attributes;
  const indices=g.index?.array??Uint32Array.from({length:p.count},(_,i)=>i);
  if(!budget||indices.length<=3*budget)return indices;
  const attrs=new Float32Array(p.count*5);
  for(let j=0;j<p.count;j++){
    attrs.set([n.getX(j),n.getY(j),n.getZ(j),uv?.getX(j)??0,uv?.getY(j)??0],5*j);
  }
  const out=optimizer.simplifyWithAttributes(indices,p.array,3,attrs,5,[.025,.025,.025,.19,.19],null,budget*3,1,['Permissive'])[0];
  // Collapses on the narrow lace strips can leave coincident triangles.
  // Only merge identical vertex IDs, retaining distinct UVs and skin weights.
  const seen=new Set();
  let next=0;
  for(let i=0;i<out.length;i+=3){
    const a=out[i],b=out[i+1],c=out[i+2];
    const lo=Math.min(a,b,c),hi=Math.max(a,b,c),mid=a+b+c-lo-hi;
    const key=lo+','+mid+','+hi;
    if(seen.has(key))continue;
    seen.add(key);
    out[next++]=a;out[next++]=b;out[next++]=c;
  }
  return out.subarray(0,next);
}

export class Atelier {
  constructor(lite,tiles) {
    this.tiles=tiles; this.lite=lite;
    this.bones=[];this.byName={};
    this.indices=[];this.position=[];this.normal=[];this.uv=[];this.rgb=[];this.joints=[];this.weights=[];
    this.parts={};
    this.bone('Pivot');
  }
  bone(name,parent,pos=[0,0,0],scale=[1,1,1]) {
    const o=new T.Bone(); o.name=name;
    o.position.fromArray(pos);o.scale.fromArray(scale);
    if(parent)this.byName[parent].add(o);
    o.slot=this.bones.length;
    this.bones.push(o);this.byName[name]=o;
    return o;
  }
  // 将散件和原有蒙皮统一到同一套静止姿势。每档只提交一张图、一个蒙皮网格。
  put(parent,g,color,{tex,mat,skin,bind,limit,surface='cloth',part=parent}={}) {
    const joint=this.byName[parent];
    joint.updateWorldMatrix(true,false);
    const matrix=joint.matrixWorld.clone();
    if(mat)matrix.multiply(mat);
    // Fit the hair, hats, horns, fins and jewellery around the larger dome
    // in bind space. Keep the pivots and every animation channel unchanged.
    let root=joint;
    while(root && root.name!=='Head')root=root.parent;
    if(root && !['skin','eye','lensL','lensR','detail','mouth','blink','joy','ouch','pain'].includes(surface)){
      const c=new T.Vector3().setFromMatrixPosition(root.matrixWorld);
      matrix.premultiply(new T.Matrix4().makeScale(1.064,1.104,1.092)
        .setPosition(-.064*c.x,-.104*c.y,-.092*c.z));
    }
    const normalMatrix=new T.Matrix3().getNormalMatrix(matrix);
    const p=new T.Vector3(),local=new T.Vector3(),n=new T.Vector3(),c=new T.Color();
    const a=g.attributes, tri=reduce(g,limit), mirror=matrix.determinant()<0;
    const remap=new Int32Array(a.position.count).fill(-1);
    const rect=this.tiles[tex];
    const flat=swatch[surface]??.98;
    this.parts[part]=(this.parts[part]||0)+tri.length/3;
    for(let k=0;k<tri.length;k++){
      const i=tri[mirror&&k%3!==0?k+(k%3===1?1:-1):k];
      if(remap[i]<0){
        remap[i]=this.position.length/3;
        local.fromBufferAttribute(a.position,i);
        p.copy(local).applyMatrix4(matrix);n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normalMatrix);
        this.position.push(p.x,p.y,p.z); this.normal.push(n.x,n.y,n.z);
        if(rect)this.uv.push((rect[0]+a.uv.getX(i)*rect[2])/3072,(rect[1]+a.uv.getY(i)*rect[3])/2048);
        else this.uv.push(flat,.972);
        c.set(typeof color==='function'?color(local,i,p):color);
        if(a.color){c.r*=a.color.getX(i);c.g*=a.color.getY(i);c.b*=a.color.getZ(i);}
        for(const v of c.toArray())this.rgb.push(Math.round(T.MathUtils.clamp(v,0,1)*255));
        if(skin) {
          const j=i*4, ids=a.skinIndex.array, w=a.skinWeight.array;
          let left=255;
          for(let h=0;h<4;h++){
            this.joints.push(this.byName[skin[ids[j+h]]].slot);
            const amount=h===3?left:Math.min(left,Math.round(w[j+h]*255));
            this.weights.push(amount);left-=amount;
          }
        }else{
          const pair=bind?.(local,p,i), w=pair?Math.round(T.MathUtils.clamp(pair[1],0,1)*255):0;
          this.joints.push(pair?.[2]?this.byName[pair[2]].slot:joint.slot,w?this.byName[pair[0]].slot:0,0,0);
          this.weights.push(255-w,w,0,0);
        }
      }
      this.indices.push(remap[i]);
    }
  }
  source(src,i,parent,count,opts={}) {
    const {g,tex,color,joints}=src.part(i), node=src.nodes[i];
    let mat=new T.Matrix4();
    if(!joints){
      let o=node;
      while(o&&o.name!==(opts.anchor??parent)){mat.premultiply(o.matrix);o=o.parent;}
      if(!o)throw new Error(node.name+' missing parent '+parent);
    }
    if(opts.fit)mat.premultiply(opts.fit);
    this.put(parent,g,opts.color??color,{tex,mat,skin:joints,limit:this.lite?count:Math.round(count*2.28),part:node.name,...opts});
  }
  shape(parent,g,col,pos,rot=[0,0,0],opts={}) {
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
    g.translate(...pos); this.put(parent,g,col,opts);
  }
  oval(parent,col,pos,scale,rot,opts={},res=12) {
    const n=this.lite?Math.max(6,Math.round(res*.64)):res+4;
    this.shape(parent,new T.SphereGeometry(1,n,Math.max(4,Math.round(n*.66))).scale(...scale),col,pos,rot,opts);
  }
  box(parent,col,pos,dims,rot,opts) {
    this.shape(parent,new T.BoxGeometry(...dims),col,pos,rot,opts);
  }
  ring(parent,col,pos,r,w,rot,opts={surface:'gold'}) {
    this.shape(parent,new T.TorusGeometry(r,w,this.lite?4:8,this.lite?16:40),col,pos,rot,opts);
  }
  star(parent,col,pos,r,arms=4,rot=[0,0,0],inner=.36,opts={surface:'gold'}) {
    const shape=new T.Shape();
    for(let k=0;k<arms*2;k++){
      const a=k*Math.PI/arms, d=r*(k%2?inner:1);
      shape[k?'lineTo':'moveTo'](Math.sin(a)*d,Math.cos(a)*d);
    }
    shape.closePath();
    this.shape(parent,new T.ExtrudeGeometry(shape,{depth:r*.11,bevelEnabled:!this.lite,bevelSize:r*.034,bevelThickness:r*.049,bevelSegments:1}),col,pos,rot,opts);
  }
  // Cross-sections follow the path with a parallel transported frame. Avoid
  // sudden flips on the curled ends of the braids and the upward dragon tail.
  lock(parent,color,path,depth=1,opts={}) {
    const curve=new T.CatmullRomCurve3(path.map(xyz),false,'catmullrom',.46);
    const steps=(opts.steps??(path.length*2))*(this.lite?1:2), cols=this.lite?(opts.cols??7):14;
    const u=xyz(opts.axis??[1,0,0]),v=new T.Vector3(),positions=[],indices=[],params=[];
    for(let k=0;k<=steps;k++){
      const t=k/steps,center=curve.getPoint(t),dir=curve.getTangent(t);
      if(Math.abs(u.dot(dir))>.999)u.set(0,1,0);
      v.crossVectors(dir,u).normalize();u.crossVectors(v,dir).normalize();
      const q=t*(path.length-1),i=Math.min(path.length-2,Math.floor(q)),z=q-i;
      const [a,b,c,d]=[-1,0,1,2].map(j=>path[Math.max(0,Math.min(path.length-1,i+j))][3]);
      const r=Math.max(.00012,b+.5*z*(c-a+z*(2*a-5*b+4*c-d+z*(3*(b-c)+d-a))));
      for(let j=0;j<cols;j++){
        const phi=j*Math.PI*2/cols,cos=Math.cos(phi),sin=Math.sin(phi);
        positions.push(...center.clone().addScaledVector(u,r*cos).addScaledVector(v,r*depth*sin).toArray());
        params.push([t,cos,sin]);
        if(k<steps){const m=k*cols+j,h=k*cols+(j+1)%cols;indices.push(m,h,m+cols,h,h+cols,m+cols);}
      }
    }
    const g=new T.BufferGeometry();
    g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.computeVertexNormals();
    this.put(parent,g,typeof color==='function'?(p,i)=>color(...params[i],p):color,opts);
  }
}
