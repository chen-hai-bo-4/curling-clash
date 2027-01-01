/* ============================================================
 * Curling Clash V3 — ai.js
 * AI 对手：蒙特卡洛模拟选球
 * 对候选投掷（角度/力度/旋转）做批量离线模拟，按局面评估函数择优
 * ============================================================ */
(function () {
  'use strict';
  const P = () => window.Physics;
  const C = () => window.Physics.C;

  /* ---- 局面评估：越大越利于 aiTeam ---- */
  function evaluate(stones, aiTeam) {
    const c = C();
    const sc = P().scoreEnd(stones);
    let v = 0;
    if (sc.team !== null) v += (sc.team === aiTeam ? 1 : -1) * (10 + sc.points * 6);
    // 距圆心最近壶优势
    let bestD = [Infinity, Infinity];
    for (const s of stones) {
      if (!s.active) continue;
      const d = Math.hypot(s.x - c.TEE_X, s.y - c.TEE_Y);
      if (d < bestD[s.team]) bestD[s.team] = d;
    }
    if (bestD[aiTeam] < bestD[1 - aiTeam]) v += 3;
    // 圆心附近占位价值 + 中路防守壶价值
    for (const s of stones) {
      if (!s.active) continue;
      const d = Math.hypot(s.x - c.TEE_X, s.y - c.TEE_Y);
      const mine = s.team === aiTeam ? 1 : -1;
      if (d < c.HOUSE_R) v += mine * Math.max(0, 1.6 - d * 0.8);
      if (P().inFGZ(s) && Math.abs(s.x - c.TEE_X) < 0.9) v += mine * 0.9;
    }
    return v;
  }

  /* ---- 生成候选投掷模板 ---- */
  function candidates(stones, aiTeam, hammer) {
    const c = C();
    const list = [];
    const opp = 1 - aiTeam;
    const oppStones = stones.filter(s => s.active && s.team === opp);

    // 1) 旋进大本营（draw）：瞄准圆心及周边 8 个偏移点
    const drawPts = [[0, 0], [0.45, 0.3], [-0.45, 0.3], [0.6, -0.5], [-0.6, -0.5],
                     [0.9, 0.9], [-0.9, 0.9], [0, 1.2]];
    for (const [ox, oy] of drawPts) {
      const tx = c.TEE_X + ox, ty = c.TEE_Y + oy;
      const ang = Math.atan2(tx - c.RELEASE_X, ty - c.RELEASE_Y);
      // 力度由距离反推：v = sqrt(2*mu*g*d)，留弧线修正余量
      const d = Math.hypot(tx - c.RELEASE_X, ty - c.RELEASE_Y);
      const v = Math.sqrt(2 * c.MU * c.G * d) * 1.005;
      const power = Math.min(1, Math.max(0, (v / c.V_MAX - 0.35) / 0.65));
      list.push({ angle: ang, power, curl: 0.55 * (Math.random() < 0.5 ? 1 : -1), tag: 'draw' });
    }

    // 2) 占位防守（guard）：中路/边路，停在前卫线后
    for (const gx of [0, 0.7, -0.7, 1.3, -1.3]) {
      const ty = c.FAR_HOG + 0.9 + Math.random() * 1.2;
      const ang = Math.atan2(gx - c.RELEASE_X, ty - c.RELEASE_Y);
      const d = Math.hypot(gx - c.RELEASE_X, ty - c.RELEASE_Y);
      const v = Math.sqrt(2 * c.MU * c.G * d) * 1.01;
      const power = Math.min(1, Math.max(0, (v / c.V_MAX - 0.35) / 0.65));
      list.push({ angle: ang, power, curl: 0, tag: 'guard' });
    }

    // 3) 击打（takeout）：瞄准每个对手壶
    for (const t of oppStones) {
      const dx = t.x - c.RELEASE_X, dy = t.y - c.RELEASE_Y;
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dx, dy);
      // 击打力度：到达后仍保留动能
      const v = Math.sqrt(2 * c.MU * c.G * d + 1.1);
      const power = Math.min(1, Math.max(0, (v / c.V_MAX - 0.35) / 0.65));
      list.push({ angle: ang, power: Math.min(1, power + 0.12), curl: 0, tag: 'takeout' });
    }

    // 4) Hammer 最后一壶倾向：控制圆心
    if (hammer && !oppStones.length) {
      list.push({ angle: 0, power: 0.62, curl: 0.4, tag: 'hammer-draw' });
    }
    return list;
  }

  /**
   * 蒙特卡洛选球
   * stones: 当前场上壶阵; aiTeam; hammer: 是否最后一壶
   * samples: 每个候选的模拟次数（难度）
   * 返回最佳 { angle, power, curl, tag, score }
   */
  function chooseShot(stones, aiTeam, hammer, samples) {
    const cands = candidates(stones, aiTeam, hammer);
    const active = stones.filter(s => s.active);
    let best = null;

    for (const cand of cands) {
      let total = 0, n = Math.max(4, Math.round(samples / cands.length) + 1);
      for (let i = 0; i < n; i++) {
        // 注入执行误差，模拟不确定性（蒙特卡洛采样核心）
        const noisy = {
          angle: cand.angle + (Math.random() - 0.5) * 0.012,
          power: Math.min(1, Math.max(0, cand.power + (Math.random() - 0.5) * 0.05)),
          curl: cand.curl + (Math.random() - 0.5) * 0.2,
        };
        const r = P().simulate(noisy, active, aiTeam);
        let v = evaluate(r.final, aiTeam);
        // 策略偏好微调
        if (cand.tag === 'guard' && active.length < 4) v += 1.2;
        if (cand.tag === 'takeout' && r.stone.active === false) v -= 0.4; // 自损惩罚
        total += v;
      }
      const avg = total / n;
      if (!best || avg > best.score) best = { ...cand, score: avg };
    }
    // 决策噪声：低难度偶尔选次优
    if (samples < 40 && Math.random() < 0.18 && best) {
      best.angle += (Math.random() - 0.5) * 0.03;
      best.power = Math.min(1, Math.max(0, best.power + (Math.random() - 0.5) * 0.08));
    }
    return best;
  }

  window.AI = { chooseShot, evaluate };
})();
