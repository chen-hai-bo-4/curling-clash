/* ============================================================
 * Curling Clash V3 — main.js
 * 游戏主循环与状态机：菜单→瞄准→蓄力→投掷(扫冰)→AI→局结算→终场
 * 含 FGZ 规则、Hammer 转换、多镜头调度、AI 对 AI 观战/自测模式
 * ============================================================ */
(function () {
  'use strict';
  const P = window.Physics, C = P.C;

  /* ---------------- 全局状态 ---------------- */
  const G = {
    phase: 'menu',          // menu|aim|charging|throwing|ai-think|settle|final
    demo: false,            // AI 对 AI
    totalEnds: 4,
    aiSamples: 60,
    endNum: 1,
    stones: [],             // 当前局场上壶
    thrownCount: 0,         // 本局已投数
    throwTeam: 0,
    hammer: 0,              // 后手队（第1局默认红队）
    scores: [[], []],       // 每局得分
    totals: [0, 0],
    names: ['红队 YOU', '黄队 CPU'],
    thrownStone: null,
    trajectory: null,
    aiming: null,           // {angle, power, curl}
    sweeping: false,
    camMode: 'auto', camOverride: null,
    timeScale: 1,
    lastTrajCalc: 0,
  };

  const params = new URLSearchParams(location.search);
  const AUTOTEST = params.get('autotest') === '1';
  window.__TEST = { errors: [] };
  window.addEventListener('error', e => window.__TEST.errors.push(String(e.message)));

  /* ---------------- 相机 ---------------- */
  function updateCamera() {
    if (G.camOverride) { window.Renderer.setCamera(G.camOverride, G.thrownStone); return; }
    if (G.phase === 'throwing' && G.thrownStone && G.thrownStone.active) {
      if (G.thrownStone.y > C.FAR_HOG - 2 || G.thrownCount >= 6)
        window.Renderer.setCamera('house');
      else window.Renderer.setCamera('follow', G.thrownStone);
    } else if (G.thrownCount >= 6) {
      window.Renderer.setCamera('house');
    } else {
      window.Renderer.setCamera('wide');
    }
  }

  /* ---------------- 瞄准（屏幕→世界反变换） ---------------- */
  function screenToWorld(sx, sy) {
    const cam = window.Renderer.cam;
    return { x: cam.cx + (sy - 400) / cam.s, y: cam.cy + (sx - 640) / cam.s };
  }
  function computeAim(power) {
    const w = screenToWorld(window.Input.state.mouseX, window.Input.state.mouseY);
    let ang = Math.atan2(w.x - C.RELEASE_X, w.y - C.RELEASE_Y);
    ang = Math.max(-0.28, Math.min(0.28, ang));
    return { angle: ang, power, curl: window.Input.state.curl };
  }

  /* ---------------- 投掷执行 ---------------- */
  function executeThrow(team, shot) {
    const s = P.makeStone(C.RELEASE_X, C.RELEASE_Y, team);
    const v = C.V_MAX * (0.35 + 0.65 * shot.power);
    s.vx = Math.sin(shot.angle) * v;
    s.vy = Math.cos(shot.angle) * v;
    s.curl = shot.curl; s.thrown = true;
    G.stones.push(s);
    G.thrownStone = s;
    G.thrownCount++;
    G.phase = 'throwing';
    G.trajectory = null; G.aiming = null;
    window.UI.powerBar(false);
    window.Audio2.startSlide();
    window.UI.banner(team === 0 ? '红队投掷' : '黄队投掷', 1200);
  }

  /* ---------------- FGZ 校验 ---------------- */
  function checkFGZ(before) {
    if (G.thrownCount > C.FGZ_STONES) return; // 前5壶受保护
    for (const prev of before) {
      if (prev.team !== G.throwTeam && P.inFGZ(prev)) {
        const now = G.stones.find(s => s.id === prev.id);
        if (!now || !now.active) {
          // 违例：恢复被击出的防守壶，移除投掷壶
          if (now) { now.x = prev.x; now.y = prev.y; now.vx = now.vy = 0; now.active = true; now.moving = false; }
          else G.stones.push(Object.assign({}, prev, { vx: 0, vy: 0, moving: false }));
          if (G.thrownStone) G.thrownStone.active = false;
          window.UI.banner('⚠ FGZ 违例：前 5 壶不得击落对手防守壶！', 2600);
          return;
        }
      }
    }
  }

  /* ---------------- 回合推进 ---------------- */
  function nextTurn() {
    G.thrownStone = null;
    window.Audio2.stopSlide();
    if (G.thrownCount >= C.STONES_PER_TEAM * 2) { settleEnd(); return; }
    // 非后手队先投，双方交替
    G.throwTeam = (G.thrownCount % 2 === 0) ? (1 - G.hammer) : G.hammer;
    window.UI.updateScoreboard(G.names, G.totals, G.scores, G.endNum - 1, G.hammer);

    const isAI = G.demo || G.throwTeam === 1;
    if (isAI) {
      G.phase = 'ai-think';
      const delay = G.demo ? 350 : 900;
      setTimeout(() => {
        if (G.phase !== 'ai-think') return;
        const hammerLast = G.thrownCount === C.STONES_PER_TEAM * 2 - 1 && G.throwTeam === G.hammer;
        const shot = window.AI.chooseShot(G.stones, G.throwTeam, hammerLast, G.aiSamples);
        executeThrow(G.throwTeam, shot);
      }, delay);
    } else {
      G.phase = 'aim';
      window.Input.resetCurl();
      window.UI.banner('你的回合 — 移动鼠标瞄准，按住左键蓄力', 2200);
    }
  }

  /* ---------------- 局结算 ---------------- */
  function settleEnd() {
    const r = P.scoreEnd(G.stones);
    if (AUTOTEST) {
      (window.__TEST.ends = window.__TEST.ends || []).push({
        end: G.endNum, score: { team: r.team, points: r.points },
        stones: G.stones.map(s => ({ t: s.team, x: +s.x.toFixed(2), y: +s.y.toFixed(2), a: s.active })),
      });
      document.body.setAttribute('data-test', JSON.stringify(window.__TEST.ends));
    }
    if (r.team === null) {
      G.scores[0][G.endNum - 1] = 0; G.scores[1][G.endNum - 1] = 0;
    } else {
      G.scores[r.team][G.endNum - 1] = r.points;
      G.scores[1 - r.team][G.endNum - 1] = 0;
      G.totals[r.team] += r.points;
      G.hammer = 1 - r.team; // 未得分方获得后手
    }
    window.UI.updateScoreboard(G.names, G.totals, G.scores, G.endNum - 1, G.hammer);
    window.Audio2.cheer(false);
    G.phase = 'settle';
    window.Renderer.setCamera('house');

    const detail = r.team === null
      ? '空局 — 双方均未得分，后手保留。'
      : `${G.names[r.team]} 本局得 <b>${r.points}</b> 分 · 后手转换给 ${G.names[G.hammer]}`;
    const isFinal = G.endNum >= G.totalEnds;

    if (AUTOTEST) { isFinal ? finishMatch() : nextEnd(); return; }

    setTimeout(() => {
      if (isFinal) { finishMatch(); return; }
      window.UI.showSettle(
        `第 ${G.endNum} 局结束`,
        `<span style="color:#d63a2f">${G.totals[0]}</span> : <span style="color:#e8b61a">${G.totals[1]}</span>`,
        detail, false,
        act => { if (act === 'menu') backToMenu(); else if (act === 'restart') restart(); else nextEnd(); }
      );
    }, 1400);
  }

  function nextEnd() {
    G.endNum++;
    G.stones = []; G.thrownCount = 0; G.thrownStone = null;
    window.UI.hideSettle();
    window.UI.banner(`第 ${G.endNum} 局 · ${G.names[1 - G.hammer]} 先手`, 2000);
    nextTurn();
  }

  function finishMatch() {
    G.phase = 'final';
    const win = G.totals[0] === G.totals[1] ? -1 : (G.totals[0] > G.totals[1] ? 0 : 1);
    const title = win === -1 ? '平局！' : (win === 0 ? '胜利！' : '惜败');
    if (!AUTOTEST) {
      window.Audio2.cheer(true);
      window.UI.victory(win === 0 ? 'VICTORY!' : win === 1 ? 'DEFEAT' : 'DRAW',
        win === 0 ? '#ffd34d' : '#cfe0ee');
    }
    const perEnd = G.scores[0].map((s, i) => `第${i + 1}局 ${s}-${G.scores[1][i]}`).join(' · ');
    const detailHtml = `${perEnd}<br>总比分 <b>${G.totals[0]} : ${G.totals[1]}</b>`;
    setTimeout(() => {
      window.UI.showSettle(`全场比赛结束 — ${title}`,
        `<span style="color:#d63a2f">${G.totals[0]}</span> : <span style="color:#e8b61a">${G.totals[1]}</span>`,
        detailHtml, true,
        act => { if (act === 'menu') backToMenu(); else restart(); });
      if (AUTOTEST) {
        window.__TEST.result = {
          totals: G.totals.slice(), scores: G.scores.map(a => a.slice()),
          errors: window.__TEST.errors, stonesThrown: G.totalEnds * C.STONES_PER_TEAM * 2,
        };
        document.title = window.__TEST.errors.length ? 'TEST:FAIL' : 'TEST:PASS';
      }
    }, AUTOTEST ? 100 : 3700);
  }

  function backToMenu() {
    G.phase = 'menu';
    window.UI.hideSettle();
    window.UI.showGameUI(false);
    window.UI.showMenu(true);
    window.Audio2.stopSlide();
  }
  function restart() {
    window.UI.hideSettle();
    startMatch(G.totalEnds, G.aiSamples, G.demo);
  }

  /* ---------------- 开局 ---------------- */
  function startMatch(ends, aiSamples, demo) {
    G.totalEnds = ends; G.aiSamples = aiSamples; G.demo = demo;
    G.endNum = 1; G.stones = []; G.thrownCount = 0;
    G.hammer = 0; G.scores = [[], []]; G.totals = [0, 0];
    G.names = demo ? ['红队 CPU-1', '黄队 CPU-2'] : ['红队 YOU', '黄队 CPU'];
    G.timeScale = AUTOTEST ? 12 : demo ? 5 : 1;
    G.bursts = AUTOTEST ? 8 : demo ? 4 : 1;
    G.camOverride = null;
    window.UI.showMenu(false);
    window.UI.showGameUI(true);
    window.UI.hint(demo
      ? '<b>观战模式</b>：AI 对 AI 表演赛 · C 切镜头 · M 静音 · R 重开'
      : '<b>瞄准</b>：鼠标 · <b>蓄力</b>：按住左键 · <b>旋转</b>：A/D 或滚轮 · 投出后按住空格/左键<b>扫冰</b>');
    window.Audio2.startCrowd();
    window.UI.updateScoreboard(G.names, G.totals, G.scores, 0, G.hammer);
    window.UI.banner(`比赛开始 · 共 ${ends} 局 · ${G.names[0]} 握有后手`, 2400);
    setTimeout(nextTurn, demo ? 600 : 1600);
  }

  /* ---------------- 主循环 ---------------- */
  let lastT = 0, sweepSndT = 0, lastBeat = 0;
  function loop() {
    // 单一时钟：rAF 时间戳与 performance.now() 在无头/虚拟时间下会打架，统一用后者
    const t = performance.now();
    lastFrameAt = t;
    const dt = Math.min(0.05, Math.max(0.0001, (t - lastT) / 1000)) * G.timeScale;
    lastT = t;

    if (G.phase === 'aim' || G.phase === 'charging') {
      if (!G.poseLock) {
        const st = window.Input.state;
        const power = st.charging
          ? Math.min(1, Math.max(0, ((performance.now() - st.chargeStart) / 1000 - 0.25) / 1.55)) : 0;
        G.aiming = computeAim(power);
        window.UI.powerBar(st.charging, power);
        window.UI.curlInd(st.curl);
        // 预测弧线（节流 60ms）
        if (t - G.lastTrajCalc > 60) {
          G.lastTrajCalc = t;
          const r = P.simulate(G.aiming, G.stones, G.throwTeam);
          G.trajectory = r.path;
        }
      }
    }

    if (G.phase === 'throwing') {
      // 扫冰：仅己方壶可扫
      const st = window.Input.state;
      G.sweeping = !G.demo && G.throwTeam === 0 && (st.sweeping || st.keys['Space']) &&
        !!G.thrownStone && G.thrownStone.active && G.thrownStone.moving;
      if (G.demo || G.throwTeam === 1) G.sweeping = false; // AI 不扫冰（难度已在采样中体现）
      const before = G.thrownCount <= C.FGZ_STONES ? P.cloneStones(G.stones) : null;
      // 自测/观战模式下一帧多步推进，保证精度不受帧率影响
      const bursts = G.bursts || 1;
      let r = { hits: [], anyMoving: true };
      for (let b = 0; b < bursts; b++) {
        const rr = P.step({ stones: G.stones, sweeping: G.sweeping }, dt);
        r.hits.push(...rr.hits); r.anyMoving = rr.anyMoving;
      }
      for (const h of r.hits) {
        window.Audio2.hit(h.impact);
        window.Renderer.spawnHit(h.x, h.y, h.impact);
      }
      if (G.sweeping && G.thrownStone) {
        window.Renderer.spawnSweep(G.thrownStone.x, G.thrownStone.y);
        if (t - sweepSndT > 130) { sweepSndT = t; window.Audio2.sweep(); }
      }
      if (G.thrownStone) window.Audio2.setSlide(Math.hypot(G.thrownStone.vx, G.thrownStone.vy));
      if (!r.anyMoving) {
        if (before) checkFGZ(before);
        setTimeout(nextTurn, G.demo ? 250 : 700);
        G.phase = 'between';
      }
    }

    window.Renderer.updateParticles(dt);
    updateCamera();
    if (AUTOTEST && G.phase !== 'final' && t - lastBeat > 1000) {
      lastBeat = t;
      document.title = `T:${G.thrownCount} E:${G.endNum} P:${G.phase} ERR:${window.__TEST.errors.length}`;
    }
    if (G.phase !== 'menu') {
      window.Renderer.draw({
        stones: G.stones, trajectory: G.trajectory, aiming: G.aiming,
        throwTeam: G.throwTeam, endNum: G.endNum, totalEnds: G.totalEnds,
        shotNum: Math.min(G.thrownCount + 1, 8), hammerTeam: G.hammer,
      });
    }
    rafId = requestAnimationFrame(loop);
  }

  /* rAF 看门狗：无头浏览器 / 后台标签页冻结 rAF 时用定时器续命 */
  let rafId = 0, lastFrameAt = 0;
  function watchdog() {
    if (performance.now() - lastFrameAt > 250) {
      cancelAnimationFrame(rafId); // 防止链式重复
      loop();
    }
  }

  /* ---------------- 装配 ---------------- */
  function boot() {
    const canvas = document.getElementById('game-canvas');
    window.Renderer.init(canvas);
    window.Input.init(canvas);
    window.Input.state.onThrow = power => {
      if (G.phase !== 'aim' && G.phase !== 'charging') return;
      executeThrow(G.throwTeam, computeAim(power));
    };
    window.Input.state.onCamera = () => {
      const order = [null, 'wide', 'house', 'follow'];
      G.camOverride = order[(order.indexOf(G.camOverride) + 1) % order.length];
      window.UI.banner('镜头：' + (G.camOverride === null ? '自动' :
        G.camOverride === 'wide' ? '广角' : G.camOverride === 'house' ? '大本营' : '跟壶'), 1200);
    };
    window.Input.state.onMute = () => window.UI.banner(window.Audio2.toggleMute() ? '已静音' : '声音开启', 900);
    window.Input.state.onRestart = () => { if (G.phase !== 'menu') restart(); };

    document.getElementById('btn-play').onclick = () => {
      startMatch(+document.getElementById('opt-ends').value,
        +document.getElementById('opt-ai').value, false);
    };
    document.getElementById('btn-demo').onclick = () => {
      startMatch(+document.getElementById('opt-ends').value,
        +document.getElementById('opt-ai').value, true);
    };

    if (AUTOTEST) {
      // 自测：AI 对 AI 快速跑完整场
      window.__TEST.errors.length = 0;
      startMatch(2, 24, true);
    } else if (params.get('demo') === '1') {
      // 观战演示（截图/试玩）
      startMatch(4, 60, true);
    } else if (params.get('pose') === 'victory') {
      // 摆拍：终场胜利 + 结算
      startMatch(4, 60, false);
      setTimeout(() => {
        G.totals = [7, 4]; G.scores = [[2, 0, 3, 2], [0, 3, 1, 0]]; G.endNum = 4;
        window.UI.updateScoreboard(G.names, G.totals, G.scores, 3, 1);
        window.Audio2.cheer(true);
        window.UI.victory('VICTORY!', '#ffd34d');
        setTimeout(() => window.UI.showSettle('全场比赛结束 — 胜利！',
          '<span style="color:#d63a2f">7</span> : <span style="color:#e8b61a">4</span>',
          '第1局 2-0 · 第2局 0-3 · 第3局 3-1 · 第4局 2-0<br>总比分 <b>7 : 4</b>', true, () => {}), 3600);
        G.phase = 'final';
      }, 1500);
    } else if (params.get('pose') === 'aim') {
      // 摆拍：玩家蓄力瞄准 + 预测弧线
      startMatch(4, 60, false);
      setTimeout(() => {
        G.throwTeam = 0; G.phase = 'aim'; G.poseLock = true;
        G.aiming = { angle: 0.10, power: 0.66, curl: 0.55 };
        G.trajectory = P.simulate(G.aiming, G.stones, 0).path;
        window.UI.powerBar(true, 0.66);
        window.UI.curlInd(0.55);
      }, 1800);
    }
    rafId = requestAnimationFrame(loop);
    setInterval(watchdog, 250);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
