// Rebuild with Node, sharp and @napi-rs/canvas. Run "node tools/promo/cover.cjs"
// for the full Blender render, or append --layout to reuse the render passes.
// Model attribution and terms (CC BY-NC-SA 4.0): public/models/NOTICE.md.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createCanvas,loadImage,Path2D} = require('@napi-rs/canvas');
const sharp = require('sharp');
const root = path.resolve(__dirname,'../..');
const work = path.join(__dirname,'work'), out = path.join(root,'docs/promo');
for (const d of [work,out]) fs.mkdirSync(d,{recursive:true});
const S = process.argv.includes('--draft') ? 1 : 2;
const W=1920,H=1080,TAU=Math.PI*2;
const sheet=createCanvas(S*W,S*H), c=sheet.getContext('2d');
c.scale(S,S);
c.lineCap=c.lineJoin='round';
c.imageSmoothingQuality='high';
const pi=Math.PI, rad=x=>x*pi/180;
function at(x,y,deg,scale,paint) {
  c.save();c.translate(x,y);c.rotate(rad(deg));c.scale(scale,scale);paint();c.restore();
}
function gradient(g,stops) {
  stops.forEach((stop,i)=>Array.isArray(stop)?g.addColorStop(...stop):g.addColorStop(i/(stops.length-1),stop));
  return g;
}
const vertical=(a,b,...stops)=>gradient(c.createLinearGradient(0,a,0,b),stops);
const radial=(x,y,r,...stops)=>gradient(c.createRadialGradient(x,y,0,x,y,r),stops);
function rect(x,y,w,h,f) { c.fillStyle=f;c.fillRect(x,y,w,h); }
function paint(fill,edge,width) {
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
  if(fill){c.fillStyle=fill;c.fill();}
}
function shape(d,fill,stroke,width) {
  const path=new Path2D(d);
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path);}
  if(fill){c.fillStyle=fill;c.fill(path);}
}
function round(x,y,w,h,r,fill,stroke,width) {
  c.beginPath();c.roundRect(x,y,w,h,r);paint(fill,stroke,width);
}
function oval(x,y,rx,ry,fill,stroke,width,angle=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,rad(angle),0,TAU);paint(fill,stroke,width);
}
function shadow(col,blur,x,y) {
  c.shadowColor=col;c.shadowBlur=blur*S;c.shadowOffsetX=x*S;c.shadowOffsetY=y*S;
}
const clearShadow=()=>shadow('#0000',0,0,0);
let seed=9382;
const random=()=>((seed=seed*16807%2147483647)/2147483647);
function glow(x,y,r,color) {
  rect(x-r,y-r,r*2,r*2,radial(x,y,r,color,color.slice(0,7)+'00'));
}
function gleam(x,y,r,angle=0,color='#fffde4') {
  at(x,y,angle,r/50,()=>{
    shape('M0 -60 Q4 -7 44 0 Q5 5 0 60 Q-5 6 -44 0 Q-5 -5 0 -60Z',color);
  });
}
function star(x,y,r,deg=0) {
  at(x,y,deg,r/50,()=>{
    const points=Array.from({length:10},(_,j)=>{
      const a=j*pi/5,d=j%2?24:50;return [d*Math.sin(a),-d*Math.cos(a)];
    });
    function starPath(dy,fill,edge,width){
      c.beginPath();for(const [u,v] of points)c.lineTo(u,v+dy);c.closePath();paint(fill,edge,width);
    }
    shadow('#9c562788',7,0,4);starPath(3,'#fa881f','#fff2bb',9);clearShadow();
    starPath(3,'#ef8119','#cc581b',4);starPath(0,'#ffd236','#ffdc55',4);
    for(let j=0;j<10;j++) {
      c.beginPath();c.moveTo(0,0);c.lineTo(...points[j]);c.lineTo(...points[(j+1)%10]);
      paint(['#ffde51','#fffbb1','#ffc127','#ffa018','#ffd335','#ffe267','#ffae25','#ffc749','#ffed79','#fffbc4'][j]);
    }
    gleam(-16,-16,10,-8,'#fff');
  });
}

function note(x,y,size,angle,pair=false,palette='honey') {
  const shades={
    honey:['#fffba5','#ffdb3b','#ff9b14','#d35717','#a94527'],
    rose:['#ffdaaf','#ff8e7a','#fc456c','#c52f61','#9d1957'],
    aqua:['#ecfffe','#68fff5','#20cbfb','#2778d9','#1952a6']
  }[palette];
  const d=pair
    ? 'M -36 -34 Q -36 -39 -30 -41 L 37 -56 Q 43 -57 43 -51 L 43 19 C 43 34 11 47 4 32 C -3 17 15 5 30 9 L 30 -30 L -23 -18 L -23 36 C -23 54 -55 61 -62 49 C -71 32 -47 20 -36 25 Z'
    : 'M -10 -52 Q -10 -58 -3 -55 C 6 -40 32 -38 36 -19 C 39 -8 33 5 21 9 Q 13 12 17 4 Q 27 -10 5 -18 L 5 32 C 5 53 -31 63 -41 48 C -52 31 -32 13 -10 18 Z';
  at(x,y,angle,size/112,()=>{
    if(pair)c.translate(9,0);
    shadow('#72402577',9,2,6);
    c.save();c.translate(0,3);shape(d,shades[4],'#fffef3',13);c.restore();clearShadow();
    c.save();c.translate(0,3);shape(d,shades[3],shades[4],5);c.restore();
    shape(d,vertical(-57,49,shades[0],shades[1],shades[2]),shades[3],3);
    shape(pair?'M-31 -34 L36 -49 M-55 38 Q-52 32 -43 32 M11 24 Q14 17 22 17':
      'M-4 -43 Q6 -34 16 -31 M-34 36 Q-31 29 -22 28','#0000','#ffffd6',4.5);
    gleam(pair?28:1,pair?-41:-20,9,-3,'#fff');
  });
}

function confetti() {
  const paints=['#ffd32d','#fc647e','#30deee','#fff8dd','#ff9754','#7b85ff'];
  for(let j=0;j<94;j++){
    const x=random()*W,y=random()*H;
    if(x>282&&x<1634&&y<235)continue;
    if((x>545&&x<660&&y<365)||(x>1390&&x<1580&&y<495)||(x>620&&x<1060&&y>921)) continue;
    const col=paints[j%paints.length];
    at(x,y,random()*186,.32+random()*.72,()=>{
      if(j%3===0)gleam(0,0,18,2,'#fffbe0');
      else if(j%3===1)shape('M-5 -16 L6 -14 Q1 -3 6 14 L-6 17 Q-11 1 -5 -16',col,'#ffffff88',2.1);
      else oval(0,0,4,11,col,'#fffcd7',1.7);
    });
  }
  // Large accents deliberately straddle only the expendable outer wings.
  note(139,177,159,-15,true);
  star(54,94,19,12);
  note(1768,164,168,17,false);
  star(1858,248,26,-5);
  note(1487,358,101,15,true,'rose');
  star(610,313,30,-13);
  note(107,516,97,-24,false,'rose');
  note(1831,442,99,21,true,'aqua');
  for(const [x,y,r,t] of [[273,90,19,10],[221,273,24,-12],[80,336,15,3],[1654,248,24,19],
    [1583,394,13,11],[1409,313,15,12],[955,302,28,16],[1015,267,10,9],[548,277,11,6],
    [1596,308,19,15],[1750,344,15,17],[63,627,15,17]]) {
    glow(x,y,r*2,'#fffac998');gleam(x,y,r,t);
  }
}

async function sky() {
  const bg=await sharp(path.join(root,'public/art/hill.webp')).resize(2112,1188,{fit:'cover'})
    .modulate({saturation:1.43,brightness:.98}).blur(1.25).png().toBuffer();
  c.drawImage(await loadImage(bg),-96,-35,2112,1188);
  rect(0,0,W,H,vertical(0,770,'#0060e6ce',[.36,'#00aeff71'],[.71,'#86f6ff12'],'#fffaca00'));
  rect(0,590,W,490,vertical(590,H,'#18b3b400','#16949920','#063f866b'));
  // Morning light behind the band, interrupted by broad fan-shaped rays.
  glow(901,481,727,'#fffde9d9');
  glow(1694,381,423,'#ffffd04d');
  at(892,598,0,1,()=>{
    for(let j=0;j<56;j++) {
      c.rotate(TAU/56);
      const b=12+random()*65,a=1070+260*random();
      c.beginPath();c.moveTo(0,0);c.lineTo(-b*.72,-a);c.lineTo(b,-a);c.closePath();
      paint(vertical(0,-a,'#ffffed00',j%3?'#f6ffff17':'#fffbdc42','#fff7d300'));
    }
  });
  // A rising stave curls around the two outside edges of the wide crop.
  for(const sign of [-1,1]){
    c.save();c.translate(sign<0?0:1920,sign<0?0:-82);c.scale(-sign,1);
    for(let i=0;i<5;i++){
      c.save();c.translate(0,i*19);
      c.beginPath();c.moveTo(-105,260);c.bezierCurveTo(115,732,381,578,687,531);
      if(i===2){shadow('#ffb824',24,0,0);paint(null,'#ffda43ad',22);clearShadow();}
      paint(null,i===2?'#fffde9':'#fffedfc7',i===2?5:3);c.restore();
    }
    c.restore();
  }
}

function dial() {
  // A foreshortened record. Tick groups, glints and the split at six
  // o'clock follow the beat indicator from src/render/note-track.js.
  const cx=950,cy=851,rx=894,ry=175;
  function arc(r,a,b,col,w,dy=0) {
    c.beginPath();c.ellipse(cx,cy+dy,rx*r,ry*r,0,a,b);paint(null,col,w);
  }
  shadow('#37faff',38,0,0);
  oval(cx,cy+17,rx+15,ry+5,'#203366','#3eeffc',9);
  oval(cx,cy,rx+15,ry+5,vertical(cy-ry,cy+ry,'#317db5cb','#13316eec','#2862b1f4'),'#edfffc',9);
  clearShadow();
  c.save();c.translate(cx,cy);c.scale(1,ry/rx);
  for(const [a,w,col] of [[-25,.07,'#56fff678'],[-18,.10,'#5cceff68'],[-8,.09,'#c4eaff46'],
    [4,.05,'#fddeab44'],[9,.06,'#e181ff50'],[23,.04,'#68d6ff77'],[51,.03,'#bcecff88']]) {
    for(const flip of [1,-1]){
      c.save();c.scale(flip,1);c.rotate(rad(a));c.beginPath();c.moveTo(0,0);c.arc(0,0,rx*.99,-w,w);c.closePath();paint(col);c.restore();
    }
  }
  c.restore();
  for(let i=1;i<24;i++)arc(.15+i*.034,0,TAU,i%4?'#8ffbff47':'#dcffff9b',i%4?1.15:3);
  for(const [x,y,r] of [[422,843,218],[852,982,279],[1180,789,180],[1490,941,207]]) {
    at(x,y,0,1,()=>{c.scale(1,.23);glow(0,0,r,'#080f40e0');});
  }
  const a=pi*.54,b=TAU+pi*.46;
  for(const [r,col,w,dy] of [[1,'#18376f',43,8],[1,'#78ffff',39,0],[1,'#1069a2',28,0],
    [1,'#24457d',20,0],[.962,'#ffffffdd',4,0],[1.061,'#ffffe9',6,0],[1.11,'#c3fffc',3,0]]) arc(r,a,b,col,w,dy);
  for(let j=0;j<100;j++){
    const t=j*TAU/100, big=j%4===0;
    if(Math.abs(t-pi/2)<.15)continue;
    const dx=rx*Math.cos(t),dy=ry*Math.sin(t),a=Math.atan2(ry*Math.cos(t),-rx*Math.sin(t));
    at(cx+dx,cy+dy,a*180/pi,1,()=>round(-3,big?-10:-5,6,big?20:10,3,big?'#ffdc66':'#abf8ff'));
  }
  for(const [x,y,r] of [[159,934,19],[253,967,14],[1646,956,18],[1750,917,11],[1813,875,13]]) {
    glow(x,y,r*3.8,'#6affffe0');oval(x,y,r,r,'#fffddf','#6decff',8);
  }
}

function finale() {
  // Trails break the rim of the disc and rise through the foreground.
  c.save();
  for(const sign of [1,-1]) {
    c.save();
    if(sign<0){c.translate(W,0);c.scale(-1,1);}
    for(const [amount,width,col] of [[39,3,'#faffb2'],[16,10,'#1ff3ff99'],[15,4,'#efffff'],[0,2,'#eefff9']]){
      c.save();c.translate(0,amount);
      c.beginPath();c.moveTo(-102,609);c.bezierCurveTo(-13,856,79,956,559,1009);
      shadow('#2fe2ff',15,0,0);paint(null,col,width);c.restore();
    }
    c.restore();
  }
  c.restore();
  for(const [x,y,r] of [[193,916,83],[1709,929,78],[1192,938,100],[105,772,49],[1770,786,47],
                          [47,834,31],[507,1007,41],[1024,1028,21],[1252,842,26]]){
    glow(x,y,r,'#6ffeffad');
  }
  // Active stars, notes and the little bubbles from the rice-ball special.
  star(136,812,62,-14);star(224,756,20,18);
  note(1787,820,120,14,false);
  note(1237,919,98,-16,true);
  star(298,949,30,11);
  for(const [x,y,r,t] of [
    [36,769,18,-4],[199,875,22,7],[247,930,20,14],[381,932,14,-15],
    [1210,851,14,4],[1154,952,28,7],[1279,973,15,3],[1701,891,34,7],
    [1857,765,22,4],[1773,925,15,6],[1601,898,11,8],[1051,975,11,3],
    [530,697,15,7],[588,738,8,1],[1040,658,14,-2],[1092,696,7,7],
    [1400,529,10,7],[374,360,10,5],[765,372,10,5],[318,209,12,-4],
    [695,87,11,9],[859,206,12,-9],[1531,112,10,11]
  ]){
    glow(x,y,r*2.2,'#faffd7a0');gleam(x,y,r,t,'#fffdfa');
  }
  for(const [x,y,r] of [[101,688,20],[151,641,9],[70,718,7],[297,761,10],[490,751,11],
    [532,789,6],[564,761,18],[607,802,8],[1058,867,14],[1110,903,9],[1281,851,8],
    [1843,638,22],[1825,690,10],[1896,589,8],[1716,495,8],[97,397,9]]){
    oval(x,y,r,r,radial(x-r*.35,y-r*.48,1.51*r,'#e6ffff83','#78d9ff33','#4e96f399','#a5ffffea'),'#ecfffee6',1.7);
    oval(x-.34*r,y-.54*r,.33*r,.15*r,'#fff',null,0,-28);
  }
}

async function figure(id,x,y,scale,deg,edge) {
  const meta=JSON.parse(fs.readFileSync(path.join(work,id+'.json')));
  const size=Math.round(meta.span*scale),pixels=size*S;
  const src=path.join(work,id+'.png');
  const data=await sharp(src).resize(pixels).modulate({saturation:1.1}).png().toBuffer();
  const picture=await loadImage(data);
  // Draw a white keyline on the actual alpha silhouette, including the curls.
  const silhouette=createCanvas(pixels,pixels), m=silhouette.getContext('2d');
  m.drawImage(picture,0,0);m.globalCompositeOperation='source-in';m.fillStyle='#fffbed';m.fillRect(0,0,pixels,pixels);
  const sticker=createCanvas(pixels,pixels), s=sticker.getContext('2d');
  for(let i=0;i<28;i++){
    const a=i*TAU/28;
    s.drawImage(silhouette,Math.round(edge*S*Math.cos(a)),Math.round(edge*S*Math.sin(a)));
  }
  s.drawImage(picture,0,0);
  at(x,y,deg,1,()=>{
    shadow('#16317396',16,3,11);
    c.drawImage(sticker,-size/2-scale*meta.eye[0],-size/2+scale*(meta.eye[1]-meta.center[1]),size,size);
  });
}

function type(text,font,x,y,w,h,fill,edge,sw=0) {
  c.save();c.font=font;c.textAlign='left';c.textBaseline='alphabetic';
  const z=c.measureText(text);
  const full=z.actualBoundingBoxLeft+z.actualBoundingBoxRight;
  const tall=z.actualBoundingBoxAscent+z.actualBoundingBoxDescent;
  c.translate(x,y);c.scale(w/full,h/tall);
  const ox=z.actualBoundingBoxLeft-full/2,oy=z.actualBoundingBoxAscent-tall/2;
  if(edge){c.strokeStyle=edge;c.lineWidth=sw*full/w;c.strokeText(text,ox,oy);}
  if(fill){c.fillStyle=fill;c.fillText(text,ox,oy);}
  c.restore();
}
const cn='700 160px "Microsoft YaHei"',en='900 160px "Arial"',rounded='900 120px "Arial Rounded MT Bold"';
function heading(){
  const letters=[
    ['四',117,121,-5,11],['大',126,137,-3,0],['AI',160,133,-2,-4],['娘',126,133,-4,-1],
    ['守',102,109,-2,3],['护',102,110,-2,2],['云',101,99,0,3],['端',103,112,0,5],
    ['小',99,104,2,9],['镇',104,112,2,12],['!',41,123,9,12]
  ];
  const gap=10, span=letters.reduce((n,l)=>n+l[1],0)+gap*(letters.length-1)+14;
  const left=(W-span)/2;
  let x=left;
  for(const [i,l] of letters.entries()){
    if(i===4)x+=14;
    l.push(x+l[1]/2);x+=l[1]+gap;
  }
  function layer(dy,colour,stroke,sw,final=false) {
    for(const [i,[letter,w,h,rot,delta,cx]] of letters.entries()){
      const cy=158+delta;
      at(cx,cy+dy,rot,1,()=>{
        c.transform(1,0,-.10,1,0,0);
        const gold=i<4||i===10;
        const f=letter==='AI'||letter==='!'?en:cn;
        const fill=final?(gold?vertical(-80,80,'#fffed4','#ffed63','#ffc328','#ff9819'):
          vertical(-70,70,'#ffffff','#fffef1','#cefffb','#71e5ff')):colour;
        type(letter,f,0,0,w,h,fill,final?fill:stroke,final?(i<4?2.2:.45):sw);
      });
    }
  }
  layer(12,'#12499d','#12499d',42);
  layer(3,'#fffff2','#fffff2',40);
  layer(8,'#092556','#092556',26);
  layer(0,'#132b62','#132b62',25);
  layer(0,'#0a3a78','#0a3a78',15);
  layer(3,'#1d669d','#1d669d',.5);
  layer(0,null,null,0,true);
  // The title of the game is kept separate from the larger video hook.
  at(960,37,0,1,()=>{
    for(const sign of [-1,1]) {
      c.save();c.scale(sign,1);
      shape('M241 -3 Q306 -3 371 0 Q306 3 241 3Z','#fffbd2');
      gleam(230,0,11,0,'#ffe264');c.restore();
    }
    type('云端小镇·节拍守护',cn,0,0,417,43,'#fffdf0','#0c387a',9.7);
  });
}
const tags={
  claude:['Claude','#ff9446','#e34920','#852437',202,43],
  whale:['DeepSeek','#409eff','#1257cd','#142b72',284,55],
  gpt:['GPT','#36cdae','#00887e','#114360',123,42],
  gemini:['Gemini','#a480ff','#6740cd','#332070',203,43]
};
function label(key,x,y,angle) {
  const [name,top,bottom,base,w,h]=tags[key];
  at(x,y,angle,1,()=>{
    const hh=key==='whale'?43:36;
    const ribbon='M'+(-w/2-7)+' '+(-hh)+' H'+(w/2+7)+' Q'+(w/2+18)+' '+(-hh)+' '+(w/2+23)+' '+(-hh+10)+
      ' L'+(w/2+36)+' -6 Q'+(w/2+39)+' 0 '+(w/2+36)+' 6 L'+(w/2+23)+' '+(hh-10)+' Q'+(w/2+18)+' '+hh+' '+(w/2+7)+' '+hh+
      ' H'+(-w/2-7)+' Q'+(-w/2-18)+' '+hh+' '+(-w/2-23)+' '+(hh-10)+' L'+(-w/2-36)+' 6 Q'+(-w/2-39)+' 0 '+(-w/2-36)+' -6 L'+(-w/2-23)+' '+(-hh+10)+' Q'+(-w/2-18)+' '+(-hh)+' '+(-w/2-7)+' '+(-hh)+'Z';
    c.save();c.translate(0,4);shadow('#17336292',9,0,7);shape(ribbon,base,'#fffef2',13);c.restore();
    shape(ribbon,vertical(-hh,hh,top,bottom),base,6);
    c.save();c.scale(.978,.88);shape(ribbon,null,'#ffffff69',2);c.restore();
    for(const k of [-1,1])gleam(k*(w/2+18),0,8,0,'#ffef9c');
    type(name,rounded,0,2,w,h,base,base,3.8);
    type(name,rounded,0,-1,w,h,'#fffef9','#ffffff',.7);
  });
}

async function cover(){
  if(!process.argv.includes('--layout')){
    await sharp(path.join(root,'src/render/effects/onigiri.svg'),{density:260}).png().toFile(path.join(work,'rice.png'));
    const blender=process.env.BLENDER||path.join(root,'.tools/blender-4.5.9-windows-x64/blender.exe');
    execFileSync(blender,['-b','--factory-startup','--python-exit-code','1','-P',path.join(__dirname,'render.py')],{stdio:'inherit'});
  }
  await sky();
  dial();
  confetti();
  await figure('gpt',1187,524,242,0,5);
  await figure('claude',463,548,283,-2,6);
  await figure('gemini',1492,679,273,2,6);
  await figure('whale',845,631,358,-5,7);
  heading();
  finale();
  label('claude',435,870,-5);
  label('gpt',1192,799,2);
  label('gemini',1483,977,4);
  label('whale',832,999,-2);
  // The full-size master and both previews use the same sRGB raster.
  // Keep truecolour for the irises and skies. Rounding each 8-bit channel
  // to the nearest multiple of three changes it by at most one level.
  const master=await sharp(sheet.toBuffer('image/png')).resize(W,H).removeAlpha().raw().toBuffer();
  for(let i=0;i<master.length;i++)master[i]=3*Math.round(master[i]/3);
  const png={compressionLevel:9,adaptiveFiltering:true};
  for(const [id,left,width] of [['16x9',0,1920],['4x3',240,1440]]){
    const file=path.join(out,'cover-'+id);
    const pic=sharp(master,{raw:{width:W,height:H,channels:3}}).extract({width,height:H,left,top:0});
    await pic.clone().png(png).toFile(file+'.png');
    await pic.clone().resize(480).png(png).toFile(file+'-480.png');
  }
}
cover().catch(e=>{console.error(e);process.exitCode=1;});
