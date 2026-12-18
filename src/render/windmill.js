import * as T from 'three';
import { Sculpt, enamel, joint } from './dolls/sculpt.js';

// 塔身和风叶分别合批，风叶在自己的支架上转动。
export function windmill() {
  const s = new Sculpt(), mill = new T.Group();
  const timber = '#995039', brick = '#ca5831', cream = '#ffefd0';
  s.add(mill,new T.CylinderGeometry(1.45,2.28,6.7,20),cream,[0,3.35,0]);
  for (let i=0;i<4;i++) {
    const radius = 2.1 - .45*i;
    s.add(mill,new T.CylinderGeometry(radius-.63,radius,.788,20), i%2 ? '#dc6741' : brick,[0,6.955+i*.613,0]);
  }
  s.oval(mill,'#f1ad3e',[0,9.2,0],[.161,.25,.161]);
  for (const y of [.36,2.48,5.1,6.6]) {
    const radius = 2.36-y*.124;
    s.add(mill,new T.CylinderGeometry(radius,radius,.153,20),timber,[0,y,0]);
  }
  for (let i=0;i<6;i++) {
    const wall = joint(mill,'窗');
    wall.fixed = true;
    wall.rotation.y = Math.PI*i/3;
    s.box(wall,timber,[0,3.69,1.8],[.894,1.38,.18]);
    s.box(wall,'#6dabc0',[0,3.69,1.9],[.745,1.23,.09]);
    s.box(wall,cream,[0,3.69,1.95],[.071,1.23,.03]);
    s.box(wall,cream,[0,3.82,1.96],[.79,.066,.03]);
    s.box(wall,timber,[0,2.94,1.98],[1.168,.146,.3]);
    for (const dir of [-1,1]) s.box(wall,'#358880',[dir*.683,3.69,1.788],[.358,1.27,.17],[0,.46*dir,0]);
    for (let j=0;j<5;j++) s.oval(wall, j%2 ? '#629845':'#ffc447',[(j-2)*.247,3.059,2.116],[.16,.131,.14]);
  }
  s.box(mill,timber,[0,1,2.132],[1.23,2,.17]);
  s.box(mill,'#407c80',[0,1,2.229],[1.026,1.925,.1]);
  s.oval(mill,'#ffcb5a',[.316,1,2.334],[.083,.083,.079]);
  const blades = joint(mill,'风轮',0,6.22,2.21);
  for (let j=0;j<4;j++) {
    const wing = joint(blades,'帆');
    wing.fixed = true;
    wing.rotation.z = Math.PI*j*.5;
    s.box(wing,cream,[-.4,2.81,0],[1.018,3.25,.083]);
    for (let i=0;i<6;i++) s.box(wing,timber,[-.4,1.223+.642*i,.067],[1.105,.071,.071]);
    for (let i=0;i<3;i++) s.box(wing,timber,[-.92+.514*i,2.784,.067],[.068,3.28,.067]);
    s.box(wing,timber,[.112,2.257,.084],[.164,4.545,.135]);
  }
  s.oval(blades,timber,[0,0,.195],[.47,.47,.246]);
  s.oval(blades,'#fcbd63',[0,0,.372],[.268,.268,.174]);
  const uniforms = {flash:{value:0},edge:{value:.023}};
  s.finish(mill,enamel(false,uniforms),enamel(true,uniforms));
  return { mill, blades };
}

