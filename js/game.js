/* 브라우저 진입점. 메인 루프와 DOM, 스테이지 선택, 키보드·터치, 저장소를 처리한다. */
'use strict';
window.IronGame.Game = (function ({Data:D, Progression:P, Stages, Renderer, Campaign, Abilities, Tactics:T, Audio:A}) {
  const dom={}, keys=new Set(), pilots=Object.keys(D.SUITS);
  let s={mode:'lobby'}, save, blocked=false, last=null, drag=null, tab='guide', focusBeforeGuide;
  let savedStage=0, lastStage=-1;
  function cacheDomElements() {
    const ids = {
      saveNotice: 'save-notice',
      lobby: 'lobby',
      bestScore: 'best-score',
      btnSound: 'btn-sound',
      suitIndex: 'suit-index',
      shotName: 'shot-name',
      bombName: 'bomb-name',
      stageIndex: 'stage-index',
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
      hudChain: 'hud-chain',
      hudGraze: 'hud-graze',
      gameCanvas: 'game-canvas',
      hudPower: 'hud-power',
      hudSub: 'hud-sub',
      hudBombs: 'hud-bombs',
      btnDash: 'btn-dash',
      btnSkill1: 'btn-skill-1',
      btnSkill2: 'btn-skill-2',
      btnBomb: 'btn-bomb',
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
      btnLoop: 'btn-loop',
      btnResultLobby: 'btn-result-lobby',
      btnRetry: 'btn-retry',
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
    A.stopBgm();
    dom.lobby.hidden=false;
    dom.battle.hidden=dom.pauseModal.hidden=dom.resultModal.hidden=true;
    dom.bestScore.textContent=digits(save.bestScore);
    dom.btnDifficulty.textContent=D.DIFFICULTIES[save.difficulty].name+' ›';
    const suit=D.SUITS[save.selectedSuit];
    dom.shotName.textContent=suit.shot;
    dom.bombName.textContent=suit.bomb;
    pilots.forEach((id,i)=>{
      const button=dom.suitIndex.children[i], selected=id===suit.id;
      button.setAttribute('aria-pressed',String(selected));
      button.firstElementChild.textContent=selected?'1P':'0'+(i+1);
    });
    const map=D.CHAPTERS[save.selectedStage];
    const finalBoss=D.BOSSES[map.bosses.at(-1)].name;
    dom.stageBrief.textContent=map.sectors ? '[USA 미국 · 최고난도] M1A2 → 포드 → B-21 → F-47' : '['+map.code+' '+map.country+'] '+map.hazardName+' · '+finalBoss;
    D.CHAPTERS.forEach((_,i)=>{
      const button=dom.stageIndex.children[i];
      if (button) button.setAttribute('aria-pressed',String(i===save.selectedStage));
    });
  }
  function select(id) {
    if (s.mode!=='lobby') return;
    save.selectedSuit=id;
    A.playUiClick(); write(); showLobby();
  }
  function selectStage(index) {
    if (s.mode!=='lobby') return;
    save.selectedStage=(index+D.CHAPTERS.length)%D.CHAPTERS.length;
    A.playUiClick(); write(); showLobby();
  }
  function setupRoster() {
    document.documentElement.style.setProperty('--title','url("'+Stages.paths.title+'")');
    pilots.forEach(id=>{
      const suit=D.SUITS[id];
      const b=document.createElement('button');
      b.className='card';
      b.style.setProperty('--tone',suit.color);
      b.innerHTML='<span></span><img alt="" src="'+Stages.paths[id+'Portrait']+'"><strong>'+suit.name+'<small>'+suit.call+'</small></strong>';
      b.addEventListener('click',()=>select(id));
      dom.suitIndex.appendChild(b);
    });
    D.CHAPTERS.forEach((ch,i)=>{
      const b=document.createElement('button');
      b.className='stage-btn';
      b.dataset.stage=String(i);
      b.setAttribute('aria-label',ch.country+' 스테이지 선택');
      b.innerHTML=ch.code+'<small>'+ch.country+'</small>';
      b.addEventListener('click',()=>selectStage(i));
      dom.stageIndex.appendChild(b);
    });
  }
  function clearInput() { keys.clear(); drag=null; last=null; }
  function start(loop) {
    A.unlock(); clearInput();
    dom.lobby.hidden=dom.resultModal.hidden=dom.pauseModal.hidden=true;
    dom.battle.hidden=false;
    Renderer.resize(dom.gameCanvas,loop ? s : null);
    if (loop) {
      if (!Campaign.nextLoop(s)) return;
    } else {
      s=Campaign.start(save);
      savedStage=0;
    }
    lastStage=-1;
    A.startBgm();
    hud();
    Renderer.renderGame(s);
  }
  function subName() {
    if (!s.sub) return '미장착';
    return D.ITEMS[s.sub][s.rank===2?'sub':'name'];
  }
  function hud() {
    if (lastStage!==s.chapter) {
      lastStage=s.chapter;
      const step=Campaign.stepOf(s)+1;
      dom.hudStage.textContent=s.map.code+' '+(s.loop===1?'':s.loop+'-')+step+'/7';
    }
    function set(el,value) { if (el.textContent!==value) el.textContent=value; }
    set(dom.hudScore,digits(s.score));
    set(dom.hudBest,digits(Math.max(s.score,save.bestScore)));
    set(dom.hudLives,'✈ × '+s.lives);
    set(dom.hudChain,'CHAIN ×'+s.chain+'  ◆'+s.medal);
    set(dom.hudGraze,s.boost>0 ? 'RUSH '+s.boost.toFixed(1) : 'SP '+s.special+'%');
    set(dom.hudPower,'POWER '+(s.power===4?'MAX':s.power));
    set(dom.hudSub,s.sub ? '['+s.sub+'] '+(s.rank===2?'MAX':'Ⅰ') : 'SUB –');
    dom.hudSub.style.color=s.sub?D.ITEMS[s.sub].color:'#99a1c3';
    set(dom.hudBombs,'💣 ×'+s.bombs);
    const lock=s.phase==='clear' || s.phase==='flyby';
    dom.btnBomb.disabled=lock || !s.bombs || s.bombTime>0;
    dom.btnDash.disabled=lock || s.player.cool>0;
    set(dom.btnDash.firstElementChild,s.player.cool>0 ? s.player.cool.toFixed(1) : '↻');
    [dom.btnSkill1,dom.btnSkill2].forEach((b,i)=>{
      const id=s.slots[i];
      b.disabled=lock || !id;
      if (b.dataset.item!==(id||'')) {
        b.dataset.item=id||'';
        b.style.setProperty('--tone',id?D.ITEMS[id].color:'#8598b8');
        b.setAttribute('aria-label',id ? s.suit[id]||D.ITEMS[id].name : '빈 전술 슬롯 '+(i+1));
        set(b.firstElementChild,id || '–');
      }
    });
  }

  function pause() {
    if (s.mode!=='playing') return;
    s.mode='paused'; clearInput(); A.stopBgm();
    dom.pauseLoadout.textContent=s.suit.name+' · '+s.map.name+' · '+s.difficulty.name+' / POWER '+s.power+' · '+subName()+
      ' / '+s.slots.map(id=>id ? s.suit[id]||D.ITEMS[id].name : '빈 슬롯').join(' · ');
    dom.pauseModal.hidden=false;
    dom.btnResume.focus();
  }
  function resume() {
    if (s.mode!=='paused') return;
    dom.pauseModal.hidden=true;
    s.mode='playing'; clearInput(); A.unlock(); A.startBgm();
    if (s.phase==='flyby') A.flyby(s.clock);
  }
  function result() {
    clearInput(); bank(); A.stopBgm();
    const step=Campaign.stepOf(s)+1;
    dom.resultTitle.textContent=s.victory ? (s.loop===1?'1CC 승리':s.loop+'-ALL') : 'GAME OVER';
    dom.resultScore.textContent=digits(s.score);
    dom.resultStats.innerHTML=[
      ['최종 작전 구역',s.map.code+' ('+s.loop+'-'+step+')'],['격추 수',s.kills],['기함 부위 봉인',s.parts],
      ['그레이즈',s.grazes],['골드바 최대 체인','×'+s.bestChain],['비행 시간',Math.floor(s.time)+'초']
    ].map(([label,n])=>'<div class="stat"><span>'+label+'</span><strong>'+n+'</strong></div>').join('');
    dom.btnLoop.hidden=!s.victory;
    dom.btnLoop.textContent=(s.loop+1)+'주차 도전 ▶';
    dom.resultModal.hidden=false;
    (s.victory?dom.btnLoop:dom.btnRetry).focus();
  }
  function paintGuide() {
    const suit=D.SUITS[save.selectedSuit];
    for (const b of dom.guideNav.children) b.classList.toggle('current',b.dataset.tab===tab);
    const row=(id,name,desc)=>'<div class="row">'+badge(id)+'<div>'+name+'<small>'+desc+'</small></div></div>';
    if (tab==='theaters') {
      dom.guideContent.innerHTML='<h3>7개국 전장 및 현존·개발 중 실전 병기</h3>'+
        '<p>로비에서 원하는 출격 국가를 선택하면 해당 국가부터 7개국 전장을 순회 돌파합니다.</p>'+
        D.CHAPTERS.map(ch=>{
          const route=ch.bosses.map(id=>D.BOSSES[id].name).join(' → ');
          return '<div class="row"><span class="badge" style="--tone:#67ecff">'+ch.code+'</span><div>'+
            ch.country+' · '+ch.zone+' <em>'+route+'</em>'+
            '<small>편대: '+ch.units+' / 기습 무기: '+ch.hazardName+'</small></div></div>';
        }).join('');
    } else if (tab==='records') {
      dom.guideContent.innerHTML='<h3>전체 최고 전적 · 순수 실력 모드</h3>'+
        '<p>최고 점수 '+digits(save.bestScore)+' · 최다 격추 '+save.bestKills+'기 · 최장 비행 '+Math.floor(save.bestTime)+'초</p>'+
        pilots.map(id=>{
          const p=D.SUITS[id], r=save.records[id];
          const bestLoop=r.loop>1 ? r.loop+'-ALL' : r.wins>0 ? '1CC' : '미완주';
          return '<div class="row"><span class="badge" style="--tone:'+p.color+'">'+(id==='kizaru'?'K':'G')+'</span><div>'+
            p.name+' <em>'+bestLoop+'</em><small>최고 '+digits(r.score)+' · 누적 격추 '+r.total+'기 · 완주 '+r.wins+'회 · 최장 '+Math.floor(r.time)+'초</small></div></div>';
        }).join('')+
        '<p>영구 스탯 강화 없이 모든 출격이 동일한 조건(예비기 3 · 봄 2 · 파워 1)에서 시작합니다.</p>';
    } else {
      dom.guideContent.innerHTML='<h3>'+suit.name+' · '+suit.shot+'</h3><p>자동 사격 · 드래그 또는 WASD / 방향키 이동 · Shift 정밀 이동 · X 배럴 롤 · Q / Space 봄 · E / R 전술 · Esc 일시정지</p>'+
        '<p>중앙의 하늘색 점만 보호하세요. 적탄을 10번 스치면 4초 동안 연사가 빨라집니다. 예비기 0에서 한 번 더 맞으면 종료됩니다.</p>'+
        '<p>같은 원거리 서브 무기를 두 번 주우면 진화합니다. 다른 종류를 주우면 교체됩니다. 전술 슬롯이 가득 차면 먼저 하나 사용하세요.</p>'+
        Object.entries(D.ITEMS).map(([id,v])=>row(id,v.name,id==='B'?suit.bomb+' · '+v.info:suit[id]||v.info)).join('')+
        '<p>편대 구간 중 국가별 극초음속 미사일·전자기 레일건·고출력 레이저 예고선이 뜨면 즉시 궤적 밖으로 이탈하세요.</p>'+
        '<p>기함의 좌우 무장 포탑과 추진기를 정면에서 파괴하면 해당 탄막이 봉인됩니다. 일본 ASEV와 유럽 FCAS 지휘기의 부위를 전멸시키면 1UP이 출현합니다.</p>';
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
    for (const [el,key] of [[dom.musicLevel,'music'],[dom.sfxLevel,'sfx'],[dom.fxOpacity,'opacity'],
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
    dom.btnStartGame.addEventListener('click',()=>start(false));
    dom.btnRetry.addEventListener('click',()=>start(false));
    dom.btnLoop.addEventListener('click',()=>start(true));
    dom.btnResultLobby.addEventListener('click',showLobby);
    dom.btnPauseLobby.addEventListener('click',showLobby);
    dom.btnPause.addEventListener('click',pause);
    dom.btnResume.addEventListener('click',resume);
    dom.btnHelp.addEventListener('click',()=>openGuide('guide'));
    dom.btnCloseGuide.addEventListener('click',closeGuide);
    dom.btnSound.addEventListener('click',()=>{
      save.muted=A.toggleMute(); dom.mute.checked=save.muted;
      applyOptions(); write(); A.playUiClick();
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
      if (!dom.battle.hidden) {
        Renderer.resize(dom.gameCanvas,s);
        if (s.player) Renderer.renderGame(s);
      }
    });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
    window.addEventListener('blur',pause);
  }
  function direction() {
    const down=(a,b)=>Number(keys.has(a)||keys.has(b));
    return {
      x:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),
      y:down('KeyS','ArrowDown')-down('KeyW','ArrowUp'),
      precision:!!down('ShiftLeft','ShiftRight')
    };
  }
  function action(code) {
    if (s.mode!=='playing') return;
    if (code==='KeyX') {
      const {x,y}=direction();
      if (x || y) {
        const length=Math.hypot(x,y);
        s.player.dx=x/length; s.player.dy=y/length;
      }
      Abilities.dash(s);
    }
    if (code==='KeyQ' || code==='Space') Abilities.bomb(s);
    if (code==='KeyE' || code==='KeyR') Abilities.use(s,code==='KeyE'?0:1);
    hud();
  }
  function controls() {
    window.addEventListener('keydown',e=>{
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const code=e.code;
      if (!dom.guideModal.hidden) {
        if (code==='Escape') closeGuide();
        return;
      }
      if (s.mode==='lobby' && ['ArrowLeft','ArrowRight'].includes(code)) {
        e.preventDefault();
        if (dom.stageIndex.contains(e.target)) {
          selectStage(save.selectedStage+(code==='ArrowLeft'?-1:1));
        } else {
          const i=pilots.indexOf(save.selectedSuit)+(code==='ArrowLeft'?-1:1);
          select(pilots[(i+pilots.length)%pilots.length]);
        }
        return;
      }
      if (s.mode==='lobby' && code==='Enter' && (e.target===document.body || dom.suitIndex.contains(e.target) || dom.stageIndex.contains(e.target))) {
        e.preventDefault(); start(false); return;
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
    for (const [b,code] of [[dom.btnDash,'KeyX'],[dom.btnBomb,'KeyQ'],[dom.btnSkill1,'KeyE'],[dom.btnSkill2,'KeyR']]) {
      b.addEventListener('pointerdown',e=>{
        if (e.button!==0 || b.disabled) return;
        e.preventDefault(); action(code);
      });
      b.addEventListener('click',e=>{ if (!e.detail) action(code); });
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
