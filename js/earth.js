/* Campaign shell. One animation loop, one input owner and one checkpoint
   writer. The flight model and film playheads never run concurrently. */
'use strict';
window.IronGame.Earth=(function({Data:D,EarthStory:N,EarthLog:L,EarthScenes:Scenes,
  EarthFlight:F,EarthArt:V,EarthSound:S,Selection,Stages,Audio:A}){
  // Chapters share their paper, portraits and rig. Warm the next
  // flight while the player reads, keeping neither end of the campaign
  // resident for the full trip. A direct replay goes through the same gate.
  const scenery=[
    'eArcadia eWings eMira eHands eVoyage eDispatch eLead usa_terminator',
    'eBridge eDesks eDispatch eIgnition eLead ePlaces eSalvo eVoyage usa_terminator',
    'eDispatch eHands eIgnition eLead eResolve eWings usa_orbit usa_terminator',
    'eDispatch eFields eLead ePlaces eVoyage eWings',
    'eMechanic eFields eLead eRack eSpray eWings link_boat usa_ford usa_raptor',
    'eDispatch eFields ePlaces eRack eSpray eWings link_j20',
    'eDispatch eFields ePlaces eRack eSpray eWings felon link_boat link_j20 tridentFrame usa_raptor',
    'eBridge eFields eLead ePlaces eRack eSpray eWings felon link_j20 trident tridentFrame usa_raptor',
    'eMira ePlaces usa_starship usa_terminator',
    'eDocks eGantry ePlaces usa_starship usa_terminator',
    'eDispatch eDocks eGantry eLead ePlaces eSkiffs eWings usa_starship usa_terminator',
    'eDispatch eDocks eGantry eIgnition eLead ePlaces eRack eSkiffs eSpray eWings trident tridentFrame usa_orbit usa_starship usa_terminator',
    'eBridge eDesks ePlaces eConnector',
    'eArcadia eWings eDispatch eDocks eGantry eHands eLead eMira eVoyage usa_starship',
    'eDispatch eDocks eIgnition eLead ePlaces eVoyage eWings usa_starship eArrival eMechanic eConnector'
  ];
  function kit(ch){
    const list=['eCover','eFleet','eLink','combat',...scenery[ch].split(' ')];
    const suit=D.SUITS[save.selectedSuit];
    if(suit.id!=='kizaru')list.push(suit.id+'Portrait');
    if(ch===0 || ch===13)list.push(suit.id+'Flight');
    else if(ch>=2 && ch<=7 || ch===10 || ch===11){
      const pilot=suit.tech?[suit.id+'Action','tricks','rush']:
        suit.id==='gojo'?['infinity','sorcery']:['techniques','yasakani','sunburst'];
      list.push(suit.id+'Flight','pilots','elements','badges','heavyFX','flare','blast','wreck','foam','loadout',...pilot);
    }
    if(ch>=4&&ch<=6)list.push('eSquall');
    if([0,2,4,5,12].includes(ch))list.push('eWitness');
    if([6,7,8,11,14].includes(ch))list.push('eEvidence');
    return list;
  }
  const {chapters,nodes,lookup,number}=N;
  const names={...N.speakers};
  const difficulty={standard:'표준',overload:'과부하',apocalypse:'종말'};
  const skillNames={kizaru:['손끝 레이저','천총운검','야타의 거울','팔척경곡옥']};
  const skillName=(suit,i)=>(skillNames[suit.id]||suit.skills)[i];
  const skills=['KeyQ','KeyW','KeyE','KeyR'];
  const fmt=n=>String(Math.floor(n)).padStart(2,'0');
  const duration=t=>fmt(t/6000)+':'+fmt((t/100)%60);
  const quote=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  const btn=(name,body,cls='',title='')=>'<button type="button" data-do="'+name+'" class="'+cls+'"'+
    (title?' aria-label="'+quote(title)+'"':'')+'>'+body+'</button>';
  const primary=(action,body)=>btn(action,body+'<span aria-hidden="true">›</span>','e-go');
  const controls=()=>btn('pause','','e-pause','이야기 일시정지');
  let root,ui,sheet,canvas,g,save,write,exit,log,node,film,flight,last,sceneTime,mode='closed',overlay='',
    overlayParent='',drag,choice,serial=0,tickDebt=0,banner,transition,abort,buffer;
  let stored=true;
  const storageNote=()=>stored?'':'<p class="e-storage" role="status">진행 상황을 저장할 수 없습니다. 이 탭을 닫지 마세요.</p>';
  const keys=new Set();
  const state=()=>({mode,node,film,flight,log,overlay,choice,sceneTime,events:node?L.events(node):null,
    day:node?Scenes.date(node,film?.k||0):null,sound:S.now()});
  function clearInput(){drag=null;keys.clear();tickDebt=0;}
  function commit(){
    if(!L.commit(log,node,flight,choice))return;
    checkpoint();
    if(log.replay && !log.continuous && lookup[log.at].ch!==node.ch)return board();
    enter(lookup[log.at]);
  }
  function checkpoint() {L.checkpoint(save,log);if(!log.replay)write();}
  function remember(m) {
    L.record(log,node,m);
    checkpoint();
  }
  // Keep hit tests, camera coordinates and physical input independent of
  // the render budget. Only downshift on sustained slow play, never on one
  // asset upload or a tab resume. Restore quality between sorties.
  let nativeUnit=30,flightUnit=30,frameWindow=0,samples=0,fastTime=0;
  function resizeSurface(unit){
    if(canvas.width===21*unit && canvas.height===37*unit)return;
    canvas.width=21*unit;canvas.height=37*unit;
  }
  function adapt(dt){
    if(sceneTime<.6 || flight.grid || flight.finish || dt<=0 || dt>.22)return;
    // Clamping prevents a single OS pause from changing the resolution.
    frameWindow+=Math.min(.072,dt);samples++;
    if(frameWindow<1.85)return;
    const fps=samples/frameWindow;
    fastTime=fps>=51?fastTime+frameWindow:0;
    frameWindow=samples=0;
    if(fps<32 && flightUnit>24){
      flightUnit=Math.max(24,flightUnit-5);
      resizeSurface(flightUnit);
    }
  }
  function change(name,fade=.31) {
    if(mode!=='loading' && mode!=='closed' && g && fade && !save.reducedEffects){
      if(!buffer)buffer=document.createElement('canvas');
      buffer.width=canvas.width;buffer.height=canvas.height;
      buffer.getContext('2d').drawImage(canvas,0,0);
      transition=fade;
    } else transition=0;
    if(mode==='fly' && fastTime>=6)flightUnit=Math.min(nativeUnit,flightUnit+5);
    fastTime=frameWindow=samples=0;
    resizeSurface(name==='fly' && !node.quiet?flightUnit:nativeUnit);
    clearInput();sceneTime=0;choice=null;last=undefined;mode=name;
    overlay=overlayParent='';sheet.hidden=true;sheet.replaceChildren();ui.inert=false;
    ui.className='earth-interface e-'+mode;
    ui.style.removeProperty('--e-enter');
    ui.replaceChildren();root.dataset.page=name;
    banner=null;A.guidedBeam();S.cut();
    if(name!=='act')film=null;
    if(name!=='fly' && name!=='failed')flight=null;
  }
  let active=-1,pendingStart=null;
  const loaded=new Set(),owned=new Set();
  function keep(wanted){
    const drop=[];
    for(const key of owned)if(!wanted.has(key)){
      drop.push(key);owned.delete(key);loaded.delete(key);
    }
    Stages.storyRelease(drop);V.trim(wanted);
  }
  function stage(ch) {
    if(active===ch)return;
    active=ch;
    const key=++serial;
    const page=kit(ch),next=ch+1<chapters.length?kit(ch+1):[];
    keep(new Set([...page,...next]));
    const cold=next.filter(k=>!loaded.has(k));
    cold.forEach(k=>owned.add(k));
    // The foreground load will retry an unavailable file, giving a failed
    // request a second chance before showing a recoverable error.
    Stages.storyArt(cold,(_a,_b,k)=>loaded.add(k),()=>key===serial,2).catch(()=>{});
  }
  async function load(startAt=null,play=false) {
    const resume=startAt||lookup[L.read(save).at],ch=resume.ch;
    const initial=mode==='closed'||!loaded.size;
    active=-1;
    pendingStart={startAt,play};
    change('loading');
    ui.innerHTML='<div class="e-loader"><p>ROSTER RIFT</p><h2>지구의 적</h2>'+
      '<progress max="1" value="0"></progress><p class="e-progress" role="status">비행 기록을 여는 중</p>'+
      btn('exit','타이틀로')+'</div>';
    const task=++serial,valid=()=>task===serial&&mode==='loading';
    const paths=kit(ch).filter(k=>!loaded.has(k));
    keep(new Set(kit(ch)));
    paths.forEach(k=>owned.add(k));
    let timer;
    try {
      // Limit inactivity, not the total transfer time on cellular data.
      let extend;
      const stall=new Promise((_,no)=>{
        extend=()=>{clearTimeout(timer);timer=setTimeout(()=>no(Error('비행 자료를 불러올 수 없습니다.')),30000);};
        extend();
      });
      const show=(pos,count,k)=>{
        if(!valid())return;
        extend();loaded.add(k);
        ui.querySelector('progress').value=pos/count;
        ui.querySelector('.e-progress').textContent=pos<count?'비행 준비 중  '+pos+' / '+count:'마지막 점검 중';
      };
      const ready=Promise.all([V.prime(),Stages.storyArt(paths,show,valid),initial?S.init(save):null,document.fonts?.ready,
        document.fonts?.load?.('600 18px "Rift Hangul"','지구의 적').catch(()=>{})]);
      await Promise.race([ready,stall]);
      if(!valid())return;
      pendingStart=null;stage(ch);
      if(startAt)enter(startAt,play);
      else board();
    } catch(err) {
      if(!valid())return;
      mode='error';
      const cause=err.message?.match(/^Cannot load (\w+)$/);
      const detail=cause?'화면 자료를 불러오지 못했습니다. ('+cause[1]+')':'비행 자료를 불러오지 못했습니다. 다시 시도해 주세요.';
      ui.innerHTML='<section class="e-loader"><h2>신호 두절</h2><p>'+detail+'</p>'+
        primary('reload','다시 시도')+btn('exit','메인 메뉴')+'</section>';
    } finally {clearTimeout(timer);}
  }
  function quickStat(carry){
    return '<div class="e-stats"><span>비행 시간 <b>'+duration(carry.elapsed)+'</b></span><span>무인기 격추 <b>'+
      carry.kills+'</b></span><span>구조 <b>'+carry.rescues+'</b></span></div>';
  }
  function chapterName(n) {return number(n.ch)+'  /  '+chapters[n.ch].title;}
  function board(){
    log=L.read(save);node=lookup[log.at];
    if(!kit(node.ch).every(k=>loaded.has(k)))return load();
    stage(node.ch);
    change('board');
    S.score('room');S.bed('');
    const c=chapters[node.ch],ended=node.kind==='ticket';
    const available=log.started && !ended;
    ui.innerHTML='<div class="e-title"><span>ROSTER RIFT</span><h1>ENEMY<br><i>OF</i> EARTH</h1>'+
      '<p>지구의 적　 /　 2049</p></div>'+
      '<div class="e-bottom e-menu"><div class="e-kicker">'+N.pilotName(D.SUITS[save.selectedSuit])+'  ·  '+
      difficulty[save.difficulty]+'  ·  '+save.pace+'×</div>'+
      storageNote()+'<h3>'+(ended?'001편 운항 완료':available?chapterName(node):'불 꺼진 아홉 도시, 멈춰 선 막차.')+'</h3>'+
      '<div class="e-spine" aria-label="진행도">'+chapters.map((o,j)=>'<i class="'+
      (j<c.index||ended?'done':j===c.index?'live':'')+'"></i>').join('')+'</div>'+
      primary('launch',ended?'탑승권 보기':available?'이어하기':'이야기 시작')+
      '<div class="e-row">'+btn('index','챕터')+btn('settings','설정')+btn('exit','뒤로')+'</div>'+
      (S.failure().length?'<small>일부 소리를 불러오지 못했습니다.</small>':'')+'</div>';
    paint();
  }
  function start() {
    log.started=true;checkpoint();enter(node);
  }
  function enter(next,play=false){
    if(!kit(next.ch).every(k=>loaded.has(k)))return load(next,play);
    stage(next.ch);
    node=next;
    const n=node;
    if(n.kind==='fly' && !play){
      // First-view combat briefings precede the cut or happen over the
      // previous tableau. Never interrupt the handoff to Unison or Cabin 4.
      const immediate=['brace','unison','pursuit','leaders','rail','relay','hangar','connect','guard'];
      if(!immediate.includes(n.id))return briefing();
    }
    if(n.kind==='fly')return fly();
    if(n.kind==='report')return report();
    if(n.kind==='ticket')return boarding();
    change('film',n.kind==='cut'?.05:.42);
    film=Scenes.build(n,save);Scenes.advance(film,0);
    S.score(n.score,n.kind==='fusion'?2:null);
    S.bed(Scenes.ambient(n,film.line?.beat));
    if(n.kind==='fusion')A.approach('trident',0,1,true);
    if(n.kind==='cut'||n.kind==='fusion')S.warm(n.kind==='cut'?'pulse':'lock');
    else {
      const future=nodes.slice(n.index+1).find(x=>x.score && x.score!==n.score);
      if(future)S.warm(future.score);
    }
    ui.innerHTML=controls()+'<div class="e-film-nav">'+btn('skip',n.kind==='roll'?'탑승권':'장면 건너뛰기','e-skip')+
      (n.kind==='film'?btn('next','다음  ›','e-advance'):'')+'</div>'+
      '<span role="status" class="e-live"></span>';
    paint();
  }
  function briefing(){
    change('brief');
    const chapter=chapters[node.ch],suit=D.SUITS[save.selectedSuit];
    S.score(node.score);S.bed(node.area==='mine'?'mine':'air');
    ui.innerHTML=controls()+'<div class="e-head"><p>'+Scenes.stamp(Scenes.date(node))+'   /   '+chapter.place+'</p>'+
      '<h2>'+chapterName(node)+'</h2></div><div class="e-bottom e-briefing">'+
      '<div class="e-kicker">'+(node.tow?'구조   /   현지 전력 사용':node.ace?'요격   /   무인기 편대':'비행 지시')+'</div>'+
      '<h3>'+node.goal+'</h3><p>'+F.briefs[node.id]+'</p>'+
      (node.id==='lane'?'<div class="e-inset">'+
        (suit.id==='kizaru'?'W로 날아오는 탄을 지울 수 있습니다. 점선을 지켜보세요.':'여객기가 지나갈 때까지 점선 아래에 머무세요.')+
        '</div>':node.quiet?'<div class="e-inset">화면 어디든 드래그해 이동하세요. 견인 줄이 팽팽해지지 않게 조금씩 움직이세요.</div>':
        '<div class="e-brief-skills">'+D.actions(suit).map((a,i)=>'<span style="--c:'+a.color+'"><b>'+a.key+
          '</b> '+skillName(suit,i)+'</span>').join('')+'</div>')+
      (suit.id==='kizaru' && !node.quiet && node.id!=='lane'?
        '<div class="e-row">'+btn('guide','기술 안내')+primary('fly',node.ace?'교전 시작':'비행 시작')+'</div>':
        primary('fly',node.ace?'교전 시작':'비행 시작'))+'</div>';
    paint();
  }
  function fly(){
    change('fly',['unison','brace','pursuit'].includes(node.id)?.07:.29);
    flight=F.create(save,node,log.carry,remember);
    S.score(node.score);S.bed(node.area==='mine'?'mine':['orbit','escape'].includes(node.area)?'orbit':'sea');
    const suit=flight.suit;
    ui.innerHTML=controls()+'<div class="e-controls">'+(node.quiet?'<span class="e-help">드래그로 이동   /   현지 전력 사용</span>':
      '<div class="e-keys">'+D.actions(suit).map((a,i)=>node.id==='lane' && (suit.id!=='kizaru'||i!==1)?'':'<button class="e-skill" style="--c:'+a.color+'" data-skill="'+i+'" aria-label="'+
        quote(skillName(suit,i))+' · '+a.key+' · '+a.cost+' SP"><i>'+Selection.icon(a.id,suit.id)+'</i><b>'+
        a.label+'</b><small>'+a.cost+'</small>'+(a.id==='ultimate'?'<span class="e-cooling" hidden></span>':'')+'</button>').join('')+
        '</div>'+(node.id==='lane'?'<div class="e-safety">민항기 통과 중<br><b>사격 보류</b></div>':'')+
        '<div class="e-meter"><div><b></b><span>SP</span></div><i></i></div>')+'</div>';
    if(!node.quiet)banner={heat:ui.querySelector('.e-cooling'),sp:ui.querySelector('.e-meter b'),fill:ui.querySelector('.e-meter i'),buttons:[...ui.querySelectorAll('[data-skill]')]};
    syncSkills();paint();
  }
  function syncSkills(){
    if(!banner)return;
    const s=flight;
    if(banner.value!==s.sp){
      banner.value=s.sp;banner.sp.textContent=s.sp;
      banner.fill.style.setProperty('--fill',(100*s.sp/D.SP_CAP)+'%');
    }
    banner.buttons.forEach(b=>{
      const i=Number(b.dataset.skill),disabled=!F.canCast(s,i);
      if(b.disabled!==disabled)b.disabled=disabled;
    });
    if(banner.bonus!==s.reflected){
      banner.bonus=s.reflected;
      ui.classList.toggle('e-reflected',s.reflected);
      const tip=banner.buttons[0];
      if(tip?.dataset.skill==='0' && s.suit.id==='kizaru')
        tip.setAttribute('aria-label',skillName(s.suit,0)+' · Q · '+D.actions(s.suit)[0].cost+' SP'+(s.reflected?' · 피해량 50% 증가':''));
    }
    const remaining=!s.finish && !s.ultimateTime?Math.ceil(s.recharge*10):0;
    if(banner.heat && banner.tenths!==remaining){
      banner.tenths=remaining;
      banner.heat.hidden=!remaining;
      banner.heat.textContent=remaining?(remaining/10).toFixed(1)+'s':'';
      if(remaining)banner.heat.style.setProperty('--time',Math.min(100,remaining*2.5)+'%');
    }
    const banked=!!s.boss?.charged;
    if(banner.charged!==banked){
      banner.charged=banked;
      ui.classList.toggle('e-charged',banked);
    }
  }
  function failed(){
    change('failed');S.score('');S.bed('');
    ui.innerHTML='<div class="e-bottom"><div class="e-kicker">재도전 가능   /   '+chapterName(node)+'</div>'+
      '<h2>신호 두절</h2><p>'+quote(flight.reason)+'</p><p>'+F.briefs[node.id]+'</p>'+primary('retry','여기서 재도전')+
      btn('board','이야기 메뉴')+'</div>';
    paint();
  }
  function filmEnd() {
    if(!node.act)return commit();
    change('act');
    const end=film.total;
    // Seeking past a scene lands on its interaction, never on its outcome.
    film.events=[];film.cursor=0;Scenes.advance(film,end);
    ui.innerHTML=controls()+
      (node.id==='choice'?'<button class="e-switch e-salvage" aria-label="광역 인양 장치 켜기" data-do="act"></button>':'')+
      (node.id==='invitation'?'<button class="e-switch e-invite" data-do="act" aria-label="호놀룰루 초대 수락"></button>':'')+
      (node.switch?'<button class="e-switch" aria-label="'+node.act+'" data-do="act"><span></span></button>':'')+
      '<div class="e-decision">'+primary('act',node.act)+'</div>';
    paint();
  }
  function act(){
    if(node.switch && node.id!=='ignite')S.cue('switch');
    else if(node.id==='choice')S.cue('hold');
    else S.cue('acquire');
    commit();
  }
  function report(){
    change('report');S.bed('');
    const ch=chapters[node.ch],pair=F.refit[node.id],peace=node.id==='peace';
    S.score(peace?'':node.ch===13?'dawn':'room');
    const boardText=
      '<div class="e-head"><p>'+Scenes.stamp(Scenes.date(node))+'    /    비행 기록 '+number(node.ch)+'</p><h2>'+ch.title+'</h2></div>'+
      '<div class="e-bottom"><div class="e-pair"><span>지구 속보</span><p>'+ch.news+'</p>'+
      '<span>'+N.pilotName(D.SUITS[save.selectedSuit])+'   /   정비 일지</span><p>'+ch.journal+'</p></div>'+
      (pair?'<div class="e-upgrades"><div class="e-kicker">선택 정비   /   최대 한 가지</div><div class="e-row">'+pair.map(id=>{
        const [label,help]=F.fittings[id];
        return btn('fit-'+id,'<b>'+label+'</b><small>'+help+'</small>','e-fit');
      }).join('')+'</div></div>':quickStat(log.carry))+
      '<div class="e-row">'+btn('radio','비행 기록')+primary('commit',log.replay&&!log.continuous?'다시 보기 종료':node.act)+'</div></div>';
    ui.innerHTML=controls()+boardText;
    if(peace)ui.querySelector('[data-do="commit"]').disabled=true;
    paint();
  }
  function boarding(){
    change('ticket');S.score('dawn');S.bed('');
    ui.innerHTML='<div class="e-head"><p>001편   /   도착</p><h2>지구에 오신 걸 환영합니다.</h2></div>'+
      '<div class="e-bottom">'+quickStat(log.carry)+
      '<div class="e-row">'+btn('index','챕터')+btn('radio','비행 기록')+'</div>'+
      btn('again','처음부터 다시 보기')+primary('exit','메인 메뉴')+'</div>';
    paint();
  }
  let focusBack=null;
  // Group communications by the scene actually reached. No spoilers
  // from a future news report, or from the next line before it starts.
  function transcript(top) {
    const stopped=mode==='film'||mode==='act';
    const groups=new Map();
    for(const n of nodes.slice(0,node.index+1)){
      if(n===node && mode==='board')break;
      const stop=n===node && stopped?film.k+Number(film.t>=film.lines[film.k]?.start):undefined;
      const lines=n.lines?.slice(0,stop)||log.radio.filter(x=>x.id===n.id);
      if(n.kind==='fusion')for(const [at,cue] of Scenes.fusion)if(n!==node || film?.t>=at)
        lines.push({cue,who:cue.split('.')[0]});
      let rows='';
      if(n.kind==='report' || n.kind==='ticket'){
        const ch=chapters[n.ch];
        rows+='<div class="e-log e-entry"><small>지구 속보</small><p>'+quote(ch.news)+
          '</p><small>정비 일지</small><p>'+quote(ch.journal)+'</p></div>';
      }
      for(const m of lines){
        const text=m.cue?N.lines[m.cue]:m.words;
        if(!text || typeof text!=='string')continue;
        if(m.who==='request'){
          rows+='<div class="e-log e-entry e-original"><small>'+quote(names.request)+'</small><p>'+quote(text)+'</p></div>';
          continue;
        }
        rows+='<div class="e-log"><small>'+quote(names[m.who])+'</small><p>'+quote(text)+'</p></div>';
      }
      if(rows)groups.set(n.ch,(groups.get(n.ch)||'')+rows);
    }
    if(!groups.size)return sheetContent(top('비행 기록')+'<p>교신을 받으면 여기에 기록됩니다.</p>','radio');
    const keys=[...groups.keys()];
    const options=keys.map(ch=>'<option value="'+ch+'">'+number(ch)+'  /  '+quote(chapters[ch].title)+'</option>').join('');
    const body=keys.map(ch=>'<section data-record="'+ch+'">'+groups.get(ch)+'</section>').join('');
    const tools='<div class="e-log-nav"><select aria-label="비행 기록에서 챕터 선택">'+options+
      '</select></div>';
    sheetContent('<div class="e-record-head">'+top('비행 기록')+tools+'</div>'+body,'radio');
    const sc=sheet.querySelector('.e-panel'),jump=sc.querySelector('select');
    const show=(last=false)=>{
      for(const list of sc.querySelectorAll('[data-record]'))list.hidden=list.dataset.record!==jump.value;
      sc.scrollTop=last?sc.scrollHeight:0;
    };
    jump.value=String(keys.at(-1));show(true);
    jump.addEventListener('change',()=>show());
  }
  function sheetContent(html,kind){
    clearInput();sheet.hidden=false;ui.inert=true;overlay=kind;
    sheet.innerHTML='<div role="dialog" aria-modal="true" class="e-panel">'+html+'</div>';
    sheet.querySelector('.e-panel').scrollTop=0;
    sheet.querySelector('button')?.focus({preventScroll:true});
  }
  function modal(kind) {
    if(!overlay) {
      focusBack=document.activeElement;
      S.pause();
    } else if(overlay!==kind)overlayParent=overlay==='pause'?'pause':'';
    const c=chapters[node.ch];
    const top=(title)=>'<div class="e-panel-head"><h2>'+title+'</h2>'+btn('close','×','e-close','창 닫기')+'</div>';
    if(kind==='pause') {
      const data=L.events(node);
      const info=mode==='fly'?F.briefs[node.id]:c.place;
      sheetContent(top('일시정지')+storageNote()+'<div class="e-kicker">'+chapterName(node)+'</div><p>'+info+'</p>'+
        '<p class="e-recap">귀환 전력   '+data.bank+'%   ·   구조 신호   '+(data.beacon?'켜짐':'꺼짐')+'</p>'+
        (log.carry.mods.length?'<div class="e-inset">'+log.carry.mods.map(k=>F.fittings[k].join('   ·   ')).join('<br>')+'</div>':'')+
        primary('close','계속하기')+
        '<div class="e-row">'+btn('radio','비행 기록')+btn('settings','설정')+
        (mode==='fly' && !node.quiet && flight.suit.id==='kizaru'?btn('guide','기술 안내'):'')+'</div>'+
        '<div class="e-row">'+btn('restart',mode==='fly'?'비행 재시도':'장면 재시작')+btn('board',log.replay?'다시 보기 종료':stored?'저장 후 나가기':'이야기 메뉴')+'</div>',kind);
    } else if(kind==='guide'){
      const suit=D.SUITS[save.selectedSuit];
      const text=['명중 지점에 폭발을 일으켜 주변 적까지 타격합니다.',
        '오른쪽에서 왼쪽으로 검을 휘둘러 붉은 탄을 지웁니다.',
        '빛으로 변해 여러 적을 타격하고 돌아옵니다. 이동 중에는 무적입니다.',
        '전장 전체에 광탄을 퍼붓습니다. 재사용까지 4초가 걸립니다.'];
      const rows=D.actions(suit).map((a,i)=>'<div class="e-skill-row" style="--c:'+a.color+'"><i>'+
        Selection.icon(a.id,suit.id)+'</i><div><b>'+a.key+' &nbsp; '+skillName(suit,i)+' &nbsp; / &nbsp; '+a.cost+
        ' SP</b><p>'+text[i]+'</p></div></div>').join('');
      const safety=node.id==='lane'?'<div class="e-inset">708편이 지나갑니다. W로 탄을 지울 수 있습니다. 반격은 금지됩니다.</div>':'';
      sheetContent(top('기술 안내')+safety+rows+
        '<div class="e-inset"><b>W → Q</b> &nbsp; W로 붉은 탄을 지우면 다음 Q 피해량이 50% 늘고 궁극기 대기 시간이 1.5초 줄어듭니다. 추락하거나 견인을 시작하거나 비행을 마치면 강화가 풀립니다.</div>'+
        '<p>P는 기본 공격을 강화합니다. SP를 줍거나 닫힌 방어막을 때리면 기술 포인트를 얻습니다.</p>'+btn('close','뒤로'),kind);
    } else if(kind==='index') {
      const current=lookup[L.read(save).at];
      const completed=current.kind==='ticket';
      const rows=chapters.map(ch=>{
        const locked=ch.index>current.ch,status=locked?'잠김':ch.index===current.ch&&!completed?'진행 중':'다시 보기';
        return '<button class="e-route" data-do="replay-'+ch.index+'" '+(locked?'disabled':'')+'><b>'+number(ch.index)+
          '</b><span>'+(locked?'미확인':ch.title)+'</span><small>'+status+'</small></button>';
      }).join('');
      sheetContent(top('챕터')+'<p>다시 보기는 본편의 비행 기록에 영향을 주지 않습니다.</p>'+
        (completed?btn('again','전편 다시 보기'):'')+rows,kind);
      const curr=sheet.querySelector('[data-do="replay-'+current.ch+'"]');
      if(curr && current.ch>4 && !completed)curr.parentElement.scrollTop=Math.max(0,curr.offsetTop-200);
    } else if(kind==='again'){
      sheetContent(top('처음부터 다시 보기')+'<p>화성에서 새로 시작합니다. 정비 내역이 초기화되고 적의 진입 경로가 달라집니다.</p>'+
        '<p>받아 둔 탑승권은 그대로 보관됩니다. 메뉴로 나가거나 탭을 닫으면 다시 보기가 끝납니다.</p>'+
        primary('rerun','다시 보기 시작')+btn('close','뒤로'),kind);
    } else if(kind==='radio') {
      transcript(top);
    } else if(kind==='settings') {
      const slider=(id,label)=>'<label>'+label+'<input type="range" data-slider="'+id+'" value="'+save[id]+'" min="0" max="100"></label>';
      sheetContent(top('설정')+slider('music','배경음악')+slider('sfx','효과음')+
        '<div class="e-row">'+btn('mute',save.muted?'소리 켜기':'소리 끄기')+btn('pace','비행 속도 '+save.pace+'×')+'</div>'+
        '<div class="e-row">'+btn('motion','화면 효과 '+(save.reducedEffects?'줄임':'전체'))+
        btn('auto',save.autoRead===false?'수동 넘김':'자동 넘김')+'</div>'+
        (mode==='board'?btn('difficulty',difficulty[save.difficulty]+'   ›'):'')+
        '<p>비행 속도를 바꿔도 자막 속도는 유지됩니다. 진행 상황은 난이도별로 따로 저장됩니다.</p>'+primary('close','완료'),kind);
    }
  }
  function unpause(returnToPlay=true) {
    sheet.hidden=true;sheet.replaceChildren();ui.inert=false;
    overlay=overlayParent='';last=undefined;
    if(returnToPlay && focusBack && ui.contains(focusBack))focusBack.focus({preventScroll:true});
    focusBack=null;
    A.unlock();S.resume();
    if(returnToPlay) {
      if(mode==='fly') {
        F.pace(flight,save.pace);flight.reduced=save.reducedEffects;
      }
      if(mode==='film'){film.reduced=save.reducedEffects;Scenes.resume(film);}
    }
    clearInput();
  }
  function closeSheet() {
    if(overlayParent==='pause') {
      const old=overlay;
      modal('pause');overlayParent='';
      sheet.querySelector('[data-do="'+old+'"]')?.focus({preventScroll:true});
    } else unpause();
  }
  function interrupt() {
    if(mode!=='closed' && !overlay && !['loading','error'].includes(mode))modal('pause');
  }
  function leave(){
    ++serial;focusBack=null;S.stop();A.guidedBeam();clearInput();
    abort.abort();ui.replaceChildren();sheet.replaceChildren();sheet.hidden=true;
    mode='closed';overlay='';flight=film=buffer=banner=null;
    active=-1;pendingStart=null;keep(new Set());
    V.release();canvas.width=canvas.height=1;exit();root=ui=sheet=g=canvas=null;
  }
  function option(key){
    if(key==='difficulty') {
      const list=Object.keys(D.DIFFICULTIES);
      save.difficulty=list[(list.indexOf(save.difficulty)+1)%list.length];
      write();unpause(false);board();return;
    }
    if(key==='pace')save.pace=D.SPEEDS[(D.SPEEDS.indexOf(save.pace)+1)%D.SPEEDS.length];
    if(key==='mute'){save.muted=!save.muted;A.setMuted(save.muted);if(!save.muted)S.warm('effects');}
    if(key==='motion')save.reducedEffects=!save.reducedEffects;
    if(key==='auto')save.autoRead=save.autoRead===false;
    write();modal('settings');
  }
  function nextLine(){
    if(mode!=='film'||film.node.kind!=='film')return;
    const q=film.lines[film.k+1];
    if(!q)return filmEnd();
    // Discard unsounded cues belonging to the old exposure when advancing.
    while(film.cursor<film.events.length && film.events[film.cursor].at<q.start)film.cursor++;
    Scenes.advance(film,q.start-film.t+.0001);syncLine();paint();
  }
  function click(action){
    if(!action)return;
    if(['settings','radio','pause','index','guide'].includes(action))return modal(action);
    if(['mute','motion','pace','difficulty','auto'].includes(action))return option(action);
    if(action==='close')return closeSheet();
    if(action==='exit')return leave();
    if(action==='reload')return load(pendingStart?.startAt,pendingStart?.play);
    if(action==='board'){if(overlay)unpause(false);return board();}
    if(action==='launch' && mode==='board')return start();
    if(action==='fly' && mode==='brief')return fly();
    if(action==='retry' || action==='restart'){
      if(overlay)unpause(false);
      return enter(node,true);
    }
    if(action==='skip' && mode==='film')return filmEnd();
    if(action==='next')return nextLine();
    if(action==='act' && mode==='act')return act();
    if(action==='commit' && mode==='report')return commit();
    if(action==='again' && (mode==='ticket'||overlay==='index'))return modal('again');
    if(action.startsWith('replay-') || action==='rerun' && overlay==='again') {
      const again=action==='rerun';
      const copy=L.replay(L.read(save),again?0:Number(action.slice(7)),again);
      if(copy){unpause(false);log=copy;enter(lookup[log.at]);}
      return;
    }
    if(action.startsWith('fit-') && mode==='report'){
      const mod=action.slice(4);
      if(!F.refit[node.id]?.includes(mod))return;
      choice=choice===mod?null:mod;
      for(const b of ui.querySelectorAll('.e-fit'))b.setAttribute('aria-pressed',String(b.dataset.do==='fit-'+choice));
      S.cue('switch');
    }
  }
  function hotkey(e){
    if(mode==='closed'||e.ctrlKey||e.altKey||e.metaKey)return;
    const key=e.code;
    if(overlay && key==='Tab'){
      const items=[...sheet.querySelectorAll('button:enabled,select,input')].filter(v=>v.getClientRects().length);
      if(e.shiftKey?items[0]===e.target:items.at(-1)===e.target){
        e.preventDefault();items.at(e.shiftKey?-1:0).focus();
      }
      return;
    }
    if(e.target?.tagName==='SELECT' && key!=='Escape')return;
    if(key==='Escape'||key==='KeyP'){
      e.preventDefault();
      if(!e.repeat)overlay?closeSheet():interrupt();
      return;
    }
    if(overlay || e.target?.tagName==='INPUT')return;
    if(mode==='fly') {
      const index=skills.indexOf(key);
      if(index!==-1) {
        if(!e.repeat)F.use(flight,index);
        syncSkills();e.preventDefault();return;
      }
      if(/^(?:Arrow|Shift|Key[IASD])/.test(key)){
        keys.add(key);e.preventDefault();
      }
      return;
    }
    if((key==='Space'||key==='Enter') && !e.repeat && !e.target?.closest?.('button')){
      e.preventDefault();
      if(mode==='film')return node.kind==='film'?nextLine():filmEnd();
      ui.querySelector('.e-go:not(:disabled)')?.click();
    }
  }
  function pointerDown(e){
    if(overlay || mode!=='fly')return;
    const b=e.target.closest?.('button');
    if(b) {
      if('skill' in b.dataset){
        e.preventDefault();
        const index=Number(b.dataset.skill);
        if(F.use(flight,index))syncSkills();
      }
      return;
    }
    if(drag || e.button>0)return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    const r=canvas.getBoundingClientRect();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,scale:420/r.width};
  }
  function pointerMove(e){
    if(!drag || overlay || mode!=='fly'||drag.id!==e.pointerId)return;
    const dx=(e.clientX-drag.x)*drag.scale*D.TRACKING,dy=(e.clientY-drag.y)*drag.scale*D.TRACKING;
    F.move(flight,dx,dy);drag.x=e.clientX;drag.y=e.clientY;
  }
  function open(element,view,settings,persist,onClose) {
    root=element;canvas=view;
    // Exact integer scales of the 21:37 stage preserve line widths and
    // projectile alignment. Keep a 1.5x minimum for the small subtitles.
    nativeUnit=flightUnit=Math.max(30,Math.min(40,Math.ceil(view.getBoundingClientRect().width*(window.devicePixelRatio||1)/21)));
    resizeSurface(nativeUnit);
    g=view.getContext('2d',{alpha:false});
    save=settings;exit=onClose;
    write=()=>{stored=persist()!==false;};
    write();
    D.WIDTH=D.BASE_WIDTH;D.HEIGHT=D.BASE_HEIGHT;
    names.pilot=N.pilotName(D.SUITS[save.selectedSuit]);
    ui=root.querySelector('.earth-interface');sheet=root.querySelector('.earth-sheet');
    abort=new AbortController();const opt={signal:abort.signal};
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!root.contains(b))return;
      if('skill' in b.dataset && e.detail===0 && mode==='fly' && !overlay && F.use(flight,Number(b.dataset.skill)))syncSkills();
      if(b.dataset.do)click(b.dataset.do);
    },opt);
    root.addEventListener('input',e=>{
      const k=e.target.dataset.slider;
      if(!['music','sfx'].includes(k))return;
      save[k]=Number(e.target.value);
      A.levels(save.music,save.sfx);write();
    },opt);
    root.addEventListener('pointerdown',pointerDown,opt);
    root.addEventListener('pointermove',pointerMove,opt);
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(evt,e=>{
      if(drag?.id===e.pointerId)drag=null;
    },opt);
    window.addEventListener('keydown',hotkey,opt);
    window.addEventListener('keyup',e=>keys.delete(e.code),opt);
    load();
  }
  function syncLine() {
    const q=film.line;
    if(banner===q)return;
    const live=ui.querySelector('.e-live');
    if(live)live.textContent=q?.words?(names[q.who]||'')+'   '+q.words:'';
    banner=q;
  }
  function flightTick(dt) {
    const s=flight;
    const x=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    const y=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number((keys.has('ArrowUp')||keys.has('KeyI')));
    s.player.precision=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const step=(s.player.precision?116:319)/120/(x&&y?Math.SQRT2:1);
    const rate=s.id==='brace'?1:s.pace;
    tickDebt+=Math.min(.11,dt)*rate;
    while(tickDebt>=1/120-1e-8 && !s.outcome){
      if(x||y)F.move(s,x*step,y*step);
      F.advance(s,1/120);tickDebt-=1/120;
    }
    if(s.outcome==='won')return commit();
    if(s.outcome==='failed')return failed();
    syncSkills();
  }
  function paint(){
    if(!g||mode==='loading'||mode==='closed'||mode==='error')return;
    const scale=canvas.width/420;
    g.save();g.setTransform(scale,0,0,scale,0,0);g.imageSmoothingQuality='low';
    if(mode==='film'||mode==='act')Scenes.render(g,film);
    else if(mode==='fly'||mode==='failed')V.flight(g,flight);
    else Scenes.book(g,sceneTime,node,mode);
    if(transition){
      // On reading screens the previous canvas can contain a caption in
      // exactly the same place as the incoming DOM heading or log.
      const page=['board','brief','report','ticket','failed'].includes(mode);
      const u=sceneTime/transition;
      if(u>=1){
        transition=0;
        ui.style.removeProperty('--e-enter');
      }else{
        const mix=page?u/.6:u;
        if(page)ui.style.setProperty('--e-enter',V.sm((u-.6)/.4));
        if(mix<1){
          g.globalAlpha=1-V.sm(mix);
          g.drawImage(buffer,0,0,420,740);
        }
      }
    }
    g.restore();
  }
  function tick(now){
    if(mode==='closed'||overlay || mode==='loading'||mode==='error'||document.hidden)return;
    const dt=last===undefined?0:Math.max(0,(now-last)/1000);last=now;
    const before=sceneTime;
    sceneTime+=Math.min(dt,.2);
    if(mode==='fly'){adapt(dt);flightTick(dt);}
    else if(mode==='film'){
      Scenes.play(film,dt,save.autoRead);syncLine();
      if(film.finished)return filmEnd();
    } else if(mode==='report' && node.id==='peace' && sceneTime>2.5)ui.querySelector('[data-do="commit"]').disabled=false;
    if(mode==='act')film.rest=sceneTime;
    if(mode==='failed'&&before>transition)return;
    if(mode!=='fly' && mode!=='film' && before>transition && Math.floor(before*26)===Math.floor(sceneTime*26))return;
    paint();
  }
  return {open,interrupt,tick,state};
})(window.IronGame);
