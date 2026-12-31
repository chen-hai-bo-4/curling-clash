(function () {
'use strict';
const CC = (window.CC = window.CC || {});
const C = CC.C;
 function distToButton(stone) {
return Math.hypot(stone.x, stone.y);
}

// A stone is inside the house if any part overlaps/touches the 12-ft circle and it is in play.
  function inHouse(stone) {
return !!stone && stone.active !== false && distToButton(stone) <= C.R12 + C.STONE_R + 1e-6 && stone.y - C.STONE_R <= C.BACK_Y;
}
 function touchingHouse(stone) {
return inHouse(stone);
}

// Free Guard Zone: beyond house hog line, not touching the house, in front of tee line.
  function inFgzZone(stone) {
return !!stone && stone.active !== false && stone.y - C.STONE_R > C.HOG_Y && stone.y < 0 && !inHouse(stone);
}
 function inPlay(stone) {
return !!stone && stone.active !== false;
}
 /**
   * Official end scoring: closest stone to the button scores, plus all stones of that team
   * closer to the button than the opponent's closest stone (and inside/touching the house).
   * winner: 0 | 1 | null (blank end)
   */ function evaluateEnd(stones) {
const inH = stones.filter((s) => inHouse(s)).map((s) => ({
id: s.id, team: s.team, num: s.num, dist: distToButton(s), x: s.x, y: s.y })).sort((a, b) => a.dist - b.dist || a.id - b.id);
 const result = {
winner: null, points: 0, scoringIds: [], scoringStones: [], closestId: null, ranked: inH, redInHouse: inH.filter((s) => s.team === 0).length, yellowInHouse: inH.filter((s) => s.team === 1).length };
 if (inH.length === 0) return result;
 const winner = inH[0].team;
const opp = 1 - winner;
const oppClosest = inH.find((s) => s.team === opp);
const cutoff = oppClosest ? oppClosest.dist : Infinity;
 result.winner = winner;
result.closestId = inH[0].id;
for (const s of inH) {
if (s.team === winner && s.dist < cutoff - 1e-7) {
result.scoringIds.push(s.id);
result.scoringStones.push(s);
}
}
result.points = result.scoringIds.length;
if (result.points === 0) result.winner = null; // unreachable safeguard
    return result;
}

// Closest active stone distance per team (used for HUD live measure bars).
  function liveMeasure(stones) {
let red = Infinity, yellow = Infinity, redId = null, yellowId = null;
for (const s of stones) {
if (s.active === false || !inHouse(s)) continue;
const d = distToButton(s);
if (s.team === 0 && d < red) { red = d; redId = s.id; }
if (s.team === 1 && d < yellow) { yellow = d; yellowId = s.id; }
}
return { red, yellow, redId, yellowId };
}
 /**
   * Five-rock (or four-rock) Free Guard Zone:
   * Before fgzLimit rocks are delivered in an end, a delivered stone must not
   * remove an opponent stone that is in the FGZ from play.
   * before/after are snapshots of stone arrays. Returns violating stone id or null.
   */ function findFgzViolation(before, after, fgzLimit, thrownBeforeShot) {
if (thrownBeforeShot >= fgzLimit) return null;
const afterMap = new Map();
for (const s of after) afterMap.set(s.id, s);
for (const b of before) {
if (b.team === undefined || b.id === undefined) continue;
if (!inFgzZone(b)) continue;
const a = afterMap.get(b.id);
if (!a || a.active === false) return b.id;
}
return null;
}

// Hammer goes to the team that did not score; retained on a blank end.
  function nextHammer(currentHammer, endWinner) {
return endWinner === null || endWinner === undefined ? currentHammer : 1 - endWinner;
}
 function fgzLimitFor(rocksPerTeam) {
return rocksPerTeam >= 8 ? C.FGZ_FOR_EIGHT : C.FGZ_FOR_SIX;
}
 CC.score = {
distToButton, inHouse, touchingHouse, inFgzZone, inPlay, evaluateEnd, liveMeasure, findFgzViolation, nextHammer, fgzLimitFor };
})();
