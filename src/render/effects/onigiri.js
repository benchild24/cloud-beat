import * as T from 'three';
import { FX } from '../atlas.js';

const tau = 2*Math.PI, {sin,cos,min} = Math;

// A soft triangle, swept through a rounded belly. The continuous side spans
// both faces, including the return of the nori under the rice.
function pillow() {
  const path = new T.Shape();
  path.moveTo(91,32);
  path.quadraticCurveTo(119,6,149,32);
  path.bezierCurveTo(166,47,220,133,226,159);
  path.quadraticCurveTo(240,210,186,215);
  path.bezierCurveTo(143,221,96,221,53,215);
  path.quadraticCurveTo(0,211,14,159);
  path.bezierCurveTo(20,133,74,47,91,32);
  const rim=path.getSpacedPoints(64).slice(0,-1);
  const points=[],indices=[],uv=[];
  const rows=[[.001,-.54],[.6,-.51],[.82,-.46],[.93,-.36],[.99,-.21],[1,0],
    [.99,.21],[.93,.36],[.82,.46],[.6,.51],[.001,.54]];
  for(const [row,[r,z]] of rows.entries())for(const [j,v] of rim.entries()){
    const x=(v.x-120)*r, y=(v.y-135)*r;
    points.push(x/107,-y/107,z);
    uv.push(.5+x/244,1-(135+y)/244);
    if(!row)continue;
    const a=(row-1)*64+j,b=(row-1)*64+(j+1)%64;
    // SVG runs clockwise after the vertical flip. Keep the front normals out.
    indices.push(a,a+64,b,b,a+64,b+64);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals();
  return g;
}

export class Onigiri {
  constructor(scene) {
    this.scene=scene;
    this.pool=[];
    this.geometry=pillow();
    const map=new T.TextureLoader().load(new URL('./onigiri.svg',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;
    this.material=new T.MeshStandardMaterial({map,roughness:.82,emissiveMap:map,emissive:0x77756d});
    this.outline=new T.MeshBasicMaterial({color:0x563443,side:T.BackSide});
  }
  make() {
    const body=new T.Mesh(this.geometry,this.material);
    const rim=new T.Mesh(this.geometry,this.outline);
    rim.scale.setScalar(1.045);
    body.add(rim);
    this.pool.push(body);
    this.scene.add(body);
    return body;
  }
  draw(art,g) {
    let count=0;
    for(const o of g.onigiri) {
      if(o.t<0)continue;
      const roll=this.pool[count++]||this.make();
      const {x,z,r,spin,t}=o;
      const dir=o.vx<0?1:-1;
      const lift=.085*(1-cos(3*spin));
      const size=r*(.6+.4*min(1,t/.09));
      const small=o.small, trail=small ? .58 : 1;
      roll.visible=true;
      roll.position.set(x,size*(.85+lift),z);
      roll.rotation.set(-.90+.15*sin(spin),.28*cos(spin),spin*dir);
      roll.scale.setScalar(size);
      g.batches.decals.push(x,z,r*2.46,0,0,.082,.04,.036,.51);
      // Scattered grains and warm steam trail the actual direction of travel.
      for(let i=0;i<(small ? 4 : art.quality?6:12);i++){
        const f=(i*.618+t*1.9)%1, lag=min(t,.08+.19*f), spread=sin(i*5)*r*(.66+.4*f);
        const X=x-o.vx*lag+o.vz/11*spread,Z=z-o.vz*lag-o.vx/11*spread;
        const h=.18+(.76+.24*cos(i))*sin(f*Math.PI);
        art.N.push(X,h*trail,Z,.42*trail,.54*trail,FX.rice,1,1,1,1-f*.88,0,i+spin);
        if(i%3===0)art.A.push(X,h+.14,Z,.68,.68,FX.sparkle,1,.66,.25,1-f);
      }
    }
    for(let i=count;i<this.pool.length;i++)this.pool[i].visible=false;
  }
  burst(art,wave) {
    const {x,z,r,t,dur,small}=wave, k=min(1,t/dur);
    const fade=1-T.MathUtils.smoothstep(t,dur,dur+.23);
    art.sigils.place(0,x,z,r,t,fade,k);
    const rise=min(1,t/(dur+.19)), blast=(1-k)**2;
    const count=small ? (art.quality?8:12) : (art.quality?32:52);
    const motion=art.motion.matches ? .35 : 1;
    for(let i=0;i<count;i++){
      const a=tau*(i+.23*sin(i*5))/count, u=(i*17%23)/23;
      const nori=i%4===1, d=r*(.47+.55*u);
      const scale=small?.56:1;
      const size=(nori?.71:.48+.25*u)*scale*(.6+.4*fade);
      const X=x+d*cos(a), Z=z+d*sin(a);
      const h=.18+motion*scale*4*rise*(1-rise)*(.67+2.64*u);
      art.N.push(X,h,Z,size*(nori?.35+.65*Math.abs(cos(10*rise+a)):1),size,
        nori?FX.nori:FX.rice,1,1,1,fade,0,a+motion*rise*(i%2?6:-5));
      if(i%4===0)art.A.push(X,h+.16,Z,.72*scale,.72*scale,FX.sparkle,1,.69,.26,fade);
      if(!small && i%3===0 && blast>.01)
        art.trails.ray(x+.46*d*cos(a),.4,z+.46*d*sin(a),X,h,Z,.29,[1.37,.64,.14],blast,0,1);
    }
    if(small)return;
    art.A.push(x,.46,z,7,5,FX.glow,1,.56,.16,.82*blast);
    // Keep all six actual rolling bodies outside the central stamp.
    const size=(2.17+.38*sin(k*Math.PI))*(.55+.45*min(1,t/.095));
    art.N.push(x,1.43+motion*rise*1.12,z,size,size,FX.pop,1,1,1,
      1-T.MathUtils.smoothstep(t,.32,.53),0,.13*sin(k*5));
  }
  pickup(art,s) {
    const y=.51+.11*sin(s.t*4+s.z);
    art.A.push(s.x,y-.18,s.z,1.41,1.41,FX.glow,.37,1,.44,.39);
    art.N.push(s.x,y,s.z,1.16,1.16,FX.rice,1,1,1,1,0,-.54);
    art.N.push(s.x+.26,y+.34,s.z,.45,.45,FX.heart,1,1,1,1);
  }
}