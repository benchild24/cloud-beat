// 实例化公告板：一次绘制成百上千个面向镜头的精灵（怪物、子弹、粒子、角色）。
// 还有一种贴地版本（GroundDecals），用于波纹、预警圈、花丛光圈。
import * as THREE from 'three';

const VERT = /* glsl */`
  attribute vec3 iPos;
  attribute vec2 iSize;
  attribute float iFrame;
  attribute vec4 iColor;
  attribute float iFlash;
  attribute float iRot;
  uniform vec2 grid;
  uniform float anchorBottom;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vFlash;
  void main() {
    vec4 mv = viewMatrix * vec4(iPos, 1.0);
    vec2 p = position.xy;
    p.y += anchorBottom * 0.5;
    float c = cos(iRot), s = sin(iRot);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    mv.xy += p * iSize;
    gl_Position = projectionMatrix * mv;
    float col = mod(iFrame, grid.x);
    float row = floor(iFrame / grid.x);
    vec2 uv2 = uv;
    if (iSize.x < 0.0) uv2.x = uv2.x; // 负宽度已经在 p 上翻转
    vUv = vec2((col + uv2.x) / grid.x, 1.0 - (row + 1.0 - uv2.y) / grid.y);
    vColor = iColor;
    vFlash = iFlash;
  }
`;
const FRAG = /* glsl */`
  uniform sampler2D map;
  uniform float alphaCut;
  uniform float fogNear;
  uniform float fogFar;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vFlash;
  void main() {
    vec4 t = texture2D(map, vUv);
    vec4 col = t * vColor;
    #ifdef AFTERIMAGE
      // Tint a captured pose, keeping its expression and breaking the
      // silhouette into horizontal scan bands. vFlash carries the phase.
      float band=.5+.5*cos(vUv.y*207.+vFlash*17.);
      col.rgb=vColor.rgb*(.39+.7*t.rgb+.36*band)+.13*t.rgb;
      col.a*=.68+.32*band;
    #else
      col.rgb = mix(col.rgb, vec3(1.0, 0.98, 0.92), vFlash);
    #endif
    if (col.a < alphaCut) discard;
    gl_FragColor = col;
  }
`;

export class BillboardBatch {
  constructor({ texture, cols, rows, capacity = 512, additive = false, anchorBottom = false, alphaCut = 0.35, depthWrite, renderOrder = 0 }) {
    this.capacity = capacity;
    this.texture = texture;
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    const mk = (n) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
    this.aPos = mk(3); this.aSize = mk(2); this.aFrame = mk(1); this.aColor = mk(4); this.aFlash = mk(1); this.aRot = mk(1);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iSize', this.aSize); g.setAttribute('iFrame', this.aFrame);
    g.setAttribute('iColor', this.aColor); g.setAttribute('iFlash', this.aFlash); g.setAttribute('iRot', this.aRot);
    g.instanceCount = 0;
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { map: { value: texture }, grid: { value: new THREE.Vector2(cols, rows) }, anchorBottom: { value: anchorBottom ? 1 : 0 }, alphaCut: { value: additive ? 0.003 : alphaCut } },
      transparent: true, side: THREE.DoubleSide,
      depthWrite: depthWrite ?? !additive,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.n = 0;
  }
  setTexture(texture, cols, rows) {
    this.texture = texture;
    this.material.uniforms.map.value = texture;
    this.material.uniforms.grid.value.set(cols, rows);
  }
  begin() { this.n = 0; }
  // x,y,z 世界坐标；w,h 世界尺寸（w 取负 = 水平翻转）
  push(x, y, z, w, h, frame, r = 1, g = 1, b = 1, a = 1, flash = 0, rot = 0) {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    this.aPos.array[i * 3] = x; this.aPos.array[i * 3 + 1] = y; this.aPos.array[i * 3 + 2] = z;
    this.aSize.array[i * 2] = w; this.aSize.array[i * 2 + 1] = h;
    this.aFrame.array[i] = frame;
    this.aColor.array[i * 4] = r; this.aColor.array[i * 4 + 1] = g; this.aColor.array[i * 4 + 2] = b; this.aColor.array[i * 4 + 3] = a;
    this.aFlash.array[i] = flash; this.aRot.array[i] = rot;
  }
  end() {
    this.geometry.instanceCount = this.n;
    if (!this.n) return;
    for (const a of [this.aPos, this.aSize, this.aFrame, this.aColor, this.aFlash, this.aRot]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true;
    }
  }
}

// ---------- 贴地图形：程序化画的圆环 / 圆盘 / 方框 ----------
const DVERT = /* glsl */`
  attribute vec3 iPos;
  attribute float iSize;
  attribute vec4 iColor;
  attribute vec2 iShape; // x: 形状(0 实心圆 1 圆环 2 虚线方框 3 刷怪圈 4 花丛 5 危险区 6 流星), y: 进度/厚度
  varying vec2 vP;
  varying vec4 vColor;
  varying vec2 vShape;
  void main() {
    vec3 p = iPos + vec3(position.x * iSize, 0.0, -position.y * iSize);
    vP = position.xy * 2.0;
    vColor = iColor; vShape = iShape;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const DFRAG = /* glsl */`
  uniform float time;
  varying vec2 vP;
  varying vec4 vColor;
  varying vec2 vShape;
  void main() {
    float r = length(vP);
    float a = 0.0;
    int shape = int(vShape.x + 0.5);
    vec3 pigment=vColor.rgb;
    float t = vShape.y;
    if (shape == 0) {
      a = 1.-smoothstep(0.7, 1.0, r);
    } else if (shape == 7) {
      // An elliptical penumbra and a small contact patch under each shoe.
      vec2 foot=vec2(abs(vP.x)-.163,vP.y+.014);
      float contact=1.-smoothstep(.04,.211,length(foot*vec2(1.,1.58)));
      a=.67*(1.-smoothstep(.07,.98,length(vP*vec2(1.,1.96))))+.32*contact;
    } else if (shape == 1) {
      float w = max(0.04, t);
      a = 1.-smoothstep(0.0,w,abs(r - (1.0 - w)));
    } else if (shape == 2) {
      vec2 q = abs(vP);
      float d = max(q.x, q.y);
      float edge = 1.-smoothstep(0.0,0.06,abs(d-0.94));
      float dash = step(0.5, fract((vP.x + vP.y) * 6.0 + time));
      a = edge * mix(0.35, 1.0, dash) + step(d, 0.94) * 0.12;
    } else if (shape == 3 || shape == 5 || shape == 6) {
      // 危险区用红叉，友方流星用四角星。外沿固定，内圈收至落点。
      float turn=atan(vP.y,vP.x)/6.2831853;
      float k=clamp(t,0.,1.);
      float band=1.-smoothstep(.021,.06,abs(r-.939));
      float count=1.-smoothstep(.018,.052,abs(r-(1.-k)*.822));
      float marks=step(.62,fract(turn*16.+time*.52))*step(.706,r)*step(r,.852);
      float center=0.;
      if(shape==5){
        vec2 d=abs(vP);
        center=(1.-smoothstep(.041,.114,abs(d.x-d.y)))*(1.-smoothstep(.39,.54,r));
        float hatching=step(.54,fract((vP.x+vP.y)*4.-time*.92));
        a+=(.175+.131*k+.121*hatching)*(1.-smoothstep(.91,.966,r));
      }else{
        vec2 d=abs(vP);
        center=(1.-smoothstep(.037,.075,min(d.x,d.y)+max(d.x,d.y)*.112))*(1.-smoothstep(.33,.5,r));
        a+=.22*(1.-smoothstep(.0,.914,r));
      }
      a+=.793*count+.808*marks+band+center;
      pigment=mix(pigment,vec3(1.,.96,.79),.45*center+.29*count);
      a=min(a,1.);
    } else {
      float petals = 0.5 + 0.5 * sin(atan(vP.y, vP.x) * 6.0 + time);
      float contour=r-.85-.105*petals;
      a=(1.-smoothstep(.43,.95,r))*(.282+.39*petals)+(1.-smoothstep(.0,.06,abs(contour)))*.835;
      pigment=mix(vColor.rgb,vec3(1.,.984,.66),.46*petals);
    }
    if (a < 0.003) discard;
    gl_FragColor = vec4(pigment, vColor.a * a);
  }
`;

export class GroundDecals {
  constructor(capacity = 256) {
    this.capacity = capacity;
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
    const mk = (n) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage);
    this.aPos = mk(3); this.aSize = mk(1); this.aColor = mk(4); this.aShape = mk(2);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iSize', this.aSize); g.setAttribute('iColor', this.aColor); g.setAttribute('iShape', this.aShape);
    this.geometry = g;
    this.material = new THREE.ShaderMaterial({
      vertexShader: DVERT, fragmentShader: DFRAG, uniforms: { time: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    this.n = 0;
  }
  begin() { this.n = 0; }
  // size = 直径
  push(x, z, size, shape, t, r, g, b, a, y = 0.03) {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    this.aPos.array.set([x, y, z], i * 3);
    this.aSize.array[i] = size;
    this.aColor.array.set([r, g, b, a], i * 4);
    this.aShape.array.set([shape, t], i * 2);
  }
  end() {
    this.geometry.instanceCount = this.n;
    if (!this.n) return;
    for (const a of [this.aPos, this.aSize, this.aColor, this.aShape]) {
      a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true;
    }
  }
}
