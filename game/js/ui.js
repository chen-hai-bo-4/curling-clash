/* ============================================================
 * Curling Clash V3 — ui.js
 * DOM 界面：计分板、提示条、蓄力条、旋转指示、结算、胜利动画
 * ============================================================ */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  function showMenu(show) { $('menu').classList.toggle('hidden', !show); }

  function showGameUI(show) {
    for (const id of ['scoreboard', 'hint', 'curl-ind'])
      $(id).classList.toggle('hidden', !show);
  }

  /* 计分板：scores = [[e1,e2...],[...]]，hammer 0/1 */
  function updateScoreboard(names, totals, scores, curEnd, hammer) {
    $('sb-name-0').textContent = names[0];
    $('sb-name-1').textContent = names[1];
    $('sb-total-0').textContent = totals[0];
    $('sb-total-1').textContent = totals[1];
    const box = $('sb-ends');
    box.innerHTML = '';
    for (let e = 0; e < scores[0].length; e++) {
      const cell = document.createElement('div');
      cell.className = 'end-cell' + (e === curEnd ? ' cur' : '');
      cell.innerHTML = `<span class="en">${e + 1}</span><span class="ev">${scores[0][e] ?? '·'}-${scores[1][e] ?? '·'}</span>`;
      box.appendChild(cell);
    }
    const h = $('sb-hammer');
    h.classList.toggle('flip', hammer === 1);
    h.title = hammer === 0 ? '红队后手' : '黄队后手';
  }

  let bannerTimer = null;
  function banner(text, ms) {
    const b = $('banner');
    b.textContent = text; b.classList.remove('hidden');
    clearTimeout(bannerTimer);
    if (ms) bannerTimer = setTimeout(() => b.classList.add('hidden'), ms);
  }
  function hideBanner() { $('banner').classList.add('hidden'); }

  function powerBar(show, power) {
    const pb = $('powerbar');
    pb.classList.toggle('hidden', !show);
    if (show) {
      $('powerbar-fill').style.width = (power * 100).toFixed(1) + '%';
      $('powerbar-label').textContent = '力度 ' + Math.round(power * 100) + '%';
    }
  }

  function curlInd(curl) {
    const el = $('curl-v');
    el.textContent = curl === 0 ? '无旋' : (curl > 0 ? '右旋 ' : '左旋 ') + Math.abs(curl).toFixed(1);
    $('curl-l').className = curl < -0.05 ? 'on' : '';
    $('curl-r').className = curl > 0.05 ? 'on' : '';
  }

  function hint(html) { $('hint').innerHTML = html; }

  /* 结算面板 */
  function showSettle(title, scoreHtml, detailHtml, isFinal, cb) {
    $('settle-title').textContent = title;
    $('settle-score').innerHTML = scoreHtml;
    $('settle-detail').innerHTML = detailHtml;
    $('btn-next').classList.toggle('hidden', isFinal);
    $('btn-restart').classList.toggle('hidden', !isFinal);
    $('settle').classList.remove('hidden');
    $('btn-next').onclick = () => { $('settle').classList.add('hidden'); cb('next'); };
    $('btn-restart').onclick = () => { $('settle').classList.add('hidden'); cb('restart'); };
    $('btn-menu').onclick = () => { $('settle').classList.add('hidden'); cb('menu'); };
  }
  function hideSettle() { $('settle').classList.add('hidden'); }

  /* 胜利动画：文字弹跳 + 彩带 */
  function victory(text, color) {
    const v = $('victory'), t = $('victory-text');
    t.textContent = text; t.style.color = color || '#fff';
    v.classList.remove('hidden');
    // 彩带
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      const sz = 5 + Math.random() * 8;
      c.style.cssText = `left:${Math.random() * 100}%;width:${sz}px;height:${sz * 0.45}px;` +
        `background:hsl(${Math.random() * 360},85%,60%);animation-duration:${1.6 + Math.random() * 2}s;` +
        `animation-delay:${Math.random() * 0.8}s;`;
      v.appendChild(c);
    }
    setTimeout(() => { v.classList.add('hidden'); v.innerHTML = '<div id="victory-text"></div>'; }, 3600);
  }

  window.UI = { showMenu, showGameUI, updateScoreboard, banner, hideBanner,
    powerBar, curlInd, hint, showSettle, hideSettle, victory };
})();
