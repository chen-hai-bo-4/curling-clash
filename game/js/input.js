(function () {
'use strict';
const CC = (window.CC = window.CC || {});
 class InputManager {
constructor(canvas, houseCanvas, handlers) {
this.canvas = canvas;
this.houseCanvas = houseCanvas;
this.h = handlers;
this.keys = new Set();
this.sweepKey = false;
this.sweepMouse = false;
this.sweepBtn = false;
this.wiggleEnergy = 0;
this.lastX = null;
this.lastDxSign = 0;
this.chargeKey = false;
this.chargePointer = false;
this.chargeBtn = false;
this.downInfo = null;
this.chargeTimer = null;
this.houseHover = null;
 this.bind();
}
 bind() {
const c = this.canvas;
 c.addEventListener('mousemove', (e) => {
const r = c.getBoundingClientRect();
const x = e.clientX - r.left, y = e.clientY - r.top;
if (this.lastX !== null) {
const dx = x - this.lastX;
const s = dx > 0 ? 1 : dx < 0 ? -1 : 0;
if (s !== 0 && s !== this.lastDxSign && Math.abs(dx) > 3) {
this.wiggleEnergy = Math.min(12, this.wiggleEnergy + Math.abs(dx) * 0.09);
this.lastDxSign = s;
} else if (s !== 0) {
this.lastDxSign = s;
}
}
this.lastX = x;
if (this.h.onHover) this.h.onHover(x, y);
});
 c.addEventListener('mouseleave', () => { this.lastX = null; });
 c.addEventListener('mousedown', (e) => {
if (e.button !== 0) return;
if (this.h.onInteract) this.h.onInteract();
const r = c.getBoundingClientRect();
const x = e.clientX - r.left, y = e.clientY - r.top;
this.clearPending();
this.downInfo = { x, y };
if (this.h.isSliding && this.h.isSliding()) {
this.sweepMouse = true;
if (this.h.onSweepChange) this.h.onSweepChange();
} else if (this.h.isAiming && this.h.isAiming()) {
this.chargeTimer = setTimeout(() => {
this.chargeTimer = null;
if (this.downInfo) {
this.chargePointer = true;
if (this.h.onChargeStart) this.h.onChargeStart();
}
}, 175);
}
});
 window.addEventListener('mouseup', () => {
if (this.sweepMouse) {
this.sweepMouse = false;
if (this.h.onSweepChange) this.h.onSweepChange();
}
this.clearPending();
if (this.chargePointer) {
this.chargePointer = false;
if (this.h.onChargeEnd) this.h.onChargeEnd();
} else if (this.downInfo) {
if (this.h.onClickAim) this.h.onClickAim(this.downInfo.x, this.downInfo.y);
}
this.downInfo = null;
});
 c.addEventListener('contextmenu', (e) => e.preventDefault());
 c.addEventListener('wheel', (e) => {
e.preventDefault();
const r = c.getBoundingClientRect();
if (this.h.onWheel) this.h.onWheel(e.deltaY, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });

// House camera click-to-aim
      if (this.houseCanvas) {
this.houseCanvas.addEventListener('mousemove', (e) => {
const r = this.houseCanvas.getBoundingClientRect();
const x = e.clientX - r.left, y = e.clientY - r.top;
this.houseHover = { x, y };
if (this.h.onHouseHover) this.h.onHouseHover(x, y);
});
this.houseCanvas.addEventListener('mouseleave', () => { this.houseHover = null; });
this.houseCanvas.addEventListener('mousedown', (e) => {
if (e.button !== 0) return;
e.preventDefault();
if (this.h.onInteract) this.h.onInteract();
const r = this.houseCanvas.getBoundingClientRect();
if (this.h.onHouseAim) this.h.onHouseAim(e.clientX - r.left, e.clientY - r.top);
});
}

// Touch support for main canvas (tap aim, drag fine aim, hold sweep while sliding)
      let touchMode = null;
c.addEventListener('touchstart', (e) => {
if (this.h.onInteract) this.h.onInteract();
const t = e.changedTouches[0];
const r = c.getBoundingClientRect();
const x = t.clientX - r.left, y = t.clientY - r.top;
if (this.h.isSliding && this.h.isSliding()) {
touchMode = 'sweep';
this.sweepBtn = true;
if (this.h.onSweepChange) this.h.onSweepChange();
} else if (this.h.isAiming && this.h.isAiming()) {
touchMode = 'aim';
if (this.h.onClickAim) this.h.onClickAim(x, y);
}
}, { passive: true });
 c.addEventListener('touchmove', (e) => {
if (touchMode !== 'aim') return;
e.preventDefault();
const t = e.changedTouches[0];
const r = c.getBoundingClientRect();
if (this.h.onHover) this.h.onHover(t.clientX - r.left, t.clientY - r.top);
}, { passive: false });
 const endTouch = () => {
touchMode = null;
if (this.sweepBtn) {
this.sweepBtn = false;
if (this.h.onSweepChange) this.h.onSweepChange();
}
};
c.addEventListener('touchend', endTouch);
c.addEventListener('touchcancel', endTouch);
 window.addEventListener('keydown', (e) => {
const tag = e.target && e.target.tagName;
if (tag === 'INPUT' && e.target.type === 'text') return;
const code = e.code;
 if (code === 'Space') {
e.preventDefault();
if (this.h.onInteract) this.h.onInteract();
if (!e.repeat) {
if (this.h.isSliding && this.h.isSliding()) {
this.sweepKey = true;
if (this.h.onSweepChange) this.h.onSweepChange();
} else if (this.h.isAiming && this.h.isAiming()) {
this.chargeKey = true;
if (this.h.onChargeStart) this.h.onChargeStart();
}
}
return;
}
if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
e.preventDefault();
this.keys.add(code);
return;
}
if (e.repeat) return;
this.keys.add(code);
 if (code === 'Digit1' || code === 'KeyA') this.h.onSpin && this.h.onSpin(-1);
else if (code === 'Digit2' || code === 'KeyS') this.h.onSpin && this.h.onSpin(0);
else if (code === 'Digit3' || code === 'KeyD') this.h.onSpin && this.h.onSpin(1);
else if (code === 'Enter') this.h.onPrimary && this.h.onPrimary();
else if (code === 'KeyV') this.h.onCycleCam && this.h.onCycleCam();
else if (code === 'KeyF') this.h.onCycleSpeed && this.h.onCycleSpeed();
else if (code === 'KeyM') this.h.onToggleMute && this.h.onToggleMute();
else if (code === 'KeyP' || code === 'BracketLeft') this.h.onPresetStep && this.h.onPresetStep(-1);
else if (code === 'KeyO' || code === 'BracketRight') this.h.onPresetStep && this.h.onPresetStep(1);
else if (code === 'Escape') this.h.onEscape && this.h.onEscape();
else if (code === 'Slash' || code === 'KeyH') this.h.onHelp && this.h.onHelp();
});
 window.addEventListener('keyup', (e) => {
const code = e.code;
this.keys.delete(code);
if (code === 'Space') {
if (this.chargeKey) {
this.chargeKey = false;
if (this.h.onChargeEnd) this.h.onChargeEnd();
}
if (this.sweepKey) {
this.sweepKey = false;
if (this.h.onSweepChange) this.h.onSweepChange();
}
}
});
 window.addEventListener('blur', () => {
this.keys.clear();
this.sweepKey = this.sweepMouse = this.sweepBtn = false;
if (this.chargeKey || this.chargePointer) {
this.chargeKey = this.chargePointer = false;
if (this.h.onChargeCancel) this.h.onChargeCancel();
}
this.clearPending();
this.downInfo = null;
});
}
 bindSweepButton(btn) {
if (!btn) return;
const on = (e) => { e.preventDefault(); this.sweepBtn = true; this.h.onInteract && this.h.onInteract(); this.h.onSweepChange && this.h.onSweepChange(); };
const off = () => { if (this.sweepBtn) { this.sweepBtn = false; this.h.onSweepChange && this.h.onSweepChange(); } };
btn.addEventListener('pointerdown', on);
window.addEventListener('pointerup', off);
btn.addEventListener('pointercancel', off);
btn.addEventListener('pointerleave', off);
}
 clearPending() {
if (this.chargeTimer) {
clearTimeout(this.chargeTimer);
this.chargeTimer = null;
}
}
 isSweeping() {
return this.sweepKey || this.sweepMouse || this.sweepBtn || this.wiggleEnergy > 1.5;
}
 update(dt) {
this.wiggleEnergy *= Math.exp(-dt * 5.5);
let ax = 0, ap = 0;
if (this.keys.has('ArrowLeft')) ax -= 1;
if (this.keys.has('ArrowRight')) ax += 1;
if (this.keys.has('ArrowUp')) ap += 1;
if (this.keys.has('ArrowDown')) ap -= 1;
if (ax !== 0 && this.h.onAngleAxis) this.h.onAngleAxis(ax, dt);
if (ap !== 0 && this.h.onPowerAxis) this.h.onPowerAxis(ap, dt);
}
}
 CC.InputManager = InputManager;
})();
