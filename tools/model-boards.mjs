// Compare the archived screenshots at their own zoom. No edits to the
// game captures other than cropping and resampling for the contact sheets.
import {createRequire} from 'node:module';
const sharp=createRequire(import.meta.url)('sharp');
const cast=['whale','claude','gpt','gemini'];
const names=['鲸鱼娘','Claude 娘','GPT 龙娘','Gemini 娘'];
const views=['front','three-quarter','profile'],angles=['正面  0°','3/4  45°','侧面  90°'];
const ink='#13263b',teal='#8cead7',paper='#f2f7ff',amber='#ffcf87';
const svg=(w,h,content)=>Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${content}</svg>`);
const label=(s,x,y,size,color=paper,align='middle')=>
  `<text x="${x}" y="${y}" font-family="Microsoft YaHei" font-weight="bold" font-size="${size}" text-anchor="${align}" fill="${color}">${s}</text>`;
const canvas=(width,height,layers)=>sharp({create:{width,height,channels:3,background:ink}}).composite(layers);
const save=(img,path)=>img.webp({quality:95,smartSubsample:true}).toFile(path);

export async function comparisons(out,work){
  const w=560,h=532,gap=8,gutter=151,width=gutter+3*(w+gap),header=104,foot=56;
  const old=(id,view)=>view===0?
    sharp('docs/art/round4/'+id+'-close.webp').extract({left:330,top:84,width:720,height:684}):
    sharp(work+'/reference-'+id+'-'+views[view]+'.webp').extract({left:20,top:0,width:1080,height:1026});
  const cells=new Map();
  for(const [i,id] of cast.entries()){
    for(const [j,view] of views.entries()){
      const versions=[old(id,j),...['docs/art/models-v2',out].map(base=>
        sharp(base+'/'+id+'-'+view+'.webp').extract({left:496,top:126,width:1080,height:1026}))];
      for(const [v,img] of versions.entries()){
        cells.set([i,j,v].join(),await img.resize(w,h).png().toBuffer());
      }
    }
  }
  async function plate(title,rows,path){
    const height=header+(h+gap)*rows.length+foot;
    const layers=[];
    let type=label(title,20,36,26,teal,'start')+
      label('云端小镇  /  角色建模',width-22,35,18,'#aec3d7','end');
    for(const [j,s] of ['第 4 轮','第 8 轮','本轮　·　第 9 轮'].entries()){
      const x=gutter+j*(w+gap);
      type+=label(s,x+w/2,81,24,j===2?teal:paper);
      type+=`<rect x="${x}" y="94" width="${w}" height="3" fill="${j===2?teal:'#39536b'}"/>`;
    }
    for(const [r,[i,j]] of rows.entries()){
      const top=header+(h+gap)*r;
      type+=label(names[i],gutter/2,top+h/2-9,21)+label(angles[j],gutter/2,top+h/2+25,18,teal);
      for(let v=0;v<3;v++){
        const left=gutter+v*(w+gap);
        layers.push({input:cells.get([i,j,v].join()),left,top});
      }
      if(j){
        type+=`<rect x="${gutter+13}" y="${top+h-45}" width="171" height="33" rx="7" fill="#142234" opacity=".95"/>`;
        type+=label('基础模型复原图',gutter+98,top+h-21,18,amber);
      }
    }
    const note=rows.some(([,j])=>j)?
      '第 4 轮正面取自原截图。45° 和 90° 依照大肥鱼基础头模与留档图复原，发型和配件为近似。第 8、9 轮均为游戏截图。':
      '三轮正面均来自各轮选人页截图，沿用当时的近景取景。';
    type+=label(note,22,height-20,19,amber,'start');
    layers.push({input:svg(width,height,type),left:0,top:0});
    await save(canvas(width,height,layers),out+'/'+path+'.webp');
  }
  const all=cast.flatMap((_,i)=>views.map((_,j)=>[i,j]));
  for(const [i,id] of cast.entries())await plate(names[i]+'　/　三视角对比',all.filter(([c])=>c===i),id+'-compare');
  for(const [j,view] of views.entries())await plate('四位搭档　/　'+angles[j],all.filter(([,a])=>a===j),'compare-'+view);
  await plate('四位搭档　/　三视角对比',all,'compare');

  // Source captures have 1.5 device pixels per CSS pixel. The two upper
  // rows keep the true on-screen scale and a half-size stress test.
  const layers=[],W=1496,H=964;
  let type=label('第一关　/　移动中的战斗模型',22,41,26,teal,'start')+
    label('1440 × 900　·　Chrome　·　按住 D 向右移动',W-25,40,18,paper,'end');
  for(const [j,s] of ['原尺寸','缩小至 50%','局部放大'].entries()){
    type+=label(s,80,[262,469,728][j],19,j===1?teal:paper);
  }
  for(const [i,id] of cast.entries()){
    const center=326+332*i;
    type+=label(names[i],center,91,22);
    const path=out+'/'+id+'-battle.webp';
    for(const [j,[cw,ch,top]] of [[312,272,113],[156,136,396],[320,374,556]].entries()){
      const image=sharp(path).extract(j===2?{left:989,top:367,width:320,height:374}:
        {left:916,top:338,width:468,height:408});
      layers.push({input:await image.resize(cw,ch).png().toBuffer(),left:center-cw/2,top});
    }
  }
  layers.push({input:svg(W,H,type),left:0,top:0});
  await save(canvas(W,H,layers),out+'/battle.webp');
}
