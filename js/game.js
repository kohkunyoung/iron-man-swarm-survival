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
      logoChrome: 'chrome',
      logoFire: 'fire',
      bestScore: 'best-score',
      btnSound: 'btn-sound',
      titleVolume: 'title-volume',
      pilotPrev: 'pilot-prev',
      suitIndex: 'suit-index',
      pilotNext: 'pilot-next',
      stagePrev: 'stage-prev',
      stageIndex: 'stage-index',
      stageNext: 'stage-next',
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
      btnSkill3: 'btn-skill-3',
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
    dom.btnDifficulty.dataset.mode=save.difficulty;
    const mode=D.DIFFICULTIES[save.difficulty].name;
    dom.btnDifficulty.textContent=mode+' ›';
    dom.btnDifficulty.setAttribute('aria-label',mode+' · Change combat mode');
    refreshPilot();
    refreshStage();
  }
  function refreshPilot(animate=false) {
    const suit=D.SUITS[save.selectedSuit];
    pilotPicker.show(pilots.indexOf(suit.id),animate);
    pilots.forEach((id,i)=>{
      dom.suitIndex.children[i].firstElementChild.textContent=id===suit.id?'1P':String(i+1).padStart(2,'0');
    });
  }
  function refreshStage(animate=false) {
    stagePicker.show(save.selectedStage,animate);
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
    // Large, self-contained HTML builds can exceed CSS variable token limits.
    document.querySelector('.sky img').src=Stages.paths.title;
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
    set(dom.hudBoss,showBoss?(s.boss?.def||D.BOSSES[s.waveSeed]).name:'');
    set(dom.hudScore,digits(s.score));
    set(dom.hudBest,digits(Math.max(s.score,save.bestScore)));
    set(dom.hudLives,'✈ × '+s.lives);
    set(dom.hudGraze,'GRAZE '+s.grazes);
    set(dom.hudPower,s.power===D.SEEKER?'HOMING':'PWR '+s.power+'/'+(D.SEEKER-1));
    set(dom.hudSp,s.sp+' SP');
    const actions=D.actions(s.suit);
    dom.btnSkill3.hidden=actions.length===3;
    actions.forEach((skill,i)=>{
      const b=skill.id==='ultimate'?dom.btnUltimate:[dom.btnSkill1,dom.btnSkill2,dom.btnSkill3][i];
      b.disabled=!Abilities.ready(s,i);
      const charge=Math.min(100,Math.floor(100*s.sp/skill.cost))+'%';
      if (b.style.getPropertyValue?.('--charge')!==charge) b.style.setProperty('--charge',charge);
      if (b.dataset.pilot!==s.suit.id) {
        b.dataset.pilot=s.suit.id;
        b.style.setProperty('--tone',skill.color);
        b.title=skill.label+' · '+s.suit.skills[i]+' ('+skill.cost+' SP)';
        b.setAttribute('aria-label',b.title);
        set(b.firstElementChild,skill.label);
        set(b.lastElementChild,skill.cost+' SP');
      }
    });
  }

  function pause() {
    if (s.mode!=='playing') return;
    s.mode='paused'; clearInput(); A.stopBgm();
    dom.pauseLoadout.textContent=s.suit.name+' · '+s.map.name+' · '+s.difficulty.name+' / '+(s.power===D.SEEKER?'HOMING':'POWER '+s.power)+' · '+s.sp+' SP / '+
      D.actions(s.suit).map(({cost,label},i)=>label+' '+s.suit.skills[i]+' ('+cost+')').join(' · ');
    dom.pauseModal.hidden=false;
    dom.btnResume.focus();
  }
  function resume() {
    if (s.mode!=='paused') return;
    dom.pauseModal.hidden=true;
    s.mode='playing'; clearInput(); A.unlock(); A.startBgm();
    if (s.boss?.def.id==='usa_apache' && !s.boss.dead) A.rotor(true);
    if (s.phase==='approach') A.approach(s.waveSeed,s.clock);
    if (s.phase==='flyby') A.flyby(s.clock);
    if (s.wreck) A.defeat(s.wreck.boss.def.id,s.wreck.age);
  }
  function result() {
    clearInput(); bank(); A.stopBgm();
    dom.resultModal.classList.toggle('won',s.victory);
    dom.resultTitle.textContent=s.victory ? s.map.code+' MISSION CLEAR' : 'GAME OVER';
    dom.resultScore.textContent=digits(s.score);
    dom.resultStats.innerHTML='<div class="debrief">'+(s.victory?
      (s.continues?'MISSION COMPLETE':s.misses?'ONE CREDIT CLEAR':'NO MISS CLEAR')+' &nbsp; · &nbsp; '+s.summary.rate+'% DESTROYED':
      s.map.code+' &nbsp; / &nbsp; '+(s.sector?.title||s.map.zone))+'</div>'+[
      ['Pilot',s.suit.call],['Mission',s.map.country],['Bosses',s.defeated.length+' / '+s.map.bosses.length],['Kills',s.kills],['Parts destroyed',s.parts],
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
          const route=ch.bosses.flatMap((id,i)=>{
            const mid=ch.sectors?.[i].midboss;
            return mid?[mid,id]:[id];
          }).map(id=>D.BOSSES[id].name).join(' → ');
          return '<div class="row"><span class="badge" data-stars="'+ch.stars+'">'+ch.code+'</span><div>'+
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
        '<p>Only the center of your pilot takes a hit. Graze bullets for 100 points each. A hit with no spare lives ends the run.</p>'+
        Object.entries(D.ITEMS).map(([id,v])=>row(id,v.name,v.info)).join('')+
        D.actions(suit).map(({cost,color,label,id,key},i)=>'<div class="row"><span class="badge" style="--tone:'+color+'">'+label+'</span><div>'+
          suit.skills[i]+'<small>'+cost+' SP'+(id==='ultimate'?' · '+key+' or Space':'')+'</small></div></div>').join('')+
        (suit.id==='kizaru'?'<p>Build five parallel beams, then upgrade to a single guided beam that stops at the first target. Q detonates ahead. W sweeps right to left, destroying regular enemies and damaging bosses. Ult fires 250 shots.</p>':'<p>Infinity slows nearby bullets by up to 25%. Q knocks enemies back. W uses Blue to pull enemies into a vortex. E fires Hollow Purple straight ahead. R slows the entire field and hits all enemies. At full power, five seekers track enemies and stop on contact.</p>')+
        '<p>Destroy artillery or missile launchers before they fire. Dodge torpedoes and the Ford’s marked laser sweep. Avoid red lines and impact circles. Slip through the gaps in the F-47’s pulse rings. Reach the cyan circle for 1,000 points. When the B-21 vanishes in combat, dodge the bombs until its outline flickers back.</p>'+
        '<p>Hit anywhere on the hull. Target mounts to disable attacks. Stop Fujian’s launches by destroying its three catapults. Destroy every mount for 7,500 points.</p>';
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
      if (s.boss?.def.id==='usa_apache' && !s.boss.dead) A.rotor(true);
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
    const up=keys.has('ArrowUp');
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
    const actions=D.actions(s.suit);
    const index=code==='Space' ? actions.length-1 : actions.findIndex(skill=>'Key'+skill.key===code);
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
