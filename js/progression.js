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
    return country==='USA'?key+'/triad1':key;
  }
  function best(save) {
    const key=runKey(D.CHAPTERS[save.selectedStage].code,save.selectedSuit,D.DIFFICULTIES[save.difficulty].name);
    return number(save.clearTimes[key]);
  }
  // Commit at the five clear-air boundaries only. Never serialize bullets,
  // callbacks, decoded art, or half-played cinematics. The stored ledger is
  // per pilot and difficulty, independent of the active routine or dev seek.
  const numeric=['sortie','time','elapsed','power','lives','sp','critSeed','criticals','kills',
    'misses','parts','grazes','hazardCount','dropIndex','formations','uses','midKills',
    'bestChain','continues','volley'];
  const validWitness=new Set(['ito','lin','tower']);
  const slots=['Kyushu','Pacific','Nightfall','Cape','Atlantic'];
  const key=save=>['triad1',save.selectedSuit,save.difficulty].join('/');
  function selectPoint(save,index) {
    const row=save.operations?.[key(save)];
    if(row && history(save).points[index]) row.active=index;
  }
  function history(save) {
    const row=map(save.operations?.[key(save)]);
    const points=slots.map((_,index)=>{
      const f=row.points?.[index];
      if (!f || f.index!==index || !Number.isFinite(f.time) || !Array.isArray(f.splits)
        || !numeric.every(k=>Number.isFinite(f[k]) && f[k]>=0)
        || f.sortie>=12 || f.sp>D.SP_CAP || f.lives>3 || f.power>D.SUITS[save.selectedSuit]?.maxPower
        || f.splits.length!==Math.min(3,index) || !Array.isArray(f.log) ||
        !Array.isArray(f.traces) || !Array.isArray(f.secured) || !Array.isArray(f.defeated) ||
        !Number.isInteger(f.lives) || !Number.isInteger(f.power) || f.power<1) return null;
      return f;
    });
    return {points,active:points[row.active]?row.active:0,complete:row.complete===true};
  }
  function record(s,save) {
    if (s.review || !s.story || save.selectedSuit!==s.suit.id || !save.operations) return false;
    if (!s.victory && (!s.boundary || s.recordedBoundary===s.boundary)) return false;
    const data=history(save);
    if (s.victory) {
      data.complete=true;
      data.active=0;
    } else {
      const index=s.boundary-1;
      if (index>=slots.length || s.lives<0 || s.mode==='result') return false;
      const f={index,rain:s.rain,stage:{...s.stage},defeated:s.defeated.slice(),
        splits:s.splits.map(leg=>({...leg,recorded:true})),traces:s.traces.map(t=>({...t})),
        log:s.story.log.slice(-32),secured:s.story.secured.slice(),
        attempted:s.story.attempted.slice(),relieved:s.story.relieved.slice()};
      for (const k of numeric) f[k]=number(s[k]);
      data.active=index;data.points[index]=f;
      s.recordedBoundary=s.boundary;
    }
    save.operations[key(save)]=data;
    return true;
  }
  function restore(s,f) {
    // Only copy allowlisted values into the live state, including strings
    // that will later appear inside the radio transcript.
    for (const k of numeric) s[k]=k==='elapsed'||k==='time'?number(f[k]):integer(f[k]);
    s.counted=s.kills;s.lives=Math.min(3,s.lives);
    s.power=Math.max(1,Math.min(s.suit.maxPower,s.power));s.sp=Math.min(s.sp,D.SP_CAP);
    s.sortie%=12;s.rain=!!f.rain;s.encounter=Math.min(3,f.index);
    for(const k in s.stage) s.stage[k]=integer(f.stage?.[k]);
    s.splits=f.splits.map(q=>({end:integer(q?.end),misses:integer(q?.misses),hits:integer(q?.hits),
      cs:integer(q?.cs),delta:Number.isFinite(q?.delta)?q.delta:null,recorded:true}));
    s.traces=f.traces.slice(0,5).map(r=>({id:String(r?.id),score:integer(r?.score),goal:integer(r?.goal),reward:integer(r?.reward)}));
    s.defeated=f.defeated.filter(id=>s.map.bosses.includes(id));
    s.story.log=f.log.filter(row=>Array.isArray(row) && row.length===2 &&
      row.every(t=>typeof t==='string' && t.length<160 && !/[<>]/.test(t))).slice(-32)
      .map(([from,line])=>[from,window.IronGame.Crisis.restoreLine(line)]);
    s.story.relieved=(Array.isArray(f.relieved)?f.relieved:[]).filter(id=>D.BOSSES[id]);
    for(const k of ['attempted','secured']) {
      s.story[k]=[...new Set(Array.isArray(f[k])?f[k].filter(v=>validWitness.has(v)):[])];
    }
    s.boundary=s.recordedBoundary=f.index+1;
  }
  return { load, bank, best, slots, history, selectPoint, record, restore };
})(window.IronGame.Data);
