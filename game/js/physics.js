(function () {
'use strict';
const CC = (window.CC = window.CC || {});
const C = CC.C;
 let distTable = []; // [{ v, d }] sorted by v ascending, d ascending
 function fricAt(v) {
return C.FRIC_BASE + C.FRIC_LOW / (v + C.FRIC_VK);
}
 const leadCache = new Map();
// Exact lateral drift at a given power for spin=+1 on empty ice (cached, used to pre-compensate aim)
  function curlLeadForPower(power) {
const key = Math.round(CC.utils.clamp(power, 0, 1) * 40) / 40; // 2.5% buckets
    if (leadCache.has(key)) return leadCache.get(key);
const s = simulate([], { team: 0, angle: 0, power: key, spin: 1 }, { dt: 1 / 60, maxTime: 42, recordPath: false });
const val = s.thrown.active ? Math.min(3, Math.abs(s.thrown.x)) : 1.4;
leadCache.set(key, val);
return val;
}
 function buildTables() {
distTable = [];
const dt = C.DT;
for (let v0 = 0.04; v0 <= 8.6; v0 += 0.005) {
let v = v0, x = 0;
while (v > C.STOP_SPEED) {
v = Math.max(0, v - fricAt(v) * dt);
x += v * dt;
}
distTable.push({ v: v0, d: x });
}
}
 function speedForDistance(d) {
if (!distTable.length) buildTables();
d = Math.max(0, d);
let lo = 0, hi = distTable.length - 1;
if (d >= distTable[hi].d) return distTable[hi].v;
while (lo < hi - 1) {
const mid = (lo + hi) >> 1;
if (distTable[mid].d < d) lo = mid; else hi = mid;
}
const a = distTable[lo], b = distTable[hi];
const t = (d - a.d) / Math.max(1e-9, b.d - a.d);
return a.v + (b.v - a.v) * t;
}
 function distanceForSpeed(v) {
if (!distTable.length) buildTables();
if (v <= distTable[0].v) return 0;
const last = distTable[distTable.length - 1];
if (v >= last.v) return last.d;
const f = (v - 0.04) / 0.005;
const i = Math.min(distTable.length - 2, Math.max(0, Math.floor(f)));
const t = (v - distTable[i].v) / (distTable[i + 1].v - distTable[i].v);
return distTable[i].d + (distTable[i + 1].d - distTable[i].d) * t;
}

// Power 0..1 -> travel distance from release line -> release speed
  function powerToSpeed(power) {
const d = C.MIN_TRAVEL + CC.utils.clamp(power, 0, 1) * (C.MAX_TRAVEL - C.MIN_TRAVEL);
return speedForDistance(d);
}
 function powerForStopY(y) {
const d = y - C.RELEASE_Y;
const p = (d - C.MIN_TRAVEL) / (C.MAX_TRAVEL - C.MIN_TRAVEL);
return CC.utils.clamp(p, 0, 1);
}

// Angle from hack (x=0, y=HACK_Y) toward a world target point
  function angleForTarget(tx, ty) {
const a = Math.atan2(tx, ty - C.HACK_Y);
return CC.utils.clamp(a, -C.MAX_ANGLE, C.MAX_ANGLE);
}
 function releaseXForAngle(angle) {
return (C.RELEASE_Y - C.HACK_Y) * Math.tan(angle);
}
 function makeStone(props) {
return {
id: props.id, team: props.team, num: props.num || 1, x: props.x, y: props.y, vx: props.vx || 0, vy: props.vy || 0, spin: props.spin || 0, rotEnergy: props.rotEnergy !== undefined ? props.rotEnergy : (Math.abs(props.spin || 0) > 0 ? 1 : 0), rotAngle: props.rotAngle || 0, active: props.active !== false, outReason: props.outReason || null, hasHit: !!props.hasHit, throwing: !!props.throwing };
}
 function cloneStone(s) {
return {
id: s.id, team: s.team, num: s.num, x: s.x, y: s.y, vx: s.vx, vy: s.vy, spin: s.spin, rotEnergy: s.rotEnergy, rotAngle: s.rotAngle, active: s.active, outReason: s.outReason, hasHit: s.hasHit, throwing: s.throwing };
}
 function cloneBoard(stones) {
const out = [];
for (const s of stones) if (s.active !== false) out.push(cloneStone(s));
return out;
}
 function isMoving(s) {
return s.vx !== 0 || s.vy !== 0;
}
 function allStopped(stones) {
for (const s of stones) {
if (s.active !== false && (s.vx !== 0 || s.vy !== 0)) return false;
}
return true;
}
 /**
   * Advance stone simulation by one fixed step dt.
   * opts: { sweepSet?: Set<number>, events?: Array, collectEvents?: boolean }
   */ function stepStones(stones, dt, opts) {
opts = opts || {};
const sweepSet = opts.sweepSet || null;
const events = opts.events || null;
const n = stones.length;
const R2 = C.STONE_R * 2;
const rotDecay = Math.exp(-C.ROT_DECAY * dt);

// 1. Integrate free motion
    for (let i = 0; i < n; i++) {
const s = stones[i];
if (s.active === false) continue;
const speed = Math.hypot(s.vx, s.vy);
if (speed <= C.STOP_SPEED) {
s.vx = 0; s.vy = 0;
s.rotAngle += s.spin * 1.6 * s.rotEnergy * dt;
s.rotEnergy *= rotDecay;
continue;
}
const sw = sweepSet && sweepSet.has(s.id);
const a = fricAt(speed) * (sw ? C.SWEEP_FRIC_MULT : 1);
let ns = speed - a * dt;
if (ns < C.STOP_SPEED) ns = 0;
 if (s.spin !== 0 && ns > 0) {
const theta = Math.atan2(s.vx, s.vy);
const turn = (C.CURL_K * s.spin * (0.35 + 0.65 * s.rotEnergy)) / (speed + C.CURL_VK) * (sw ? C.SWEEP_CURL_MULT : 1);
const th = theta + turn * dt;
s.vx = ns * Math.sin(th);
s.vy = ns * Math.cos(th);
} else if (ns === 0) {
s.vx = 0; s.vy = 0;
} else {
s.vx = (s.vx / speed) * ns;
s.vy = (s.vy / speed) * ns;
}
 s.x += s.vx * dt;
s.y += s.vy * dt;
s.rotAngle += s.spin * 1.9 * (0.2 + 0.8 * s.rotEnergy) * dt;
s.rotEnergy *= rotDecay;
}

// 2. Pairwise elastic collisions + overlap correction
    for (let iter = 0; iter < 2; iter++) {
for (let i = 0; i < n; i++) {
const a = stones[i];
if (a.active === false) continue;
for (let j = i + 1; j < n; j++) {
const b = stones[j];
if (b.active === false) continue;
const dx = b.x - a.x, dy = b.y - a.y;
if (Math.abs(dx) >= R2 || Math.abs(dy) >= R2) continue;
const d2 = dx * dx + dy * dy;
if (d2 >= R2 * R2 || d2 < 1e-12) continue;
const d = Math.sqrt(d2);
const nx = dx / d, ny = dy / d;

// Positional separation (does not create velocity on resting stones)
          const overlap = (R2 - d) * 0.5;
a.x -= nx * overlap; a.y -= ny * overlap;
b.x += nx * overlap; b.y += ny * overlap;
 const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
const vn = rvx * nx + rvy * ny;
if (vn < 0) {
const imp = (-(1 + C.RESTITUTION) * vn) / 2;
a.vx -= imp * nx; a.vy -= imp * ny;
b.vx += imp * nx; b.vy += imp * ny;

// Tangential friction transfer
            const tx = -ny, ty = nx;
const vt = rvx * tx + rvy * ty;
const jt = -vt * C.TANGENT_FRICTION;
a.vx -= jt * tx; a.vy -= jt * ty;
b.vx += jt * tx; b.vy += jt * ty;

// Slight spin knock changes visual rotation energy
            a.rotEnergy = Math.min(1, a.rotEnergy + Math.abs(jt) * 0.4);
b.rotEnergy = Math.min(1, b.rotEnergy + Math.abs(jt) * 0.4);
b.rotAngle += (a.spin - b.spin) * 0.08;
 a.hasHit = true; b.hasHit = true;
if (iter === 0 && events && -vn > 0.06) {
events.push({ type: 'hit', x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, speed: -vn, aId: a.id, bId: b.id, teamA: a.team, teamB: b.team });
}
}
}
}
}

// 3. Boundary removal & velocity clamping
    for (let i = 0; i < n; i++) {
const s = stones[i];
if (s.active === false) continue;
if (Math.abs(s.vx) < C.STOP_SPEED * 0.5 && Math.abs(s.vy) < C.STOP_SPEED * 0.5) { s.vx = 0; s.vy = 0; }
 if (Math.abs(s.x) + C.STONE_R >= C.HALF_W) {
s.active = false; s.outReason = 'side'; s.vx = 0; s.vy = 0;
if (events) events.push({ type: 'out', reason: 'side', x: s.x, y: s.y, team: s.team, id: s.id });
} else if (s.y - C.STONE_R > C.BACK_Y) {
s.active = false; s.outReason = 'back'; s.vx = 0; s.vy = 0;
if (events) events.push({ type: 'out', reason: 'back', x: s.x, y: s.y, team: s.team, id: s.id });
}
}
}

// Apply hog-line rule to a delivered stone at rest
  function applyHogRule(thrown) {
if (thrown && thrown.active && !thrown.hasHit && thrown.y - C.STONE_R < C.HOG_Y) {
thrown.active = false;
thrown.outReason = 'hog';
thrown.vx = 0; thrown.vy = 0;
return true;
}
return false;
}
 /**
   * Full deterministic forward simulation of one delivered stone on a cloned board.
   * throwSpec: { team, num, angle, power (or speed), spin, id }
   * opts: { dt, maxTime, sampleStep, sweepUntilY, recordPath }
   */ function simulate(board, throwSpec, opts) {
opts = opts || {};
const dt = opts.dt || 1 / 60;
const maxTime = opts.maxTime || 42;
const stones = cloneBoard(board);
const angle = throwSpec.angle || 0;
const speed = throwSpec.speed !== undefined ? throwSpec.speed : powerToSpeed(throwSpec.power || 0);
const thrown = makeStone({
id: throwSpec.id !== undefined ? throwSpec.id : 90000, team: throwSpec.team, num: throwSpec.num || 1, x: releaseXForAngle(angle), y: C.RELEASE_Y, vx: speed * Math.sin(angle), vy: speed * Math.cos(angle), spin: throwSpec.spin || 0, throwing: true });
stones.push(thrown);
 const path = opts.recordPath === false ? null : [{ x: thrown.x, y: thrown.y, post: false }];
const events = [];
const sweepSet = new Set();
const sampleStep = opts.sampleStep || 4;
let firstHitT = -1, firstHitId = null;
let t = 0, step = 0;
const sweepUntilY = opts.sweepUntilY !== undefined ? opts.sweepUntilY : -Infinity;
 while (t < maxTime) {
sweepSet.clear();
if (thrown.active && thrown.y < sweepUntilY) sweepSet.add(thrown.id);
 events.length = 0;
stepStones(stones, dt, { sweepSet, events });
t += dt; step++;
 if (path && step % sampleStep === 0) {
if (thrown.active) path.push({ x: thrown.x, y: thrown.y, post: firstHitT >= 0 });
else path.push({ x: thrown.x, y: thrown.y, post: true });
}
for (const e of events) {
if (e.type === 'hit' && firstHitT < 0 && (e.aId === thrown.id || e.bId === thrown.id)) {
firstHitT = t;
firstHitId = e.aId === thrown.id ? e.bId : e.aId;
// Mark latest path point and future points as post-collision
          if (path && path.length) path[path.length - 1].post = true;
if (path) path._hitIndex = path.length - 1;
}
}
if (allStopped(stones)) break;
}
 const hogged = applyHogRule(thrown);
if (hogged) events.push({ type: 'out', reason: 'hog', x: thrown.x, y: thrown.y, team: thrown.team, id: thrown.id });
if (path && (!path.length || path[path.length - 1].x !== thrown.x || path[path.length - 1].y !== thrown.y)) {
path.push({ x: thrown.x, y: thrown.y, post: true });
}

// Find first opponent/stone hit summary for preview ghost target
    let hitInfo = null;
if (firstHitT >= 0) {
// Identify which stone was struck first during simulation is approximated via path._hitId if recorded
      hitInfo = { time: firstHitT, index: path ? (path._hitIndex || 0) : 0 };
}
 return { stones, thrown, path, events, time: t, hogged, hitTime: firstHitT, firstHitId };
}
 buildTables();
 CC.physics = {
buildTables, fricAt, speedForDistance, distanceForSpeed, powerToSpeed, powerForStopY, angleForTarget, releaseXForAngle, makeStone, cloneStone, cloneBoard, isMoving, allStopped, stepStones, applyHogRule, simulate, curlLeadForPower };
})();
