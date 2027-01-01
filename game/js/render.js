/* ============================================================
 * Curling Clash V3 — render.js
 * 转播级渲染：程序化冰面纹理与反光、三赛道氛围、大本营、
 * 壶体阴影高光、扫冰粒子、预测弧线、多镜头（广角/跟壶/大本营）
 * 世界坐标 → 屏幕：冰道横向铺展（左=投壶端，右=大本营端）
 * ============================================================ */
(function () {
  'use strict';

  const TEAM_COLORS = ['#d63a2f', '#e8b61a'];
  const TEAM_GLOW = ['rgba(214,58,47,', 'rgba(232,182,26,'];

  let cv, ctx, W = 1280, H = 800;
  let iceTile = null;      // 程序化冰面纹理
  let sheenT = 0;          // 反光流动相位
  const cam = { cx: 0, cy: 19, s: 30, tx: 0, ty: 19, ts: 30 }; // 当前/目标
  let particles = [];

  /* ---------- 坐标变换 ---------- */
  function w2sx(wx, wy) { return W / 2 + (wy - cam.cy) * cam.s; }
  function w2sy(wx, wy) { return H / 2 + (wx - cam.cx) * cam.s; }

  /* ---------- 程序化冰面纹理 ---------- */
  function makeIceTile() {
    const t = document.createElement('canvas');
    t.width = t.height = 512;
    const g = t.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#c4dcea'); grad.addColorStop(0.5, '#b6d4e6'); grad.addColorStop(1, '#c0daeb');
    g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
    // 细冰纹（纵向刮痕）
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const len = 8 + Math.random() * 42;
      g.strokeStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.05})`;
      g.lineWidth = Math.random() < 0.15 ? 1.4 : 0.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (Math.random() - 0.5) * 3); g.stroke();
    }
    // 冰花碎点
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.06})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
    }
    // 深色冰粒
    for (let i = 0; i < 240; i++) {
      g.fillStyle = `rgba(90,130,160,${0.03 + Math.random() * 0.05})`;
      g.fillRect(Math.random() * 512, Math.random() * 512, 1.2, 1.2);
    }
    return t;
  }

  /* ---------- 相机 ---------- */
  function setCamera(mode, focus) {
    const C = window.Physics.C;
    if (mode === 'wide') { cam.tx = 0; cam.ty = 19.5; cam.ts = 29; }
    else if (mode === 'house') { cam.tx = 0; cam.ty = C.TEE_Y; cam.ts = 96; }
    else if (mode === 'follow' && focus) {
      cam.tx = focus.x; cam.ty = Math.max(8, Math.min(C.TEE_Y, focus.y)); cam.ts = 58;
    }
  }

  /* ---------- 粒子 ---------- */
  function spawnSweep(x, y) {
    for (let i = 0; i < 3; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 0.3, y: y - 0.1 - Math.random() * 0.35,
        vx: (Math.random() - 0.5) * 0.5, vy: -0.5 - Math.random(),
        life: 1, type: 'sweep',
      });
    }
  }
  function spawnHit(x, y, power) {
    const n = Math.min(26, 8 + Math.round(power * 10));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 0.5 + Math.random() * power * 1.6;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, type: 'hit' });
    }
  }
  function updateParticles(dt) {
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * (p.type === 'hit' ? 2.2 : 3); }
    particles = particles.filter(p => p.life > 0);
  }

  /* ---------- 绘制：场地 ---------- */
  function drawArenaBg() {
    // 看台背景：上亮下暗 + 人群噪点 + 顶灯光锥
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1a2c48'); bg.addColorStop(0.35, '#101f36');
    bg.addColorStop(0.75, '#0a1526'); bg.addColorStop(1, '#070d18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 人群
    ctx.save(); ctx.globalAlpha = 0.5;
    for (let i = 0; i < 700; i++) {
      const y = Math.random() * H * 0.16;
      ctx.fillStyle = `hsl(${Math.random() * 360},25%,${18 + Math.random() * 30}%)`;
      ctx.fillRect(Math.random() * W, y, 2.5, 2.5);
      ctx.fillRect(Math.random() * W, H - y * 0.8, 2.5, 2.5);
    }
    ctx.restore();
    // 顶灯光锥
    for (const lx of [W * 0.25, W * 0.6, W * 0.9]) {
      const cone = ctx.createLinearGradient(lx, 0, lx, H * 0.62);
      cone.addColorStop(0, 'rgba(180,215,255,0.10)');
      cone.addColorStop(1, 'rgba(180,215,255,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx - 26, 0); ctx.lineTo(lx + 26, 0);
      ctx.lineTo(lx + 200, H * 0.62); ctx.lineTo(lx - 200, H * 0.62);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawSheet() {
    const C = window.Physics.C;
    drawArenaBg();

    // 三条赛道：主赛道全亮全标线，两侧赛道降透明度（三赛道氛围）
    const sheets = [
      { x0: -6.63, x1: -2.31, alpha: 0.45, full: false },
      { x0: -2.21, x1: 2.21, alpha: 1, full: true },
      { x0: 2.31, x1: 6.63, alpha: 0.45, full: false },
    ];
    const sx0 = w2sx(0, -1.5), sx1 = w2sx(0, C.RINK_END_Y + 1);
    for (const sh of sheets) {
      const sy0 = w2sy(sh.x0, 0), sy1 = w2sy(sh.x1, 0);
      ctx.save();
      ctx.globalAlpha = sh.alpha;
      ctx.beginPath(); ctx.rect(sx0, sy0, sx1 - sx0, sy1 - sy0); ctx.clip();
      const pat = ctx.createPattern(iceTile, 'repeat');
      ctx.fillStyle = pat; ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
      // 流动反光带
      sheenT += 0.0004;
      const sheenX = ((sheenT % 1.6) - 0.3) * W * 1.8;
      const sheen = ctx.createLinearGradient(sheenX - 220, 0, sheenX + 220, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.10)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen; ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
      ctx.restore();
      ctx.strokeStyle = `rgba(30,60,90,${0.5 * sh.alpha})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
      // 邻赛道氛围标线
      if (!sh.full) {
        const cxw = (sh.x0 + sh.x1) / 2;
        ctx.save(); ctx.globalAlpha = sh.alpha * 0.8;
        drawHouseAt(cxw, C.TEE_Y, 0.8);
        drawHouseAt(cxw, C.RINK_END_Y - C.TEE_Y, 0.5);
        ctx.strokeStyle = 'rgba(40,80,130,0.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(w2sx(0, C.NEAR_HOG), w2sy(cxw, 0));
        ctx.lineTo(w2sx(0, C.BACK_LINE), w2sy(cxw, 0));
        ctx.stroke();
        ctx.restore();
      }
    }
    // 赛道间广告挡板
    for (const bx of [-2.26, 2.26]) {
      const by0 = w2sy(bx - 0.05, 0), by1 = w2sy(bx + 0.05, 0);
      ctx.fillStyle = '#0d2242';
      ctx.fillRect(sx0, by0, sx1 - sx0, by1 - by0);
      ctx.strokeStyle = 'rgba(90,150,220,0.5)'; ctx.lineWidth = 1;
      ctx.strokeRect(sx0, by0, sx1 - sx0, by1 - by0);
      // 重复赞助字标
      ctx.save();
      ctx.beginPath(); ctx.rect(sx0, by0 - 2, sx1 - sx0, by1 - by0 + 4); ctx.clip();
      ctx.fillStyle = 'rgba(140,190,245,0.75)';
      ctx.font = `bold ${Math.max(8, Math.abs(by1 - by0) * 0.72)}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const stepPx = 150;
      for (let x = sx0 + 40; x < sx1; x += stepPx)
        ctx.fillText('CURLING CLASH', x, (by0 + by1) / 2);
      ctx.restore();
    }
  }

  function drawHouseAt(teeX, teeY, alpha) {
    const C = window.Physics.C;
    const cx = w2sx(0, teeY), cy = w2sy(teeX, 0);
    const rings = [
      { r: C.HOUSE_R, c: '#2c62a8' }, { r: 1.22, c: '#dce9f2' },
      { r: 0.61, c: '#c23b30' }, { r: 0.152, c: '#eaf2f8' },
    ];
    ctx.save(); ctx.globalAlpha = alpha;
    for (const rg of rings) {
      ctx.beginPath(); ctx.arc(cx, cy, rg.r * cam.s, 0, Math.PI * 2);
      ctx.fillStyle = rg.c; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.restore();
  }

  function lineY(worldY, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(w2sx(0, worldY), w2sy(-2.21, 0));
    ctx.lineTo(w2sx(0, worldY), w2sy(2.21, 0));
    ctx.stroke();
  }

  function drawLines() {
    const C = window.Physics.C;
    lineY(C.NEAR_HOG, 'rgba(200,60,50,0.55)', 4);
    lineY(C.FAR_HOG, 'rgba(200,60,50,0.55)', 4);
    lineY(C.BACK_LINE, 'rgba(40,80,130,0.7)', 3);
    lineY(C.TEE_Y, 'rgba(40,80,130,0.35)', 2);
    // 中线
    ctx.strokeStyle = 'rgba(40,80,130,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w2sx(0, C.NEAR_HOG), w2sy(0, 0));
    ctx.lineTo(w2sx(0, C.BACK_LINE), w2sy(0, 0));
    ctx.stroke();
    // 起踏器（hack）
    const hx = w2sx(0, C.RELEASE_Y - 1.4), hy = w2sy(0, 0);
    ctx.fillStyle = '#2a3d52';
    ctx.fillRect(hx - 4 * cam.s / 30, hy - 14, 8 * cam.s / 30, 28);
  }

  function drawHouse(teeY, alpha) { drawHouseAt(0, teeY, alpha); }

  /* ---------- 绘制：壶 ---------- */
  function drawStone(s) {
    const x = w2sx(s.x, s.y), y = w2sy(s.x, s.y);
    const r = C_STONE_R_PX();
    const col = TEAM_COLORS[s.team];
    // 阴影
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x + r * 0.22, y + r * 0.3, r * 1.02, r * 0.86, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 花岗岩壶体（径向渐变 + 冰晶斑点）
    const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, '#9aa4ad'); body.addColorStop(0.6, '#5f6a74'); body.addColorStop(1, '#39424b');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = body; ctx.fill();
    ctx.strokeStyle = 'rgba(15,20,26,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    // 壶肩环带
    ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230,238,244,0.35)'; ctx.lineWidth = r * 0.09; ctx.stroke();
    // 彩色把手
    const hg = ctx.createLinearGradient(x - r * 0.5, y - r * 0.5, x + r * 0.5, y + r * 0.5);
    hg.addColorStop(0, shade(col, 40)); hg.addColorStop(0.5, col); hg.addColorStop(1, shade(col, -40));
    ctx.beginPath(); ctx.arc(x, y, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = hg; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    // 高光
    ctx.beginPath();
    ctx.ellipse(x - r * 0.34, y - r * 0.42, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    // 受击闪光
    if (s.flash > 0) {
      ctx.save(); ctx.globalAlpha = s.flash * 0.7;
      ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    }
    // 旋转方向微标
    if (Math.abs(s.curl) > 0.05 && s.moving) {
      ctx.save(); ctx.globalAlpha = 0.75; ctx.fillStyle = '#fff';
      ctx.font = `${Math.max(10, r * 0.5)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s.curl > 0 ? '⟳' : '⟲', x, y);
      ctx.restore();
    }
  }
  function C_STONE_R_PX() { return window.Physics.C.STONE_R * cam.s; }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, (n >> 16) + amt));
    const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
    const b = Math.min(255, Math.max(0, (n & 255) + amt));
    return `rgb(${r},${g},${b})`;
  }

  /* ---------- 预测弧线 ---------- */
  function drawTrajectory(path, team) {
    if (!path || path.length < 2) return;
    ctx.save();
    for (let i = 0; i < path.length; i += 2) {
      const p = path[i];
      const x = w2sx(p.x, p.y), y = w2sy(p.x, p.y);
      const a = 0.15 + 0.55 * (i / path.length);
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = TEAM_GLOW[team] + a + ')'; ctx.fill();
    }
    // 终点标记
    const end = path[path.length - 1];
    const ex = w2sx(end.x, end.y), ey = w2sy(end.x, end.y);
    ctx.beginPath(); ctx.arc(ex, ey, C_STONE_R_PX(), 0, Math.PI * 2);
    ctx.strokeStyle = TEAM_GLOW[team] + '0.75)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  /* ---------- 瞄准箭头 ---------- */
  function drawAim(aim, team) {
    const C = window.Physics.C;
    const x0 = w2sx(0, C.RELEASE_Y), y0 = w2sy(0, 0);
    const len = 1.2 + aim.power * 2.2;
    const x1 = w2sx(Math.sin(aim.angle) * len, C.RELEASE_Y + Math.cos(aim.angle) * len);
    const y1 = w2sy(Math.sin(aim.angle) * len, C.RELEASE_Y + Math.cos(aim.angle) * len);
    ctx.save();
    ctx.strokeStyle = TEAM_GLOW[team] + '0.9)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    // 箭头
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - 12 * Math.cos(a - 0.42), y1 - 12 * Math.sin(a - 0.42));
    ctx.lineTo(x1 - 12 * Math.cos(a + 0.42), y1 - 12 * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fillStyle = TEAM_GLOW[team] + '0.95)'; ctx.fill();
    ctx.restore();
  }

  /* ---------- 粒子 ---------- */
  function drawParticles() {
    ctx.save();
    for (const p of particles) {
      const x = w2sx(p.x, p.y), y = w2sy(p.x, p.y);
      if (p.type === 'sweep') {
        ctx.globalAlpha = p.life * 0.8;
        ctx.fillStyle = '#eaf6ff';
        ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = p.life * 0.9;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
    ctx.restore();
  }

  /* ---------- 转播下三档信息条 ---------- */
  function drawLowerThird(gs) {
    const bw = 460, bh = 40, bx = W - bw - 18, by = H - bh - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(8,16,28,0.82)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = TEAM_COLORS[gs.throwTeam];
    ctx.fillRect(bx, by, 6, bh);
    ctx.fillStyle = '#eaf3fb'; ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const tn = gs.throwTeam === 0 ? '红队' : '黄队';
    ctx.fillText(`第 ${gs.endNum}/${gs.totalEnds} 局 · 第 ${gs.shotNum}/8 壶 · ${tn}投掷`, bx + 18, by + bh / 2);
    if (gs.hammerTeam === gs.throwTeam) {
      ctx.fillStyle = '#e8b61a'; ctx.textAlign = 'right';
      ctx.fillText('HAMMER 🔨', bx + bw - 14, by + bh / 2);
    }
    ctx.restore();
    // LIVE 角标
    ctx.save();
    ctx.fillStyle = 'rgba(200,30,30,0.9)';
    ctx.beginPath(); ctx.roundRect(W - 92, 16, 72, 26, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('● LIVE', W - 56, 29);
    ctx.restore();
  }

  /* ---------- 主绘制 ---------- */
  function draw(gs) {
    const C = window.Physics.C;
    // 相机平滑
    cam.cx += (cam.tx - cam.cx) * 0.08;
    cam.cy += (cam.ty - cam.cy) * 0.08;
    cam.s += (cam.ts - cam.s) * 0.08;

    drawSheet();
    drawHouse(C.RINK_END_Y - C.TEE_Y, 0.45); // 近端大本营（氛围）
    drawHouse(C.TEE_Y, 1);                    // 远端大本营
    drawLines();

    // 壶按 y 排序绘制（近大远小假象）
    const sorted = gs.stones.filter(s => s.active).slice().sort((a, b) => a.y - b.y);
    for (const s of sorted) drawStone(s);

    if (gs.trajectory) drawTrajectory(gs.trajectory, gs.throwTeam);
    if (gs.aiming) drawAim(gs.aiming, gs.throwTeam);
    drawParticles();
    drawLowerThird(gs);
  }

  function init(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    iceTile = makeIceTile();
  }

  window.Renderer = {
    init, draw, setCamera, spawnSweep, spawnHit, updateParticles,
    get cam() { return cam; },
  };
})();
