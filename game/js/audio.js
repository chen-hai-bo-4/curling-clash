(function () {
'use strict';
const CC = (window.CC = window.CC || {});
 class SoundEngine {
constructor() {
this.ctx = null;
this.muted = false;
this.slideGain = null;
this.slideFilter = null;
this.brushGain = null;
this.noiseBuffer = null;
try { this.muted = localStorage.getItem('cc2_muted') === '1'; } catch (e) { /* ignore */ }
}
 ensure() {
if (this.ctx) {
if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
return true;
}
const AC = window.AudioContext || window.webkitAudioContext;
if (!AC) return false;
try {
this.ctx = new AC();
} catch (e) {
return false;
}
const ctx = this.ctx;
this.master = ctx.createGain();
this.master.gain.value = this.muted ? 0 : 0.75;
this.master.connect(ctx.destination);

// Shared noise buffer (2s white noise)
      const len = ctx.sampleRate * 2;
this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
const data = this.noiseBuffer.getChannelData(0);
let last = 0;
for (let i = 0; i < len; i++) {
const w = Math.random() * 2 - 1;
last = (last + 0.04 * w) / 1.04; // brown-ish noise base
        data[i] = last * 3.2 + w * 0.25;
}

// Continuous slide loop
      const src = ctx.createBufferSource();
src.buffer = this.noiseBuffer;
src.loop = true;
this.slideFilter = ctx.createBiquadFilter();
this.slideFilter.type = 'bandpass';
this.slideFilter.frequency.value = 320;
this.slideFilter.Q.value = 0.9;
this.slideGain = ctx.createGain();
this.slideGain.gain.value = 0;
src.connect(this.slideFilter).connect(this.slideGain).connect(this.master);
src.start();

// Sweeping brush loop
      const bsrc = ctx.createBufferSource();
bsrc.buffer = this.noiseBuffer;
bsrc.loop = true;
bsrc.playbackRate.value = 1.7;
const bf = ctx.createBiquadFilter();
bf.type = 'highpass';
bf.frequency.value = 1100;
this.brushGain = ctx.createGain();
this.brushGain.gain.value = 0;
bsrc.connect(bf).connect(this.brushGain).connect(this.master);
bsrc.start();
return true;
}
 toggleMute() {
this.muted = !this.muted;
if (this.master) this.master.gain.value = this.muted ? 0 : 0.75;
try { localStorage.setItem('cc2_muted', this.muted ? '1' : '0'); } catch (e) { /* ignore */ }
return this.muted;
}

// Called each animation frame with max stone speed and sweeping state
    updateMotion(maxSpeed, sweeping) {
if (!this.ctx || !this.slideGain) return;
const t = this.ctx.currentTime;
const g = Math.min(0.32, maxSpeed * 0.045);
this.slideGain.gain.setTargetAtTime(g, t, 0.06);
this.slideFilter.frequency.setTargetAtTime(180 + maxSpeed * 180, t, 0.08);
this.brushGain.gain.setTargetAtTime(sweeping && maxSpeed > 0.1 ? 0.11 : 0, t, 0.04);
}
 clack(intensity) {
if (!this.ensure() || this.muted) return;
const ctx = this.ctx;
const t = ctx.currentTime;
const amp = Math.min(1, Math.max(0.12, intensity / 3.2));

// Granite knock body
      for (const [freq, dur, vol] of [[195, 0.09, 0.42], [540, 0.065, 0.3], [1180, 0.035, 0.18]]) {
const osc = ctx.createOscillator();
const g = ctx.createGain();
osc.type = 'triangle';
osc.frequency.setValueAtTime(freq * (0.94 + Math.random() * 0.12), t);
osc.frequency.exponentialRampToValueAtTime(freq * 0.65, t + dur);
g.gain.setValueAtTime(vol * amp, t);
g.gain.exponentialRampToValueAtTime(0.001, t + dur);
osc.connect(g).connect(this.master);
osc.start(t);
osc.stop(t + dur + 0.02);
}

// Sharp click transient
      const src = ctx.createBufferSource();
src.buffer = this.noiseBuffer;
const bp = ctx.createBiquadFilter();
bp.type = 'bandpass';
bp.frequency.value = 2200;
bp.Q.value = 2.2;
const g = ctx.createGain();
g.gain.setValueAtTime(0.55 * amp, t);
g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
src.connect(bp).connect(g).connect(this.master);
src.start(t, Math.random());
src.stop(t + 0.06);
}
 horn() {
if (!this.ensure() || this.muted) return;
const ctx = this.ctx;
const t = ctx.currentTime;
for (const f of [116, 174]) {
const o = ctx.createOscillator();
const g = ctx.createGain();
o.type = 'sawtooth';
o.frequency.value = f;
const lp = ctx.createBiquadFilter();
lp.type = 'lowpass';
lp.frequency.value = 520;
g.gain.setValueAtTime(0.001, t);
g.gain.linearRampToValueAtTime(0.13, t + 0.04);
g.gain.setValueAtTime(0.13, t + 0.32);
g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
o.connect(lp).connect(g).connect(this.master);
o.start(t);
o.stop(t + 0.55);
}
}
 tone(freq, delay, dur, type, vol) {
if (!this.ctx || this.muted) return;
const ctx = this.ctx;
const t = ctx.currentTime + delay;
const o = ctx.createOscillator();
const g = ctx.createGain();
o.type = type || 'sine';
o.frequency.value = freq;
g.gain.setValueAtTime(0.001, t);
g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.015);
g.gain.exponentialRampToValueAtTime(0.001, t + dur);
o.connect(g).connect(this.master);
o.start(t);
o.stop(t + dur + 0.03);
}
 click() {
if (!this.ensure() || this.muted) return;
this.tone(660, 0, 0.05, 'sine', 0.08);
}
 score(good) {
if (!this.ensure() || this.muted) return;
const notes = good ? [523.25, 659.25, 783.99, 1046.5] : [440, 392, 329.63];
notes.forEach((f, i) => this.tone(f, i * 0.11, 0.45, 'triangle', 0.16));
}
 fanfare() {
if (!this.ensure() || this.muted) return;
const notes = [523.25, 523.25, 523.25, 659.25, 783.99, 1046.5];
const delays = [0, 0.12, 0.24, 0.36, 0.54, 0.72];
notes.forEach((f, i) => this.tone(f, delays[i], i === notes.length - 1 ? 0.85 : 0.22, 'triangle', 0.2));
}
}
 CC.SoundEngine = SoundEngine;
})();
