/* 브라우저 진입점. 메인 루프와 DOM, 스테이지 선택, 키보드·터치, 저장소를 처리한다. */
'use strict';
window.IronGame.Game = (function ({Data:D, Progression:P, Stages, Selection, Globe, Renderer, Campaign, Abilities, Tactics:T, Audio:A}) {
  const dom={}, keys=new Set(), pilots=Object.keys(D.PILOTS);
  let s={mode:'lobby'}, save, blocked=false, last=null, drag=null;
  // An editable checkout keeps local changes visible even after a new release.
  const editing=window.location?.search==='?edit=1';
  const saveKey=D.CONFIG.saveKey+(editing?'_edit':'');
  const usa=D.CHAPTERS.findIndex(ch=>ch.code==='USA');
  const titles=['eCover','titleA','titleB','titleC','title'];
  const seal='<span class="seal"><i aria-hidden="true"></i>SOON</span>';
  // Availability is independent of the convoy role and the legacy save registry.
  const deployable=id=>!!D.SUITS[id] && D.CAMPAIGN_PILOTS.includes(id);
  let titleAt=0, front=1, pilot=D.DEFAULT_SUIT;
  const country=usa;
  function background(mission,rotate=false) {
    const layers=[document.querySelector('.sky img'),document.querySelector('.sky .alternate')];
    if (rotate) { save.cover=(save.cover+1)%titles.length; write(); }
    const scene=mission?'orbit':titles[save.cover];
    layers[front^1].onload=layers[front^1].onerror=null;
    if (layers[front].dataset.scene===scene) return;
    const next=layers[front^1];
    next.dataset.scene=scene;
    next.onload=()=>{
      if (next.dataset.scene!==scene) return;
      // Launch into an already exposed scene. Only subsequent changes
      // crossfade, so the first frame is never an 850 ms blank hold.
      next.classList.toggle('first-light',!layers[front].dataset.scene);
      layers[front].classList.remove('visible','first-light');
      next.classList.add('visible');
      front^=1;
    };
    next.onerror=()=>{
      if(next.dataset.scene!==scene)return;
      // When a partial update is missing this piece, keep the last
      // cover on screen. The story loader will retry its own assets.
      delete next.dataset.scene;next.onerror=null;next.onload=null;
      if(!layers[front].dataset.scene && scene!=='title'){
        next.dataset.scene='title';
        next.onload=()=>{next.classList.add('visible');front^=1;};
        next.src=Stages.paths.title;
      }
    };
    next.src=Stages.paths[scene];
  }
  let savedStage=0, pilotPicker, reviewStage=0, reviewSpeed=D.REVIEW_DEFAULT;
  function cacheDomElements() {
    const ids = {
      loading: 'loading',
      loadTitle: 'load-title',
      loadStatus: 'load-status',
      loadPercent: 'load-percent',
      loadBar: 'load-bar',
      loadBack: 'btn-load-back',
      loadRetry: 'btn-load-retry',
      saveNotice: 'save-notice',
      lobby: 'lobby',
      logoChrome: 'chrome',
      logoFire: 'fire',
      bestClear: 'best-clear',
      btnSound: 'btn-sound',
      titleVolume: 'title-volume',
      pilotStep: 'pilot-step',
      missionStep: 'mission-step',
      globe: 'mission-globe',
      missionName: 'mission-name',
      pilotPages: 'pilot-pages',
      btnPilotConfirm: 'btn-pilot-confirm',
      earth:'earth',earthCanvas:'earth-canvas',btnEarth:'btn-earth',
      btnChangePilot: 'btn-change-pilot',
      pilotPrev: 'pilot-prev',
      suitIndex: 'suit-index',
      pilotNext: 'pilot-next',
      callSign:'call-sign',
      radioLine:'radio-line',
      objective:'objective',operationTrack:'operation-track',operationOrders:'operation-orders',
      evidence:'evidence',
      logPanel:'log-panel',
      callLog:'call-log',
      btnDifficulty: 'btn-difficulty',
      btnStartGame: 'btn-start-game',
      btnMissions: 'btn-missions',
      btnRain: 'btn-rain',
      btnSpeed: 'btn-speed',
      btnReview: 'btn-review',
      reviewModal: 'review-modal',
      btnCloseReview: 'btn-close-review',
      reviewMission: 'review-mission',
      btnReviewPace: 'btn-review-pace',
      patternPicker: 'pattern-picker',
      btnReviewAll: 'btn-review-all',
      btnReviewStage: 'btn-review-stage',
      pauseBranch: 'pause-branch',
      reviewBranch: 'review-branch',
      reviewParts: 'review-parts',
      hudTimeLabel: 'hud-time-label',
      hudBestLabel: 'hud-best-label',
      flightControls: 'flight-controls',
      reviewControls: 'review-controls',
      reviewIndex: 'review-index',
      reviewAction: 'review-action',
      btnReviewPrev: 'btn-review-prev',
      btnReviewReplay: 'btn-review-replay',
      btnReviewNext: 'btn-review-next',
      btnReviewSpeed: 'btn-review-speed',
      btnPauseSpeed: 'btn-pause-speed',
      battle: 'battle',
      hudTime: 'hud-time',
      hudBest: 'hud-best',
      hudStage: 'hud-stage',
      btnPause: 'btn-pause',
      hudLives: 'hud-lives',
      hudBoss: 'hud-boss',
      hudGraze: 'hud-graze',
      flightBrief:'flight-brief',
      flightOp:'flight-op',
      flightInstruction:'flight-instruction',
      gameCanvas: 'game-canvas',
      hudPower: 'hud-power',
      hudSp: 'hud-sp',
      btnSkill1: 'btn-skill-1',
      btnSkill2: 'btn-skill-2',
      btnSkill3: 'btn-skill-3',
      btnUltimate: 'btn-ultimate',
      countryModal: 'country-modal',
      btnCloseCountry: 'btn-close-country',
      countryOptions: 'country-options',
      pauseModal: 'pause-modal',
      pauseLoadout: 'pause-loadout',
      musicLevel: 'music-level',
      sfxLevel: 'sfx-level',
      fxOpacity: 'fx-opacity',
      mute: 'mute',
      reducedEffects: 'reduced-effects',
      cinemaEnabled: 'cinema-enabled',
      btnPauseLobby: 'btn-pause-lobby',
      btnResume: 'btn-resume',
      resultModal: 'result-modal',
      resultTitle: 'result-title',
      resultLabel: 'result-label',
      resultTime: 'result-time',
      resultStats: 'result-stats',
      btnResultLobby: 'btn-result-lobby',
      btnRetry: 'btn-retry',
      btnContinue: 'btn-continue',
    };
    for (var k in ids) dom[k]=document.getElementById(ids[k]);
  }
  function write() {
    if (!blocked) {
      try { window.localStorage.setItem(saveKey,JSON.stringify(save)); }
      catch { blocked=true; }
    }
    dom.saveNotice.hidden=!blocked;
    return !blocked;
  }
  function load() {
    let raw={};
    try {
      raw=JSON.parse(window.localStorage.getItem(saveKey) || '{}');
      if (!raw || typeof raw!=='object' || Array.isArray(raw)) blocked=true;
    } catch { blocked=true; }
    save=P.load(raw);
    pilot=save.selectedSuit=deployable(save.selectedSuit)?save.selectedSuit:D.CAMPAIGN_PILOTS[0];
    save.selectedStage=usa;
    save.cover=Number.isInteger(save.cover)?(Math.abs(save.cover)+1)%titles.length:0;
    save.sortie=Number.isInteger(save.sortie)?Math.abs(save.sortie)%12:0;
    applyOptions();
    write();
  }
  function applyOptions() {
    dom.titleVolume.value=dom.musicLevel.value=save.music;
    A.levels(save.music,save.sfx);
    A.setMuted(save.muted);
    dom.btnSound.textContent=save.muted ? 'SOUND OFF' : 'SOUND ON';
    dom.btnSound.setAttribute('aria-pressed',String(!save.muted));
    if (s.player) {
      s.reduced=save.reducedEffects;
      s.cutIns=s.review || save.cutIns;
      s.opacity=save.opacity/100;
    }
  }
  function bank() {
    savedStage=s.settlements;
    if (s.review) return;
    P.bank(s,save);
    P.record(s,save);
    write();
  }
  function bestTime() {
    const seconds=P.best(save);
    return seconds?D.clock(seconds):'--:--';
  }
  function showStep(mission,focus=true) {
    if (mission && !deployable(pilot)) return;
    if (mission && pilot!==save.selectedSuit) {
      save.selectedSuit=pilot;
      write();refreshPilot();
    }
    dom.pilotStep.hidden=mission;
    dom.missionStep.hidden=dom.globe.hidden=!mission;
    dom.lobby.classList.toggle('map-open',mission);
    lobbyStat(mission);
    titleAt=0;
    background(mission);
    const map=D.CHAPTERS[country];
    if (country===usa) Stages.prepare(map,null,save.selectedSuit);
    if (mission) {
      refreshStage();
      if (focus) dom.btnStartGame.focus({preventScroll:true});
    } else {
      pilotPicker.align(false);
      if (focus) dom.suitIndex.children[pilots.indexOf(pilot)].focus({preventScroll:true});
    }
  }
  function showLobby(keep=false) {
    if (s.mode==='paused') bank();
    s={mode:'lobby'};
    A.stopBgm(); A.title(true);
    dom.lobby.hidden=false;
    dom.battle.hidden=dom.pauseModal.hidden=dom.resultModal.hidden=true;
    dom.reviewModal.hidden=true;
    dom.lobby.inert=false;
    rainLabel();
    dom.btnSpeed.textContent='Speed '+save.pace+'×';
    dom.btnDifficulty.dataset.mode=save.difficulty;
    const mode=D.DIFFICULTIES[save.difficulty].name;
    dom.btnDifficulty.textContent=mode+' ›';
    dom.btnDifficulty.setAttribute('aria-label',mode+' · Change combat mode');
    refreshPilot();
    showStep(keep===true,false);
    applyUpdate();
  }
  function rainLabel() {
    const enabled=save.rain===true;
    dom.btnRain.textContent=enabled?'Rain · On':'Rain · Auto';
    dom.btnRain.setAttribute('aria-pressed',String(enabled));
  }
  function lobbyStat(archive) {
    const {EarthStory:N}=window.IronGame;
    const entry=save.earth?.[pilot+'-'+save.difficulty];
    const cursor=N.lookup[entry?.at];
    const latest=entry?.started && cursor;
    const text=cursor?.kind==='ticket'?'CLEARED':latest?'CH  '+N.number(cursor.ch):'NEW';
    dom.bestClear.textContent=archive?bestTime():deployable(pilot)?text:'SOON';
  }
  function refreshPilot(animate=false) {
    lobbyStat(!dom.missionStep.hidden);
    const suit=D.PILOTS[pilot];
    dom.btnPilotConfirm.disabled=!deployable(pilot);
    dom.btnEarth.disabled=dom.btnPilotConfirm.disabled;
    dom.btnPilotConfirm.innerHTML=dom.btnPilotConfirm.disabled?seal:'<small>ARCHIVE</small>Second Flash';
    pilotPicker.show(pilots.indexOf(suit.id),animate);
    dom.pilotPages.innerHTML=pilots.map(id=>'<i class="'+(id===suit.id?'selected':'')+'"></i>').join('');
    dom.btnChangePilot.innerHTML='<span aria-hidden="true">❮</span><img alt="" src="'+Stages.paths[suit.id+'Portrait']+'"><strong>'+suit.call+'</strong><small>Change</small>';
  }
  let pendingLaunch=null;
  const orders=[
    ['Kyushu','Mark the evacuation lane and reach the docks.','JPN','usa'],
    ['Pacific','Find Haedal. Obtain independent radar and rescue footage.','JPN','usa_harbor'],
    ['Nightfall','Verify the civil clock and trace the orbital downlink.','CAN','usa_estuary'],
    ['Cape','Board Starship. Recover the original camera before disposal.','USA','usa_launch'],
    ['Atlantic','Reach the relay and send your correction to both fleets.','USA','usa_dawn']
  ];
  let selectedPoint=0;
  function refreshStage(choice=P.history(save).active) {
    const row=P.history(save);
    selectedPoint=row.points[choice]?choice:0;
    const point=row.points[selectedPoint];
    const [name,task,code,art]=orders[selectedPoint];
    dom.operationOrders.style.backgroundImage='linear-gradient(98deg,#071627 5%,#071627cd 54%,#07162777),url("'+Stages.paths[art]+'")';
    Globe.select(code,true);
    dom.operationTrack.innerHTML=orders.map(([label],i)=>{
      const lock=i!==0 && !row.points[i],done=row.complete || row.points[i+1];
      return '<button data-point="'+i+'" aria-pressed="'+(i===selectedPoint)+'" '+
        (lock?'disabled aria-label="'+label+' locked"':'')+'><small>'+
        (lock?'&#x25C7;':done?'&#x2713;':'0'+(i+1))+'</small>'+label+'</button>';
    }).join('');
    const status=selectedPoint?'P'+point.power+' · '+point.sp+' SP · '+point.secured.length+'/3 LOGS':'RESCUE CONVOY LEAD';
    dom.missionName.innerHTML='<strong>LANTERN</strong><small></small>';
    dom.missionName.lastElementChild.textContent=status;
    const text=document.querySelector('.case-file p');
    if(text) text.textContent=task;
    const header=document.querySelector('.case-file small');
    if(header) header.textContent='0'+(selectedPoint+1)+'  /  '+name.toUpperCase()+'   ·   '+(row.complete?'CLEARED':selectedPoint?'CHECKPOINT':'DEPARTURE');
    dom.btnStartGame.textContent=selectedPoint?'Resume':row.points[1]?'Restart':'Start';
    dom.operationOrders.innerHTML='<h3>0'+(selectedPoint+1)+' &nbsp; / &nbsp; '+name.toUpperCase()+'</h3><p>'+task+
      (selectedPoint?' Restoring '+point.lives+(point.lives===1?' reserve life at ':' reserve lives at ')+D.clock(point.elapsed)+'.':' Flight progress saves automatically at each crossing.')+'</p>';
  }
  function select(i) {
    if (s.mode!=='lobby') return;
    if (pilot!==pilots[i]) A.scroll();
    pilot=pilots[i];
    refreshPilot(true);
  }
  function setupRoster() {
    // Large, self-contained HTML builds can exceed CSS variable token limits.
    Globe.init(dom.globe);
    dom.operationTrack.addEventListener('click',e=>{
      const b=e.target.closest('button[data-point]');
      if(b && !b.disabled) { A.scroll();refreshStage(+b.dataset.point); }
    });
    document.body.style.setProperty('--kit-art','url("'+Stages.paths.loadout+'")');
    document.body.style.setProperty('--launch-art','url("'+Stages.paths.title+'")');
    const net=document.createElement('div');
    net.className='convoy-net';
    net.innerHTML=['KOR','JPN','CHN','USA','RUS','CAN','FRA'].map(code=>
      '<span>'+Selection.flag(code)+code+'</span>').join('');
    dom.countryOptions.appendChild(net);
    document.body.style.setProperty('--flags','url("'+Stages.paths.flags+'")');
    dom.flightBrief.style.setProperty('--wreck-art','url("'+Stages.paths.usa_x37b+'")');
    dom.flightBrief.style.setProperty('--guide-art','url("'+Stages.paths.usa_signal+'")');
    dom.flightBrief.style.setProperty('--lamp-art','url("'+Stages.paths.usa_towers+'")');
    pilots.forEach((id,i)=>{
      const suit=D.PILOTS[id];
      const b=document.createElement('button');
      b.className=D.SUITS[id]?'card':'card preview-pilot';
      b.dataset.pilot=id;
      b.style.setProperty('--tone',suit.color);
      b.innerHTML=Selection.card(suit,Stages.paths[id+'Portrait'],D);
      const label=suit.name+' · '+suit.origin+' · '+suit.trait+' · ';
      if (!deployable(id)) {
        b.innerHTML+=seal;
        b.setAttribute('aria-label',label+'Locked · Soon');
      } else {
        b.setAttribute('aria-label',label+Math.round(suit.damage*D.PWR[0])+' damage, '+
          (1/suit.interval).toFixed(1)+' per second, '+D.CRIT_CHANCE*100+'% critical');
      }
      b.addEventListener('click',()=>select(i));
      dom.suitIndex.appendChild(b);
    });
    pilotPicker=Selection.picker(dom.suitIndex,dom.pilotPrev,dom.pilotNext,select);
  }
  function clearInput() { keys.clear(); drag=null; last=null; }
  const heart=`<svg viewBox="0 0 18 16" aria-hidden="true">
    <path fill="var(--rim)" d="M2 1h5v1h1v1h2V2h1V1h5v2h2v5h-2v2h-2v2h-2v2h-2v2H8v-2H6v-2H4v-2H2V8H0V3h2Z"/>
    <path fill="var(--shade)" d="M3 2h4v1h1v1h2V3h1V2h4v2h2v3h-2v2h-2v2h-2v2h-1v1H8v-1H7v-2H5V9H3V7H1V4h2Z"/>
    <path fill="var(--face)" d="M3 2h4v1h1v1h2V3h1V2h4v2h1v2h-2v2h-2v2h-2v2H8v-2H6V8H4V7H2V4h1Z"/>
    <path fill="var(--shine)" d="M3 4h1V3h2v2H4v1H3zm9-1h2v1h-2Z"/>
  </svg>`;
  function cancelLaunch() {
    if (!pendingLaunch) return;
    pendingLaunch.controller.abort();
    pendingLaunch=null;
    dom.loading.hidden=true;
    showLobby(true);
    dom.btnStartGame.focus();
  }
  async function start(review=false,checkpoint=0,stageOnly=false,resume=review?0:selectedPoint) {
    if (dom.loading.dataset.failed || pendingLaunch || suspended || s.mode==='playing' || !deployable(pilot) || country!==usa ||
        save.selectedSuit!==pilot || save.selectedStage!==country) return;
    const point=resume && P.history(save).points[resume];
    if (resume && !point) return;
    if (point) checkpoint=Campaign.reviewRoute(D.CHAPTERS[country]).findIndex(t=>t.branch===Math.min(resume,3) && t.part===(resume===4?2:0));
    const map=D.CHAPTERS[country], {branch:index,part}=Campaign.reviewRoute(map)[checkpoint], sector=map.sectors[index];
    const route=Campaign.usRoute(point?point.sortie:save.sortie,index,sector,point?point.rain:save.rain===true,index===3 && [2,3,6,11,12].includes(part));
    if (part===8 || part===9 || part===10) {route.chart='usa_terminator';route.location='Low Earth Orbit';route.forecast='Space';}
    if (index===2 && [3,4,5,7].includes(part)) {
      if (part!==4) route.location='Jacksonville';
      route.forecast=route.weather==='Rain'?'Rain at night':'Night';
    }
    const controller=new AbortController();
    const job=pendingLaunch={controller,review,checkpoint,stageOnly,resume};
    if (s.mode==='result') A.stopBgm();
    A.title(false); A.unlock(); A.playUiClick(); clearInput();
    s={mode:'loading'};
    dom.lobby.inert=true;
    dom.battle.hidden=dom.resultModal.hidden=dom.pauseModal.hidden=dom.reviewModal.hidden=true;
    dom.loading.style.setProperty('--launch-art','url("'+Stages.paths[route.chart]+'")');
    dom.loadTitle.textContent=review?sector.route:resume?orders[resume][0]:'THE SECOND FLASH';
    dom.loadStatus.textContent=route.location+' · '+route.forecast;
    dom.loadBack.hidden=dom.loading.hidden=false;
    dom.loadRetry.hidden=true;
    dom.loading.focus();
    const progress=(n,total)=>{
      const value=Math.floor(n*100/total);
      dom.loadPercent.textContent=value+'%';
      dom.loadBar.value=value;
    };
    const deadline=setTimeout(()=>controller.abort(),15000);
    try {
      const stop=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('Stopped')),{once:true}));
      await Promise.race([Stages.preload(map,index,route.chart,pilot,part,controller.signal,progress),stop]);
      clearTimeout(deadline);
      // Skip the launch while backgrounded. Paint a ready frame first.
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if (pendingLaunch!==job) return;
      if (document.hidden) {
        dom.loadStatus.textContent='Ready to deploy';
        await new Promise(resolve=>document.addEventListener('visibilitychange',resolve,{once:true}));
        if (pendingLaunch!==job) return;
      }
      deploy(review,checkpoint,stageOnly,resume);
      dom.loading.hidden=true;
      pendingLaunch=null;
    } catch (err) {
      if (pendingLaunch!==job) return;
      if (!controller.signal.aborted && !(err instanceof DOMException)) console.warn('Mission start',err);
      controller.abort();
      s={mode:'loading'};
      dom.battle.hidden=true;
      dom.loadStatus.textContent='Could not load mission assets.';
      dom.loadRetry.hidden=false;
      dom.loadRetry.focus();
    } finally {clearTimeout(deadline);}
  }
  function deploy(review,checkpoint,stageOnly,resume) {
    interrupted=false;readyTime=0;
    dom.lobby.inert=false;
    dom.reviewModal.hidden=true;
    dom.flightControls.hidden=review;
    dom.reviewControls.hidden=!review;
    dom.hudTimeLabel.textContent=review?'MODE':'TIME';
    dom.hudBestLabel.textContent=review?'ATTACKS':'BEST';
    dom.cinemaEnabled.disabled=review;
    dom.cinemaEnabled.checked=review || save.cutIns;
    clearInput();
    dom.lobby.hidden=dom.resultModal.hidden=dom.pauseModal.hidden=true;
    dom.battle.hidden=false;
    Renderer.resize(dom.gameCanvas);
    const {branch:encounter,part}=Campaign.reviewRoute(D.CHAPTERS[country])[checkpoint];
    s=Campaign.start(save,{review,encounter,part,pace:reviewSpeed,stageOnly,resume});
    dom.hudLives.innerHTML=review?'INVULN':heart.repeat(3);
    dom.hudLives.setAttribute('aria-label',review?'Invulnerable':'');
    delete dom.hudLives.dataset.lives;
    priorSP=0;
    dom.hudGraze.classList.remove('chain');
    dom.flightControls.classList.remove('charged');
    hud();
    Renderer.renderGame(s);
    savedStage=0;
    A.startBgm();
    if (review) resumeCue();
    if (!review) {
      if (!resume) save.sortie=(save.sortie+1)%12;
      else P.selectPoint(save,resume);
      P.record(s,save);write();
    }
  }
  let priorSP=0;
  function hud() {
    function set(el,value) { if (el.textContent!==value) el.textContent=value; }
    const speed=s.pace!==1 && !s.review?' · '+s.pace+'×':'';
    if (s.map.code==='USA') {
      set(dom.hudStage,s.review?'WWIII':window.IronGame.Passage.localTime(s));
      const tag=s.review?'DEV':speed?speed.slice(3):'OPS';
      if (dom.hudStage.dataset.tag!==tag) dom.hudStage.dataset.tag=tag;
    } else set(dom.hudStage,s.map.code+' '+(s.encounter+1)+'/'+s.map.bosses.length+speed);
    const f=s.passage;
    dom.flightControls.classList.toggle('piloting',!!f && !s.review);
    dom.flightBrief.hidden=!f || s.review;
    if (f && !s.review) {
      const [title,task]=window.IronGame.Horizon.brief(f);
      set(dom.flightOp,f.done==null?title+'  ·  '+f.count+'/'+f.goal:title);
      set(dom.flightInstruction,task);
      const panel=dom.flightBrief;
      if (panel.dataset.route!==f.id) panel.dataset.route=f.id;
      const amount=f.charge??f.count;
      panel.style.setProperty('--goal-step',100/f.goal+'%');
      panel.style.setProperty('--progress',Math.floor(100*amount/f.goal)+'%');
      panel.classList.toggle('contact',f.boost>.1 || f.onLine || !!f.linked);
      panel.classList.toggle('lost',f.shake>.1);
    }
    const showBoss=['approach','warning','flyby','boss'].includes(s.phase) || s.wreck;
    const intercept=s.phase==='approach' && s.waveSeed==='usa_af1' && s.cutIns;
    const classified=(s.phase==='approach' && s.waveSeed==='trident' && s.clock<13.12) || intercept && D.commandTime(s)<D.COMMAND_ENTRY.identify;
    const log=s.map.code==='USA' && s.phase==='wave'?window.IronGame.Passage.message(s):'';
    set(dom.hudBoss,showBoss && !classified?(s.boss?.def||D.BOSSES[s.waveSeed]).name:log);
    dom.hudBoss.classList.toggle('signal',!!log);
    const st=s.story;
    const ix=s.encounter===3 && s.aloft && !s.space?4:s.encounter;
    const target=s.boss?.def.id || (s.phase==='approach'?s.waveSeed:'');
    const aim=s.passage?s.passage.name:s.space?'RECOVER THE CAMERA':
      s.phase==='clear'?'RETURN TO HAEDAL':st?.link && !st.link.done?'HOLD THE TEAL LINK':
      target==='trident'?'BREAK THE JAMMER':target==='usa_sub'?'STOP THE LAUNCH':
      target==='usa_af1' && !classified?'SILENCE THE REPLAY':
      ['OPEN THE EVACUATION LANE','ESCORT HAEDAL','TRACE THE SIGNAL','REACH STARSHIP','TRANSMIT THE RECALL'][ix];
    set(dom.objective,'0'+(ix+1)+'  /  '+orders[ix][0].toUpperCase()+'     ·     '+aim.toUpperCase());
    set(dom.callSign,st?.call || 'LANTERN');
    set(dom.radioLine,st?.text || 'Rescue convoy on station.');
    set(dom.evidence,(st?.secured.length||0)+'/3');

    if (s.review) {
      const part=Campaign.section(s), b=s.boss;
      const name=b?.attack && D.attackName(b.def,b.attack);
      const support=s.phase==='wave' && s.hazards.find(h=>h.label);
      const action=s.wreck || s.phase==='down'?'Destruction':s.passage?.name || support?.label || name || ({
        approach:'Entrance',flyby:'Flyover',reentry:'Reentry',wave:s.space?'Orbital contacts':s.midDefeated?'Second wave':'Opening wave',
        boss:'Engaging',clear:'Complete',depart:'Transfer',salvage:'Exit'
      })[s.phase];
      set(dom.hudTime,'DEV');
      set(dom.hudBest,String(s.reviewed.reduce((sum,r)=>sum+r.moves.length,0)));
      set(dom.hudGraze,b?b.round+'/'+b.program.length:'');
      set(dom.reviewIndex,(s.sector.route||s.sector.title)+' · '+String(part+1).padStart(2,'0')+'/'+Campaign.stops(s));
      set(dom.reviewAction,action);
      set(dom.btnReviewSpeed,s.pace+'×');
      dom.btnReviewPrev.disabled=part===0;
      dom.btnReviewNext.disabled=part>=Campaign.stops(s)-1;
      return;
    }
    set(dom.hudTime,D.clock(intercept && D.commandTime(s)<1.55?s.arrival.elapsed:s.elapsed));
    set(dom.hudBest,bestTime());
    const hearts=dom.hudLives;
    if (hearts.dataset.lives!==String(s.lives)) {
      hearts.dataset.lives=s.lives;
      hearts.setAttribute('aria-label',s.lives+(s.lives===1?' extra life':' extra lives'));
      for (let i=0;i<hearts.children.length;i++) hearts.children[i].classList.toggle('empty',i>=s.lives);
    }
    const count=s.chain && s.time<s.chain.until?s.chain.count:0;
    set(dom.hudGraze,count>1?'GRAZE ×'+count:'GRAZE '+s.grazes);
    dom.hudGraze.classList.toggle('chain',count>1);
    const power=s.power===s.suit.maxPower?'MAX '+s.power:'PWR '+s.power;
    if (dom.hudPower.textContent!==power) {
      set(dom.hudPower,power);
      dom.flightControls.style.setProperty('--power',s.power/s.suit.maxPower*100+'%');
    }
    const spText=s.sp+'/'+D.SP_CAP+' SP';
    if (dom.hudSp.textContent!==spText) {
      set(dom.hudSp,spText);
      dom.flightControls.style.setProperty('--sp',100*s.sp/D.SP_CAP+'%');
    }
    const actions=D.actions(s.suit);
    if (dom.btnSkill3.hidden!==(actions.length===3)) dom.btnSkill3.hidden=actions.length===3;
    const gained=s.sp>priorSP && !s.reduced;
    dom.flightControls.classList.toggle('charged',s.sp>=actions.at(-1).cost);
    actions.forEach((skill,i)=>{
      const b=skill.id==='ultimate'?dom.btnUltimate:[dom.btnSkill1,dom.btnSkill2,dom.btnSkill3][i];
      const ready=!readyTime && Abilities.ready(s,i);
      if (b.disabled===ready) b.disabled=!ready;
      if (gained && priorSP<skill.cost && s.sp>=skill.cost &&
          !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        b.animate?.([{filter:'brightness(1)'},{filter:'brightness(1.7)',offset:.27},
          {filter:'brightness(1)'}],{duration:340,delay:24*i});
      }
      const charge=Math.min(100,Math.floor(100*s.sp/skill.cost))+'%';
      if (b.style.getPropertyValue?.('--charge')!==charge) b.style.setProperty('--charge',charge);
      if (b.dataset.pilot!==s.suit.id) {
        b.dataset.pilot=s.suit.id;
        b.dataset.skill=skill.id;
        if (b.children[1]) b.children[1].innerHTML=Selection.icon(skill.id,s.suit.id);
        b.style.setProperty('--tone',skill.color);
        b.title=skill.label+' · '+s.suit.skills[i]+' ('+skill.cost+' SP)';
        if (skill.id==='support' && s.suit.id==='kizaru' && s.map.code==='USA') b.title+=' · Cuts through red bullets';
        b.setAttribute('aria-label',b.title);
        set(b.firstElementChild,skill.label);
        set(b.lastElementChild,skill.cost+' SP');
      }
    });
    priorSP=s.sp;
  }

  // Only an external interruption needs a reorientation window. Keep the
  // simulation, ability inputs and music on hold until the same frame.
  let interrupted=false, readyTime=0;
  function interrupt() {
    if(s.mode==='earth')return window.IronGame.Earth.interrupt();
    if (s.mode!=='playing' || s.hitStop?.terminal) return;
    interrupted=!s.review && ['wave','boss','warning','passage','reentry'].includes(s.phase);
    pause();
  }
  function pause() {
    if (s.mode!=='playing' || s.hitStop?.terminal) return;
    readyTime=0;
    s.mode='paused'; clearInput(); A.stopBgm();
    dom.btnPauseSpeed.textContent='Speed '+s.pace+'×';
    dom.pauseLoadout.textContent=s.review ? 'PATTERN REVIEW · THE SECOND FLASH'+' · '+(s.sector.route||s.sector.title)+
      ' / Enemy fire on · Invincible · No records' : s.suit.name+' · LANTERN'+' · '+s.difficulty.name+' / '+(s.power===s.suit.maxPower?'HOMING ':'POWER ')+s.power+' · '+s.sp+'/'+D.SP_CAP+' SP / '+
      D.actions(s.suit).map(({cost,label},i)=>label+' '+s.suit.skills[i]+' ('+cost+')').join(' · ')+
      (s.map.code==='USA' && s.suit.id==='kizaru'?' / W cuts through red bullets.':'');
    dom.logPanel.open=false;
    const records=Object.values(window.IronGame.Crisis.witnesses).filter(w=>s.story?.secured.includes(w.key));
    dom.callLog.innerHTML=(records.length?'<p><b>ON RECORD</b> '+records.map(w=>w.name).join(' · ')+'</p>':'')+
      (s.story?.log||[]).slice().reverse().map(([name,msg])=>
      '<p><b>'+name+'</b> '+msg+'</p>').join('');
    dom.logPanel.hidden=!s.story;
    if (s.passage) {
      const f=s.passage;
      const hints={
        inlet:'Use the gaps between the green buoys. Pass all three mine lines.',
        pursuit:'Stay in the jet trail for three seconds. You can leave and catch up again.',
        lights:'Avoid the pools of light on the runway. You can cross the beams.',
        reentry:'Steer left or right between burning fragments. Only solid debris can hit you.',
        orbit:'Move to the hatch. Drag sideways to avoid debris, then stay under the dish for one second.'
      };
      dom.pauseLoadout.textContent=f.name.toUpperCase()+' · '+f.count+'/'+f.goal+' / '+hints[f.id]+
        (s.review?' Drag to take control.':' Earn up to '+f.bonus+' SP. Missing a target costs no lives.');
    }
    dom.pauseModal.classList.toggle('in-flight',!!s.passage);
    dom.pauseBranch.hidden=!s.review;
    if (s.review) [...dom.pauseBranch.children].forEach((button,i)=>{
      button.setAttribute('aria-current',String(i===s.encounter));
      button.setAttribute('aria-label','Watch '+s.map.sectors[i].route+' only');
    });
    const b=s.review && s.boss;
    dom.patternPicker.hidden=!b || b.dead;
    if(!dom.patternPicker.hidden) {
      dom.patternPicker.innerHTML='<h3>Jump to attack</h3>'+b.program.map((key,i)=>
        '<button data-pattern="'+i+'" aria-current="'+(b.attack===key)+'"><span>'+String(i+1).padStart(2,'0')+
        '</span>'+D.attackName(b.def,key)+'</button>').join('');
    }
    dom.pauseModal.hidden=false;
    dom.btnResume.focus();
  }
  function resume() {
    if (s.mode!=='paused') return;
    dom.pauseModal.hidden=true;
    s.mode='playing'; clearInput(); A.unlock();
    if (interrupted) {
      interrupted=false;
      readyTime=1.5;
      hud();
      return;
    }
    restartAudio();
  }
  function restartAudio() {
    A.startBgm();
    resumeCue();
  }
  function resumeCue() {
    if (s.boss?.def.id==='usa_apache' && !s.boss.dead) A.rotor(true);
    if (s.phase==='approach' && s.waveSeed!=='usa_af1') A.approach(s.waveSeed,s.clock,s.pace);
    if (s.phase==='flyby') A.flyby(s.clock,s.pace);
    if (s.wreck) A.defeat(s.wreck.boss.def.id,s.wreck.age,s.pace);
    if (s.falling && !s.falling.def.joint) A.defeat(s.falling.def.id,s.clock,s.pace);
  }
  function changeSpeed() {
    const review=s.review;
    const options=review?D.REVIEW_SPEEDS:D.SPEEDS;
    const n=options[(options.indexOf(s.player?s.pace:save.pace)+1)%options.length];
    if (s.player) s.pace=n;
    if (review) {
      reviewSpeed=n;
      if (s.mode==='playing') { A.stopBgm(); A.startBgm(); resumeCue(); }
    } else {
      save.pace=n;
      dom.btnSpeed.textContent='Speed '+n+'×';
      write();
    }
    dom.btnPauseSpeed.textContent='Speed '+n+'×';
    if (s.player) hud();
  }
  function stageStart(index) {
    return Campaign.reviewRoute(D.CHAPTERS[country]).findIndex(t=>t.branch===index);
  }
  function checkpoints(index) {
    reviewStage=index;
    const map=D.CHAPTERS[save.selectedStage], sector=map.sectors[index];
    // Start decoding this branch while the player chooses a checkpoint.
    const route=Campaign.usRoute(save.sortie,index,sector,save.rain===true);
    Stages.prepare(map,sector,save.selectedSuit,route.chart);
    [...dom.reviewBranch.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    dom.btnReviewStage.textContent='Watch '+sector.route+' only';
    const stops=Campaign.reviewRoute(map).filter(t=>t.branch===index && t.part!==6);
    [...dom.reviewParts.children].forEach((b,i)=>{
      const stop=stops[i];
      b.hidden=!stop;
      if (!stop) {b.textContent='';return;}
      const label=stop.part>=11?D.BOSSES[stop.id].country+' / Contact':stop.part===8?'Orbit':stop.part===9?'Orbital duel':stop.flight?'Pilot challenge':['Opening','Contact',index===3?'Return':'Pursuit','Encounter','Intercept','Night raid'][stop.part];
      const boss=D.BOSSES[stop.id], name=stop.part===8?'Low Earth Orbit':stop.flight?.name || boss?.name || (stop.part===0?route.location:index===3?'Atlantic Sunrise':'Reinforcements');
      const key=stop.part===10?'usa_dawn':stop.part===8?'usa_terminator':stop.flight?(index===3?'usa_launch':index===1?'usa_raptor':stop.flight.art):
        boss?(boss.id==='usa_fury'?boss.id:boss.hull):index===3 && stop.part===2?(save.sortie%3===0?'usa_sky':'usa_dawn'):route.chart;
      const hull=boss || key==='usa_raptor'?'airframe':'map';
      b.className=stop.flight?'flight':boss?.raid?'intercept':boss?'duel':'sortie';
      b.innerHTML='<span class="checkpoint '+hull+'"><img alt="" src="'+Stages.paths[key]+'"></span>'+
        '<span><small>'+label+'</small><strong>'+name+'</strong></span>';
    });
  }
  function openReview() {
    if (country!==usa || !deployable(pilot)) return;
    const m=D.CHAPTERS[save.selectedStage];
    dom.reviewMission.textContent='WWIII · '+D.SUITS[save.selectedSuit].name;
    dom.btnReviewPace.textContent=reviewSpeed+'×';
    dom.btnReviewPace.setAttribute('aria-label','Review speed '+reviewSpeed+'×');
    dom.reviewModal.hidden=false;
    dom.lobby.inert=true;
    checkpoints(reviewStage);
    dom.btnReviewStage.focus();
  }
  function closeReview() {
    dom.reviewModal.hidden=true;
    dom.lobby.inert=false;
    dom.btnReview.focus();
    applyUpdate();
  }
  function seek(delta) {
    if (s.mode!=='playing' || !s.review) return;
    const index=Campaign.section(s)+delta;
    if(index<0 || index>=Campaign.stops(s)) return;
    A.stopBgm();clearInput();
    Campaign.jump(s,index);
    A.startBgm();resumeCue();
    hud();Renderer.renderGame(s);
  }
  function sectorReport() {
    if (!s.splits?.length) return '';
    return '<div class="sector-report" aria-label="Route times">'+s.splits.map((leg,i)=>{
      const delta=leg.delta;
      const note=delta==null?'FIRST':delta===0?'TIED':
        (delta<0?'−':'+')+(Math.abs(delta)/100).toFixed(2)+'s';
      return '<div class="leg"><span>'+(s.map.sectors[i].route||s.map.sectors[i].title)+'</span><time>'+D.clock(leg.cs/100,true)+
        '</time><span class="'+(delta<0?'faster':delta>0?'slower':'')+'">'+note+'</span><b>'+
        (leg.hits?leg.hits+(leg.hits===1?' HIT':' HITS'):'NO HIT')+'</b></div>';
    }).join('')+'</div>';
  }
  function result() {
    clearInput(); bank(); A.stopBgm(s.victory && s.waveSeed==='usa_af1');
    dom.resultModal.classList.toggle('won',s.victory);
    dom.btnRetry.textContent=s.review?'Watch again':!s.victory && s.boundary>1?'Checkpoint':'Retry';
    if (s.review) {
      const moves=s.reviewed.reduce((sum,r)=>sum+r.moves.length,0);
      dom.resultTitle.textContent='REVIEW COMPLETE';
      dom.resultLabel.textContent=s.stageOnly?'ROUTE':'MISSION';
      dom.resultTime.textContent=s.stageOnly?(s.sector.route||s.sector.title):'WWIII';
      dom.resultStats.innerHTML='<div class="debrief">DEV MODE · NO RECORDS SAVED</div>'+
        '<div class="stat"><span>Encounters shown</span><strong>'+s.reviewed.length+'</strong></div>'+
        '<div class="stat"><span>Attacks shown</span><strong>'+moves+'</strong></div>';
      dom.resultModal.hidden=false;
      dom.btnContinue.hidden=true;
      dom.btnResultLobby.focus();
      return;
    }
    const lost=s.defeat==='nuclear';
    dom.resultTitle.textContent=lost?'NUCLEAR STRIKE':s.victory ? 'MISSION CLEAR' : 'GAME OVER';
    dom.resultLabel.textContent=s.personalBest?'NEW BEST TIME':s.victory?'CLEAR TIME':'FLIGHT TIME';
    dom.resultTime.textContent=D.clock(s.elapsed,true);
    const [headline,report,post]=window.IronGame.Crisis.ending(s.story);
    const wrap=s.victory?'<section class="outcome"><b>'+headline+' &nbsp; / &nbsp; '+s.story.secured.length+' OF 3</b><p>'+report+' '+post+'</p></section>':
      '<section class="outcome"><b>'+orders[Math.max(0,(s.boundary||1)-1)][0].toUpperCase()+' / '+s.story.secured.length+' OF 3</b><p>'+
      (lost?'The rescue fleet was lost.':'Your escort was cut off.')+' Rejoin from the last checkpoint in Campaign.</p></section>';
    dom.resultStats.innerHTML=wrap+'<div class="debrief">'+(s.victory?
      (s.continues?'MISSION COMPLETE':s.misses?'ONE CREDIT CLEAR':'NO MISS CLEAR')+' &nbsp; · &nbsp; '+s.summary.rate+'% INTERCEPTED':
      lost?'VIRGINIA LAUNCHED · FLEET LOST':'LANTERN &nbsp; / &nbsp; '+(s.location||s.sector?.title||s.map.zone))+'</div>'+sectorReport()+'<div class="flight-stats">'+[
      ['Contacts resolved',s.defeated.length+(s.midKills||0)],['Intercepts',s.kills],['Parts destroyed',s.parts],
      ['Critical hits',s.criticals],['Grazes',s.grazes],['Best chain',s.bestChain||0],['Skills used',s.uses],['Continues',s.continues],
      ...(s.traces.length?[['Flight goals',s.traces.reduce((a,v)=>a+v.score,0)+' / '+s.traces.reduce((a,v)=>a+v.goal,0)],
        ['Flight SP',s.traces.reduce((a,v)=>a+v.reward,0)]]:[])
    ].map(([label,n])=>'<div class="stat"><span>'+label+'</span><strong>'+n+'</strong></div>').join('')+'</div>';
    dom.resultModal.hidden=false;
    dom.btnContinue.hidden=s.victory || lost;
    (lost?dom.btnRetry:s.victory?dom.btnResultLobby:dom.btnContinue).focus();
  }
  function openBrief() {
    dom.countryOptions.scrollTop=0;
    dom.countryModal.hidden=false;
    dom.lobby.inert=true;
    dom.btnCloseCountry.focus();
  }
  function closeBrief() {
    dom.countryModal.hidden=true;
    dom.lobby.inert=false;
    dom.btnMissions.focus();
    applyUpdate();
  }
  function settings() {
    for (const [el,key] of [[dom.titleVolume,'music'],[dom.musicLevel,'music'],[dom.sfxLevel,'sfx'],[dom.fxOpacity,'opacity'],
      [dom.cinemaEnabled,'cutIns'],[dom.reducedEffects,'reducedEffects'],[dom.mute,'muted']]) {
      const prop=typeof save[key]==='boolean'?'checked':'value';
      el[prop]=save[key];
      el.addEventListener('input',()=>{
        save[key]=prop==='value' ? Number(el.value) : el.checked;
        applyOptions(); write();
      });
    }
  }
  function menu() {
    const note=document.querySelector('.source-note');
    function sourceHint() {
      note.textContent=window.navigator?.onLine===false?'Connect to the internet to download the source.':
        editing?'Local edit · Auto-update off · Separate save':'Unzip and open edit.html to test changes.';
    }
    sourceHint();
    window.addEventListener('online',sourceHint);
    window.addEventListener('offline',sourceHint);
    // Capture activation even on empty lobby space and on keyboard navigation.
    // Do not decode the soundtrack on touch-down. Firefox can discard the
    // following click if synthesis delays the touch-end event.
    const prime=()=>{ if (s.mode==='lobby') A.unlock(); };
    document.addEventListener('pointerup',e=>{
      if (e.target.closest?.('.track,.country-picker')) prime();
    },true);
    dom.titleVolume.addEventListener('input',prime);
    document.addEventListener('keydown',e=>{ if (!e.repeat) prime(); },true);
    document.addEventListener('pointerover',e=>{
      const b=e.target.closest('button:enabled, .source-zip');
      if (b && e.pointerType==='mouse' && !b.contains(e.relatedTarget)) A.hover();
    });
    document.addEventListener('click',e=>{
      if (!dom.btnStartGame.contains(e.target)) prime();
      if (e.target.closest('button:enabled, .source-zip')) A.playUiClick();
    },true);
    dom.btnEarth.addEventListener('click',()=>{
      if(s.mode!=='lobby'||!deployable(pilot)||suspended)return;
      clearInput();save.selectedSuit=pilot;write();
      A.unlock();A.title(false);A.stopBgm();
      s={mode:'earth'};dom.lobby.hidden=true;dom.earth.hidden=false;
      window.IronGame.Earth.open(dom.earth,dom.earthCanvas,save,write,()=>{
        dom.earth.hidden=true;
        D.WIDTH=D.BASE_WIDTH;D.HEIGHT=D.BASE_HEIGHT;
        clearInput();applyOptions();showLobby();
      });
    });
    dom.btnPilotConfirm.addEventListener('click',()=>showStep(true));
    dom.btnChangePilot.addEventListener('click',()=>showStep(false));
    dom.loadBack.addEventListener('click',cancelLaunch);
    dom.loadRetry.addEventListener('click',()=>{
      if (!pendingLaunch || dom.loadRetry.hidden) return;
      const {review,checkpoint,stageOnly,resume}=pendingLaunch;
      pendingLaunch=null;
      start(review,checkpoint,stageOnly,resume);
    });
    dom.btnStartGame.addEventListener('click',()=>start());
    dom.btnRetry.addEventListener('click',()=>start(s.review,s.reviewStart,s.stageOnly,s.review || s.victory?0:Math.max(0,(s.boundary||1)-1)));
    dom.btnMissions.addEventListener('click',openBrief);
    dom.btnRain.addEventListener('click',()=>{
      save.rain=save.rain!==true;
      rainLabel(); write();
    });
    dom.btnCloseCountry.addEventListener('click',closeBrief);

    for(const button of [dom.btnSpeed,dom.btnPauseSpeed,dom.btnReviewSpeed]) button.addEventListener('click',changeSpeed);
    dom.btnReview.addEventListener('click',openReview);
    dom.btnReviewPace.addEventListener('click',()=>{
      const speeds=D.REVIEW_SPEEDS;
      reviewSpeed=speeds[(speeds.indexOf(reviewSpeed)+1)%speeds.length];
      dom.btnReviewPace.textContent=reviewSpeed+'×';
      dom.btnReviewPace.setAttribute('aria-label','Review speed '+reviewSpeed+'×');
    });
    dom.patternPicker.addEventListener('click',e=>{
      const button=e.target.closest('[data-pattern]');
      if(button && Campaign.seekAttack(s,Number(button.dataset.pattern))) {
        resume();hud();Renderer.renderGame(s);
      }
    });
    dom.btnCloseReview.addEventListener('click',closeReview);
    dom.btnReviewAll.addEventListener('click',()=>start(true));
    dom.btnReviewStage.addEventListener('click',()=>start(true,stageStart(reviewStage),true));
    [...dom.pauseBranch.children].forEach((button,i)=>button.addEventListener('click',()=>{
      if (!s.review || s.mode!=='paused') return;
      reviewStage=i;
      start(true,stageStart(i),true);
    }));
    [...dom.reviewBranch.children].forEach((b,i)=>b.addEventListener('click',()=>checkpoints(i)));
    [...dom.reviewParts.children].forEach((b,i)=>b.addEventListener('click',()=>start(true,stageStart(reviewStage)+i)));
    dom.btnReviewPrev.addEventListener('click',()=>seek(-1));
    dom.btnReviewNext.addEventListener('click',()=>seek(1));
    dom.btnReviewReplay.addEventListener('click',()=>seek(0));
    dom.btnContinue.addEventListener('click',()=>{
      if (!Campaign.continueRun(s)) return;
      dom.resultModal.hidden=true;
      clearInput(); A.unlock(); A.startBgm(); A.playEvolution();
      if (s.boss?.def.id==='usa_apache' && !s.boss.dead) A.rotor(true);
      hud(); Renderer.renderGame(s);
    });
    dom.btnResultLobby.addEventListener('click',showLobby);
    dom.btnPauseLobby.addEventListener('click',showLobby);
    dom.btnPause.addEventListener('click',pause);
    dom.btnResume.addEventListener('click',resume);
    dom.btnSound.addEventListener('click',()=>{
      save.muted=A.toggleMute(); dom.mute.checked=save.muted;
      applyOptions(); write();
      if (!save.muted) A.playUiClick();
    });
    dom.btnDifficulty.addEventListener('click',()=>{
      const choices=Object.keys(D.DIFFICULTIES);
      save.difficulty=choices[(choices.indexOf(save.difficulty)+1)%choices.length];
      write(); showLobby(true);
    });
    window.addEventListener('resize',()=>{
      if (s.mode==='lobby') {
        pilotPicker.align(false);
      } else if (!dom.battle.hidden) {
        Renderer.resize(dom.gameCanvas,s);
        if (s.player) Renderer.renderGame(s);
      }
    });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) interrupt(); });
    window.addEventListener('blur',interrupt);
  }
  function direction() {
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    const up=keys.has('ArrowUp');
    return {
      x:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),
      y:down('KeyS','ArrowDown')-Number(up),
      precision:!!down('ShiftLeft','ShiftRight')
    };
  }
  function activate(i) {
    if (s.mode!=='playing') return;
    if (readyTime) return;
    Abilities.use(s,i);
    hud();
  }
  function action(code) {
    if (s.mode!=='playing') return;
    const actions=D.actions(s.suit);
    const index=code==='Space' ? actions.length-1 : actions.findIndex(skill=>'Key'+skill.key===code);
    if (index>=0) activate(index);
  }
  function controls() {
    window.addEventListener('keydown',e=>{
      if (s.mode==='earth' || e.ctrlKey || e.altKey || e.metaKey) return;
      const code=e.code;
      if (pendingLaunch) {
        if (code==='Escape') cancelLaunch();
        return;
      }
      if (!dom.reviewModal.hidden) {
        if (code==='Escape') closeReview();
        return;
      }
      if (!dom.countryModal.hidden) {
        if (code==='Escape') closeBrief();
        return;
      }
      if (s.mode==='lobby' && ['ArrowLeft','ArrowRight'].includes(code) && e.target!==dom.titleVolume) {
        const mission=!dom.missionStep.hidden;
        e.preventDefault();
        if (!mission) pilotPicker.step(code==='ArrowLeft'?-1:1,true);
        return;
      }
      if (s.mode==='lobby' && code==='Enter' && (e.target===document.body || dom.suitIndex.contains(e.target))) {
        e.preventDefault();
        if (!e.repeat) dom.missionStep.hidden ? dom.btnEarth.click() : start();
        return;
      }
      if (s.mode==='lobby' && code==='Escape' && !dom.missionStep.hidden) {showStep(false);return;}
      if (code==='Escape' || code==='KeyP') {
        if (!e.repeat) s.mode==='paused' ? resume() : pause();
        return;
      }
      if (s.mode!=='playing') return;
      if (code.startsWith('Arrow') || code==='Space') e.preventDefault();
      keys.add(code);
      if (!e.repeat) action(code);
    });
    window.addEventListener('keyup',e=>keys.delete(e.code));
    for (const [i,b] of [dom.btnSkill1,dom.btnSkill2,dom.btnSkill3,dom.btnUltimate].entries()) {
      const trigger=()=>activate(b===dom.btnUltimate?D.actions(s.suit).length-1:i);
      b.addEventListener('pointerdown',e=>{
        if (e.button!==0 || b.disabled) return;
        e.preventDefault(); A.playUiClick(); trigger();
      });
      b.addEventListener('click',e=>{ if (!e.detail && !b.hidden) trigger(); });
    }
    const area=dom.battle;
    area.addEventListener('pointerdown',e=>{
      if (s.mode!=='playing' || drag || e.button!==0 || e.target.closest('button')) return;
      const rect=dom.gameCanvas.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:D.WIDTH/rect.width,sy:D.HEIGHT/rect.height};
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener('pointermove',e=>{
      if (!drag || drag.id!==e.pointerId) return;
      if (readyTime) {drag.x=e.clientX;drag.y=e.clientY;return;}
      T.move(s,(e.clientX-drag.x)*drag.sx*D.TRACKING,(e.clientY-drag.y)*drag.sy*D.TRACKING);
      drag.x=e.clientX; drag.y=e.clientY;
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) {
      area.addEventListener(event,e=>{ if (drag?.id===e.pointerId) drag=null; });
    }
  }

  function mainLoop(now) {
    if (s.mode==='earth') window.IronGame.Earth.tick(now);
    if (suspended) return;
    if (s.mode==='lobby' && !dom.globe.hidden) Globe.tick(now);
    if (s.mode==='lobby' && !dom.pilotStep.hidden && !document.hidden && !save.reducedEffects) {
      if (!titleAt) titleAt=now;
      if (now-titleAt>=8000) { background(false,true); titleAt=now; }
    }
    if (s.mode==='playing') {
      const dt=last===null ? 1/60 : T.clamp((now-last)/1000,0,.1);
      last=now;
      if (readyTime) {
        readyTime=Math.max(0,readyTime-dt);
        if (readyTime) {
          Renderer.renderGame(s);
          Renderer.readySignal(s,readyTime);
          requestAnimationFrame(mainLoop);
          return;
        }
        restartAudio();
        hud();
      }
      Campaign.advance(s,dt,direction());
      // Follow the rendered column, independent of damage ticks and game speed.
      A.guidedBeam(s.mode==='playing' && s.ray ? s.power : 0, !!s.ray?.port);
      hud();
      Renderer.renderGame(s);
      if (s.mode==='result') result();
      else if (!s.review && s.boundary && s.boundary!==s.recordedBoundary) bank();
      else if (savedStage!==s.settlements || s.splits?.at(-1)?.recorded===false) bank();
    }
    requestAnimationFrame(mainLoop);
  }
  // Hosted pages check their own release marker. Do not evict a live
  // run, a review, a dialog or an in-memory save if storage was denied.
  let available=null, checking=false, suspended=false, install=null;
  function safeLobby() {
    return s.mode==='lobby' && !document.hidden && !blocked &&
      dom.countryModal.hidden && dom.reviewModal.hidden;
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
  load();
  Renderer.init(dom.gameCanvas);
  setupRoster(); settings(); menu(); controls();
  showLobby();
  if (dom.loading.dataset.failed) dom.lobby.inert=true;
  else dom.loadRetry.hidden=dom.loading.hidden=true;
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
