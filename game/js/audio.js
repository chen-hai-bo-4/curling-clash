/* ============================================================
 * Curling Clash V3 — audio.js
 * WebAudio 程序化音效：滑行摩擦、碰撞、扫冰、观众氛围、得分
 * 零外部音频文件，离线可用
 * ============================================================ */
(function () {
  'use strict';

  let ctx = null, master = null, muted = false;
  let slideSrc = null, slideGain = null, crowdGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.55;
      master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }

  function noiseBuffer(sec) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* 壶滑行：持续带通噪声，音调随速度 */
  function startSlide() {
    if (!ensure() || slideSrc) return;
    slideSrc = ctx.createBufferSource();
    slideSrc.buffer = noiseBuffer(2); slideSrc.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 1.2;
    slideGain = ctx.createGain(); slideGain.gain.value = 0;
    slideSrc.connect(bp); bp.connect(slideGain); slideGain.connect(master);
    slideSrc.start();
  }
  function setSlide(speed) {
    if (!slideGain) return;
    const v = Math.min(1, speed / 3.5);
    slideGain.gain.setTargetAtTime(v * 0.14, ctx.currentTime, 0.08);
  }
  function stopSlide() {
    if (slideGain) slideGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  }

  /* 碰撞：短促撞击声，强度可调 */
  function hit(impact) {
    if (!ensure()) return;
    const v = Math.min(1, impact / 2.5);
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(900 + Math.random() * 500, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.4 * v + 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 0.16);
    // 冰屑脆响
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(0.08);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3200;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.18 * v, ctx.currentTime);
    ng.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    n.connect(hp); hp.connect(ng); ng.connect(master); n.start();
  }

  /* 扫冰：沙沙声脉冲 */
  function sweep() {
    if (!ensure()) return;
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(0.12);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 1800 + Math.random() * 800; bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    n.connect(bp); bp.connect(g); g.connect(master); n.start();
  }

  /* 观众氛围：低通底噪 */
  function startCrowd() {
    if (!ensure() || crowdGain) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(3); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.05;
    src.connect(lp); lp.connect(crowdGain); crowdGain.connect(master);
    src.start();
  }

  /* 得分欢呼 / 终场哨 */
  function cheer(big) {
    if (!ensure()) return;
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(big ? 1.4 : 0.7);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(big ? 0.35 : 0.2, ctx.currentTime + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (big ? 1.4 : 0.7));
    n.connect(bp); bp.connect(g); g.connect(master); n.start();
    if (big) { // 哨音
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 2100;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.12, ctx.currentTime);
      og.gain.setValueAtTime(0.12, ctx.currentTime + 0.5);
      og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
      o.connect(og); og.connect(master); o.start(); o.stop(ctx.currentTime + 0.7);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (ensure()) master.gain.value = muted ? 0 : 0.55;
    return muted;
  }

  window.Audio2 = { startSlide, setSlide, stopSlide, hit, sweep, startCrowd, cheer, toggleMute };
})();
