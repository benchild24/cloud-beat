// 音频提前排下一拍，画面在这一拍内收拢。只读当前阶段，不执行招式。
// _bossStep 在 onBar 增加 bars 之前排队，所以跨小节时仍读这一刻的 bars。
export function attackOn(game, e, step, anticipate = false) {
  if (e.hp <= 0 || game.isFrozen(e)) return null;
  const bars = e.bars || 0;
  let cue = null;
  for (const m of game.bossMods(e)) {
    if (m.k === 'charge' && step === 0 && (e.charging || (anticipate && bars % m.every === 0))) return m;
    if (m.k === 'spiral' && step % 2 === 0) cue ??= m;
    if (bars % (m.every || 1)) continue;
    if ((m.k === 'fan' || m.k === 'ring') && m.at.includes(step)) return m;
    if (step === 0 && bars > 0 && (m.k === 'teleport' || m.k === 'slow')) cue = m;
  }
  return cue;
}

// 关闭按钮雨已有实际落点和两拍的倒计时，不能在首领刚起手时提示闪避。
export function warnOnBeat(m, step, time) {
  const g = m.game;
  if (g?.state !== 'combat' || step % 4) return;
  const s = step % 16;
  let ready = false, strike = false, spiral = false;
  for (const e of g.bosses) {
    const next = attackOn(g, e, (s + 4) % 16, true);
    const now = attackOn(g, e, s);
    if (next && next.k !== 'spiral') ready = true;
    if (now?.k === 'spiral') spiral = true;
    else if (now) strike = true;
  }
  const ahead = time - m.startTime - m.songTime();
  for (const x of g.xmarks) {
    if (x.done) continue;
    const left = x.hitBeat != null ? (x.hitBeat - step / 4) * m.beatDur : x.dur - x.t - ahead;
    if (Math.abs(left - m.beatDur) < m.beatDur * .5) ready = true;
    if (Math.abs(left) < m.beatDur * .5) strike = true;
  }
  // 合并同拍预警。出招使用下滑音，给谱面的鼓组留出起音。
  if (ready) {
    m.warningBeat = step / 4 + 1;
    m.sfx('warning', { time });
  }
  if (strike) {
    m.strikeBeat = step / 4;
    m.sfx('strike', { time });
  }
  else if (spiral && !ready) m.marimba(m.sfxBus, 65, time, .068);
}
