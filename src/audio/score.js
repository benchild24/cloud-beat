// 一小节 16 步。四地围绕 A–C–F 的上行动机写问答，换景仍使用同一套和声。
// 每行的起音在网格上，最后一个音可以提前收住，给下一句留出呼吸。
function phrase(rhythm, pitches, gate = .91) {
  return pitches.map((notes, bar) => {
    const grid = rhythm[bar % rhythm.length];
    const events = [];
    notes.forEach((n, i) => {
      if (n) events[grid[i]] = [n, ((grid[i + 1] ?? 16) - grid[i]) * gate];
    });
    return events;
  });
}

const meadow = phrase([[0, 6, 8, 14], [0, 4, 8, 12]], [
  [69, 72, 77, 76], [74, 72, 67, 0], [69, 72, 76, 74], [72, 74, 69, 0],
  [70, 69, 67, 65], [64, 67, 72, 76], [74, 72, 69, 77], [79, 77, 74, 72],
]);
// 草原开打后，先以四度跳进提问，第二小节在八度上回答；第八小节留出最后半拍。
const rush = phrase([[0, 3, 6, 8, 10, 14], [0, 2, 4, 8, 11, 14]], [
  [65, 69, 72, 77, 74, 69], [67, 72, 76, 79, 76, 0],
  [69, 72, 76, 81, 79, 76], [77, 76, 74, 69, 72, 0],
  [62, 67, 70, 74, 77, 74], [64, 69, 72, 76, 79, 76],
  [65, 69, 74, 77, 81, 77], [79, 77, 74, 72, 67, 0],
], .74);
const town = phrase([[0, 3, 6, 8, 12], [2, 4, 7, 10, 14]], [
  [69, 72, 74, 77, 74], [72, 67, 69, 72, 74], [76, 72, 69, 67, 72], [65, 69, 72, 74, 0],
  [70, 74, 77, 79, 77], [76, 72, 69, 67, 64], [65, 69, 72, 74, 69], [67, 70, 69, 67, 0],
], .8);
const neon = phrase([[0, 3, 6, 10, 14], [0, 4, 6, 9, 12]], [
  [69, 72, 77, 74, 72], [0, 67, 72, 76, 79], [76, 72, 69, 72, 67], [65, 69, 74, 72, 0],
  [67, 70, 74, 77, 74], [72, 0, 67, 69, 76], [77, 74, 69, 65, 67], [72, 74, 77, 79, 0],
], .74);
const server = phrase([[0, 2, 4, 7, 8, 11, 14], [0, 3, 4, 6, 10, 12, 14]], [
  [69, 72, 77, 74, 65, 69, 74], [72, 67, 64, 67, 72, 79, 0],
  [69, 72, 76, 72, 64, 67, 69], [74, 69, 65, 62, 69, 72, 0],
  [70, 74, 77, 79, 67, 70, 74], [76, 72, 69, 67, 64, 69, 0],
  [65, 69, 74, 77, 74, 69, 65], [67, 72, 74, 77, 79, 72, 0],
], .58);
const siege = phrase([[0, 3, 4, 6, 8, 14], [0, 4, 6, 8, 12, 14]], [
  [62, 69, 74, 77, 81, 79], [77, 74, 72, 70, 65, 0],
  [60, 67, 72, 76, 79, 77], [76, 73, 71, 69, 0, 73],
  [74, 69, 65, 69, 77, 76], [74, 70, 74, 77, 82, 81],
  [79, 76, 72, 67, 76, 74], [73, 76, 79, 81, 76, 73],
], .84);
const cafe = phrase([[2, 6, 8, 14], [0, 6, 10, 14]], [
  [69, 72, 77, 74], [72, 67, 69, 0], [67, 69, 72, 76], [74, 69, 65, 0],
  [62, 65, 69, 70], [72, 67, 64, 0], [65, 69, 74, 77], [74, 72, 67, 0],
], .82);
const themes = { meadow, town, neon, server };
const plucks = [0, 2, 1, 3, 2, 1, 3, 2];
const answer = [3, 2, 1, 0, 2, 1, 3, 1];

// 鼓组只有这一个入口。提前踩中或漏掉的音符照常响，校准偏移只作用于输入。
// 每次调度只读当前格，首领换谱时不会拿到上一次预填的下一小节。
function battle(m, step, t, bar, boss, mini, rage, notes, bass) {
  const { chart, run } = m.game, s = step % 16, sd = m.stepDur;
  const note = chart.notes.find(n => n.step === step);
  const tier = run.resonance || 0, hot = boss || (mini >= 0 && mini < 2);
  const [lead, rhythm, high, answerBus] = m.layers;
  const [left, right] = m.guitars;
  if (note) {
    const at = t + (note.t - step * sd);
    const accent = note.type === 'a';
    const lift = (boss ? 1.08 : 1) * (rage ? 1.045 : 1);
    m.duck(at, accent);
    if (accent) {
      m.kick(m.kit, at, .63 * lift);
      m._noiseHit(m.kit, at, 'highpass', 5800, .63, .28 * lift, note.lv >= 4 ? .21 : .34);
    } else {
      m.snare(m.kit, at, (s % 4 ? .39 : .46) * lift);
    }

    // 重拍咬住根音，反拍在五度与八度之间跳进。闷音吉他随空隙长短收尾。
    const next = chart.notes.find(n => n.step > step);
    const gap = Math.min(4, (next?.step ?? step + 4) - step);
    const root = bass + (accent ? 0 : s >= 13 ? 12 : s % 4 ? 7 : 0);
    m.bass(lead, root, at, sd * gap * .62, accent ? .217 : .158);
    const gate = sd * Math.min(gap * .81, accent ? 3.3 : 1.52);
    m.drive(left, root, at, gate, hot ? .151 : .122, -6);
    if (hot || tier >= 1) m.drive(right, root + 7, at, gate, hot ? .111 : .08, 7);
    if (hot && tier >= 1) m._tone(right, 'guitar', root + 12, at, gate, .066, .011, .23);
    if (tier >= 2) m.guitar(rhythm, notes[plucks[s >> 1]], at, gate, .081);
    if (tier >= 3) m.chip(right, notes[answer[s >> 1]] + 12, at, .087, .044);
    if (tier >= 4 && accent) m.synth(left, notes[1] + 12, at, sd * 3, .085);
    if (tier >= 5 && accent) m.bell(rhythm, notes[2] + 12, at, .43, .073, 2);
    if (tier >= 6) m.drive(right, root + 12, at, gate * .87, .057, 11);
    if (tier >= 7) m.arp(left, notes[plucks[s >> 1]] + 12, at, sd, .044);
  }
  // 无鼓的准备小节也有上行引子。四区保留各自主奏，隔八小节用低八度回答。
  const theme = boss ? siege : m.area === 'meadow' ? rush : themes[m.area];
  const line = theme[bar % 8][s];
  if (line) {
    const [pitch, len] = line;
    const voice = boss ? 'synth' : {meadow:'flute',town:'accordion',neon:'synth',server:'chip'}[m.area];
    const low = !hot && (bar & 8) && s >= 8;
    m[low ? 'guitar' : voice](lead, pitch - (low ? 12 : 0), t, len * sd, hot ? .124 : .098);
    m.drive(right, pitch - 12, t, len * sd * .93, hot ? .089 : .059, 4);
    if (boss) m.drive(left, pitch, t, len * sd * .9, .071, -4);
  }
  // 接近关底时出现低声部的上行回答，首领战在小调属和弦上收紧。
  if (m.depth >= 3 && (bar & 1) && (s === 8 || s === 11 || s === 14)) {
    const tone = s === 8 ? 0 : s === 11 ? 1 : 2;
    m._tone(answerBus, 'reed', notes[tone], t, sd * 1.76, .074, .029, .71, -5);
  }
  if (!hot && m.area === 'town' && !(s % 8)) m.piano(rhythm, notes[1], t, sd * 3, .091);
  if (!s) m.strings(lead, notes, t, m.barDur, hot ? .023 : .014);
  // 后半句爬升至下一和弦，狂暴加倍分解速度。伴奏用软起音，不模拟额外的拍点。
  if ((hot || m.depth >= 2 || bar % 4 === 3) && (rage || !(s % 2))) {
    const j = rage ? s : s >> 1;
    const pitch = notes[[0,1,2,1,0,1,2,3][j % 8]] + (rage && s >= 8 ? 12 : 0);
    m._tone(high, 'synth', pitch, t, sd * (rage ? .84 : 1.55), rage ? .084 : .057, .023, .39);
    if (rage) m.chip(s % 2 ? right : left, pitch - 12, t, sd * .69, .05);
  }
  if (hot && !(s % 2)) m.drive(rhythm, bass + [0,0,12,7,0,0,7,12][s >> 1], t, .131, rage ? .093 : .065, 0);
}

export function arrange(m, step, t, bar, boss, mini, rage) {
  const s = step % 16, sd = m.stepDur;
  const { notes, bass } = m.chordAt(step);
  const [lead, rhythm] = m.layers;
  const area = m.area;
  const fighting = m.game?.state === 'combat' || m.game?.state === 'arming';
  const turn = (bar & 8) !== 0;
  const key = (i, oct = 0) => notes[i] + oct * 12;
  if (m.mode === 'cafe') {
    // 轻微摇摆只作用于演奏，不挪动战斗时钟。
    const at = t + (s % 4 === 2 ? sd * .49 : 0);
    if (s === 0 || s === 8) m.upright(rhythm, bass + (s ? 7 : 0), at, sd * 6, .19);
    if (s === 0 || s === 6 || s === 12) {
      for (let i = 1; i < 4; i++) m.piano(lead, key(i), at + i * .012, sd * (s === 0 ? 4 : 2), .059);
    }
    if (s === 4 || s === 12) m.brush(rhythm, at, .045);
    const note = cafe[bar % 8][s];
    if (note && (!turn || s < 9)) m.piano(lead, note[0], at, sd * note[1], .154);
    return;
  }
  if (fighting) return battle(m, step, t, bar, boss, mini, rage, notes, bass);

  // 标题、选人和过关的轻编制。
  if (!s) m.strings(lead, notes, t, m.barDur, .019);
  if (!(s % 2)) m.guitar(lead, s ? key((turn ? answer : plucks)[s >> 1]) : bass + 12, t, sd * 4, .098);
  const line = themes[area][bar % 8][s];
  if (line) m.flute(lead, line[0], t, line[1] * sd, .094);
}
