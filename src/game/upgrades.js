// 升级（经验满了，在每关结束时选）：三选一的属性成长。属性只占胜负的三成左右，物品和摆放是七成。
// 旧注释：每关结束的“系统升级”：三选一的属性成长（类似土豆兄弟的升级）。
// 品阶按关卡的商店概率随机：越往后越容易出蓝、橙。数值按品阶 [白, 绿, 蓝, 橙]。
import { rollTier } from './levels.js';

export const UPGRADES = [
  { id: 'hp', name: '内存扩容', stat: 'maxHp', v: [3, 5, 7, 10], fmt: (v) => `最大生命 +${v}` },
  { id: 'dmg', name: '超频', stat: 'dmg', v: [0.03, 0.05, 0.07, 0.1], fmt: (v) => `全部伤害 +${Math.round(v * 100)}%` },
  { id: 'speed', name: '固态加速', stat: 'speed', v: [0.03, 0.04, 0.06, 0.08], fmt: (v) => `移动速度 +${Math.round(v * 100)}%` },
  { id: 'crit', name: '分支预测', stat: 'crit', v: [0.02, 0.03, 0.05, 0.07], fmt: (v) => `暴击率 +${Math.round(v * 100)}%` },
  { id: 'armor', name: '防火墙规则', stat: 'armor', v: [1, 1.5, 2, 3], fmt: (v) => `护甲 +${v}` },
  { id: 'regen', name: '自动修复', stat: 'regen', v: [0.08, 0.12, 0.2, 0.3], fmt: (v) => `每小节回 ${v} 血` },
  { id: 'area', name: '高分辨率', stat: 'area', v: [0.04, 0.06, 0.09, 0.12], fmt: (v) => `攻击范围 +${Math.round(v * 100)}%` },
  { id: 'luck', name: '玄学调参', stat: 'luck', v: [0.3, 0.5, 0.8, 1.2], fmt: (v) => `幸运 +${v}（商店更容易出高品阶）` },
  { id: 'beat', name: '节拍校准', stat: 'perfWin', v: [0.004, 0.007, 0.01, 0.014], fmt: (v) => `完美判定 +${Math.round(v * 1000)} 毫秒` },
  { id: 'interest', name: '理财插件', stat: 'interest', v: [1, 1, 2, 3], fmt: (v) => `利息上限 +${v}` },
  { id: 'crit2', name: '精准打击', stat: 'critDmg', v: [0.08, 0.12, 0.18, 0.25], fmt: (v) => `暴击伤害 +${Math.round(v * 100)}%` },
  { id: 'pen', name: '漏洞利用', stat: 'armorPen', v: [0.6, 1, 1.5, 2.2], fmt: (v) => `破甲 +${v}` },
  { id: 'xp', name: '自学', stat: 'xpPct', v: [0.08, 0.12, 0.18, 0.25], fmt: (v) => `经验 +${Math.round(v * 100)}%` },
  { id: 'skill', name: '后台加速', stat: 'skillRate', v: [0.06, 0.1, 0.14, 0.2], fmt: (v) => `技能充能 +${Math.round(v * 100)}%` },
];

// 三个选项：一张保命的（生命 / 护甲 / 回复）+ 两张其他的
export function rollUpgrades(levelIdx, luck = 0) {
  const SURV = ['hp', 'armor', 'regen'];
  const survive = UPGRADES.filter((u) => SURV.includes(u.id));
  const pool = UPGRADES.filter((u) => !SURV.includes(u.id));
  const out = [survive[Math.floor(Math.random() * survive.length)]];
  while (out.length < 3) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out.map((u) => { const tier = rollTier(levelIdx, luck); return { ...u, tier, value: u.v[tier], text: u.fmt(u.v[tier]) }; });
}

// 把选中的升级累计到 run.bonus（computeLoadout 的第 5 个参数）
export function applyUpgrade(bonus, up) { bonus[up.stat] = (bonus[up.stat] || 0) + up.value; }
