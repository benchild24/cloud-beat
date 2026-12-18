// 节拍谱面 + 踩拍连击。
// 只有一个键：空格（只负责踩拍）。谱面就是音乐的鼓点：配乐按谱面打底鼓和军鼓，
// 玩家跟着音乐踩，不需要盯节拍轨。难度越高、关卡越后、Boss 战时节奏越复杂：
// 四分 → 八分 → 切分（3-3-2）→ 前倚音 → 少量十六分。
// 连续踩中（完美或不错）累积连击；漏拍、乱按、受伤都会打断。连击到档位后全部伤害乘系数。

// 一小节 16 个十六分位置。a = 重拍（底鼓 + 镲，完美时有冲击波），t = 普通拍（军鼓 / 底鼓），. = 空
// 只用好“听”的节奏：每小节最多 9 个音，十六分只在高等级以成对的前倚音出现。
export const PATTERNS = [
  // 0：四分音符
  ['a...t...a...t...', 'a...t...a...t...', 'a...t...a.......'],
  // 1：四分 + 偶尔八分
  ['a...t...a.t.t...', 'a...t.t.a...t...', 'a...t...a...t.t.'],
  // 2：八分摇滚
  ['a.t.t...a.t.t...', 'a...t.t.a...t.t.', 'a.t...t.a.t...t.'],
  // 3：切分 3-3-2
  ['a..t..t.a..t..t.', 'a..t..t.a...t...', 'a..t..t.a.t.t...'],
  // 4：切分 + 弱起
  ['a..t..t.a..t.tt.', 'a..t.tt.a..t..t.', 'a.t..tt.a.t..t..'],
  // 5：前倚音（十六分成对）
  ['a..tt.t.a..tt.t.', 'a.ta..t.a.ta..t.', 'att.t.t.att.t...'],
  // 6：噩梦 Boss
  ['a.tt.ta.a.tt.tt.', 'att.t.tta..tt.t.', 'a.tta.t.att.t.t.'],
];
export const CHART_MAX = PATTERNS.length - 1;

// 谱面等级：难度基础 + 关卡进度 + Boss 战加成
export function chartLevel(diffChart, levelIdx, ctx) {
  let lv = diffChart + (levelIdx >= 4 ? 2 : levelIdx >= 2 ? 1 : 0);
  if (ctx === 'mini') lv += 1;
  if (ctx === 'boss') lv += 1;
  if (ctx === 'enraged') lv += 2;
  return Math.max(0, Math.min(CHART_MAX, lv));
}

export function barPattern(lv, rnd = Math.random) {
  const list = PATTERNS[lv];
  return list[Math.floor(rnd() * list.length)].padEnd(16, '.');
}

// ---------------- 连击档位 ----------------
// n：需要的连续踩中数；mult：全部伤害倍率。默认最多到第 5 档（resMax），饰品可以提高上限。
export const COMBO_TIERS = [
  { n: 0, mult: 1 },
  { n: 5, mult: 1.15 },
  { n: 10, mult: 1.3 },
  { n: 20, mult: 1.5 },
  { n: 35, mult: 1.75 },
  { n: 55, mult: 2.0 },
  { n: 80, mult: 2.3 },
  { n: 110, mult: 2.6 },
];
export function comboTier(streak, maxTier) {
  let t = 0;
  for (let i = 1; i < COMBO_TIERS.length && i <= maxTier; i++) if (streak >= COMBO_TIERS[i].n) t = i;
  return t;
}
// resBonus（麦克风、监听音箱等）：每档额外 +x
export function comboMult(tier, resBonus = 0) { return COMBO_TIERS[tier].mult + tier * resBonus; }

// ---------------- 连击里程碑 ----------------
// 连续踩中到 n 时放一次全屏演出 + 冲击波（R 半径，dmg 基础伤害，skill 技能充能，clear 清掉敌弹）。
// 100 以后每 50 连击再放一次最高级。受伤掉档后重新爬回来不会重复触发，断连清零后才重新算。
export const HYPE = [
  { n: 10, R: 6, dmg: 20, skill: 10 },
  { n: 30, R: 9, dmg: 45, skill: 20 },
  { n: 50, R: 13, dmg: 80, skill: 35, clear: true },
  { n: 100, R: 22, dmg: 160, skill: 100, clear: true },
];
export function hypeLevel(streak) {
  if (streak > 100) return streak % 50 === 0 ? 3 : -1;
  return HYPE.findIndex((h) => h.n === streak);
}

// ---------------- 谱面 ----------------
// 音符用歌曲时间（秒）定位，和 music.songTime() 对齐。
export class Chart {
  constructor() { this.reset(); }
  reset() { this.notes = []; this.lastBar = -1; }
  // 生成到 uptoBar（含）。levelFn(bar) 返回该小节的谱面等级；返回 -1 表示这一小节不出音符
  fill(uptoBar, stepDur, levelFn, rnd = Math.random) {
    while (this.lastBar < uptoBar) {
      const bar = ++this.lastBar;
      const lv = levelFn(bar);
      if (lv < 0) continue;
      const pat = barPattern(lv, rnd);
      for (let s = 0; s < 16; s++) {
        const c = pat[s];
        if (c === '.') continue;
        this.notes.push({ t: (bar * 16 + s) * stepDur, type: c, state: 0, lv, step: bar * 16 + s });
      }
    }
  }
  // 找离 t 最近的、还没判定的音符（窗口内）
  nearest(t, win) {
    let best = null, bd = win;
    for (const n of this.notes) {
      if (n.state) continue;
      const d = Math.abs(n.t - t);
      if (d <= bd) { bd = d; best = n; }
      if (n.t - t > win) break;
    }
    return best;
  }
  // 过期的音符标记为漏拍，返回漏掉的个数
  // win 可以是数字，也可以是 (音符) => 窗口，和按键判定用同一个窗口
  expire(t, win) {
    let missed = 0;
    for (const n of this.notes) {
      const w = typeof win === 'function' ? win(n) : win;
      if (n.t > t - 0.05) break;
      if (!n.state && n.t <= t - w) { n.state = 3; missed++; }
    }
    // 丢掉很早的音符
    if (this.notes.length > 200) this.notes = this.notes.filter((n) => n.t > t - 2);
    return missed;
  }
}
