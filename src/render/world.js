// 手绘地表、三维场景与随区域和节拍变化的光影。
import * as THREE from 'three';
import { HeroStage } from './dolls/stage.js';
import { FoeStage } from './foes/stage.js';
import {districts,district} from './districts.js';
import { BattleArt } from './effects/battle.js';
import { meadow, footpath } from './meadow.js';
import { windmill } from './windmill.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

export const ARENA_R = 24;

const NOISE = /* glsl */`
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; } return v; }
  vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
  float restoreAt(vec2 p, float restore, vec2 player) {
    float rs = restore + (fbm(p * 0.13 + 7.0) - 0.5) * 0.45;
    rs += (1. - smoothstep(2., 7., length(p-player))) * 0.22;
    return clamp(rs, 0.0, 1.0);
  }
  vec3 unrestored(vec3 col, vec2 p, float time) {
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    // 未净化：像褪色的旧照片，带一点薰衣草紫，不要阴沉
    vec3 g = mix(vec3(lum), vec3(0.78, 0.74, 0.88), 0.55) * 1.08;
    return mix(g, col, 0.49);
  }
`;

export class World {
  constructor(container) {
    this.container = container;
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    container.appendChild(r.domElement);
    this.renderer = r;

    const scene = new THREE.Scene();
    this.fogColor = new THREE.Color('#e4ecd8');
    scene.background = this.fogColor.clone();
    this.scene = scene;
    this.hero = new HeroStage(scene);

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.5, 220);
    this.foes = new FoeStage(scene,this.camera);
    this.art = new BattleArt(scene);
    this.camOffset = new THREE.Vector3(0, 21, 14.5);
    this.camTarget = new THREE.Vector3();
    this.shake = 0;

    this.fill = new THREE.HemisphereLight(0xfff6e4, 0x5f8a4c, 1.7);
    scene.add(this.fill);
    const sun = new THREE.DirectionalLight(0xfff0d2, 2.4);
    sun.position.set(-20, 30, 12);
    scene.add(sun);

    this.uniforms = {
      time: { value: 0 }, beat: { value: 0 }, restore: { value: 0.15 },
      barWave: { value: new THREE.Vector2() },
      player: { value: new THREE.Vector2() }, camTarget: { value: new THREE.Vector2() },
      fogColor: { value: new THREE.Vector3(...this.fogColor.toArray().map((c) => Math.pow(c, 1 / 2.2))) },
    };
    this._ground();
    this._grass();
    this._props();
    this.area='meadow';
    this.areas=new Map([['meadow',{props:this.props,map:this.uniforms.field.value}]]);
    this.uniforms.area={value:0};
    this.quality = 0;
    this.frames = this.frameTime = this.fast = 0;
    this.perfects = 0; this.lastPerfect = -10;
    this._post();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setArea(id) {
    if(!(id in districts))id='meadow';
    if(this.area===id)return;
    this.areas.get(this.area).props.visible=false;
    this.area=id;
    if(!this.areas.has(id)){
      const map=new THREE.TextureLoader().load('art/'+id+'.webp',tex=>{
        if(this.area===id)this.uniforms.field.value=tex;
      });
      map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
      map.anisotropy=4;
      const props=district(id,ARENA_R,this.uniforms);
      this.areas.set(id,{map,props});
      this.scene.add(props);
    }
    const slot=this.areas.get(id);
    slot.props.visible=true;
    this.grass.visible=id==='meadow';
    if(slot.map.image || id==='meadow')this.uniforms.field.value=slot.map;
    this.uniforms.area.value=districts[id];
  }

  _ground() {
    // 在画稿的 sRGB 空间中混色，片元最后统一做线性化。
    const field = new THREE.TextureLoader().load('art/field.webp');
    field.wrapS = field.wrapT = THREE.MirroredRepeatWrapping;
    field.anisotropy = 4;
    this.uniforms.field = { value: field };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: NOISE + /* glsl */`
        uniform float time, beat, restore; uniform vec2 player, camTarget; uniform vec3 fogColor;
        varying vec2 vW;
        uniform sampler2D field;
        uniform vec2 barWave;
        uniform int area;
        void main() {
          vec2 p = vW;
          vec3 col = texture2D(field, vec2(.5) + p * vec2(1.,-1.)/52.).rgb;
          col = col * vec3(.838,.905,.949) + vec3(.007,.013,.062);
          col *= .925 + .102 * fbm(p * vec2(2.2, .8));
          // 场地边缘（栅栏外）更深更茂密
          float r = length(p);
          col = mix(col, col * vec3(0.82, 0.92, 0.8), smoothstep(${ARENA_R}.0, ${ARENA_R + 4}.0, r));
          // 云影
          float cl = fbm(p * 0.035 + vec2(time * 0.025, time * 0.012));
          col *= mix(vec3(1.),vec3(.76,.85,.96),smoothstep(.49,.69,cl));
          // 未净化：灰紫色 + 故障网格
          float rs = restoreAt(p, restore, player);
          vec3 grey = unrestored(col, p, time);
          vec2 gp = fract(p * 0.5);
          float grid = max(step(gp.x, 0.025), step(gp.y, 0.025));
          grey += vec3(0.45, 0.9, 1.0) * grid * 0.033 * (0.6 + 0.4 * sin(time * 2.0 + p.x * 0.7));
          if(area==1){
            // 阳光从屋檐下扫过暖石板。
            float sun=.5+.5*sin(.361*p.x-.246*p.y+.34*time+2.*cl);
            col*=vec3(.99,.964,.981)*(.958+.066*sun);
            col+=vec3(.064,.048,.022)*sun*sun;
          }else if(area>=2){
            // 冷色关卡保留暗部层次，雨地反光和电路按节拍点亮。
            grey=mix(col,vec3(dot(col,vec3(.24,.65,.11))),.36);
            float shimmer=sin(p.x*4.1+p.y*13.67+time*2.);
            float reflection=area==2?smoothstep(.38,.76,col.r):smoothstep(.351,.645,col.g);
            float phase=area==2?shimmer:sin(1.03*r-2.2*time);
            col*=(1.09+.21*phase*reflection+.24*beat*reflection);
            col+=(area==2?vec3(.065,.018,.066):vec3(.018,.081,.073))*reflection;
          }
          col = mix(grey, col, smoothstep(0.15, 0.85, rs));
          float sweep = dot(barWave,vec2(cos(.34*p.x+.22*p.y),sin(.34*p.x+.22*p.y)));
          col *= 1.0 + beat * .035 + sweep * (area>=2 ? .046 : .028);
          col += (area>=2 ? vec3(.018,.05,.079) : vec3(.036,.023,.008))*max(sweep,0.)*cl;
          float d = length(p - camTarget);
          col = mix(col, fogColor, smoothstep(24.0, 52.0, d));
          gl_FragColor = vec4(toLinear(col), 1.0);
        }`,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), m);
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
  }

  _grass() {
    const COUNT = 18400;
    const geo = new THREE.BufferGeometry();
    // 一片草叶：3 段，越往上越窄
    const pos = [], hs = [];
    const segs = 3, w = 0.049;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; const ww = w * (1 - t * 0.85);
      pos.push(-ww, t, 0, ww, t, 0); hs.push(t, t);
    }
    const idx = [];
    for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('h', new THREE.Float32BufferAttribute(hs, 1));
    geo.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.DoubleSide, transparent: true, depthWrite:false,
      vertexShader: NOISE + /* glsl */`
        uniform float time, beat, restore; uniform vec2 player, camTarget;
        uniform vec2 barWave;
        attribute float h; attribute float shade;
        varying float vH; varying float vShade; varying vec2 vW;
        void main() {
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float k = h * h;
          float wind = sin(time * 1.7 + root.x * 0.35 + root.z * 0.22) * 0.094 + (vnoise(root.xz * 0.05 + time * 0.12) - 0.5) * 0.17;
          float a = dot(root.xz,vec2(.41,.23));
          wind += dot(barWave,vec2(cos(a),sin(a)))*.072;
          w.x += (wind + beat * 0.084 + shade*.073) * k;
          w.z += (wind * 0.23 + beat * 0.03) * k;
          vec2 away = root.xz - player; float dd = length(away);
          if (dd < 1.5) { vec2 dir = away / max(dd, 0.01); float f = (1.5 - dd) / 1.5; w.xz += dir * f * 0.55 * k; w.y -= f * 0.25 * k; }
          vH = h; vShade = shade; vW = root.xz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: NOISE + /* glsl */`
        uniform float time, beat, restore; uniform vec2 player, camTarget; uniform vec3 fogColor;
        varying float vH; varying float vShade; varying vec2 vW;
        void main() {
          vec3 base = mix(vec3(0.30, 0.50, 0.25), vec3(0.36, 0.56, 0.28), vShade);
          vec3 tip = mix(vec3(0.72, 0.86, 0.45), vec3(0.88, 0.9, 0.55), vShade);
          vec3 col = mix(base, tip, vH);
          float cl = fbm(vW * 0.035 + vec2(time * 0.025, time * 0.012));
          col *= mix(1.0, 0.8, smoothstep(0.52, 0.68, cl));
          float rs = restoreAt(vW, restore, player);
          col = mix(unrestored(col, vW, time), col, smoothstep(0.15, 0.85, rs));
          col *= 1.0 + beat * 0.06 * vH;
          col = mix(col, fogColor, smoothstep(24.0, 52.0, length(vW - camTarget)));
          gl_FragColor = vec4(toLinear(col), .47 * smoothstep(0.,.36,vH));
        }`,
    });
    const mesh = new THREE.InstancedMesh(geo, m, COUNT);
    mesh.renderOrder = -4;
    const shade = new Float32Array(COUNT);
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < COUNT; i++) {
      const r = Math.sqrt(Math.random()) * 40; const a = Math.random() * Math.PI * 2;
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      // 土路上草少
      const path = Math.abs(p.z - footpath(p.x));
      if (path < 1.1 && Math.random() < 0.85) { p.x += 60; }
      q.setFromAxisAngle(up, Math.random() * Math.PI);
      const hh = r > ARENA_R ? 0.25 + Math.random() * 0.36 : 0.13 + Math.random() * 0.19;
      s.set(1 + Math.random() * 0.6, hh, 1);
      mat.compose(p, q, s); mesh.setMatrixAt(i, mat);
      shade[i] = Math.random();
    }
    geo.setAttribute('shade', new THREE.InstancedBufferAttribute(shade, 1));
    mesh.frustumCulled = false;
    this.grass=mesh;
    this.scene.add(mesh);
  }

  _toon(color) {
    const g = new Uint8Array([90, 170, 255]);
    if (!this._grad) { this._grad = new THREE.DataTexture(g, 3, 1, THREE.RedFormat); this._grad.needsUpdate = true; }
    return new THREE.MeshToonMaterial({ color, gradientMap: this._grad });
  }

  _props() {
    this.props = new THREE.Group(); this.scene.add(this.props);
    meadow(this.props, this.uniforms, ARENA_R);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x2c4a2a, transparent: true, opacity: 0.22, depthWrite: false });
    const shadowGeo = new THREE.CircleGeometry(1, 24);
    const addShadow = (x, z, r) => {
      const s = new THREE.Mesh(shadowGeo, shadowMat); s.rotation.x = -Math.PI / 2; s.position.set(x + 0.6, 0.02, z + 0.4); s.scale.setScalar(r); this.props.add(s);
    };
    // 木栅栏：标出场地边界
    const n = 72, radius = ARENA_R + 1;
    const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(), this._toon('#e7bf88'), n*3);
    const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.074,.24), this._toon('#fff0be'), n);
    const m = new THREE.Matrix4();
    for (let i=0;i<n;i++) {
      const a = i*2*Math.PI/n, b = a+Math.PI/n;
      const x = radius*Math.cos(a), z = radius*Math.sin(a);
      m.makeRotationY(-a).scale(new THREE.Vector3(.186,.94,.185)).setPosition(x,.47,z);
      rails.setMatrixAt(i*3,m);
      caps.setMatrixAt(i,m.makeRotationY(-a).setPosition(x,.94,z));
      for (let j=0;j<2;j++) {
        m.makeRotationY(-b).scale(new THREE.Vector3(.083,.142,2*radius*Math.sin(Math.PI/n)));
        m.setPosition(radius*Math.cos(b),.32+j*.36,radius*Math.sin(b));
        rails.setMatrixAt(i*3+j+1,m);
      }
    }
    this.props.add(rails,caps);
    const { mill, blades } = windmill();
    mill.position.set(-10.6,0,-25.8);
    mill.scale.setScalar(.72);
    mill.rotation.y = .29;
    this.props.add(mill); addShadow(mill.position.x,mill.position.z,2.2);
    this.windmillHub = blades;
  }

  _post() {
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.225, 0.37, 0.965);
    composer.addPass(this.bloom);
    this.finalPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, beat: { value: 0 }, hurt: { value: 0 }, time: { value: 0 }, glitch: { value: 0 },
        cut: { value: 0 }, castAmount: { value: 0 }, castHue: { value: new THREE.Color() }, castCenter: { value: new THREE.Vector2() },
        perfect: { value: 1 }, motion: { value: 0 }, center: { value: new THREE.Vector2() }, aspect: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tDiffuse; uniform float beat, hurt, time, glitch; varying vec2 vUv;
        uniform float perfect, motion, aspect, castAmount, cut;
        uniform vec3 castHue; uniform vec2 castCenter;
        uniform vec2 center;
        float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
        void main() {
          vec2 uv = vUv; vec2 c = uv - 0.5;
          float band = step(0.97, h(floor(uv.y * 40.0) + floor(time * 12.0)));
          // 故障带留在屏幕外沿，避免换位或近身时横切脸部、弹道和星链。
          float fringe = smoothstep(.28,.53,length(c));
          uv.x += band * glitch * .016 * fringe * motion;
          float ca = hurt * 0.008 + beat * 0.0012 + glitch * 0.0012;
          vec3 col;
          col.r = texture2D(tDiffuse, uv + c * ca).r;
          col.g = texture2D(tDiffuse, uv).g;
          col.b = texture2D(tDiffuse, uv - c * ca).b;
          col = mix(col, col * vec3(1.05, 1.0, 0.9), 0.5);
          col *= 1.0 + beat * 0.045;
          float v = smoothstep(0.9, 0.28, length(c * vec2(1.0, 0.9)));
          col *= mix(0.7, 1.0, v);
          col = mix(col, col + vec3(0.35, 0.0, 0.08), hurt * 0.5 * (1.0 - v));
          // 完美踩拍从角色向外展开金青双弧。保留中心对比度，不移动镜头。
          if (perfect < 1. && motion > 0.) {
            vec2 radial = (vUv - center) * vec2(aspect, 1.);
            float d = length(radial);
            float radius = (.55+.48*aspect)*(1.-pow(1.-perfect,2.));
            float band = d - radius;
            float flare = exp(-abs(band)*17.) + .34*exp(-abs(band+.068)*65.);
            float shine = pow(abs(sin(atan(radial.y,radial.x)*13.+perfect)),24.);
            float env = motion*(1.-smoothstep(.18,1.,perfect));
            vec3 dye = mix(vec3(1.,.67,.21),vec3(.27,1.,.89),smoothstep(-.05,.06,band));
            col += dye * env * (.173*flare + .058*(1.-v) + .062*shine*flare);
          }
          if (castAmount > .001) {
            vec2 d = (vUv - castCenter) * vec2(aspect,1.);
            float r = length(d);
            float edge = smoothstep(.12,.79,r);
            // 施法点前景留白，径向星线和电影遮幅只出现在周边。
            float ray = pow(max(0.,sin(atan(d.y,d.x)*73.+2.*sin(atan(d.y,d.x)*17.))),22.);
            vec3 grade = mix(col, col*(.59+.66*castHue),.48+.5*edge);
            grade += castHue*(.075+.33*ray*edge*motion);
            col = mix(col,grade*(1.-.33*edge),castAmount);
            float frame = smoothstep(.5-.054*castAmount,.506-.054*castAmount,abs(c.y));
            col = mix(col,vec3(.017,.021,.066),.86*frame*castAmount);
          }
          // Brief high-contrast exposure under the colour slash. HUD stays in colour.
          if (cut > .001) {
            float luma = dot(col, vec3(.2126,.7152,.0722));
            float silver = .015 + .75*smoothstep(.17,.76,luma);
            col = mix(col,vec3(silver),cut);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    composer.addPass(this.finalPass);
    composer.addPass(new OutputPass());
    // The composer target has only level zero. Sample it explicitly in the
    // edge search. Keep a single return in ApplyFXAA on ANGLE/D3D11. Match
    // the whole early-out idiom or leave the upstream control flow intact.
    const earlyOut=/if \( ShouldSkipPixel\( luminance \) \) \{\s+return Sample\( tex2D, uv \);\s+\}([\s\S]*?)return Sample\( tex2D, uv \);/;
    const fragmentShader=FXAAShader.fragmentShader
      .replace('texture( tex2D, uv )','textureLod( tex2D, uv, 0.0 )')
      .replace(earlyOut,'if (!ShouldSkipPixel(luminance)) {$1} return Sample(tex2D, uv);');
    this.aa = new ShaderPass({...FXAAShader,fragmentShader});
    composer.addPass(this.aa);
    this.composer = composer;
  }

  // 一秒采样，降档快、恢复慢，剔除切页和暂停造成的长间隔。
  sampleFrame(dt) {
    if (dt <= 0 || dt > .5) return;
    this.frames++; this.frameTime += dt;
    if (this.frameTime < 1) return;
    this.fps = this.frames / this.frameTime;
    this.frames = this.frameTime = 0;
    this.fast = this.fps > 56 ? this.fast + 1 : 0;
    const next = this.fps < 47 ? Math.min(2, this.quality + 1)
      : this.fast >= 6 ? Math.max(0, this.quality - 1) : this.quality;
    if (next === this.quality) return;
    this.quality = next; this.fast = 0;
    this.foes.quality = this.art.quality = next;
    this.grass.count = [18400, 12500, 7900][next];
    this.bloom.enabled = next < 2;
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio, 2) * [1, .83, .68][this.quality];
    if (this.renderer.getPixelRatio() !== ratio) {
      this.renderer.setPixelRatio(ratio);
      this.composer.setPixelRatio(ratio);
    }
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.finalPass.uniforms.aspect.value = w / h;
    this.aa.uniforms.resolution.value.set(1/(w*ratio),1/(h*ratio));
    this.aa.enabled = ratio < 1.6;
    this.camera.aspect = w / h;
    // 竖屏时拉远一点
    this.camera.fov = w / h < 1 ? 50 : 34;
    this.camera.updateProjectionMatrix();
    this.w = w; this.h = h;
  }

  // t: 秒；fx: { beat 0-1 节拍脉冲, restore, player:{x,z}, hurt, glitch, follow:{x,z} }
  update(dt, t, fx) {
    const u = this.uniforms;
    u.time.value = t; u.beat.value = fx.beat; u.restore.value = fx.restore;
    const a = (fx.beatFloat || 0) * Math.PI / 2;
    const motion = fx.motion ?? 1;
    u.barWave.value.set(Math.cos(a), Math.sin(a)).multiplyScalar(motion);
    this.fill.intensity = 1.7 + .15 * u.barWave.value.x + .32 * fx.beat;
    u.player.value.set(fx.player.x, fx.player.z);
    // 镜头跟随
    const fx2 = fx.follow || fx.player;
    this.camTarget.x += (fx2.x - this.camTarget.x) * Math.min(1, dt * 5);
    this.camTarget.z += (fx2.z - this.camTarget.z) * Math.min(1, dt * 5);
    u.camTarget.value.set(this.camTarget.x, this.camTarget.z);
    this.shake = Math.max(0, this.shake - dt * 3);
    const cast = this.art.cast;
    const strength = cast ? THREE.MathUtils.smoothstep(cast.t,0,.098) * (1-THREE.MathUtils.smoothstep(cast.t,.205,.86)) : 0;
    const amount = this.art.motion.matches ? 0 : motion;
    const sx = (Math.random() - .5)*this.shake*amount, sz = (Math.random() - .5)*this.shake*amount;
    const zoom = 1 - fx.beat*.008 - strength*amount*(cast?.perfect ? .146 : .108);
    this.camera.position.set(this.camTarget.x + this.camOffset.x * zoom + sx, this.camOffset.y * zoom, this.camTarget.z + this.camOffset.z * zoom + sz);
    this.camera.lookAt(this.camTarget.x + sx * 0.5, 0, this.camTarget.z + sz * 0.5);
    this.camera.updateMatrixWorld();

    const post = this.finalPass.uniforms;
    post.castAmount.value = strength * (this.art.motion.matches ? .33 : 1);
    if (cast) {
      post.castHue.value.setHex({whale:0x4ddfff,claude:0xff9741,gpt:0xb67dff,gemini:0x71aeff}[cast.id]);
      const center = this.project(cast.x, 1.35, cast.z);
      post.castCenter.value.set(center.x / this.w, 1 - center.y / this.h);
    }
    if (fx.perfects > this.perfects) {
      this.lastPerfect = fx.beatFloat;
      const center = this.project(fx.player.x, .69, fx.player.z);
      post.center.value.set(center.x / this.w, 1 - center.y / this.h);
    }
    this.perfects = fx.perfects || 0;
    post.perfect.value = THREE.MathUtils.clamp(((fx.beatFloat || 0) - this.lastPerfect) / .79, 0, 1);
    post.motion.value = motion;

    this.windmillHub.rotation.z -= dt * (0.5 + fx.beat * 1.5);

    this.bloom.strength = 0.152 + fx.beat * 0.134;
    this.finalPass.uniforms.beat.value = fx.beat;
    this.finalPass.uniforms.hurt.value = fx.hurt;
    this.finalPass.uniforms.time.value = t;
    this.finalPass.uniforms.glitch.value = fx.glitch || 0;
  }

  render() { this.composer.render(); }

  // 世界坐标 → 屏幕像素
  project(x, y, z, out = { x: 0, y: 0 }) {
    const v = this._v || (this._v = new THREE.Vector3());
    v.set(x, y, z).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * this.w; out.y = (-v.y * 0.5 + 0.5) * this.h;
    return out;
  }
}
