/* 브라우저 진입점. 메인 루프와 DOM, 스테이지 선택, 키보드·터치, 저장소를 처리한다. */
'use strict';
window.IronGame.Game = (function ({Data:D, Progression:P, Stages, Selection, Renderer, Campaign, Abilities, Tactics:T, Audio:A}) {
  const dom={}, keys=new Set(), pilots=Object.keys(D.SUITS);
  let s={mode:'lobby'}, save, blocked=false, last=null, drag=null, tab='guide', focusBeforeGuide;
  let savedStage=0, pilotPicker, stagePicker;
  function cacheDomElements() {
    const ids = {
      saveNotice: 'save-notice',
      lobby: 'lobby',
      bestScore: 'best-score',
      btnSound: 'btn-sound',
      titleVolume: 'title-volume',
      pilotPrev: 'pilot-prev',
      suitIndex: 'suit-index',
      pilotNext: 'pilot-next',
      shotName: 'shot-name',
      ultimateName: 'ultimate-name',
      stagePrev: 'stage-prev',
      stageIndex: 'stage-index',
      stageNext: 'stage-next',
      stageBrief: 'stage-brief',
      btnDifficulty: 'btn-difficulty',
      btnStartGame: 'btn-start-game',
      btnHelp: 'btn-help',
      battle: 'battle',
      hudScore: 'hud-score',
      hudBest: 'hud-best',
      hudStage: 'hud-stage',
      btnPause: 'btn-pause',
      hudLives: 'hud-lives',
      hudBoss: 'hud-boss',
      hudGraze: 'hud-graze',
      gameCanvas: 'game-canvas',
      hudPower: 'hud-power',
      hudSp: 'hud-sp',
      btnSkill1: 'btn-skill-1',
      btnSkill2: 'btn-skill-2',
      btnUltimate: 'btn-ultimate',
      guideModal: 'guide-modal',
      btnCloseGuide: 'btn-close-guide',
      guideNav: 'guide-nav',
      guideContent: 'guide-content',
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
      resultScore: 'result-score',
      resultStats: 'result-stats',
      btnResultLobby: 'btn-result-lobby',
      btnRetry: 'btn-retry',
      btnContinue: 'btn-continue',
    };
    for (var k in ids) dom[k]=document.getElementById(ids[k]);
  }
  function write() {
    if (!blocked) {
      try { window.localStorage.setItem(D.CONFIG.saveKey,JSON.stringify(save)); }
      catch { blocked=true; }
    }
    dom.saveNotice.hidden=!blocked;
  }
  function load() {
    let raw={};
    try {
      raw=JSON.parse(window.localStorage.getItem(D.CONFIG.saveKey) || '{}');
      if (!raw || typeof raw!=='object' || Array.isArray(raw)) blocked=true;
    } catch { blocked=true; }
    save=P.load(raw);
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
      s.cutIns=save.cutIns;
      s.opacity=save.opacity/100;
    }
  }
  function bank() {
    P.bank(s,save);
    savedStage=s.settlements;
    write();
  }
  function digits(n) { return String(n).padStart(8,'0'); }
  function badge(id) {
    return '<span class="badge" style="--tone:'+D.ITEMS[id].color+'">'+id+'</span>';
  }
  function showLobby() {
    if (s.mode==='paused') bank();
    s={mode:'lobby'};
    A.stopBgm(); A.title(true);
    dom.lobby.hidden=false;
    dom.battle.hidden=dom.pauseModal.hidden=dom.resultModal.hidden=true;
    dom.bestScore.textContent=digits(save.bestScore);
    dom.btnDifficulty.textContent=D.DIFFICULTIES[save.difficulty].name+' ›';
    refreshPilot();
    refreshStage();
  }
  function refreshPilot(animate=false) {
    const suit=D.SUITS[save.selectedSuit];
    dom.shotName.textContent=suit.shot;
    dom.ultimateName.textContent=suit.skills[2];
    pilotPicker.show(pilots.indexOf(suit.id),animate);
    pilots.forEach((id,i)=>{
      dom.suitIndex.children[i].firstElementChild.textContent=id===suit.id?'1P':String(i+1).padStart(2,'0');
    });
  }
  function refreshStage(animate=false) {
    const map=D.CHAPTERS[save.selectedStage];
    stagePicker.show(save.selectedStage,animate);
    dom.stageBrief.innerHTML='<b>'+map.country+'</b><span>'+map.bosses.length+' BOSSES</span>'+
      '<span>FINAL &nbsp;<strong>'+D.BOSSES[map.bosses.at(-1)].name+'</strong></span>';
  }
  function select(i) {
    if (s.mode!=='lobby') return;
    save.selectedSuit=pilots[i];
    write(); refreshPilot(true);
  }
  function selectStage(i) {
    if (s.mode!=='lobby') return;
    save.selectedStage=i;
    write(); refreshStage(true);
  }
  function setupRoster() {
    document.documentElement.style.setProperty('--title','url("'+Stages.paths.title+'")');
    pilots.forEach((id,i)=>{
      const suit=D.SUITS[id];
      const b=document.createElement('button');
      b.className='card';
      b.style.setProperty('--tone',suit.color);
      b.innerHTML='<span></span><img alt="" draggable="false" src="'+Stages.paths[id+'Portrait']+'"><strong>'+suit.call+'<small>'+suit.trait+'</small></strong>';
      b.addEventListener('click',()=>select(i));
      dom.suitIndex.appendChild(b);
    });
    D.CHAPTERS.forEach((ch,i)=>{
      const b=document.createElement('button');
      b.className='stage-btn';
      b.dataset.stage=String(i);
      b.dataset.stars=String(ch.stars);
      b.title=ch.country+' · '+ch.stars+' out of 5 stars';
      b.setAttribute('aria-label',b.title);
      b.innerHTML=Selection.flag(ch.code)+'<strong>'+ch.code+'</strong>'+Selection.rating(ch.stars);
      b.addEventListener('click',()=>selectStage(i));
      dom.stageIndex.appendChild(b);
    });
    pilotPicker=Selection.picker(dom.suitIndex,dom.pilotPrev,dom.pilotNext,select);
    stagePicker=Selection.picker(dom.stageIndex,dom.stagePrev,dom.stageNext,selectStage);
  }
  function clearInput() { keys.clear(); drag=null; last=null; }
  function start() {
    A.title(false); A.unlock(); A.playUiClick(); clearInput();
    dom.lobby.hidden=dom.resultModal.hidden=dom.pauseModal.hidden=true;
    dom.battle.hidden=false;
    Renderer.resize(dom.gameCanvas);
    s=Campaign.start(save);
    savedStage=0;
    A.startBgm();
    hud();
    Renderer.renderGame(s);
  }
  function hud() {
    function set(el,value) { if (el.textContent!==value) el.textContent=value; }
    set(dom.hudStage,s.map.code+' '+(s.encounter+1)+'/'+s.map.bosses.length);
    const showBoss=['approach','warning','flyby','boss'].includes(s.phase) || s.wreck;
    set(dom.hudBoss,showBoss?D.BOSSES[s.waveSeed].name:'');
    set(dom.hudScore,digits(s.score));
    set(dom.hudBest,digits(Math.max(s.score,save.bestScore)));
    set(dom.hudLives,'✈ × '+s.lives);
    set(dom.hudGraze,'GRAZE '+s.grazes);
    set(dom.hudPower,'PWR '+(s.power>=s.suit.maxPower?'MAX':s.power+'/'+s.suit.maxPower));
    set(dom.hudSp,s.sp+' SP');
    [dom.btnSkill1,dom.btnSkill2,dom.btnUltimate].forEach((b,i)=>{
      const skill=D.SKILLS[i];
      b.disabled=!Abilities.ready(s,i);
      if (b.dataset.pilot!==s.suit.id) {
        b.dataset.pilot=s.suit.id;
        const key=D.skillKey(s.suit,i);
        b.style.setProperty('--tone',skill.color);
        b.title=s.suit.skills[i]+' ('+key+', '+skill.cost+' SP)';
        b.setAttribute('aria-label',b.title);
        set(b.firstElementChild,s.suit.labels[i]);
        set(b.lastElementChild,key+' · '+skill.cost+' SP');
      }
    });
  }

  function pause() {
    if (s.mode!=='playing') return;
    s.mode='paused'; clearInput(); A.stopBgm();
    dom.pauseLoadout.textContent=s.suit.name+' · '+s.map.name+' · '+s.difficulty.name+' / POWER '+s.power+' · '+s.sp+' SP / '+
      D.SKILLS.map(({cost},i)=>D.skillKey(s.suit,i)+' '+s.suit.skills[i]+' ('+cost+')').join(' · ');
    dom.pauseModal.hidden=false;
    dom.btnResume.focus();
  }
  function resume() {
    if (s.mode!=='paused') return;
    dom.pauseModal.hidden=true;
    s.mode='playing'; clearInput(); A.unlock(); A.startBgm();
    if (s.phase==='approach') A.approach(s.waveSeed,s.clock);
    if (s.phase==='flyby') A.flyby(s.clock);
    if (s.wreck) A.defeat(s.wreck.boss.def.id,s.wreck.age);
  }
  function result() {
    clearInput(); bank(); A.stopBgm();
    dom.resultTitle.textContent=s.victory ? s.map.code+' MISSION CLEAR' : 'GAME OVER';
    dom.resultScore.textContent=digits(s.score);
    dom.resultStats.innerHTML=[
      ['Mission',s.map.country],['Bosses',s.defeated.length+' / '+s.map.bosses.length],['Kills',s.kills],['Parts destroyed',s.parts],
      ['Grazes',s.grazes],['Skills used',s.uses],['Continues',s.continues],['Flight time',Math.floor(s.time)+'s']
    ].map(([label,n])=>'<div class="stat"><span>'+label+'</span><strong>'+n+'</strong></div>').join('');
    dom.resultModal.hidden=false;
    dom.btnContinue.hidden=s.victory;
    (s.victory?dom.btnResultLobby:dom.btnContinue).focus();
  }
  function paintGuide() {
    const suit=D.SUITS[save.selectedSuit];
    for (const b of dom.guideNav.children) b.classList.toggle('current',b.dataset.tab===tab);
    const row=(id,name,desc)=>'<div class="row">'+badge(id)+'<div>'+name+'<small>'+desc+'</small></div></div>';
    if (tab==='theaters') {
      dom.guideContent.innerHTML='<h3>Mission select</h3>'+
        '<p>Swipe to pick a country. Stars show mission difficulty out of five. Your run ends after its last boss. The combat mode adjusts enemy fire and armor.</p>'+
        D.CHAPTERS.map(ch=>{
          const route=ch.bosses.map(id=>D.BOSSES[id].name).join(' → ');
          return '<div class="row"><span class="badge" style="--tone:#67ecff">'+ch.code+'</span><div>'+
            ch.country+' · '+ch.stars+'/5 · '+ch.zone+' <em>'+route+'</em>'+
            '<small>Units &nbsp; '+ch.units+' / Threat &nbsp; '+ch.hazardName+'</small></div></div>';
        }).join('');
    } else if (tab==='records') {
      dom.guideContent.innerHTML='<h3>Career records</h3>'+
        '<p>High score '+digits(save.bestScore)+' · Most kills '+save.bestKills+' · Longest flight '+Math.floor(save.bestTime)+'s</p>'+
        pilots.map(id=>{
          const p=D.SUITS[id], r=save.records[id];
          return '<div class="row"><span class="badge" style="--tone:'+p.color+'">'+p.call[0]+'</span><div>'+
            p.name+'<small>Best '+digits(r.score)+' · Kills '+r.total+' · Clears '+r.wins+' · Longest '+Math.floor(r.time)+'s</small></div></div>';
        }).join('')+
        '<p>Every sortie starts with three spare lives, 0 SP and power level one.</p>';
    } else {
      dom.guideContent.innerHTML='<h3>'+suit.name+' · '+suit.shot+'</h3><p>Drag to move. Fire is automatic. Tap a skill when you have enough SP. Continue after a defeat to resume the current mission.</p>'+
        '<p>Protect the cyan dot. Graze bullets for 100 points each. A hit with no spare lives ends the run.</p>'+
        Object.entries(D.ITEMS).map(([id,v])=>row(id,v.name,v.info)).join('')+
        D.SKILLS.map(({cost,color},i)=>'<div class="row"><span class="badge" style="--tone:'+color+'">'+D.skillKey(suit,i)+'</span><div>'+
          suit.skills[i]+'<small>'+cost+' SP'+(i===2?' · Ultimate · Space also works':'')+'</small></div></div>').join('')+
        (suit.id==='kizaru'?'<p>Stack up to five parallel beams. Laser detonates ahead. Sword sweeps right to left, destroying regular enemies and damaging bosses. ULT fires 250 shots.</p>':'')+
        '<p>Dodge the Ford’s marked laser sweep. Move away from warning lines before impact. Enter the cyan lane before the B-21 strike for 1,000 points.</p>'+
        '<p>Line up your shots with boss parts to disable attacks. Destroy all three for 7,500 points.</p>';
    }
  }
  function openGuide(page) {
    focusBeforeGuide=document.activeElement;
    tab=page; paintGuide();
    dom.guideModal.hidden=false; dom.guideContent.scrollTop=0;
    dom.lobby.inert=true;
    dom.btnCloseGuide.focus();
  }
  function closeGuide() {
    dom.guideModal.hidden=true;
    dom.lobby.inert=false;
    showLobby();
    focusBeforeGuide?.focus();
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
    // Capture activation even on empty lobby space and on keyboard navigation.
    // Do not decode the soundtrack on touch-down. Firefox can discard the
    // following click if synthesis delays the touch-end event.
    const prime=()=>{ if (s.mode==='lobby') A.unlock(); };
    dom.titleVolume.addEventListener('input',prime);
    document.addEventListener('keydown',e=>{ if (!e.repeat) prime(); },true);
    document.addEventListener('pointerover',e=>{
      const b=e.target.closest('button:enabled');
      if (b && e.pointerType==='mouse' && !b.contains(e.relatedTarget)) A.hover();
    });
    document.addEventListener('click',e=>{
      if (!dom.btnStartGame.contains(e.target)) prime();
      if (e.target.closest('button:enabled')) A.playUiClick();
    },true);
    dom.btnStartGame.addEventListener('click',()=>start());
    dom.btnRetry.addEventListener('click',()=>start());
    dom.btnContinue.addEventListener('click',()=>{
      if (!Campaign.continueRun(s)) return;
      dom.resultModal.hidden=true;
      clearInput(); A.unlock(); A.startBgm(); A.playEvolution();
      hud(); Renderer.renderGame(s);
    });
    dom.btnResultLobby.addEventListener('click',showLobby);
    dom.btnPauseLobby.addEventListener('click',showLobby);
    dom.btnPause.addEventListener('click',pause);
    dom.btnResume.addEventListener('click',resume);
    dom.btnHelp.addEventListener('click',()=>openGuide('guide'));
    dom.btnCloseGuide.addEventListener('click',closeGuide);
    dom.btnSound.addEventListener('click',()=>{
      save.muted=A.toggleMute(); dom.mute.checked=save.muted;
      applyOptions(); write();
      if (!save.muted) A.playUiClick();
    });
    dom.btnDifficulty.addEventListener('click',()=>{
      const choices=Object.keys(D.DIFFICULTIES);
      save.difficulty=choices[(choices.indexOf(save.difficulty)+1)%choices.length];
      write(); showLobby();
    });
    for (const b of dom.guideNav.children) b.addEventListener('click',()=>{
      tab=b.dataset.tab; paintGuide(); dom.guideContent.scrollTop=0;
    });
    window.addEventListener('resize',()=>{
      if (s.mode==='lobby') {
        pilotPicker.align(false); stagePicker.align(false);
      } else if (!dom.battle.hidden) {
        Renderer.resize(dom.gameCanvas,s);
        if (s.player) Renderer.renderGame(s);
      }
    });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
    window.addEventListener('blur',pause);
  }
  function direction() {
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    const up=keys.has('ArrowUp') || (keys.has('KeyW') && !s.suit.keys?.includes('W'));
    return {
      x:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),
      y:down('KeyS','ArrowDown')-Number(up),
      precision:!!down('ShiftLeft','ShiftRight')
    };
  }
  function activate(i) {
    if (s.mode!=='playing') return;
    Abilities.use(s,i);
    hud();
  }
  function action(code) {
    if (s.mode!=='playing') return;
    const index=code==='Space' ? 2 : D.SKILLS.findIndex((_,i)=>'Key'+D.skillKey(s.suit,i)===code);
    if (index>=0) activate(index);
  }
  function controls() {
    window.addEventListener('keydown',e=>{
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const code=e.code;
      if (!dom.guideModal.hidden) {
        if (code==='Escape') closeGuide();
        return;
      }
      if (s.mode==='lobby' && ['ArrowLeft','ArrowRight'].includes(code) && e.target!==dom.titleVolume) {
        const mission=dom.stageIndex.contains(e.target) || e.target===dom.stagePrev || e.target===dom.stageNext;
        e.preventDefault();
        (mission?stagePicker:pilotPicker).step(code==='ArrowLeft'?-1:1,true);
        return;
      }
      if (s.mode==='lobby' && code==='Enter' && (e.target===document.body || dom.suitIndex.contains(e.target) || dom.stageIndex.contains(e.target))) {
        e.preventDefault(); start(); return;
      }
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
    for (const [i,b] of [dom.btnSkill1,dom.btnSkill2,dom.btnUltimate].entries()) {
      b.addEventListener('pointerdown',e=>{
        if (e.button!==0 || b.disabled) return;
        e.preventDefault(); A.playUiClick(); activate(i);
      });
      b.addEventListener('click',e=>{ if (!e.detail) activate(i); });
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
      T.move(s,(e.clientX-drag.x)*drag.sx*D.TRACKING,(e.clientY-drag.y)*drag.sy*D.TRACKING);
      drag.x=e.clientX; drag.y=e.clientY;
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) {
      area.addEventListener(event,e=>{ if (drag?.id===e.pointerId) drag=null; });
    }
  }

  function mainLoop(now) {
    if (s.mode==='playing') {
      const dt=last===null ? 1/60 : T.clamp((now-last)/1000,0,.1);
      last=now;
      Campaign.advance(s,dt,direction());
      hud();
      Renderer.renderGame(s);
      if (s.mode==='result') result();
      else if (savedStage!==s.settlements) bank();
    }
    requestAnimationFrame(mainLoop);
  }
  cacheDomElements();
  load();
  Renderer.init(dom.gameCanvas);
  setupRoster(); settings(); menu(); controls();
  showLobby();
  requestAnimationFrame(mainLoop);
  return { getState:()=>s };
})(window.IronGame);
