// Run from the project root with Node, Three and sharp. See README.md here.
// Derived model assets © 上善无形 / ZipZipPipe / PekolandBBQ · CC BY-NC-SA 4.0.
import { mkdirSync,writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { readGLB,Atelier } from './mesh.mjs';
import { model } from './bodies.mjs';
import { tiles,atlas } from './paint.mjs';
import { bake } from './motion.mjs';
const src='ref/dafeiyu/assets/';
const maid=readGLB(src+'大肥鱼.glb'),base=readGLB(src+'大肥鱼-基础身体.glb');
mkdirSync('public/models',{recursive:true});

function encode(r,id,jpeg) {
  const asset={version:'2.0',generator:'Cloud Beat / Blender 4.5 sculpt + Cycles normal bake + meshoptimizer',
    copyright:'原型「溟月」：上善无形 / 女仆鲸鱼娘、DeepSeek 版：ZipZipPipe / 3D 模型：PekolandBBQ · CC BY-NC-SA 4.0',
    extras:{license:'https://creativecommons.org/licenses/by-nc-sa/4.0/',source:'https://github.com/PekolandBBQ/Deepseek-Dafeiyu-Chibi-3D-Model/tree/v1.0.2',
      changes:'Cloud Beat: sculpt, retopology, inset eyes, skinned wardrobe, hair, tangent normal atlas and six game clips',...(id==='whale'&&{apron:'DeepSeek mark belongs to its owner'})}};
  const doc={asset,scene:0,scenes:[{nodes:[0,r.bones.length]}],nodes:[],animations:[],meshes:[],skins:[],accessors:[],bufferViews:[],
    images:[],textures:[{source:0}],materials:[{name:'Porcelain',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.81}}]};
  const chunks=[];let byteOffset=0;
  function block(b) {
    const index=doc.bufferViews.push({buffer:0,byteOffset,byteLength:b.length})-1;
    const padding=(4-b.length%4)%4;
    chunks.push(b,Buffer.alloc(padding));byteOffset+=b.length+padding;
    return index;
  }
  function attribute(values,type,Ctor=Float32Array,bounds=false,normalized=false) {
    const a=new Ctor(values),size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[type];
    const item={bufferView:block(Buffer.from(a.buffer)),type,count:a.length/size,componentType:{Uint8Array:5121,Uint16Array:5123,Uint32Array:5125,Float32Array:5126}[Ctor.name]};
    if(normalized)item.normalized=true;
    if(bounds){
      item.min=Array(size).fill(Infinity);item.max=Array(size).fill(-Infinity);
      a.forEach((x,j)=>{const k=j%size;item.min[k]=Math.min(item.min[k],x);item.max[k]=Math.max(item.max[k],x);});
    }
    return doc.accessors.push(item)-1;
  }
  doc.images.push({mimeType:'image/jpeg',bufferView:block(jpeg)});
  r.bones[0].updateMatrixWorld(true);
  const inverse=[];
  for(const o of r.bones){
    const node={name:o.name,translation:o.position.toArray(),rotation:o.quaternion.toArray(),scale:o.scale.toArray()};
    if(o.children.length)node.children=o.children.map(c=>c.slot);
    doc.nodes.push(node);inverse.push(...o.matrixWorld.clone().invert().toArray());
  }
  // Pad RGB to RGBA so attributes stay 4-byte aligned on all glTF readers.
  const rgba=Buffer.alloc(r.rgb.length/3*4,255);
  for(let i=0;i<r.rgb.length;i++)rgba[Math.floor(i/3)*4+i%3]=r.rgb[i];
  const attributes={POSITION:attribute(r.position,'VEC3',Float32Array,true),NORMAL:attribute(r.normal,'VEC3'),
    TEXCOORD_0:attribute(r.uv,'VEC2'),COLOR_0:attribute(rgba,'VEC4',Uint8Array,false,true),
    JOINTS_0:attribute(r.joints,'VEC4',Uint8Array),WEIGHTS_0:attribute(r.weights,'VEC4',Uint8Array,false,true)};
  const indices=attribute(r.indices,'SCALAR',r.position.length/3>65535?Uint32Array:Uint16Array);
  doc.nodes.push({mesh:0,skin:0,name:id});
  doc.meshes.push({name:id,primitives:[{attributes,indices,material:0}]});
  doc.skins.push({skeleton:0,joints:r.bones.map(o=>o.slot),inverseBindMatrices:attribute(inverse,'MAT4')});
  bake(r,id,doc,attribute);
  doc.buffers=[{byteLength:byteOffset}];
  const json=Buffer.from(JSON.stringify(doc)),padding=(4-json.length%4)%4;
  const header=Buffer.alloc(20),bin=Buffer.alloc(8);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+padding+byteOffset,8);
  header.writeUInt32LE(json.length+padding,12);header.write('JSON',16);
  bin.writeUInt32LE(byteOffset);bin.write('BIN\0',4);
  return Buffer.concat([header,json,Buffer.alloc(padding,32),bin,...chunks]);
}

const outputs=[];
for(const id of ['whale','claude','gpt','gemini']){
  if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue;
  for(const lite of [true,false]){
    const r=new Atelier(lite,tiles);
    model(r,id,maid,base);
    const jpeg=await atlas(id==='whale'?maid:base,id,lite);
    const data=encode(r,id,jpeg),name=id+(lite?'.field':'')+'.glb';
    const faces=r.indices.length/3;
    if(process.env.ART_STATS&&lite)console.log(r.parts);
    if(!r.position.every(Number.isFinite)||!r.normal.every(Number.isFinite))throw Error('Invalid geometry: '+name);
    console.log(name,faces,'triangles,',r.bones.length,'bones,',data.length,'bytes, atlas',jpeg.length);
    if(data.length>=4_000_000 || (lite && faces>40_000))throw Error('Over budget: '+name);
    writeFileSync('.tools/models-v4/'+name,data);
    outputs.push(name);
  }
}
if(outputs.length)execFileSync(process.env.BLENDER || '.tools/blender-4.5.9-windows-x64/blender.exe',
  ['-b','--factory-startup','--python-exit-code','1','-P','tools/blender/occlusion.py','--',...outputs],{stdio:'inherit'});
