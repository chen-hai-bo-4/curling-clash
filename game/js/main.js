(function () {
'use strict';
const CC = (window.CC = window.CC || {});
const C = CC.C;
const U = CC.utils;
const P = CC.physics;
const S = CC.score;
 class Game {
constructor() {
this.canvas = document.getElementById('gameCanvas');
this.houseCanvas = document.getElementById('houseCanvas');
this.sound = new CC.SoundEngine();
this.renderer = new CC.Renderer(this.canvas, this.houseCanvas);
 this.cfg = { ends: 4, rocksPerTeam: 6, difficulty: 'normal', firstHammer: 0 };
this.state = 'menu';
this.phase = 'idle';
this.stones = [];
this.endScores = [[], []];
this.totals = [0, 0];
this.thrown = [0, 0];
this.hammer = 0;
this.currentTeam = 0;
this.endIndex = 0;
this.fgzLimit = S.fgzLimitFor(this.cfg.rocksPerTeam);
this.nextId = 1;
this.timers = [];
this.aiToken = 0;
 this.spin = 0;
this.power = P.powerForStopY(0);
this.aimAngle = 0;
this.aimPoint = { x: 0, y: 0 };
this.showPreview = true;
this.previewDirty = true;
this.previewCooldown = 0;
this.charging = false;
this.chargeT = 0;
this.chargeStartPower = 0.66;
 this.activeShotId = null;
this.activeShotTeam = 0;
this.pendingVel = { vx: 0, vy: 0 };
this.aiSweepUntilY = -Infinity;
this.settleTimer = 0;
this.stepSweepSet = new Set();
this.renderSweepIds = new Set();
this.sweepActiveNow = false;
this.beforeShotSnapshot = null;
this.thrownBeforeThisShot = 0;
this.subEvents = [];
this.lastClackTime = 0;
this.sprayTimer = 0;
 this.timeScales = [1, 2, 3];
this.speedIndex = 0;
this.timeScale = 1;
this.stats = { playerThrows: 0, takeouts: 0, drawsInHouse: 0, bestEnd: 0 };
 this.populateDemoStones();
 this.ui = new CC.UI(this);
try {
const saved = JSON.parse(localStorage.getItem(C.STORAGE_KEY) || 'null');
this.ui.loadSettingsToForm(saved);
} catch (e) { /* ignore */ }
 this.input = new CC.InputManager(this.canvas, this.houseCanvas, this.inputHandlers());
this.input.bindSweepButton(document.getElementById('sweepBtn'));
      this.ui.setSpin(this.spin);
      this.ui.setPower(this.power);
      this.ui.setCameraButtons(this.renderer.camMode);
      this.ui.setTelemetry(0, 0, '—');
      this.ui.setTelemetry(0, 0, '—');
this.ui.setSpeed(this.timeScale);
this.ui.updateScoreboard(this);
this.ui.updateRocks(this);
this.ui.setTurnInfo(this);
 window.addEventListener('resize', () => this.renderer.resize());
if (window.ResizeObserver) {
new ResizeObserver(() => this.renderer.resize()).observe(this.canvas);
}
 this.lastFrame = performance.now();
this.hudTimer = 0;
this.raf = requestAnimationFrame((t) => this.loop(t));
}
 inputHandlers() {
return {
onInteract: () => this.sound.ensure(), onHover: (x, y) => { if (this.state === 'aiming' && !this.charging) this.aimAtScreen(x, y, false, true); }, onClickAim: (x, y) => { if (this.state === 'aiming' && !this.charging) { this.aimAtScreen(x, y, true, false); this.sound.click(); } }, onHouseHover: (x, y) => { if (this.state === 'aiming' && !this.charging) this.aimAtHouseScreen(x, y, false, true); }, onHouseAim: (x, y) => { if (this.state === 'aiming' && !this.charging) { this.aimAtHouseScreen(x, y, true, false); this.sound.click(); } }, onChargeStart: () => this.startCharge(), onChargeEnd: () => this.endCharge(true), onChargeCancel: () => this.endCharge(false), onSweepChange: () => {}, onAngleAxis: (axis, dt) => {
if (this.state !== 'aiming' || this.charging) return;
this.aimAngle = U.clamp(this.aimAngle + axis * 0.055 * dt, -C.MAX_ANGLE, C.MAX_ANGLE);
this.syncAimPoint();
this.previewDirty = true;
}, onPowerAxis: (axis, dt) => {
if (this.state !== 'aiming' || this.charging) return;
this.setPower(this.power + axis * 0.22 * dt);
}, onSpin: (spin) => { if (this.state === 'aiming') { this.setSpin(spin); this.sound.click(); } }, onPrimary: () => this.primaryAction(), onCycleCam: () => { this.setCameraMode(this.renderer.cycleCamera()); }, onCycleSpeed: () => this.cycleSpeed(), onToggleMute: () => { const m = this.sound.toggleMute(); this.ui.setSoundIcon(m); }, onPresetStep: (dir) => {
if (this.state !== 'aiming') return;
const cur = Math.max(0, this.ui.presetPowers.findIndex((p) => Math.abs(p - this.power) < 0.01));
const next = U.clamp(cur + dir, 0, C.PRESETS.length - 1);
this.applyPreset(next);
}, onEscape: () => {
if (this.ui.isOverlayOpen('rulesOverlay')) this.ui.closeRules();
else if (this.charging) this.endCharge(false);
}, onHelp: () => {
if (this.ui.isOverlayOpen('rulesOverlay')) this.ui.closeRules();
else this.ui.openRules();
}, onWheel: (dy) => { this.renderer.zoomBy(dy < 0 ? 1.12 : 1 / 1.12); }, isAiming: () => this.state === 'aiming', isSliding: () => this.state === 'sliding' };
}
 saveSettings() {
try { localStorage.setItem(C.STORAGE_KEY, JSON.stringify(this.ui.getSettings())); } catch (e) { /* ignore */ }
}
 populateDemoStones() {
this.stones = [ P.makeStone({ id: 901, team: 0, num: 1, x: -0.22, y: 0.12 }), P.makeStone({ id: 902, team: 1, num: 1, x: 0.45, y: -0.35 }), P.makeStone({ id: 903, team: 0, num: 2, x: -0.55, y: -0.55 }), P.makeStone({ id: 904, team: 1, num: 2, x: 0.15, y: -4.3 }), P.makeStone({ id: 905, team: 1, num: 3, x: -1.05, y: 0.5 }) ];
this.endEval = S.evaluateEnd(this.stones);
}
 schedule(delaySec, fn) {
this.timers.push({ t: delaySec, fn });
}
 clearScheduled() {
this.timers.length = 0;
this.aiToken++;
}
 backToMenu() {
this.clearScheduled();
this.charging = false;
this.phase = 'idle';
this.state = 'menu';
this.thrown = [0, 0];
this.endIndex = 0;
this.hammer = 0;
this.currentTeam = 0;
this.endScores = [[], []];
this.totals = [0, 0];
this.populateDemoStones();
this.ui.showOverlay('endOverlay', false);
this.ui.showOverlay('matchOverlay', false);
this.ui.showOverlay('menuOverlay', true);
this.ui.setTurnInfo(this);
}
 startMatch(settings) {
this.clearScheduled();
this.sound.ensure();
this.cfg = {
ends: Number(settings.ends) || 4, rocksPerTeam: Number(settings.rocksPerTeam) || 6, difficulty: settings.difficulty || 'normal', firstHammer: Number(settings.firstHammer) || 0 };
this.fgzLimit = S.fgzLimitFor(this.cfg.rocksPerTeam);
this.stones = [];
this.endScores = [[], []];
this.totals = [0, 0];
this.thrown = [0, 0];
this.endIndex = 0;
this.hammer = this.cfg.firstHammer;
this.currentTeam = 1 - this.hammer;
this.phase = 'idle';
this.spin = 0;
this.power = P.powerForStopY(0);
this.aimAngle = 0;
this.syncAimPoint();
this.charging = false;
this.activeShotId = null;
this.nextId = 1;
this.stats = { playerThrows: 0, takeouts: 0, drawsInHouse: 0, bestEnd: 0 };
this.renderSweepIds.clear();
 this.ui.clearFeed();
this.ui.showOverlay('menuOverlay', false);
this.ui.showOverlay('endOverlay', false);
this.ui.showOverlay('matchOverlay', false);
this.ui.showOverlay('rulesOverlay', false);
this.ui.setSpin(this.spin);
this.ui.setPower(this.power);
this.ui.addFeed('比赛开始！红队（你）对阵黄队（AI），共 ' + this.cfg.ends + ' 局，每队 ' + this.cfg.rocksPerTeam + ' 壶。', 'good');
this.ui.addFeed(C.TEAM_NAMES[this.hammer] + ' 获得首局后手权 (Hammer)。');
this.beginTurn();
}
 beginTurn() {
this.phase = 'idle';
this.activeShotId = null;
this.charging = false;
this.renderSweepIds.clear();
this.previewDirty = true;
this.settleTimer = 0;
 this.ui.setTurnInfo(this);
this.ui.setSpin(this.spin);
this.ui.setPower(this.power);
 if (this.currentTeam === C.TEAM_PLAYER) {
this.state = 'aiming';
this.ui.setTurnInfo(this);
this.ui.setStatusPill('你的回合 · 瞄准目标并投壶');
this.ui.setStrategyTip(this.computeStrategyTip());
this.previewDirty = true;
} else {
this.state = 'aiThinking';
this.ui.setTurnInfo(this);
this.ui.setStatusPill('AI 正在推演线路与碰撞...');
this.runAiTurn();
}
}
 runAiTurn() {
const token = ++this.aiToken;
const t0 = performance.now();
const diff = C.DIFFICULTY[this.cfg.difficulty] || C.DIFFICULTY.normal;
const aiCtx = {
team: C.TEAM_AI, rocksPerTeam: this.cfg.rocksPerTeam, thrownBefore: this.thrown[0] + this.thrown[1], fgzLimit: this.fgzLimit, hammerTeam: this.hammer, scoreDiff: this.totals[1] - this.totals[0], endIndex: this.endIndex, totalEnds: this.cfg.ends, difficultyKey: this.cfg.difficulty, myNum: this.thrown[1] + 1 };
 CC.ai.chooseShot(this.stones, aiCtx, (done, total) => {
if (token !== this.aiToken || this.state !== 'aiThinking') return;
this.ui.setStatusPill('AI 模拟线路中 (' + done + '/' + total + ')...');
}).then((shot) => {
const elapsed = performance.now() - t0;
const waitMs = Math.max(0, diff.thinkMs - elapsed);
setTimeout(() => {
if (token !== this.aiToken || this.state !== 'aiThinking') return;
this.spin = shot.spin;
this.power = shot.power;
this.aimAngle = shot.angle;
this.syncAimPoint();
this.ui.setSpin(this.spin);
this.ui.setPower(this.power);
this.aiSweepUntilY = shot.sweepUntilY;
this.executeThrow({ angle: shot.angle, power: shot.power, spin: shot.spin, isAI: true, label: shot.label });
}, waitMs);
});
}
 computeStrategyTip() {
const ev = S.evaluateEnd(this.stones);
const m = S.liveMeasure(this.stones);
const rocksLeftMe = this.cfg.rocksPerTeam - this.thrown[0];
const rocksLeftAi = this.cfg.rocksPerTeam - this.thrown[1];
const fgzOn = (this.thrown[0] + this.thrown[1]) < this.fgzLimit;
const guardBlocks = this.stones.some((s) => s.team === 1 && S.inFgzZone(s) && Math.abs(s.x) < 0.55);
 if (!this.stones.length) {
return this.hammer === 0 ? '你拥有本局后手权（最后一壶）：先投一颗中路「占位」或精准「进营」占住圆心，掌控主动。' : '本局 AI 后手：先用「进营」抢占圆心，逼对手后手强攻；留意自由防守区规则。';
}
if (ev.winner === 1) {
if (guardBlocks && fgzOn) return '对方中路有受保护的占位壶：切勿直球硬撞（FGZ 违例会恢复），选「左旋/右旋」画弧线绕进营！';
if (m.yellow < 0.5) return '黄壶距圆心仅 ' + U.formatMeters(m.yellow) + '：推荐「轻击/击打」清掉它；中路受阻就用旋转弧线进营贴近。';
return '圆心暂被黄队控制：可旋转进营贴近圆心，或选「轻击」敲掉对方领先壶。';
}
if (ev.winner === 0) {
if (rocksLeftAi >= 2 && rocksLeftMe > 1) return '你暂时领先（红壶距圆心 ' + U.formatMeters(m.red) + '）：可再进营一颗扩大优势，或「占位」保护得分壶。';
return '收尾关键壶：护住你的领先红壶，或用「击打/猛击」清掉对方最接近圆心的威胁壶。';
}
return '场上壶多但未进大本营：选「进营」直取圆心，注意利用旋转绕过中路壶群。';
}
 aimAtScreen(sx, sy, click, fromHover) {
const w = this.renderer.screenToWorld(sx, sy);
const dy = Math.max(4, w.y - C.HACK_Y);
this.aimAngle = U.clamp(Math.atan2(w.x, dy), -C.MAX_ANGLE, C.MAX_ANGLE);
this.aimPoint = w;
this.previewDirty = true;
if (click) this.ui.setStatusPill('已锁定瞄准方向 · 按 Enter 或点「投出冰壶」');
}
 aimAtHouseScreen(hx, hy) {
const w = this.renderer.houseScreenToWorld(hx, hy);
this.aimAngle = P.angleForTarget(w.x, w.y);
this.aimPoint = w;
this.previewDirty = true;
}
 syncAimPoint() {
this.aimPoint = { x: Math.tan(this.aimAngle) * (0 - C.HACK_Y), y: 0 };
}
 setSpin(spin) {
if (this.state !== 'aiming') return;
this.spin = spin;
this.ui.setSpin(spin);
this.previewDirty = true;
}
 setPower(power) {
this.power = U.clamp(power, 0, 1);
this.ui.setPower(this.power);
this.previewDirty = true;
}
 applyPreset(index) {
if (this.state !== 'aiming') return;
const p = C.PRESETS[index];
if (!p) return;
this.setPower(this.ui.presetPowers[index]);
this.ui.setStatusPill('已选「' + p.short + '」力度 · 可继续瞄准或点投出');
}
 setCameraMode(mode) {
this.renderer.setCameraMode(mode);
this.ui.setCameraButtons(mode);
}
 cycleSpeed() {
this.speedIndex = (this.speedIndex + 1) % this.timeScales.length;
this.timeScale = this.timeScales[this.speedIndex];
this.ui.setSpeed(this.timeScale);
this.sound.click();
}
 startCharge() {
if (this.state !== 'aiming' || this.charging) return;
this.charging = true;
this.chargeT = 0;
this.chargeStartPower = this.power;
this.ui.setStatusPill('蓄力中... 松开空格 / 鼠标投出');
}
 endCharge(shouldThrow) {
if (!this.charging) return;
this.charging = false;
if (shouldThrow && this.state === 'aiming') this.playerThrow();
}
 playerThrow() {
if (this.state !== 'aiming') return;
this.charging = false;
this.input.chargeKey = this.input.chargePointer = false;
this.aiSweepUntilY = -Infinity;
this.executeThrow({ angle: this.aimAngle, power: this.power, spin: this.spin, isAI: false });
}
 primaryAction() {
if (this.ui.isOverlayOpen('rulesOverlay')) { this.ui.closeRules(); return; }
if (this.state === 'menu') { this.startMatch(this.ui.getSettings()); return; }
if (this.ui.isOverlayOpen('endOverlay')) { this.advanceAfterEnd(); return; }
if (this.ui.isOverlayOpen('matchOverlay')) { this.startMatch(this.cfg); return; }
if (this.state === 'aiming') this.playerThrow();
}
 executeThrow(opts) {
const team = opts.isAI ? C.TEAM_AI : C.TEAM_PLAYER;
const angle = U.clamp(opts.angle, -C.MAX_ANGLE, C.MAX_ANGLE);
const power = U.clamp(opts.power, 0, 1);
const spin = opts.spin || 0;
const v0 = P.powerToSpeed(power);

// Snapshot board before throw for FGZ rollback & takeout stats
      this.beforeShotSnapshot = this.stones.filter((s) => s.active !== false).map((s) => {
const c = P.cloneStone(s);
c.vx = 0; c.vy = 0;
return c;
});
this.thrownBeforeThisShot = this.thrown[0] + this.thrown[1];
this.shotTeam = team;
this.shotHadCollision = false;
 const stone = P.makeStone({
id: this.nextId++, team, num: this.thrown[team] + 1, x: 0, y: C.HACK_Y, vx: 0, vy: 0, spin, throwing: true });
this.stones.push(stone);

// Delivery push-off parameters from hack to release line
      const rx = P.releaseXForAngle(angle);
const ry = C.RELEASE_Y;
const dx = rx - 0, dy = ry - C.HACK_Y;
const L = Math.hypot(dx, dy);
const T = C.PUSH_TIME;
// Position profile s(u) = L * ((1-k)*u + k*u^2) with velocity at u=1 equal to v0
      const k = U.clamp((v0 * T) / L - 1, -0.55, 1.4);
 this.push = {
stone, u: 0, T, L, k, dirX: dx / L, dirY: dy / L, vxFinal: v0 * Math.sin(angle), vyFinal: v0 * Math.cos(angle), angle };
 this.activeShotId = stone.id;
this.activeShotTeam = team;
this.phase = 'delivery';
this.state = 'sliding';
this.settleTimer = 0;
this.previewDirty = false;
this.renderSweepIds.clear();
 if (team === 0) this.stats.playerThrows++;
 const spinText = spin < 0 ? '左旋' : spin > 0 ? '右旋' : '直球';
const label = opts.label || (power < 0.45 ? '占位/轻挡' : power < 0.74 ? '进营 Draw' : power < 0.86 ? '轻击 Control' : '击打 Hit');
this.ui.addFeed((team === 0 ? '你' : 'AI') + ' 投出「' + label + '」· ' + spinText + ' · 力度 ' + Math.round(power * 100) + '%', team === 0 ? 'red' : 'yellow');
this.ui.setTurnInfo(this);
this.ui.setStatusPill(team === 0 ? '按住 空格 / 鼠标 / 扫冰键 进行扫冰！' : '黄队冰壶滑行中 · 观察线路与碰撞');
}
 computeSweepTargets() {
const out = [];
const active = this.stones.find((s) => s.id === this.activeShotId && s.active !== false);
if (active && (active.vx !== 0 || active.vy !== 0)) out.push(active);
else {
for (const s of this.stones) {
if (s.active !== false && s.team === this.activeShotTeam && (s.vx !== 0 || s.vy !== 0)) out.push(s);
}
}
return out;
}
 updateSweepForSubstep() {
this.stepSweepSet.clear();
if (this.phase !== 'coast') return false;
const targets = this.computeSweepTargets();
if (!targets.length) return false;
if (this.activeShotTeam === C.TEAM_PLAYER) {
if (!this.input.isSweeping()) return false;
for (const s of targets) this.stepSweepSet.add(s.id);
} else {
for (const s of targets) {
if (s.y < this.aiSweepUntilY) this.stepSweepSet.add(s.id);
}
}
return this.stepSweepSet.size > 0;
}
 processEvents(events) {
const now = performance.now();
for (const e of events) {
if (e.type === 'hit') {
this.shotHadCollision = true;
if (now - this.lastClackTime > 26) {
this.sound.clack(e.speed);
this.lastClackTime = now;
}
this.renderer.spawnBurst(e.x, e.y, Math.min(24, 6 + Math.round(e.speed * 5)), 'ice', Math.min(2, 0.5 + e.speed * 0.4));
if (e.speed > 0.9) this.renderer.addShake(Math.min(12, e.speed * 2.2));
} else if (e.type === 'out') {
const bx = e.reason === 'side' ? U.clamp(e.x, -C.HALF_W + 0.04, C.HALF_W - 0.04) : e.x;
this.renderer.spawnBurst(bx, e.y, 18, 'ice', 1.2);
}
}
}
 finishThrow() {
if (this.state !== 'sliding' || this.phase === 'idle') return;
this.phase = 'idle';
const thrown = this.stones.find((s) => s.id === this.activeShotId);
const team = this.activeShotTeam;

// 1. Hog line rule
      let hogged = false;
if (P.applyHogRule(thrown)) {
hogged = true;
this.sound.horn();
this.ui.toast('未完全越过掷线 (Hog Line)，冰壶移出', 'warn', 2200);
this.renderer.addFloater(thrown.x, thrown.y, '未过掷线 HOGGED', '#fbbf24', false);
this.renderer.spawnBurst(thrown.x, thrown.y, 18, 'ice', 1);
this.ui.addFeed((team === 0 ? '红队' : '黄队') + ' 冰壶未过掷线，被移除。', 'warn');
}

// 2. Free guard zone rule (restore positions & remove thrown rock)
      let fgzFoul = false;
const currentStones = this.stones;
const violId = S.findFgzViolation(this.beforeShotSnapshot, currentStones, this.fgzLimit, this.thrownBeforeThisShot);
if (violId !== null) {
fgzFoul = true;
this.stones = this.beforeShotSnapshot.map((s) => {
const c = P.cloneStone(s); c.vx = 0; c.vy = 0; return c;
});
this.sound.horn();
this.ui.toast('自由防守区 (FGZ) 规则：不得击出受保护的占位壶！本壶无效并恢复原位', 'danger', 3200);
this.renderer.addFloater(0, -3.5, 'FGZ 违例 · 恢复原位', '#f87171', true);
this.ui.addFeed('触发自由防守区规则：' + (team === 0 ? '红队' : '黄队') + ' 本壶无效，冰面恢复原位。', 'warn');
}

// 3. Outcome stats & celebrations
      if (!fgzFoul) {
const activeIds = new Set(this.stones.filter((s) => s.active !== false).map((s) => s.id));
const removedOppIds = this.beforeShotSnapshot.filter((b) => b.team !== team && !activeIds.has(b.id)).map((b) => b.id);
const removedCount = removedOppIds.length;
 if (removedCount >= 2 && !hogged) {
this.ui.toast('精彩双飞！一次清掉对方 ' + removedCount + ' 颗冰壶', 'good', 2600);
this.renderer.addFloater(0, 0.5, '双飞击打 DOUBLE!', '#facc15', true);
this.renderer.addShake(10);
this.sound.score(true);
this.ui.addFeed((team === 0 ? '红队' : '黄队') + ' 打出双飞，带走对方 ' + removedCount + ' 壶！', 'good');
} else if (removedCount === 1) {
this.ui.addFeed((team === 0 ? '红队' : '黄队') + ' 击打命中，清掉对方 1 壶。', team === 0 ? 'red' : 'yellow');
}
 if (team === 0) {
this.stats.takeouts += removedCount;
const tNow = this.stones.find((s) => s.id === this.activeShotId);
if (tNow && removedCount === 0 && S.inHouse(tNow)) {
this.stats.drawsInHouse++;
const d = S.distToButton(tNow);
if (d < 0.35) {
this.renderer.addFloater(tNow.x, tNow.y, '贴近圆心 ' + Math.round(d * 100) + 'cm', '#38bdf8', false);
}
}
}
}
 this.stones = this.stones.filter((s) => s.active !== false);
this.renderSweepIds.clear();
this.thrown[team]++;

// 4. Next turn or end of end
      if (this.thrown[0] >= this.cfg.rocksPerTeam && this.thrown[1] >= this.cfg.rocksPerTeam) {
this.phase = 'idle';
const endEval = S.evaluateEnd(this.stones);
this.ui.setStatusPill('本局结束 · 正在核算比分');
this.schedule(1.1, () => this.finishEnd(endEval));
} else {
this.currentTeam = 1 - this.currentTeam;
this.schedule(0.35, () => { if (this.state === 'sliding') this.beginTurn(); });
}
}
 finishEnd(ev) {
if (this.state !== 'sliding') return;
ev = ev || S.evaluateEnd(this.stones);
const idx = this.endIndex;
this.endScores[0].push(ev.winner === 0 ? ev.points : 0);
this.endScores[1].push(ev.winner === 1 ? ev.points : 0);
this.totals[0] += this.endScores[0][idx];
this.totals[1] += this.endScores[1][idx];
this.stats.bestEnd = Math.max(this.stats.bestEnd, ev.winner === 0 ? ev.points : 0);
 const prevHammer = this.hammer;
this.pendingNextHammer = S.nextHammer(this.hammer, ev.winner);
const playedEnds = this.endScores[0].length;
this.isMatchEndNow = playedEnds >= this.cfg.ends && this.totals[0] !== this.totals[1];
const goingExtra = !this.isMatchEndNow && playedEnds >= this.cfg.ends && this.totals[0] === this.totals[1];
 this.state = 'endReview';
this.phase = 'idle';
this.ui.setTurnInfo(this);
this.ui.setStatusPill(ev.winner === null ? '空局结束' : (ev.winner === 0 ? '红队本局得分！' : '黄队本局得分'));
 const isExtra = this.endIndex >= this.cfg.ends;
const title = isExtra ? '加赛局（第 ' + (this.endIndex + 1) + ' 局）结束' : '第 ' + (this.endIndex + 1) + ' 局结束';
const scoreText = ev.winner === null ? '空局 · 双方均未得分' : (ev.winner === 0 ? '红队（你）' : '黄队 AI') + ' 本局得 ' + ev.points + ' 分';
 let detailText;
if (ev.winner !== null) {
const top = ev.ranked[0];
detailText = '最接近圆心的是 ' + C.TEAM_NAMES[top.team] + ' 的 ' + top.num + ' 号壶（距圆心 ' + U.formatMeters(top.dist) + '），共有 ' + ev.points + ' 颗壶比对方最近壶更靠近圆心。';
} else {
detailText = '局末没有任何冰壶停留在 12 英尺大本营内或擦线，本局为双方均不得分的空局。';
}
 const hammerText = this.pendingNextHammer === prevHammer ? '下一局后手权保持不变：' + C.TEAM_NAMES[this.pendingNextHammer] + (ev.winner === null ? '（空局保留后手）' : '') : '下一局后手权移交：' + C.TEAM_NAMES[this.pendingNextHammer] + '（得分方交出后手）';
 const nextLabel = this.isMatchEndNow ? '查看最终结算 →' : goingExtra ? '进入加赛局 (Extra End) →' : '进入第 ' + (this.endIndex + 2) + ' 局 →';
 if (ev.winner !== null) {
this.sound.score(ev.winner === 0);
this.ui.addFeed('第 ' + (this.endIndex + 1) + ' 局结束：' + (ev.winner === 0 ? '红队' : '黄队') + ' 得 ' + ev.points + ' 分（总分 ' + this.totals[0] + ':' + this.totals[1] + '）。', ev.winner === 0 ? 'good' : 'yellow');
} else {
this.ui.addFeed('第 ' + (this.endIndex + 1) + ' 局为空局，后手不变。');
}
 this.ui.showEndSummary({
endNumber: this.endIndex + 1, isMatchEnd: this.isMatchEndNow, title, scoreText, detailText, totRed: this.totals[0], totYellow: this.totals[1], hammerText, nextLabel, stones: this.stones, ev, winner: ev.winner });
}
 advanceAfterEnd() {
if (this.state !== 'endReview') return;
this.sound.click();
this.ui.showOverlay('endOverlay', false);
if (this.isMatchEndNow) { this.finishMatch(); return; }
 this.hammer = this.pendingNextHammer;
this.endIndex++;
this.stones = [];
this.thrown = [0, 0];
this.currentTeam = 1 - this.hammer;
const extra = this.endIndex >= this.cfg.ends;
this.ui.addFeed((extra ? '加赛局开始' : '第 ' + (this.endIndex + 1) + ' 局开始') + '，后手：' + C.TEAM_NAMES[this.hammer] + '。', 'good');
this.ui.toast((extra ? '加赛局' : '第 ' + (this.endIndex + 1) + ' 局') + ' · ' + C.TEAM_NAMES[this.hammer] + ' 后手', null, 2000);
this.beginTurn();
}
 finishMatch() {
this.clearScheduled();
this.state = 'matchOver';
this.charging = false;
this.renderSweepIds.clear();
this.sound.updateMotion(0, false);
const playerWon = this.totals[0] > this.totals[1];
if (playerWon) { this.sound.fanfare(); this.renderer.launchConfetti(); }
else this.sound.score(false);
this.ui.addFeed('比赛结束！最终比分 红队 ' + this.totals[0] + ' : ' + this.totals[1] + ' 黄队。', playerWon ? 'good' : 'yellow');
this.ui.showMatchOver({
playerWon, totRed: this.totals[0], totYellow: this.totals[1], endScores: this.endScores, scheduledEnds: this.cfg.ends, stats: this.stats });
}
 computePreview() {
this.previewDirty = false;
const res = P.simulate(this.stones, {
team: C.TEAM_PLAYER, num: this.thrown[0] + 1, angle: this.aimAngle, power: this.power, spin: this.spin, id: -50 }, { dt: C.DT, maxTime: 40, recordPath: true, sampleStep: 3 });
 const path = res.path || [];
let hitIndex = -1;
for (let i = 0; i < path.length; i++) {
if (path[i].post) { hitIndex = i; break; }
}
this.renderer.preview = {
path, hitIndex, hogged: res.hogged, outOfPlay: !res.thrown.active && !res.hogged, collides: res.hitTime >= 0, firstHitId: res.firstHitId, releaseX: P.releaseXForAngle(this.aimAngle) };
const endPt = path.length ? path[path.length - 1] : { x: 0, y: C.RELEASE_Y };
const landText = res.hogged ? '未过掷线' : res.outOfPlay ? '出界' : (endPt.y < 0 ? '-' : '+') + Math.abs(endPt.y).toFixed(2) + ' m';
this.ui.setTelemetry((this.aimAngle * 180) / Math.PI, endPt.x - P.releaseXForAngle(this.aimAngle), landText);
}
 update(dtReal) {
this.input.update(dtReal);

// Timers (real time): decrement, extract due callbacks, then run them safely
      const due = [];
for (let i = this.timers.length - 1; i >= 0; i--) {
const t = this.timers[i];
t.t -= dtReal;
if (t.t <= 0) due.push(t.fn);
}
this.timers = this.timers.filter((t) => t.t > 0);
for (let i = due.length - 1; i >= 0; i--) due[i]();

// Charge power meter
      if (this.charging && this.state === 'aiming') {
this.chargeT += dtReal;
const ph = (this.chargeT * 0.85) % 2;
const p = ph <= 1 ? 0.05 + 0.95 * ph : 1.0 - 0.95 * (ph - 1);
this.setPower(p);
}

// Preview refresh (throttled)
      if (this.state === 'aiming' && this.previewDirty) {
this.previewCooldown -= dtReal;
if (this.previewCooldown <= 0) {
this.computePreview();
this.previewCooldown = 0.05;
}
}

// Sliding simulation
      let maxSpeed = 0;
this.renderSweepIds.clear();
this.sweepActiveNow = false;
 if (this.state === 'sliding') {
const scaledDt = dtReal * this.timeScale;
if (this.phase === 'delivery' && this.push) {
const push = this.push;
push.u += scaledDt / push.T;
const u = Math.min(1, push.u);
const s = push.L * ((1 - push.k) * u + push.k * u * u);
push.stone.x = push.dirX * s;
push.stone.y = C.HACK_Y + push.dirY * s;
push.stone.rotAngle += push.stone.spin * dtReal * 3;
if (push.u >= 1) {
push.stone.x = push.dirX * push.L;
push.stone.y = C.HACK_Y + push.dirY * push.L;
push.stone.vx = push.vxFinal;
push.stone.vy = push.vyFinal;
this.phase = 'coast';
this.settleTimer = 0;
}
maxSpeed = this.push && this.phase === 'delivery' ? Math.hypot(push.vxFinal, push.vyFinal) : 0;
} else if (this.phase === 'coast') {
this.acc = (this.acc || 0) + scaledDt;
let steps = 0;
while (this.acc >= C.DT && steps < 40) {
this.updateSweepForSubstep();
this.subEvents.length = 0;
P.stepStones(this.stones, C.DT, { sweepSet: this.stepSweepSet, events: this.subEvents });
if (this.subEvents.length) this.processEvents(this.subEvents);
this.acc -= C.DT;
steps++;
}
if (steps >= 40) this.acc = 0;

// Update visual sweep state from final substep
          const sweeping = this.updateSweepForSubstep();
if (sweeping) {
for (const id of this.stepSweepSet) this.renderSweepIds.add(id);
}
this.sweepActiveNow = this.renderSweepIds.size > 0;
 if (this.sweepActiveNow) {
this.sprayTimer -= scaledDt;
if (this.sprayTimer <= 0) {
this.sprayTimer = 0.05;
for (const st of this.stones) {
if (this.renderSweepIds.has(st.id) && (st.vx !== 0 || st.vy !== 0)) {
this.renderer.spawnSweepSpray(st.x, st.y);
}
}
}
}
 for (const st of this.stones) {
if (st.active === false) continue;
const sp = Math.hypot(st.vx, st.vy);
if (sp > maxSpeed) maxSpeed = sp;
}
 if (P.allStopped(this.stones)) {
this.settleTimer += dtReal * Math.min(2, this.timeScale);
if (this.settleTimer >= 0.5) this.finishThrow();
} else {
this.settleTimer = 0;
}
}
}

// Update live measure & HUD info at ~15Hz
      this.hudTimer -= dtReal;
if (this.hudTimer <= 0) {
this.hudTimer = 0.07;
this.endEval = S.evaluateEnd(this.stones);
this.measure = S.liveMeasure(this.stones);
this.ui.updateMeasure(this.measure, this.endEval);
if (this.state !== 'menu') this.ui.updateFgz(this);
this.ui.setSweeping(this.sweepActiveNow && this.activeShotTeam === 0);
}
 const soundSweep = this.sweepActiveNow || (this.activeShotTeam === 1 && this.renderSweepIds.size > 0);
this.sound.updateMotion(this.state === 'sliding' ? maxSpeed : 0, this.state === 'sliding' && soundSweep);
}
 buildViewModel(timeSec) {
const endEval = this.endEval || S.evaluateEnd(this.stones);
return {
stones: this.stones, endReview: this.state === 'endReview' || this.state === 'matchOver', matchOver: this.state === 'matchOver', focusStone: this.stones.find((s) => s.id === this.activeShotId) || null, fgzActive: this.state !== 'menu' && (this.thrown[0] + this.thrown[1]) < this.fgzLimit, scoringSet: new Set(endEval.scoringIds), endEval, measure: this.measure || S.liveMeasure(this.stones), aiming: this.state === 'aiming', aimAngle: this.aimAngle, aimPoint: this.aimPoint, showPreview: this.showPreview, activeShotId: this.activeShotId, phase: this.phase, sweepIds: this.renderSweepIds };
}
 loop(now) {
const dtReal = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
this.lastFrame = now;
const timeSec = now / 1000;
this.update(dtReal);
this.renderer.render(this.buildViewModel(timeSec), dtReal, timeSec);
this.raf = requestAnimationFrame((t) => this.loop(t));
}
}
 window.addEventListener('DOMContentLoaded', () => {
window.__curlingGame = new Game();
});
})();
