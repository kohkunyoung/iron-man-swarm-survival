/* Campaign shell. One animation loop, one input owner and one checkpoint
   writer. The flight model and film playheads never run concurrently. */
'use strict';
window.IronGame.Earth=(function({Data:D,EarthStory:N,EarthLog:L,Reel,EarthScenes:Scenes,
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
  const skills=['KeyQ','KeyW','KeyE','KeyR'];
  const fmt=n=>String(Math.floor(n)).padStart(2,'0');
  const duration=t=>fmt(t/6000)+':'+fmt((t/100)%60);
  const quote=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  const btn=(name,body,cls='',title='')=>'<button type="button" data-do="'+name+'" class="'+cls+'"'+
    (title?' aria-label="'+quote(title)+'"':'')+'>'+body+'</button>';
  const primary=(action,body)=>btn(action,body+'<span aria-hidden="true">›</span>','e-go');
  const controls=()=>btn('pause','','e-pause','Pause story');
  let root,ui,sheet,canvas,g,save,write,exit,log,node,film,flight,last,sceneTime,mode='closed',overlay='',
    overlayParent='',drag,choice,serial=0,tickDebt=0,banner,transition,abort,buffer;
  let stored=true;
  const storageNote=()=>stored?'':'<p class="e-storage" role="status">Saving is unavailable. Keep this tab open to keep your progress.</p>';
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
    if(m.voice && flight.radio===m)S.say(m.voice);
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
    ui.replaceChildren();root.dataset.page=name;
    banner=null;A.guidedBeam();S.hush();S.cut();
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
    ui.innerHTML='<div class="e-loader"><p>ROSTER RIFT</p><h2>Enemy of Earth</h2>'+
      '<progress max="1" value="0"></progress><p class="e-progress" role="status">Opening the flight log</p>'+
      btn('exit','Back to title')+'</div>';
    const task=++serial,valid=()=>task===serial&&mode==='loading';
    const paths=kit(ch).filter(k=>!loaded.has(k));
    keep(new Set(kit(ch)));
    paths.forEach(k=>owned.add(k));
    let timer;
    try {
      // Limit inactivity, not the total transfer time on cellular data.
      let extend;
      const stall=new Promise((_,no)=>{
        extend=()=>{clearTimeout(timer);timer=setTimeout(()=>no(Error('Flight data unavailable')),30000);};
        extend();
      });
      const show=(pos,count,k)=>{
        if(!valid())return;
        extend();loaded.add(k);
        ui.querySelector('progress').value=pos/count;
        ui.querySelector('.e-progress').textContent=pos<count?'Preparing flight systems   '+pos+' / '+count:'Checking audio';
      };
      const ready=Promise.all([V.prime(),Stages.storyArt(paths,show,valid),initial?S.init(save):null,document.fonts?.ready]);
      await Promise.race([ready,stall]);
      if(!valid())return;
      pendingStart=null;stage(ch);
      if(startAt)enter(startAt,play);
      else board();
    } catch(err) {
      if(!valid())return;
      mode='error';
      ui.innerHTML='<section class="e-loader"><h2>Signal lost</h2><p>'+quote(err.message)+'</p>'+
        primary('reload','Try again')+btn('exit','Main menu')+'</section>';
    } finally {clearTimeout(timer);}
  }
  function quickStat(carry){
    return '<div class="e-stats"><span>Flight <b>'+duration(carry.elapsed)+'</b></span><span>Drones <b>'+
      carry.kills+'</b></span><span>Rescues <b>'+carry.rescues+'</b></span></div>';
  }
  function chapterName(n) {return number(n.ch)+'  /  '+chapters[n.ch].title;}
  function board(){
    log=L.read(save);node=lookup[log.at];
    if(!kit(node.ch).every(k=>loaded.has(k)))return load();
    stage(node.ch);
    change('board');
    S.chapter(node.ch);S.score('room');S.bed('');
    const c=chapters[node.ch],ended=node.kind==='ticket';
    const available=log.started && !ended;
    ui.innerHTML='<div class="e-title"><span>ROSTER RIFT</span><h1>ENEMY<br><i>OF</i> EARTH</h1>'+
      '<p>ARCADIA   /   2049</p></div>'+
      '<div class="e-bottom e-menu"><div class="e-kicker">'+D.SUITS[save.selectedSuit].call+'  ·  '+
      D.DIFFICULTIES[save.difficulty].name+'  ·  '+save.pace+'×</div>'+
      storageNote()+'<h3>'+(ended?'Flight 001 complete':available?chapterName(node):'Nine cities. One last tram.')+'</h3>'+
      '<div class="e-spine" aria-label="Progress">'+chapters.map((o,j)=>'<i class="'+
      (j<c.index||ended?'done':j===c.index?'live':'')+'"></i>').join('')+'</div>'+
      primary('launch',ended?'View boarding pass':available?'Continue':'Begin story')+
      '<div class="e-row">'+btn('index','Chapters')+btn('settings','Options')+btn('exit','Back')+'</div>'+
      (S.failure().length?'<small>Audio unavailable. Subtitles active.</small>':'')+'</div>';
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
    S.chapter(n.ch);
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
    ui.innerHTML=controls()+'<div class="e-film-nav">'+btn('skip',n.kind==='roll'?'Boarding pass':'Skip scene','e-skip')+
      (n.kind==='film'?btn('next','Next  ›','e-advance'):'')+'</div>'+
      '<span role="status" class="e-live"></span>';
    paint();
  }
  function briefing(){
    change('brief');
    const chapter=chapters[node.ch],suit=D.SUITS[save.selectedSuit];
    S.score(node.score);S.bed(node.area==='mine'?'mine':'air');
    ui.innerHTML=controls()+'<div class="e-head"><p>'+Scenes.stamp(Scenes.date(node))+'   /   '+chapter.place+'</p>'+
      '<h2>'+chapterName(node)+'</h2></div><div class="e-bottom e-briefing">'+
      '<div class="e-kicker">'+(node.tow?'SALVAGE   /   LOCAL POWER':node.ace?'INTERCEPT   /   DRONE WING':'FLIGHT ORDERS')+'</div>'+
      '<h3>'+node.goal+'</h3><p>'+F.briefs[node.id]+'</p>'+
      (node.id==='lane'?'<div class="e-inset">'+
        (suit.id==='kizaru'?'W can still cut incoming rounds. Watch the dashed line.':'Stay below the dashed line until the jet clears.')+
        '</div>':node.quiet?'<div class="e-inset">Drag anywhere to fly. Use short movements to keep tension off the line.</div>':
        '<div class="e-brief-skills">'+D.actions(suit).map((a,i)=>'<span style="--c:'+a.color+'"><b>'+a.key+
          '</b> '+suit.skills[i]+'</span>').join('')+'</div>')+
      (suit.id==='kizaru' && !node.quiet && node.id!=='lane'?
        '<div class="e-row">'+btn('guide','Skill guide')+primary('fly',node.ace?'Engage':'Fly')+'</div>':
        primary('fly',node.ace?'Engage':'Fly'))+'</div>';
    paint();
  }
  function fly(){
    change('fly',['unison','brace','pursuit'].includes(node.id)?.07:.29);
    flight=F.create(save,node,log.carry,remember);
    S.score(node.score);S.bed(node.area==='mine'?'mine':['orbit','escape'].includes(node.area)?'orbit':'sea');
    const suit=flight.suit;
    ui.innerHTML=controls()+'<div class="e-controls">'+(node.quiet?'<span class="e-help">DRAG TO FLY   /   LOCAL POWER</span>':
      '<div class="e-keys">'+D.actions(suit).map((a,i)=>node.id==='lane' && (suit.id!=='kizaru'||i!==1)?'':'<button class="e-skill" style="--c:'+a.color+'" data-skill="'+i+'" aria-label="'+
        quote(suit.skills[i])+' · '+a.key+' · '+a.cost+' SP"><i>'+Selection.icon(a.id,suit.id)+'</i><b>'+
        a.label+'</b><small>'+a.cost+'</small>'+(a.id==='ultimate'?'<span class="e-cooling" hidden></span>':'')+'</button>').join('')+
        '</div>'+(node.id==='lane'?'<div class="e-safety">CIVILIAN LANE<br><b>HOLD FIRE</b></div>':'')+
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
        tip.setAttribute('aria-label',s.suit.skills[0]+' · Q · '+D.actions(s.suit)[0].cost+' SP'+(s.reflected?' · 50 percent more damage':''));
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
    ui.innerHTML='<div class="e-bottom"><div class="e-kicker">REPLAY AVAILABLE   /   '+chapterName(node)+'</div>'+
      '<h2>Signal lost</h2><p>'+quote(flight.reason)+'</p><p>'+F.briefs[node.id]+'</p>'+primary('retry','Retry from here')+
      btn('board','Story menu')+'</div>';
    paint();
  }
  function filmEnd() {
    if(!node.act)return commit();
    change('act');
    const end=film.total;
    // Seeking past a scene lands on its interaction, never on its outcome.
    film.events=[];film.cursor=0;Scenes.advance(film,end);
    ui.innerHTML=controls()+
      (node.id==='choice'?'<button class="e-switch e-salvage" aria-label="Activate wide recovery" data-do="act"></button>':'')+
      (node.id==='invitation'?'<button class="e-switch e-invite" data-do="act" aria-label="Accept the invitation to Honolulu"></button>':'')+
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
      '<div class="e-head"><p>'+Scenes.stamp(Scenes.date(node))+'    /    FLIGHT LOG '+number(node.ch)+'</p><h2>'+ch.title+'</h2></div>'+
      '<div class="e-bottom"><div class="e-pair"><span>Earthwire</span><p>'+ch.news+'</p>'+
      '<span>'+D.SUITS[save.selectedSuit].name+'   /   Maintenance log</span><p>'+ch.journal+'</p></div>'+
      (pair?'<div class="e-upgrades"><div class="e-kicker">OPTIONAL REFIT   /   CHOOSE ONE</div><div class="e-row">'+pair.map(id=>{
        const [label,help]=F.fittings[id];
        return btn('fit-'+id,'<b>'+label+'</b><small>'+help+'</small>','e-fit');
      }).join('')+'</div></div>':quickStat(log.carry))+
      '<div class="e-row">'+btn('radio','Flight log')+primary('commit',log.replay&&!log.continuous?'End replay':node.act)+'</div></div>';
    ui.innerHTML=controls()+boardText;
    if(peace)ui.querySelector('[data-do="commit"]').disabled=true;
    paint();
  }
  function boarding(){
    change('ticket');S.score('dawn');S.bed('');
    ui.innerHTML='<div class="e-head"><p>FLIGHT 001   /   ARRIVALS</p><h2>Welcome to Earth.</h2></div>'+
      '<div class="e-bottom">'+quickStat(log.carry)+
      '<div class="e-row">'+btn('index','Chapters')+btn('radio','Flight log')+'</div>'+
      btn('again','Replay story')+primary('exit','Main menu')+'</div>';
    paint();
  }
  let focusBack=null,listening=null;
  function stopLine(){
    S.stopPreview();
    if(!listening)return;
    listening.textContent='▶';
    listening.setAttribute('aria-label','Play voice line');
    listening.removeAttribute('aria-pressed');
    listening=null;
  }
  async function listen(button) {
    const toggle=listening===button;
    stopLine();
    if(toggle || overlay!=='radio')return;
    listening=button;
    const status=sheet.querySelector('.e-log-status');
    status.textContent='';
    button.setAttribute('aria-pressed','true');
    button.setAttribute('aria-label','Stop voice line');
    button.textContent='■';
    const played=await S.preview(button.dataset.do.slice(5),()=>{
      if(listening===button)stopLine();
    });
    if(!played && listening===button) {
      stopLine();
      status.textContent='Audio unavailable. You can still read this line.';
    }
  }
  // Group communications by the scene actually reached. No spoilers
  // from a future news report, or from the next line before it starts.
  function transcript(top) {
    const stopped=mode==='film'||mode==='act';
    const disabled=save.muted || !save.speech;
    const groups=new Map();
    for(const n of nodes.slice(0,node.index+1)){
      if(n===node && mode==='board')break;
      const stop=n===node && stopped?film.k+Number(film.t>=film.lines[film.k]?.start):undefined;
      const lines=n.lines?.slice(0,stop)||log.radio.filter(x=>x.id===n.id);
      if(n.kind==='fusion')for(const [at,voice] of Scenes.fusion)if(n!==node || film?.t>=at)
        lines.push({voice,who:voice.split('.')[0]});
      let rows='';
      if(n.kind==='report'){
        const ch=chapters[n.ch];
        rows+='<div class="e-log e-entry"><small>Earthwire</small><p>'+quote(ch.news)+
          '</p><small>Maintenance log</small><p>'+quote(ch.journal)+'</p></div>';
      }
      for(const m of lines){
        const text=m.voice?Reel.captions[m.voice]:m.words;
        if(!text || typeof text!=='string')continue;
        if(m.who==='request'){
          rows+='<div class="e-log e-entry e-original"><small>'+quote(names.request)+'</small><p>'+quote(text)+'</p></div>';
          continue;
        }
        const button=m.voice && !disabled?btn('hear-'+quote(m.voice),'▶','e-hear','Play voice line'):'';
        rows+='<div class="e-log">'+button+'<small>'+quote(names[m.who])+'</small><p>'+quote(text)+'</p></div>';
      }
      if(rows)groups.set(n.ch,(groups.get(n.ch)||'')+rows);
    }
    if(!groups.size)return sheetContent(top('Flight log')+'<p>Incoming messages will appear here.</p>','radio');
    const keys=[...groups.keys()];
    const options=keys.map(ch=>'<option value="'+ch+'">'+number(ch)+'  /  '+quote(chapters[ch].title)+'</option>').join('');
    const body=keys.map(ch=>'<section data-record="'+ch+'">'+groups.get(ch)+'</section>').join('');
    const tools='<div class="e-log-nav"><select aria-label="Chapter in the flight log">'+options+
      '</select><p role="status" class="e-log-status">'+(disabled?'Voices are off in Options.':'')+'</p></div>';
    sheetContent('<div class="e-record-head">'+top('Flight log')+tools+'</div>'+body,'radio');
    const sc=sheet.querySelector('.e-panel'),jump=sc.querySelector('select');
    const show=(last=false)=>{
      stopLine();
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
    const top=(title)=>'<div class="e-panel-head"><h2>'+title+'</h2>'+btn('close','×','e-close','Close panel')+'</div>';
    if(kind==='pause') {
      const data=L.events(node);
      const info=mode==='fly'?F.briefs[node.id]:c.place;
      sheetContent(top('Paused')+storageNote()+'<div class="e-kicker">'+chapterName(node)+'</div><p>'+info+'</p>'+
        '<p class="e-recap">Return power   '+data.bank+'%   ·   Distress beacon   '+(data.beacon?'ON':'OFF')+'</p>'+
        (log.carry.mods.length?'<div class="e-inset">'+log.carry.mods.map(k=>F.fittings[k].join('   ·   ')).join('<br>')+'</div>':'')+
        primary('close','Resume')+
        '<div class="e-row">'+btn('radio','Flight log')+btn('settings','Options')+
        (mode==='fly' && !node.quiet && flight.suit.id==='kizaru'?btn('guide','Skills'):'')+'</div>'+
        '<div class="e-row">'+btn('restart',mode==='fly'?'Retry sortie':'Restart scene')+btn('board',log.replay?'End replay':stored?'Save & exit':'Story menu')+'</div>',kind);
    } else if(kind==='guide'){
      const suit=D.SUITS[save.selectedSuit];
      const text=['Hit a target and blast nearby enemies.',
        'Sweep from right to left to cut red rounds.',
        'Strike several targets and return unharmed.',
        'Flood the field with light. Recharges in 4s.'];
      const rows=D.actions(suit).map((a,i)=>'<div class="e-skill-row" style="--c:'+a.color+'"><i>'+
        Selection.icon(a.id,suit.id)+'</i><div><b>'+a.key+' &nbsp; '+suit.skills[i]+' &nbsp; / &nbsp; '+a.cost+
        ' SP</b><p>'+text[i]+'</p></div></div>').join('');
      const safety=node.id==='lane'?'<div class="e-inset">Flight 708 is crossing. Only W is available. No return fire.</div>':'';
      sheetContent(top('Skill guide')+safety+rows+
        '<div class="e-inset"><b>W → Q</b> &nbsp; Cut a red round to boost your next Q by 50% and cut 1.5s from Ult recovery. A fall, tow or exit clears the boost.</div>'+
        '<p>P boosts your shot. SP pickups and hits on closed shields recharge skills.</p>'+btn('close','Back'),kind);
    } else if(kind==='index') {
      const current=lookup[L.read(save).at];
      const completed=current.kind==='ticket';
      const rows=chapters.map(ch=>{
        const locked=ch.index>current.ch,status=locked?'LOCKED':ch.index===current.ch&&!completed?'ACTIVE':'REPLAY';
        return '<button class="e-route" data-do="replay-'+ch.index+'" '+(locked?'disabled':'')+'><b>'+number(ch.index)+
          '</b><span>'+(locked?'Uncharted':ch.title)+'</span><small>'+status+'</small></button>';
      }).join('');
      sheetContent(top('Chapters')+'<p>Replays leave your main flight log untouched.</p>'+
        (completed?btn('again','Replay full story'):'')+rows,kind);
      const curr=sheet.querySelector('[data-do="replay-'+current.ch+'"]');
      if(curr && current.ch>4 && !completed)curr.parentElement.scrollTop=Math.max(0,curr.offsetTop-200);
    } else if(kind==='again'){
      sheetContent(top('Replay story')+'<p>Begin a new flight from Mars with fresh attack routes and no refits.</p>'+
        '<p>Your original boarding pass stays intact. This replay ends when you return to the menu or close this tab.</p>'+
        primary('rerun','Start replay')+btn('close','Back'),kind);
    } else if(kind==='radio') {
      transcript(top);
    } else if(kind==='settings') {
      const slider=(id,label)=>'<label>'+label+'<input type="range" data-slider="'+id+'" value="'+save[id]+'" min="0" max="100"></label>';
      sheetContent(top('Options')+slider('speech','English voices')+slider('music','Music')+slider('sfx','Effects')+
        '<div class="e-row">'+btn('mute',save.muted?'Unmute':'Mute')+btn('pace','Combat '+save.pace+'×')+'</div>'+
        '<div class="e-row">'+btn('motion','Motion '+(save.reducedEffects?'low':'full'))+
        btn('auto',save.autoRead===false?'Manual text':'Auto text')+'</div>'+
        (mode==='board'?btn('difficulty',D.DIFFICULTIES[save.difficulty].name+'   ›'):'')+
        '<p>Dialogue stays in English. Combat speed affects flying only. Each difficulty keeps its own checkpoint.</p>'+primary('close','Done'),kind);
    }
  }
  function unpause(returnToPlay=true) {
    stopLine();
    sheet.hidden=true;sheet.replaceChildren();ui.inert=false;
    overlay=overlayParent='';last=undefined;
    if(returnToPlay && focusBack && ui.contains(focusBack))focusBack.focus({preventScroll:true});
    focusBack=null;
    A.unlock();S.resume();
    if(returnToPlay) {
      if(mode==='fly') {
        F.pace(flight,save.pace);flight.reduced=save.reducedEffects;
        if(flight.radio?.voice)S.say(flight.radio.voice,(flight.time-flight.radio.start)/flight.radio.pace);
      }
      if(mode==='film'){film.reduced=save.reducedEffects;Scenes.resume(film);}
    }
    clearInput();
  }
  function closeSheet() {
    if(overlayParent==='pause') {
      const old=overlay;
      stopLine();modal('pause');overlayParent='';
      sheet.querySelector('[data-do="'+old+'"]')?.focus({preventScroll:true});
    } else unpause();
  }
  function interrupt() {
    if(mode!=='closed' && !overlay && !['loading','error'].includes(mode))modal('pause');
  }
  function leave(){
    ++serial;focusBack=null;stopLine();S.stop();A.guidedBeam();clearInput();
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
    if(key==='mute'){save.muted=!save.muted;A.setMuted(save.muted);if(!save.muted)S.warm('cast');}
    if(key==='motion')save.reducedEffects=!save.reducedEffects;
    if(key==='auto')save.autoRead=save.autoRead===false;
    write();modal('settings');
  }
  function nextLine(){
    if(mode!=='film'||film.node.kind!=='film')return;
    const q=film.lines[film.k+1];
    if(!q)return filmEnd();
    S.hush();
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
    if(!Number.isFinite(save.speech))save.speech=90;
    save.speech=Math.min(100,Math.max(0,save.speech));
    names.pilot=D.SUITS[save.selectedSuit].name;
    ui=root.querySelector('.earth-interface');sheet=root.querySelector('.earth-sheet');
    abort=new AbortController();const opt={signal:abort.signal};
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!root.contains(b))return;
      if('skill' in b.dataset && e.detail===0 && mode==='fly' && !overlay && F.use(flight,Number(b.dataset.skill)))syncSkills();
      if(b.classList.contains('e-hear'))return listen(b);
      if(b.dataset.do)click(b.dataset.do);
    },opt);
    root.addEventListener('input',e=>{
      const k=e.target.dataset.slider;
      if(!['music','sfx','speech'].includes(k))return;
      save[k]=Number(e.target.value);
      if(k==='speech'&&save.speech===0)S.stopPreview();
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
    if(transition && sceneTime<transition){
      g.globalAlpha=1-V.sm(sceneTime/transition);
      g.drawImage(buffer,0,0,420,740);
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
      let step=Math.min(dt,.32);
      if(save.autoRead===false && film.node.kind==='film' && film.line?.words)
        step=Math.min(step,Math.max(0,film.line.end-film.t-.008));
      Scenes.advance(film,step);syncLine();
      if(film.finished)return filmEnd();
    } else if(mode==='report' && node.id==='peace' && sceneTime>2.5)ui.querySelector('[data-do="commit"]').disabled=false;
    if(mode==='act')film.rest=sceneTime;
    if(mode==='failed'&&before>transition)return;
    if(mode!=='fly' && mode!=='film' && before>transition && Math.floor(before*26)===Math.floor(sceneTime*26))return;
    paint();
  }
  return {open,interrupt,tick,state};
})(window.IronGame);
