// 离线美术检查页。图案坐标和中文名直接读取游戏，缺图或重号时终止生成。
import {readFile,writeFile} from 'node:fs/promises';
import {CHARACTERS,ITEMS,TALENTS,KIND_NAME} from '../src/game/data.js';
import {icon,talentArt} from '../src/ui/art.js';
import {pictures,columns,rows} from '../src/render/collection.js';

const file=p=>new URL('../'+p,import.meta.url);
const keys=Object.keys(ITEMS), art=await readFile(file('public/art/collection.webp'));
if(new Set(pictures).size!==pictures.length || pictures.length!==columns*rows)throw Error('图集编号不匹配');
function tile(id,name,details='') {
  const image=icon(id);
  if(!image)throw Error('找不到图案 '+name);
  return `<button type="button" data-name="${name}" data-info="${details}">${image}<span>${name}</span></button>`;
}
const titles={weapon:'轻巧装备',acc:'随身配件',gem:'镶嵌宝石',consumable:'补给物品'};
const shelf=(id,title,tiles)=>`<section id="${id}"><h2>${title} <small>${tiles.length}</small></h2><div class="grid">${tiles.join('')}</div></section>`;
const skills={...CHARACTERS,gemini:CHARACTERS.gemini??{name:'Gemini 娘',skillName:'双生',skill:'形象预览'}};
const sections=Object.entries(KIND_NAME).map(([kind,label])=>shelf(kind,titles[kind],
  keys.filter(k=>ITEMS[k].kind===kind&&!ITEMS[k].evolved).map(k=>tile(k,ITEMS[k].name,label))));
sections.splice(1,0,shelf('evolved','进化装备',keys.filter(k=>ITEMS[k].evolved).map(k=>tile(k,ITEMS[k].name,'进化装备'))));
sections.push(shelf('skills','搭档技能',Object.entries(skills).map(([id,v])=>tile('skill-'+id,v.skillName,v.name+' · '+v.skill))));
for(const [id,list] of Object.entries(TALENTS))sections.push(shelf('talent-'+id,CHARACTERS[id].name+' · 天赋',list.map(t=>tile(talentArt[t.id],t.name,t.desc))));
const html=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>云端小镇 · 装备和技能图册</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 50% 0,#fffdf4,#f6e7c9);color:#234862;font-family:"Microsoft YaHei UI","PingFang SC",sans-serif}
main{max-width:1400px;margin:auto;padding:42px 4vw 72px}
header{display:flex;align-items:center;gap:14px;justify-content:space-between;flex-wrap:wrap}
h1{margin:0;font-size:clamp(22px,2.4vw,36px);letter-spacing:.04em}
header .paint-icon{width:1.5em;height:1.5em;vertical-align:middle;margin-right:.36em}
nav{display:flex;gap:6px;flex-wrap:wrap}
a{color:inherit;font-size:14px;text-decoration:none;border-radius:30px;padding:9px 16px;background:#f4e6c6}
a:hover{background:#174e63;color:#fffbf1}
h2{font-size:20px;margin:32px 0 14px;display:flex;align-items:center;gap:10px}
h2:after{content:'';flex:1;border-top:1px dashed #b99059}
small{font-size:14px;color:#a05925}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(106px,1fr));gap:10px}
button{display:grid;justify-items:center;align-content:start;gap:7px;color:inherit;cursor:zoom-in;font-weight:600;font-family:inherit;font-size:12px;line-height:1.4;background:linear-gradient(145deg,#fffdf7,#fff9ed);box-shadow:0 2px #c9ae8177;border:2px solid #fffefa;border-radius:17px;padding:12px 5px}
button:hover{border-color:#f3bf67;background:#fff}
button:focus-visible{outline:3px solid #356589}
.paint-icon{pointer-events:none;display:inline-block;width:78px;height:78px;
background-image:url(data:image/webp;base64,${art.toString('base64')});background-repeat:no-repeat;background-size:${columns*100}% ${rows*100}%;filter:drop-shadow(0 3px 2px #7a502922)}
#skills .grid{grid-template-columns:repeat(4,1fr)}
#skills button{background:linear-gradient(#eaf7fb,#fffaf0);font-size:16px;align-items:center}
#skills .paint-icon{width:98px;height:98px}
dialog{min-width:250px;max-width:min(392px,89vw);padding:26px;text-align:center;border:3px solid white;border-radius:30px;color:inherit;background:#fffaf0;box-shadow:0 9px 26px #35436544}
dialog::backdrop{background:#15394894;backdrop-filter:blur(4px)}
dialog .paint-icon{width:160px;height:160px}
dialog button{cursor:pointer;display:inline-block;background:#235976;color:white;padding:10px 24px;font-size:15px}
dialog h3{font-size:22px}
dialog p{line-height:1.65;color:#695745}
@media(max-width:660px){main{padding-top:24px}.grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}#skills .grid{grid-template-columns:repeat(2,1fr)}a{font-size:13px;padding:7px 10px}}
</style>
<main>
<header><h1>${icon('book')}云端小镇 · 美术图册</h1><nav>${Object.entries(KIND_NAME).map(([kind,label])=>`<a href="#${kind}">${label}</a>`).join('')}<a href="#evolved">进化</a><a href="#skills">技能与天赋</a></nav></header>
${sections.join('')}
</main><dialog><div></div><h3></h3><p></p><form method="dialog"><button>收起</button></form></dialog>
<script>
const d=document.querySelector('dialog');
for(const btn of document.querySelectorAll('main button'))btn.onclick=()=>{
 d.querySelector('div').replaceChildren(btn.firstElementChild.cloneNode());
 d.querySelector('h3').textContent=btn.dataset.name;
 d.querySelector('p').textContent=btn.dataset.info;
 d.showModal();
};
d.addEventListener('click',e=>{if(e.target===d)d.close()});
</script></html>`;
await writeFile(file('docs/art/catalog.html'),html);
console.log(keys.length+' 件物品，'+Object.keys(skills).length+' 种技能，'+Object.values(TALENTS).flat().length+' 项天赋');

