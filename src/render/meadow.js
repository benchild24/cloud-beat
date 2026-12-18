import * as THREE from 'three';

// 与清晨草原底画中的土路一致。路径上的空隙让脚下的提示圈更清楚。
export const footpath = x => 4.6 + .17*x - .83*Math.cos(.32*x);

export function meadow(parent, uniforms, radius) {
  // 固定布景，避免切换场景时树丛重新洗牌。
  let seed = 8248;
  const random = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296);
  const entries = [];
  const add = (x,z,size,index) => entries.push([x,z,size,index]);
  for (let i=0; i<108; i++) {
    const a = i*2.4;
    const distance = radius + 3.8 + 14*random() + (Math.sin(a)>0 ? 2.7 : 0);
    const x = Math.cos(a)*distance, z = Math.sin(a)*distance;
    if (Math.abs(z-footpath(x))<2.4 || Math.hypot(x+10.6,z+25.8)<5.2) continue;
    add(x,z,4.1+random()*3.62,i%4);
  }
  for (let i=0;i<190;i++) {
    const a = i*2.4, distance = Math.sqrt(random())*(radius+4);
    const x = Math.cos(a)*distance, z = Math.sin(a)*distance;
    if (distance<3 || Math.abs(z-footpath(x))<1.14) continue;
    const verge = distance > radius-2.76;
    if (verge || (distance>8.8 && i%6===0)) add(x,z,verge?1.7+random()*1.85:1.2+random()*.72,4+i%4);
    const type = 8+Math.floor(random()*4);
    for (let j=0;j<(verge?5:2);j++) add(x+random()*1.4-.7,z+random()*.94,(.44+random()*.69)*(verge?1.3:1),type);
  }
  entries.sort((a,b) => a[1]-b[1]);
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1,1,3));
  geometry.instanceCount = entries.length;
  geometry.setAttribute('plant',new THREE.InstancedBufferAttribute(new Float32Array(entries.flat()),4));
  const grove = new THREE.TextureLoader().load('art/grove.webp');
  grove.colorSpace = THREE.SRGBColorSpace;
  for (const shadow of [true,false]) {
    const material = new THREE.ShaderMaterial({
      uniforms:{...uniforms, grove:{ value:grove }}, transparent:true, depthWrite:false,
      defines: shadow ? {SHADE:1} : {},
      vertexShader: `
        uniform float time, beat, restore;
        uniform vec2 barWave;
        uniform vec2 player;
        attribute vec4 plant;
        varying vec2 coord;
        varying float strength;
        void main() {
          vec3 p = vec3(plant.x,.055,plant.y);
          float s = plant.z;
          float id = plant.w;
          #ifdef SHADE
            p.xz += vec2(position.x+.1,position.y*.54-.08)*s*1.1;
            coord=uv;
            strength=id<4. ? .52 : (id<8. ? .42 : .2);
          #else
            float a=p.x*.45 + p.z*.22;
            float breeze = sin(1.8*time + a) + dot(barWave,vec2(cos(a),sin(a)))*.84;
            float leaf = (id==6. || id==7.) ? 0. : 1.;
            float growth = id<8. ? 1. : .61 + .39*restore;
            float h = (uv.y - (id<4. ? .07 : .143))*s*growth;
            p.x += position.x*s*growth + uv.y*uv.y*s*(breeze*.031 + beat*.03)*leaf;
            p.y += h*(.583+leaf*.039*beat);
            p.z -= h*.813;
            coord = (vec2(mod(id,4.),2.-floor(id/4.)) + uv*.986+.007) / vec2(4.,3.);
            strength = mix(.13,1.,smoothstep(.84,2.55,distance(player,p.xz)));
          #endif
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying float strength;
        uniform sampler2D grove;
        uniform float restore;
        void main() {
          #ifdef SHADE
            float d = length(coord-.5);
            gl_FragColor = vec4(.028,.074,.06,(1.-smoothstep(.08,.5,d))*strength);
          #else
            vec4 c = texture2D(grove,coord);
            if(c.a<.12) discard;
            float l = dot(c.rgb,vec3(.3,.59,.11));
            c.rgb = mix(vec3(l*.94,l,1.07*l),c.rgb,.54+.46*restore);
            gl_FragColor = vec4(c.rgb,c.a*strength);
          #endif
        }`,
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.renderOrder = shadow ? -3 : -2;
    mesh.frustumCulled = false;
    parent.add(mesh);
  }
}

