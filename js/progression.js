/* 저장소 I/O는 game.js에서만 한다. 기존 저장 키의 하위 호환 필드는 보존하되 영구 스탯 강화는 사용하지 않는다. */
window.IronGame.Progression = (function (D) {
  'use strict';
  const number = n => Number.isFinite(+n) && +n >= 0 ? +n : 0;
  const integer = n => Math.floor(number(n));
  const map = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};

  function load(raw) {
    const s = map(raw);
    s.version = D.META.version;
    delete s.speech; // Retired narration control in v11.0 saves.
    s.credits = integer(s.credits);
    s.bestTime = number(s.bestTime);
    s.bestKills = integer(s.bestKills);
    s.clearTimes = map(s.clearTimes);
    s.sectorBests = map(s.sectorBests);
    s.operations = map(s.operations);
    s.unlockedSuits = Object.keys(D.SUITS);
    if (!s.unlockedSuits.includes(s.selectedSuit)) s.selectedSuit = D.DEFAULT_SUIT;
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

    const tables=map(s.arcade);
    s.arcade={};
    for(const level of Object.keys(D.DIFFICULTIES)){
      s.arcade[level]=(Array.isArray(tables[level])?tables[level]:[])
        .filter(r=>r && typeof r==='object' && integer(r.score)>0)
        .map(r=>({score:integer(r.score),time:number(r.time),kills:integer(r.kills),bosses:integer(r.bosses),combo:integer(r.combo)}))
        .sort(compare).slice(0,5);
    }
    return s;
  }
  function compare(a,b){return b.score-a.score || b.bosses-a.bosses || b.time-a.time;}
  function record(save,s) {
    if(s.practice || s.recorded || s.mode!=='result')return;
    s.recorded=true;
    if(!s.score)return;
    const table=save.arcade[s.level];
    s.newBest=s.score>(table[0]?.score||0);
    const r={score:s.score,time:s.elapsed,kills:s.kills,bosses:s.cleared,combo:s.bestCombo};
    table.push(r);table.sort(compare);table.splice(5);
    s.place=1+table.indexOf(r);
    save.bestTime=Math.max(s.elapsed,save.bestTime);
    save.bestKills=Math.max(s.kills,save.bestKills);
  }
  return {load,record};
})(window.IronGame.Data);
