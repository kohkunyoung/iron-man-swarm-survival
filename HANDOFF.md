# 인수인계 · 로스터 리프트

## 현재 최신 상태 · v12.11.0 Endless Flight

**[Codex]** 기준 커밋 a358289 이후 사용자가 스토리 감상과 작전 선택을 없애고 한 판의 전투와 최고 기록에 집중하도록 요청했다. START는 키자루로 곧바로 출격한다. 16번째 보스를 격파하면 장비·잔기·점수를 이월해 같은 맵에서 다음 바퀴를 시작한다. WAVE DRILL은 직전 잡몹 구간을, BOSS DRILL은 보스전을 선택하는 훈련이다. 15번에서는 세 기체를 먼저 상대한다. 기존 캐릭터와 예비 기체 자료는 보존한다. 과거 캠페인의 경로와 검사는 복원하지 않는다. 이전 인계는 `git show a358289:HANDOFF.md`에서 볼 수 있다.

[게임 안내](README.md) · [편성표와 규칙](GDD.md) · [검증 결과와 남은 확인](TODO.md) · [공개판](https://roster-rift.geonyeonggo6.chatgpt.site/)

보스 격파 후 선택한 난이도에서 CONTINUE로 다음 편대를 시작할 수 있다. 아파치 구조물과 잔해는 지형의 날씨와 명암 보정을 공유한다. 해상 4·5번 전투에는 마야의 침몰과 버지니아의 수중 접근 장면이 있다. 보스가 등장하면 상단 체력계가 진행계 자리를 사용한다. SR-71은 추월 후부터 표시한다. 편대와 공격은 Director와 Combat, Flights, Orbital에서 출격 시드에 따라 결정한다.

## 최근 인계 로그

- **[Codex] v12.11.0 트라이던트 교전**. 합체 후 여섯 공격과 광폭 Crown Breaker를 교체했다. 기종별 두 기술의 키와 보스 ID는 유지한다. DOM과 저장 필드 변경 없음.
- js/interceptors.js와 js/k3.js 사이에 js/trident-combat.js를 로드한다. IronGame.TridentCombat이 boss.link에 현재 동작과 시각을 저장한다. 기체 자세 적용 후 발사대를 갱신하고 예약 사격과 광선 동기화를 처리한다. h.prism은 전용 예고와 판정을 사용하므로 일반 빔을 중복 렌더링하지 않는다. 필살기 시각 변경은 TridentCombat.times를 기준으로 맞춘다. 코어 반격 보정은 Tactics.strike에서 처리한다.

- **[Codex] v12.10.0 트라이던트 합체**. 15번에서 마지막 세 기체의 위치와 비행 방향을 이어받는다. Su-57과 J-20을 잇는 네 쌍의 결합구, F-22 주익 잠금 고리, 중앙 조리개와 점화 순서를 js/trident.js에서 관리한다. 외장 수납 시 사각형 잘라내기를 제거했다.
- Trident.mechanism(t)에 grip, collar, bolt, iris, burn을 추가했다. Trident.contacts.ignition과 오디오의 기준은 배속 적용 전 합체 시계다. 일시 정지와 재생 위치 변경 후에도 시각·음향이 일치하도록 유지한다. DOM, 저장 필드, 전투 수치, 원화 파일 변경 없음.

- **[Codex] v12.9.5 라팔 M 보스전 삭제**. 12 ISS → 13 Su-57 → 14 F-47 → 15 합동전과 트라이던트 → 16 에어포스 원. 실전과 두 드릴은 16구간이며 DEV MODE는 32개 지점이다.
- 신규 DOM과 저장 필드 없음. Data.BOSSES.link_rafale, 전용 공격, 원화와 마스크를 삭제했다. 잠긴 국가의 예비 기종은 유지한다. Progression.load에서 link_rafale도 iss 지점으로 옮긴다. 같은 바퀴에 두 기록이 남은 경우 라팔 장비가 우선되도록 retired 목록에서 usa_x37b 이후에 처리한다.

- **[Codex] v12.9.4 퓨리·X-37B 삭제**. 11 B-21 → 12 ISS → 13 라팔 M → 14 Su-57 → 15 F-47 → 16 합동전과 트라이던트 → 17 에어포스 원. 일반전과 드릴 각각 17구간, 개발자 모드 34개 시작점이다.
- DOM·저장 키 변경 없음. Progression.load는 usa_fury를 usa_raider로, usa_x37b를 iss로 이전한다. ISS는 이제 미국 마지막 구역의 midboss로 직접 등록한다. Orbital.begin(s,duel)은 s.waveLength를 읽는다. 전용 패턴·위치·원화·마스크를 정리하고 tools/us-reserve.sh와 Stages.reserveSizes를 같은 7×5 순서로 맞췄다.

- **[Codex] v12.9.3 후반 교전 순서 변경**. 실전과 두 드릴, DEV MODE 모두 16 Su-57 → 17 F-47 → 18 TRIAD / TRIDENT → 19 Air Force One 순이다. 각 교전의 편대, 기준 내구도와 등장 연출을 유지한다.
- 신규 DOM과 저장 키 없음. Progression.load는 버전 갱신 전에 Portable.newer로 v12.9.3 이전 기록을 구별한다. 이전 순서에서 트라이던트만 격파한 바퀴는 link_su57 지점으로, 두 보스 모두 격파한 바퀴는 17·18번의 순번별 장비가 유지되도록 변환한다. 단독 규칙 검사에서도 load 호출 전에 portable.js를 읽어야 한다.

- **[Codex] v12.9.2 호넷 보스전 삭제**. 기존 10~20번을 한 칸씩 당겼다. 08 F-22A → 09 SR-71 → 10 F-117 순서다. 공중 전장의 시간대는 F-117 진입 기준으로 계산한다. 실전과 두 드릴은 19개 교전, DEV MODE는 38개 시작점이다.
- 신규 DOM과 저장 필드 없음. 실전 Data.BOSSES.link_hornet, 전용 원화와 마스크, 공격, 선로딩을 삭제했다. 해군 일반 함재기 hornet과 잠긴 국가용 예비 편성은 유지한다. Progression.load에서 link_hornet 기록을 usa_raptor_mid로 이전한다. 기존 link_foxhound 이전과 함께 처리하고 난이도별로 바퀴가 높은 기록을 우선한다.

- **[Codex] v12.9.1 MiG-31 보스전 삭제**. 실전과 두 훈련, DEV MODE의 순서는 07 포드함 → 08 F-22A로 연결한다. 20개 교전, 관찰 시작점 40개다. 기존 09~21은 한 칸씩 당겼다. 공중 배경 시계를 한 구간 앞당겨 F-117의 야간 진입을 유지한다.
- 새 DOM과 저장 필드 없음. 전용 원화·마스크·공격과 실전 Data.BOSSES.link_foxhound를 제거했다. 잠긴 러시아 예비 편성은 유지한다. Progression.load에서 이전 link_foxhound 기록을 검증 후 usa_ford로 통합한다. 훈련과 관찰 테스트에서 번호 대신 기체 ID로 위치를 찾는다.

- **[Codex] v12.9.0 J-20 해상 교란전**. 06번 단독 교전에만 적용한다. 순차 스크립트는 pursuit → dragon → combat 순서다. 신규 DOM과 저장 필드는 없다. 기존 `Data.attackName`과 `Data.rageProfile`은 link_j20의 전용 이름과 dragon을 반환한다.
- `Combat`이 첫 교전 프레임에 `salvo`를 호출한다. `Dragon.launch/tick/pose/resolve`가 각각 사격·시간·기체 자세·조기 포착을 맡는다. 좌표는 `Operations.locate`에서 축소 후 회전한 무장창에 맞춘다. 중앙부 예약 사격은 실행 시점의 좌우 파손 여부를 확인한다. `Radar.scan`은 공통 포착 규칙을 유지한다. `WorldArt.dragonScope`의 허상은 충돌 목록이나 그림자 캐시에 넣지 않는다.
- 검수 경로는 BOSS DRILL → 06 또는 DEV MODE → NAVY → 06 → BOSS다. 실제 스캔과 보상은 전자에서, 미포착 시 네 가지 패턴은 후자에서 확인한다.

- **[Codex] v12.8.0 잡몹 드릴**. `Combat.start(save,{practice:index,waveDrill:{power,sp,seed}})`는 0부터 세는 Director 인덱스를 받는다. 기존 보스 훈련은 practice만 전달한다. `s.waveHits`에는 훈련에서 목숨을 잃은 경과 시각만 쌓는다. `Game.waveControls`와 `waveReport`는 game.js 내부 함수다. 궤도에서는 Orbital.begin의 duel 플래그를 끄고 다음 보스 접근 직전 결과를 낸다. 후반 스텔스 편대의 usa_f117 원화도 마지막 구역 로딩 목록에 포함했다.
- 새 DOM은 `#waves`와 `#wave-` 접두사 아래 drill, chart, area, span, prev, select, next, intel, power, sp, seed, roll, rules, start, actions, edit, new, advance다. cacheDomElements에 전부 매핑했다. Data는 버전만 올렸다. 저장 키와 기록 형식은 유지한다. 셔플과 재도전은 본편 출격 순서를 변경하지 않는다.

- **[Codex] v12.7.0 레이더 및 21개 교전**. Director 15번 `iss`는 가상 무인 방어 모듈을 탑재한 ISS다. Orbital.truss가 광선 원점과 피격 부위 및 작화를 공유한다. 같은 궤도에서 편대만 바꾸며 16번 X-37B로 이어진다. 18번 `link_su57`은 기존 felon 원화를 쓰고 Operations와 Onslaught에서 별도 기동·광폭을 처리한다. 19번 합동전과 합체는 유지한다. 두 보스의 Data.BOSSES 키는 기존 색인 뒤에 추가했다.
- **조작 계약**. Director 다음에 `js/radar.js`를 읽는다. DOM `#scan`과 C 키는 Radar.scan을 공유한다. 기체별 echoUntil과 lockUntil은 s.elapsed 기준이다. Radar.canHit을 Tactics.live, strike, hit에서 확인한다. 완전 은폐와 후방 기습 전환 중에는 포착할 수 없다. DEV 자동 격파와 기존 기체 ID 기반 체크포인트를 유지한다. 검수 결과는 TODO.md에 기록한다.

- **[Codex] v12.6.1 아파치 무장 색상**. `Stages.mountFinish`에서 USA 무장 시트의 아파치 포드·거치대 두 영역에 동체와 어울리는 회색을 입힌다. 원본과 예비 시트 모두 같은 캐시 경로를 쓴다. `USScenes.apache`의 로터 반사광도 맞췄다. 다른 보스와 공유하는 시트의 나머지 영역, 조준·발사광, DOM ID·Data 키와 저장 형식은 그대로다.

- **[Codex] v12.6.0 K3 II**. K3의 43% 장갑 파괴 시 K3.deploy를 호출한다. b.deployment는 1.86초 후 b.siegeMode로 넘어간다. b.wings의 두 포는 기존 파괴형 포드와 독립적이다. K3.muzzle(b,wing)은 인자를 생략하면 기존 주포, 0·1이면 좌·우 보조포 끝을 반환한다. K3.railContact의 wing 플래그로 약점 직격을 구분한다. Stages.paths.k3Wing을 육상 전장에 선로딩한다. kor_k3.siegeMoves는 실전 2단계에만 섞고 Combat.patterns는 DEV 재생을 위해 양쪽 패턴을 합친다. DOM ID와 저장 형식은 그대로다.

- **[Codex] v12.5.1 키자루 스킬 원화**. 전투 하단의 Q·W·E·ULT 네 버튼은 공통 선로딩하는 `Stages.paths.skillArt` 한 장을 참조한다. `art/light-skills.webp`는 768×768이며 좌상단부터 행 순서로 배치했다. SVG viewBox는 각 칸에서 3px 안쪽을 사용한다. 버튼의 strong은 단축키, span은 비용과 재사용 시간으로 유지했다. DOM ID·Data 키·저장 형식·전투 규칙 변경 없음.

- **[Codex] v12.5.0 K3 THUNDERCLAP**. 기존 kor_k3의 일곱 번째 패턴 thunderclap을 추가했다. 실전 첫 덱은 railShot 다음에 배치한다. K3.track에서 스크롤에 고정된 재폭발을 관리하고 K3.ground와 K3.readout으로 지면과 경고를 그린다. b.ventUntil과 b.elapsed가 냉각 시간의 기준이며 Tactics.strike에서 직접 타격만 증폭한다. DOM 및 저장 변경 없음. DEV MODE에서 7번으로 이동하면 재생된다.

- **[Codex] v12.4.0 SR-71 추격전**. 기존 usa_blackbird의 실제 등장 직후 Pursuit.start로 촬영 회피, 호위기 탐지탄, 추월, 역추격, 이탈을 관리한다. js/pursuit.js는 combat.js 직전에 읽는다. Pursuit.lane이 거리 판정과 비행운을 함께 계산한다. Tactics와 Abilities 모두 pursuit.range를 확인한다. s.defeat가 escaped면 격파 처리 없이 종료한다. DEV 패턴 선택은 역추격으로 진입한다. 새 DOM ID, 저장 키, Data 필드 없음.

- **[Codex] v12.3.4 적 피격 점멸**. 피해가 들어오면 Tactics.hit에서 기체별 hitAt을 기록한다. Tactics.hitAlpha는 s.elapsed로 밝기를 계산한다. Stages.warmMask와 hitTint에는 고정 원화를 사용한다. 광폭 전환용 가변 캔버스는 기체마다 재사용되므로 캐시 키로 쓰지 않는다. 보스의 포트 피격 타이머가 중복 차감되던 부분도 수정했다. DOM ID, Data 키, 저장 형식과 전투 수치는 그대로다.

- **[Codex] v12.3.3 트라이던트 결합 연출**. 세 기체의 날개 윤곽과 접힘 축, 동체 덮개와 가이드, F-22 주익 운반대의 궤적을 수정했다. `Trident.contacts`의 체결 시각을 렌더러와 `Audio.approach`가 공유한다. `Trident.wingPose(t,d)`는 연출 시간과 좌우 방향으로 계산한다. 일반·단축 속도, DOM ID, Data 키와 저장 형식은 그대로다.

- **[Codex] v12.3.2 전투 문구 영어 통일**. B-21 재포착, F-22 후방 경고, SR-71·F-117의 지시와 보상, 트라이던트 합체 자막 및 기본 등장 문구를 영어로 바꿨다. 미사용 한글 글꼴과 생성 도구를 정리했다. verify.js가 en-US와 실행 코드의 한글을 검사하고 browser_smoke.py가 캔버스 문구 12개를 확인한다. DOM ID, Data 키, 저장 형식과 전투 규칙은 그대로다.

- **[Codex] v12.3.1 버지니아 핵 발사 복원**. v12.0.0에서 제거됐던 a358289의 art/whiteout.webp와 해상 폭발, 열 소멸, 경보와 폭발음을 복원했다. Data.VIRGINIA.limit는 60초다. Combat의 boss.launch는 실전과 훈련에서 부상 후 시작한다. DEV MODE에서는 usa_sub 전용 8번 launch가 경고 10초부터 실행된다. 무작위 공격 목록에 섞지 않는다. s.strike 동안 입력·생존 시간을 정지하고 USScenes.whiteout과 Audio.strike가 같은 시계를 사용한다. 일반전과 훈련은 defeat=nuclear로 끝나며 관찰은 시연 종료 후 정상 진행한다. NAVY에서만 원화를 미리 불러온다. DOM과 저장 형식 변화 없음.

- **[Codex] v12.3.0 K3 Shadow**. Director 03에 Data.BOSSES.kor_k3를 삽입했다. 저장은 기존 보스 ID를 유지한다. 에이브람스 격파 기록으로 이어하면 K3 앞 편대부터 시작한다. DOM 변경 없음. js/k3.js는 combat.js 직전에 로드한다. K3.locate와 muzzle은 차체와 포신 좌표를 나눠 계산한다. art/k3-parts.webp는 교전용 두 부품이고 art/k3.webp는 훈련·이어하기 전용이다. 레일건 피격은 K3.track이 기록하는 직전 위치부터 현재 위치까지의 선분에만 적용한다. Tactics.clear의 전체 소거가 연사 예약도 해제한다. DEV MODE는 19개 교전 141개 공격을 재생한다.

- **[Codex] v12.2.1 아파치 연속 점사**. Combat의 longbow 목록 네 번째 항목 m230은 기존 chain 횡사격과 별개다. b.chin.bursts일 때만 trainChin(s,b,dt)에서 두 표적을 차례로 잡고 발사 큐의 core를 통해 사격한다. 시각 효과는 USScenes와 Ordnance에서만 그린다. DEV MODE는 기존 헬파이어 다음에 표시한다. DOM, 저장, 스크립트 순서는 그대로다.

- **[Codex] v12.2.0 기종별 무장**. BOSS DRILL에 #armament를 추가했다. Data.EQUIPMENT는 실전 18종의 영문 설명이며 개발자 모드도 Data.attackName을 쓴다. Combat의 ramSalvo, seaSparrow, crossWake는 기존 포드 레이저·갑판 순항미사일·어뢰 기뢰 패턴을 대체한다. Onslaught.create에 fordMissiles를 전달한다. 전용기는 Combat.commandSalvo에서 guard가 있는 호위기를 호출하며 사격은 guardPass만 맡는다. 기존 합체·체크포인트·저장 키와 스크립트 순서는 유지했다. 장비 추가 시 GDD의 공개 사양과 창작 설정 구분을 따른다.

- **[Codex] v12.1.0 TRIAD → TRIDENT**. 16번의 같은 trident ID에서 합동전, 합체, 본체전을 순서대로 실행한다. 새 js/interceptors.js는 combat.js 전에 로드한다. boss.trio이면 parts는 독립 표적 세 개(part=ace)이며 parts[3]이 없다. 체력계는 세 기체의 hp 합계를 사용한다. Arsenal.hullContact가 기체별 윤곽 판정을 맡는다. 마지막 무력화 후 arrival.donors에 세 자세를 넘겨 Trident.rendezvous로 이어간다. 이때 entryMiss를 초기화하거나 체크포인트를 만들지 않는다. DEV MODE 31번 위치에서 합동전의 네 기술 뒤 본체 패턴을 재생한다. DOM ID, Data 키, 저장 형식 및 로드 이미지 목록은 유지했다.

- **[Codex] v12.0.10 전투 계기판**. 상단의 기록과 콤보 시간, 하단의 SP·잔기·스킬을 재배치했다. DOM ID와 Data·저장 키는 그대로다. #hearts의 하위 요소 세 개를 유지하고 data-lives와 aria-label을 갱신한다. Abilities.ULT_COOLDOWN을 시전과 #r 재충전 표시에 함께 사용한다. 스킬 버튼 위 장식은 터치를 받지 않는다. #field의 9%·78%·13% 비율과 기존 조작 좌표를 유지한다.

- **[Codex] v12.0.9 아파치 구조물 조명**. Stages.draw(g,s,scenery)는 선택 인자로 현재 지형에 그릴 함수를 받는다. USScenes.runwayDamage가 등장 중과 교전 직후 같은 위치에서 지형의 기상·채도 보정 전에 실행된다. 발광부만 네 번째 인자 emission=true로 보정 후 합성한다. USScenes.apache의 마지막 선택 인자는 상태 s이며 진입과 교전, 격추까지 같은 로터 바람 색을 쓴다. DOM과 저장, 전투 수치는 그대로다.

- **[Codex] v12.0.8 해상 연출**. link_maya.sinking은 Data.MAYA_FINISH의 burst 0.91초와 end 2.4초를 공유한다. Combat의 down 구간은 s.clock을 한 번만 진행하며 월드만 감속한다. WorldArt.sink는 격파 직전의 자세와 파괴된 장비를 이어받는다. 자체 격파음은 Audio.defeat에서, 일시정지·배속 변경 복구는 Game.restartAudio에서 처리한다. usa_sub 전용 부상은 4.6초, 단축 시에도 0초부터 1.85배로 재생한다. 훈련에서는 이미 항구를 벗어난 곳에서 시작한다. 저장과 DOM 계약은 그대로다.

- **[Codex] v12.0.7 보스 체크포인트**. 일반전과 이어하기의 Score.kill에서 본체 격파 시 checkpointPending을 만들고 game.js가 같은 프레임에 Progression.checkpoint로 한 번 저장한다. 저장 키는 유지하고 checkpoints[난이도][보스 ID]에 {after,loop,sortie,power,sp}를 둔다. Progression.destination은 다음 편대와 바퀴 및 지형을 계산하며 unlocked는 진행 역순으로 목록을 준다. Combat.start와 launch의 checkpoint 옵션은 이어하기 전용이다. continued는 훈련과 달리 계속 진행하고 기록에서는 제외한다. Data 키 추가 없음. DOM 추가는 continue, saved-wave, checkpoints, checkpoint, cleared-hull, loadout, deploy, restart-point. 편성표를 바꿀 때는 ID로 복원하는 규칙과 마지막 보스 다음 바퀴를 확인한다.

- **[Codex] v12.0.6 피해 숫자 간소화**. renderer.js에서 폭발 배경과 치명타·연타 태그를 없애고 흰색과 금색 숫자를 실제 너비에 맞춰 표시한다. stages.js의 badges와 관련 원화를 제거했다. 치명타 섬광은 0.19초다. 피해량 계산, 합산 시간, 오디오, DOM과 저장 계약은 유지한다. 공유 검증은 임의 편대의 조기 격파를 고려해 첫 105프레임에서 교전 이력을 확인한다.

- **[Codex] v12.0.5 변칙 편대와 보스 체력계**. Director.schedule은 첫 접촉부터 섞고 기본 P 순번을 유지한다. Combat의 lateral, burst, snipe는 측면 진입·연사·고정 조준 상태다. Tactics.live는 화면 밖 기습기를 제외한다. Flights의 guns와 sights를 함께 유지한다. Orbital.begin은 space.passes로 궤도 기동을 예약한다. 새 DOM ID는 boss-hp, boss-name, hp-trail, hp-fill, hp-value. Game.bossMeter가 실제 parts[3]의 hp/max를 읽으므로 본체 인덱스를 보존한다. 저장 형식과 공개 API 변경 없음. 규칙 81개, HUD·단일 HTML 업데이트 검사 통과.

- **[Codex] v12.0.4 야타의 거울**. Abilities.reflect가 기록하는 타격점과 반사점으로 Light의 빛 변환·거울·타격·복귀를 그린다. mirror.wind와 home은 변환과 복귀 시간, trail의 normal과 finisher는 고정된 반사면 각도와 마지막 타격 여부다. Audio.lightSound의 거울 계열 두 번째 인자는 화면 너비로 나눈 x좌표다. 별도 타이머나 이미지 없이 시뮬레이션에 맞춘다. DOM, 저장, 공개 API와 비용·피해·무적 시간 유지. 규칙 77개와 계약, Chromium STANDARD 한 바퀴, Firefox 로컬 실행 및 단일 HTML 업데이트 통과. 실제 휴대폰 음향은 추가 점검 대상이다.

- **[Codex] v12.0.3 개발자 모드 복원과 영어 도움말**. 타이틀 상단 DEV MODE에서 실전과 같은 Director 편성표를 사용한다. Combat.start의 review 옵션은 {stop,pace,single}이다. 0부터 짝수는 편대, 홀수는 보스 등장이다. review는 순위 제외용 practice도 참이며 BOSS DRILL과 구분할 때는 review를 먼저 검사한다. Combat.reviewStop(s)과 일시정지 중 Combat.seekAttack(s,index), Data.REVIEW_SPEEDS와 REVIEW_DEFAULT를 추가했다. DOM에 dev, review, branches, encounter, segments, single, pace, watch, jump, attack, review-deck, review-position, review-action, review-prev, review-replay, review-next, review-speed, flight-deck, score-label을 추가했다. manual은 문서의 en-US를 상속한다. 저장 키 변경은 없다.

- **[Codex] v12.0.2 적탄 원화**. `tools/ordnance.svg`의 5열 3행을 1280×1152 투명 무손실 WebP로 출력해 `art/ordnance.webp`로 사용한다. `Stages`가 공통 적재하고 `js/ordnance.js`에서 한 번 축소해 캐시한다. 비행 공격의 예고와 후류는 us-scenes.js, 접촉 탄체와 중심은 renderer.js 전경에서 그린다. `Combat.fire`가 소형 로켓에 skin을 고정하며 `Data.CONTACT_RADIUS`는 기존 비행 중 판정 반경 6을 표시와 공유한다. 기존 DOM ID와 저장 형식은 유지한다.

- **[Codex] v12.0.1 전장과 기술 버튼**. 세로 전투 중에만 화면 폭 제한을 해제한다. 전투 영역을 표시한 뒤 Combat.start 전에 Renderer.resize를 호출해 최초 좌표를 확정하고 ResizeObserver로 크기 변경에 대응한다. CSS가 캔버스 크기를 결정한다. 버튼의 장식용 SVG는 입력을 통과시키며 기존 q, w, e, r 및 span의 비용·대기 시간 계약을 유지한다. DOM ID, Data 키와 저장 형식 변경은 없다.

- **[Codex] 전투 흐름**. `js/director.js`의 `Director.rounds`가 일반전, 훈련, 진행계와 다음 바퀴의 공통 편성표다. `Director.configure`에서 난이도와 반복 압박을 계산한다. 전투 시드와 보급 시드를 분리했다. `js/fleet.js`는 기체·무장·패턴 등록, `js/flights.js`는 편대와 교차 기동을 맡는다. 구 캠페인, 국가 선택, 대화 및 대사 전용 로딩 경로를 제거했다.
- **[Codex] 전투 연출**. 지형은 `Stages`가 진행 중 겹쳐 그린다. 배경과 보스 시트를 미리 적재한다. `art/wings.webp`는 전투에 쓰는 기체 시트다. 새 이미지 추가 시 로더, 스프라이트 좌표와 충돌 마스크를 함께 점검한다. 기체별 무장의 예고, 총구, 이동 좌표와 발사 취소는 한 묶음으로 확인한다. F-22 반전, B-21 대피, X-37B 연결 광선, 트라이던트 결합, F-47 전용 비행을 공통 연출로 덮어쓰지 않는다.
- **[Codex] 점수와 저장**. `Score`는 `director.js`에서 배율과 점수를 계산한다. `Progression.load`가 기존 `ironman_swarm_save_v1` 설정과 기록을 읽으며 과거 진행은 출격에 영향을 주지 않는다. `Progression.record(save,s)`는 결과 진입 시 한 번만 `arcade[난이도]`에 score, time, kills, bosses, combo를 기록한다. 이어하기, 훈련과 0점 경기는 제외한다. 편집판은 `?edit=1`과 저장 키 접미사 `_edit`를 쓴다.

## 연결 계약

- 무빌드 일반 스크립트 35개를 HTML 순서대로 읽는다. `window.IronGame`과 Data, Audio, Renderer, Game을 유지한다. `Data.ARCADE_PILOTS`, `DEFAULT_SUIT`, `DIFFICULTIES`의 standard, overload, apocalypse, `BOSSES`, `FLEETS`가 출격과 등록의 기준이다. 예비 자료와 실제 편성 수는 다르다.
- `Combat.start(save,{practice:null,seed})`는 새 기록전, practice에 0부터 시작하는 정수를 주면 해당 보스 훈련이다. `Combat.advance(s,elapsed,input)`의 elapsed 단위는 초이며 1/120초씩 시뮬레이션한다. `Game.getState()`의 mode는 lobby, loading, playing, paused, result다. phase는 wave → approach 또는 flyby → boss → down 또는 salvage로 흐른다. `Game.safeLobby()` 확인 전에는 자동 업데이트를 적용하지 않는다.
- `index.html`의 ID 95개는 `js/game.js`의 `cacheDomElements()`와 일치해야 한다. 옛 작전 화면을 제거했다. 출격에는 lobby, level, launch, scores, practice를 사용한다. 전투는 field, game-canvas, score, best, clock, wave, rail, combo, bonus, hearts, power, sp, meter, q, w, e, r을 사용한다. sheet 안의 drill, settings, ranking, stats와 resume, retry, end, close를 공유한다. 전체 목록은 매핑 객체가 기준이다.
- 이전 클라이언트가 새 파일을 받는 경로는 `release.json`이다. 버전과 리소스 쿼리를 맞추고 배포 파일을 생성한 뒤 해시를 확정한다. GitHub main과 공개 Site는 별도 배포처이므로 두 쪽의 매니페스트와 런타임 자산을 맞춘다.

## 검증과 배포 순서

```sh
python3 tools/release.py --check
node --test tests/rules.test.js
python3 tests/browser_smoke.py --full 0 1 2 --drills
python3 tests/browser_smoke.py --engine firefox --file
python3 tests/browser_smoke.py --engine webkit --file
python3 tests/portable.py firefox '' index.html
node .agents/skills/swarm-collab/scripts/verify.js
```

배포 파일이 바뀌면 `tools/release.py --out dist`를 먼저 실행한다. 생성한 Roster-Rift.html에도 portable.py를 실행한다. 압축물 자체는 저장소에 넣지 않는다. 커밋 직전 원격 이력과 COLLAB_VERIFY_OK를 확인한다. 자동 입력과 실제 사람의 플레이 검증 범위는 [검수 현황](TODO.md)을 참고한다.
