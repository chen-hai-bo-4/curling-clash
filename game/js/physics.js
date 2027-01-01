/* ============================================================
 * Curling Clash V3 — physics.js
 * 冰壶物理：摩擦衰减、旋转弧线(curl)、扫冰、壶体碰撞、出界判定
 * 纯函数 + 全局命名空间，无外部依赖，可离线运行
 * ============================================================ */
(function () {
  'use strict';

  // ---- 场地常量（米制，俯视，y 轴指向对方大本营）----
  const C = {
    RINK_W: 4.42,            // 冰道宽
    RINK_END_Y: 38.2,        // 远端界
    RELEASE_X: 0,
    RELEASE_Y: 2.0,          // 出手点
    NEAR_HOG: 6.4,           // 近端前卫线
    FAR_HOG: 27.9,           // 远端前卫线（未过线壶出局）
    TEE_X: 0,
    TEE_Y: 33.7,             // 圆心（button）
    BACK_LINE: 35.53,        // 后卫线
    HOUSE_R: 1.83,           // 大本营 12ft 半径
    STONE_R: 0.145,          // 壶半径
    G: 9.81,
    MU: 0.0108,              // 冰面摩擦系数
    SWEEP_MU: 0.72,          // 扫冰时摩擦倍率
    SWEEP_CURL: 0.45,        // 扫冰时弧线倍率
    CURL_BASE: 0.011,          // 弧线基础侧向加速度
    V_MAX: 3.75,             // 满蓄力初速
    RESTITUTION: 0.82,       // 碰撞恢复系数
    STOP_V: 0.035,           // 停壶速度阈值
    FGZ_STONES: 5,           // 自由防守区保护壶数
    STONES_PER_TEAM: 4,      // 每队每局壶数（共8壶，节奏紧凑）
  };

  let _id = 0;
  function makeStone(x, y, team) {
    return {
      id: _id++, x, y, vx: 0, vy: 0,
      curl: 0,               // -1 左旋 ~ +1 右旋
      team,                  // 0 红 1 黄
      active: true,          // 仍在场内
      moving: false,
      flash: 0,              // 受击闪光（渲染用）
    };
  }

  function cloneStones(stones) {
    return stones.map(s => Object.assign({}, s));
  }

  /* 单步积分一颗壶 */
  function integrate(s, dt, sweeping) {
    const sp = Math.hypot(s.vx, s.vy);
    if (sp < C.STOP_V) { s.vx = 0; s.vy = 0; s.moving = false; return; }
    s.moving = true;

    const mu = C.MU * (sweeping ? C.SWEEP_MU : 1);
    const dec = mu * C.G;
    const nsp = Math.max(0, sp - dec * dt);
    const k = nsp / sp;
    s.vx *= k; s.vy *= k;

    // 弧线：侧向加速度随速度降低而增大（真实冰壶特性）
    const curlK = C.CURL_BASE * (sweeping ? C.SWEEP_CURL : 1);
    const lat = s.curl * curlK * (0.55 + 1.5 * Math.exp(-nsp / 1.35));
    // 侧向垂直于运动方向
    const nx = s.vy / sp, ny = -s.vx / sp; // 单位法向（运动方向右侧为正）
    s.vx += nx * lat * dt;
    s.vy += ny * lat * dt;

    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }

  /* 圆-圆弹性碰撞（等质量），返回碰撞事件 */
  function collide(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy), min = C.STONE_R * 2;
    if (d >= min || d === 0) return null;
    const nx = dx / d, ny = dy / d;
    // 分离重叠
    const overlap = (min - d) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    // 法向速度交换（等质量弹性，含恢复系数）
    const vaN = a.vx * nx + a.vy * ny;
    const vbN = b.vx * nx + b.vy * ny;
    const vaT = -a.vx * ny + a.vy * nx;
    const vbT = -b.vx * ny + b.vy * nx;
    const e = C.RESTITUTION;
    const vaN2 = ((1 - e) / 2) * vaN + ((1 + e) / 2) * vbN;
    const vbN2 = ((1 + e) / 2) * vaN + ((1 - e) / 2) * vbN;
    a.vx = vaN2 * nx - vaT * ny; a.vy = vaN2 * ny + vaT * nx;
    b.vx = vbN2 * nx - vbT * ny; b.vy = vbN2 * ny + vbT * nx;
    // 碰撞磨损旋转
    a.curl *= 0.85; b.curl *= 0.85;
    const impact = Math.abs(vaN - vbN);
    if (impact > 0.15) { a.flash = 1; b.flash = 1; }
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, impact };
  }

  /* 出界 / 失效判定 */
  function checkBounds(s) {
    if (!s.active) return;
    if (Math.abs(s.x) > C.RINK_W / 2 - 0.02) { s.active = false; return; }
    if (s.y > C.BACK_LINE + C.STONE_R) { s.active = false; return; }
    if (s.y < C.RELEASE_Y - 2.5) { s.active = false; return; }
    // 停壶未过远端前卫线 → 出局
    if (!s.moving && s.y < C.FAR_HOG && s.thrown) s.active = false;
  }

  /**
   * 推进一步物理世界
   * state: { stones, sweeping }
   * dt: 秒（内部子步进保证碰撞稳定）
   * 返回 { hits: [...], anyMoving }
   */
  function step(state, dt) {
    // 自适应子步：单步不超过 8ms，防止高速下穿透
    const SUB = Math.min(32, Math.max(2, Math.ceil(dt / 0.008)));
    const h = dt / SUB;
    const hits = [];
    for (let k = 0; k < SUB; k++) {
      for (const s of state.stones) {
        if (!s.active) continue;
        integrate(s, h, state.sweeping && s.moving);
        checkBounds(s);
      }
      const list = state.stones;
      for (let i = 0; i < list.length; i++) {
        if (!list[i].active) continue;
        for (let j = i + 1; j < list.length; j++) {
          if (!list[j].active) continue;
          const hit = collide(list[i], list[j]);
          if (hit) hits.push(hit);
        }
      }
    }
    let anyMoving = false;
    for (const s of state.stones) {
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 3);
      if (s.active && s.moving) anyMoving = true;
    }
    return { hits, anyMoving };
  }

  /**
   * 离线模拟一次投掷（用于 AI 蒙特卡洛 & 预测弧线）
   * 轻量积分：1/60s 单步 + 单轮碰撞，速度优先，精度足够预测/决策
   */
  function simulate(params, stones, team) {
    const sim = cloneStones(stones.filter(s => s.active));
    const s = makeStone(C.RELEASE_X, C.RELEASE_Y, team);
    const v = C.V_MAX * (0.35 + 0.65 * params.power); // 最低速保证过线
    s.vx = Math.sin(params.angle) * v;
    s.vy = Math.cos(params.angle) * v;
    s.curl = params.curl;
    s.thrown = true;
    sim.push(s);

    const path = [{ x: s.x, y: s.y }];
    const dt = 1 / 60;
    let guard = 0, hits = 0, anyMoving = true;
    while (guard++ < 2200 && anyMoving) {
      anyMoving = false;
      for (const st of sim) {
        if (!st.active) continue;
        integrate(st, dt, !!params.sweep);
        checkBounds(st);
        if (st.active && st.moving) anyMoving = true;
      }
      for (let i = 0; i < sim.length; i++) {
        if (!sim[i].active) continue;
        for (let j = i + 1; j < sim.length; j++) {
          if (!sim[j].active) continue;
          if (collide(sim[i], sim[j])) hits++;
        }
      }
      if (guard % 5 === 0 && s.active && s.moving) path.push({ x: s.x, y: s.y });
    }
    path.push({ x: s.x, y: s.y });
    return { final: sim, path, stone: s, hits };
  }

  /* ---- 计分：返回 { team|null, points, dists } ---- */
  function scoreEnd(stones) {
    const inHouse = stones.filter(s => s.active &&
      Math.hypot(s.x - C.TEE_X, s.y - C.TEE_Y) <= C.HOUSE_R + C.STONE_R);
    if (!inHouse.length) return { team: null, points: 0, dists: [] };
    const dists = inHouse.map(s => ({
      team: s.team, id: s.id,
      d: Math.hypot(s.x - C.TEE_X, s.y - C.TEE_Y),
    })).sort((a, b) => a.d - b.d);
    const first = dists[0].team;
    let points = 0;
    for (const e of dists) { if (e.team === first) points++; else break; }
    return { team: first, points, dists };
  }

  /* FGZ：壶是否处于自由防守区（前卫线到大本营前沿之间、不在大本营内） */
  function inFGZ(s) {
    return s.active && s.y > C.FAR_HOG &&
      Math.hypot(s.x - C.TEE_X, s.y - C.TEE_Y) > C.HOUSE_R + C.STONE_R;
  }

  window.Physics = { C, makeStone, cloneStones, step, simulate, scoreEnd, inFGZ };
})();
