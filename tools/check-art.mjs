// 不需要浏览器和外部依赖的美术资源检查。使用已安装的项目依赖。
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {CHARACTERS,ENEMIES,LEVELS,TALENTS,ITEMS,BOSSES,MINIBOSSES} from '../src/game/data.js';
import {EVOLUTIONS} from '../src/game/items.js';
import {shapeOf,shapeSize} from '../src/game/backpack.js';
import {equipmentArt} from '../src/render/equipment.js';
import {pictures,pictureIndex,columns,rows} from '../src/render/collection.js';
import {cameos} from '../src/render/portraits.js';
import {icon,talentArt,upgradeArt,affixBadge} from '../src/ui/art.js';
import {BOSS_AFFIXES} from '../src/game/difficulty.js';
import workbench from './workbench-icons.cjs';
import {UPGRADES} from '../src/game/upgrades.js';
import {foeSpec,makeFoe,poseFoe} from '../src/render/foes/index.js';
import {districts} from '../src/render/districts.js';

const path=p=>new URL('../'+p,import.meta.url);
const heroes=new Set([...Object.keys(CHARACTERS),'gemini']);
assert.equal(new Set(pictures).size,columns*rows);
const ids=Object.keys(ITEMS);
for(const key of ids){
  assert(pictureIndex(key)>=0,key);
  assert(icon(key).includes('data-art="'+key+'"'),key);
}
const additions='lipo malware chiller cryogun roomba uav robodog leak dirtydata rootkit underclock condenser coldplate charger firmware miner jailbreak allnight gacha glasscannon course docs mentor malachite cryolite w_conch w_vault w_bone c_scroll c_amulet c_lens g_palette g_clapper g_tablet m_astro m_earring m_core'.split(' ');
for(const id of additions) assert(ITEMS[id]&&workbench[id]?.includes('<svg'),id);
assert.equal(new Set(additions.map(id=>workbench[id])).size,37);
for(const [a,b] of [['battery','lipo'],['aquamarine','cryolite']])assert.notEqual(pictureIndex(a),pictureIndex(b));
const panels=new Set();
for(const id of ids){
  const cells=ITEMS[id].shape;
  if(cells.length===1)continue;
  const [w,h]=shapeSize(cells);
  if(w===h&&cells.length===w*h)continue; // 正方形沿用全幅图集
  const src=equipmentArt(id,w,h).split(' src="')[1].split('"')[0];
  const svg=decodeURIComponent(src.split(',')[1]);
  assert(svg.includes('viewBox="0 0 '+w*100+' '+h*100+'"')&&!svg.includes('NaN'),id);
  assert(!panels.has(svg),'多格物品缺少独立画稿 '+id);
  panels.add(svg);
  for(let i=0;i<4;i++) assert.deepEqual(shapeSize(shapeOf(id,i)),i%2?[h,w]:[w,h],id);
}
console.log(additions.length+' 件新增配图，'+panels.size+' 张长幅或 L 形图通过');
for(const id of ['fireopal','spinel','heatgun','screwdriver','pentest','overvolt','qcrypto']){
  assert(ITEMS[id] && icon(id) && workbench[id]?.includes('<svg'), id);
}
assert.notEqual(pictureIndex('quantum'),pictureIndex('qcrypto'));
assert(!workbench.quantum, '量子计算机应保留原来的电路图集配图');
for(const id of ['star-dawn','star-dusk',...TALENTS.gemini.map(t=>t.id)]){
  assert(icon(id) && workbench[id]?.includes('<svg'),id);
}
const badgePaths=Object.entries(BOSS_AFFIXES).map(([id,def])=>{
  const badge=affixBadge(id);
  assert(badge.includes(def.name)&&badge.includes('data-affix="'+id+'"'),id);
  return badge.match(/<path d="([^"]+)"/)[1];
});
assert.equal(new Set(badgePaths).size,badgePaths.length);
const atlas=await readFile(path('public/art/collection.webp'));
assert.equal(atlas.toString('ascii',12,16),'VP8X');
assert.deepEqual([atlas.readUIntLE(24,3)+1,atlas.readUIntLE(27,3)+1],[columns*144,rows*144]);
for(const e of EVOLUTIONS)for(const key of [e.from,e.with,e.into])assert(ITEMS[key]&&icon(key),key);
for(const t of Object.values(TALENTS).flat())assert(talentArt[t.id]&&icon(talentArt[t.id]),t.id);
for(const u of UPGRADES)assert(upgradeArt[u.id]&&icon(upgradeArt[u.id]),u.id);
assert.equal(new Set(UPGRADES.map(u=>upgradeArt[u.id])).size,UPGRADES.length);
for(const id of heroes)assert(cameos.includes(id)&&icon('skill-'+id),id);
for(const e of Object.values(MINIBOSSES))assert(ENEMIES[e.base],e.base);
for(const id of [...Object.keys(ENEMIES),...Object.keys(BOSSES)]){
  const key=id==='wormlet'?'worm':id;
  assert(foeSpec(key)&&cameos.includes(key),id);
}
for(const {area,boss,minis} of LEVELS){
  assert(BOSSES[boss]&&minis.every(k=>MINIBOSSES[k]),boss);
  assert(Object.hasOwn(districts,area),area);
  await access(path('public/art/'+(area==='meadow'?'field':area)+'.webp'));
}
for(const atlas of ['portraits','collection'])await access(path('public/art/'+atlas+'.webp'));

function parseGLB(buf,key){
  assert.equal(buf.toString('ascii',0,4),'glTF',key);
  assert.equal(buf.readUInt32LE(4),2,key);
  assert.equal(buf.readUInt32LE(8),buf.length,key);
  return JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
}

// Both versions are shipped. Check the actual skinned files read by the game,
// not only the downloadable copies used by the offline viewer.
async function checkHero(key,preview,expected){
  const faces=[];
  for(const suffix of ['.glb','.field.glb']){
    const name=key+suffix;
    const buf=await readFile(path('public/models/'+name));
    assert(buf.length<4_000_000,name+' over 4 MB');
    if(!faces.length)assert(buf.equals(preview),name+' differs from preview');
    const doc=parseGLB(buf,name);
    assert.equal(doc.images.length,1,name);
    assert(doc.images[0].bufferView!=null&&doc.buffers.every(b=>!b.uri),name);
    assert.match(doc.asset.copyright,/PekolandBBQ.*CC BY-NC-SA 4\.0/,name);
    assert.equal(doc.skins.length,1,name);
    const rig=doc.skins[0],bones=rig.joints.map(i=>doc.nodes[i].name);
    for(const part of ['Head','Nape','Body','Pivot'])assert(bones.includes(part),name+' '+part);
    assert.equal(doc.meshes.length,1,name);
    assert.equal(doc.meshes[0].primitives.length,1,name);
    const prim=doc.meshes[0].primitives[0],attrs=prim.attributes;
    for(const attr of ['NORMAL','JOINTS_0','WEIGHTS_0','TEXCOORD_0','COLOR_0']){
      assert.equal(doc.accessors[attrs[attr]]?.count,doc.accessors[attrs.POSITION].count,name+' '+attr);
    }
    faces.push(doc.accessors[prim.indices].count/3);
    assert.deepEqual(doc.animations.map(a=>a.name).sort(),expected,name);
    for(const clip of doc.animations){
      assert(clip.channels.length&&clip.channels.every(c=>rig.joints.includes(c.target.node)),name+' '+clip.name);
      for(const {input,output} of clip.samplers){
        const times=doc.accessors[input],values=doc.accessors[output];
        assert(times.count>=2&&times.count===values.count&&times.max[0]>0,name+' '+clip.name);
      }
    }
  }
  assert(faces[0]>faces[1]&&faces[1]>=20_000&&faces[1]<=40_000,key+' LOD '+faces);
  console.log(key+' 展台 / 战斗三角面 '+faces.join(' / '));
}

let clips=0;
for(const key of cameos){
  const buf=await readFile(path('docs/art/models/'+key+'.glb'));
  const doc=parseGLB(buf,key);
  assert(doc.meshes.length&&doc.materials.length,key);
  const isHero=heroes.has(key);
  const expected=isHero?['idle','walk','dash','hurt','happy','skill']:['move','attack','hurt','death'];
  assert.deepEqual(doc.animations.map(a=>a.name).sort(),expected.sort(),key);
  assert(doc.animations.every(a=>a.channels.length&&a.samplers.length),key);
  clips+=expected.length;
  if(isHero){await checkHero(key,buf,expected);continue;}
  const rig=makeFoe(key,true);
  for(const action of expected)for(let i=0;i<=12;i++){
    poseFoe(rig,action,i*rig.duration[action]/12);
    rig.model.updateMatrixWorld(true);
    rig.model.traverse(n=>assert(n.matrixWorld.elements.every(Number.isFinite),key+' '+action));
  }
}
console.log(cameos.length+' 个模型，'+clips+' 段动作，'+ids.length+' 件物品，'+UPGRADES.length+' 种升级，'+LEVELS.length+' 个关卡的美术检查通过');

