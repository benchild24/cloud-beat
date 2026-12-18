// 角色、天赋、局外成长。物品在 items.js，关卡和怪物在 levels.js（这里统一再导出一份，旧代码照常引用）。
export { ITEMS, TIERS, TAGS, COMBOS, KIND_NAME, describe } from './items.js';
export { ENEMIES, ELITE, ELITE_AFFIXES, LEVELS, BOSSES, MINIBOSSES, AREAS, TALENT_LEVELS } from './levels.js';

export const CHARACTERS = {
  whale: {
    name: '鲸鱼娘', model: 'DeepSeek', color: '#4f7fe0', hp: 40, speed: 5.4,
    tagline: '性价比之星 · 稳定可靠',
    passive: '性价比：商店 8 折，碎片掉落 +25%；每关结束每 10 碎片给 1 利息（最多 +8）。稳定发挥：伤害 +20%，但不会暴击。',
    skillName: '大饭团', skill: '朝怪物滚出一个巨大的饭团，碾过一路，最后大爆炸，炸出一圈小饭团往外滚，还会掉下能吃的饭粒（各回 1 血）。手里碎片越多，饭团越香（伤害越高）。',
    start: ['speaker', 'floppy', 'memo'],
  },
  claude: {
    name: 'Claude 娘', model: 'Claude', color: '#e0844f', hp: 34, speed: 5.8,
    tagline: '冷静克制 · 分镜控场',
    passive: '安全守则：武器命中有 8% 几率让怪物定格 1 拍；每关开局获得 1 层护盾，之后每 8 小节补 1 层（最多 2 层）。',
    skillName: '分镜冻结', skill: '框出一个分镜框，框内怪物定格 2 小节，定格中受到伤害 +30%；定格结束时一刀斩，框里所有怪挨一刀。',
    start: ['keycap', 'projector', 'paste'],
  },
  gpt: {
    name: '龙娘', model: 'GPT', color: '#7fc8b8', hp: 30, speed: 6.1,
    tagline: '全能创作 · 图像与视频',
    passive: '什么都会一点：背包扩容比别人早一档。一图胜千言：每 2 小节自动画出一个贴纸炮台。',
    skillName: '视频回放', skill: '生成一个录像分身，4 小节内重放你所有武器的攻击。',
    start: ['mouse', 'printer', 'pad'],
  },
  gemini: {
    name: 'Gemini 娘', model: 'Gemini', color: '#7864b6', hp: 32, speed: 5.8,
    tagline: '双生星光 · 长上下文',
    passive: '双生：星光分身跟在身后，复制本体一半的武器攻击（炮台和环绕物除外），本体伤害 -35%。重拍（金星）踩出完美时自动和分身换位，并炸开星光',
    skillName: '星链', skill: '在你和分身之间拉起一道星链，持续 2 小节：扫到的怪每半拍受到伤害，期间分身复制 100% 攻击。',
    start: ['cd', 'monitor4k', 'glasses'],
  },
};

// 角色天赋：第 2、5、8 关结束后三选一，只影响这个角色
export const TALENTS = {
  whale: [
    { id: 'w_compound', name: '复利', desc: '利息上限 8 → 16，每 8 碎片就给 1 利息（原来 10）。' },
    { id: 'w_vip', name: '大客户', desc: '商店再便宜 10%（7 折），每次进商店第一次刷新免费。' },
    { id: 'w_stable', name: '稳定输出', desc: '「稳定发挥」的伤害加成 +20% → +35%。' },
    { id: 'w_whalefall', name: '吃饱饱', desc: '扔出大饭团时回复 20% 最大生命。' },
    { id: 'w_tide', name: '加饭', desc: '大饭团之后 1 拍，再滚出一个 60% 伤害的小饭团。' },
    { id: 'w_lucky', name: '招财', desc: '碎片掉落 +25% → +45%。' },
    { id: 'w_bulk', name: '量大管饱', desc: '最大生命 +12，受到伤害 -1。' },
  ],
  claude: [
    { id: 'c_long', name: '长镜头', desc: '分镜冻结持续 +1 小节，框更大。' },
    { id: 'c_closeup', name: '特写', desc: '定格中的怪物受到的伤害 +30% → +65%。' },
    { id: 'c_careful', name: '三思', desc: '武器命中时定格怪物的几率 8% → 15%。' },
    { id: 'c_guard', name: '安全护栏', desc: '护盾上限 2 → 3，每 6 小节补 1 层（原来 8）。' },
    { id: 'c_shatter', name: '碎冰', desc: '定格中的怪被打败时碎裂，伤害周围的怪物。' },
    { id: 'c_refuse', name: '拒绝请求', desc: '护盾挡下攻击时，让周围 4 米的怪物定格 1 小节。' },
    { id: 'c_restraint', name: '克制', desc: '每次「完美」踩拍，技能充能 +8。' },
  ],
  gpt: [
    { id: 'g_hd', name: '高清重绘', desc: '贴纸炮台伤害 +60%，同时最多 4 座。' },
    { id: 'g_series', name: '连续剧', desc: '视频回放一次生成 2 个分身。' },
    { id: 'g_director', name: '导演剪辑版', desc: '分身伤害 70% → 100%，持续时间 +2 小节。' },
    { id: 'g_multimodal', name: '多模态', desc: '背包里每有一种不同的武器，全部伤害 +5%。' },
    { id: 'g_bigmodel', name: '更大的模型', desc: '背包立刻多 1 列（可以超过 3×3）。' },
    { id: 'g_fast', name: '快速出图', desc: '所有炮台射速翻倍。' },
    { id: 'g_remix', name: '二创', desc: '每拍踩出「完美」，在原地贴一个贴纸炮台。' },
  ],
  gemini: [
    { id: 'm_context', name: '长上下文', desc: '分身复制的伤害 50% → 70%。' },
    { id: 'm_flash', name: '星光闪现', desc: '普通拍踩出完美也会换位，并炸开星光。' },
    { id: 'm_guard', name: '安全换位', desc: '换位后无敌时间更长，并回复 2 点生命。' },
    { id: 'm_link', name: '双核', desc: '星链持续 +1 小节，伤害 +50%。' },
    { id: 'm_crack', name: '星座解析', desc: '被星链扫到的怪，1 拍内护甲归零。' },
    { id: 'm_three', name: '三体', desc: '再多一个分身（两个分身各复制 40%，有长上下文时 55%）。' },
    { id: 'm_pro', name: '2.5 Pro', desc: '技能充能 +30%；每次完美重音再充能 +10。' },
  ],
};

// 局外成长（星之种子）
export const META_UPGRADES = [
  { id: 'hp', name: '更结实', desc: '最大生命 +5', max: 3, cost: [5, 10, 15] },
  { id: 'shards', name: '零花钱', desc: '开局碎片 +10', max: 3, cost: [4, 8, 12] },
  { id: 'reroll', name: '熟客', desc: '商店刷新费 -1', max: 2, cost: [6, 12] },
  { id: 'luck', name: '老顾客', desc: '幸运 +1（商店更容易出高品阶）', max: 1, cost: [20] },
];
