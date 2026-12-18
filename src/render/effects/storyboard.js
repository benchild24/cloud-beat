// The frame and the cut share the exact same projected ground rectangle.
// Composite after the scene grade but below the dial and player feedback.
const { sin, cos, min, max, abs } = Math;
const clamp = x => min(1,max(0,x));
function line(c, color, width) {
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}

function frame(c,world,f) {
  const {x,z,half:h,t,dur}=f;
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>world.project(x+dx*h,.1,z+dz*h));
  const alpha = clamp(t*9);
  c.save();
  c.globalAlpha = alpha;
  // Film perforations move up to the cut. A tail leader runs out on the top rail.
  for (let i=0;i<4;i++) {
    const a=corners[i], b=corners[(i+1)%4];
    const len=Math.hypot(b.x-a.x,b.y-a.y);
    c.save(); c.translate(a.x,a.y); c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    c.fillStyle='#14162ad9'; c.fillRect(-4,-5,len+8,11);
    c.fillStyle='#ffe2a6';
    for(let u=9+(t*22)%15;u<len-9;u+=15) c.fillRect(u,-2,7,4);
    c.fillStyle='#fff6dc'; c.fillRect(0,6,len,1);
    c.fillStyle='#ff8844'; c.fillRect(0,-6,len,1.7);
    c.fillStyle='#fff2c5'; c.fillRect(-7,-8,30,3); c.fillRect(len-23,-8,30,3);
    if (!i) {
      c.fillStyle='#ff883a'; c.fillRect(0,8,len*(1-t/dur),3);
      c.translate(16,19);
      c.fillStyle='#13182eee'; c.beginPath();c.roundRect(0,0,116,25,4);c.fill();
      c.fillStyle=dur-t<.62?'#ff8860':'#ffe894';
      c.fillRect(9,6,4,13); c.fillRect(16,6,4,13);
      c.font='bold 13px monospace'; c.textBaseline='middle';
      const count=Math.ceil((dur-t)*24);
      c.fillText('CUT  '+String(Math.floor(count/24)).padStart(2,'0')+':'+String(count%24).padStart(2,'0'),27,13);
    }
    c.restore();
  }
  c.restore();
}

function slash(c,world,s,still) {
  const {x,z,ang,half,t,dur}=s, u=clamp(t/dur);
  // Intersect the strike line with both edges of the square, even at 45°.
  const r=half/max(abs(cos(ang)),abs(sin(ang))), dx=cos(ang)*r, dz=sin(ang)*r;
  const a=world.project(x-dx,.7,z-dz), b=world.project(x+dx,.7,z+dz);
  const l=Math.hypot(b.x-a.x,b.y-a.y);
  const k=min(1.25,max(.65,l/690)), power=1-u*u;
  c.save(); c.translate((a.x+b.x)/2,(a.y+b.y)/2);
  c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
  c.globalAlpha=clamp((1-u)*2.1);
  // A single tapered stroke with an ink shadow and a hot cutting edge.
  const stroke=(length,w,y,color)=>{
    c.beginPath(); c.moveTo(-length,y);
    c.quadraticCurveTo(-.16*length,y-w*1.36,length,y);
    c.quadraticCurveTo(.12*length,y+w*.67,-length,y);
    c.fillStyle=color; c.fill();
  };
  const width=(still?12:34*power)*k;
  stroke(.59*l,width*1.4,5*k,'#0b1328eb');
  stroke(.65*l,width,-3*k,'#f3422a');
  c.shadowBlur=still ? 0 : 21*k; c.shadowColor='#ff6428';
  stroke(.63*l,width*.72,0,'#ffbb42');
  stroke(.68*l,width*.45,0,'#fffdf3');
  c.shadowBlur=0;
  for(let i=0;i<9;i++){
    const side=i%2?1:-1, length=l*(.08+.21*(i*.618%1));
    c.save(); c.translate(l*((i*.38%1)-.5)+l*.114*u,0);
    stroke(length,k*(1+i%3),side*k*(15+(i%4)*8+u*32),i%3?'#fff5cb':'#411833');
    c.restore();
  }
  if(!still) {
    const focus=l*(clamp(u*3)-.5);
    c.save();c.translate(focus,0);c.rotate(-.24);
    c.shadowBlur=16; c.shadowColor='#ff7b28';
    stroke(139*k*power,9*k,0,'white'); c.rotate(Math.PI/2);
    stroke(97*k*power,6*k,0,'white');
    c.restore();
  }
  // Torn corners tumbling away from the seam. Deterministic trajectories
  // advance only with the slash, including the hit stop.
  for(let i=0;i<(still?12:52);i++){
    const side=i%2?1:-1, seed=(i*.7548777)%1, curl=(i*.414214)%1;
    const drift=still?.26:Math.sqrt(u);
    const y=side*(15+drift*(36+curl*162))*k;
    c.save();
    c.translate(l*(seed-.5)+drift*sin(i*18)*62*k,y);
    c.rotate(i*4+side*drift*(1+seed*4));
    const size=k*(5+curl*19)*power;
    c.scale(size,max(.09,abs(cos(i+drift*9)))*size);
    c.beginPath();c.moveTo(-1,-.42);c.lineTo(.27,-.67);c.lineTo(.82,.11);
    c.lineTo(.19,.04);c.lineTo(.08,.61);c.closePath();
    c.fillStyle=['#fff6d6','#252039','#ffc452','#fffefa'][i%4]; c.fill();
    line(c,'#321533a8',.07);
    c.restore();
  }
  c.restore();
}

export class Storyboard {
  constructor(canvas) { this.canvas=canvas; }
  draw(game,still) {
    const {world,frames,slashes}=game;
    const active=game.state==='combat' && (slashes.length || frames.some(f=>f.cut));
    const canvas=this.canvas;
    const hit=active && slashes.at(-1);
    const center=hit && world.project(hit.x,0,hit.z);
    const inView=center && center.x>0 && center.x<world.w && center.y>0 && center.y<world.h;
    world.finalPass.uniforms.cut.value=inView && !still
      ? clamp(1-(hit.t-.044)/.105)*game.save.data.settings.pulse : 0;
    canvas.hidden=!active;
    if(!active)return;
    const scale=min(devicePixelRatio,1.5);
    const w=Math.round(world.w*scale),h=Math.round(world.h*scale);
    if(canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
    const c=canvas.getContext('2d');
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,world.w,world.h);
    for(const f of frames) if(f.cut)frame(c,world,f);
    for(const s of slashes)slash(c,world,s,still);
  }
}
