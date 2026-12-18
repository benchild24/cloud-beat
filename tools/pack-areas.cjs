const sharp=require('sharp');
const root=require('node:path').resolve(__dirname,'..');
(async()=>{
  for(const area of ['town','neon','server']){
    await sharp(root+'/docs/art/areas/'+area+'.png')
      .webp({quality:95}).toFile(root+'/public/art/'+area+'.webp');
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
