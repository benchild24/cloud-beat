import {icon} from './art.js';
import {EVOLUTIONS,SET_STEPS,TAGS} from '../game/items.js';

// 从摆放后的格子位置读取坐标，不影响拖动、出售或合成的判定。
export function celebrate(shop,merged,setsBefore){
  if(!shop.open||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const {game:g,root}=shop;
  const find=key=>root.querySelector('.grid .item .icon [data-art="'+key+'"]');
  for(const m of merged){
    const dst=find(m.id);
    if(!dst)continue;
    const rect=dst.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const pulse=root.ownerDocument.createElement('div');
    pulse.className='merge-fx';
    pulse.style.left=x+'px';pulse.style.top=y+'px';
    const ev=m.evolved?EVOLUTIONS.find(e=>e.into===m.id):null;
    if(ev) {
      const src=find(ev.with)?.getBoundingClientRect();
      if(src) {
        const dx=src.left+src.width/2-x,dy=src.top+src.height/2-y;
        const thread=document.createElement('div');
        thread.className='merge-line';
        thread.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
        thread.style.width=Math.hypot(dx,dy)+'px';
        pulse.append(thread);
      }
      const before=document.createElement('div');
      before.className='merge-before';before.innerHTML=icon(ev.from);
      pulse.append(before);
    }
    for(let i=0;i<12;i++){
      const star=document.createElement('i');
      star.style.setProperty('--angle',i*30+'deg');
      star.style.setProperty('--reach',(i%2?62:89)+'px');
      pulse.append(star);
    }
    root.append(pulse);
    dst.animate([
      {transform:'scale(.07)',opacity:.05},{transform:'scale(1.49)',opacity:1,filter:'brightness(1.6)',offset:.52},
      {transform:'scale(1)',opacity:1}
    ],{duration:479,delay:ev?294:94,easing:'ease-out',fill:'backwards'});
    setTimeout(()=>pulse.remove(),1260);
  }
  for(const set of g.sets){
    if(set.lv!==SET_STEPS.length||setsBefore.get(set.tag)===set.lv)continue;
    const badge=document.createElement('div');
    badge.className='set-triumph';
    badge.style.setProperty('--color',TAGS[set.tag].color);
    badge.innerHTML='<strong>'+icon('evolve')+TAGS[set.tag].name+'系列 · 集齐 '+SET_STEPS.at(-1)+' 件</strong>';
    root.append(badge);
    setTimeout(()=>badge.remove(),2100);
  }
}
