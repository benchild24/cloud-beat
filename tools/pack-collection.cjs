// 只在重新打包时需要 sharp。根据透明间隔分行，每行单独找列，预留采样边距。
const sharp=require('sharp');
const root=require('node:path').resolve(__dirname,'..');
const size=144;
async function split(name,nx=5,ny=4) {
  const file=root+'/docs/art/collection/'+name+'.png';
  const {data,info:{width:w,height:h}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const cuts=(n,cols,score)=>{
    const a=[0];
    for(let i=1;i<cols;i++){
      const ideal=n*i/cols, span=.184*n/cols;
      let best=Infinity, cut=0;
      for(let j=Math.floor(ideal-span);j<ideal+span;j++){
        const value=score(j)+Math.abs(j-ideal)*.12;
        if(value<best){best=value;cut=j;}
      }
      a.push(cut);
    }
    a.push(n);return a;
  };
  const alpha=(x,y)=>data[(y*w+x)*4+3];
  const ys=cuts(h,ny,y=>{let mass=0;for(let x=0;x<w;x++)mass+=(alpha(x,y)/255)**2;return mass;});
  const icons=[];
  for(let row=0;row<ny;row++){
    const from=ys[row],to=ys[row+1];
    const xs=cuts(w,nx,x=>{let mass=0;for(let y=from;y<to;y++)mass+=(alpha(x,y)/255)**3;return mass;});
    for(let col=0;col<nx;col++){
      const left=xs[col],right=xs[col+1];
      let l=right,r=0,u=to,b=0;
      for(let y=from;y<to;y++)for(let x=left;x<right;x++){
        if(alpha(x,y)<82)continue;
        l=Math.min(l,x);u=Math.min(u,y);r=Math.max(r,x);b=Math.max(b,y);
      }
      l=Math.max(left,l-3);u=Math.max(from,u-3);
      const width=Math.min(right,r+4)-l,height=Math.min(to,b+4)-u;
      if(width<74||height<74)throw Error('Empty cell in '+name+' '+row+' '+col);
      icons.push(await sharp(file).extract({left:l,top:u,width,height}).png().toBuffer());
    }
  }
  return icons;
}
(async()=>{
  const pieces=[];
  for(const key of ['input','circuits','studio','collect','supplies','magic'])pieces.push(...await split(key));
  for(const i of [18,19,0,1,2,3,4,5,8,17,9,12]){
    pieces.push(await sharp(root+'/public/art/inventory.webp').extract({left:i%8*112,top:Math.floor(i/8)*112,width:112,height:112}).png().toBuffer());
  }
  pieces.push(...await split('evolve',4,3));
  const {pictures,columns,rows}=await import('../src/render/collection.js');
  // quantum 沿用 circuits 原画，qcrypto 和双星系列追加在旧索引之后。
  for(const [id,svg] of Object.entries(require('./workbench-icons.cjs'))){
    const at=pictures.indexOf(id);
    if(at<0)throw Error('Unknown icon '+id);
    pieces[at]=svg;
  }
  pieces[pictures.indexOf('skill-whale')]=require('node:fs').readFileSync(root+'/src/render/effects/onigiri.svg');
  const {ITEMS}=await import('../src/game/items.js');
  const missing=Object.keys(ITEMS).filter(id=>!pictures.includes(id));
  if(pieces.length!==pictures.length||new Set(pictures).size!==pieces.length||missing.length)throw Error('Atlas mismatch '+missing);
  const tiles=await Promise.all(pieces.map(async(buf,i)=>({
    input:await sharp(buf).resize(size-10,size-10,{fit:'contain',background:'#0000'}).png().toBuffer(),
    left:i%columns*size+5,top:Math.floor(i/columns)*size+5
  })));
  await sharp({create:{width:columns*size,height:rows*size,channels:4,background:'#0000'}}).composite(tiles)
    .webp({quality:96,alphaQuality:100}).toFile(root+'/public/art/collection.webp');
  console.log(Object.keys(ITEMS).length+' inventory objects, '+pieces.length+' atlas slots');
})().catch(e=>{console.error(e);process.exitCode=1;});
