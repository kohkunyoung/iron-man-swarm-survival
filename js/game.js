'use strict';
window.IronGame.Game=(function({Data:D,Progression:P,Combat:C,Director,Score,Abilities,Tactics:T,Audio:A,Stages,Renderer}){
  const dom={},keys=new Set(),levels=Object.keys(D.DIFFICULTIES),rounds=Director.rounds;
  const editing=window.location?.search==='?edit=1';
  const saveKey=D.CONFIG.saveKey+(editing?'_edit':'');
  let s={mode:'lobby'},save,blocked=false,drag=null,last=null,ready=0,training=0,loader,buttons;
  function cacheDomElements(){
    var ids = {
      loading: 'loading',
      loadTitle: 'load-title',
      loadStatus: 'load-status',
      loadPercent: 'load-percent',
      loadBar: 'load-bar',
      btnLoadBack: 'btn-load-back',
      btnLoadRetry: 'btn-load-retry',
      lobby: 'lobby',
      sound: 'sound',
      setup: 'setup',
      scores: 'scores',
      record: 'record',
      prev: 'prev',
      level: 'level',
      next: 'next',
      launch: 'launch',
      continue: 'continue',
      savedWave: 'saved-wave',
      checkpoints: 'checkpoints',
      checkpoint: 'checkpoint',
      clearedHull: 'cleared-hull',
      loadout: 'loadout',
      deploy: 'deploy',
      restartPoint: 'restart-point',
      waves: 'waves',
      waveDrill: 'wave-drill',
      waveChart: 'wave-chart',
      waveArea: 'wave-area',
      waveSpan: 'wave-span',
      wavePrev: 'wave-prev',
      waveSelect: 'wave-select',
      waveNext: 'wave-next',
      waveIntel: 'wave-intel',
      wavePower: 'wave-power',
      waveSp: 'wave-sp',
      waveSeed: 'wave-seed',
      waveRoll: 'wave-roll',
      waveRules: 'wave-rules',
      waveStart: 'wave-start',
      waveActions: 'wave-actions',
      waveEdit: 'wave-edit',
      waveNew: 'wave-new',
      waveAdvance: 'wave-advance',
      practice: 'practice',
      guide: 'guide',
      dev: 'dev',
      review: 'review',
      branches: 'branches',
      encounter: 'encounter',
      segments: 'segments',
      single: 'single',
      pace: 'pace',
      watch: 'watch',
      jump: 'jump',
      attack: 'attack',
      reviewDeck: 'review-deck',
      reviewPosition: 'review-position',
      reviewAction: 'review-action',
      reviewPrev: 'review-prev',
      reviewReplay: 'review-replay',
      reviewNext: 'review-next',
      reviewSpeed: 'review-speed',
      flightDeck: 'flight-deck',
      scoreLabel: 'score-label',
      field: 'field',
      score: 'score',
      bestBox: 'best-box',
      bestLabel: 'best-label',
      best: 'best',
      clock: 'clock',
      pause: 'pause',
      wave: 'wave',
      rail: 'rail',
      bossHp: 'boss-hp',
      bossName: 'boss-name',
      hpTrail: 'hp-trail',
      hpFill: 'hp-fill',
      hpValue: 'hp-value',
      combo: 'combo',
      gameCanvas: 'game-canvas',
      scan: 'scan',
      bonus: 'bonus',
      sp: 'sp',
      meter: 'meter',
      power: 'power',
      hearts: 'hearts',
      q: 'q',
      w: 'w',
      e: 'e',
      r: 'r',
      sheet: 'sheet',
      heading: 'heading',
      drill: 'drill',
      before: 'before',
      target: 'target',
      armament: 'armament',
      after: 'after',
      ordinal: 'ordinal',
      opponent: 'opponent',
      train: 'train',
      settings: 'settings',
      music: 'music',
      sfx: 'sfx',
      opacity: 'opacity',
      intros: 'intros',
      reduced: 'reduced',
      version: 'version',
      manual: 'manual',
      ranking: 'ranking',
      stats: 'stats',
      resume: 'resume',
      retry: 'retry',
      end: 'end',
      close: 'close',
      saveNotice: 'save-notice'
    };
    for (var k in ids) dom[k]=document.getElementById(ids[k]);
    buttons=[dom.q,dom.w,dom.e,dom.r];
    buttons.forEach(btn=>btn.querySelector('image').setAttribute('href',Stages.paths.skillArt));
  }
  function load(){
    let raw;
    try{
      raw=JSON.parse(window.localStorage.getItem(saveKey)||'{}');
      if(!raw || typeof raw!=='object'||Array.isArray(raw))blocked=true;
    } catch {blocked=true;}
    save=P.load(raw);
    dom.saveNotice.hidden=!blocked;
    A.levels(save.music,save.sfx);A.setMuted(save.muted);
  }
  function persist(){
    if(!blocked)try{window.localStorage.setItem(saveKey,JSON.stringify(save));}
    catch{blocked=true;dom.saveNotice.hidden=false;}
  }
  const fmt=n=>String(n).padStart(8,'0');
  const set=(el,value)=>{if(el.textContent!==String(value))el.textContent=value;};
  const best=()=>save.arcade[save.difficulty][0]?.score||0;
  function choose(delta=0){
    const i=(levels.indexOf(save.difficulty)+delta+levels.length)%levels.length;
    save.difficulty=levels[i];
    set(dom.level,D.DIFFICULTIES[levels[i]].name);
    dom.level.style.color=['#a3f6ff','#ffca5b','#ff8396'][i];
    set(dom.record,fmt(best()));
    const farthest=P.unlocked(save)[0];
    dom.continue.hidden=!farthest;
    if(farthest)set(dom.savedWave,waveLabel(P.destination(farthest)));
    if(delta){A.scroll();persist();}
  }
  function waveLabel({loop,index}){
    return 'L'+loop+'  •  '+String(index+1).padStart(2,'0')+'/'+rounds.length;
  }
  function selectedPoint(){return save.checkpoints[save.difficulty][dom.checkpoint.value];}
  function previewPoint(){
    const point=selectedPoint(),def=D.BOSSES[point.after];
    dom.clearedHull.src=Stages.paths[def.railgun?'k3Preview':def.id==='usa_fury'?def.id:def.hull];
    dom.loadout.replaceChildren(table([
      [D.DIFFICULTIES[save.difficulty].name,waveLabel(P.destination(point))],
      ['Loadout','P '+point.power+'  /  '+point.sp+' SP']
    ]));
  }
  function sound(){
    dom.sound.classList.toggle('quiet',save.muted);
    dom.sound.setAttribute('aria-label',save.muted?'Unmute':'Mute');
  }
  function table(rows) {
    const item=document.createElement('div');
    for(const [a,b] of rows){
      const row=document.createElement('div');
      row.className='row';
      const label=document.createElement('span'),value=document.createElement('b');
      label.textContent=a;value.textContent=b;
      row.append(label,value);item.append(row);
    }
    return item;
  }
  function sheet(title,pane){
    dom.sheet.hidden=!title;
    dom.lobby.inert=dom.field.inert=!!title;
    for(const el of [dom.settings,dom.manual,dom.ranking,dom.checkpoints,dom.drill,dom.waveDrill,dom.review,dom.stats])el.hidden=el!==pane;
    const result=s.mode==='result',paused=s.mode==='paused';
    dom.jump.hidden=true;
    dom.end.hidden=dom.resume.hidden=!paused;
    dom.waveActions.hidden=!(s.waveDrill && (result || paused));
    dom.retry.hidden=!result && !(paused && s.waveDrill);
    dom.restartPoint.hidden=!(result && !s.practice && s.lastCheckpoint);
    if(!dom.restartPoint.hidden)set(dom.restartPoint,'CONTINUE  •  '+waveLabel(P.destination(s.lastCheckpoint)));
    dom.close.hidden=paused;
    set(dom.close,result?'MAIN MENU':'BACK');
    set(dom.heading,title||'');
    if(title)dom.sheet.querySelector('.box').scrollTop=0;
    if(pane===dom.manual)dom.manual.scrollTop=0;
  }
  function menu(){
    loader?.abort();loader=null;
    ready=0;keys.clear();drag=null;
    s={mode:'lobby'};
    A.stopBgm();A.title(true);
    sheet();choose();sound();
    dom.loading.hidden=dom.field.hidden=true;dom.lobby.hidden=false;
    const poster=Stages.paths[['titleC','titleA','titleB','title'][Math.abs(save.sortie|0)%4]];
    for(const img of document.querySelectorAll('.panorama,.poster'))img.src=poster;
    applyUpdate();
  }
  function select(delta){
    if(delta)A.scroll();
    training=(training+delta+rounds.length)%rounds.length;
    const def=D.BOSSES[rounds[training].id];
    dom.target.src=Stages.paths[def.railgun?'k3Preview':def.id==='usa_fury'?def.id:def.hull];
    set(dom.armament,D.EQUIPMENT[def.id]);
    set(dom.ordinal,'BOSS '+String(training+1).padStart(2,'0')+' / '+rounds.length);
    set(dom.opponent,def.fusion?'TRIAD → TRIDENT':def.name);
  }
  const waveNo=i=>String(i+1).padStart(2,'0');
  const waveName=id=>callSigns[id]||({link_maya:'JS MAYA',usa_x37b:'X-37B',link_rafale:'RAFALE',
    trident:'TRIAD',usa_f47:'F-47'})[id]||D.BOSSES[id].name;
  function freshSeed(previous){
    const n=Math.floor(Math.random()*900000)+100000;
    return n===Number(previous)?(n===999999?100000:n+1):n;
  }
  function wavePreview(){
    const i=Number(dom.waveSelect.value),r=rounds[i],orbital=r.sky==='orbit';
    const seed=Number(dom.waveSeed.value);
    dom.waveStart.disabled=dom.waveSeed.value==='';
    const sector=D.FLEETS.find(m=>m.code==='USA').sectors[r.zone];
    const route=C.usRoute(seed%12,r.zone,sector,false,r.sky==='sky');
    const atSea=r.zone===1 && rounds[i-1]?.zone===1;
    const chart=orbital?'usa_terminator':atSea?'usa_ocean':
      ['usa_nighthawk','usa_raider'].includes(r.id)?'usa_estuary':route.chart;
    if(dom.waveChart.dataset.chart!==chart){
      dom.waveChart.dataset.chart=chart;
      dom.waveChart.src=Stages.paths[chart];
    }
    set(dom.waveArea,orbital?'LOW EARTH ORBIT':r.sky?'SUNRISE':branches[r.zone]);
    set(dom.waveSpan,r.span+' SEC');
    const types={strafe:'Strafing runs',column:'Armor',wing:'Wings',sweep:'Fighter sweep',heavy:'Heavy units',
      ships:'Warships',subs:'Submarines',airWing:'Carrier jets',screen:'Escorts',hook:'Hook turns',
      split:'Split flights',pincer:'Pincers',stealth:'Stealth jets',drones:'Drones',hazard:'Air support'};
    const priority=['stealth','subs','airWing','column','drones','ships','pincer','strafe','split','hook','sweep','wing','heavy','hazard','screen'];
    set(dom.waveIntel,orbital?'Satellite links · Tugs · CubeSats':
      priority.filter(k=>r.cards.includes(k)).slice(0,3).map(k=>types[k]).join(' · '));
    set(dom.waveRules,D.DIFFICULTIES[save.difficulty].name+' · 3 lives · Unranked');
  }
  function chooseWave(i,config=null){
    dom.waveSelect.value=String(i);
    dom.wavePower.value=String(config?.power??Math.min(i+1,D.SUITS[D.DEFAULT_SUIT].maxPower));
    dom.waveSp.value=String(config?.sp??20);
    dom.waveSeed.value=String(config?.seed??freshSeed());
    wavePreview();
    sheet('WAVE DRILL',dom.waveDrill);
  }
  function flyWave(i,config){
    return launch(i,null,null,config);
  }
  function repeatWave(shuffle=false,next=false){
    const i=s.round+Number(next);
    return flyWave(i,{...s.waveDrill,seed:shuffle||next?freshSeed(s.seed):s.seed});
  }
  function waveControls(){
    rounds.forEach((r,i)=>{
      const opt=document.createElement('option');
      opt.value=String(i);opt.textContent=waveNo(i)+' · Before '+waveName(r.id);
      dom.waveSelect.append(opt);
    });
    for(let i=1;i<=D.SUITS[D.DEFAULT_SUIT].maxPower;i++){
      const opt=document.createElement('option');opt.value=String(i);opt.textContent='P '+i;
      dom.wavePower.append(opt);
    }
    dom.waves.onclick=()=>{autoPower=true;chooseWave(Number(dom.waveSelect.value)||0);};
    let autoPower=true;
    dom.wavePower.onchange=()=>{autoPower=false;};
    function change(delta){
      A.scroll();
      const i=(Number(dom.waveSelect.value)+delta+rounds.length)%rounds.length;
      dom.waveSelect.value=String(i);
      if(autoPower)dom.wavePower.value=String(Math.min(i+1,D.SUITS[D.DEFAULT_SUIT].maxPower));
      wavePreview();
    }
    dom.waveSelect.onchange=()=>change(0);
    dom.wavePrev.onclick=()=>change(-1);dom.waveNext.onclick=()=>change(1);
    dom.waveSeed.oninput=()=>{
      dom.waveSeed.value=dom.waveSeed.value.replace(/[^0-9]/g,'').slice(0,6);
      wavePreview();
    };
    dom.waveRoll.onclick=()=>{dom.waveSeed.value=String(freshSeed(dom.waveSeed.value));A.scroll();wavePreview();};
    dom.waveStart.onclick=()=>flyWave(Number(dom.waveSelect.value),{
      power:Number(dom.wavePower.value),sp:Number(dom.waveSp.value),
      seed:Number(dom.waveSeed.value)
    });
    dom.waveEdit.onclick=()=>{
      const {round,waveDrill}=s;
      menu();chooseWave(round,waveDrill);
    };
    dom.waveNew.onclick=()=>repeatWave(true);
    dom.waveAdvance.onclick=()=>repeatWave(false,true);
  }
  function waveReport(){
    const hits=s.waveHits.map(t=>t.toFixed(1)+'s').join(' · ');
    dom.waveAdvance.disabled=s.round===rounds.length-1;
    set(dom.retry,'RETRY WAVE');
    set(dom.end,'EXIT DRILL');
    dom.stats.replaceChildren(table([
      ['Wave '+waveNo(s.round),waveName(s.waveSeed)],
      [s.difficulty.name,'P '+s.waveDrill.power+' · '+s.waveDrill.sp+' SP'],
      ['Seed',s.seed],['Time',D.clock(s.elapsed,true)],
      ['Kills / Spawned',s.kills+' / '+s.stage.spawned],
      ['Hit times',hits||'No hits'],['Grazes',s.grazes],['Score',fmt(s.score)]
    ]));
  }
  const branches=['ARMY','NAVY','AIR FORCE','FINAL'];
  const moveTitle=key=>(s.boss && !s.boss.trio && D.attackName(s.boss.def,key) || key).replace(/([a-z])([A-Z])/g,'$1 $2').toUpperCase();
  let startStop=0,pace=D.REVIEW_DEFAULT;
  function pickStop(stop){
    startStop=stop;
    const index=Math.floor(stop/2),zone=rounds[index].zone;
    [...dom.branches.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===zone)));
    [...dom.segments.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===stop%2)));
    dom.encounter.value=index;
    set(dom.pace,pace+'×');
  }
  function cycleSpeed(){
    const speeds=D.REVIEW_SPEEDS;
    pace=speeds[(speeds.indexOf(pace)+1)%speeds.length];
    set(dom.pace,pace+'×');
    if(s.review && s.mode==='playing'){
      s.pace=pace;
      if(!ready && ['approach','flyby','down','salvage'].includes(s.phase)){
        A.stopBgm();restartAudio();
      }
      reviewHud();
    }
  }
  function watch(stop){
    if(loader || suspended)return;
    pickStop(stop);
    launch(null,{stop,pace,single:dom.single.checked});
  }
  function reviewControls(){
    dom.dev.onclick=()=>{pickStop(startStop);sheet('DEV MODE',dom.review);};
    branches.forEach((name,zone)=>{
      const button=document.createElement('button');
      button.textContent=name;
      button.onclick=()=>pickStop(2*rounds.findIndex(r=>r.zone===zone)+startStop%2);
      dom.branches.append(button);
    });
    rounds.forEach((r,i)=>{
      const option=document.createElement('option');
      option.textContent=String(i+1).padStart(2,'0')+' · '+(r.id==='trident'?'TRIAD → TRIDENT':D.BOSSES[r.id].name);
      option.value=i;
      dom.encounter.append(option);
    });
    dom.encounter.onchange=()=>pickStop(2*Number(dom.encounter.value)+startStop%2);
    [...dom.segments.children].forEach((b,i)=>b.onclick=()=>pickStop(startStop-startStop%2+i));
    dom.pace.onclick=dom.reviewSpeed.onclick=cycleSpeed;
    dom.watch.onclick=()=>watch(startStop);
    dom.reviewPrev.onclick=()=>watch(C.reviewStop(s)-1);
    dom.reviewReplay.onclick=()=>watch(C.reviewStop(s));
    dom.reviewNext.onclick=()=>watch(C.reviewStop(s)+1);
    dom.attack.onchange=()=>{
      if(dom.attack.value!=='' && C.seekAttack(s,Number(dom.attack.value)))resume();
    };
  }
  function reviewHud(){
    const b=s.boss,stop=C.reviewStop(s);
    const name=D.BOSSES[s.waveSeed].name;
    readout(dom.score,String(s.round+1).padStart(2,'0')+' / '+rounds.length);
    readout(dom.best,b?b.round+' / '+b.program.length:'–');
    set(dom.wave,branches[s.encounter]);
    set(dom.combo,'DEV MODE');
    set(dom.reviewPosition,b?.trio?'TRIAD':name);
    const entering=s.phase==='approach'||s.phase==='flyby';
    set(dom.reviewAction,b?moveTitle(b.attack||b.pursuit?.phase||'Ready'):s.phase==='wave'?'WAVE':entering?'INTRO':'FINISH');
    set(dom.reviewSpeed,s.pace+'×');
    dom.reviewPrev.disabled=stop===0;
    dom.reviewNext.disabled=stop===2*rounds.length-1;
    const progress=s.phase==='wave' ? .5*Math.min(1,s.clock/s.waveLength) :
      b?.trio ? .5+.2*b.round/b.program.length :
      b ? 1-(b.def.fusion ? .3 : .5)*(1-b.round/b.program.length) :
      s.arrival?.donors?.length ? .7 : entering ? .5 : 1;
    fill(dom.rail,(s.round+progress)/rounds.length);
    dom.bonus.hidden=true;
  }
  async function launch(practice=null,review=null,checkpoint=null,waveDrill=null){
    if(loader||suspended)return;
    A.unlock();A.title(false);A.stopBgm();sheet();
    dom.lobby.hidden=dom.field.hidden=true;
    s={mode:'loading'};
    const job=loader=new AbortController();
    dom.loading.hidden=false;dom.btnLoadBack.hidden=false;dom.btnLoadRetry.hidden=true;
    set(dom.loadTitle,waveDrill?'WAVE DRILL':review?'DEV MODE':'LAUNCH');set(dom.loadStatus,'Loading flight systems');
    const dest=P.destination(checkpoint);
    const map=D.FLEETS.find(m=>m.code==='USA'),r=rounds[review?Math.floor(review.stop/2):practice??dest?.index??0];
    const chart=C.usRoute(dest?.sortie??(waveDrill?.seed??Math.abs(save.sortie|0))%12,r.zone,map.sectors[r.zone],false,r.sky==='sky').chart;
    try{
      await Stages.preload(map,r.zone,chart,D.DEFAULT_SUIT,r.id,job.signal,(n,total)=>{
        dom.loadBar.value=Math.round(n/total*100);
        set(dom.loadPercent,dom.loadBar.value+'%');
      });
    }catch(err){
      if(job.signal.aborted)return;
      loader=null;set(dom.loadStatus,'Art unavailable. Check your files.');
      dom.btnLoadRetry.hidden=false;dom.btnLoadRetry.onclick=()=>launch(practice,review,checkpoint,waveDrill);
      return;
    }
    if(job.signal.aborted)return;
    loader=null;ready=0;keys.clear();last=null;drag=null;
    // Resolve the playfield before placing the player or creating drill attack anchors.
    dom.flightDeck.hidden=!!review;dom.reviewDeck.hidden=!review;
    set(dom.scoreLabel,review?'ENCOUNTER':'SCORE');
    set(dom.bestLabel,review?'ATTACK':dest?'CONTINUE':practice===null?'BEST':'DRILL');
    dom.field.hidden=false;
    Renderer.resize(dom.gameCanvas);
    s=C.start(save,{practice,review,checkpoint,waveDrill});
    dom.rail.style.setProperty('--unit',waveDrill?'100%':100/rounds.length+'%');
    if(waveDrill)set(dom.bestLabel,'KILLS');
    if(!s.practice && !s.continued){save.sortie=((Math.abs(save.sortie|0)%12)+1)%12;persist();}
    dom.loading.hidden=true;
    restartAudio();hud();Renderer.renderGame(s);
    if(document.hidden)pause();
  }
  function pause(){
    if(s.mode!=='playing')return;
    s.mode='paused';A.stopBgm();keys.clear();drag=null;
    sheet('PAUSED',dom.stats);
    if(s.waveDrill)return waveReport();
    if(s.review){
      dom.stats.replaceChildren(table([['DEV MODE',s.pace+'×'],['Encounter',D.BOSSES[s.waveSeed].name]]));
      set(dom.end,'EXIT DEV MODE');
      if(s.boss && !s.boss.dead){
        dom.jump.hidden=false;
        dom.attack.replaceChildren(new Option('Choose an attack…',''));
        s.boss.program.forEach((move,i)=>dom.attack.add(new Option((i+1)+' · '+moveTitle(move),i)));
      }
      return;
    }
    dom.stats.replaceChildren(table([['Flight',s.practice?'BOSS DRILL':s.continued?'CONTINUE · Unranked':s.difficulty.name],
      ['Score',fmt(s.score)],['Time',D.clock(s.elapsed)],['Bosses',s.cleared],['Best chain',s.bestCombo]]));
    set(dom.end,s.practice?'EXIT DRILL':'END RUN');
  }
  function resume(){
    if(s.mode!=='paused')return;
    ready=1;last=null;s.mode='playing';sheet();
  }
  function restartAudio(){
    A.startBgm();
    if(s.boss?.def.id==='usa_apache'&&!s.boss.dead)A.rotor(true);
    if(s.phase==='approach' && s.waveSeed!=='usa_af1')A.approach(s.waveSeed,s.clock,s.entryRate*s.pace);
    if(s.phase==='flyby')A.flyby(s.clock,s.entryRate*s.pace);
    if(s.wreck)A.defeat(s.wreck.boss.def.id,s.wreck.age,s.pace);
    if(s.falling && (!s.falling.def.joint || s.falling.def.sinking))A.defeat(s.falling.def.id,s.clock,s.pace);
  }
  function result(retired=false){
    A.stopBgm();keys.clear();drag=null;s.mode='result';
    if(s.review){
      sheet('REVIEW COMPLETE',dom.stats);
      dom.stats.replaceChildren(table([['Mode','DEV MODE'],['Bosses',s.cleared],['Time',D.clock(s.elapsed)],['High scores','Unranked']]));
      set(dom.retry,'REPLAY');
      return;
    }
    if(s.waveDrill){
      sheet(s.victory?'WAVE CLEAR':'WAVE OVER',dom.stats);
      return waveReport();
    }
    set(dom.retry,s.continued?'START OVER':'RETRY');
    P.record(save,s);if(!s.practice)persist();
    if(s.newBest)A.rankUp(9);
    sheet(s.defeat==='escaped'?'SR-71 ESCAPED':s.defeat==='nuclear'?'NUCLEAR STRIKE':s.practice?(s.victory?'DRILL CLEAR':'DRILL OVER'):s.newBest?'NEW RECORD':retired?'RUN ENDED':'GAME OVER',dom.stats);
    const points=document.createElement('h3');
    points.textContent=fmt(s.score);
    const record=s.continued?'CONTINUE · Unranked':s.practice?'Unranked':s.difficulty.name+(s.place?'  #'+s.place:'');
    dom.stats.replaceChildren(points,table([['Flight',record],['Time',D.clock(s.elapsed,true)],['Bosses',s.cleared],['Kills',s.kills],['Grazes',s.grazes],['Best chain',s.bestCombo]]));
  }
  // Track only actual hull damage. Weapon HP and scripted drill timing
  // must never subtract from the bar. Sample the delayed trail on game time.
  const callSigns={link_su57:"Su-57",iss:"ISS",kor_k3:'K3',usa_apache:'APACHE',usa_abrams:'ABRAMS',usa_sub:'VIRGINIA',
    link_j20:'J-20',usa_ford:'USS FORD',link_foxhound:'MiG-31',usa_raptor_mid:'F-22A',
    link_hornet:'CF-18',usa_blackbird:'SR-71',usa_nighthawk:'F-117',usa_raider:'B-21',
    usa_fury:'YFQ-44A',usa_af1:'AF ONE'};
  let tracked=null,trail=1,trailTime=0;
  function bossMeter(){
    const b=s.boss,box=dom.bossHp;
    if(!b || b.dead || s.strike || (b.pursuit && b.pursuit.phase!=='chase') || s.phase!=='boss'){
      if(tracked){tracked=null;box.hidden=true;dom.wave.hidden=false;}
      return;
    }
    const core=b.trio?b:b.parts[3],hp=T.clamp(core.hp/core.max,0,1);
    if(b!==tracked){
      tracked=b;trail=1;trailTime=b.elapsed;
      set(dom.bossName,b.trio?'TRIAD':callSigns[b.def.id]||b.def.name.toUpperCase());
      box.classList.toggle('triad',!!b.trio);
      box.setAttribute('aria-label',b.trio?'Combined interceptor HP':b.def.name+' hull HP');
      box.hidden=false;dom.wave.hidden=true;
    }
    if(b.def.railgun && b.siegeMode)set(dom.bossName,'K3 II');
    const dt=Math.max(0,b.elapsed-trailTime);
    trailTime=b.elapsed;
    trail=hp+Math.max(0,trail-hp)*Math.exp(-dt*4.3);
    fill(dom.hpFill,hp);fill(dom.hpTrail,trail);
    const pct=hp>0 && hp<1?T.clamp(Math.ceil(hp*100-1e-8),1,99):hp*100;
    if(box.getAttribute('aria-valuenow')!==String(pct))box.setAttribute('aria-valuenow',pct);
    set(dom.hpValue,pct+'%');
    box.classList.toggle('exposed',!!b.exposed);
    box.classList.toggle('critical',hp<=.2);
    box.classList.toggle('rage',!!b.rage);
  }
  function readout(el,value){
    if(el.textContent===value)return;
    el.classList.toggle('compact',value.length>8 || value==='UNRANKED');
    set(el,value);
  }
  function hud(){
    window.IronGame.Radar.hud(s,dom.scan);
    bossMeter();
    set(dom.clock,D.clock(s.elapsed));
    if(s.review)return reviewHud();
    readout(dom.score,fmt(s.score));
    readout(dom.best,s.waveDrill?s.kills+' / '+s.stage.spawned:s.practice||s.continued?'UNRANKED':fmt(Math.max(best(),s.score)));
    set(dom.wave,s.waveDrill?'WAVE '+waveNo(s.round)+' · '+Math.max(0,Math.ceil(s.waveLength-s.clock))+'s':s.savedUntil>s.elapsed?'CHECKPOINT':waveLabel({loop:s.loop,index:s.round}));
    const progress=s.phase==='wave'?.5*Math.min(1,s.clock/s.waveLength):
      s.boss?.trio ? .7-.2*s.boss.hp/s.boss.max :
      s.arrival?.donors ? .7 :
      s.boss?.parts?.length?1-(s.boss.def.fusion ? .3 : .5)*Math.max(0,s.boss.parts[3].hp/s.boss.parts[3].max):
      s.phase==='down'||s.phase==='salvage'?1:.5;
    fill(dom.rail,s.waveDrill?Math.min(1,s.clock/s.waveLength):(s.round+progress)/rounds.length);
    set(dom.combo,s.combo+' ×'+s.mult);fill(dom.combo,s.remain/Score.windowTime);
    set(dom.power,s.power===s.suit.maxPower?'P MAX':'P '+s.power);
    set(dom.sp,String(s.sp).padStart(3,'0'));fill(dom.meter,s.sp/D.SP_CAP);
    if(dom.hearts.getAttribute('data-lives')!==String(s.lives)){
      dom.hearts.setAttribute('data-lives',s.lives);
      dom.hearts.setAttribute('aria-label',s.lives+' of 3 lives remaining');
    }
    buttons.forEach((btn,i)=>{
      const value=String(!!ready||!Abilities.ready(s,i));
      if(btn.getAttribute('aria-disabled')!==value)btn.setAttribute('aria-disabled',value);
    });
    const cooldown=Math.ceil(s.cooldown);
    dom.r.classList.toggle('cooling',cooldown>0);
    fill(dom.r,1-s.cooldown/Abilities.ULT_COOLDOWN);
    set(dom.r.querySelector('span'),cooldown>0?cooldown+'s':D.actions(s.suit).at(-1).cost);
    dom.q.classList.toggle('charged',!!s.reflected);
    dom.bonus.hidden=!s.payout;
    dom.bonus.style.bottom=s.player.y>D.HEIGHT*.76 && !D.reversed(s)?'28%':'10%';
    if(s.payout){
      set(dom.bonus,s.payout.title+'   +'+s.payout.value.toLocaleString('en-US'));
      dom.bonus.style.opacity=Math.min(1,s.payout.life*4);
    }
  }
  function fill(el,fraction){
    const v=(100*T.clamp(fraction,0,1)).toFixed(1)+'%';
    if(el.style.getPropertyValue('--fill')!==v)el.style.setProperty('--fill',v);
  }
  function cast(i){
    if(!ready && s.mode==='playing' && Abilities.use(s,i))hud();
  }
  function direction(){
    const key=(a,b)=>Number(keys.has(a)||keys.has(b));
    return {x:key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),y:key('ArrowDown','KeyS')-Number(keys.has('ArrowUp')),
      precision:key('ShiftLeft','ShiftRight')};
  }
  function controls(){
    document.addEventListener('pointerdown',()=>A.unlock(),true);
    document.addEventListener('click',e=>{
      if(e.target.closest('button:not(.tech)'))A.playUiClick();
    },true);
    document.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&e.target.matches('button'))A.hover();});
    reviewControls();waveControls();
    dom.setup.onclick=()=>sheet('SETTINGS',dom.settings);
    dom.guide.onclick=()=>sheet('HOW TO PLAY',dom.manual);
    dom.scores.onclick=()=>{
      const scores=save.arcade[save.difficulty];
      const label=document.createElement('h3');label.textContent=save.difficulty.toUpperCase();
      dom.ranking.replaceChildren(label,table(Array.from({length:5},(_,i)=>{
        const r=scores[i];
        return ['0'+(i+1)+'    '+(r?D.clock(r.time):''),r?fmt(r.score):'–'];
      })));
      sheet('HIGH SCORES',dom.ranking);
    };
    dom.sound.onclick=()=>{save.muted=!save.muted;A.setMuted(save.muted);sound();persist();};
    dom.prev.onclick=()=>choose(-1);dom.next.onclick=()=>choose(1);
    for(const [id,key] of Object.entries({music:'music',sfx:'sfx',opacity:'opacity',intros:'cutIns',reduced:'reducedEffects'})){
      const input=dom[id],toggle=input.type==='checkbox';
      if(toggle)input.checked=save[key];else input.value=save[key];
      input.oninput=()=>{
        save[key]=toggle?input.checked:+input.value;
        A.levels(save.music,save.sfx);persist();
      };
    }
    dom.practice.onclick=()=>{select(0);sheet('BOSS DRILL',dom.drill);};
    dom.before.onclick=()=>select(-1);dom.after.onclick=()=>select(1);
    dom.train.onclick=()=>launch(training);
    dom.launch.onclick=()=>launch();
    dom.continue.onclick=()=>{
      dom.checkpoint.replaceChildren(...P.unlocked(save).map(p=>
        new Option('L'+p.loop+' · '+D.BOSSES[p.after].name,p.after)));
      previewPoint();sheet('CONTINUE',dom.checkpoints);
    };
    dom.checkpoint.onchange=()=>{A.scroll();previewPoint();};
    dom.deploy.onclick=()=>launch(null,null,selectedPoint());
    dom.restartPoint.onclick=()=>launch(null,null,s.lastCheckpoint);
    dom.close.onclick=()=>s.mode==='result'?menu():(sheet(),applyUpdate());
    dom.pause.onclick=pause;dom.resume.onclick=resume;
    dom.end.onclick=()=>s.practice?menu():result(true);
    dom.retry.onclick=()=>s.waveDrill?repeatWave():s.review?watch(s.review.stop):launch(s.practice?training:null);
    dom.btnLoadBack.onclick=menu;
    const area=dom.gameCanvas.parentElement;
    const scan=()=>{if(!ready && window.IronGame.Radar.scan(s))hud();};
    dom.scan.onpointerdown=e=>{e.preventDefault();scan();};
    dom.scan.onclick=e=>{if(!e.detail)scan();};
    area.onpointerdown=e=>{
      if(drag||ready||s.mode!=='playing'||e.button!==0)return;
      const rect=dom.gameCanvas.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:D.TRACKING*D.WIDTH/rect.width,sy:D.TRACKING*D.HEIGHT/rect.height};
      area.setPointerCapture(e.pointerId);
    };
    area.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id||ready)return;
      T.move(s,(e.clientX-drag.x)*drag.sx,(e.clientY-drag.y)*drag.sy);
      drag.x=e.clientX;drag.y=e.clientY;
    };
    area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null;};
    buttons.forEach((b,i)=>{
      b.onpointerdown=e=>{e.preventDefault();cast(i);};
      b.onclick=e=>{if(!e.detail)cast(i);};
    });
    document.addEventListener('keydown',e=>{
      if(suspended||e.ctrlKey||e.metaKey||e.altKey)return;
      const k=e.code;
      if(e.target.closest?.('select,input'))return;
      if(k==='Escape'&&!e.repeat){
        if(s.mode==='paused')resume();else if(s.mode==='playing')pause();else if(s.mode==='lobby'){sheet();applyUpdate();}
        return;
      }
      if(s.mode!=='playing'){
        if(k==='Enter' && !e.repeat && !e.target.closest?.('button,input,a,select')){
          if(safeLobby())launch();else if(s.mode==='paused')resume();else if(s.mode==='result')dom.retry.click();
        }
        return;
      }
      if(!/^(Key[QWERASDFC]|Arrow\w+|Shift\w+|Space|Enter)$/.test(k))return;
      e.preventDefault();
      if(!e.repeat){
        if(k==='KeyC'){scan();return;}
        const i=['KeyQ','KeyW','KeyE','KeyR'].indexOf(k);
        if(i>=0 || k==='Space' || k==='KeyF')cast(k==='Space'?3:k==='KeyF'?1:i);
        keys.add(k);
      }
    });
    document.addEventListener('keyup',e=>keys.delete(e.code));
    function fitField(){
      if(dom.field.hidden || !s.player)return;
      const w=D.WIDTH,h=D.HEIGHT;
      Renderer.resize(dom.gameCanvas,s);
      if(D.WIDTH!==w || D.HEIGHT!==h){
        drag=null;
        Renderer.renderGame(s);
      }
    }
    if(window.ResizeObserver)new ResizeObserver(fitField).observe(area);
    else window.addEventListener('resize',fitField);
    window.addEventListener('blur',pause);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  }
  function mainLoop(now){
    if(suspended)return;
    if(s.mode==='playing'){
      const dt=last===null?1/60:T.clamp((now-last)/1000,0,.1);
      last=now;
      if(ready){
        ready=Math.max(0,ready-dt);
        if(!ready)restartAudio();
      }else C.advance(s,dt,direction());
      if(s.checkpointPending && P.checkpoint(save,s)){
        persist();
        s.savedUntil=s.elapsed+1.4;
      }
      A.guidedBeam(s.mode==='playing'&&s.ray?s.power:0,!!s.ray?.port);
      Renderer.renderGame(s);
      if(ready)Renderer.readySignal(s,ready);
      hud();
      if(s.mode==='result')result();
    }
    requestAnimationFrame(mainLoop);
  }
  let available=null, checking=false, suspended=false, install=null;
  function safeLobby() {
    return s.mode==='lobby' && !document.hidden && !blocked &&
      dom.sheet.hidden;
  }
  function applyUpdate() {
    if (install) install();
    if (!available || !safeLobby()) return;
    const url=new URL(window.location.href);
    if (url.searchParams.get('v')===available) return;
    url.searchParams.set('v',available);
    available=null;
    window.location.replace(url.href);
  }
  async function checkRelease() {
    if (document.hidden || checking || blocked) return;
    if (available) { applyUpdate();return; }
    checking=true;
    try {
      const url=new URL(window.location.href);
      url.searchParams.set('rr-check',Date.now());
      const response=await fetch(url,{cache:'no-store',mode:'same-origin',redirect:'error'});
      if (!response.ok) return;
      const next=(await response.text()).match(/<meta name="roster-version" content="(\d+\.\d+\.\d+)"/)?.[1];
      if (window.IronGame.Portable.newer(next,D.META.version)) { available=next;applyUpdate(); }
    } catch { /* A lost connection must not interrupt a sortie. */ }
    finally { checking=false; }
  }
  cacheDomElements();
  load();Renderer.init(dom.gameCanvas);controls();
  dom.rail.style.setProperty('--unit',100/rounds.length+'%');
  set(dom.version,'v'+D.META.version+(editing?' · Local edit':''));
  menu();
  if (editing) {
    document.title=D.META.title+' · Local edit';
  } else if (window.location?.protocol==='file:' && !blocked) {
    document.title=D.META.title+' · v'+D.META.version;
    const base=JSON.parse(document.querySelector('[data-rr-base]').textContent);
    install=window.IronGame.Portable.start(D.META.version,base,safeLobby,()=>{
      suspended=true;
      dom.lobby.inert=true;
      A.title(false); A.setMuted(true);
    });
  } else if (window.location?.protocol==='about:' && window.RRImages) {
    install=window.parent.IronGame.Portable.apply;
  } else if (/^https?:$/.test(window.location?.protocol) && document.querySelector('script[src*="js/data.js"]')) {
    document.addEventListener('visibilitychange',checkRelease);
    window.addEventListener('online',checkRelease);
    window.setInterval(checkRelease,60000);
    checkRelease();
  }
  requestAnimationFrame(mainLoop);
  return { getState:()=>s, safeLobby };
})(window.IronGame);
