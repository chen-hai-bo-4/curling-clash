(function () {
'use strict';
const CC = (window.CC = window.CC || {});
const C = CC.C;
const U = CC.utils;
const $ = (id) => document.getElementById(id);
 const SOUND_ON_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>';
const SOUND_OFF_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
 function trophySVG(gold) {
const main = gold ? '#fbbf24' : '#94a3b8';
const hi = gold ? '#fde68a' : '#cbd5e1';
const dark = gold ? '#b45309' : '#475569';
return '<svg viewBox="0 0 64 64" width="60" height="60"><path d="M16 14h32v14c0 11-7 19-16 19S16 39 16 28V14z" fill="' + main + '" stroke="' + dark + '" stroke-width="2.5"/><path d="M16 18H8c0 10 4 15 11 15M48 18h8c0 10-4 15-11 15" fill="none" stroke="' + main + '" stroke-width="4" stroke-linecap="round"/><path d="M28 45h8v9h-8z" fill="' + dark + '"/><path d="M20 54h24v5H20z" rx="2" fill="' + main + '"/><path d="M22 18h6v12c0 5 2 9 4 10-6-1-10-6-10-12V18z" fill="' + hi + '" opacity="0.55"/></svg>';
}
 class UI {
constructor(game) {
this.game = game;
this.toastTimer = null;
this.currentEndTag = 'E1';
this.initStatic();
this.bindEvents();
this.initMarks();
this.setSoundIcon(game.sound.muted);
}
 initStatic() {
this.presetPowers = C.PRESETS.map((p) => CC.physics.powerForStopY(p.stopY));
}
 initMarks() {
const P = CC.physics;
const place = (id, stopY) => {
const el = $(id);
if (el) el.style.left = (P.powerForStopY(stopY) * 100).toFixed(1) + '%';
};
place('pmHog', C.HOG_Y);
place('pmTee', 0);
place('pmBack', C.BACK_Y);
}
 bindEvents() {
const g = this.game;
 document.querySelectorAll('.spin-btn').forEach((btn) => {
btn.addEventListener('click', () => { g.sound.click(); g.setSpin(parseInt(btn.dataset.spin, 10)); });
});
 const slider = $('powerSlider');
slider.addEventListener('input', () => {
if (g.state !== 'aiming') return;
g.charging = false;
g.setPower(parseInt(slider.value, 10) / 1000);
});
 document.querySelectorAll('.preset-btn').forEach((btn) => {
btn.addEventListener('click', () => { g.sound.click(); g.applyPreset(parseInt(btn.dataset.preset, 10)); });
});
 $('throwBtn').addEventListener('click', () => { g.playerThrow(); });
 document.querySelectorAll('.cam-btn[data-cam]').forEach((btn) => {
btn.addEventListener('click', () => { g.sound.click(); g.setCameraMode(btn.dataset.cam); });
});
$('zoomInBtn').addEventListener('click', () => g.renderer.zoomBy(1.2));
$('zoomOutBtn').addEventListener('click', () => g.renderer.zoomBy(1 / 1.2));
$('zoomResetBtn').addEventListener('click', () => g.renderer.resetZoom());
$('previewToggleBtn').addEventListener('click', () => {
g.showPreview = !g.showPreview;
this.setPreviewToggle(g.showPreview);
g.previewDirty = true;
});
 $('speedBtn').addEventListener('click', () => g.cycleSpeed());
$('soundBtn').addEventListener('click', () => { const m = g.sound.toggleMute(); this.setSoundIcon(m); if (!m) g.sound.click(); });
$('helpBtn').addEventListener('click', () => this.openRules());
$('menuRulesBtn').addEventListener('click', () => this.openRules());
$('closeRulesBtn').addEventListener('click', () => this.closeRules());
$('rulesOverlay').addEventListener('mousedown', (e) => { if (e.target === $('rulesOverlay')) this.closeRules(); });
$('restartTopBtn').addEventListener('click', () => {
if (g.state === 'menu') return;
g.startMatch(g.cfg);
this.toast('已重新开始本场比赛', 'good', 1800);
});

// Settings segmented controls
      document.querySelectorAll('.seg-group button').forEach((btn) => {
btn.addEventListener('click', () => {
const group = btn.parentElement;
group.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
btn.classList.add('active');
g.sound.click();
g.saveSettings();
});
});
 $('startBtn').addEventListener('click', () => g.startMatch(this.getSettings()));
$('nextEndBtn').addEventListener('click', () => g.advanceAfterEnd());
$('rematchBtn').addEventListener('click', () => g.startMatch(g.cfg));
$('backMenuBtn').addEventListener('click', () => g.backToMenu());
}
 getSettings() {
const val = (key) => {
const active = document.querySelector('.seg-group[data-setting="' + key + '"] button.active');
return active ? active.dataset.val : null;
};
return {
ends: parseInt(val('ends') || '4', 10), rocksPerTeam: parseInt(val('rocksPerTeam') || '6', 10), difficulty: val('difficulty') || 'normal', firstHammer: parseInt(val('firstHammer') || '0', 10) };
}
 loadSettingsToForm(saved) {
if (!saved) return;
for (const key of ['ends', 'rocksPerTeam', 'difficulty', 'firstHammer']) {
if (saved[key] === undefined) continue;
const group = document.querySelector('.seg-group[data-setting="' + key + '"]');
if (!group) continue;
group.querySelectorAll('button').forEach((b) => b.classList.toggle('active', String(saved[key]) === b.dataset.val));
}
}
 updateScoreboard(g) {
const nCols = Math.max(g.cfg.ends || 4, g.endScores[0].length, (g.state === 'menu' ? 0 : g.endIndex + 1));
let thead = '<tr><th style="text-align:left;padding-left:10px">队伍</th>';
for (let i = 0; i < nCols; i++) {
const label = i >= (g.cfg.ends || 4) ? 'E' + (i + 1) : String(i + 1);
thead += '<th class="' + (i === g.endIndex && g.state !== 'matchOver' ? 'cur-end' : '') + '">' + label + '</th>';
}
thead += '<th>总分</th></tr>';
$('sbHead').innerHTML = thead;
 let tbody = '';
for (let t = 0; t < 2; t++) {
const name = t === 0 ? '红队 · 你' : '黄队 · AI';
const cls = t === g.currentTeam && g.state !== 'matchOver' && g.state !== 'menu' ? 'turn-active' : '';
tbody += '<tr class="' + cls + '"><td class="team-cell"><span class="team-dot ' + (t === 0 ? 'red' : 'yellow') + '"></span>' + name;
if (g.hammer === t) tbody += '<span class="hammer-pill" title="当前后手权 (Hammer)">H</span>';
tbody += '</td>';
for (let i = 0; i < nCols; i++) {
const played = i < g.endScores[t].length;
const val = played ? g.endScores[t][i] : '—';
const isCur = i === g.endIndex && !played;
const classes = [(isCur ? 'cur-end-col' : ''), (played && val > 0 ? 'scored' : '')].filter(Boolean).join(' ');
tbody += '<td class="' + classes + '">' + val + '</td>';
}
tbody += '<td class="total-cell">' + g.totals[t] + '</td></tr>';
}
$('sbBody').innerHTML = tbody;
}
 setTurnInfo(g) {
this.updateScoreboard(g);
this.updateRocks(g);
const tb = $('turnBadge'), hb = $('hammerBadge');
const st = g.state;
if (st === 'aiming') { tb.textContent = '你的回合 · 红队'; tb.className = 'badge red'; }
else if (st === 'aiThinking') { tb.textContent = 'AI 思考中 · 黄队'; tb.className = 'badge yellow'; }
else if (st === 'sliding') { tb.textContent = (g.activeShotTeam === 0 ? '红队' : '黄队 AI') + ' 投壶滑行'; tb.className = 'badge cyan'; }
else if (st === 'endReview') { tb.textContent = '本局结算'; tb.className = 'badge cyan'; }
else { tb.textContent = st === 'matchOver' ? '比赛结束' : '准备就绪'; tb.className = 'badge cyan'; }
 hb.textContent = '后手: ' + (g.hammer === 0 ? '红队' : '黄队');
 const endN = g.endIndex + 1;
$('endLabel').textContent = endN > g.cfg.ends ? '加赛局 · 第 ' + endN + ' 局' : '第 ' + endN + ' / ' + g.cfg.ends + ' 局';
const totalRocks = g.cfg.rocksPerTeam * 2;
const doneRocks = Math.min(totalRocks, g.thrown[0] + g.thrown[1]);
$('throwCountLabel').textContent = '已投 ' + doneRocks + ' / ' + totalRocks + ' 壶';
 const btn = $('throwBtn');
if (st === 'aiming') {
btn.disabled = false;
btn.innerHTML = '投出冰壶 <span class="btn-key">Enter</span>';
} else {
btn.disabled = true;
btn.textContent = st === 'aiThinking' ? 'AI 正在规划线路...' : st === 'sliding' ? '冰壶滑行中...' : st === 'endReview' ? '本局结束' : '投出冰壶';
}
 const canSweep = st === 'sliding';
$('sweepBtn').disabled = !canSweep;
if (!canSweep) this.setSweeping(false, false);
 this.currentEndTag = endN > g.cfg.ends ? '加' + (endN - g.cfg.ends) : 'E' + endN;
}
 updateRocks(g) {
const make = (thrown, teamCls) => {
let html = '';
for (let i = 0; i < g.cfg.rocksPerTeam; i++) html += '<span class="pip ' + teamCls + (i < thrown ? ' used' : '') + '"></span>';
return html;
};
$('rocksRed').innerHTML = make(g.thrown[0], 'red');
$('rocksYellow').innerHTML = make(g.thrown[1], 'yellow');
this.updateFgz(g);
}
 updateFgz(g) {
const totalThrown = g.thrown[0] + g.thrown[1];
const rem = Math.max(0, g.fgzLimit - totalThrown);
const badge = $('fgzBadge');
if (rem > 0 && g.state !== 'menu') {
badge.className = 'fgz-badge';
badge.textContent = '自由防守区保护中 · 前 ' + g.fgzLimit + ' 壶还剩 ' + rem + ' 壶禁击出占位';
} else {
badge.className = 'fgz-badge off';
badge.textContent = '自由防守区已解除 · 可击打清出对方占位壶';
}
}
 setSpin(spin) {
document.querySelectorAll('.spin-btn').forEach((b) => b.classList.toggle('active', parseInt(b.dataset.spin, 10) === spin));
const hint = $('spinHint');
hint.textContent = spin < 0 ? '左旋 · 向左弧线入营，可从右侧绕开占位' : spin > 0 ? '右旋 · 向右弧线入营，可从左侧绕开占位' : '直球滑行 · 碰撞干净，适合击打与直线占位';
}
 setPower(power) {
const pct = Math.round(power * 100);
$('powerSlider').value = String(Math.round(power * 1000));
$('powerPct').textContent = pct + '%';
$('powerName').textContent = U.formatWeight(power);
 let activeIdx = -1;
for (let i = 0; i < this.presetPowers.length; i++) {
if (Math.abs(this.presetPowers[i] - power) < 0.009) { activeIdx = i; break; }
}
document.querySelectorAll('.preset-btn').forEach((b) => b.classList.toggle('active', parseInt(b.dataset.preset, 10) === activeIdx));
 if (activeIdx >= 0) $('presetDesc').textContent = C.PRESETS[activeIdx].desc;
else {
const y = C.RELEASE_Y + C.MIN_TRAVEL + power * (C.MAX_TRAVEL - C.MIN_TRAVEL);
const zone = y < C.HOG_Y ? '掷线之前（需避免短壶）' : y < -2.1 ? '大本营前方占位区' : y < 1.4 ? '大本营得分圈内' : '穿营击打区';
$('presetDesc').textContent = '无碰撞预计落点：' + zone;
}
}
 setCameraButtons(mode) {
document.querySelectorAll('.cam-btn[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === mode));
const hide = mode === 'follow';
$('legendCard').classList.toggle('hidden-card', hide);
$('telemetryCard').classList.toggle('hidden-card', hide);
}

setTelemetry(angleDeg, curlM, landInfo) {
$('tmAngle').textContent = angleDeg.toFixed(1) + '°';
$('tmCurl').textContent = (curlM >= 0 ? '+' : '') + curlM.toFixed(2) + ' m';
$('tmDist').textContent = landInfo;
}
 setPreviewToggle(on) { $('previewToggleBtn').classList.toggle('active', on); }
setSpeed(mult) { $('speedBtn').textContent = mult + 'x'; }
setSoundIcon(muted) { $('soundBtn').innerHTML = muted ? SOUND_OFF_SVG : SOUND_ON_SVG; }
setStatusPill(text) { $('statusPill').textContent = text; }
setStrategyTip(text) { $('strategyTip').textContent = text; }
 setSweeping(active) {
const btn = $('sweepBtn');
btn.classList.toggle('active', !!active);
$('sweepState').textContent = active ? '扫冰生效中！摩擦降低，线路更直' : '扫冰减摩提速，让壶滑得更远';
}
 updateMeasure(measure, ev) {
const setRow = (barId, valId, d) => {
if (!isFinite(d)) {
$(barId).style.width = '0%';
$(valId).textContent = '—';
} else {
const w = Math.max(8, 100 - Math.min(100, (d / 2.0) * 100));
$(barId).style.width = w.toFixed(1) + '%';
$(valId).textContent = d < 1 ? Math.round(d * 100) + 'cm' : d.toFixed(2) + 'm';
}
};
setRow('mBarRed', 'mValRed', measure.red);
setRow('mBarYellow', 'mValYellow', measure.yellow);
 const tip = $('liveScoreTip');
if (ev.winner === null) tip.textContent = '当前局势：空局（大本营内无有效得分壶）';
else tip.textContent = '当前若结束：' + (ev.winner === 0 ? '红队' : '黄队 AI') + ' 得 ' + ev.points + ' 分';
tip.style.color = ev.winner === null ? '#8da7c4' : ev.winner === 0 ? '#fb7185' : '#facc15';
}
 toast(text, type, ms) {
const el = $('toast');
el.textContent = text;
el.className = 'toast show' + (type ? ' ' + type : '');
if (this.toastTimer) clearTimeout(this.toastTimer);
this.toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2400);
}
 addFeed(text, type) {
const ul = $('feedList');
const li = document.createElement('li');
if (type) li.className = type;
li.innerHTML = '<span class="t">' + U.escapeHtml(this.currentEndTag) + '</span>' + U.escapeHtml(text);
ul.appendChild(li);
while (ul.children.length > 40) ul.removeChild(ul.firstChild);
ul.scrollTop = ul.scrollHeight;
}
 clearFeed() { $('feedList').innerHTML = ''; }
 showOverlay(id, on) { $(id).classList.toggle('show', !!on); }
isOverlayOpen(id) { return $(id).classList.contains('show'); }
 openRules() { this.showOverlay('rulesOverlay', true); }
closeRules() { this.showOverlay('rulesOverlay', false); }
 showEndSummary(info) {
$('endSummaryEyebrow').textContent = info.isMatchEnd ? 'REGULAR PLAY COMPLETE' : 'END ' + info.endNumber + ' COMPLETE';
$('endSummaryTitle').textContent = info.title;
const line = $('endScoreLine');
line.textContent = info.scoreText;
line.style.color = info.winner === 0 ? '#fb7185' : info.winner === 1 ? '#facc15' : '#e2e8f0';
$('endDetailLine').textContent = info.detailText;
$('endTotRed').textContent = info.totRed;
$('endTotYellow').textContent = info.totYellow;
$('endHammerInfo').textContent = info.hammerText;
$('nextEndBtn').textContent = info.nextLabel;
this.drawEndMiniCanvas(info.stones, info.ev);
this.showOverlay('endOverlay', true);
}
 drawEndMiniCanvas(stones, ev) {
const cv = $('endCanvas');
const ctx = cv.getContext('2d');
const w = cv.width, h = cv.height;
ctx.clearRect(0, 0, w, h);
ctx.fillStyle = '#e7f3fc';
ctx.fillRect(0, 0, w, h);
const scale = Math.min(w, h) / 5.4;
const toX = (x) => w / 2 + x * scale;
const toY = (y) => h / 2 - (y + 0.35) * scale;
 const ring = (r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(toX(0), toY(0), r * scale, 0, Math.PI * 2); ctx.fill(); };
ring(C.R12, '#2379d4'); ring(C.R8, '#fbfdff'); ring(C.R4, '#e83446'); ring(C.RB, '#ffffff');
ctx.strokeStyle = 'rgba(20,50,85,0.5)'; ctx.lineWidth = 1.3;
ctx.beginPath(); ctx.moveTo(toX(0), 0); ctx.lineTo(toX(0), h); ctx.moveTo(0, toY(0)); ctx.lineTo(w, toY(0)); ctx.stroke();
ctx.strokeStyle = '#c81e2b'; ctx.lineWidth = 2;
ctx.beginPath(); ctx.moveTo(0, toY(C.BACK_Y)); ctx.lineTo(w, toY(C.BACK_Y)); ctx.stroke();
 const scoring = new Set(ev ? ev.scoringIds : []);
const inView = stones.filter((s) => Math.abs(s.x) < 2.7 && s.y > -3.0 && s.y < 2.6);
for (const st of inView) {
const x = toX(st.x), y = toY(st.y), r = C.STONE_R * scale;
if (scoring.has(st.id)) {
ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke();
}
ctx.fillStyle = st.team === 0 ? '#e11d36' : '#f2b705';
ctx.strokeStyle = st.team === 0 ? '#7f1d1d' : '#92400e'; ctx.lineWidth = 2;
ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
ctx.fillStyle = st.team === 0 ? '#ffffff' : '#1f2937';
ctx.font = '700 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.fillText(String(st.num), x, y);
}
if (!inView.length) {
ctx.fillStyle = '#64748b'; ctx.font = '600 12px sans-serif'; ctx.textAlign = 'center';
ctx.fillText('大本营内无冰壶', w / 2, h - 18);
}
}
 showMatchOver(info) {
this.showOverlay('endOverlay', false);
$('matchTrophy').innerHTML = trophySVG(info.playerWon);
$('matchTitle').textContent = info.playerWon ? '你赢得了冰壶对决！' : 'AI 获胜 · 再接再厉！';
$('matchTitle').style.color = info.playerWon ? '#fde047' : '#cbd5e1';
$('matchFinalScore').textContent = info.totRed + ' : ' + info.totYellow;
 const n = info.endScores[0].length;
let html = '<thead><tr><th style="text-align:left">队伍</th>';
for (let i = 0; i < n; i++) html += '<th>' + (i >= info.scheduledEnds ? 'E' + (i + 1) : i + 1) + '</th>';
html += '<th>总分</th></tr></thead><tbody>';
for (let t = 0; t < 2; t++) {
html += '<tr><td style="text-align:left;font-weight:700"><span class="team-dot ' + (t === 0 ? 'red' : 'yellow') + '"></span>' + (t === 0 ? '红队 (你)' : '黄队 (AI)') + '</td>';
for (let i = 0; i < n; i++) html += '<td' + (info.endScores[t][i] > 0 ? ' class="scored"' : '') + '>' + info.endScores[t][i] + '</td>';
html += '<td style="font-weight:800">' + (t === 0 ? info.totRed : info.totYellow) + '</td></tr>';
}
html += '</tbody>';
$('finalTable').innerHTML = html;
 const s = info.stats;
const tiles = [ [s.playerThrows, '我方投壶数'], [s.takeouts, '击打掉对方壶'], [s.drawsInHouse, '进营得分壶'], [s.bestEnd, '最大单局得分'] ];
$('matchStats').innerHTML = tiles.map(([v, l]) => '<div class="stat-tile"><strong>' + v + '</strong><span>' + l + '</span></div>').join('');
this.showOverlay('matchOverlay', true);
}
}
 CC.UI = UI;
})();
