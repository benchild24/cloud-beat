// 角色选择和图鉴共用离线渲染的近景。格子顺序与 tools/portraits.js 一致。
export const cameos=['whale','claude','gpt','gemini','queen','slime','bat','popup','snail','ghost','worm','trojan','bot','firewall',
  'loader','mothership','duke404','wormmother','trojantrain','ddos','colossus','ransom','llm'];
let atlas;
export function portrait(canvas,id) {
  const index=cameos.indexOf(id==='wormlet'?'worm':id);
  if(index<0)return false;
  if(!atlas){atlas=new Image();atlas.src='art/portraits.webp';}
  const draw=()=>{
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(atlas,index%5*256,Math.floor(index/5)*256,256,256,0,0,canvas.width,canvas.height);
  };
  if(atlas.complete&&atlas.naturalWidth)draw();
  else atlas.addEventListener('load',draw,{once:true});
  return true;
}
