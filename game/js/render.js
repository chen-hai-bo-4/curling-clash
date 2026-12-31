(function () {
'use strict';
const CC = (window.CC = window.CC || {});
const C = CC.C;
const U = CC.utils;
 const SPRITE_WORLD = 0.56; // meters covered by one stone sprite canvas
 function makeCanvas(w, h) {
const cv = document.createElement('canvas');
cv.width = w; cv.height = h;
return cv;
}
 class Renderer {
constructor(canvas, houseCanvas) {
this.canvas = canvas;
this.ctx = canvas.getContext('2d');
this.houseCanvas = houseCanvas;
this.hctx = houseCanvas ? houseCanvas.getContext('2d') : null;
this.dpr = Math.min(window.devicePixelRatio || 1, 2);
this.w = 800; this.h = 600;
this.hw = 240; this.hh = 240;
 this.camMode = 'panorama';
this.userZoom = 1;
this.panOffset = { x: 0, y: 0 };
this.cam = { cx: 0, cy: -13.5, scale: 20 };
this.camInit = false;
this.shake = 0;
this.shakeX = 0; this.shakeY = 0;
 this.particles = [];
this.floaters = [];
this.confetti = [];
this.trails = new Map();
this.preview = null;
this.houseView = { scale: 45, cx: 0, cy: -0.35, ox: 120, oy: 120 };
 this.buildTextures();
this.resize();
}
 buildTextures() {
const rng = U.mulberry32(20261228);

// Pebbled ice speckle tile (transparent over ice gradient)
      const pt = makeCanvas(512, 512);
const pctx = pt.getContext('2d');
for (let i = 0; i < 2600; i++) {
const x = rng() * 512, y = rng() * 512;
const r = 0.6 + rng() * 1.6;
pctx.fillStyle = 'rgba(70, 115, 160, 0.09)';
pctx.beginPath(); pctx.ellipse(x, y, r, r * 0.78, rng() * 3, 0, Math.PI * 2); pctx.fill();
pctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
pctx.beginPath(); pctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2); pctx.fill();
}
// Fine skate/brush streaks
      pctx.strokeStyle = 'rgba(120, 160, 200, 0.035)';
pctx.lineWidth = 1;
for (let i = 0; i < 70; i++) {
const x = rng() * 512;
pctx.beginPath(); pctx.moveTo(x, 0); pctx.lineTo(x + (rng() - 0.5) * 8, 512); pctx.stroke();
}
this.icePattern = this.ctx.createPattern(pt, 'repeat');

// Granite stone bodies per team + rotating handles per team
      this.bodies = [0, 1].map((team) => {
const cv = makeCanvas(160, 160);
const g = cv.getContext('2d');
const cx = 80, cy = 80, R = (C.STONE_R / SPRITE_WORLD) * 160;

// Soft cast shadow
        const sh = g.createRadialGradient(cx + 8, cy + 11, R * 0.4, cx + 8, cy + 11, R * 1.28);
sh.addColorStop(0, 'rgba(8, 24, 46, 0.40)');
sh.addColorStop(0.75, 'rgba(8, 24, 46, 0.20)');
sh.addColorStop(1, 'rgba(8, 24, 46, 0)');
g.fillStyle = sh;
g.beginPath(); g.arc(cx + 8, cy + 11, R * 1.28, 0, Math.PI * 2); g.fill();

// Granite body radial gradient (lit from upper-left)
        const bg = g.createRadialGradient(cx - R * 0.36, cy - R * 0.38, R * 0.1, cx, cy, R);
bg.addColorStop(0, '#f4f6fa');
bg.addColorStop(0.42, '#c6cdd8');
bg.addColorStop(0.8, '#8d97a8');
bg.addColorStop(0.95, '#5d6778');
bg.addColorStop(1, '#3f4856');
g.fillStyle = bg;
g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();

// Granite mineral speckles clipped to body
        g.save();
g.beginPath(); g.arc(cx, cy, R - 1, 0, Math.PI * 2); g.clip();
for (let i = 0; i < 900; i++) {
const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * R;
const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
const shade = rng();
g.fillStyle = shade < 0.4 ? 'rgba(45,52,66,0.28)' : shade < 0.75 ? 'rgba(255,255,255,0.35)' : 'rgba(120,130,150,0.25)';
g.fillRect(x, y, 1 + rng() * 1.8, 1 + rng() * 1.8);
}
g.restore();

// Rim bevel & team accent ring
        g.strokeStyle = 'rgba(255,255,255,0.55)';
g.lineWidth = 1.5;
g.beginPath(); g.arc(cx, cy, R - 2, Math.PI * 1.05, Math.PI * 1.75); g.stroke();
g.strokeStyle = team === 0 ? 'rgba(210, 24, 50, 0.85)' : 'rgba(235, 170, 0, 0.9)';
g.lineWidth = 3.2;
g.beginPath(); g.arc(cx, cy, R * 0.76, 0, Math.PI * 2); g.stroke();

// Handle collar ring
        g.fillStyle = '#d8dee8';
g.beginPath(); g.arc(cx, cy, R * 0.42, 0, Math.PI * 2); g.fill();
g.strokeStyle = 'rgba(40,50,65,0.35)'; g.lineWidth = 1.2;
g.stroke();
return cv;
});
 this.handles = [0, 1].map((team) => {
const cv = makeCanvas(160, 160);
const g = cv.getContext('2d');
const cx = 80, cy = 80;
const cDark = team === 0 ? '#8c1022' : '#8a5f00';
const cMid = team === 0 ? '#e11d36' : '#f2b705';
const cHi = team === 0 ? '#ff7585' : '#ffe57f';

// Handle shadow on granite top
        g.save();
g.translate(cx + 2, cy + 3);
g.rotate(-0.32);
g.fillStyle = 'rgba(15, 23, 42, 0.26)';
roundRect(g, -9, -31, 18, 62, 9);
g.fill();
g.restore();
 g.save();
g.translate(cx, cy);
g.rotate(-0.32);
const hg = g.createLinearGradient(-9, 0, 9, 0);
hg.addColorStop(0, cDark); hg.addColorStop(0.32, cHi); hg.addColorStop(0.65, cMid); hg.addColorStop(1, cDark);
g.fillStyle = hg;
roundRect(g, -8.5, -30, 17, 60, 8.5);
g.fill();
g.strokeStyle = cDark; g.lineWidth = 1.4; g.stroke();

// White accent stripe along handle
        g.fillStyle = 'rgba(255,255,255,0.75)';
roundRect(g, -2, -24, 4, 36, 2);
g.fill();

// End marker dot to make rotation obvious
        g.fillStyle = '#ffffff';
g.beginPath(); g.arc(0, -23, 3.4, 0, Math.PI * 2); g.fill();
g.fillStyle = cDark;
g.beginPath(); g.arc(0, -23, 1.6, 0, Math.PI * 2); g.fill();

// Central bolt
        g.restore();
const boltG = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 9);
boltG.addColorStop(0, '#ffffff');
boltG.addColorStop(0.55, '#cbd5e1');
boltG.addColorStop(1, '#475569');
g.fillStyle = boltG;
g.beginPath(); g.arc(cx, cy, 8.5, 0, Math.PI * 2); g.fill();
g.strokeStyle = '#334155'; g.lineWidth = 1.3; g.stroke();
g.fillStyle = '#1e293b';
g.beginPath(); g.arc(cx, cy, 2.4, 0, Math.PI * 2); g.fill();
 return cv;
});
}
 resize() {
const dpr = Math.min(window.devicePixelRatio || 1, 2);
this.dpr = dpr;
const r = this.canvas.getBoundingClientRect();
this.w = Math.max(200, r.width);
this.h = Math.max(200, r.height);
this.canvas.width = Math.round(this.w * dpr);
this.canvas.height = Math.round(this.h * dpr);
 if (this.houseCanvas) {
const hr = this.houseCanvas.getBoundingClientRect();
this.hw = Math.max(120, hr.width);
this.hh = Math.max(120, hr.height);
this.houseCanvas.width = Math.round(this.hw * dpr);
this.houseCanvas.height = Math.round(this.hh * dpr);
}
}
 setCameraMode(mode) {
if (this.camMode !== mode) {
this.camMode = mode;
this.userZoom = 1;
this.panOffset.x = 0; this.panOffset.y = 0;
}
}
 cycleCamera() {
const modes = ['panorama', 'follow', 'house'];
const next = modes[(modes.indexOf(this.camMode) + 1) % modes.length];
this.setCameraMode(next);
return next;
}
 zoomBy(factor) {
this.userZoom = U.clamp(this.userZoom * factor, 0.7, 3.2);
}
 resetZoom() {
this.userZoom = 1;
this.panOffset.x = 0; this.panOffset.y = 0;
}
 worldToScreen(wx, wy) {
return {
x: this.w / 2 + this.panOffset.x + (wx - this.cam.cx) * this.cam.scale + this.shakeX, y: this.h / 2 + this.panOffset.y - (wy - this.cam.cy) * this.cam.scale + this.shakeY };
}
 screenToWorld(sx, sy) {
const ox = this.w / 2 + this.panOffset.x, oy = this.h / 2 + this.panOffset.y;
return {
x: (sx - ox) / this.cam.scale + this.cam.cx, y: (oy - sy) / this.cam.scale + this.cam.cy };
}
 houseWorldToScreen(wx, wy) {
const v = this.houseView;
return { x: v.ox + (wx - v.cx) * v.scale, y: v.oy - (wy - v.cy) * v.scale };
}
 houseScreenToWorld(hx, hy) {
const v = this.houseView;
return { x: (hx - v.ox) / v.scale + v.cx, y: (v.oy - hy) / v.scale + v.cy };
}
 computeCameraTarget(vm) {
const w = this.w, h = this.h;
const z = this.userZoom;
if (this.camMode === 'panorama') {
const s = Math.min(h / 40.6, w / 6.4) * z;
return { cx: 0, cy: -13.6, scale: s };
}
if (this.camMode === 'house') {
const s = Math.min(h / 9.8, w / 5.3) * z;
return { cx: 0, cy: -2.0, scale: s };
}
// Follow camera
      const f = vm.focusStone;
if (vm.endReview || vm.matchOver || !f || f.active === false || (f.vx === 0 && f.vy === 0 && vm.phase !== 'delivery')) {
const s = Math.min(h / 10.5, w / 5.5) * z;
return { cx: 0, cy: -1.6, scale: s };
}
const lookAhead = Math.max(0, f.vy) * 0.55;
const s = Math.min(h / 11.5, w / 6.0) * z;
return { cx: U.clamp(f.x * 0.7, -1.2, 1.2), cy: U.clamp(f.y + lookAhead, -27.5, 0.6), scale: s };
}
 updateCamera(dt, vm) {
const t = this.computeCameraTarget(vm);
if (!this.camInit) {
this.cam.cx = t.cx; this.cam.cy = t.cy; this.cam.scale = t.scale;
this.camInit = true;
} else {
const k = U.damp(this.camMode === 'follow' ? 3.6 : 5.5, dt);
this.cam.cx = U.lerp(this.cam.cx, t.cx, k);
this.cam.cy = U.lerp(this.cam.cy, t.cy, k);
this.cam.scale = U.lerp(this.cam.scale, t.scale, k);
}
 if (this.shake > 0.05) {
this.shake *= Math.exp(-dt * 9);
this.shakeX = (Math.random() - 0.5) * this.shake;
this.shakeY = (Math.random() - 0.5) * this.shake;
} else {
this.shake = 0; this.shakeX = 0; this.shakeY = 0;
}
}
 addShake(amount) { this.shake = Math.min(18, this.shake + amount); }
 spawnBurst(x, y, count, kind, power) {
const n = count || 14;
for (let i = 0; i < n; i++) {
const a = Math.random() * Math.PI * 2;
const sp = (0.4 + Math.random() * 1.8) * (power || 1);
this.particles.push({
x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.45 + Math.random() * 0.6, r: 0.018 + Math.random() * 0.04, kind: kind || 'ice' });
}
if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
}
 spawnSweepSpray(x, y) {
for (let i = 0; i < 3; i++) {
const a = (Math.random() - 0.5) * 2.6 + Math.PI * 0.5;
this.particles.push({
x: x + (Math.random() - 0.5) * 0.22, y: y - 0.05, vx: (Math.random() - 0.5) * 1.4, vy: -0.3 - Math.random() * 0.6, life: 0, max: 0.28 + Math.random() * 0.25, r: 0.02 + Math.random() * 0.03, kind: 'ice' });
}
}
 addFloater(x, y, text, color, big) {
this.floaters.push({ x, y, text, color: color || '#ffffff', life: 0, max: big ? 2.2 : 1.5, big: !!big });
}
 launchConfetti() {
const colors = ['#ef233c', '#f4b400', '#38bdf8', '#4ade80', '#ffffff', '#c084fc'];
for (let i = 0; i < 180; i++) {
this.confetti.push({
x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.5, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 160, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, w: 6 + Math.random() * 5, h: 4 + Math.random() * 4, color: colors[i % colors.length], life: 0 });
}
}
 updateEffects(dt) {
for (let i = this.particles.length - 1; i >= 0; i--) {
const p = this.particles[i];
p.life += dt;
if (p.life >= p.max) { this.particles.splice(i, 1); continue; }
p.x += p.vx * dt; p.y += p.vy * dt;
p.vx *= Math.exp(-dt * 4); p.vy *= Math.exp(-dt * 4);
}
for (let i = this.floaters.length - 1; i >= 0; i--) {
const f = this.floaters[i];
f.life += dt;
if (f.life >= f.max) this.floaters.splice(i, 1);
}
for (let i = this.confetti.length - 1; i >= 0; i--) {
const c = this.confetti[i];
c.life += dt;
c.x += (c.vx + Math.sin(c.life * 5 + c.rot) * 35) * dt;
c.y += c.vy * dt;
c.rot += c.vr * dt;
if (c.y > this.h + 30 || c.life > 6) this.confetti.splice(i, 1);
}
}

// Main frame render
    render(vm, dt, timeSec) {
this.updateCamera(dt, vm);
this.updateEffects(dt);
const ctx = this.ctx;
ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
ctx.clearRect(0, 0, this.w, this.h);
 this.drawArenaBackdrop(ctx, timeSec);

// Enter world transform: local (wx, wyLocal) with wyLocal = -wy
      const s = this.cam.scale;
ctx.save();
ctx.translate(this.w / 2 + this.panOffset.x + this.shakeX, this.h / 2 + this.panOffset.y + this.shakeY);
ctx.scale(s, s);
ctx.translate(-this.cam.cx, this.cam.cy);
 this.drawIceWorld(ctx, vm, timeSec);

// Restore to CSS pixel space for sharp lines, sprites and labels
      ctx.restore();
 this.drawTrails(ctx, vm);
this.drawPreview(ctx, vm, timeSec);
this.drawStones(ctx, vm, timeSec);
this.drawBrooms(ctx, vm, timeSec);
this.drawWorldParticles(ctx);
this.drawScreenFloaters(ctx);

// House camera inset + HUD labels
      if (this.hctx) this.renderHouseCam(vm, timeSec);
this.drawConfetti(ctx);
}
 drawArenaBackdrop(ctx, timeSec) {
const g = ctx.createLinearGradient(0, 0, this.w, this.h);
g.addColorStop(0, '#09182b');
g.addColorStop(0.5, '#102640');
g.addColorStop(1, '#0a1b30');
ctx.fillStyle = g;
ctx.fillRect(0, 0, this.w, this.h);

// Soft spotlight glow behind house position on screen
      const hp = this.worldToScreen(0, 0);
const rad = Math.max(120, this.cam.scale * 4.5);
const rg = ctx.createRadialGradient(hp.x, hp.y, 10, hp.x, hp.y, rad);
rg.addColorStop(0, 'rgba(56, 189, 248, 0.13)');
rg.addColorStop(1, 'rgba(56, 189, 248, 0)');
ctx.fillStyle = rg;
ctx.fillRect(0, 0, this.w, this.h);
}
 drawIceWorld(ctx, vm, timeSec) {
const s = this.cam.scale;
const W = C.HALF_W;
const topWorld = C.BOARD_BACK_Y, botWorld = C.FAR_END_Y;
const hMeters = topWorld - botWorld;
const yTopLocal = -topWorld;

// Arena rubber walkway floor + neighboring sheets (3-sheet rink ambience)
const floorHalf = Math.max(8.6, (this.w / s) * 0.62 + 2);
ctx.fillStyle = '#102740';
ctx.fillRect(-floorHalf, yTopLocal - 1.4, floorHalf * 2, hMeters + 2.8);
// Subtle floor plank lines
ctx.fillStyle = 'rgba(255,255,255,0.018)';
for (let fx = -Math.floor(floorHalf); fx <= floorHalf; fx += 1.5) ctx.fillRect(fx, yTopLocal - 1.4, 0.04, hMeters + 2.8);

for (const nx of [-5.9, 5.9]) {
if (Math.abs(nx - this.cam.cx) * s > this.w * 0.6 + 160) continue;
ctx.save();
ctx.fillStyle = '#a9c8de';
ctx.fillRect(nx - W, yTopLocal, 2 * W, hMeters);
const ng = ctx.createLinearGradient(0, yTopLocal, 0, -botWorld);
ng.addColorStop(0, 'rgba(210,230,244,0.5)'); ng.addColorStop(0.5, 'rgba(230,244,252,0.55)'); ng.addColorStop(1, 'rgba(205,226,242,0.5)');
ctx.fillStyle = ng;
ctx.fillRect(nx - W, yTopLocal, 2 * W, hMeters);
// Neighbor markings
ctx.strokeStyle = 'rgba(25,60,100,0.42)'; ctx.lineWidth = Math.max(0.035, 1.2 / s);
ctx.beginPath();
ctx.moveTo(nx, yTopLocal); ctx.lineTo(nx, -C.BACK_Y);
ctx.moveTo(nx - W, 0); ctx.lineTo(nx + W, 0);
ctx.moveTo(nx - W, -C.BACK_Y); ctx.lineTo(nx + W, -C.BACK_Y);
ctx.stroke();
ctx.strokeStyle = 'rgba(205,45,58,0.55)'; ctx.lineWidth = Math.max(0.09, 2.3 / s);
ctx.beginPath();
ctx.moveTo(nx - W, -C.HOG_Y); ctx.lineTo(nx + W, -C.HOG_Y);
ctx.moveTo(nx - W, -C.DELIVERY_HOG_Y); ctx.lineTo(nx + W, -C.DELIVERY_HOG_Y);
ctx.stroke();
const nring = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(nx, 0, r, 0, Math.PI * 2); ctx.fill(); };
nring(C.R12, '#4b82bd'); nring(C.R8, '#e6eff7'); nring(C.R4, '#c96a76'); nring(C.RB, '#eef5fb');
ctx.strokeStyle = 'rgba(20,50,90,0.5)'; ctx.lineWidth = Math.max(0.045, 1.4 / s);
ctx.strokeRect(nx - W, yTopLocal, 2 * W, hMeters);
// Decorative distant stones on neighbor lanes
const deco = [[-0.4, 0.2, '#c9374b'], [0.5, -0.3, '#d9a92b'], [0.1, -4.5, '#c9374b'], [-0.8, -16, '#d9a92b']];
for (const [ox, oy, col] of deco) {
ctx.fillStyle = 'rgba(70,80,95,0.75)';
const dr = Math.max(C.STONE_R, 3.1 / s); ctx.beginPath(); ctx.arc(nx + ox, -oy, dr, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = col;
ctx.beginPath(); ctx.arc(nx + ox, -oy, dr * 0.45, 0, Math.PI * 2); ctx.fill();
}
ctx.restore();
}

// Drop shadow of ice sheet slab
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
roundRect(ctx, -W - 0.28, yTopLocal - 0.28 + 0.18, 2 * (W + 0.28), hMeters + 0.56, 0.18);
ctx.fill();

// Side arena boards / banners
      for (const side of [-1, 1]) {
const bx = side === -1 ? -W - 0.55 : W + 0.06;
ctx.fillStyle = '#12304f';
roundRect(ctx, bx, yTopLocal - 0.2, 0.49, hMeters + 0.4, 0.05);
ctx.fill();
ctx.fillStyle = '#2f81c9';
ctx.fillRect(side === -1 ? -W - 0.09 : W + 0.03, yTopLocal, 0.06, hMeters);
 ctx.save();
ctx.translate(bx + 0.24, yTopLocal + hMeters * 0.5);
ctx.rotate(Math.PI / 2);
ctx.fillStyle = 'rgba(210, 236, 255, 0.72)';
ctx.font = '700 0.24px "Segoe UI", sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
for (let k = -3; k <= 3; k++) {
ctx.fillText(k % 2 === 0 ? 'CURLING CLASH V2' : 'MAKE.FUN  ARENA', k * 5.6, 0);
}
ctx.restore();
}

// Backboard behind house
      ctx.fillStyle = '#1d4ed8';
ctx.fillRect(-W - 0.05, -C.BOARD_BACK_Y - 0.22, 2 * W + 0.1, 0.22);
ctx.fillStyle = '#ef233c';
ctx.fillRect(-W - 0.05, -C.BOARD_BACK_Y, 2 * W + 0.1, 0.07);

// Ice gradient
      const ig = ctx.createLinearGradient(0, yTopLocal, 0, -botWorld);
ig.addColorStop(0, '#d4e8f7');
ig.addColorStop(0.25, '#eaf5fc');
ig.addColorStop(0.6, '#f3f9fe');
ig.addColorStop(1, '#d9ecf8');
ctx.fillStyle = ig;
ctx.fillRect(-W, yTopLocal, 2 * W, hMeters);
ctx.save();
ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
ctx.lineWidth = 0.035;
ctx.strokeRect(-W - 0.01, yTopLocal - 0.01, 2 * W + 0.02, hMeters + 0.02);
ctx.restore();

// Pebble texture locked to world coordinates
      if (this.icePattern) {
ctx.save();
ctx.fillStyle = this.icePattern;
ctx.globalAlpha = 0.85;
ctx.fillRect(-W, yTopLocal, 2 * W, hMeters);
ctx.restore();
}

// Subtle brushed lanes sheen
      for (let i = -3; i <= 3; i++) {
ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(140,185,220,0.05)';
ctx.fillRect(i * 0.68 - 0.16, yTopLocal, 0.32, hMeters);
}

// FGZ active band highlight (between hog line and front of house)
      if (vm.fgzActive) {
const localTop = 1.98, localBot = -C.HOG_Y;
ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
ctx.fillRect(-W, localTop, 2 * W, localBot - localTop);
ctx.save();
ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
ctx.lineWidth = 0.025;
ctx.setLineDash([0.18, 0.14]);
ctx.beginPath();
ctx.moveTo(-W + 0.08, localTop); ctx.lineTo(-W + 0.08, localBot);
ctx.moveTo(W - 0.08, localTop); ctx.lineTo(W - 0.08, localBot);
ctx.stroke();
ctx.restore();
}

// House rings with radial shading
      this.drawHouseRingsWorld(ctx);

// Markings (over rings like real painted lines)
      const line = (x1, y1w, x2, y2w, color, width, dash, minPx) => {
ctx.save();
ctx.strokeStyle = color;
ctx.lineWidth = Math.max(width, (minPx || 1.45) / s);
if (dash) ctx.setLineDash(dash);
ctx.beginPath(); ctx.moveTo(x1, -y1w); ctx.lineTo(x2, -y2w); ctx.stroke();
ctx.restore();
};
 line(0, botWorld, 0, C.BACK_Y, 'rgba(24, 54, 93, 0.5)', 0.032); // center line
      line(-W, 0, W, 0, 'rgba(24, 54, 93, 0.55)', 0.035); // tee line
      line(-W, C.BACK_Y, W, C.BACK_Y, 'rgba(200, 30, 45, 0.85)', 0.05); // back line
      line(-W, C.HOG_Y, W, C.HOG_Y, '#d62839', 0.11, null, 3.5); // house hog line
      line(-W, C.DELIVERY_HOG_Y, W, C.DELIVERY_HOG_Y, '#d62839', 0.11, null, 3.5); // far hog line

// Courtesy line behind hack
      line(-W, C.HACK_Y - 1.6, W, C.HACK_Y - 1.6, 'rgba(24,54,93,0.25)', 0.03, [0.2, 0.2]);

// Sidelines
      line(-W, botWorld, -W, topWorld, '#12355b', 0.065);
line(W, botWorld, W, topWorld, '#12355b', 0.065);

// Hacks
      for (const hx of [-0.32, 0.32]) {
ctx.fillStyle = '#1f2937';
roundRect(ctx, hx - 0.14, -(C.HACK_Y - 0.06) - 0.09, 0.28, 0.18, 0.025);
ctx.fill();
ctx.fillStyle = '#334155';
ctx.fillRect(hx - 0.11, -(C.HACK_Y - 0.06) - 0.07, 0.22, 0.03);
}

// Etched under-ice branding between hog lines
      ctx.save();
ctx.translate(0, 17.2); // local -y for world y=-17.2
      ctx.rotate(-Math.PI / 2);
ctx.fillStyle = 'rgba(30, 105, 180, 0.13)';
ctx.font = '800 1.05px "Segoe UI", sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.fillText('CURLING CLASH', 0, -0.25);
ctx.fillStyle = 'rgba(214, 40, 57, 0.12)';
ctx.font = '800 0.42px "Segoe UI", sans-serif';
ctx.fillText('C H A M P I O N S H I P   ·   V 2', 0, 0.72);
ctx.restore();

// Yardage ticks along sheet edge (every 3m between hog lines)
      ctx.strokeStyle = 'rgba(20, 60, 105, 0.25)';
ctx.lineWidth = 0.018;
for (let yw = -26; yw <= -8; yw += 3) {
ctx.beginPath();
ctx.moveTo(-W + 0.06, -yw); ctx.lineTo(-W + 0.22, -yw);
ctx.moveTo(W - 0.22, -yw); ctx.lineTo(W - 0.06, -yw);
ctx.stroke();
}
}
 drawHouseRingsWorld(ctx) {
// World center (0,0) -> local (0, 0)
      const ring = (r, c0, c1) => {
const g = ctx.createRadialGradient(-r * 0.25, r * 0.3, r * 0.1, 0, 0, r);
g.addColorStop(0, c0); g.addColorStop(1, c1);
ctx.fillStyle = g;
ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = 'rgba(15, 40, 70, 0.10)';
ctx.lineWidth = 0.014;
ctx.stroke();
};
ring(C.R12, '#2d8cf0', '#1a64bc');
ring(C.R8, '#ffffff', '#e8f0f8');
ring(C.R4, '#f43f52', '#cf1b2e');
ring(C.RB, '#ffffff', '#eef4fa');
// Subtle crosshair inside button
      ctx.strokeStyle = 'rgba(30, 64, 100, 0.4)';
ctx.lineWidth = 0.018;
ctx.beginPath();
ctx.moveTo(-C.R12, 0); ctx.lineTo(C.R12, 0);
ctx.moveTo(0, -C.R12); ctx.lineTo(0, C.R12);
ctx.stroke();
}
 drawTrails(ctx, vm) {
const now = performance.now() / 1000;
const activeIds = new Set();
for (const st of vm.stones) {
if (st.active === false) continue;
activeIds.add(st.id);
const sp = Math.hypot(st.vx, st.vy);
let arr = this.trails.get(st.id);
if (!arr) { arr = []; this.trails.set(st.id, arr); }
if (sp > 0.05) {
arr.push({ x: st.x, y: st.y, t: now });
if (arr.length > 36) arr.shift();
} else if (arr.length && now - arr[arr.length - 1].t > 0.9) {
arr.length = 0;
}
while (arr.length && now - arr[0].t > 0.75) arr.shift();
if (arr.length > 1) {
for (let i = 1; i < arr.length; i++) {
const a = arr[i - 1], b = arr[i];
const age = (now - b.t) / 0.75;
const alpha = Math.max(0, (1 - age) * 0.42);
ctx.strokeStyle = st.team === 0 ? 'rgba(255, 120, 135, ' + alpha.toFixed(3) + ')' : 'rgba(250, 195, 40, ' + alpha.toFixed(3) + ')';
ctx.lineWidth = 3.5;
ctx.lineCap = 'round';
ctx.beginPath();
const p0 = this.worldToScreen(a.x, a.y), p1 = this.worldToScreen(b.x, b.y);
ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
ctx.stroke();
}
}
}
for (const key of this.trails.keys()) if (!activeIds.has(key)) this.trails.delete(key);
}
 drawPreview(ctx, vm, timeSec) {
if (!vm.showPreview || !this.preview || !vm.aiming) return;
const pv = this.preview;
const angle = vm.aimAngle;
const s = this.cam.scale;

// Broom target marker on far aim line
      const targetX = Math.tan(angle) * (1.6 - C.HACK_Y);
const tx = U.clamp(targetX, -C.HALF_W + 0.2, C.HALF_W - 0.2);
const bp = this.worldToScreen(tx, 1.6);
ctx.save();
ctx.strokeStyle = 'rgba(20, 160, 210, 0.22)';
ctx.lineWidth = 1.5;
ctx.setLineDash([4, 7]);
const rp = this.worldToScreen(this.preview.releaseX || 0, C.RELEASE_Y);
ctx.beginPath(); ctx.moveTo(rp.x, rp.y); ctx.lineTo(bp.x, bp.y); ctx.stroke();
ctx.restore();

// Draw small skip's broom icon at broom target
      ctx.save();
ctx.translate(bp.x, bp.y);
ctx.fillStyle = 'rgba(244, 183, 0, 0.9)';
ctx.strokeStyle = 'rgba(30, 41, 59, 0.8)';
ctx.lineWidth = 1.4;
ctx.fillRect(-1.6, -11, 3.2, 16);
ctx.strokeRect(-1.6, -11, 3.2, 16);
ctx.fillStyle = '#f8fafc';
roundRect(ctx, -9, 4, 18, 7, 2); ctx.fill(); ctx.stroke();
ctx.restore();
 if (pv.path && pv.path.length > 1) {
const pts = pv.path;
const drawSegment = (fromIdx, toIdx, style, width, dash, glow) => {
if (toIdx <= fromIdx) return;
ctx.save();
ctx.strokeStyle = style;
ctx.lineWidth = width;
ctx.lineCap = 'round';
ctx.lineJoin = 'round';
if (glow) { ctx.shadowColor = style; ctx.shadowBlur = 9; }
if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = -timeSec * 34; }
ctx.beginPath();
for (let i = fromIdx; i <= toIdx; i++) {
const p = this.worldToScreen(pts[i].x, pts[i].y);
if (i === fromIdx) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
}
ctx.stroke();
ctx.restore();
};
 const hitIdx = pv.hitIndex !== undefined ? pv.hitIndex : -1;
const endIdx = pts.length - 1;
// Soft outer glow over whole curve
        ctx.save();
ctx.strokeStyle = 'rgba(14, 165, 233, 0.16)';
ctx.lineWidth = 8;
ctx.lineJoin = 'round';
ctx.beginPath();
for (let i = 0; i < pts.length; i++) {
const p = this.worldToScreen(pts[i].x, pts[i].y);
if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
}
ctx.stroke();
ctx.restore();
 if (hitIdx >= 1) {
drawSegment(0, hitIdx, '#06b6d4', 3, [7, 6], true);
drawSegment(hitIdx, endIdx, 'rgba(245, 158, 11, 0.92)', 2.5, [4, 6], false);
} else {
drawSegment(0, endIdx, '#06b6d4', 3, [7, 6], true);
}

// Predicted landing reticle
        const last = pts[endIdx];
const lp = this.worldToScreen(last.x, last.y);
const col = pv.hogged || pv.outOfPlay ? '#e11d48' : pv.collides ? '#d97706' : '#059669';
const pulse = 1 + 0.12 * Math.sin(timeSec * 6);
ctx.save();
ctx.strokeStyle = col;
ctx.fillStyle = col;
ctx.lineWidth = 2.2;
ctx.beginPath(); ctx.arc(lp.x, lp.y, 13 * pulse, 0, Math.PI * 2); ctx.stroke();
ctx.globalAlpha = 0.45;
ctx.beginPath(); ctx.arc(lp.x, lp.y, 6, 0, Math.PI * 2); ctx.stroke();
ctx.globalAlpha = 1;
ctx.font = '700 11px "Segoe UI", "Microsoft YaHei", sans-serif';
ctx.textAlign = 'left';
const label = pv.hogged ? '预计未过掷线' : pv.outOfPlay ? '预计出界' : pv.collides ? '预计撞击后落点' : '预计落点';
const tw = ctx.measureText(label).width + 12;
ctx.fillStyle = 'rgba(10, 25, 45, 0.85)';
roundRect(ctx, lp.x + 16, lp.y - 11, tw, 22, 6); ctx.fill();
ctx.fillStyle = col;
ctx.fillText(label, lp.x + 22, lp.y + 4);
ctx.restore();

// Highlight predicted first impacted stone
        if (pv.firstHitId !== null && pv.firstHitId !== undefined) {
const target = vm.stones.find((st) => st.id === pv.firstHitId && st.active !== false);
if (target) {
const tp = this.worldToScreen(target.x, target.y);
const r = Math.max(14, C.STONE_R * s * 1.6);
ctx.save();
ctx.strokeStyle = '#f59e0b';
ctx.lineWidth = 2.5;
for (let k = 0; k < 4; k++) {
const a0 = k * Math.PI / 2 + timeSec * 1.5;
ctx.beginPath(); ctx.arc(tp.x, tp.y, r, a0, a0 + 0.55); ctx.stroke();
}
ctx.restore();
}
}
}
}
 drawStones(ctx, vm, timeSec) {
const s = this.cam.scale;
const stoneSizePx = Math.max(16, SPRITE_WORLD * s);
const list = vm.stones.filter((st) => st.active !== false).sort((a, b) => {
const am = a.vx !== 0 || a.vy !== 0 ? 1 : 0, bm = b.vx !== 0 || b.vy !== 0 ? 1 : 0;
return am - bm || a.id - b.id;
});
const scoringSet = vm.scoringSet || new Set();
 for (const st of list) {
const p = this.worldToScreen(st.x, st.y);
if (p.x < -60 || p.x > this.w + 60 || p.y < -60 || p.y > this.h + 60) continue;

// Scoring glow ring
        if (scoringSet.has(st.id)) {
const r = stoneSizePx * 0.43;
ctx.save();
ctx.strokeStyle = vm.endReview ? 'rgba(250, 204, 21, 0.98)' : 'rgba(250, 204, 21, 0.72)';
ctx.lineWidth = vm.endReview ? 3.5 : 2.4;
if (vm.endReview) { ctx.shadowColor = '#facc15'; ctx.shadowBlur = 14; }
ctx.beginPath(); ctx.arc(p.x, p.y, r + Math.sin(timeSec * 5) * 1.4, 0, Math.PI * 2); ctx.stroke();
ctx.restore();
}

// Active delivered stone indicator ring
        if (st.id === vm.activeShotId && vm.phase !== 'idle') {
ctx.save();
ctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
ctx.lineWidth = 1.8;
ctx.setLineDash([4, 4]);
ctx.lineDashOffset = -timeSec * 20;
ctx.beginPath(); ctx.arc(p.x, p.y, stoneSizePx * 0.37, 0, Math.PI * 2); ctx.stroke();
ctx.restore();
}

// Spin direction arc while rotating & moving
        const sp = Math.hypot(st.vx, st.vy);
if (st.spin !== 0 && (sp > 0.1 || st.rotEnergy > 0.05) && st.rotEnergy > 0.05) {
ctx.save();
ctx.strokeStyle = st.spin < 0 ? 'rgba(14, 116, 233, 0.7)' : 'rgba(234, 88, 12, 0.7)';
ctx.lineWidth = 2;
const rr = stoneSizePx * 0.36;
const base = timeSec * st.spin * 6;
ctx.beginPath();
ctx.arc(p.x, p.y, rr, base, base + st.spin * 1.4, st.spin < 0);
ctx.stroke();
ctx.restore();
}
 if (stoneSizePx > 2) {
ctx.drawImage(this.bodies[st.team], p.x - stoneSizePx / 2, p.y - stoneSizePx / 2, stoneSizePx, stoneSizePx);
ctx.save();
ctx.translate(p.x, p.y);
ctx.rotate(st.rotAngle + st.spin * 0.9);
ctx.drawImage(this.handles[st.team], -stoneSizePx / 2, -stoneSizePx / 2, stoneSizePx, stoneSizePx);
ctx.restore();
}

// Number badge (visible when zoomed enough, or always small dot color accent)
        if (s > 34) {
ctx.save();
ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
ctx.beginPath(); ctx.arc(p.x + stoneSizePx * 0.26, p.y + stoneSizePx * 0.25, 6.2, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#ffffff';
ctx.font = '700 9px "Segoe UI", sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.fillText(String(st.num), p.x + stoneSizePx * 0.26, p.y + stoneSizePx * 0.25 + 0.5);
ctx.restore();
}
}
}
 drawBrooms(ctx, vm, timeSec) {
if (!vm.sweepIds || !vm.sweepIds.size) return;
for (const st of vm.stones) {
if (!vm.sweepIds.has(st.id) || st.active === false) continue;
const sp = Math.hypot(st.vx, st.vy);
if (sp < 0.03) continue;
const p = this.worldToScreen(st.x, st.y);
const scalePx = Math.max(14, this.cam.scale * 0.42);
// Forward direction on screen is opposite vy (up is -y)
        const angle = Math.atan2(st.vy, st.vx); // world angle from +x
        // Brooms sit ahead of stone along direction of travel (screen forward = up-ish)
        const fx = st.vx / sp, fy = st.vy / sp; // world forward unit
        // Two sweepers slightly ahead-left and ahead-right
        for (let side = -1; side <= 1; side += 2) {
const sweepPhase = Math.sin(timeSec * 78 + (side > 0 ? 0 : Math.PI)) * 0.11;
const aheadM = C.STONE_R + 0.15;
const sideM = side * 0.26 + sweepPhase * 0.7;
const wx = st.x + fx * aheadM + fy * sideM;
const wy = st.y + fy * aheadM - fx * sideM;
const bp = this.worldToScreen(wx, wy);
const bAngle = Math.atan2(-fy, fx) + Math.PI / 2 + sweepPhase * 2.2; // brush bar perpendicular to motion
 ctx.save();
ctx.translate(bp.x, bp.y);
// Brush shadow
          ctx.fillStyle = 'rgba(15,23,42,0.22)';
ctx.beginPath(); ctx.ellipse(2, 3, scalePx * 0.55, scalePx * 0.2, bAngle, 0, Math.PI * 2); ctx.fill();
 ctx.rotate(bAngle);
// Brush head (black/yellow pad)
          const bw = scalePx * 0.95, bh = Math.max(4, scalePx * 0.26);
ctx.fillStyle = '#111827';
roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 2); ctx.fill();
ctx.fillStyle = '#facc15';
ctx.fillRect(-bw / 2 + 2, -bh / 2 + 1, bw - 4, 2.2);
// Handle shaft pointing toward skip's side
          ctx.strokeStyle = '#e2e8f0';
ctx.lineWidth = 2.2;
ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(side * scalePx * 0.85, scalePx * 1.45); ctx.stroke();
ctx.fillStyle = st.team === 0 ? '#ef233c' : '#f4b400';
ctx.beginPath(); ctx.arc(side * scalePx * 0.85, scalePx * 1.45, 3.4, 0, Math.PI * 2); ctx.fill();
ctx.restore();
}
}
}
 drawWorldParticles(ctx) {
for (const p of this.particles) {
const sp = this.worldToScreen(p.x, p.y);
const alpha = Math.max(0, 1 - p.life / p.max);
const r = Math.max(1.2, p.r * this.cam.scale);
ctx.fillStyle = p.kind === 'spark' ? 'rgba(255, 210, 90, ' + alpha + ')' : 'rgba(240, 250, 255, ' + (alpha * 0.9).toFixed(3) + ')';
ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2); ctx.fill();
}
}
 drawScreenFloaters(ctx) {
for (const f of this.floaters) {
const p = this.worldToScreen(f.x, f.y);
const t = f.life / f.max;
const alpha = t < 0.15 ? t / 0.15 : 1 - Math.pow((t - 0.15) / 0.85, 2);
const y = p.y - 26 - t * 38;
ctx.save();
ctx.globalAlpha = Math.max(0, alpha);
ctx.font = (f.big ? '800 19px' : '700 13px') + ' "Segoe UI", "Microsoft YaHei", sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 6;
ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8, 20, 38, 0.85)';
ctx.strokeText(f.text, p.x, y);
ctx.fillStyle = f.color;
ctx.fillText(f.text, p.x, y);
ctx.restore();
}
}
 drawConfetti(ctx) {
for (const c of this.confetti) {
ctx.save();
ctx.translate(c.x, c.y);
ctx.rotate(c.rot);
ctx.fillStyle = c.color;
ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
ctx.restore();
}
}

// Detailed close-up of house rendered in the side card canvas
    renderHouseCam(vm, timeSec) {
const ctx = this.hctx;
const w = this.hw, h = this.hh;
ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
 const viewH = 8.55, viewW = 5.1;
const scale = Math.min(w / viewW, h / viewH);
const cx = 0, cy = -2.22;
this.houseView = { scale, cx, cy, ox: w / 2, oy: h / 2 };
 const toX = (wx) => w / 2 + (wx - cx) * scale;
const toY = (wy) => h / 2 - (wy - cy) * scale;

ctx.fillStyle = '#16314e';
ctx.fillRect(0, 0, w, h);
const iceBg = ctx.createLinearGradient(0, 0, 0, h);
iceBg.addColorStop(0, '#e3f2fc'); iceBg.addColorStop(0.5, '#f2f9fe'); iceBg.addColorStop(1, '#d9edf9');
ctx.fillStyle = iceBg;
ctx.fillRect(toX(-C.HALF_W), 0, toX(C.HALF_W) - toX(-C.HALF_W), h);

// Subtle ice pebbles in inset
      if (this.icePattern) {
ctx.save();
ctx.globalAlpha = 0.55;
ctx.fillStyle = this.icePattern;
ctx.fillRect(0, 0, w, h);
ctx.restore();
}

// Side lines
      ctx.strokeStyle = '#12355b';
ctx.lineWidth = 2;
for (const sx of [-C.HALF_W, C.HALF_W]) {
const px = toX(sx);
if (px > 0 && px < w) { ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke(); }
}

// Rings
      const ring = (r, color) => {
ctx.fillStyle = color;
ctx.beginPath(); ctx.arc(toX(0), toY(0), r * scale, 0, Math.PI * 2); ctx.fill();
};
ring(C.R12, '#2379d4');
ring(C.R8, '#fbfdff');
ring(C.R4, '#e83446');
ring(C.RB, '#ffffff');

// Lines
      ctx.strokeStyle = 'rgba(20,50,85,0.55)';
ctx.lineWidth = 1.4;
ctx.beginPath();
ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), h);
ctx.moveTo(0, toY(0)); ctx.lineTo(w, toY(0));
ctx.stroke();
ctx.strokeStyle = '#c81e2b';
ctx.lineWidth = 2.2;
ctx.beginPath(); ctx.moveTo(0, toY(C.BACK_Y)); ctx.lineTo(w, toY(C.BACK_Y)); ctx.stroke();
if (toY(C.HOG_Y) < h - 4) {
ctx.lineWidth = 3; ctx.strokeStyle = '#d62839';
ctx.beginPath(); ctx.moveTo(0, toY(C.HOG_Y)); ctx.lineTo(w, toY(C.HOG_Y)); ctx.stroke();
ctx.fillStyle = 'rgba(180,20,35,0.85)'; ctx.font = '700 9px "Segoe UI", sans-serif';
ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
ctx.fillText('HOG LINE 掷线', 6, toY(C.HOG_Y) - 3);
}

// Hog line if in view (y = -6.4 usually below inset; draw off-screen indicator if guards outside)
      const topYWorld = cy + (h / 2) / scale; // highest world Y visible
      const botYWorld = cy - (h / 2) / scale; // lowest world Y visible

// Off-screen stone indicators (guards between view bottom and hog line)
      let hiddenAbove = 0;
for (const st of vm.stones) {
if (st.active === false) continue;
if (toY(st.y) > h - 4) hiddenAbove++;
}
if (hiddenAbove > 0) {
ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
roundRect(ctx, w / 2 - 48, h - 22, 96, 18, 9); ctx.fill();
ctx.fillStyle = '#fde68a';
ctx.font = '700 10px "Microsoft YaHei", sans-serif';
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.fillText('↓ 外侧占位壶 ' + hiddenAbove + ' 颗', w / 2, h - 13);
}

// Dotted measure lines to closest stone of each team
      if (vm.measure) {
ctx.save();
ctx.setLineDash([3, 3]);
ctx.lineWidth = 1.2;
if (vm.measure.redId !== null && isFinite(vm.measure.red)) {
const st = vm.stones.find((s) => s.id === vm.measure.redId);
if (st && st.active !== false) {
ctx.strokeStyle = 'rgba(225, 29, 72, 0.85)';
ctx.beginPath(); ctx.moveTo(toX(0), toY(0)); ctx.lineTo(toX(st.x), toY(st.y)); ctx.stroke();
}
}
if (vm.measure.yellowId !== null && isFinite(vm.measure.yellow)) {
const st = vm.stones.find((s) => s.id === vm.measure.yellowId);
if (st && st.active !== false) {
ctx.strokeStyle = 'rgba(202, 138, 4, 0.9)';
ctx.beginPath(); ctx.moveTo(toX(0), toY(0)); ctx.lineTo(toX(st.x), toY(st.y)); ctx.stroke();
}
}
ctx.restore();
}

// Preview curve in house cam
      if (vm.showPreview && vm.aiming && this.preview && this.preview.path) {
const pts = this.preview.path;
ctx.save();
ctx.strokeStyle = '#0891b2';
ctx.lineWidth = 2.2;
ctx.setLineDash([5, 4]);
ctx.lineDashOffset = -timeSec * 24;
ctx.beginPath();
let started = false;
for (const p of pts) {
const x = toX(p.x), y = toY(p.y);
if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
}
if (started) ctx.stroke();
ctx.restore();
if (started) {
const lastIn = [...pts].reverse().find((p) => {
const x = toX(p.x), y = toY(p.y);
return x >= 0 && x <= w && y >= 0 && y <= h;
});
if (lastIn) {
ctx.strokeStyle = '#059669';
ctx.lineWidth = 2;
ctx.beginPath(); ctx.arc(toX(lastIn.x), toY(lastIn.y), 8, 0, Math.PI * 2); ctx.stroke();
}
}
}

// Stones (slightly enlarged minimum size in inset for legibility)
      const scoringSet = vm.scoringSet || new Set();
for (const st of vm.stones) {
if (st.active === false) continue;
const sx = toX(st.x), sy = toY(st.y);
if (sx < -30 || sx > w + 30 || sy < -30 || sy > h + 30) continue;
const sizePx = SPRITE_WORLD * scale * 1.16;
if (scoringSet.has(st.id)) {
ctx.save();
ctx.strokeStyle = '#facc15';
ctx.lineWidth = 2.4;
ctx.beginPath(); ctx.arc(sx, sy, sizePx * 0.42, 0, Math.PI * 2); ctx.stroke();
ctx.restore();
}
ctx.drawImage(this.bodies[st.team], sx - sizePx / 2, sy - sizePx / 2, sizePx, sizePx);
ctx.save();
ctx.translate(sx, sy);
ctx.rotate(st.rotAngle + st.spin * 0.9);
ctx.drawImage(this.handles[st.team], -sizePx / 2, -sizePx / 2, sizePx, sizePx);
ctx.restore();

// Crisp shot number tag beside stone
        ctx.save();
ctx.fillStyle = st.team === 0 ? '#be123c' : '#a16207';
ctx.font = '800 10px "Segoe UI", sans-serif';
ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
const tx = sx + sizePx * 0.36, ty = sy - sizePx * 0.3;
ctx.strokeText(String(st.num), tx, ty);
ctx.fillText(String(st.num), tx, ty);
ctx.restore();
}

// Aim crosshair preview at clicked target in house view
      if (vm.aiming && vm.aimPoint && this.camMode !== 'house') {
// handled by trajectory; show click target cross if inside house bounds
      }

// Distance badge of current leader stone at top-left
      const ev = vm.endEval;
if (ev && ev.ranked && ev.ranked.length) {
const top = ev.ranked[0];
const label = (top.team === 0 ? '红领先 ' : '黄领先 ') + U.formatMeters(top.dist);
ctx.font = '700 11px "Microsoft YaHei", sans-serif';
ctx.fillStyle = 'rgba(13, 31, 53, 0.85)';
roundRect(ctx, 8, 8, ctx.measureText(label).width + 20, 22, 6); ctx.fill();
ctx.fillStyle = top.team === 0 ? '#fb7185' : '#facc15';
ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
ctx.fillText(label, 16, 19);
}
}
}
 function roundRect(ctx, x, y, w, h, r) {
const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
ctx.beginPath();
ctx.moveTo(x + rr, y);
ctx.arcTo(x + w, y, x + w, y + h, rr);
ctx.arcTo(x + w, y + h, x, y + h, rr);
ctx.arcTo(x, y + h, x, y, rr);
ctx.arcTo(x, y, x + w, y, rr);
ctx.closePath();
}
 CC.Renderer = Renderer;
CC.roundRect = roundRect;
})();
