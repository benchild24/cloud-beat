import * as T from 'three';
import { FX } from '../atlas.js';

const ink=0x273150, shell=0xe1eeff, mint=0x48ffe6, gold=0xffab4b, sky=0x569bfb;
const both=[-1,1], v=new T.Object3D(), tint=new T.Color();

// 三种小伙伴共用三张实例网格，机身、转子和关节不会各占一次绘制。
export class Drones {
  constructor(scene) {
    const material=new T.MeshStandardMaterial({roughness:.51,metalness:.16});
    this.parts=[new T.BoxGeometry(), new T.SphereGeometry(.5,12,8), new T.CylinderGeometry(.5,.5,1,16)].map(geo=>{
      const mesh=new T.InstancedMesh(geo,material,512);
      mesh.frustumCulled=false;
      mesh.visible=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    });
  }
  draw(art,g) {
    for(const mesh of this.parts)mesh.count=0;
    const clock=art.clock;
    for(const d of g.drones){
      const {id,face,x,z}=d, fire=d.fireT/.15, air=id==='uav', dog=id==='robodog';
      const h=air?1.39+.109*Math.sin(5*clock+d.uid):dog?.48+.04*Math.cos(clock*14):.22;
      const part=(type,c,dx,y,dz,w,b,l,roll=0,yaw=0)=>{
        const mesh=this.parts[type], i=mesh.count++;
        v.position.set(x+face*(dx-.1*fire),h+y,z+dz);
        v.rotation.set(0,yaw,roll*face);
        v.scale.set(w,b,l);v.updateMatrix();
        mesh.setMatrixAt(i,v.matrix);mesh.setColorAt(i,tint.setHex(c));
      };
      g.batches.decals.push(x,z,air?1.19:1.36,7,0,.026,.072,.16,air?.24:.51);
      if(air){
        part(1,ink,0,0,0,.93,.52,.74);
        part(1,shell,0,.087,0,.97,.49,.72);
        // 上视角能看见蓝色整流罩、脉冲灯和前置相机。
        part(1,sky,0,.234,-.01,.74,.261,.51);
        part(1,ink,0,.294,.043,.56,.193,.38);
        for(const j of both)part(1,mint,.103*j,.38,.098,.078,.078,.133);
        for(const j of both)for(const k of both){
          part(0,sky,.347*j,.135,.3*k,.64,.099,.141,0,-face*j*k*.69);
          part(2,ink,.49*j,.16,.42*k,.167,.19,.167);
          part(0,ink,.49*j,.29,.42*k,.68,.031,.094,0,j*k*clock*26);
          part(2,gold,.49*j,.32,.42*k,.134,.062,.134);
        }
        part(1,ink,.23,-.156,.24,.46,.42,.43);
        part(1,mint,.28,-.139,.395,.27,.26,.21);
      }else if(dog){
        part(0,ink,-.07,0,0,.97,.46,.57);
        part(0,gold,-.09,.135,0,.99,.33,.63);
        part(0,ink,-.67,.23,0,.12,.49,.12,.69);
        part(1,gold,-.809,.408,0,.174,.165,.17);
        part(0,sky,-.14,.3,0,.49,.087,.49);
        part(0,mint,-.14,.351,0,.127,.032,.35);
        part(0,ink,.209,.154,0,.12,.45,.68);
        part(1,shell,.446,.244,0,.74,.646,.694);
        for(const j of both){
          part(0,ink,.37,.55,.22*j,.16,.29,.126,.27);
          part(0,gold,.37,.682,.22*j,.164,.06,.135,.27);
          for(const k of both){
            const stride=Math.sin(clock*13+d.uid)*j*k;
            part(1,ink,.35*j,-.046,.32*k,.298,.27,.213);
            part(0,shell,.35*j+stride*.067,-.23,.32*k,.133,.396,.142,stride*.41);
            part(0,ink,.35*j+stride*.135,-.415+Math.max(0,stride)*.105,.32*k,.269,.135,.191);
          }
        }
      }else{
        part(2,ink,0,0,0,1.1,.31,1.1);
        part(2,shell,0,.125,0,1.075,.16,1.075);
        part(2,sky,0,.203,0,.89,.053,.89);
        part(2,shell,0,.232,0,.797,.039,.797);
        part(2,ink,-.133,.261,0,.468,.11,.468);
        for(const j of both)part(1,gold,.101,.253,.3*j,.097,.063,.097);
        part(2,mint,-.133,.326,0,.333,.049,.333);
        for(const j of both)part(0,sky,-.253,-.11,.416*j,.513,.033,.095,0,j*clock*10);
      }
      if(!air){
        const dx=dog?.56:.29,y=dog?.28:.11,dz=dog?.22:.36;
        part(1,ink,dx,y,dz,.565,.316,.346);
        for(const j of both)part(1,mint,dx+j*.097,y+.046,dz+.14,.072,.141,.061);
      }
      if(fire>0){
        const X=x+face*(dog?.91:.66),Y=h+(dog?.19:0);
        art.A.push(X,Y,z,.87*fire,.89*fire,FX.sparkle,1.38,.85,.29,fire);
        art.trails.ray(X,Y,z,X+face*.45*fire,Y,z,.18,[.41,1,1.5],fire);
      }
    }
    for(const mesh of this.parts){
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  }
}
