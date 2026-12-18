// 美术图集打包。已提交运行用文件，重新打包才需要 sharp。
const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const target = name => path.join(root, 'public', name);
const plate = name => path.join(root, 'docs/art', name + '.png');
const blank = (width, height) => sharp({ create: { width, height, channels: 4, background: '#0000' } });

async function cells(name, xs, ys, size) {
  const result = [];
  for (let y=0; y<ys.length-1; y++) for (let x=0; x<xs.length-1; x++) {
    const width = xs[x+1]-xs[x], height = ys[y+1]-ys[y];
    const src = sharp(plate(name)).extract({left:xs[x], top:ys[y], width, height});
    const input = await src.resize(size-6,size-6,{fit:'contain',background:'#0000'}).png().toBuffer();
    result.push(input);
  }
  return result;
}

function pack(parts, cols, size) {
  return blank(cols*size,Math.ceil(parts.length/cols)*size).composite(
    parts.flatMap((input,i) => input ? [{input,left:i%cols*size+3,top:Math.floor(i/cols)*size+3}] : [])
  );
}
async function main() {
  const items = await cells('items',[0,295,555,847,1126,1402],[0,285,568,836,1122],112);
  const extra = await cells('extras',[0,365,721,1083,1448],[0,361,720,1086],112);
  await pack([...items,...extra],8,112).webp({quality:94}).toFile(target('art/inventory.webp'));
  // 怪物按成对的两个拍点排，共用脚底位置。最后一对是女王。
  const creatures = await cells('monster',[0,362,724,1086,1448],[0,360,692,1086],320);
  await pack(creatures,4,320).webp({quality:94}).toFile(target('art/noise.webp'));
  // 各姿势除去空白后统一脚底，避免眨眼和步行动画产生横向跳动。
  const bounds = [[72,0,411,397],[456,0,806,397],[850,0,1211,397],
    [71,407,398,800],[467,407,798,800],[873,407,1209,800],
    [41,807,398,1216],[444,807,806,1216],[832,800,1229,1216]];
  const gemini = await Promise.all(bounds.map(async ([left,top,right,bottom]) =>
    sharp(plate('gemini')).extract({left,top,width:right-left,height:bottom-top})
      .resize(174,174,{fit:'contain',background:'#0000'}).png().toBuffer()));
  const rows = {idle:[0,0,0,0,0,0,0,1],walk:[3,4,5,4],hurt:[6],happy:[2],skill:[7,7,8]};
  const fps = [4,9,6,6,7];
  const info = {frameW:180,frameH:180,cols:8,rows:5,anims:{}};
  const frames = [];
  Object.entries(rows).forEach(([key,seq],row) => {
    info.anims[key] = {row,frames:seq.length,fps:fps[row]};
    for(let i=0;i<8;i++) frames.push(gemini[seq[i]]);
  });
  await pack(frames,8,180).png().toFile(target('sprites/gemini.png'));
  const file = target('sprites/sprites.json');
  const manifest = JSON.parse(await fs.readFile(file,'utf8'));
  manifest.gemini = info;
  await fs.writeFile(file,JSON.stringify(manifest,null,1)+'\n');
}
main().catch(error => {console.error(error); process.exitCode=1;});

