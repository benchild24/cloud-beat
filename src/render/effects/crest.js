import * as T from 'three';
import {Sculpt,joint,sides} from '../dolls/sculpt.js';

const gold='#ffc43c',white='#fffdd8';
function spirit(){
  const group=new T.Group(),s=new Sculpt(true),body=joint(group,'潮汐鲸');
  const blue='#2ca9e4',ink='#1057a2';
  s.oval(body,blue,[0,0,0],[.786,.47,.492],undefined,25);
  s.oval(body,'#ccfcff',[.069,-.16,.023],[.706,.351,.477],undefined,23);
  s.strand(body,blue,[[0,.052,0,.398],[-.521,0,0,.359],[-.88,.016,0,.228],[-1.317,.289,0,.097]],1,15,[0,1,0]);
  for(const k of sides){
    s.oval(body,ink,[.391,.041,k*.421],[.071,.093,.048]);
    s.oval(body,white,[.414,.069,k*.457],[.026,.03,.022]);
    s.strand(body,ink,[[.018,.01,k*.321,.081],[-.166,-.173,k*.55,.127],[-.541,-.283,k*.707,0]],.622,15,[0,1,0]);
    s.strand(body,'#39d0f3',[[-1.248,.262,0,.075],[-1.374,.342,.206*k,.177],[-1.551,.391,.455*k,.118],[-1.69,.427,.58*k,0]],.428,17,[1,0,0]);
  }
  s.star(body,gold,[.201,.201,.474],.122);
  s.oval(body,'#aeffff',[.24,.367,.229],[.212,.042,.068]);
  return group.children[0].parts;
}

// 同样的剪影可以由低多边形片构成海浪上方的鲸群，避免遮住角色脚下。
export class Crests {
  constructor(parent) {
    this.parent=parent;this.pool=[];
  }
  begin(){this.n=0;}
  crest(x,z,t,radius,weight) {
    if(t<.048||t>.83)return;
    if(!this.geo) {
      const model=new T.Group();model.parts=spirit();
      const mat=new T.MeshBasicMaterial({vertexColors:true});
      new Sculpt().finish(model,mat,mat);this.geo=model.children[0].geometry;
    }
    const u=(t-.048)/.782;
    for(let i=0;i<3;i++) {
      let item=this.pool[this.n];
      if(!item) {
        item=new T.Mesh(this.geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
        this.parent.add(item);this.pool.push(item);item.renderOrder=1.82;
      }
      this.n++;
      const a=i*2.094+u*1.811-.78;
      const k=radius*(.62+i*.048);
      item.position.set(x+Math.cos(a)*k,.215+Math.sin(u*Math.PI)*(1.321+i*.164),z+Math.sin(a)*k);
      item.rotation.set(.45,-a-Math.PI/2,.537*Math.cos(Math.PI*u),'YZX');
      item.material.opacity=.893*weight;
      item.scale.setScalar((.64+.124*i)*Math.sin(Math.PI*u)**.56);
      item.visible=true;
    }
  }
  end(){for(let i=this.n;i<this.pool.length;i++)this.pool[i].visible=false;}
}
