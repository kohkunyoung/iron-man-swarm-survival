/* 저장소 I/O는 game.js에서만 한다. 알려지지 않은 필드는 그대로 보존한다. */
window.IronGame.Progression = (function (D) {
  'use strict';
  const number = n => Number.isFinite(+n) && +n >= 0 ? +n : 0;
  const integer = n => Math.floor(number(n));
  const map = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  const thresholds = [100, 400, 900, 1800, 3600, 7200];
  const talents = ['주포 위력 +6%', '롤 대기 −8%', '전술 지속 +10%'];
  const remaining = r => thresholds.filter(n => r.total >= n).length - r.points.reduce((a,b) => a+b, 0);

  function load(raw) {
    const s = map(raw);
    s.version = D.META.version;
    s.credits = integer(s.credits);
    s.bestTime = number(s.bestTime);
    s.bestKills = integer(s.bestKills);
    s.bestScore = Math.max(integer(s.bestScore), integer(s.highScore), integer(s.hiScore));
    s.unlockedSuits = Object.keys(D.SUITS);
    if (!s.unlockedSuits.includes(s.selectedSuit)) s.selectedSuit = D.DEFAULT_SUIT;
    if (!Object.keys(D.DIFFICULTIES).includes(s.difficulty)) s.difficulty = D.DEFAULT_DIFFICULTY;
    s.muted = s.muted === true;
    s.cutIns = s.cutIns !== false;
    s.reducedEffects = s.reducedEffects === true;
    for (const [key, fallback] of [['music',70],['sfx',85],['opacity',86]]) {
      s[key] = Number.isFinite(s[key]) ? Math.min(100, Math.max(key === 'opacity' ? 20 : 0, Math.round(s[key]))) : fallback;
    }
    s.upgrades = map(s.upgrades);
    for (const u of D.SHOP_UPGRADES) {
      s.upgrades[u.id] = Math.min(u.costs.length, integer(s.upgrades[u.id] ?? s.upgrades[u.old]));
    }
    s.records = map(s.records);
    for (const id of s.unlockedSuits) {
      const r = s.records[id] = map(s.records[id]);
      for (const k of ['kills','total','wins','score','loop']) r[k] = integer(r[k]);
      r.time = number(r.time);
      const original = Array.isArray(r.points) ? r.points : [];
      r.points = [0,0,0];
      r.points.forEach((_, i) => { r.points[i] = Math.min(remaining(r), 2, integer(original[i])); });
      s.bestScore = Math.max(s.bestScore, r.score);
    }
    return s;
  }

  function purchase(save, id) {
    const def = D.SHOP_UPGRADES.find(u => u.id === id);
    const cost = def && def.costs[save.upgrades[id]];
    if (!cost || cost > save.credits) return false;
    save.credits -= cost;
    save.upgrades[id]++;
    return true;
  }

  // 스테이지 정산, 루프 재개, 패배나 중도 복귀가 겹쳐도 출격당 한 번만 누적.
  function bank(s, save) {
    const r = save.records[s.suit.id];
    save.credits += s.credits - s.paid;
    r.total += s.kills - s.counted;
    s.paid = s.credits;
    s.counted = s.kills;
    save.bestTime = Math.max(save.bestTime, s.time);
    save.bestKills = Math.max(save.bestKills, s.kills);
    save.bestScore = Math.max(save.bestScore, s.score);
    r.time = Math.max(r.time, s.time);
    r.kills = Math.max(r.kills, s.kills);
    r.score = Math.max(r.score, s.score);
    if (s.cleared > 0 && !s.winRecorded) { r.wins++; s.winRecorded = true; }
    r.loop = Math.max(r.loop, s.cleared);
  }
  return { load, bank, purchase, remaining, thresholds, talents };
})(window.IronGame.Data);
