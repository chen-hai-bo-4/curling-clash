/* ============================================================
 * Curling Clash V3 — input.js
 * 键鼠输入：瞄准 / 蓄力 / 旋转 / 扫冰 / 快捷键
 * ============================================================ */
(function () {
  'use strict';

  const S = {
    mouseX: 640, mouseY: 400,
    charging: false, chargeStart: 0,
    sweeping: false,
    curl: 0,                 // -1 ~ 1
    keys: {},
    // 回调（由 main.js 注入）
    onThrow: null, onCamera: null, onMute: null, onRestart: null,
  };

  function init(canvas) {
    canvas.addEventListener('mousemove', e => {
      const r = canvas.getBoundingClientRect();
      S.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      S.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      S.charging = true; S.chargeStart = performance.now();
      S.sweeping = true; // 投出后按住即扫冰
    });
    window.addEventListener('mouseup', e => {
      if (e.button !== 0) return;
      if (S.charging && S.onThrow) {
        const t = (performance.now() - S.chargeStart) / 1000;
        // 0.25s~1.8s 映射到 0~1 力度，超过封顶
        const power = Math.min(1, Math.max(0, (t - 0.25) / 1.55));
        S.onThrow(power);
      }
      S.charging = false; S.sweeping = false;
    });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      S.curl = Math.max(-1, Math.min(1, S.curl + (e.deltaY > 0 ? 0.15 : -0.15)));
    }, { passive: false });

    window.addEventListener('keydown', e => {
      S.keys[e.code] = true;
      if (e.code === 'KeyA') S.curl = Math.max(-1, S.curl - 0.15);
      if (e.code === 'KeyD') S.curl = Math.min(1, S.curl + 0.15);
      if (e.code === 'Digit0') S.curl = 0;
      if (e.code === 'KeyC' && S.onCamera) S.onCamera();
      if (e.code === 'KeyM' && S.onMute) S.onMute();
      if (e.code === 'KeyR' && S.onRestart) S.onRestart();
      if (e.code === 'Space') { e.preventDefault(); S.sweeping = true; }
    });
    window.addEventListener('keyup', e => {
      S.keys[e.code] = false;
      if (e.code === 'Space') S.sweeping = false;
    });
  }

  function resetCurl() { S.curl = 0; }

  window.Input = { state: S, init, resetCurl };
})();
