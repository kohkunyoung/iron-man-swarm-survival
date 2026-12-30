'use strict';
// Lantern is a duty station. No dialogue, rescue check or choice depends on
// the selected fighter, its primary weapon, or the pilot's origin.
window.IronGame.Crisis=(function({Data:D,Tactics:T,Audio:A}) {
  const beats={
    usa_apache:['OUTPOST','피격됐다. 비행장을 폐쇄해!','LANTERN','부두로 길을 열어. 윤 선장에게 기록이 있어.'],
    usa_abrams:['GARRISON','부두 봉쇄. 기록은 전부 압수한다.','YUN','구조등을 켠 건 당신이야. 기록을 확인해 봐.'],
    link_maya:['ITO · JAPAN','돌아가세요. 구조 항로에 기뢰가 있어요.','LANTERN','레이더 항적을 보내 줘. 내가 배를 표시할게.'],
    usa_sub:['VIRGINIA','방어선 안쪽에서 고속 물체 탐지.','LANTERN','발사 전에 조준을 풀어야 해.'],
    link_j20:['LIN · CHINA','우리 선원들을 데려갔지? 다들 어디 있나?','YUN','내 배에 무사히 있어요. 직접 보여 드리죠.'],
    usa_ford:['FORD','타격단, 보복 공격을 허가한다.','LANTERN','출격을 멈춰. 선원들이 살아 있어!'],
    link_foxhound:['FAR EAST · RUSSIA','남쪽으로 돌아가라. 조기 경보망 가동 중.','LANTERN','항적을 다시 봐. 탄두라면 고도가 낮아져야지.'],
    usa_raptor_mid:['ALASKA','비행 계획에 없다. 기록 운반자를 요격하라.','YUN','레이더에서 사라졌어. 뒤를 봐!'],
    link_hornet:['CONTROL · CANADA','알래스카에서 항적 인계. 소속을 밝혀라.','LANTERN','민간 관제 시각을 내 기록과 맞춰 봐.'],
    usa_blackbird:['RECON','블랙버드가 궤도 통과 장면을 촬영했다.','LANTERN','정찰 경로를 따라가면 출처를 알 수 있어.'],
    usa_nighthawk:['RECON','등화관제 실시. 수신소를 숨겨라.','LANTERN','복귀하는 기체를 따라 해안으로 간다.'],
    usa_raider:['RAIDER','수신소가 노출됐다. 접근을 차단하라.','YUN','발사할 때까지 수신소를 지켜 줘.'],
    usa_fury:['RANGE','비상명령에 따라 모든 발사를 금지한다.','LANTERN','회수선이 이륙할 수 있게 발사대를 비워!'],
    usa_x37b:['FLIGHT','광학 장비실에 기록기가 있다. 분리하라.','YUN','유리창을 봐. 미사일 흔적이 없어.'],
    link_rafale:['ESCORT · FRANCE','구호 선단 위로 잔해가 떨어진다!','LANTERN','공중 지휘기와 연결해 줘.'],
    trident:['PARIS RELAY','무인기 세 대가 구조 권한 하나를 공유합니다.','LANTERN','저 렌즈가 철회 명령을 막고 있어. 무력화해!'],
    usa_f47:['ESCORT','지휘기에 접근하지 마라.','LANTERN','호위대를 뚫고 철회 명령을 전달한다.'],
    usa_af1:['PARIS RELAY','사람이 탄 지휘기는 새벽에 서쪽으로 갔어요.','YUN','저건 옛 명령을 반복하는 무인기야.']
  };
  // A successful challenge earns a witness, not a kill. Each one can take
  // over a different escort duty. The three buffers never persist into retry.
  const witnesses={
    link_maya:{key:'ito',name:'ITO',target:'usa_sub',x:.24,icon:'boat',hint:'구명정 위에 머물면 항적을 확인합니다.',reply:'두 번째 미사일은 잡히지 않았어요.',support:'구조 항로를 엄호할게요.'},
    link_j20:{key:'lin',name:'LIN',target:'usa_ford',x:.74,icon:'haedal',hint:'해달호 위에 머물러 린에게 선원을 보여 주세요.',reply:'우리 선원들이 맞아요. 영상을 보냅니다.',support:'선원 확인. 갑판을 엄호할게요.'},
    link_hornet:{key:'tower',name:'YUKON',target:'usa_raider',x:.26,icon:'lens',hint:'고리 안에 머물러 관제 시각을 맞추세요.',reply:'시계가 일치합니다. 시각 정보를 보냅니다.',support:'민간 채널 개방. 조명탄 투하!'}
  };
  const records=Object.values(witnesses);
  const routes=[
    [[0,'LANTERN','발사는 두 차례. 두 번째는 내가 봤어.'],[4.1,'YUN · KOREA','당신이 본 건 섬광이야. 미사일도 봤어?'],
      [8.3,'DISPATCH','일본이 반격했다. 중국이 기지를 타격했다.'],[13,'YUN','두 구조대를 위해 당신이 구조등을 켰잖아.'],
      [17.5,'LANTERN','내 보고를 철회한다. 원본이 필요해.'],[22,'YUN','불 켜진 문을 지나 우리 대원들을 꺼내 줘.'],
      [31,'DISPATCH','미군 참전. 구조 항로가 막혔다.'],[37,'LANTERN','우리가 열면 돼. 해달호를 준비해 줘.']],
    [[0,'YUN','기록기는 해달호에 있어. 우릴 찾아 줘.'],[5,'ITO','음파 반응 두 곳. 각각 위치를 맞추세요.'],
      [12,'YUN','주황색 구명정을 찾아봐.'],[17.12,'LANTERN','기록기 확보. 선원들을 항구로 데려가.'],
      [21,'YUN','중국 함정이 실종된 선원을 찾고 있어.'],[26,'DISPATCH','항공모함이 두 번째 편대를 출격시킨다.'],
      [29.75,'LIN','궤도 카메라가 구조 장면을 찍었어요.'],[38,'LANTERN','공격이 시작되기 전에 그 영상이 필요해.']],
    [[0,'DISPATCH','유럽 근해에서 선단 피격. 프랑스가 호위기 파견.'],
      [7.44,'FAR EAST','궤도 시험기다. 동쪽으로 추적하라.'],[10.6,'ALASKA','추적을 캐나다 관제소에 인계한다.'],
      [16.67,'YUKON','정찰 항적이 미국 시험기로 이어집니다.'],[20,'RECON','플로리다에서 끊겼다. 수신소를 찾아라.'],
      [25,'YUN','잭슨빌의 불빛이 꺼지고 있어.'],[30.6,'LANTERN','이륙할 때까지 시설을 지켜!']],
    [[0,'FLIGHT','회수선 급유 완료. 발사대로 이동하라.'],[6,'YUN','시험기 세 대가 우리 구조 채널을 쓰고 있어.'],
      [12,'LANTERN','원본은 아직 궤도에 있어. 내가 가져올게.'],
      [18.5,'LANTERN','두 번째 섬광은 유리창에 비친 우리 구조등이야.'],[23,'YUN','함대가 다시 쏘기 전에 알려 줘!'],
      [27.44,'PARIS RELAY','지휘기에 직접 연결할 수 있습니다.'],[30,'YUN','예전 구조용 드론들이 우리를 막고 있어.'],[33,'LANTERN','중계망 확보. 내 정정 보고를 전송해.']]
  ];
  const flights={
    inlet:['YUN','부표를 따라 내 배까지 와.'],pursuit:['LIN','북쪽 비행운을 쫓아요. 선단은 내게 맡겨요.'],
    lights:['FLIGHT','탐조등을 뚫고 발사장으로 가라.'],orbit:['FLIGHT','구조 비행 허가. 회수선을 지켜라.'],
    reentry:['FLIGHT','기록기 확보. 잔해를 피해라.']
  };
  const radio={
    lost:'교신이 끊겼다. 엄호 없이 돌파하라.',
    trail:'높은 비행운을 쫓아. 선단은 내게 맡겨.',
    mistake:'내가 켠 불빛이야. 내 오판이었어. 지휘권을 내려놓겠다.',
    camera:'연결부만 끊어라. 카메라는 보존해야 한다.',
    frame:'두 번째 섬광 직전 장면을 찾아.',
    orbit:'머리 위에 카메라가 있었어. 찾아봐.',
    survey:'미확인 정찰기가 그 궤도를 따라 비행했다.',
    standBy:'호위대 통과. 공격 철회 완료. 대기하라.',
    relay:'녹음된 명령이에요. 중계를 막으세요!',
    glass:'거기서 멈춰 봐. 저건 함교 유리창이야.',
    passage:'초계대 이탈. 항로가 열렸다.',
    cancel:'공격을 중지해. 내가 잘못 보고했어.',
    tape:'“랜턴, 바다를 비춰 줘. 두 팀이 아직 밖에 있어.”',
  };
  // Archive checkpoints through 11.0.1 stored the displayed text itself.
  // Look up only the exact historic lines, preserving unfamiliar log entries.
  const oldLog=new Map([
    ['We took a hit. Close the airfield.',beats.usa_apache[1]],
    ['Open a way to the dock. Yun has the log.',beats.usa_apache[3]],
    ['Seal the pier. Impound all recordings.',beats.usa_abrams[1]],
    ['You switched on our beacon. Hear the tape.',beats.usa_abrams[3]],
    ['Turn back. Mines in the rescue lane.',beats.link_maya[1]],
    ['Share your radar track. I will mark the boat.',beats.link_maya[3]],
    ['High-speed contact inside the screen.',beats.usa_sub[1]],
    ['Break the lock before the launch.',beats.usa_sub[3]],
    ['You took our crew. Where are they?',beats.link_j20[1]],
    ['Alive on my ship. Let me show you.',beats.link_j20[3]],
    ['Strike group cleared for retaliation.',beats.usa_ford[1]],
    ['Stop the launches. The crews are alive.',beats.usa_ford[3]],
    ['Turn south. Our early warning sites are live.',beats.link_foxhound[1]],
    ['Check that track. A warhead would fall.',beats.link_foxhound[3]],
    ['No flight plan. Intercept the courier.',beats.usa_raptor_mid[1]],
    ['Lost radar. Check behind you!',beats.usa_raptor_mid[3]],
    ['Alaska handed us your track. Identify.',beats.link_hornet[1]],
    ['Compare your civil clock to mine.',beats.link_hornet[3]],
    ['Blackbird has the orbital pass on film.',beats.usa_blackbird[1]],
    ['Follow the survey run to its source.',beats.usa_blackbird[3]],
    ['Lights out. Mask the downlink site.',beats.usa_nighthawk[1]],
    ['Follow their return path to the coast.',beats.usa_nighthawk[3]],
    ['Receiver compromised. Deny access.',beats.usa_raider[1]],
    ['Keep it online. We need a launch window.',beats.usa_raider[3]],
    ['No launches under emergency orders.',beats.usa_fury[1]],
    ['Clear the pad for the recovery ship.',beats.usa_fury[3]],
    ['Recorder in the optical bay. Free it.',beats.usa_x37b[1]],
    ['Look at the glass. No missile trail.',beats.usa_x37b[3]],
    ['Falling debris over our relief fleet!',beats.link_rafale[1]],
    ['Give me a line to the airborne command.',beats.link_rafale[3]],
    ['Three unmanned jets. One rescue override.',beats.trident[1]],
    ['That lens is jamming the recall. Disable it.',beats.trident[3]],
    ['No approach to the command flight.',beats.usa_f47[1]],
    ['Carry the recall through the escort.',beats.usa_f47[3]],
    ['The crewed flight turned west at dawn.',beats.usa_af1[1]],
    ['That is a drone replaying the order.',beats.usa_af1[3]],
    ['Hold over the lifeboat for a radar fix.',witnesses.link_maya.hint],
    ['We tracked no second missile.',witnesses.link_maya.reply],
    ['I can screen the rescue lane.',witnesses.link_maya.support],
    ['Hold over Haedal to show Lin the crew.',witnesses.link_j20.hint],
    ['I see our crew. Sending my video.',witnesses.link_j20.reply],
    ['Crew confirmed. Covering the deck.',witnesses.link_j20.support],
    ['Hold in the ring to sync civil time.',witnesses.link_hornet.hint],
    ['Both clocks agree. Sending the time code.',witnesses.link_hornet.reply],
    ['Civil channel open. Flares away.',witnesses.link_hornet.support],
    ['Two launches. I saw the second one.',routes[0][0][2]],
    ['You saw a light. Did you see a missile?',routes[0][1][2]],
    ['Japan returned fire. China hit the base.',routes[0][2][2]],
    ['You lit our beacon for two rescue crews.',routes[0][3][2]],
    ['Withdraw my report. I need the original.',routes[0][4][2]],
    ['Tag the lit gates. Get my people out.',routes[0][5][2]],
    ['US forces joined the fight. Our lane is shut.',routes[0][6][2]],
    ['Then we open it. Get Haedal ready.',routes[0][7][2]],
    ['My recorder is aboard Haedal. Find us.',routes[1][0][2]],
    ['Two sonar returns. Line up with each.',routes[1][1][2]],
    ['Watch for our orange lifeboat.',routes[1][2][2]],
    ['Got the recorder. Take the crew to port.',routes[1][3][2]],
    ['Chinese boats are searching for their crew.',routes[1][4][2]],
    ['The carrier is launching a second wave.',routes[1][5][2]],
    ['An orbital camera watched the rescue.',routes[1][6][2]],
    ['We need that film before the strike.',routes[1][7][2]],
    ['Convoy hit off Europe. Paris sent escorts.',routes[2][0][2]],
    ['An orbital test craft. Track it east.',routes[2][1][2]],
    ['Handing pursuit to Canadian control.',routes[2][2][2]],
    ['Our survey track leads to a US test plane.',routes[2][3][2]],
    ['Track ends in Florida. Find the receiver.',routes[2][4][2]],
    ['They are blacking out Jacksonville.',routes[2][5][2]],
    ['Keep the site alive until liftoff.',routes[2][6][2]],
    ['Recovery ship fueled. Reach the launch pad.',routes[3][0][2]],
    ['Three test jets share our rescue channel.',routes[3][1][2]],
    ['The original is still in orbit. I’ll bring it down.',routes[3][2][2]],
    ['The second flash was our beacon reflected in glass.',routes[3][3][2]],
    ['Tell them before the fleet fires again.',routes[3][4][2]],
    ['We can patch you into the command flight.',routes[3][5][2]],
    ['Our old rescue drones are locking us out.',routes[3][6][2]],
    ['Relay is clear. Send my correction.',routes[3][7][2]],
    ['Follow the marker buoys to my ship.',flights.inlet[1]],
    ['Follow the jet trail north. I have the convoy.',flights.pursuit[1]],
    ['Cross the searchlights to the Cape.',flights.lights[1]],
    ['Rescue flight cleared. Protect the pickup.',flights.orbit[1]],
    ['Recorder secured. Evade the wreckage.',flights.reentry[1]],
    ['Link lost. Break through without cover.',radio.lost],
    ['Track the high trail. I have the convoy.',radio.trail],
    ['My beacon. My mistake. I give up command.',radio.mistake],
    ['Cut the links. The camera must stay intact.',radio.camera],
    ['Find the frame just before the second flash.',radio.frame],
    ['The log shows a camera overhead. Find it.',radio.orbit],
    ['An unknown survey plane followed that orbit.',radio.survey],
    ['Escort clear. Strike recalled. Stand by.',radio.standBy],
    ['That voice is a recording. Stop the relay!',radio.relay],
    ['Freeze there. That is the bridge window.',radio.glass],
    ['Patrol disengaging. Corridor open.',radio.passage],
    ['Cancel the strike. I gave you a false report.',radio.cancel],
    ['“Lantern, light the water. Two crews out there.”',radio.tape],
  ]);
  function restoreLine(line) {return oldLog.get(line)||line;}
  const sat=x=>Math.min(1,Math.max(0,x));
  function begin() {
    return {log:[],secured:[],attempted:[],relieved:[],screened:0,link:null,cover:null,call:'',text:'',key:null};
  }
  function say(st,from,line) {
    if (from===st.call && line===st.text) return;
    st.call=from;st.text=line;
    st.log.push([from,line]);
  }
  function startLink(st,w) {
    st.attempted.push(w.key);
    st.link={w,age:0,lock:0,done:false,active:false};
  }
  function contact(s,st,dt) {
    const l=st.link;
    if (!l) return;
    l.age+=dt;
    const {w}=l,t=l.age;
    l.x=D.WIDTH*(w.x+.046*Math.sin(t*.95));l.y=D.HEIGHT*(.71-.043*Math.sin(t*.61));
    if (l.done || t<1.6) return;
    l.active=t<10.6 && !T.returning(s) && !T.lost(s) && !s.player.entry && !s.mirror &&
      T.distance(l,s.player)<=47;
    if (t>=10.6) {
      l.done=true;l.fade=t;
      say(st,'DISPATCH',radio.lost);
      return;
    }
    l.lock=sat(l.lock+dt*(l.active?1:-.30)/1.25);
    if (l.lock<1) {
      if(t>=2) say(st,'LINK  /  '+w.name,w.hint);
      return;
    }
    l.done=true;l.fade=t;l.active=false;
    st.secured.push(w.key);
    say(st,w.name,w.reply);
    T.effect(s,'wave',l.x,l.y,'#69ffe4',92,.46);
    A.signature('echoFound');
    // An identification pass lets the opposing patrol stand down early.
    // Bring the contact off the board through the ordinary exit sequence.
    if (!s.review) {
      const b=s.boss;
      b.cloak=null;b.disengaged=true;b.dead=true;
      s.ray=null;T.clear(s);
      s.midKills++; // Encounter count. The contact leaves without a kill or loot.
      s.stage.spawned--;
      s.player.safe=Math.max(s.player.safe,1.6);
    }
  }
  function screen(s) {
    const c=s.story.cover;
    if (!c || s.phase!=='boss' || s.boss?.def.id!==c.id || s.boss.dead || c.t<0 || c.t>1.34) return;
    // The escort cuts through red rounds only at its visible moving line.
    for (const bullet of s.bullets) {
      if (bullet.spent || Math.abs(bullet.y-c.y)>13 || Math.abs(bullet.x-c.x)>c.width) continue;
      bullet.spent=true;s.story.screened++;
      T.effect(s,'spark',bullet.x,bullet.y,'#77ffe0',16,.19);
    }
  }
  function assist(s,st,b,who,dt) {
    if (!st.cover && b.elapsed>=2.2 && !st.relieved.includes(b.def.id)) {
      st.relieved.push(b.def.id);
      st.cover={t:-.5,id:b.def.id,who};
      A.signature('gate');
    }
    const c=st.cover;
    if (!c) return;
    c.t+=dt;
    const u=sat(c.t/1.34);
    c.x=D.WIDTH*(.5+.28*Math.sin(Math.PI*(u-.5)));
    c.y=D.HEIGHT*(.83-u*.57);
    c.width=18+Math.sin(Math.PI*u)*D.WIDTH*.54;
    if (c.t<2.1) say(st,who.name,who.support);
    if (c.t>2.2) {
      st.cover=null;
      say(st,'LANTERN',beats[b.def.id][3]);
    }
  }
  function tick(s,dt) {
    const st=s.story;
    if (s.strike || s.mode!=='playing') return;
    if (s.passage) {
      if (s.passage.id==='pursuit' && !st.secured.includes('lin'))
        say(st,'YUN',radio.trail);
      else say(st,...flights[s.passage.id]);
      return;
    }
    const b=s.boss || s.falling || s.wreck?.boss;
    const id=b?.def.id || (['approach','flyby','warning'].includes(s.phase)?s.waveSeed:null);
    if (st.key!==id) {
      st.key=id;st.link=null;st.cover=null;
      if (id && beats[id] && !(id==='usa_af1' && s.cutIns && s.phase==='approach'))
        say(st,...beats[id].slice(0,2));
    }
    if (s.phase==='clear') {
      say(st,'LANTERN',radio.mistake);
      return;
    }
    if (s.phase==='wave') {
      if (s.space) {
        say(st,...(s.clock<7?['FLIGHT',radio.camera]:
          ['YUN',radio.frame]));
      } else {
        const cues=routes[s.encounter];
        for(let i=cues.length-1;i>=0;i--) if (s.clock>=cues[i][0]) {
          const [,from,line]=cues[i];
          if(from==='LIN' && !st.secured.includes('lin')) say(st,'YUN',radio.orbit);
          else if(from==='YUKON' && !st.secured.includes('tower')) say(st,'DISPATCH',radio.survey);
          else say(st,from,line);
          break;
        }
      }
      return;
    }
    if (!id || !beats[id]) return;
    if (id==='usa_af1' && s.phase==='approach') {
      // Keep the false ending intact until the incoming transmission.
      if (s.cutIns && s.clock<4.16) {say(st,'DISPATCH',radio.standBy);return;}
      if (s.clock>(s.cutIns?7.6:1.35)) say(st,'PARIS RELAY',radio.relay);
      else say(st,...beats[id].slice(0,2));
      return;
    }
    if (!b) return;
    if (s.phase==='down') {
      if (b.def.orbital) say(st,'YUN',radio.glass);
      if (b.def.joint && !b.disengaged) say(st,'DISPATCH',radio.passage);
      return;
    }
    if (s.phase!=='boss' || b.dead || s.wreck) return;
    const w=witnesses[id];
    if (w && !st.attempted.includes(w.key)) startLink(st,w);
    if (!b.responseSent && b.elapsed>=(w ? .55 : 1.45)) {
      b.responseSent=true;
      say(st,...beats[id].slice(2));
    }
    if (w) contact(s,st,dt);
    const who=records.find(r=>r.target===id && st.secured.includes(r.key));
    if (who) assist(s,st,b,who,dt);
    if (id==='usa_af1') {
      if (b.exposed && b.elapsed>=9) say(st,'LANTERN',radio.cancel);
      else if (b.elapsed>=6) say(st,'YUN · TAPE',radio.tape);
    }
  }
  function draw(g,s,stages) {
    const {link:l,cover:c}=s.story;
    const sprite=(img,x,y,h)=>{
      if (!img) return;
      const w=h*img.width/img.height;
      g.drawImage(img,x-w/2,y-h/2,w,h);
    };
    // Haedal runs along the marked channel, behind combat units.
    if (s.phase==='wave' && s.encounter===1 && s.clock<17.12) {
      const u=s.clock/17.12,x=D.WIDTH*(.37+.26*u),y=D.HEIGHT*(u*1.24-.12);
      g.save();g.translate(x,y);g.rotate(-.105);
      g.globalAlpha=sat(u*7)*sat((1-u)*8);
      for (const side of [-1,1]) for(let j=0;j<3;j++) {
        g.beginPath();g.moveTo(6*side,19-j*4);
        g.quadraticCurveTo(21*side,-16,side*(32+j*2),-87+5*Math.sin(6*s.time+j));
        g.strokeStyle='#e6ffff85';g.lineWidth=1.5;g.stroke();
      }
      sprite(stages.hull('link_haedal'),0,0,86);
      g.fillStyle='#032139';g.fillRect(-23,-62,46,13);
      g.fillStyle='#65ffdb';g.textAlign='center';g.font='bold 10px sans-serif';g.fillText('HAEDAL',0,-52);
      g.restore();
    }
    if (s.phase!=='boss') return;
    if (l && (!l.done || l.age-l.fade<.6)) {
      const {x,y,age:t}=l,k=sat((t-.36)/1.24),a=Math.PI*2;
      const ship=stages.hull('link_'+l.w.icon);
      g.save();
      g.globalAlpha=l.done?sat(1-(t-l.fade)/.6):k;
      const water=l.w.icon!=='lens';
      if (water) for(const side of [-1,1]){
        g.beginPath();g.moveTo(x+side*5,y+16);
        g.quadraticCurveTo(x+side*18,y,x+side*25,y-47);
        g.strokeStyle='#e0ffffc0';g.lineWidth=2;g.stroke();
      }
      sprite(ship,x,y-(1-k)**2*y,water?64:46);
      g.translate(x,y);
      for (const [r,end,color,width] of [[47,1,'#001826',7],[47,1,'#4cd9d8',1.6],
        [47,l.lock,l.active?'#fff7bc':'#66ffbe',5],[54,sat((10.6-t)/9),'#fff5cb',2]]) {
        g.beginPath();g.arc(0,0,r,-a/4,a*(end-.25));g.strokeStyle=color;g.lineWidth=width;g.stroke();
      }
      g.fillStyle='#00202cef';g.fillRect(-32,-72,64,15);
      g.textAlign='center';g.font='bold 11px sans-serif';g.fillStyle='#c7ffff';
      g.fillText(l.active?Math.floor(100*l.lock)+'%':'LINK',0,-61);
      g.restore();
    }
    if (c) {
      g.save();g.translate(c.x,c.y);
      g.globalAlpha=sat((c.t+.5)*2)*sat((2.2-c.t)*1.3);
      if (c.who.key==='ito') {
        // A ship keeps station. Its interceptor travels to the clearing front.
        const dx=D.WIDTH*.23-c.x,dy=D.HEIGHT*.9-c.y;
        g.save();g.translate(dx,dy);g.rotate(Math.PI);
        sprite(stages.hull('link_maya'),0,0,98);
        g.restore();
        if(c.t>0 && c.t<1.34) {
          g.beginPath();g.moveTo(dx,dy-36);g.lineTo(0,0);
          g.strokeStyle='#c5fff7a4';g.lineWidth=2;g.stroke();
          g.fillStyle='#eaffee';g.beginPath();g.arc(0,0,4,0,2*Math.PI);g.fill();
        }
      } else {
        g.save();g.rotate(Math.PI+.38*Math.sin(Math.PI*sat(c.t/1.34)));
        sprite(stages.hull(c.who.key==='lin'?'link_j20':'link_hornet'),0,0,82);g.restore();
      }
      if (c.t>0 && c.t<1.34) {
        const beam=g.createLinearGradient(-c.width,0,c.width,0);
        beam.addColorStop(0,'#48ffe622');beam.addColorStop(.5,'#dbfff4');beam.addColorStop(1,'#48ffe622');
        g.fillStyle=beam;g.fillRect(-c.width,-2,c.width*2,4);
        for(let i=-10;i<=10;i++) g.fillRect(c.width*i/10,3,1,10+7*Math.sin(i*4-c.t*13));
      }
      g.restore();
    }
  }
  function ending(st) {
    const n=st.secured.length;
    return [n===3?'공동 정전':n?'구조 항로 확보':'공격 보류',
      n===3?'세 곳의 독립 기록이 정정 보고를 뒷받침했습니다. 양측 함대가 물러서고 윤 선장이 대원들을 집으로 데려갑니다.':
      n?'증언 덕분에 해달호가 통과할 항로가 열렸습니다. 전면 휴전은 청문회 결과에 달렸습니다.':
      '궤도 영상으로 한 시간을 벌었습니다. 윤 선장은 바다에서 귀항 허가를 기다립니다.',
      '당신은 지휘권을 내려놓고 자신의 이름으로 증언합니다.'];
  }
  return {begin,tick,draw,screen,ending,beats,witnesses,restoreLine};
})(window.IronGame);
