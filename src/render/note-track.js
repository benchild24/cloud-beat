// The record is painted in CSS pixels on a small, independent HUD canvas.
// Only the rim covers the playfield. The cutaway leaves the doll and its feet
// visible, even when the scene drops to a lower render resolution.
const TAU = 2 * Math.PI, R = 104, H = 60, lead = 2;
const W = 272, height = 208, pivot = 88;
const dyes = { whale: '#72eaff', claude: '#ffab79', gpt: '#77f7bf', gemini: '#cfadff' };
const ink = '#0a1932', pearl = '#fff8da';

// Even arc length matters on a foreshortened dial. A sixteenth note stays
// one tick away from its neighbour, including at the right-hand bend.
const path = [0], sweep = 2.43;
for (let i = 1; i <= 128; i++) {
  const a = sweep * (i - .5) / 128;
  path.push(path[i - 1] + Math.hypot(R * Math.cos(a), H * Math.sin(a)));
}
const angles = path.map((_, i) => {
  const d = path[128] * i / 128, j = Math.max(1, path.findIndex(x => x >= d));
  return sweep * (j - 1 + (d - path[j - 1]) / (path[j] - path[j - 1])) / 128;
});
function angle(progress) {
  const f = Math.min(128, Math.abs(progress) * 128), i = Math.min(127, Math.floor(f));
  return Math.PI / 2 - Math.sign(progress) * (angles[i] + (f - i) * (angles[i + 1] - angles[i]));
}

function brush(c, fill, edge, width) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke(); }
}
function dot(c, x, y, r, fill, stroke, width) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); brush(c, fill, stroke, width);
}
function arc(c, r, start, end, color, width, y = 0) {
  c.beginPath(); c.ellipse(0, y, R*r, H*r, 0, start, end); brush(c, null, color, width);
}
function star(c, x, y, r, fill) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8, d = i % 2 ? r * .39 : r;
    c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  c.closePath(); brush(c, fill);
}

function record(dye) {
  const disc = document.createElement('canvas');
  disc.width = W * 2; disc.height = height * 2;
  const c = disc.getContext('2d');
  c.setTransform(2, 0, 0, 2, W, pivot * 2);
  c.lineCap = 'round';
  const glaze = c.createLinearGradient(-76, -49, 52, 70);
  glaze.addColorStop(0, '#122546b3'); glaze.addColorStop(.56, '#17385885');
  glaze.addColorStop(.77, '#16384d99'); glaze.addColorStop(1, '#071638e8');
  c.beginPath(); c.ellipse(0, 0, R, H, 0, 0, TAU); brush(c, glaze);
  for (const r of [.48,.56,.64,.72,.79]) arc(c, r, 0, TAU, dye+'5a', 1);
  arc(c, .31, 0, TAU, dye+'73', 3);
  arc(c, .20, 0, TAU, pearl+'88', 1.5);
  // Raised, chamfered edge, with a recess at six o'clock.
  const lo = 1.77, hi = TAU + 1.37;
  arc(c, 1, lo, hi, '#0e172de6', 22, 4);
  arc(c, 1, lo, hi, ink, 23);
  arc(c, 1, lo, hi, dye, 19);
  const enamel = c.createLinearGradient(-73,-55,64,58);
  enamel.addColorStop(0,'#27365f'); enamel.addColorStop(.23,'#122541');
  enamel.addColorStop(.48,'#245172'); enamel.addColorStop(.8,'#142646');
  enamel.addColorStop(1,'#101e3b');
  arc(c, 1, lo, hi, enamel, 15);
  arc(c, 1, lo, hi, '#31516c', 2);
  arc(c, 1.14, .49, 1.32, '#fffde8cc', 1.8);
  arc(c, 1.14, 1.84, 2.63, '#fffde8cc', 1.8);
  arc(c, .84, 1.97, 2.46, '#fff6cb9e', 1.5);
  arc(c, .73, 2.25, 2.75, '#fff6cb70', 2);
  arc(c, .74, .35, .93, '#fff6cb77', 1.5);
  for (let i = 1; i <= 8; i++) {
    const a = angle(i / 8), m = i % 2 === 0;
    c.save(); c.translate(Math.cos(a)*R, Math.sin(a)*H);
    c.rotate(Math.atan2(R*Math.sin(a), H*Math.cos(a)));
    c.fillStyle = m ? '#b2dde6' : '#7198b5';
    c.fillRect(m ? -4 : -2.5, -1, m ? 8 : 5, 2);
    c.restore();
  }
  // The left half is the tonearm. Only the right half carries notes.
  arc(c, 1, 2.07, 3.39, dye, 3);
  for (let i = 0; i < 5; i++) {
    const a = 2.33 + i * .18;
    arc(c, 1, a, a + .035, pearl, 3);
  }
  c.beginPath(); c.moveTo(-102,-11); c.lineTo(-76,14); c.lineTo(-54,17);
  brush(c,null,ink,8); brush(c,null,'#cf904d',5); brush(c,null,pearl,2.5);
  dot(c,-102,-11,11,ink,dye,2); dot(c,-102,-11,8,'#ffce78');
  dot(c,-102,-11,6,ink); star(c,-102,-11,5,pearl);
  c.beginPath(); c.roundRect(-62,12,16,11,4); brush(c,dye,ink,2);
  c.fillStyle = pearl; c.fillRect(-59,14,8,2);
  // The back rim disappears under the sprite instead of crossing its dress.
  c.globalCompositeOperation = 'destination-out';
  c.scale(1, 1.46);
  const mask = c.createRadialGradient(0,-42,44,0,-42,74);
  mask.addColorStop(0,'#000'); mask.addColorStop(1,'#0000');
  c.fillStyle = mask; c.fillRect(-80,-60,160,106);
  return disc;
}

function note(c, x, y, gold, scale) {
  c.save(); c.translate(x,y); c.scale(scale,scale);
  const r = gold ? 15 : 12.5, rim = gold ? '#ffb715' : '#28e7ff';
  c.shadowColor = rim; c.shadowBlur = 13;
  dot(c,0,0,r+1,ink,ink,2);
  c.shadowBlur = 0;
  dot(c,0,0,r,rim,'#fffde8',1.8);
  dot(c,0,-1,r-3,gold ? '#ffed69' : '#edffff');
  if (gold) star(c,0,-.5,9,'#a45408');
  else {
    dot(c,-2,2,3.6,'#06678c');
    c.beginPath(); c.moveTo(.6,2); c.lineTo(.6,-6); c.lineTo(5,-4.2);
    brush(c,null,'#06678c',2.3);
  }
  dot(c,-r*.48,-r*.55,1.7,'white');
  c.restore();
}

function gate(c, label, state, flash, motion, ready) {
  const glow = [ready ? '#aeffff' : pearl,'#ffcf34','#fff','#989eae'][state];
  const shake = state === 3 ? Math.sin(flash*19)*3*flash*motion : 0;
  c.save(); c.translate(shake,H);
  c.shadowColor = glow; c.shadowBlur = ready ? 21 : flash*28;
  dot(c,0,0,20,ink,glow,3);
  c.shadowBlur = 0;
  dot(c,0,0,15,ready ? '#245364' : '#152747',ready ? '#fff' : '#8096b0',1.5);
  for (const side of [-1,1]) {
    if (ready) {
      c.beginPath(); c.moveTo(33*side,-8); c.lineTo(26*side,0); c.lineTo(33*side,8);
      brush(c,null,ink,6); brush(c,null,glow,3);
    }
    c.beginPath(); c.moveTo(23*side,-7); c.lineTo(16*side,0); c.lineTo(23*side,7);
    brush(c,null,ink,7); brush(c,null,glow,3.5);
  }
  c.beginPath(); c.moveTo(-8,-30); c.lineTo(0,-21); c.lineTo(8,-30); c.closePath();
  brush(c,glow,ink,2);
  if (flash > 0) {
    c.globalAlpha = Math.min(1, flash * 2.6);
    dot(c,0,0,14,glow);
    if (state === 3) {
      c.beginPath(); c.moveTo(-5,-5); c.lineTo(5,5); c.moveTo(-5,5); c.lineTo(5,-5);
      brush(c,null,ink,3);
    } else {
      c.beginPath(); c.moveTo(-7,0); c.lineTo(-2,5); c.lineTo(8,-6);
      brush(c,null,state === 1 ? '#79460e' : '#237f9a',4);
      for (const side of [-1,1]) star(c,side*(30+14*(1-flash)*motion),-13,6*flash,glow);
    }
    c.globalAlpha = 1;
  }
  c.beginPath(); c.roundRect(-25,19,50,22,7);
  brush(c,flash ? glow : ink,glow,1.6);
  c.fillStyle = flash ? ink : pearl; c.textAlign = 'center';
  c.font = 'bold 14px "Microsoft YaHei UI", sans-serif';
  c.fillText(label,0,35);
  c.restore();
}

export class BeatDial {
  constructor(canvas, strip) {
    this.canvas = canvas; this.strip = strip;
    this.ctx = canvas.getContext('2d');
    this.bar = strip.getContext('2d');
    canvas.width = W*2; canvas.height = height*2;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.reset();
  }
  reset() {
    this.seen = new WeakSet();
    this.until = -Infinity;
    this.canvas.hidden = this.strip.hidden = true;
  }
  draw(game, beat) {
    const {world, player:p, music, save, inputConfig} = game;
    const visible = game.state === 'combat' || game.state === 'arming';
    this.canvas.hidden = !visible;
    this.strip.hidden = !visible || !save.data.settings.beatStrip;
    if (!visible) return;
    const now = game.songNow(), horizon = music.beatDur * lead;
    const motion = this.motion.matches ? 0 : save.data.settings.pulse;
    const scale = Math.max(.78, Math.min(1.25, world.h/890, world.w/465));
    const foot = world.project(p.x,0,p.z);
    this.canvas.style.transform = `translate(${foot.x}px,${foot.y}px) scale(${scale})`;
    if (this.id !== game.charId) {
      this.id = game.charId;
      this.disc = record(dyes[this.id]);
    }
    const c = this.ctx, notes = game.chart.notes;
    let end = 0, next;
    for (const n of notes) {
      if (n.t - now > horizon) break;
      end++;
      if (!n.state) { next ??= n; continue; }
      if (n.t > now - .45 && !this.seen.has(n)) {
        this.seen.add(n);
        this.state = n.state; this.until = now + .178;
      }
    }
    c.setTransform(2,0,0,2,W,pivot*2);
    c.clearRect(-W/2,-pivot,W,height);
    c.lineCap = c.lineJoin = 'round';
    // Bounce the shell, never the timing target or the moving notes.
    const bounce = motion * Math.exp(-((beat%1+1)%1)*8);
    c.drawImage(this.disc,-W/2,-pivot-2*bounce,W,height+2*bounce);
    const flash = Math.min(1,Math.max(0,(this.until-now)/.178));
    const ready = next && Math.abs(next.t-now) <= game.beatWindows(next).perfect;
    gate(c,inputConfig.beatLabel,flash ? this.state : 0,flash,motion,ready);
    if (!this.strip.hidden) {
      this.bar.setTransform(2,0,0,2,0,0);
      this.bar.clearRect(0,0,320,38);
      this.bar.fillStyle = '#aac7db'; this.bar.fillRect(15,18,288,2);
      dot(this.bar,37,19,15,ink,pearl,2);
    }
    for (let i = end - 1; i >= 0; i--) {
      const n = notes[i];
      if (n.state) continue;
      const progress = (n.t-now)/horizon, a = angle(progress), gold = n.type === 'a';
      const size = Math.max(.73, 1 - .36*Math.abs(progress));
      c.globalAlpha = progress < 0 ? Math.max(.35,1+progress*4) : 1;
      arc(c,1,a-.155,a,gold ? '#ffd33b' : '#5fedff',4);
      note(c,R*Math.cos(a),H*Math.sin(a),gold,size);
      if (!this.strip.hidden) note(this.bar,37+progress*263,19,gold,.78);
    }
    c.globalAlpha = 1;
  }
}
