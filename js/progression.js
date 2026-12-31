/* 저장소 I/O는 game.js에서만 한다. 기존 저장 키의 하위 호환 필드는 보존하되 영구 스탯 강화는 사용하지 않는다. */
window.IronGame.Progression = (function (D) {
  'use strict';
  const number = n => Number.isFinite(+n) && +n >= 0 ? +n : 0;
  const integer = n => Math.floor(number(n));
  const map = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};

  // Retired clears share the preceding boss's new destination.
  const retired=[['link_foxhound','usa_ford'],['link_hornet','usa_raptor_mid'],
    ['usa_fury','usa_raider'],['usa_x37b','iss'],['link_rafale','iss']];
  function load(raw) {
    const s = map(raw);
    const oldFinal=window.IronGame.Portable.newer('12.9.3',s.version);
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

    const tables=map(s.arcade),slots=map(s.checkpoints);
    s.checkpoints={};
    s.arcade={};
    for(const level of Object.keys(D.DIFFICULTIES)){
      const points=s.checkpoints[level]={};
      const saved=map(slots[level]);
      for(const [id,p] of Object.entries(saved)){
        if(p?.after===id && destination(p))points[id]=snapshot(p);
      }
      // Prefer the latest lap, then the farther original clear on that lap.
      for(const [id,previous] of retired){
        const legacy=saved[id];
        if(legacy?.after!==id)continue;
        const next=snapshot({...legacy,after:previous});
        if(destination(next) && (!points[previous] || next.loop>=points[previous].loop))
          points[previous]=next;
      }
      // Before 12.9.3 Trident came first. A lone Trident clear must
      // still lead to the unplayed F-47, not directly to Air Force One.
      if(oldFinal){
        const {trident,usa_f47:jet}=points;
        if(trident && (!jet || trident.loop>jet.loop)){
          if(!points.link_su57 || points.link_su57.loop<=trident.loop)
            points.link_su57={...trident,after:'link_su57'};
          delete points.trident;
        }
        if(jet && (!trident || jet.loop>=trident.loop)){
          points.trident={...jet,after:'trident'};
          if(trident && jet.loop===trident.loop)points.usa_f47={...trident,after:'usa_f47'};
        }
      }
      s.arcade[level]=(Array.isArray(tables[level])?tables[level]:[])
        .filter(r=>r && typeof r==='object' && integer(r.score)>0)
        .map(r=>({score:integer(r.score),time:number(r.time),kills:integer(r.kills),bosses:integer(r.bosses),combo:integer(r.combo)}))
        .sort(compare).slice(0,5);
    }
    return s;
  }
  // Key by defeated hull so a reordered rail never restores an unrelated wave.
  function destination(p) {
    if(!p || !Number.isSafeInteger(p.loop) || p.loop<1 || p.loop>=Number.MAX_SAFE_INTEGER ||
       !Number.isInteger(p.sortie) || p.sortie<0 || p.sortie>=12 ||
       !Number.isInteger(p.power) || p.power<1 || p.power>D.SUITS[D.DEFAULT_SUIT].maxPower ||
       !Number.isInteger(p.sp) || p.sp<0 || p.sp>D.SP_CAP)return null;
    const rounds=window.IronGame.Director.rounds;
    const i=rounds.findIndex(r=>r.id===p.after);
    if(i<0)return null;
    const index=(i+1)%rounds.length,lap=index===0?1:0;
    return {index,loop:p.loop+lap,sortie:(p.sortie+lap)%12};
  }
  function snapshot({after,loop,sortie,power,sp}) {return {after,loop,sortie,power,sp};}
  function checkpoint(save,s) {
    const point=s.checkpointPending;
    s.checkpointPending=null;
    if(s.practice || !destination(point))return false;
    s.lastCheckpoint=point;
    const slots=save.checkpoints[s.level];
    if(slots[point.after]?.loop>point.loop)return false;
    slots[point.after]=point;
    return true;
  }
  function unlocked(save) {
    const points=Object.values(save.checkpoints[save.difficulty]);
    return points.sort((a,b)=>{
      const x=destination(a),y=destination(b);
      return y.loop-x.loop || y.index-x.index;
    });
  }
  function compare(a,b){return b.score-a.score || b.bosses-a.bosses || b.time-a.time;}
  function record(save,s) {
    if(s.practice || s.continued || s.recorded || s.mode!=='result')return;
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
  return {load,record,destination,checkpoint,unlocked};
})(window.IronGame.Data);
