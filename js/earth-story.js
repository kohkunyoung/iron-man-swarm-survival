/* The flight recorder doubles as the screenplay. Nodes are stable save IDs.
   Only this table advances Earth days. Dialogue can run on its own clock. */
'use strict';
window.IronGame.EarthStory=(function(){
  const speakers={
    mira:'미라  /  아르카디아 전력 관제',pilot:'인양 기사',reed:'에벌린 리드  /  워싱턴',lin:'린웨이  /  베이징',
    anna:'안나 볼코바  /  모스크바',rig:'인양선',wire:'지구 속보',tower:'태평양 관제',tech:'갑판 정비사',
    distress:'비상 채널',board:'공동 조사단',union:'세계연합군 사령부',fleet:'항로 관제',crew:'구조대',
    request:'최초 요청서  /  02:13:07 UTC',desk:'대피 접수처',watch:'항로 감시관',notice:'비행 기록',air:'708편 기장',analyst:'경보 분석관',musk:'일론 머스크  /  극중 서신',home:'아르카디아 평의회',
    lab:'전력 관제실',transit:'아르카디아 교통국',earth:'지구 관제',cab:'4번 객실',broadcast:'공개 방송'
  };
  // Cutscenes, in-flight messages and old checkpoints resolve the same IDs.
  const lines=Object.freeze({
    'mira.dust1':'지진으로 전력망이 끊겼어. 아홉 도시가 전부 비상 전력으로 버티고 있어.',
    'lab.dust2':'발전소는 고쳤습니다. 냉각 펌프 세 대를 한꺼번에 돌릴 외부 전력이 필요합니다.',
    'mira.dust3':'태양광 패널은 모래에 묻혔어. 공기랑 난방은 괜찮은데, 얼음을 녹일 전기가 없어.',
    'mira.cup':'이게 마지막 한 방울이야.',
    'mira.tram':'막차가 수직갱 아래에 멈췄어!',
    'pilot.dust6':'몇 호차야? 통째로 끌어올릴게.',
    'mira.lit':'저기 봐! 다들 집에 도착했나 봐.',
    'pilot.window1':'지구에선 모래 폭풍 속에서도 시동이 걸리는 발전기를 쓰더라. 내가 봤어.',
    'mira.window2':'지구 사람들은 이 얼음 밑에 우리가 사는 줄도 몰라.',
    'pilot.window3':'그럼 물어봐야지. 잠깐 빌려줄 수 있냐고.',
    'mira.dark':'네 방도 꺼도 돼?',
    'pilot.room':'응. 어차피 한동안 비울 거야.',
    'rig.broadcast1':'도면 첨부 완료. 지구에서 답이 올 때까지 편지를 계속 보내겠습니다.',
    'mira.call':'도착하면 꼭 연락해.',
    'rig.flash0':'지구 접근 중. 귀환 전력 100%. 화성의 비상 전력은 220일 남았습니다.',
    'pilot.tear':'돛이 뜯겨 나간다!',
    'wire.flash3':'지구 상공에서 물체 하나가 여러 갈래로 갈라졌습니다. 발사 지점은 불명입니다.',
    'analyst.alert1':'첫 섬광 3초 전에 신호가 하나 왔습니다. 해독은 못 했지만 원본은 보관했습니다.',
    'wire.alert2':'궤도 충돌 사고 뒤 세 나라는 관측 원본을 감췄습니다. 감시망의 빈틈이 드러나기 때문입니다.',
    'analyst.alert3':'두 화면 모두 같은 항적입니다. 발사 추정 지점은 중국과 러시아입니다.',
    'reed.both':'두 화면 다 같은 결론입니까?',
    'analyst.alert5':'잠깐만요. 실선까지만 관측됐습니다. 점선은 추정 경로입니다.',
    'lin.none':'저 시각에 우리 쪽 발사는 없었습니다.',
    'anna.neither':'우리도 없습니다. 그쪽 기록을 보내시오.',
    'reed.nothing':'발사한 게 없는데 뭘 보내란 겁니까?',
    'lin.alert9':'첫 섬광은 미국 쪽에서 왔어요. 워싱턴은 부인하는데, 원본을 안 줍니다.',
    'anna.alert10':'사전 통보도 없었어요. 모스크바는 미국의 기습으로 판단합니다.',
    'wire.launch0':'무인기 운용은 AI가 맡습니다. 핵 발사만큼은 각국 정상이 직접 승인합니다.',
    'wire.launch1':'중국과 러시아가 보복을 승인했습니다. 두 나라에서 미국을 향해 핵미사일이 발사됐습니다.',
    'analyst.launch2':'이번엔 발사 장면이 찍혔습니다. 중국과 러시아 양쪽에서 옵니다!',
    'wire.launch3':'미국도 중국과 러시아를 향해 발사했습니다. 네 방향 모두 핵미사일이 날고 있습니다.',
    'lin.now':'봐요. 미국이 쐈잖아요. 방금 레이더에 잡혔어요.',
    'wire.launch5':'영국과 프랑스가 긴급 회동합니다. 인도와 파키스탄의 무인기가 대치하고, 한일 양국은 민항로를 닫았습니다.',
    'rig.launch6':'최초 섬광의 원점을 찾았습니다.',
    'pilot.where':'어디야?',
    'rig.launch8':'우리 배입니다. 돛이 떨어질 때 인양 고리가 펼쳐졌습니다.',
    'rig.radio0':'출근길 승강장입니다.',
    'rig.radio1':'학교 운동장입니다.',
    'rig.radio2':'아파트 단지입니다.',
    'rig.radio3':'야간 횡단보도입니다.',
    'rig.choice0':'전부 인양하면 화성에 돌아갈 전력도 다 씁니다. 지구에선 재충전할 수 없습니다.',
    'rig.choice1':'근거리 비행은 가능합니다. 하지만 혼자서는 돌아갈 수 없습니다.',
    'pilot.count':'저 아래 몇 명이야?',
    'rig.choice3':'아직 세고 있습니다.',
    'pilot.stop':'그만 세.',
    'rig.sealed1':'모든 탄두를 지구 궤도 밖의 빈 공간으로 옮겨 봉인했습니다.',
    'wire.threat0':'세 나라 모두 상대가 탄두를 가로챘다고 보고 있습니다. 2차 핵 공격을 준비 중입니다.',
    'pilot.threat1':'세 곳에 똑같은 봉인 영상을 보냈어. 자기들 식별 번호가 뻔히 보이잖아.',
    'analyst.threat2':'우리 식별 번호가 맞습니다. 다만 조작 가능성을 배제할 수 없습니다.',
    'pilot.threat3':'어느 나라에 내리든 나머지 두 나라는 내가 그쪽에 무기를 넘긴 줄 알겠지.',
    'rig.threat4':'위치를 공개하면 추격대가 몰려옵니다. 아까 보낸 편지는 지구에 남아 있습니다.',
    'pilot.bait':'당신들이 쏜 건 전부 내가 가져갔다.',
    'pilot.come':'돌려받고 싶으면 나한테 와.',
    'rig.bait2':'세 곳의 조준을 우리 쪽으로 돌리세요. 육지에서 멀리 떨어진 바다 위로요.',
    'tower.radio0':'태평양 편대, 표적 확인.',
    'tower.radio1':'연안 편대, 표적 확인.',
    'tower.radio2':'극지 편대, 표적 확인.',
    'analyst.enemy0':'공해상에서 세 곳이 각각 확인했습니다. 표적은 하나. 적성 001입니다.',
    'reed.second':'2차 발사 보류. 그 채널은 열어 두세요.',
    'wire.enemy2':'세 정부 모두 추가 발사를 보류했습니다. 먼저 발사한 미사일은 여전히 행방불명입니다.',
    'rig.enemy3':'위치 신호를 켜 두면 지구의 모든 무인기가 우리를 쫓아올 텐데요.',
    'pilot.enemy4':'그냥 둬. 나를 쫓는 동안은 서로를 쫓지 않을 테니까.',
    'rig.enemy5':'무인 발진 기지 세 곳을 표시했습니다. 추격대를 민간 항로에서 떼어 놓으세요.',
    'tower.deck0':'정찰기 회수. 무인 추격대를 발진시켜라.',
    'rig.deck1':'랩터에 달린 흰 장치, 구조용 연결구입니다. 전투기에 왜 저게 있죠?',
    'pilot.deck2':'수면을 봐. 물살 두 줄이 먼저 움직여.',
    'tower.radio3':'회수 완료. 다음 편대 발진!',
    'rig.radio4':'두 물살 사이로 들어가세요.',
    'rig.radio8':'흰 연결구는 무사합니다.',
    'tech.lift0':'들리세요? 하선 처리가 됐다는데, 전 아직 승강기 안에 있어요.',
    'pilot.deck':'빔 끊어! 승강기에 사람 있어!',
    'rig.lift2':'발진 갑판 정지. 승강기 칸을 견인할 수 있습니다.',
    'tech.radio0':'걸렸어요! 꽉 잡고 있을게요.',
    'tech.number0':'구조해 준 기체 번호를 적으라는데요.',
    'desk.number1':'번호를 보셨으면 말씀해 주세요.',
    'tech.number2':'지금 뉴스에 나오는 저거요.',
    'air.fuel0':'여기는 708편. 연료가 부족합니다. 돌아갈 수 없습니다.',
    'lin.fuel1':'J-20 긴급 출격. 신호를 중심으로 포위망을 좁히세요.',
    'rig.fuel2':'추격대가 여객기 앞을 가로막고 있습니다. 무인기를 항로 밖으로 유인하세요.',
    'air.radio0':'신호 보입니다. 지금 통과합니다.',
    'air.radio1':'틈이 보여요. 빠져나갈 수 있습니다.',
    'rig.radio5':'포위망이 열린 쪽으로 이동하세요.',
    'lin.hole':'왜 저기만 비었지?',
    'analyst.half1':'도시를 향해 급강하한 것처럼 보입니다. 위에서 보면 저 틈으로 여객기 한 대가 지나갑니다.',
    'lin.track':'여객기 항적을 워싱턴과 모스크바에 보내세요.',
    'analyst.half3':'우리 레이더의 탐지 범위가 드러납니다.',
    'lin.half4':'그래도 보내세요.',
    'anna.ice0':'Su-57이 지키는 건 빈 격납고예요. 미국 무인기들이 왜 계속 접근하죠?',
    'rig.ice1':'양쪽이 서로를 조준했습니다. 발사 전에 두 조준을 빼앗으세요.',
    'anna.ice':'조준선이 바다로 향하고 있어요.',
    'anna.first1':'린이 보낸 영상 속 여객기도 저런 틈으로 지나갔죠. 구조 통로입니다.',
    'anna.halt':'우리가 먼저 멈추겠습니다. 기록해 두세요.',
    'reed.record':'기록했습니다. 우리 쪽도 멈췄습니다.',
    'crew.first4':'구조정, 유빙 지대 통과. 두 편대 모두 우릴 보고 있습니다.',
    'rig.radio6':'얼음이 솟는 곳에서 벗어나세요.',
    'analyst.records0':'Su-57이 구조정을 호위했습니다. 또 그 흰 연결구가 보입니다.',
    'wire.records1':'같은 휴전을 기록한 두 개의 영상. 양측은 원본을 공유하기로 했습니다.',
    'wire.mandate0':'세계연합군의 권한은 두 가지로 한정됩니다. 탄두 회수, 그리고 001의 생포입니다.',
    'union.mandate1':'영국과 프랑스는 참관합니다. 인도는 시각 기록을 대조하고 한일 양국은 구조와 관제를 맡습니다.',
    'rig.mandate2':'세 기체의 흰 연결구가 서로 맞물립니다. 궤도 구조 장비의 일부예요.',
    'analyst.mandate3':'충돌 사고 뒤 폐기한 계획입니다. 후속 무인기들이 연결구를 그대로 물려받았습니다.',
    'reed.mandate4':'세 나라가 각자 제어권을 내줘야 합니다. 서로를 조준하는 동안엔 결합할 수 없어요.',
    'union.radio0':'첫 번째 제어 키 대기 중.',
    'union.radio1':'상호 조준을 해제하세요.',
    'union.radio2':'세 나라 모두 같은 채널입니다.',
    'reed.key':'비행 제어권을 넘깁니다.',
    'lin.key':'항로 통제권을 맡기겠습니다.',
    'anna.key':'이번에도 우리가 먼저 믿어 보죠.',
    'rig.radio7':'탄막이 끊긴 틈을 따라가세요.',
    'rig.orders0':'세 나라가 같은 명령을 내렸습니다.',
    'pilot.what':'뭐라고?',
    'rig.orders2':'당신을 잡으랍니다.',
    'pilot.good':'……됐다.',
    'rig.lonely1':'추격 신호가 사라졌습니다. 추가 명령도 없습니다.',
    'mira.nine':'아홉 번째 도시까지 껐어. 이젠 끌 스위치도 없어.',
    'union.timetable1':'탄두 위치를 확인할 때까지 출항을 보류합니다. 검증은 사건 발생 16일째 끝납니다.',
    'rig.timetable2':'이 적재량이면 스타십은 12일째까지 떠나야 합니다. 다음 기회는 26개월 뒤입니다.',
    'home.timetable3':'우리에겐 26개월이 없어요.',
    'rig.short0':'발사 대기 중 파편이 마지막 급유선의 자세 제어 장치를 망가뜨렸습니다.',
    'pilot.short1':'길을 열어 줘. 견인하는 동안은 빔이 안 나가.',
    'rig.short2':'붙으면 견인, 떨어지면 사격입니다. 줄을 놓아도 급유선은 계속 움직입니다.',
    'rig.couplers0':'도킹 완료. 연료 주입을 시작합니다.',
    'reed.loss':'저 배를 놓치면 탄두가 어디 있는지 영영 모를 수 있어요.',
    'anna.intact':'그래서 배를 온전히 데려오라고 했습니다. 안에 사람이 있어요.',
    'union.radio3':'봉인 확인 전까지 출항을 막아라.',
    'rig.radio10':'급유 완료. 조금만 더 버티세요!',
    'home.deed0':'화성 평의회가 승인했습니다. 조사단은 격리 구역에 들어가도 됩니다.',
    'pilot.deed1':'내 비행 기록도 넘겨 줘. 답장은 전력 관제실의 미라한테 보내고.',
    'union.deed2':'접수했습니다. 검증이 끝날 때까지는 떠날 수 없습니다.',
    'rig.chase0':'유니슨이 수리를 마쳤습니다. 견인 장치로 스타십을 붙잡으려 합니다.',
    'pilot.us':'난 당신 배의 엔진이 필요하고, 당신은 내 견인선이 필요하죠.',
    'union.chase2':'추진부만 정지시켜라. 승객 구역을 손상시키면 안 된다.',
    'watch.radio9':'파편 속에 여객선이 있습니다!',
    'pilot.stay':'놓지 마! 내가 잡았어!',
    'anna.brace':'엔진 역추진! 객실을 붙잡아요!',
    'lin.crew':'통로를 열어요. 구조정부터 통과시켜요!',
    'cab.release0':'승객 전원 확인했습니다.',
    'rig.release1':'구조선 고정 완료. 탑승을 마쳤습니다.',
    'lin.take':'지금이면 잡을 수 있습니다.',
    'anna.people':'민간선이 아직 우리 사이에 있어요.',
    'reed.clear':'그럼 사선이 빌 때까지 기다립시다.',
    'union.release6':'민간선 통과. 스타십은 이미 추격 범위를 벗어났습니다.',
    'board.rewind0':'첫 경보부터 다시 보죠. 각국의 원본에서 추정 경로를 빼 주세요.',
    'reed.twice':'제 두 화면에 같은 기록 번호가 찍혀 있죠. 우린 자료 하나를 두 번 셌어요.',
    'lin.before':'발사 시각표를 제출합니다. 우리가 보복을 승인한 뒤에야 미국이 처음 쐈습니다.',
    'anna.gap':'이 영상엔 우리 감시망의 빈틈도 찍혀 있어요. 공개하세요.',
    'analyst.rewind4':'인양선 한 척과 찢어진 돛입니다. 세 나라의 시각 기록이 일치합니다.',
    'board.rewind5':'탄두 전량 확인. 봉인 상태 양호. 사라진 시각과 귀환 전력을 쓴 시각이 일치합니다.',
    'analyst.rewind6':'승강기, 708편, 사격 중지. 따로 남긴 기록들이 모두 일치합니다.',
    'board.letter1':'그럼 지구를 공격하겠다는 말은 언제 했죠?',
    'board.letter2':'그런 말은 없었습니다. 도발은 우리가 쏜 뒤였죠. 무인기와 기지 피해는 기록에 남깁니다.',
    'union.letter3':'추격을 철회합니다. 첫 공동 답장은 미라에게 보냅니다. 펌프에 맞는 어댑터가 필요할 겁니다.',
    'tech.letter4':'다음에 오시면 제가 저녁 살게요.',
    'lab.transit0':'미라가 만든 어댑터가 맞습니다. 기술 답신을 보냈습니다. 다음 중계를 기다립니다.',
    'home.transit1':'두 구역씩 돌아가며 불을 켭니다. 아홉 도시 모두 공기 공급은 유지됩니다.',
    'rig.transit2':'고정쇠 네 곳에 성에가 꼈습니다. 화물 봉인은 이상 없습니다.',
    'rig.transit3':'출항 205일 만에 화성에 도착했습니다. 비상 전력은 72시간 남았습니다.',
    'lab.ready0':'펌프 한 대에 12MW씩, 제어와 공기 공급에 4MW. 40MW를 전부 씁니다.',
    'mira.ready1':'여섯 시간이야. 그다음은 우리 발전소가 맡아.',
    'mira.top':'들려. 물이 관을 타고 올라오고 있어.',
    'mira.spill':'컵! 물이 넘쳐!',
    'lab.ignite4':'외부 전력 차단. 아홉 도시 모두 자체 전력으로 가동 중입니다.',
    'mira.light':'네 방은?',
    'pilot.home':'이제 켜 줘.',
    'mira.porch':'다음엔 그냥 문 두드려.',
    'wire.treaty0':'1년 뒤, 공동경보·평화협정이 발효됐습니다. 세계연합군의 임시 지휘권은 오늘로 끝납니다.',
    'union.treaty1':'공동 감시는 유지합니다. 미확인 항적은 즉시 알리고, 관측 원본과 발사 일정을 공유합니다. 조사 중에는 발사하지 않습니다.',
    'board.treaty2':'공동경보센터에는 무기 발사 권한이 없습니다.',
    'anna.again':'항적을 놓쳤어요. 우리 쪽에서 관측하지 못한 구간입니다.',
    'lin.fill':'빠진 영상은 우리에게 있어요. 지금 보냅니다.',
    'reed.treaty6':'미등록 구조 캡슐입니다. 세 편대 모두 귀환을 도와주세요.',
    'wire.treaty7':'오늘 공동중재소가 문을 열었습니다. 양측은 첫 군축 이행을 확인했습니다.',
    'transit.port0':'이번 역은 아르카디아입니다. 학교와 정비소, 온실 방면은 여기서 갈아타세요.',
    'home.port1':'새벽 1호가 지상 정착지에 전력을 공급합니다. 양측 평의회가 최초의 설계도에 함께 서명했습니다.',
    'rig.port2':'이곳의 얼음과 이산화탄소로 첫 여객기에 쓸 연료를 만들었습니다.',
    'earth.check1':'미확인 기체, 편명을 알려 주십시오.',
    'reed.flight':'화성발 001편. 지구 방문은 처음이십니까?',
    'pilot.visit':'아뇨. 지난번엔 좀 급해서요.',
    'earth.invitation2':'이번엔 어느 쪽에 내리시겠습니까?',
    'reed.welcome':'확인했습니다. 어서 오세요.',
  });
  const pilotName=suit=>suit.id==='kizaru'||suit.call==='KIZARU'?'키자루':suit.name;
  // Short cues stay on screen for a complete reaction. Extra time for
  // sentences and punctuation keeps the playhead independent of audio.
  function readTime(text) {
    const ink=text.replace(/\s/g,'');
    const marks=(ink.match(/[.!?…,]/g)||[]).length;
    return Math.max(2.25,.91+Math.min(3,marks)*.19+ink.length*.113);
  }
  const chapters=[],nodes=[],lookup=Object.create(null);
  let chapter;
  function entry(id,fields) {
    if(lookup[id]) throw Error('Repeated scene '+id);
    const item={id,ch:chapter.index,index:nodes.length,...fields};
    lookup[id]=item;nodes.push(item);chapter.scenes.push(id);return item;
  }
  function operation(title,day,place,news,journal) {
    chapter={index:chapters.length,title,day,place,news,journal,scenes:[]};
    chapters.push(chapter);
  }
  // Pose 0 listens, 1 speaks, 2 lowers the eyes, 3 looks up again.
  function scene(id,set,score,rows,options={}) {
    const script=rows.map(([who,words,pose=0,beat='',span=0])=>{
      const cue=words?.startsWith('@')?who+'.'+words.slice(1):null;
      if(cue && !lines[cue])throw Error('Missing caption '+cue);
      return {who,words:cue?lines[cue]:words,cue,pose,beat,span};
    });
    return entry(id,{kind:'film',set,score,lines:script,...options});
  }
  function sortie(id,goal,area,score='pulse',fields={}) {
    return entry(id,{kind:'fly',goal,area,score,...fields});
  }
  function end(id,act) {return entry(id,{kind:'report',act:act||'다음 장으로'});}
  operation('빈방',-1,'화성  /  아르카디아 평원',
    '지구의 공개 기술 방송을 미등록 수신기가 포착했습니다.','막차는 만원이었다. 서른여섯 명 모두 집에 돌아갔다.');
  scene('dust','mars','room',[
    ['notice','2049년    /    화성',0,'storm',3.4],
    ['mira','@dust1',0,'cave'],
    ['lab','@dust2',0,'shaft'],
    ['mira','@dust3',2,'shaft'],
    ['mira','@cup',0,'cup',4.4],
    ['mira','@tram',1,'call'],
    ['pilot','@dust6',0,'rig']
  ]);
  sortie('tram','멈춘 막차를 위쪽 승강장으로 견인하세요.','mine','room',{tow:true,quiet:true});
  scene('window','room','room',[
    ['mira','@lit',3,'windows'],
    ['pilot','@window1',0,'monitor'],
    ['mira','@window2',0,'desk'],
    ['pilot','@window3',0,'desk'],
    ['mira','@dark',0,'switch'],
    ['pilot','@room',0,'switch']
  ],{act:'내 방 불 끄기',switch:true});
  scene('broadcast','room','',[
    ['broadcast','자체 기동 시험   /   40 MW',0,'clamps',4.1],
    ['rig','@broadcast1',0,'parts'],
    ['mira','@call',3,'mail']
  ],{act:'지구에 구조 요청 보내기'});
  scene('outbound','space','',[
    ['','',0,'receipt',2.65],['','',0,'departure',3.6]
  ]);
  end('away','지구에 접근하기');
  operation('누가 먼저 쐈나',0,'지구  /  고궤도',
    '출처를 알 수 없는 섬광 하나로 제3차 세계대전이 시작됐습니다.','내 눈엔 찢어진 돛이, 그들 눈엔 미사일이 보였다.');
  scene('flash','space','pulse',[
    ['rig','@flash0',0,'glide'],
    ['pilot','@tear',1,'tear',3.2],
    ['','',0,'split',3.15],
    ['wire','@flash3',0,'fragments']
  ]);
  scene('alert','ops','pulse',[
    ['','',0,'alarm',2.35],
    ['analyst','@alert1',0,'mail'],
    ['wire','@alert2',0,'blind'],
    ['analyst','@alert3',0,'duplicate'],
    ['reed','@both',1,'duplicate'],
    ['analyst','@alert5',0,'guess'],
    ['lin','@none',1,'east'],
    ['anna','@neither',0,'north'],
    ['reed','@nothing',1,'west'],
    ['lin','@alert9',2,'east'],
    ['anna','@alert10',1,'north']
  ]);
  scene('launch','ops','pulse',[
    ['wire','@launch0',0,'rules'],
    ['wire','@launch1',0,'two',5.93],
    ['analyst','@launch2',0,'seen'],
    ['wire','@launch3',0,'four',5.93],
    ['lin','@now',1,'later'],
    ['wire','@launch5',0,'closed'],
    ['rig','@launch6',0,'origin'],
    ['pilot','@where',1,'origin'],
    ['rig','@launch8',0,'answer']
  ]);
  end('warning','탄두를 막으러 가기');
  operation('돌아갈 힘',0,'탄두 접근 경로 네 곳',
    '모든 탄두가 사라졌습니다. 피격을 보고한 도시는 없습니다.','작은 인양 고리는 아직 쓸 수 있다. 이걸론 집에 못 간다.');
  sortie('rings','인양 지점 네 곳을 연결하세요.','orbit','pulse');
  scene('choice','salvage','',[
    ['rig','@choice0',0,'cost'],
    ['rig','@choice1',0,'cost'],
    ['pilot','@count',3,'people'],
    ['rig','@choice3',0,'people',2.45],
    ['pilot','@stop',2,'commit',2.68]
  ],{act:'광역 인양  •  귀환 전력 100% 사용'});
  scene('sealed','salvage','',[
    ['','',0,'push',1.17],['','',0,'sweep',4.3],
    ['rig','@sealed1',0,'sealed'],
    ['','',0,'zero',3.2],
    ['mira','@call',3,'echo']
  ]);
  end('zero');
  operation('지구의 적',0,'북태평양  /  공해상',
    '외계 조종사가 사라진 무기를 가져갔다고 밝혔습니다. 새 식별명은 적성 001입니다.','세 도시에서 조준선이 사라졌다. 내 신호는 켜 두기로 했다.');
  scene('threat','ops','pulse',[
    ['wire','@threat0',0,'second'],
    ['pilot','@threat1',2,'seal'],
    ['analyst','@threat2',0,'second'],
    ['pilot','@threat3',3,'second'],
    ['rig','@threat4',0,'radio']
  ],{act:'내 위치 공개하기'});
  scene('bait','ops','pulse',[
    ['pilot','@bait',2,'beacon'],['pilot','@come',2,'beacon'],
    ['rig','@bait2',0,'bend']
  ]);
  sortie('locks','조준점 세 곳을 지나 바다로 유인하세요.','pacific');
  sortie('leaders','무인 편대장 세 대를 무력화하세요.','pacific');
  scene('enemy','ops','',[
    ['analyst','@enemy0',0,'red'],
    ['reed','@second',1,'hold'],
    ['wire','@enemy2',0,'standDown'],
    ['rig','@enemy3',0,'tag'],
    ['pilot','@enemy4',2,'tag'],
    ['rig','@enemy5',0,'sites']
  ]);
  end('hostile');
  operation('텅 빈 갑판',1,'북태평양  /  항모 전단',
    '태평양 무인기 모함의 발진 갑판이 멈췄습니다.','승강기에 한 명. 06시 14분 구조. 06시 17분 발진 레일 절단.');
  scene('deck','pacific','pulse',[
    ['tower','@deck0',0,'carrier'],
    ['rig','@deck1',0,'raptor'],
    ['pilot','@deck2',2,'raptor']
  ]);
  sortie('deckwing','항모로 복귀하는 무인 편대를 흩뜨리세요.','pacific','pulse',{wave:1});
  sortie('raptor','물살 사이로 파고들어 F-22를 무장 해제하세요.','pacific','pulse',{ace:1});
  scene('lift','pacific','',[
    ['tech','@lift0',0,'mayday'],
    ['pilot','@deck',1,'safety'],
    ['rig','@lift2',0,'safety']
  ]);
  sortie('mechanic','정비사를 구조정까지 견인하세요.','pacific','pulse',{tow:true});
  sortie('rail','승강기 비움 확인. 발진 레일을 절단하세요.','pacific','pulse',{pad:true});
  scene('number','pacific','room',[
    ['tech','@number0',0,'launch'],
    ['desk','@number1',0,'launch'],
    ['tech','@number2',0,'rescueRecord']
  ]);
  end('car');
  operation('비워 둔 항로',2,'동중국해  /  연안 상공',
    '도시를 향해 급강하하는 듯한 기체가 여객기 영상에 찍혔습니다.','저 반원을 다 채우면 708편이 지나갈 길이 없었다.');
  scene('fuel','east','pulse',[
    ['air','@fuel0',0,'jet'],
    ['lin','@fuel1',1,'fan'],
    ['rig','@fuel2',0,'lane']
  ]);
  sortie('lane','탄막을 여객기 항로 아래로 유도하세요.','east');
  sortie('dragon','J-20의 탄막이 벌어지는 틈을 따라가세요.','east','pulse',{ace:2});
  sortie('relay','비어 있는 중계소를 정지시키세요.','east','pulse',{pad:true});
  scene('half','ops','room',[
    ['lin','@hole',0,'arc'],
    ['analyst','@half1',0,'arc'],
    ['lin','@track',1,'share'],
    ['analyst','@half3',0,'share'],
    ['lin','@half4',3,'share']
  ]);
  end('safeLane');
  operation('먼저 멈춘 쪽',4,'북극해  /  유빙 지대',
    '얼음 위에서 두 편대가 사격을 중지했습니다. 양측은 각자 기록을 보관했습니다.','두 번째 편대에는 멈춰 달라고 부탁할 필요가 없었다.');
  scene('ice','polar','pulse',[
    ['anna','@ice0',0,'ice'],
    ['rig','@ice1',0,'frost']
  ]);
  sortie('polarLocks','두 조준을 가로채고 빈 얼음판으로 이동하세요.','polar');
  scene('first','ops','',[
    ['anna','@ice',0,'ice'],
    ['anna','@first1',2,'arc'],
    ['anna','@halt',1,'stand'],
    ['reed','@record',1,'both'],
    ['crew','@first4',0,'copy']
  ]);
  sortie('felon','얼음이 솟기 전에 자국을 벗어나세요.','polar','pulse',{ace:3});
  sortie('hangar','구조정 통과. 빈 격납고를 무력화하세요.','polar','pulse',{pad:true});
  scene('records','ops','room',[
    ['analyst','@records0',0,'socket'],
    ['wire','@records1',0,'copy']
  ]);
  end('joint');
  operation('세 개의 열쇠',6,'태평양  /  공동 통제 구역',
    '세 정부가 상호 조준을 해제했습니다. 001에 대한 추격은 계속됩니다.','포를 떼어 내니 그 밑에 견인 장치가 있었다. 아직 움직였다.');
  scene('mandate','ops','pulse',[
    ['wire','@mandate0',0,'coalition'],
    ['union','@mandate1',0,'watch'],
    ['rig','@mandate2',0,'socket'],
    ['analyst','@mandate3',0,'legacy'],
    ['reed','@mandate4',0,'keys']
  ]);
  sortie('converge','세 나라가 제어권을 넘길 때까지 버티세요.','joint','pulse',{wave:2});
  entry('coupling',{kind:'fusion',set:'joint',score:'lock',duration:15.4});
  sortie('unison','무장만 파괴하고 견인 장치는 남기세요.','joint','lock',{ace:4});
  scene('orders','joint','',[
    ['rig','@orders0',0,'guns'],
    ['pilot','@what',2,'guns'],
    ['rig','@orders2',0,'guns',2.3],
    ['pilot','@good',5,'off',3.4]
  ]);
  end('peace','교신 종료');
  operation('빈 화물칸',7,'저궤도  /  버려진 정비소',
    '밤사이 추가 발사는 없었습니다. 외계 기체의 신호도 끊겼습니다.','출항 점검을 두 번 했다. 두 번 다 똑같았다.');
  scene('lonely','station','',[
    ['','',0,'silence',4],
    ['rig','@lonely1',0,'quiet']
  ],{act:'집으로 돌아가기'});
  scene('bill','station','room',[
    ['','',0,'empty',4.4],
    ['mira','@nine',2,'allocation'],
    ['','',0,'incoming',3],
    ['musk','발전기 빌려 달라고 한 거, 아직 유효합니까?',0,'sender']
  ]);
  end('message','메시지 열기');
  operation('화성에 가려는 사람',8,'스타십  /  화물 구역',
    '궤도 보급소에서 승인 없이 화물 용도가 변경됐습니다.','그는 첫 도시를 지하철 한 정거장만큼 옮겼다.');
  scene('exchange','bay','room',[
    ['musk','기술팀이 도면을 읽어 냈어요. 지구에 도착하기 전부터 이걸 찾으셨더군요.',0,'files'],
    ['musk','무기가 어떻게 됐는지는 모릅니다. 이 일련번호는 알아요.',0,'files'],
    ['musk','화성에 첫 도시를 세울 때 쓸 발전기예요.',0,'plan'],
    ['pilot','몇 명이 살 건데요?',0,'plan'],
    ['musk','처음엔 백 명쯤. 왜요?',0,'plan'],
    ['pilot','어제 아홉 번째 도시까지 불이 꺼졌어요.',0,'plan'],
    ['','',0,'typing',4.6],
    ['','',0,'rewrite',4.6],
    ['musk','봉쇄선에 마지막 급유선이 묶였어요. 그 배 없인 48톤을 싣고 못 갑니다.',0,'fuel'],
    ['pilot','떠 있는 배라면 끌고 올 수 있어요.',0,'fuel'],
    ['musk','가서 돌아올 연료는 어디서 만들죠?',0,'fuel'],
    ['pilot','우선 물부터 나오게 해 줘요. 돌아올 연료는 우리가 만들게요.',0,'ice'],
    ['pilot','그런데 여기 도시를 지으면 우리 출퇴근길이 막히겠는데요.',0,'planSite']
  ],{act:'지하철 노선도 겹쳐 보내기'});
  scene('timetable','bay','pulse',[
    ['musk','그럼 한 정거장 옮기죠. 새벽 1호는 펌프에 먼저 쓰세요. 저도 같이 갑니다.',0,'move'],
    ['union','@timetable1',0,'order'],
    ['rig','@timetable2',0,'limit'],
    ['home','@timetable3',0,'limit']
  ]);
  end('deal','급유선 찾기');
  operation('마지막 급유선',10,'지구  /  저궤도',
    '세계연합군이 탄두를 봉인한 격리 구역에 들어갈 수 있게 됐습니다.','비행 기록을 남겼다. 미라의 주소도 함께.');
  scene('short','station','pulse',[
    ['rig','@short0',0,'tank'],
    ['pilot','@short1',2,'tank'],
    ['rig','@short2',0,'tow']
  ]);
  sortie('tanker','급유선을 견인하세요. 떨어지면 사격합니다.','orbit','pulse',{tow:true});
  scene('couplers','station','pulse',[
    ['','',0,'contact',1.81],
    ['rig','@couplers0',0,'dock'],
    ['reed','@loss',1,'fueling'],
    ['anna','@intact',1,'fueling']
  ],{day:11});
  sortie('guard','급유선에 나포정이 붙지 못하게 막으세요.','orbit','pulse',{wave:3,day:11});
  scene('deed','station','',[
    ['home','@deed0',0,'rights'],
    ['pilot','@deed1',0,'release'],
    ['union','@deed2',0,'hold']
  ],{day:11,act:'비행 기록 제출하기'});
  end('handoff','스타십 호위하기');
  operation('놓지 마',12,'지구 탈출 궤도  /  마지막 점화',
    '객실 구조를 위해 추격이 중단됐습니다. 두 사람이 지구 궤도를 떠났습니다.','내가 부수려던 그 손 하나가 객실을 붙들고 있었다.');
  scene('chase','space','lock',[
    ['rig','@chase0',0,'pursuit'],
    ['pilot','@us',2,'target'],
    ['union','@chase2',0,'target']
  ]);
  sortie('pursuit','유니슨의 구속 장치를 파괴하세요.','escape','lock',{ace:5});
  entry('fracture',{kind:'cut',duration:5.3,set:'escape',score:''});
  sortie('brace','객실을 위쪽 구조 지점까지 견인하세요.','escape','pulse',{tow:true,deadline:30});
  scene('release','space','',[
    ['cab','@release0',0,'pass',5.3],
    ['rig','@release1',0,'manifest'],
    ['lin','@take',1,'sight'],
    ['anna','@people',0,'across'],
    ['reed','@clear',1,'across'],
    ['','',0,'burn',5.2],
    ['union','@release6',0,'escape'],
    ['','',0,'latch',3.4]
  ]);
  end('go','첫 섬광으로 돌아가기');
  operation('첫 섬광이 있기 전에',16,'지구  /  공동 조사실',
    '추격 명령이 철회됐습니다. 세 나라가 화성으로 파일 하나를 함께 보냈습니다.','그들이 내 동생에게 답장을 썼다.');
  scene('rewind','ops','',[
    ['board','@rewind0',0,'rewind'],
    ['reed','@twice',2,'same'],
    ['lin','@before',2,'times'],
    ['anna','@gap',2,'raw'],
    ['analyst','@rewind4',0,'restored'],
    ['board','@rewind5',0,'proof'],
    ['analyst','@rewind6',0,'proof']
  ],{act:'처음 보낸 편지 열기'});
  scene('letter','ops','',[
    ['request',[
      '지구의 발전소 담당자에게.','','기계를 빌리고 싶습니다.','',
      '돌려드릴 때까지','불편하실 곳이 있다면','먼저 알려 주세요.'
    ].join('\n'),0,'letter',8.7],
    ['board','@letter1',0,'waveform',5.9],
    ['board','@letter2',0,'audit'],
    ['union','@letter3',0,'manual'],
    ['tech','@letter4',0,'invite']
  ],{act:'초대장 간직하기'});
  end('truth','항해 일지 읽기');
  operation('새벽 1호',217,'화성  /  펌프실',
    '화성의 아홉 도시가 다시 자체 전력으로 움직입니다.','맨 처음 들린 건 컵에 물이 떨어지는 소리였다.');
  scene('transit','space','room',[
    ['lab','@transit0',0,'delayed'],
    ['home','@transit1',0,'rations'],
    ['rig','@transit2',0,'frost'],
    ['rig','@transit3',0,'arrival']
  ]);
  sortie('cargo','새벽 1호를 중앙 받침대에 내려놓으세요.','mine','room',{tow:true,quiet:true});
  sortie('connect','펌프 회로 세 개를 연결하세요.','mine','room',{quiet:true});
  scene('ready','reactor','',[
    ['lab','@ready0',0,'power'],
    ['mira','@ready1',1,'power']
  ],{act:'펌프 세 대 동시 기동'});
  scene('ignite','reactor','',[
    ['','',0,'start',5.7],
    ['','',0,'stutter',3.2],
    ['mira','@top',0,'drop',4],
    ['mira','@spill',3,'spill',4.3],
    ['lab','@ignite4',0,'lit',5.5],
    ['mira','@light',3,'last'],
    ['pilot','@home',5,'last']
  ],{act:'내 방 불 다시 켜기',switch:true});
  scene('hush','room','',[
    ['','',0,'home',4.6],
    ['mira','@porch',3,'home'],
    ['','',0,'sun',4.1]
  ]);
  end('saved','1년 뒤');
  operation('화성발 001편',null,'화성에서 지구로  /  첫 정기편',
    '아르카디아와 지구를 잇는 첫 정기 여객편이 취항했습니다.','이번엔 우릴 위해 착륙 유도등을 켰다.');
  scene('treaty','ops','dawn',[
    ['wire','@treaty0',0,'year'],
    ['union','@treaty1',0,'year'],
    ['board','@treaty2',0,'year'],
    ['','',0,'alarmAgain',2.5],
    ['anna','@again',1,'gap'],
    ['lin','@fill',1,'join'],
    ['reed','@treaty6',3,'rescue'],
    ['wire','@treaty7',0,'rescue']
  ]);
  scene('port','port','dawn',[
    ['transit','@port0',0,'city'],
    ['home','@port1',0,'council'],
    ['rig','@port2',0,'fuel'],
    ['','',0,'civil',3.3]
  ]);
  scene('check','ops','',[
    ['','',0,'alarmLast',2.5],
    ['earth','@check1',0,'ghost']
  ],{act:'화성발 001편으로 응답하기'});
  scene('invitation','ops','dawn',[
    ['reed','@flight',3,'civil'],
    ['pilot','@visit',5,'visitor'],
    ['earth','@invitation2',0,'oldTicket']
  ],{act:'호놀룰루  /  HNL'});
  scene('welcome','ops','dawn',[
    ['reed','@welcome',3,'welcome'],
    ['','',0,'routes',6.5],
    ['','',0,'reef',6.3],
    ['','',0,'gate',6.75]
  ]);
  entry('credits',{kind:'roll',set:'port',score:'dawn',duration:23});
  entry('ticket',{kind:'ticket',set:'port',score:'dawn'});
  const dayAt=n=>n.id==='transit'?38:n.day??(n.ch===10 && n.kind==='report'?11:chapters[n.ch].day);
  const refit={zero:['rig','flux'],car:['guard','focus'],joint:['cells','wake']};
  const number=i=>i===14?'EP':String(i).padStart(2,'0');
  return {speakers,lines,readTime,pilotName,chapters,nodes,lookup,number,dayAt,refit};
})();

/* Progress is an event cursor and a flight manifest. Never serialize live
   targets, JavaScript timers or device dates. Replays use detached copies. */
window.IronGame.EarthLog=(function({EarthStory:Story,Data:D}){
  const {nodes,lookup,chapters}=Story;
  const integer=(n,max=1e6)=>Number.isInteger(n)&&n>=0?Math.min(n,max):0;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const after=(n,key)=>n.index>lookup[key].index;
  function events(n) {
    const has=key=>after(n,key);
    const spent=has('choice');
    return {
      launches:has('launch')?['CN-US','RU-US','US-CN','US-RU']:[],
      impacts:0,detonations:0,bank:spent?0:100,spent:spent?1:0,
      roomOn:!has('window')||has('ignite'),transmitted:has('broadcast'),
      beacon:has('threat')&&!has('orders'),mutualHold:has('coupling'),
      invitation:has('letter'),lane:has('half'),mechanic:has('mechanic'),
      seals:spent,loaded:has('release'),aboard:has('release')?2:0,
      verification:has('letter'),landed:has('transit'),pumps:has('ready'),power:has('ignite'),
      flight:has('check'),roundTrip:n.id==='ticket'
    };
  }
  function kit(source={},cursor=nodes.length) {
    const opts=Array.isArray(source?.mods)?source.mods:[];
    const mods=[];
    for(const [id,pair] of Object.entries(Story.refit)){
      if(lookup[id].index>=cursor)continue;
      const upgrade=opts.find(k=>pair.includes(k));
      if(upgrade)mods.push(upgrade);
    }
    return {power:integer(source?.power,10)||1,sp:integer(source?.sp,150),mods,
      kills:integer(source?.kills),misses:integer(source?.misses),grazes:integer(source?.grazes),
      rescues:integer(source?.rescues,9),elapsed:integer(source?.elapsed,1e8),seed:integer(source?.seed)||31459};
  }
  function key(save){return save.selectedSuit+'-'+save.difficulty;}
  function read(save) {
    if(!save.earth || Array.isArray(save.earth) || typeof save.earth!=='object')save.earth={};
    const record=save.earth[key(save)]||{};
    const n=lookup[record.at]||nodes[0],starts={};
    for(const c of chapters.slice(0,n.ch+1))starts[c.index]=kit(record.starts?.[c.index],lookup[c.scenes[0]].index);
    // 11.0 recorded the English sentence and a clip ID. Ignore the stored
    // sentence and reconstruct it from the current screenplay.
    const logs=[];
    for(const m of Array.isArray(record.radio)?record.radio:[]){
      if(!m || lookup[m.id]?.kind!=='fly' || lookup[m.id].index>n.index)continue;
      const cue=m.cue||m.voice;
      if(typeof cue!=='string'||!Object.hasOwn(Story.lines,cue))continue;
      const who=cue.split('.')[0];
      if(m.who!==who)continue;
      logs.push({id:m.id,who,cue});
    }
    if(logs.length>75)logs.splice(0,logs.length-75);
    return {at:n.id,started:record.started===true,carry:kit(record.carry,n.index),starts,radio:logs};
  }
  function checkpoint(save,log) {
    if(!log.replay)save.earth[key(save)]=clone(log);
  }
  function replay(log,index,continuous=false) {
    if(!Number.isInteger(index)||index<0||index>lookup[log.at].ch)return null;
    if(continuous && (index!==0 || lookup[log.at].kind!=='ticket'))return null;
    const copy=clone(log);
    copy.replay=true;copy.continuous=continuous;
    copy.at=chapters[index].scenes[0];
    copy.carry=kit(log.starts[index],lookup[copy.at].index);
    copy.radio=copy.radio.filter(line=>lookup[line.id].index<lookup[copy.at].index);
    if(continuous) {
      copy.carry=kit();
      copy.carry.seed=1+Math.floor(Math.random()*999999);
      copy.starts={0:kit(copy.carry)};
    }
    return copy;
  }
  function commit(log,n,flight=null,choice=null) {
    if(log.at!==n.id || n.kind==='ticket')return false;
    if(choice && !Story.refit[n.id]?.includes(choice))return false;
    if(n.kind==='fly'){
      if(!flight || flight.node!==n || flight.outcome!=='won')return false;
      const c=log.carry;
      c.power=flight.power;c.sp=flight.sp;
      c.elapsed+=Math.round(flight.time*100);
      for(const k of ['kills','misses','grazes'])c[k]+=flight[k];
      if(['tram','mechanic','lane','polarLocks','brace'].includes(n.id))c.rescues++;
      c.seed=(c.seed+1777)%1000000;
    }
    if(choice && !log.carry.mods.includes(choice))log.carry.mods.push(choice);
    const next=nodes[n.index+1];
    if(next.ch!==n.ch)log.starts[next.ch]=kit(log.carry);
    log.at=next.id;return true;
  }
  function record(log,n,m) {
    if(!Object.hasOwn(Story.lines,m.cue))return;
    const row={id:n.id,who:m.who,cue:m.cue};
    if(!log.radio.some(r=>r.id===row.id && r.cue===row.cue))log.radio.push(row);
  }
  return {events,key,read,replay,checkpoint,commit,record};
})(window.IronGame);
