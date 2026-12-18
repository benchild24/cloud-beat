import { icon } from '../ui/art.js';
import { TIERS } from '../game/items.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const center = el => {
  const r = el.getBoundingClientRect();
  return { x:r.left+r.width/2, y:r.top+r.height/2 };
};

// The shop replaces all tiles on each buy. Keep screen coordinates, never item
// references, so the whole AI purchase loop can be played back as one move.
function readTiles(shop) {
  const tiles = new Map();
  for (const el of shop.root.querySelectorAll('.grid .item')) {
    const {uid, item, rank} = el.dataset;
    tiles.set(uid, { ...center(el), el, id:item, tier:+rank });
  }
  return tiles;
}

export function beginLayout(shop) {
  return {tiles:readTiles(shop), offers:Array.from(shop.el.offers.children, center), merges:[]};
}

export function purchase(layout, it, i) {
  layout.tiles.set(String(it.uid), { ...layout.offers[i], id:it.id, tier:it.tier });
}

export function showLayout(shop, layout, auto) {
  const after = readTiles(shop);
  const fused = new Set();
  const starts = [...layout.tiles.entries()];
  for (const [i,m] of layout.merges.entries()) {
    const sources = starts.filter(([uid,tile]) => tile.id===m.id && tile.tier===m.tier-1
      && (!after.has(uid) || after.get(uid).tier!==tile.tier));
    const keep = sources.find(([uid])=>after.has(uid));
    const end = (keep && after.get(keep[0])) ||
      [...after.values()].find(tile=>tile.id===m.id && tile.tier===m.tier) || center(shop.el.bag);
    if(end.el) fused.add(end.el);
    const delay = i*370;
    fuse(shop.game,shop.root,m.id,m.tier,end,sources.map(([,tile])=>tile),delay);
    if(!still.matches) end.el?.animate([{opacity:.16},{opacity:.16,offset:.6},{opacity:1}],
      {duration:900,delay,fill:'backwards'});
  }
  if(!auto || still.matches)return;
  let i=0;
  for(const [uid,to] of after) {
    if (fused.has(to.el)) continue;
    const from = layout.tiles.get(uid) || center(shop.el.offers);
    const dx = from.x-to.x, dy = from.y-to.y;
    const delay = Math.min(185, i++*29);
    // Animate a separate visual layer, leaving the grid's hit boxes and
    // transform (including mobile zoom, rotation and L cut-outs) untouched.
    if(Math.hypot(dx,dy)>5) {
      const flyer = document.createElement('div');
      flyer.className='loadout-flight';
      flyer.innerHTML=icon(to.id);
      flyer.style.cssText='left:'+to.x+'px;top:'+to.y+'px;--rank:'+TIERS[to.tier].color;
      shop.root.append(flyer);
      flyer.animate([
        {transform:`translate(${dx}px,${dy}px) scale(.65) rotate(-14deg)`,opacity:.14},
        {transform:`translate(${dx*.5}px,${dy*.5-36}px) scale(1.08) rotate(9deg)`,opacity:1,offset:.43},
        {transform:'translate(0,0) scale(.9)', opacity:1,offset:.87},
        {transform:'translate(0,0) scale(.76)',opacity:0}
      ],{duration:568,delay,easing:'ease-in-out',fill:'both'}).onfinish=()=>flyer.remove();
    }
    to.el.animate([{opacity:.27},{opacity:.47,offset:.52},{opacity:1,filter:'brightness(1.27)',offset:.78},
      {opacity:1,filter:'brightness(1)'}],{delay,duration:690,fill:'backwards'});
  }
  shop.root.querySelector('.auto-build svg').animate([{rotate:'-20deg'},{scale:1.26},{rotate:'360deg'}],700);
}

export function combatFusion(game, root, id, msg, index) {
  // gainItem sends the icon and the destination tier's colour name to Hud.toast.
  const tier = TIERS.find(t=>msg.endsWith(t.name+'色'))?.id ??
    Math.min(3,(game.run.loot.at(-1)?.tier ?? 0)+1);
  const pin = game.world.project(game.player.x,4.6,game.player.z);
  const end = {x:Math.max(88,Math.min(innerWidth-88,pin.x)), y:Math.max(135,pin.y-56)};
  fuse(game,root,id,tier,end,[],index*390);
}

function fuse(game,root,id,tier,end,sources,delay) {
  const run = game.run;
  game.music.sfx('fusion',{time:game.music.ctx?.currentTime+delay/1000+.01});
  if(still.matches)return;
  const el = document.createElement('div');
  el.className = 'triple-rise';
  el.setAttribute('aria-hidden','true');
  el.style.cssText = 'left:'+end.x+'px;top:'+end.y+'px;--rank:'+TIERS[tier].color+';--wait:'+delay+'ms';
  root.append(el);
  const glyph=icon(id);
  for(let i=0;i<3;i++) {
    const a = (i*2/3-.5)*Math.PI, x=75*Math.cos(a), y=75*Math.sin(a);
    const from=sources[i]||end;
    const local=Math.hypot(from.x-end.x,from.y-end.y)<15;
    const chip=document.createElement('div');
    chip.className='triple-piece';
    chip.style.setProperty('--base',TIERS[tier-1].color);
    chip.innerHTML=glyph;
    el.append(chip);
    chip.animate([
      {transform:`translate(${local?x:from.x-end.x}px,${local?y:from.y-end.y}px) scale(.58)`,opacity:0},
      {opacity:1,offset:.12},
      {transform:`translate(${x}px,${y}px) scale(1.06)`,opacity:1,offset:.54},
      {transform:`translate(${x*.87-y*.24}px,${y*.87+x*.24}px)`,filter:'brightness(1)',offset:.72},
      {transform:'translate(0,0) scale(.48)',filter:'brightness(1.95)',opacity:1}
    ],{duration:410,delay,easing:'ease-in-out',fill:'backwards'});
  }
  el.insertAdjacentHTML('beforeend','<div class="triple-star"></div><div class="triple-result">'+glyph+
    '<b>✦ '+TIERS[tier].label+' ↑</b></div>');
  for(let i=0;i<14;i++) {
    const spark=document.createElement('i');
    spark.style.cssText='--angle:'+(360*i/14)+'deg;--reach:'+(i%2?78:112)+'px';
    el.append(spark);
  }
  if(root.id==='hud')setTimeout(()=>{
    if(game.run===run && game.state==='combat' && !game.paused)game.hitStop(.055);
  },delay+400);
  setTimeout(()=>el.remove(),delay+1370);
}