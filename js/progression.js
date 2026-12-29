/* 저장소 I/O는 game.js에서만 한다. 기존 저장 키의 하위 호환 필드는 보존하되 영구 스탯 강화는 사용하지 않는다. */
window.IronGame.Progression = (function (D) {
  'use strict';
  const number = n => Number.isFinite(+n) && +n >= 0 ? +n : 0;
  const integer = n => Math.floor(number(n));
  const map = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};

  function load(raw) {
    const s = map(raw);
    s.version = D.META.version;
    s.credits = integer(s.credits);
    s.bestTime = number(s.bestTime);
    s.bestKills = integer(s.bestKills);
    s.bestScore = Math.max(integer(s.bestScore), integer(s.highScore), integer(s.hiScore));
    s.unlockedSuits = Object.keys(D.SUITS);
    if (!s.unlockedSuits.includes(s.selectedSuit)) s.selectedSuit = D.DEFAULT_SUIT;
    s.selectedStage = Number.isInteger(s.selectedStage) && s.selectedStage >= 0 && s.selectedStage < D.CHAPTERS.length
      ? s.selectedStage : D.DEFAULT_STAGE;
    if (!Object.keys(D.DIFFICULTIES).includes(s.difficulty)) s.difficulty = D.DEFAULT_DIFFICULTY;
    s.pace = D.SPEEDS.includes(s.pace) ? s.pace : 1;
    s.muted = s.muted === true;
    s.cutIns = s.cutIns !== false;
    s.reducedEffects = s.reducedEffects === true;
    for (const [key, fallback] of [['music',70],['sfx',85],['opacity',86]]) {
      s[key] = Number.isFinite(s[key]) ? Math.min(100, Math.max(key === 'opacity' ? 20 : 0, Math.round(s[key]))) : fallback;
    }
    const oldUpgrades = map(s.upgrades);
    s.upgrades = {};
    for (const k of Object.keys(oldUpgrades)) s.upgrades[k] = integer(oldUpgrades[k]);
    s.records = map(s.records);
    for (const id of s.unlockedSuits) {
      const r = s.records[id] = map(s.records[id]);
      for (const k of ['kills','total','wins','score','loop']) r[k] = integer(r[k]);
      r.time = number(r.time);
      s.bestScore = Math.max(s.bestScore, r.score);
    }
    return s;
  }

  // 국가 정산, 패배나 중도 복귀가 겹쳐도 출격당 한 번만 누적한다.
  function bank(s, save) {
    if (s.review) return;
    const r = save.records[s.suit.id];
    r.total += s.kills - s.counted;
    s.counted = s.kills;
    save.bestTime = Math.max(save.bestTime, s.time);
    save.bestKills = Math.max(save.bestKills, s.kills);
    save.bestScore = Math.max(save.bestScore, s.score);
    r.time = Math.max(r.time, s.time);
    r.kills = Math.max(r.kills, s.kills);
    r.score = Math.max(r.score, s.score);
    if (s.victory && !s.winRecorded) { r.wins++; s.winRecorded = true; }
  }
  return { load, bank };
})(window.IronGame.Data);
