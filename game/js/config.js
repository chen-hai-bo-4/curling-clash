(function () {
'use strict';
const CC = (window.CC = window.CC || {});
 CC.C = {
// World units: meters. Origin (0,0) is the button (tee line x center line).
    // +Y points down-sheet (direction of play, up on screen); +X is right.
    R12: 1.8288, // 12-ft ring radius
    R8: 1.2192,  // 8-ft ring radius
    R4: 0.6096,  // 4-ft ring radius
    RB: 0.1524,  // button radius
    STONE_R: 0.145, HALF_W: 2.375, // 4.75 m sheet width
 BACK_Y: 1.8288, // back line (tangent to 12-ft ring)
    HOG_Y: -6.4, // house-end hog line (21 ft from tee)
    DELIVERY_HOG_Y: -28.34, // far hog line (72 ft from house hog)
    RELEASE_Y: -28.55, // free-slide start after push-off
    HACK_Y: -30.15, // hack position
    BOARD_BACK_Y: 5.75, // far backboard behind house
    FAR_END_Y: -33.2, // near edge of visible ice

// Friction a(v) = FRIC_BASE + FRIC_LOW / (v + FRIC_VK)
    FRIC_BASE: 0.06, FRIC_LOW: 0.45, FRIC_VK: 0.18, SWEEP_FRIC_MULT: 0.88, // sweeping reduces friction ~12%

// Curl (heading turn rate): turn = CURL_K * spin * rot / (v + CURL_VK)
    CURL_K: 0.034, CURL_VK: 0.55, SWEEP_CURL_MULT: 0.78, // sweeping straightens curl slightly
    ROT_DECAY: 0.042, RESTITUTION: 0.86, TANGENT_FRICTION: 0.05, STOP_SPEED: 0.009, MAX_ANGLE: 0.22, // radians from straight line of play

// Slider power (0..1) maps linearly to unimpeded travel distance from release
    MIN_TRAVEL: 18.0, MAX_TRAVEL: 34.0, DT: 1 / 120, PUSH_TIME: 0.62, TEAM_PLAYER: 0, // Red
    TEAM_AI: 1, // Yellow
    TEAM_NAMES: ['红队', '黄队'], TEAM_EN: ['RED', 'YELLOW'], TEAM_COLORS: ['#ef233c', '#f4b400'], TEAM_LIGHT: ['#ff5d73', '#ffd84d'], FGZ_FOR_EIGHT: 5, FGZ_FOR_SIX: 4, PRESETS: [ { id: 'guard', label: '占位 Guard', short: '占位', stopY: -4.8, spin: 0, desc: '停在大本营前方，形成防守屏障' }, { id: 'draw', label: '进营 Draw', short: '进营', stopY: -0.05, spin: 0, desc: '精准滑向圆心附近' }, { id: 'control', label: '轻击 Control', short: '轻击', stopY: 2.45, spin: 0, desc: '可控力度击打并争取留营' }, { id: 'normal', label: '击打 Hit', short: '击打', stopY: 3.6, spin: 0, desc: '标准击打力度，清除得分壶' }, { id: 'peel', label: '猛击 Peel', short: '猛击', stopY: 4.8, spin: 0, desc: '重锤出击，双飞与清场利器' }
], DIFFICULTY: {
easy: { label: '新秀', sims: 40, powSigma: 0.032, angSigma: 0.010, smartSweep: 0.35, thinkMs: 900 }, normal: { label: '职业', sims: 78, powSigma: 0.015, angSigma: 0.0045, smartSweep: 0.75, thinkMs: 1050 }, hard: { label: '大师', sims: 135, powSigma: 0.0065, angSigma: 0.002, smartSweep: 0.96, thinkMs: 1100 }
}, STORAGE_KEY: 'curling-clash-v2-settings' };
})();
