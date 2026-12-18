import { ITEMS, CHARACTERS, TALENTS } from '../game/data.js';
import { BOSS_AFFIXES } from '../game/difficulty.js';

import { pictureIndex,columns,rows } from '../render/collection.js';

const titles={
  ...Object.fromEntries(TALENTS.gemini.map(t=>[t.id,t.name])),
  evolve:'进化',pull:'吸附',sync:'组合',wallet:'出售',
  shard:'灵感碎片',seed:'星之种子',bag:'背包',basket:'商店',medal:'星章',lock:'已锁',unlock:'锁住',
  'hp-bank':'生命','pig-bank':'储蓄',loyalty:'常客','clover-medal':'幸运',refresh:'刷新',book:'图鉴',wing:'闪避',lotus:'天赋'
};
export function icon(id) {
  const i=pictureIndex(id);
  if (i<0) return '';
  const name=ITEMS[id]?.name ?? (id.startsWith('skill-') ? CHARACTERS[id.slice(6)]?.skillName : null) ?? titles[id];
  return `<span class="paint-icon" data-art="${id}" ${name?'role="img" aria-label="'+name+'"':'aria-hidden="true"'} style="--atlas-size:${columns*100}% ${rows*100}%;background-position:${(i%columns)*100/(columns-1)}% ${Math.floor(i/columns)*100/(rows-1)}%"></span>`;
}
// 天赋和它所强化的物品、属性或技能共用图案。
export const talentArt = {
  w_compound:'pig-bank',w_vip:'loyalty',w_stable:'cpu9',w_whalefall:'skill-whale',
  w_tide:'skill-whale',w_lucky:'clover-medal',w_bulk:'hp-bank',
  c_long:'skill-claude',c_closeup:'optics',c_careful:'glasses',c_guard:'antivirus',
  c_shatter:'diamond',c_refuse:'anc',c_restraint:'battery',
  g_hd:'pro8k',g_series:'skill-gpt',g_director:'projector',g_multimodal:'prism',
  g_bigmodel:'bag',g_fast:'rocket',g_remix:'brush',
  ...Object.fromEntries(TALENTS.gemini.map(t=>[t.id,t.id])),
};
export function talentIcon(id) { return icon(talentArt[id] ?? 'lotus'); }

// 升级的三选一卡片和商店履历使用相同的图案，跟装备品阶分开显示。
export const upgradeArt = {
  hp:'ddr5', dmg:'overclock', speed:'ssd', crit:'cpu9', armor:'antivirus', regen:'medkit',
  area:'monitor4k', luck:'clover-medal', beat:'note', interest:'pig-bank', crit2:'radar', skill:'battery',
  pen:'pentest', xp:'course',
};
export function upgradeIcon(id) { return icon(upgradeArt[id] ?? 'evolve'); }

// 同一套剪影用于登场卡和常驻血条。给每个词缀保留文字，避免靠颜色辨认。
const affixMarks = {
  armored: ['#d9e6ff', 'M12 2 3 6v6q1 6 9 10 8-4 9-10V6Z M6 10l6-3 6 3m-12 4 6-3 6 3m-6-3v7'],
  regen: ['#87f8bd', 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z'],
  shield: ['#82efff', 'M4 9h16v12H4z M7 9V7a5 5 0 0 1 10 0v2m-5 5v3'],
  overclock: ['#ffe285', 'M14 2 4 14h7l-1 8 10-13h-7Z'],
  huge: ['#ffc191', 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M4 4l5 5m6 0 5-5M4 20l5-5m6 0 5 5'],
  reinforce: ['#d4b3ff', 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 9v-1a6 6 0 0 1 12 0v1m1-9h7m-3.5-3.5v7'],
  extra: ['#ffacc9', 'M9 4Q10 12 17 13 10 14 9 22 8 14 1 13 8 12 9 4ZM18 2v7m-3.5-3.5h7M19 16v5m-2.5-2.5h5'],
};
export function affixBadge(id) {
  const [color, path] = affixMarks[id];
  const {name, desc} = BOSS_AFFIXES[id];
  return `<span class="affix" data-affix="${id}" style="--badge:${color}" aria-label="${name}，${desc}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>${name}</span>`;
}

export function motes() {
  return '<div class="motes" aria-hidden="true">' + Array.from({length:19},(_,i) =>
    `<i style="left:${(i*47)%100}%;top:${14+i*17%86}%;animation-delay:-${i*1.67}s;animation-duration:${9+i%5*2}s"></i>`
  ).join('') + '</div>';
}

