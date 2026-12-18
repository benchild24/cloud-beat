// 从游戏的模型源文件生成可双击打开的离线展示页，不依赖服务器或网络。
import { build } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const file = path => new URL('../'+path,import.meta.url);
const image = async name => 'data:image/webp;base64,'+(await readFile(file('public/art/'+name+'.webp'))).toString('base64');
const result = await build({
  root, configFile:false, publicDir:false, logLevel:'error',
  build:{write:false, minify:true, target:'es2022',
    lib:{entry:'src/render/dolls/stage.js', name:'Art', formats:['iife']}},
});
const js = [result].flat().flatMap(bundle => bundle.output).find(f => f.type==='chunk').code;
const license = await readFile(file('node_modules/three/LICENSE'),'utf8');
const models={};
for(const id of ['whale','claude','gpt','gemini']){
  const name=id+'.glb';
  models[name]=(await readFile(file('public/models/'+name))).toString('base64');
}
const html = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>云端小镇 · 模型展台</title>
<style>
*{box-sizing:border-box}
:root{--ink:#214766;--paper:#fffaf0f7;--active:#1d637b}
body{margin:0;height:100dvh;background:#a8d8f3 url("${await image('hill')}") center / cover;color:var(--ink);font-family:"Microsoft YaHei UI","PingFang SC",sans-serif;display:grid;grid-template-rows:auto minmax(0,1fr) auto;justify-items:center;padding:3.5vh 0;overflow:hidden;user-select:none}
body:before{content:'';position:fixed;inset:0;pointer-events:none;background:linear-gradient(180deg,#15457a36,transparent 24%,#ffeabe14 64%,#16293361);transition:background .32s}
body:not([data-cast=hero]):before{background:linear-gradient(180deg,#2d29699e,#6b70a74a 58%,#251343a1)}
header,footer{display:grid;justify-items:center;gap:1.4vh;z-index:2}
header img{position:absolute;top:2vh;left:2vw;width:min(19vw,34vh);pointer-events:none}
nav,.settings{border:2px solid #fffcf2;background:var(--paper);display:flex;align-items:center;padding:4px;gap:3px;border-radius:64px;box-shadow:0 3px #846c4b55,0 6px 21px #223c5e31}
button{color:var(--ink);font:inherit;font-size:clamp(13px,1.08vw,20px);font-weight:700;cursor:pointer;white-space:nowrap;background:none;border:0;border-radius:50px;padding:.62em 1.36em;transition:background-color .2s}
button:hover{background:#f7e7cb}
button:focus-visible,main:focus-visible{outline:3px solid #135688}
button[aria-pressed=true]{background:var(--active);color:white}
#groups{padding:0;background:#133458c9;border-color:#fffbdf6b}
#groups button{color:white;font-size:clamp(13px,1.03vw,19px);padding:.46em 1.46em}
#groups button[aria-pressed=true]{background:#fff7de;color:#1b4573}
#groups button:hover:not([aria-pressed=true]){background:#ffffff24}
#roster button{padding:.58em 1.15em}
main{position:relative;height:100%;min-height:0;width:min(100vw,100vh);touch-action:none;cursor:grab;z-index:1}
main:active{cursor:grabbing}
main:before{content:'';position:absolute;top:calc(50% + min(41%,42vw));left:50%;transform:translate(-50%,-50%);width:min(45%,44vh);height:10%;background:radial-gradient(ellipse,#243d35a4,transparent 70%);transition:opacity .27s}
body[data-zoom=true] main:before{opacity:0}
body[data-zoom=true] main canvas{mask-image:linear-gradient(to bottom,#000 89%,transparent)}
canvas{position:relative;display:block}
.settings{background:#183955c9;padding:3px;border:1px solid #ffffff6b;box-shadow:none}
.settings button{color:white;font-size:clamp(12px,.94vw,19px);padding:.44em 1.1em;font-weight:500}
.settings button:hover,.settings button[aria-pressed=true]{background:#ffffff2d}
.hint{position:fixed;right:2vw;bottom:3.7vh;line-height:1.6;font-size:clamp(11px,.89vw,18px);font-weight:600;color:white;text-shadow:0 1px 4px #19171f;padding:.44em 1.1em;background:#14324a88;border-radius:30px;pointer-events:none}
[hidden]{display:none}
@media(max-width:1080px){header img{width:14vw}.hint{display:none}#roster button{padding:.55em 1.03em}}
@media(max-width:820px){
 body{padding:2.4vh 0;gap:0}
 header img{position:static;width:min(47vw,20vh)}
 header,footer{gap:1.03vh}
 button,#roster button{font-size:clamp(12px,3.28vw,17px);padding:.65em 2.5vw}
 nav{gap:0}
 .settings button{padding:.5em 1em}
 body[data-cast=enemy] #roster{display:grid;grid-template-columns:repeat(3,1fr);border-radius:23px}
 body[data-cast=enemy] #roster button{padding:.5em .9em}
}
@media(max-height:550px){
 header img,.hint{display:none}
 body{padding:1vh 0;gap:0}
 button,#roster button,#groups button,.settings button{padding:.4em .87em;font-size:12px}
 header,footer{display:flex;gap:1.7vw}
 body[data-cast=enemy] #roster{display:flex}
}
@media(max-height:550px) and (max-width:690px){
 header,footer{display:grid;gap:.65vh}
 body[data-cast=enemy] #roster button{padding:.34em .61em}
}
@media(max-width:813px) {
 #groups button{padding:.44em .81em}
 body:is([data-cast=early],[data-cast=late]) #roster{display:grid;grid-template-columns:repeat(3,1fr);border-radius:18px}
 body:is([data-cast=early],[data-cast=late]) #roster button{padding:.45em .74em}
}
@media(max-width:520px){
 #groups button{padding:.53em .71em;font-size:12px}
 body[data-cast=extra] #roster{display:grid;grid-template-columns:repeat(2,1fr);border-radius:19px}
 body[data-cast=extra] #roster button{padding:.49em 1em}
}
</style>
<header>
  <img src="${await image('logo')}" alt="云端小镇 · 节拍守护">
  <nav id="groups" aria-label="分类">
    <button data-group="hero">搭档</button><button data-group="enemy">小怪</button><button data-group="extra">进阶</button><button data-group="early">首领 Ⅰ</button><button data-group="late">首领 Ⅱ</button>
  </nav>
  <nav id="roster" aria-label="模型"></nav>
</header>
<main tabindex="0" aria-label="拖动或按方向键旋转模型，Home 回正"></main>
<footer>
  <div class="settings">
    <button id="reset">↺　回正</button>
    <button id="zoom">近看</button>
    <button id="pause">暂停</button>
  </div>
  <nav id="motions" aria-label="动作"></nav>
</footer>
<span class="hint">左右拖动旋转　·　上下拖动看俯仰</span>
<!--
DSH Desktop Pets / 上善无形 / ZipZipPipe / TreapGoGo / CrossPet / hunmer
原型「溟月」：上善无形。女仆鲸鱼娘 / DeepSeek 版：ZipZipPipe。3D 模型：PekolandBBQ。
四位搭档以大肥鱼和基础身体 v1.0.2 改制，调整发型和服饰，重绑骨架，合并贴图，制作六段游戏动作。仅用于本地原型。
https://github.com/PekolandBBQ/Deepseek-Dafeiyu-Chibi-3D-Model/tree/v1.0.2
https://creativecommons.org/licenses/by-nc-sa/4.0/
https://github.com/TreapGoGo/deepseek-whale-girl
https://github.com/lokicorvus/crosspet
https://github.com/hunmer/aboutme-pets
${license}
-->
<script>${js.replaceAll('</script','<\\/script')}</script>
<script>
globalThis.cloudBeatModels=${JSON.stringify(models)};
const stage=Art.displayDoll(document.querySelector('main'));
const labels={
  hero:{whale:'鲸鱼娘',claude:'Claude 娘',gpt:'龙娘',gemini:'Gemini 娘'},
  early:{queen:'弹窗女王',loader:'加载之王',mothership:'邮件母舰',duke404:'404 公爵',wormmother:'蠕虫之母'},
  late:{trojantrain:'木马列车',ddos:'霓虹云',colossus:'防火墙巨像',ransom:'勒索魔女',llm:'失控的大模型'},
  extra:{worm:'蠕虫病毒',trojan:'特洛伊木马',bot:'爬虫机器人',firewall:'防火墙'},
  enemy:{slime:'乱码团子',bat:'邮件蝙蝠',popup:'弹窗精灵',snail:'卡顿蜗牛',ghost:'404 幽灵'}
};
const actions={hero:{idle:'待机',walk:'跑步',dash:'闪避',hurt:'受击',happy:'庆祝',skill:'技能'},enemy:{move:'移动',attack:'攻击',hurt:'受击',death:'死亡'}};
const colors={worm:'#267b41',trojan:'#a95921',bot:'#355887',firewall:'#a33534',whale:'#365c9e',claude:'#b35129',gpt:'#3e7584',gemini:'#675298',slime:'#7d49a4',bat:'#b63361',popup:'#187483',snail:'#95602a',ghost:'#5953a6',queen:'#a52662'};
const get=id=>document.getElementById(id);
function mark(el){for(const item of el.parentElement.children)item.setAttribute('aria-pressed',item===el)}
function buttons(list,key,dict,go){
  list.replaceChildren();
  for(const [id,label] of Object.entries(dict)) {
    const btn=document.createElement('button');
    btn.dataset[key]=id;btn.textContent=label;
    btn.onclick=()=>{mark(btn);go(id);};
    list.append(btn);
  }
}
function near(value){
  document.body.dataset.zoom=value;stage.inspect(value);
  get('zoom').setAttribute('aria-pressed',value);get('zoom').textContent=value?'全身':'近看';
}
function hold(value){
  stage.pause(value);get('pause').setAttribute('aria-pressed',value);get('pause').textContent=value?'继续':'暂停';
}
for (const tab of get('groups').children)tab.onclick=()=>{
  mark(tab);
  const kind=tab.dataset.group;document.body.dataset.cast=kind;
  buttons(get('motions'),'key',actions[kind]??actions.enemy,name=>{stage.play(name);hold(false)});
  buttons(get('roster'),'id',labels[kind],id=>{
    document.body.style.setProperty('--active',colors[id]??'#8b385c');stage.select(id);near(false);
    get('motions').firstElementChild.click();
  });
  get('roster').firstElementChild.click();
};
get('reset').onclick=()=>{stage.reset();near(false)};
get('zoom').onclick=()=>near(document.body.dataset.zoom!=='true');
get('pause').onclick=()=>hold(get('pause').getAttribute('aria-pressed')!=='true');
document.addEventListener('keydown',e=>{if(e.key==='Home')get('reset').click()});
get('groups').firstElementChild.click();
</script>
</html>`;
await writeFile(file('docs/art/showroom.html'),html);

