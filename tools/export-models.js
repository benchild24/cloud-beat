// 在 Vite 环境中导出可独立播放的 glTF 2.0，供美术软件检查。
// 例：const { downloadDoll } = await import('/tools/export-models.js'); await downloadDoll('whale');
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { foeSpec, makeFoe, poseFoe } from '../src/render/foes/index.js';

// Hero GLBs are compiled offline. Export the exact in-game mesh and clips.
// The procedural enemy rigs still need sampling before export.
function prepare(rig) {
  const paint = new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
  const remove = [];
  rig.model.traverse(node => {
    if (node.fixed || !node.children.length && !node.isMesh) remove.push(node);
    if (!node.isMesh) return;
    if (node.material.side === T.BackSide) remove.push(node);
    else { node.geometry.deleteAttribute('silk'); node.material = paint; }
  });
  for (const node of remove) node.removeFromParent();
  const nodes = [];
  rig.model.traverse(node => {
    if (node.isMesh && !node.name) return;
    node.name += '_' + nodes.length;
    nodes.push(node);
  });
  rig.model.name = rig.skin??rig.id;
  const sample=(name,t)=>poseFoe(rig,name,t);
  sample('move',0);
  const rest=nodes.map(node=>({position:node.position.toArray(),quaternion:node.quaternion.toArray(),scale:node.scale.toArray()}));
  return {nodes,sample,rest};
}

function bake({nodes,sample,rest},name,length) {
  const steps = Math.round(length*30);
  const times = Array.from({length:steps+1},(_,i) => i*length/steps);
  const samples = nodes.map(() => ({position:[],quaternion:[],scale:[]}));
  const loop = ['idle','walk','happy','move'].includes(name);
  for (const t of times) {
    sample(name,t);
    nodes.forEach((node,j) => {
      for (const [field,values] of Object.entries(samples[j])) node[field].toArray(values,values.length);
    });
  }
  const tracks = [];
  nodes.forEach((node,j) => {
    for (const [field,values] of Object.entries(samples[j])) {
      const size = field === 'quaternion' ? 4 : 3;
      // 消除次级摆动的首尾偏差，保留跑步的支撑、抬腿和迈步。
      if (loop && !node.isMesh) {
        const first = node[field].clone().fromArray(values);
        const end = first.clone().fromArray(values,steps*size);
        const diff = size === 4 ? end.invert().multiply(first) : first.sub(end);
        for (let i=1;i<=steps;i++) {
          const weight = T.MathUtils.smoothstep(i/steps,.64,1);
          const v = node[field].clone().fromArray(values,i*size);
          if (size === 4) v.multiply(new T.Quaternion().slerp(diff,weight));
          else v.addScaledVector(diff,weight);
          v.toArray(values,i*size);
        }
      }
      const moving = values.some((v,i) => Math.abs(v-rest[j][field][i%size])>.000001);
      // 非循环表情可能在整个片段恒定，需要保留第一帧的可见性。
      if (!moving && !(node.isMesh && field==='scale')) continue;
      const Track = size===4 ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      tracks.push(new Track(node.name+'.'+field,times,values,node.isMesh ? T.InterpolateDiscrete : T.InterpolateLinear));
    }
  });
  return new T.AnimationClip(name,length,tracks);
}

export async function exportDoll(id) {
  if(!foeSpec(id)){
    const response=await fetch('models/'+id+'.glb');
    if(!response.ok)throw Error('GLB '+id+' '+response.status);
    return response.arrayBuffer();
  }
  const rig=makeFoe(id),data=prepare(rig);
  const animations = Object.entries(rig.duration).map(([name,len]) => bake(data,name,len));
  data.sample('move',0);
  return new GLTFExporter().parseAsync(rig.model,{binary:true,animations,trs:true,onlyVisible:false});
}

export async function downloadDoll(id) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([await exportDoll(id)],{type:'model/gltf-binary'}));
  a.download = id+'.glb';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),5000);
}

