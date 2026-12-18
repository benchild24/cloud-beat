// Atlas for the sculpt bake and garment patterns, including the supplied
// CC BY-NC-SA 4.0 PekolandBBQ maid dress. UVs use glTF's top-left origin.
import { createRequire } from 'node:module';
import { iris } from './iris.mjs';
const sharp=createRequire(import.meta.url)('sharp');
export const tiles={
  0:[8,8,1520,760],1:[1544,8,1520,760],2:[32,862,832,1024],
  3:[956,832,512,512],4:[956,1380,512,512],11:[1544,788,1520,1140]
};
export const palettes={
  claude:{ink:'#552e36',gold:'#efb065',coat:'#aa462b',dark:'#532f3d',light:'#fff1d2',hem:'#eed7ad',accent:'#f37c37'},
  gpt:{ink:'#312746',gold:'#f2bd83',coat:'#6461a1',dark:'#342d59',light:'#fff6ef',hem:'#c8bce7',accent:'#56d3be'},
  gemini:{ink:'#211947',gold:'#ffcf71',coat:'#30377d',dark:'#251d53',light:'#eeedff',hem:'#9586f2',accent:'#77ebff'}
};
// Separate UV pattern for each cut. The embroidery follows the actual pleats.
function brocade(id){
  const p=palettes[id], artist=id==='claude', film=id==='gpt';
  const row=(count,draw)=>Array.from({length:count},(_,i)=>draw(i*1520/count,i)).join('');
  const sparkle=(x,y,r,c)=>`<path transform="translate(${x} ${y}) scale(${r})" fill="${c}" d="M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1"/>`;
  const bg=artist?p.coat:film?p.light:p.coat;
  return Buffer.from(`<svg width="1520" height="1140" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id="weave" x2="0" y2="1"><stop stop-color="${p.coat}"/><stop offset=".35" stop-color="${bg}"/>
   <stop offset=".8" stop-color="${artist?'#d46039':film?'#beb0e5':'#6453ce'}"/><stop offset="1" stop-color="${p.dark}"/></linearGradient>
   <pattern id="fold" width="95" height="1140" patternUnits="userSpaceOnUse"><path fill="${p.ink}" opacity=".13" d="M0 1140L47 260L26 1140Z"/><path fill="white" opacity=".13" d="M61 1140L47 260L90 1140Z"/></pattern>
  </defs>
  <path fill="url(#weave)" d="M0 0H1520V1140H0Z"/>
  <path fill="${artist?p.light:film?p.dark:'#e7edff'}" d="M0 0H1520V340H0Z"/>
  <path fill="${p.coat}" d="M350 0H610L760 320 910 0H1150V399H350Z"/>
  <path fill="${p.light}" d="M500 0H608L760 286 912 0H1020L760 344Z"/>
  <path stroke="${p.gold}" stroke-width="8" fill="none" d="M554 0L760 328 966 0"/>
  <path fill="${p.dark}" d="M0 320H1520V398H0Z"/>
  <path stroke="${p.gold}" stroke-width="7" d="M0 320H1520M0 390H1520"/>
  ${row(24,x=>`<circle cx="${x+31}" cy="356" r="6" fill="${p.gold}"/>`)}
  ${artist?`<path fill="#6a3940" d="M0 398H1520V1080H0Z"/><path fill="#e16c39" d="M0 398H659L531 950 0 990ZM1520 398H861L989 950 1520 990Z"/>
  ${row(24,x=>`<path stroke="#ffcd8b" opacity=".4" stroke-width="2" d="M${x} 403V975M${x+9} 403V975"/>`)}
  <path fill="#fff0ce" d="M0 940H1520V1140H0Z"/>
  ${row(32,x=>`<path stroke="#ac5137" stroke-width="4" fill="none" d="M${x} 988h39v65h-39Z"/>`)}`:
  film?`<path fill="#483a72" d="M0 846H1520V1080H0Z"/>
  ${row(16,(x,i)=>`<rect x="${x+3}" y="884" width="87" height="148" rx="6" fill="${i%2?'#7064ac':'#605494'}"/>${sparkle(x+46,958,28,i%2?p.gold:p.accent)}`)}
  ${row(64,x=>`<path fill="#fff0ce" d="M${x} 858h14v16h-14ZM${x} 1042h14v16h-14Z"/>`)}`:
  `${row(64,(x,i)=>sparkle(x,453+Math.abs(Math.sin(i*37))*413,4+i%8,i%3?p.light:p.accent))}
  ${row(8,x=>`<path stroke="#e5c6ff" stroke-width="3" fill="none" d="M${x} 774q95 376 190 0"/>${sparkle(x+95,962,29,p.gold)}`)}
  <path fill="#332966" d="M0 1036H1520V1140H0Z"/>`}
  <path fill="url(#fold)" d="M0 0H1520V1140H0Z"/>
  <path stroke="${p.gold}" stroke-width="9" d="M0 1081H1520M0 1107H1520"/>
  </svg>`);
}

// The head samples blank white on the left; the companion tile is the
// Blender high-to-low tangent normal bake. No illustrated face is included.
export async function atlas(src,id,lite) {
  const maps={1:'.tools/models-v4/'+id+'-face'+(lite?'-field':'')+'.png',
    3:iris(id,-1),4:iris(id,1)};
  if(id==='whale')maps[11]=src.images[11];
  else maps[11]=brocade(id);
  const layers=[];
  for(const [key,raw] of Object.entries(maps)){
    const [left,top,width,height]=tiles[key];
    const input=await sharp(raw).resize(width,height,{fit:'fill'}).removeAlpha()
      .extend({top:6,bottom:6,left:6,right:6,extendWith:'copy'}).png().toBuffer();
    layers.push({input,left:left-6,top:top-6});
  }
  const sheet=await sharp({create:{width:3072,height:2048,channels:3,background:'#ffffff'}}).composite(layers).png().toBuffer();
  // Baseline JPEG keeps the whole GLB portable, including file:// and Blender.
  return sharp(sheet).resize(lite?1536:3072).jpeg({quality:93,chromaSubsampling:'4:4:4',mozjpeg:true}).toBuffer();
}
