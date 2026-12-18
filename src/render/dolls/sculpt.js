// 以手办的关节为单位合并几何，转动的是关节，服装上的小配件随对应关节运动。
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const vec = (a) => new T.Vector3(...a);
const TAU = Math.PI * 2;
export const sides = [-1, 1];

export function joint(parent, name, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// 环形截面构造曲面。两端可收成尖角，也可以是开口的衣摆。
function surface(rows, cols, point) {
  const xyz = [], tri = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j < cols; j++) {
      xyz.push(...point(i / rows, j * TAU / cols));
      if (i < rows) {
        const a = i * cols + j, b = i * cols + (j + 1) % cols;
        tri.push(a, b, a + cols, b, b + cols, a + cols);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(tri);
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.computeVertexNormals();
  return g;
}

export class Sculpt {
  constructor(lite=false) { this.lite=lite; }
  // 追加一个静态部件。颜色保存在顶点上，包含渐变色发梢和织物暗部。
  add(node, g, color, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const { position } = g.attributes;
    const rgb = new Float32Array(position.count * 3);
    const col = new T.Color();
    for (let i = 0; i < position.count; i++) {
      col.set(typeof color === 'function' ? color(position.getX(i), position.getY(i), position.getZ(i), i) : color);
      col.toArray(rgb, i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    g.deleteAttribute('uv');
    if(!g.attributes.silk)g.setAttribute('silk',new T.BufferAttribute(new Float32Array(position.count*3),3));
    if (!g.index) g.setIndex(Array.from({ length: position.count }, (_, i) => i));
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
    g.translate(...pos);
    // 同一活动关节下的静态装饰一并烘焙。
    if (node.fixed) {
      node.updateMatrix();
      g.applyMatrix4(node.matrix);
      node = node.parent;
    }
    (node.parts ??= []).push(g);
  }

  oval(node, c, pos, radii, rot, n = 12) {
    if(this.lite)n=n>20?12:n>=16?8:6;
    const g = new T.SphereGeometry(1, n, Math.max(this.lite?4:6, n * .65 | 0)).scale(...radii);
    this.add(node, g, c, pos, rot);
  }

  box(node, c, pos, size, rot) {
    this.add(node, new T.BoxGeometry(...size), c, pos, rot);
  }

  // 控制点含位置和半径。沿中心线平行移动截面，避免发卷弯曲时翻面。
  strand(node, color, path, depth = 1, segments = 16, widthAxis = [1, 0, 0]) {
    const curve = new T.CatmullRomCurve3(path.map(p => vec(p.slice(0, 3))), false, 'catmullrom');
    const direction = vec(widthAxis);
    const normal = new T.Vector3();
    let center, radius;
    if(this.lite)segments=Math.max(3,Math.ceil(segments*.46));
    const cols = this.lite ? 6 : color?.silk ? 24 : 12;
    const g = surface(segments, cols, (t, a) => {
      if (a === 0) {
        center = curve.getPoint(t);
        const tangent = curve.getTangent(t);
        if (Math.abs(tangent.dot(direction)) > .999) direction.set(0, 1, 0);
        normal.crossVectors(tangent, direction).normalize();
        direction.crossVectors(normal, tangent).normalize();
        const d = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(d));
        const a0=path[Math.max(i-1,0)][3], b=path[i][3], c=path[i+1][3], e=path[Math.min(path.length-1,i+2)][3];
        const u=d-i;
        radius=Math.max(.00015,b+.5*u*(c-a0+u*(2*a0-5*b+4*c-e+u*(3*(b-c)+e-a0))));
      }
      return center.clone().addScaledVector(direction, Math.cos(a) * radius)
        .addScaledVector(normal, Math.sin(a) * radius * depth).toArray();
    });
    if(color?.silk) {
      const fiber=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for(let i=0;i<fiber.count;i++)fiber.setXYZ(i,Math.cos(TAU*i/cols),Math.floor(i/cols)/segments,color.silk);
      g.setAttribute('silk',fiber);
      this.add(node,g,(x,y,z,i)=>color(x,y,z,Math.floor(i/cols)/segments,Math.cos(TAU*i/cols),Math.sin(TAU*i/cols)));
    } else this.add(node,g,color);
  }

  // 半径轮廓由上至下，最外层轻微起褶。收口处增加波浪花边。
  skirt(node, color, profile, pleat, frill = 0, pos = [0, 0, 0]) {
    const g = surface(profile.length - 1, this.lite ? 36 : frill ? 192 : 96, (t, a) => {
      const [y, radius] = profile[Math.round(t * (profile.length - 1))];
      const r = radius * (1 + pleat * Math.cos(12 * a) + pleat * .38 * Math.cos(24 * a));
      return [Math.sin(a) * r, y + Math.cos(24 * a) * frill, Math.cos(a) * r * .82];
    });
    // 截面从上往下排列，外侧法线须朝外
    const index = g.index.array;
    for (let i = 0; i < index.length; i += 3) [index[i], index[i+1]] = [index[i+1], index[i]];
    g.computeVertexNormals();
    const shade=new T.Color('#603767'), dye=new T.Color();
    this.add(node,g,(x,y,z)=>{
      const t=Math.atan2(x,z/.82);
      const fold=(.5-.5*Math.cos(12*t))*(pleat>.02 ? .213 : .067);
      dye.set(typeof color==='function' ? color(x,y,z) : color);
      return dye.multiplyScalar(1.016-fold).lerp(shade,.074*fold);
    },pos);
  }

  star(node, color, pos, radius, count = 4, rot = 0) {
    const shape = new T.Shape();
    for (let i = 0; i < count * 2; i++) {
      const a = i * Math.PI / count, r = i % 2 ? radius * .43 : radius;
      shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
    }
    shape.closePath();
    const g = new T.ExtrudeGeometry(shape, { depth: radius * .12, bevelEnabled: !this.lite, bevelSize: radius * .07, bevelThickness: radius * .09, bevelSegments: 1 });
    this.add(node, g, color, pos, [0, 0, rot]);
  }

  finish(root, paint, ink) {
    root.traverse(part => {
      if (!part.parts) return;
      const geometry = mergeGeometries(part.parts);
      delete part.parts;
      part.add(new T.Mesh(geometry, paint), new T.Mesh(geometry, ink));
    });
  }
}

// 影色偏紫、发梢带暖色轮廓光。展台直接输出 sRGB，战场走合成器的线性色彩流程。
export function enamel(ink, uniform, face = false, crowd = false) {
  return new T.ShaderMaterial({
    uniforms: uniform, vertexColors: !face, side: ink ? T.BackSide : T.FrontSide,
    defines: { ...(crowd && { CROWD:1 }), ...(ink && { INK: 1 }), ...(face && { FACE: 1 }) },
    vertexShader: `
      varying vec3 N, pigment;
      varying vec2 faceUv;
      uniform float edge;
      #ifdef CROWD
        uniform highp sampler2D transforms;
        attribute float boneIndex;
        varying vec4 tint;
      #endif
      #ifndef FACE
        attribute vec3 silk;
        varying vec3 fiber,local;
      #endif
      void main() {
        N = normalize(normalMatrix * normal);
        #ifdef FACE
          faceUv = uv;
        #else
          pigment = color;
          fiber=silk;
          local=position;
        #endif
        vec3 p = position;
        #ifdef INK
          p += normal * edge;
        #endif
        #ifdef CROWD
          int q=int(boneIndex)*4+1;
          mat4 joint=mat4(texelFetch(transforms,ivec2(q,gl_InstanceID),0),
            texelFetch(transforms,ivec2(q+1,gl_InstanceID),0),
            texelFetch(transforms,ivec2(q+2,gl_InstanceID),0),
            texelFetch(transforms,ivec2(q+3,gl_InstanceID),0));
          mat3 axes=mat3(joint);
          vec3 dims=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
          N=normalize(normalMatrix*axes*(normal/max(vec3(.00000001),dims)));
          tint=texelFetch(transforms,ivec2(0,gl_InstanceID),0);
          p=(joint*vec4(p,1.)).xyz;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 N, pigment;
      varying vec2 faceUv;
      uniform float flash;
      #ifdef CROWD
        varying vec4 tint;
      #endif
      #ifndef FACE
        varying vec3 fiber,local;
      #endif
      uniform sampler2D portrait;
      void main() {
        vec3 n = normalize(N);
        float light = dot(n,normalize(vec3(-.43,.77,.55)));
        vec3 c;
        #ifdef FACE
          c = texture2D(portrait,faceUv).rgb;
          c *= mix(vec3(.93,.694,.707),vec3(1.),smoothstep(-.62,.09,light));
          c *= mix(vec3(.77,.422,.445),vec3(1.),smoothstep(.0,.24,n.z));
        #elif defined(INK)
          c = pigment * vec3(.18,.127,.21) + vec3(.021,.011,.037);
        #else
          float key = .39 * smoothstep(-.155,.00,light) + .45 * smoothstep(-.55,.95,light) + .16*smoothstep(.44,.6,light);
          c = pigment * mix(vec3(.49,.422,.65),vec3(1.112,1.054,.989),key);
          float rim = pow(max(0.,1.-n.z),3.) * smoothstep(-.5,.8,n.y - n.x);
          c += vec3(.39,.301,.227)*rim + vec3(.046,.061,.131)*pow(max(0.,1.-n.z),2.)*max(0.,n.x-n.y);
          float gloss = smoothstep(.945,.99,dot(n,normalize(vec3(-.32,.57,.81))));
          c += (.031 * gloss + .007 * key) * vec3(1.,.91,.82);
          if(fiber.z < -2.5) {
            c=1.14*pigment+vec3(.054,.115,.135)*gloss;
          }else if(fiber.z < -1.5) {
            float reflection = n.y-.24*n.x;
            float band = smoothstep(.33,.42,reflection)*(1.-smoothstep(.6,.69,reflection));
            c+=vec3(.105,.123,.19)*band+vec3(.083,.15,.19)*rim;
            c*=.964+.036*cos(local.y*125.);
          }else if(fiber.z < -.5) {
            c+=vec3(.65,.44,.115)*smoothstep(.89,.99,dot(n,normalize(vec3(-.36,.59,.765))));
          }
          if(fiber.z>.5) {
            float u=fiber.x, v=fiber.y;
            float fine=sin(66.*u+v*6.+1.7*sin(13.*u+2.*v));
            float ribbon=smoothstep(.225,.96,abs(u));
            c*=1.-.168*ribbon+.039*fine;
            float y=local.y+local.x*local.x*.19;
            float level=fiber.z<1.5?.57:fiber.z<2.5?-.456:fiber.z<3.5?-.87:-.267;
            float delta=y-level+.016*sin(18.*local.x)+.011*fine;
            float fleck=smoothstep(.1,.98,cos(11.*u+.59*sin(3.*local.x)));
            float band=1.-smoothstep(.004,.043+.041*fleck,abs(delta));
            float streak=1.-smoothstep(.0,.019,abs(u-.52-.19*v));
            float stroke=.131*(1.-ribbon)*band*(.09+1.38*fleck)+.037*streak*smoothstep(.22,.76,v);
            c+=stroke*vec3(.81,.866,1.)*smoothstep(-.3,.57,light);
            c*=1.-.113*(1.-smoothstep(.0,.02,abs(u+.679-.117*v)));
          }
        #endif
        #ifdef CROWD
          gl_FragColor = vec4(mix(c*tint.rgb,vec3(1.,.87,.76),tint.a),1.);
        #else
          gl_FragColor = vec4(mix(c,vec3(1.,.87,.76),flash),1.);
        #endif
        #include <colorspace_fragment>
      }`,
  });
}

