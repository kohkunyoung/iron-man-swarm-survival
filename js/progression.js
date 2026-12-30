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
    s.clearTimes = map(s.clearTimes);
    s.sectorBests = map(s.sectorBests);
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
      for (const k of ['kills','total','wins','loop']) r[k] = integer(r[k]);
      r.time = number(r.time);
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
    r.time = Math.max(r.time, s.time);
    r.kills = Math.max(r.kills, s.kills);
    if (s.splits?.length) {
      const key=runKey(s.map.code,s.suit.id,s.difficulty.name);
      const best=save.sectorBests[key]=map(save.sectorBests[key]);
      for (const [i,leg] of s.splits.entries()) {
        // Continue and the final settlement can bank the same leg twice.
        if (leg.recorded || leg.cs<=0) continue;
        const prior=integer(best[i]);
        leg.delta=prior?leg.cs-prior:null;
        if (!prior || leg.cs<prior) best[i]=leg.cs;
        leg.recorded=true;
      }
    }
    if (s.victory && !s.winRecorded) {
      r.wins++; s.winRecorded = true;
      const key=runKey(s.map.code,s.suit.id,s.difficulty.name);
      const prior=number(save.clearTimes[key]);
      s.personalBest=s.elapsed>0 && (!prior || s.elapsed<prior);
      if (s.personalBest) save.clearTimes[key]=s.elapsed;
    }
  }
  // The timer advances in simulation seconds, so changing playback speed
  // cannot manufacture a faster record. Legacy survival time stays separate.
  // The full flight includes timed objectives and an orbital detour. Older
  // US times remain in the save, but they were set over a shorter course.
  function runKey(country,id,mode) {
    const key=[country,id,mode].join('/');
    return country==='USA' && id==='kizaru'?key+'/orbit2':key;
  }
  function best(save) {
    const key=runKey(D.CHAPTERS[save.selectedStage].code,save.selectedSuit,D.DIFFICULTIES[save.difficulty].name);
    return number(save.clearTimes[key]);
  }
  return { load, bank, best };
})(window.IronGame.Data);
