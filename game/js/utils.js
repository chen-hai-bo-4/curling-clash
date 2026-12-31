(function () {
'use strict';
const CC = (window.CC = window.CC || {});
 const U = {
clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }, lerp(a, b, t) { return a + (b - a) * t; }, invLerp(a, b, v) { return b === a ? 0 : U.clamp((v - a) / (b - a), 0, 1); }, hypot(x, y) { return Math.sqrt(x * x + y * y); }, dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); },
// Smooth frame-rate independent damping factor
    damp(rate, dt) { return 1 - Math.exp(-rate * dt); }, smoothstep(t) { t = U.clamp(t, 0, 1); return t * t * (3 - 2 * t); }, easeOutCubic(t) { t = U.clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); },
// Deterministic PRNG for procedural textures
    mulberry32(seed) {
let a = seed >>> 0;
return function () {
a |= 0;
a = (a + 0x6D2B79F5) | 0;
let t = Math.imul(a ^ (a >>> 15), 1 | a);
t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
}, gauss(rng) {
const r = rng || Math.random;
let u = 0, v = 0;
while (u === 0) u = r();
while (v === 0) v = r();
return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}, formatMeters(m) {
if (m < 1) return Math.round(m * 100) + ' cm';
return m.toFixed(2) + ' m';
}, formatWeight(power, cfg) {
const C = CC.C;
const y = C.RELEASE_Y + C.MIN_TRAVEL + power * (C.MAX_TRAVEL - C.MIN_TRAVEL);
if (y < C.HOG_Y - 0.3) return '轻挡 · 未过掷线';
if (y < -2.2) return '占位力度 Guard';
if (y < 1.2) return '进营力度 Draw';
if (y < 2.8) return '轻击力度 Control';
if (y < 4.1) return '标准击打 Hit';
return '重锤力度 Peel';
}, escapeHtml(s) {
return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
  };

  CC.utils = U;
})();
