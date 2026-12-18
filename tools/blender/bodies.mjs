// Fitting data for PekolandBBQ, 大肥鱼 v1.0.2. New heads
// and bodies share the same bind frames as 大肥鱼-基础身体.glb.
import * as T from 'three';
import { palettes } from './paint.mjs';
import { dress, style, seaRibbon } from './wardrobe.mjs';

import { readFileSync } from 'node:fs';

// Blender supplies the retopologised rest surfaces. The hair and most of the
// accessories are authored in a parent frame but weighted to moving children.
function fromBlender(r,id) {
  const load=name=>JSON.parse(readFileSync('.tools/models-v4/'+name+(r.lite?'-field':'')+'.json','utf8'));
  for(const row of [...load(id+'-face'),...load(id)]) {
    const {position,normal,indices,color,uv,name,anchor,surface,bind,budget,mask}=row;
    const g=new T.BufferGeometry();
    for(const [key,array,n] of [['position',position,3],['normal',normal,3],['uv',uv,2],['color',color,3]]) {
      if(array)g.setAttribute(key,new T.Float32BufferAttribute(array,n));
    }
    g.setIndex(indices);
    if(surface==='brocade'){
      // Split the seam down the back without introducing a hard normal there.
      const a=g.attributes,index=Array.from(indices),extra=new Map();
      for(let j=0;j<index.length;j+=3){
        const ids=index.slice(j,j+3),u=ids.map(i=>a.uv.getX(i));
        if(Math.max(...u)-Math.min(...u)<.5)continue;
        for(let h=0;h<3;h++){
          if(u[h]>.5)continue;
          if(!extra.has(ids[h]))extra.set(ids[h],extra.size+a.position.count);
          index[j+h]=extra.get(ids[h]);
        }
      }
      for(const [key,attr] of Object.entries(a)){
        const array=Array.from(attr.array),n=attr.itemSize;
        for(const i of extra.keys()){
          const v=array.slice(n*i,n*i+n);
          if(key==='uv')v[0]=1;
          array.push(...v);
        }
        g.setAttribute(key,new T.Float32BufferAttribute(array,n));
      }
      g.setIndex(index);
    }
    const smooth=T.MathUtils.smoothstep;
    const attach=(v,p,i)=>{
      if(!bind)return;
      if(bind==='blouse'){
        const side=v.x<0?'L':'R';
        if(v.y>.86)return ['Nape',smooth(v.y,.865,.953),'Body'];
        if(mask[i]>.97)return ['Elbow'+side,1-smooth(v.y,.593,.695),'Arm'+side];
        return ['Arm'+side,smooth(mask[i],0,1),'Body'];
      }
      if(bind==='skirt')return ['Hem',1-smooth(p.y,.32,.642),'Body'];
      if(bind.startsWith('leg'))return ['Knee'+bind[3],1-smooth(p.y,.15,.257),'Leg'+bind[3]];
      return [bind,1];
    };
    let limit=budget;
    if(name.startsWith('Smile'))limit=r.lite?158:430;
    if(name.startsWith('Brow'))limit=r.lite?120:334;
    if(r.lite&&id==='whale'&&budget)limit=Math.round(budget*.88);
    r.put(anchor,g,'#fff',{bind:attach,limit,part:name,surface,
      tex:({skin:0,brocade:11,locks:2,lensL:3,lensR:4})[surface]});
  }
}

export function model(r,id,maid,base){
  const whale=id==='whale',source=whale?maid:base,p=palettes[id];
  const original=(name,parent,rot=false)=>{
    const o=source.nodes.find(n=>n.name===name);
    const joint=r.bone(name,parent,o.position.toArray(),o.scale.toArray());
    if(rot)joint.quaternion.copy(o.quaternion);
    return joint;
  };
  original('Body','Pivot');
  const hinge=r.bone('Nape','Body',[0,.403,.002]);
  const head=original('Head','Nape');
  head.position.sub(hinge.position);
  head.position.y-=.012;
  r.bone('Hem','Body',[0,.08,0]);r.bone('Flounce','Hem',[0,-.39,0]);
  r.bone('Crown','Head',[0,.409,0]);
  for(const [k,side] of [[-1,'L'],[1,'R']]){
    original('Arm'+side,'Body');original('Elbow'+side,'Arm'+side);
    original('Leg'+side,'Pivot');original('Knee'+side,'Leg'+side);
    const e='Elbow'+side,knee='Knee'+side;
    r.bone('Frill'+side,e,[.006*k,-.118,0]);
    const shoe=k<0?167:182;
    for(const [j,num] of [268,104,88,104,78,36,32].entries()){
      const tint=whale?null:[p.dark,p.ink,p.hem,p.light,p.coat,p.gold,p.light][j];
      r.source(maid,shoe+j,knee,num,tint?{color:tint}:{});
    }
    if(whale)r.source(maid,shoe+8,knee,205);
  }
  if(whale) {
    original('BackWaves','Head');
    for(let j=0;j<6;j++){
      original('RearLock'+j,'BackWaves');
    }
    for(const [k,side] of [[-1,'L'],[1,'R']]){
      const start=k<0?24:42, parent='SideWaves'+side;
      original(parent,'Head');
      for(let j=0;j<6;j++){
        const name=maid.nodes[start+1+j*2].name;
        original(name,parent);
      }
      const fin='FinBase'+k;
      original(fin,'Head',true);
      for(const i of [start+16,start+17])r.source(maid,i,fin,222);
      const sleeve=k<0?97:111;
      for(const [j,num] of [138,64,64,415,44].entries()){
        r.source(maid,sleeve+j,'Elbow'+side,num,j===3?{bind:()=>['Frill'+side,1]}:{});
      }
    }
    original('WhaleTail','Body');original('TailBend','WhaleTail');original('Flukes','TailBend');
    r.source(maid,161,'Pivot',502);
    for(const i of [86,87])r.source(maid,i,'Flukes',295);
    for(const i of [60,61])r.source(maid,i,'Head',190,{bind:()=>['Crown',1]});
    seaRibbon(r);
    // Anatomical waist attachment for upper cloth, a second pivot for lace.
    const hem=(_,p)=>['Hem',1-T.MathUtils.smoothstep(p.y,.30,.62)];
    for(const [i,n] of [[123,3750],[125,140],[128,806],[131,1530],[132,1290],[135,194],[136,194],[137,614],[138,614],[140,67],[141,76]]){
      const bow=[135,136,140,141].includes(i);
      r.source(maid,i,'Body',r.lite?Math.round(n*.69):n,{bind:i===131?()=>['Flounce',1]:hem,
        fit:bow?new T.Matrix4().makeScale(1.33,1.36,1.2).setPosition(0,-.152,.041):null});
    }
  }else{
    dress(r,id,p);style(r,id,p);
  }
  fromBlender(r,id);
}
