(function () {
'use strict';
const CC = (window.CC = window.CC || {});
const C = CC.C;
 const KIND_LABEL = {
takeout: '击打清场', doubleroll: '击打走球', draw: '进营得分', guard: '防守占位', freeze: '贴壶冻结' };

// Evaluate whole-board value from AI's perspective (0 = player red, 1 = AI yellow)
  function evaluateBoard(stones, ctx, physics, scoreMod, info) {
const me = ctx.team, opp = 1 - me;
const ev = scoreMod.evaluateEnd(stones);
let score = 0;
const late = ctx.endIndex >= ctx.totalEnds - 1 ? 1.35 : 1.0;
 if (ev.winner === me) {
score += (ev.points * 2.55 + 0.55) * late;
if (ctx.hammerTeam === me && ev.points === 1) score -= 0.2; // keeping hammer has slight value
    } else if (ev.winner === opp) {
score -= (ev.points * 2.95 + 0.45) * late;
if (ctx.hammerTeam === opp) score += 0.35 * Math.min(ev.points, 2); // limiting hammer team
    } else {
// Blank end keeps hammer with current holder
      score += ctx.hammerTeam === me ? 0.22 : -0.05;
if (ctx.hammerTeam === opp) score += 0.15; // forcing opponent blank can be okay mid-game
    }

// Steal bonus against opponent hammer
    if (ev.winner === me && ctx.hammerTeam === opp) score += 0.45;
 for (const s of stones) {
if (s.active === false) continue;
const d = Math.hypot(s.x, s.y);
if (scoreMod.inHouse(s)) {
const closeness = Math.max(0, 1 - d / (C.R12 + C.STONE_R));
if (s.team === me) score += 0.24 * closeness + (ev.winner === me && ev.scoringIds.indexOf(s.id) < 0 ? 0.12 : 0);
else score -= 0.16 * (1 - closeness * 0.5);
}
if (scoreMod.inFgzZone(s)) {
const centerFactor = Math.max(0, 1 - Math.abs(s.x) / 1.3);
const val = (0.18 + 0.24 * centerFactor) * (ctx.hammerTeam === me ? 1.1 : 0.95);
score += s.team === me ? val : -val * 1.15;
}
}

// Penalize wasting a draw/guard rock off the sheet or hogged
    if (info && info.thrown && info.kind !== 'takeout' && info.kind !== 'doubleroll') {
if (info.thrown.active === false) score -= 1.05;
else {
// Reward landing close to intended target spot slightly (precision)
        if (info.targetY !== undefined) {
score -= Math.min(0.5, Math.abs(info.thrown.y - info.targetY) * 0.06);
}
}
}

// Avoid FGZ violations entirely when avoidable
    if (info && info.fgzViolation) score -= 40;

// Penalize throwing away own in-play stones
    const myBefore = ctx.myInPlayCount || 0;
let myAfter = 0;
for (const s of stones) if (s.active !== false && s.team === me) myAfter++;
if (myAfter < myBefore) score -= (myBefore - myAfter) * 0.85;
 return score;
}
 function buildCandidates(board, ctx, physics, scoreMod, budget) {
const me = ctx.team, opp = 1 - me;
const diffKey = ctx.difficultyKey || "normal";
const isEasy = diffKey === "easy", isHard = diffKey === "hard";
const lists = { takeout: [], draw: [], guard: [] };
 const oppStones = board.filter((s) => s.active !== false && s.team === opp);
const oppInHouse = oppStones.filter((s) => scoreMod.inHouse(s)).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
const oppNear = oppStones.filter((s) => !scoreMod.inHouse(s) && s.y > -7.5 && s.y < 2.2) .sort((a, b) => Math.abs(a.x) - Math.abs(b.x));

// --- Take-out candidates (every listed combination is evaluated, no decimation) ---
    const targets = [];
for (const s of oppInHouse.slice(0, isEasy ? 1 : isHard ? 3 : 2)) targets.push({ stone: s, isHouse: true });
for (const s of oppNear.slice(0, 1)) {
const protectedFgz = ctx.thrownBefore < ctx.fgzLimit && scoreMod.inFgzZone(s);
if (!protectedFgz && targets.length < 3) targets.push({ stone: s, isHouse: false });
}
 const baseOffsets = isEasy ? [-0.24, 0, 0.24] : [-0.38, -0.18, 0, 0.18, 0.38];
for (let ti = 0; ti < targets.length; ti++) {
const { stone: t, isHouse } = targets[ti];
const baseAng = physics.angleForTarget(t.x, t.y);
const offsets = ti === 0 ? baseOffsets : baseOffsets.filter((_, i) => i % 2 === 1 || baseOffsets.length === 3);
const stopBase = physics.powerForStopY(t.y);
const pows = ti === 0 ? (isHouse ? [stopBase + 0.15, stopBase + 0.28] : [0.82, 0.92]) : [isHouse ? stopBase + 0.22 : 0.88];
for (let oi = 0; oi < offsets.length; oi++) {
const distT = Math.max(4, Math.hypot(t.x, t.y - C.HACK_Y));
const angOff = (offsets[oi] * 2 * C.STONE_R) / distT;
for (let pi = 0; pi < pows.length; pi++) {
const p = Math.min(0.99, pows[pi]);
lists.takeout.push({
kind: "takeout", label: KIND_LABEL.takeout, angle: CC.utils.clamp(baseAng + angOff, -C.MAX_ANGLE, C.MAX_ANGLE), power: p, spin: 0, targetY: t.y });
if (ti === 0 && pi === 0 && Math.abs(offsets[oi]) < 0.25) {
const rollSpin = t.x > 0.25 ? -1 : t.x < -0.25 ? 1 : (oi === 0 ? 1 : -1);
lists.takeout.push({
kind: "doubleroll", label: "击打走球", angle: CC.utils.clamp(baseAng + angOff * 0.85, -C.MAX_ANGLE, C.MAX_ANGLE), power: Math.max(0.5, p - 0.05), spin: rollSpin, targetY: 0 });
}
}
}
}

// --- Draw candidates ---
    const drawTargets = [ [0, -0.02], [-0.32, -0.15], [0.32, -0.15], [-0.65, -0.08], [0.65, -0.08], [0, -0.58], [-0.5, -0.52], [0.5, -0.52], [0, 0.5] ];
const myGuards = board.filter((s) => s.active !== false && s.team === me && scoreMod.inFgzZone(s));
for (const g of myGuards.slice(0, 1)) drawTargets.unshift([g.x * 0.85, -0.72]);
 const oppCenterGuard = oppStones.some((s) => scoreMod.inFgzZone(s) && Math.abs(s.x) < 0.55);
const spinDaList = isEasy ? (oppCenterGuard ? [-0.03, -0.016] : [-0.016, 0]) : (oppCenterGuard ? [-0.036, -0.024, -0.012, 0.012] : [-0.016, 0, 0.016]);
 for (const [tx, ty] of drawTargets) {
const p0 = physics.powerForStopY(ty);
for (const spin of [0, tx <= 0 ? -1 : 1]) {
const lead = spin !== 0 ? physics.curlLeadForPower(p0) : 0;
const baseAngle = physics.angleForTarget(tx - spin * lead, ty);
const daList = spin !== 0 ? spinDaList : [0];
for (const da of daList) {
const widerP = p0 + Math.max(0, Math.abs(da) - 0.012) * 1.15 + (spin !== 0 ? 0.004 : 0.002);
lists.draw.push({
kind: Math.hypot(tx, ty) < 0.35 && spin !== 0 ? "freeze" : "draw", label: KIND_LABEL.draw, angle: CC.utils.clamp(baseAngle + da, -C.MAX_ANGLE, C.MAX_ANGLE), power: CC.utils.clamp(widerP, 0.01, 1), spin, targetY: ty });
}
}
}

// --- Guard candidates ---
    const guardSpots = [[0, -4.9], [-0.22, -4.3], [0.22, -4.3], [0, -3.4], [-0.48, -3.7], [0.48, -3.7]];
for (const [gx, gy] of (isEasy ? guardSpots.slice(0, 3) : guardSpots)) {
const p0 = physics.powerForStopY(gy);
const spin = Math.abs(gx) < 0.1 ? 0 : (gx < 0 ? 1 : -1);
const aimX = gx - spin * (spin !== 0 ? physics.curlLeadForPower(p0) : 0);
lists.guard.push({
kind: "guard", label: KIND_LABEL.guard, angle: physics.angleForTarget(aimX, gy), power: CC.utils.clamp(p0 + 0.004, 0.01, 1), spin, targetY: gy });
}
 return lists.takeout.concat(lists.draw, lists.guard);
}
 function createPlan(board, ctx) {
const physics = CC.physics, scoreMod = CC.score;
const diff = C.DIFFICULTY[ctx.difficultyKey] || C.DIFFICULTY.normal;
ctx = Object.assign({}, ctx, {
myInPlayCount: board.filter((s) => s.active !== false && s.team === ctx.team).length });
 const candidates = buildCandidates(board, ctx, physics, scoreMod, diff.sims);
const baseBefore = physics.cloneBoard(board);
const results = [];
 return {
total: candidates.length, runOne(i) {
const cand = candidates[i];
const sim = physics.simulate(baseBefore, {
team: ctx.team, num: ctx.myNum || 1, angle: cand.angle, power: cand.power, spin: cand.spin, id: -100 - i }, { dt: C.DT, maxTime: 40, recordPath: false });
 const fgzViolation = scoreMod.findFgzViolation(baseBefore, sim.stones, ctx.fgzLimit, ctx.thrownBefore);
const val = evaluateBoard(sim.stones, ctx, physics, scoreMod, {
thrown: sim.thrown, kind: cand.kind, targetY: cand.targetY, fgzViolation });
results.push({ cand, val, stopY: sim.thrown.active ? sim.thrown.y : null });
}, finish() {
results.sort((a, b) => b.val - a.val);
const top = results.slice(0, 6);

// Refine sweep strategy for top candidates (draws & rolls benefit from carrying sweep)
        let best = null;
for (const r of top) {
let chosenSweepY = -Infinity;
let bestVal = r.val;
 if (r.cand.kind !== 'takeout') {
const sweepTargets = [ r.cand.targetY !== undefined ? r.cand.targetY - 3.2 : -4, Infinity ];
for (const sy of sweepTargets) {
const simS = physics.simulate(baseBefore, {
team: ctx.team, num: ctx.myNum || 1, angle: r.cand.angle, power: r.cand.power, spin: r.cand.spin, id: -999 }, { dt: C.DT, maxTime: 40, recordPath: false, sweepUntilY: sy });
const fgzV = scoreMod.findFgzViolation(baseBefore, simS.stones, ctx.fgzLimit, ctx.thrownBefore);
const vS = evaluateBoard(simS.stones, ctx, physics, scoreMod, {
thrown: simS.thrown, kind: r.cand.kind, targetY: r.cand.targetY, fgzViolation: fgzV }) + 0.06; // slight tie-break toward planned sweep (team commitment)
              if (vS > bestVal + 0.08) { bestVal = vS; chosenSweepY = sy; }
}
}

// Apply human-like execution noise to chosen plan
          const angle = r.cand.angle + CC.utils.gauss() * diff.angSigma;
const power = CC.utils.clamp(r.cand.power + CC.utils.gauss() * diff.powSigma, 0.02, 1);
 const item = {
kind: r.cand.kind, label: r.cand.label, angle, power, spin: r.cand.spin, sweepUntilY: chosenSweepY, targetY: r.cand.targetY !== undefined ? r.cand.targetY : 0, planQuality: bestVal, expectedStopY: r.stopY };
if (!best || item.planQuality > best.planQuality + 0.001 || (item.planQuality > best.planQuality - 0.06 && Math.random() < 0.12)) best = item;
}

// Adjust sweep plan for noisy power on draws: simulate executed shot unswept quickly
        if (best.kind !== 'takeout') {
const chk = physics.simulate(baseBefore, {
team: ctx.team, num: ctx.myNum || 1, angle: best.angle, power: best.power, spin: best.spin, id: -998 }, { dt: C.DT, maxTime: 40, recordPath: false });
const wantY = best.targetY !== undefined ? best.targetY : 0;
if (chk.thrown.active && chk.thrown.y < wantY - 0.35) {
best.sweepUntilY = chk.thrown.y < wantY - 1.8 ? Infinity : wantY - 1.4;
if (Math.random() > diff.smartSweep) best.sweepUntilY = -Infinity;
} else if (chk.thrown.active && chk.thrown.y > wantY + 0.6 && best.kind === 'draw') {
// Slightly heavy draw: sweep never helps slow it down, keep as is
          }
}
 return best || {
kind: 'draw', label: '进营', angle: physics.angleForTarget(0, 0), power: physics.powerForStopY(0), spin: 0, sweepUntilY: -Infinity, targetY: 0 };
}
};
}
 function chooseShotSync(board, ctx) {
const plan = createPlan(board, ctx);
for (let i = 0; i < plan.total; i++) plan.runOne(i);
return plan.finish();
}
 function chooseShot(board, ctx, onProgress) {
const plan = createPlan(board, ctx);
return new Promise((resolve) => {
let i = 0;
function chunk() {
const end = Math.min(plan.total, i + 8);
for (; i < end; i++) plan.runOne(i);
if (onProgress) onProgress(i, plan.total);
if (i < plan.total) setTimeout(chunk, 0);
else resolve(plan.finish());
}
chunk();
});
}
 CC.ai = { chooseShot, chooseShotSync, evaluateBoard, KIND_LABEL };
})();
