// Supply a directory containing the eight GLBs saved before rebuilding.
// Compare bind frames, every attachment and the actual binary keyframes.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
const before=process.argv[2]||'.tools/models-v4/original';
const hash=data=>createHash('sha256').update(data).digest('hex');

function rig(path){
  const data=readFileSync(path),end=20+data.readUInt32LE(12);
  const d=JSON.parse(data.subarray(20,end));
  const bytes=i=>{
    const a=d.accessors[i],view=d.bufferViews[a.bufferView];
    const start=end+8+(view.byteOffset||0)+(a.byteOffset||0);
    return hash(data.subarray(start,start+view.byteLength));
  };
  const {joints,inverseBindMatrices,skeleton}=d.skins[0];
  const nodes=joints.map(i=>d.nodes[i]);
  const clips=d.animations.map(({name,channels,samplers})=>({name,channels,
    samplers:samplers.map(s=>[s.interpolation,bytes(s.input),bytes(s.output)])}));
  return {skeleton,joints,nodes,bind:bytes(inverseBindMatrices),clips};
}

const summary=[];
for(const id of ['whale','claude','gpt','gemini']){
  for(const suffix of ['.glb','.field.glb']){
    const file=id+suffix;
    const previous=rig(join(before,file)),current=rig(join('public/models',file));
    assert.deepEqual(current,previous,file+' no longer matches the previous bind pose or actions');
    summary.push({file,bones:current.joints.length,actions:current.clips.map(c=>c.name),
      sha256:hash(JSON.stringify(current))});
    console.log(file,'unchanged bindings and keyframes');
  }
}
writeFileSync('docs/art/models-v4/rig-checks.json',JSON.stringify({
  compared:'Round 9 vs round 10. Matching joint order, names, hierarchy, local transforms, inverse bind matrices, clip channels, interpolation, time and value buffers.',
  summary},null,2)+'\n');
