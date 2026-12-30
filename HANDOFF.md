# 로스터 리프트 인수인계

## 현재 최신 상태

**v11.1.0** · 기준 커밋 f4bbebc. 금색 **지구의 적**에서 **이야기 시작 → 비행 시작**을 누른다. 본편은 00~13장과 에필로그, 82개 장면 중 비행 22개다. 선택한 파일럿이 화성 인양 기사 역을 맡는다. 현재 키자루만 선택할 수 있다. 보관 캠페인인 〈두 번째 섬광〉은 옆의 Second Flash로 들어간다. 두 캠페인 모두 한국어로 이야기를 읽고 배경음악과 효과음만 듣는다.

## [Codex] v11.1.0 한국어 대사·교신과 음성 제거

- `js/earth-story.js`의 `EarthStory.lines`가 180개 대사·무전의 원본이다. 장면의 `@이름`은 화자와 조합해 `cue`를 만든다. 서신과 직접 조작하는 부분은 같은 파일의 장면별 행에 있다. `readTime`과 장면의 최소 동작 시간을 반영하고 `autoRead`가 꺼져 있으면 다음 입력을 기다린다. 실시간 재생은 `EarthScenes.play`에서 자막 경계를 넘는 긴 프레임의 초과분을 40ms로 제한한다. 직접 넘기기와 복원은 `advance`를 쓴다. 한글 줄 나눔은 `js/earth-art.js`에서 글꼴과 가용 폭별로 계산한다. 편지 화면에서 비행 기록으로 바뀔 때 앞 제목이 사라진 뒤 새 글이 나타나도록 `paint`에서 전환 시간과 `--e-enter`를 맞춘다. 타임코드로 기체를 조립하는 장면은 조립과 문장을 함께 확인한다.
- `ironman_swarm_save_v1` 및 본편·보관 캠페인 진행 키, DOM ID, 스크립트 순서는 유지한다. `js/progression.js`가 옛 `speech`를 버린다. `EarthLog.read`가 이전 무전의 `voice` 또는 새 `cue`를 확인해 현재 대본에서 한국어로 복원한다. 이전 보관 캠페인에서 문장 자체를 저장한 교신은 `js/crisis.js`의 `restoreLine`으로 가져온다. 보관 캠페인의 출격 사유, 합체 부품별 자막과 정찰·소나·폭탄 투하 지시도 한국어로 그린다. 장비명·호출부호, 최종 보스 명판과 공통 로비 일부는 영문이다.
- `js/earth-reel.js`에 기악곡 네 곡과 효과음 묶음만 남겼다. `EarthSound`의 인물 음성 재생과 관련 설정·다시 듣기 버튼은 삭제했다. 보관 캠페인 추락 비명 샘플도 제거했다. 배경음악과 효과음 조절은 유지한다.
- 한글 변경 후 `python3 tools/hangul.py`로 확인한다. 빠진 글자가 있으면 README에 따라 `--refresh`로 `fonts/arcade.css`를 갱신한다. 현재 616개 음절을 내장했다. 마지막 장은 별도 정산 장면이 없어 탑승권에 도달해야 에필로그의 속보와 정비 일지를 비행 기록에 추가한다. 배포 목록은 `python3 tools/release.py`로 갱신한다. 실행 파일에는 설치 과정과 외부 글꼴 요청이 없다.
- 규칙 191개, 세 난이도와 장비 조합 132회, Chromium·Firefox·WebKit 본편 82개 장면, Chromium 보관 캠페인 20개 전장과 18개 교전을 자동 조작으로 완료했다. 본편 1배속에서 180개 대사가 반복 포함 191회 대본과 일치했다. 터치·재시도·저장 차단·옛 기록 복원과 320~600px 폭의 표시를 확인했다. 실제 휴대폰 발열·음량, 처음 읽는 사람의 자막 속도와 조작 난이도는 추가 확인이 필요하다.

## [Codex] v11.0.1 관제실과 지도 연출의 프레임 안정화

- 지구의 적 DOM 및 저장 형식은 그대로다. js/earth-art.js에서 작전 지도의 항적을 현재 시점까지 도달한 이차 곡선으로 그린다. 점선은 시간 간격을 유지해 관측 지점과 예상 경로를 구별한다. 발사 장면에서 지도 전환이 끝나면 가려진 발사장과 연기를 더 그리지 않는다.
- 움직이지 않는 관제실과 방 배경은 현재 그리는 화면 크기에 맞춰 한 장만 보관한다. 시점이 바뀌거나 원화가 교체되면 다시 그리며 장을 넘어갈 때 trim과 release로 해제한다. 인물, 조명, 로켓, 항적은 계속 움직인다. 영문 자막 줄바꿈은 발화 단위로 보관한다.
- v11.0.1에서 tests/earth.test.js에 확인된 항적과 추정선, 카메라 이동 및 재사용 검사를 추가했다. 규칙 188개와 Firefox 412×915 본편 82개 장면, 구조 실패와 복구, 재생 후 기록 보존, 계약 검증과 실행 파일 생성을 확인했다. 변경 시 핵 발사 화면의 좌우 분할, 결말의 민항로와 방을 다시 켜는 장면도 확인한다. 실기기 발열·음량과 실제 사람의 조작 난이도 확인이 남았다.

## [Codex] v11.0.0 지구의 적 본편 · 영문 교신과 구조 비행

- DOM은 btn-earth, earth, earth-canvas와 전용 UI를 js/game.js에서 연결한다. 편집 환경과 일반 실행 모두 순차 스크립트를 사용한다. 새 js/earth-story.js부터 js/earth.js까지의 순서와 ID는 공유 검증기에 등록했다. 파일 목록이나 내용을 바꾸면 tools/release.py로 release.json을 다시 생성한다.
- EarthStory의 장면 ID가 시간과 임무를 결정한다. EarthLog는 ironman_swarm_save_v1 안의 earth[파일럿-난이도]에 장면, 출발 상태, 선택한 장비와 열람 기록을 보관한다. 재생은 본편 기록에 덮어쓰지 않는다. speech 기본값은 90이며 autoRead가 false이면 수동으로 대사를 넘긴다. 저장소가 잠기면 세션에서만 진행된다.
- js/earth-reel.js에 영문 대사 180개와 음악 및 효과음, 입 모양용 음량 자료를 넣었다. Web Audio 재생은 js/earth-sound.js가 담당한다. 같은 대사 재사용을 포함해 191회 재생한다. 서신은 음성 없이 읽는다. js/earth-scenes.js와 js/earth-art.js는 장면과 비행의 그림을 나눠 그린다. Stages.storyArt와 storyRelease는 장면 전환 시 필요한 그림만 남긴다. 캐시 해제와 늦게 끝난 로드의 취소를 함께 유지할 것.
- EarthFlight는 120Hz로 위치와 피격을 계산한다. W의 탄 제거 후 Q의 위력이 50% 높아진다. 닫힌 방어막에 흡수된 피해는 최대 내구의 8.8%마다 3 SP로 돌아온다. 궁극기 발동 직후에도 환급될 수 있다. 708편 호위에서는 주포를 멈춘다. 최종 구조에서는 여객 구획 대신 잔해를 표적으로 삼고 30초를 고정 배속으로 진행한다.
- js/trident.js는 구 캠페인과 공유한다. 유니슨의 15.4초 합체는 js/earth-scenes.js에서 양 날개, 카나드, 동체, 걸쇠를 기계 동작에 맞게 배치한다. 건너뛰어도 같은 교전 상태로 들어간다. 등장 중 포격하지 않도록 유지한다.
- 검증은 TODO.md의 명령을 참조한다. 규칙 186개, 비행 조합 132개, 브라우저 본편 완주, 구 캠페인 20개 전장·18회 접촉, 저장 및 파일 로드 장애 복구, 오프라인 음성 재생을 확인했다. 실기기 발열과 스피커 음량, 사람의 체감 난이도는 남은 확인 사항이다.


## [Codex] v10.1.2 트라이던트 날개 접힘과 내부 체결

- js/trident.js의 Trident.mechanism(t)는 경과 시간에서 접힘, 동체 간격, 회전축 위치, 잠금과 외장 상태를 직접 계산한다. 화면을 건너뛰거나 배속을 바꿔도 동일한 시각에 같은 자세가 나온다. 축과 유압 지지대가 axisX, axisY를 공유한다. 기존 조각 반전과 분할 캐시는 제거했다.
- js/stages.js의 tridentFrame은 art/trident-frame.webp다. 장갑과 내부 기계는 모두 1050×750 원본 좌표를 사용한다. 임의로 캐시 해상도를 낮추면 부품 좌표도 변환해야 한다. Cape와 단독 재생의 로딩 목록을 함께 유지한다.
- Data.BOSSES.trident.intro는 15.4초다. 7.69초 동체, 9.86초 날개 잠금, 11.75초 외장 폐쇄, 12.74초 충격파에 js/audio.js의 효과음을 맞췄다. js/game.js에서 13.12초까지 기체명을 숨긴다. DOM, 저장 키와 전투 패턴은 그대로다.
- 규칙 166개 및 계약 검사 통과. Chromium에서 일반·동작 줄이기 구간별 내부 원화 렌더링을 확인하고 20개 전장, 18회 접촉, 증언 3건을 포함한 캠페인을 완주했다. 19.8초 영상 594프레임의 밝기·장면 변화도 확인했다. 배포 목록은 226개다. 실제 휴대폰의 스피커와 프레임은 별도 확인이 필요하다.

## [Codex] v10.1.1 합체 중계기와 작전 재개

- 라팔 M 다음, F-47 이전 대서양 편대 시계 32.1초에 전쟁 전 합동 구조 시험기의 중계기가 정정 명령을 차단한다. js/missions.js의 Data.BOSSES.trident는 part 12, fusion, 12.4초 등장, 본체와 좌우 무장·쌍발 엔진이다. 시연은 32개 지점, 보스 18기, 일반 108·광분 18·특수 4개다. Dev mode → Cape → TRIDENT에서 단독 재생한다.
- js/trident.js를 js/renderer.js 직전에 읽는다. Trident.sheet는 편대와 합체 후 기체를 준비하고, draw는 12개 양면 조각을 분리·회전·체결한다. 첫 5.21초 동안 한 번에 한 조각을 준비한다. 직접 이동하면 남은 조각을 한 번에 복구한다. 시각·효과음은 시뮬레이션 시계를 사용한다. hp는 이 보스에만 표시하며 detail은 활성 부위에만 점등한다. 비행·공격·파괴 위치를 변경할 때 Operations와 Arsenal, Onslaught를 함께 검증한다.
- 신규 DOM은 operation-track, operation-orders, objective다. 기존 review-parts에 버튼을 하나 더 두었다. 규슈·태평양·황혼·발사장·대서양이 차례로 열린다. 대서양은 재진입 직후에 저장한다. Progression.history, selectPoint, record, restore가 기존 저장 키의 operations 아래 triad1/파일럿/난이도를 관리한다. 예비기 0도 유효하고 시연은 저장하지 않는다. 기록은 /triad1로 분리한다.
- 공개 경로 위주로 원화와 시트 56개를 교체·추가했다. X-37B와 직전 보스 원화는 유지한다. 사격·비행 자세의 프레임, 공격 원점, 잔상, 발사대와 장비 배지의 좌표를 바꿀 때 실제 모바일 크기와 투사체 정렬을 확인한다. 회전 타이틀은 인물이 없는 전장 4장이다.
- 규칙 165개, 1,296회 난이도 비교, 3개 브라우저의 20개 배경·18회 접촉 및 교신 3건 완주, 저장 복구·난이도 격리, 오프라인·업데이트, 계약을 확인했다. 마지막 합체 그리기 최적화 후 Chromium에서 전 구간을 다시 완주했다. 스크립트 33개, DOM 98개, 배포 파일 225개다. 저사양 실제 휴대폰에서 장시간 발열과 음량은 추가 확인이 필요하다.

## 이전 기준

**v10.0.0** · 기준 커밋 3e5cd69. 제3차 세계대전 〈두 번째 섬광〉이 유일한 캠페인이다. 사용자가 파일럿을 바꿔도 이야기가 성립해야 한다. 현재 공개 파일럿은 키자루 하나이고 다른 여섯 카드의 잠금은 유지한다. 국가별 선택 화면은 폐지했다.

## [Codex] v10.0.0 두 번째 섬광

- [시나리오](docs/SECOND-FLASH.md)에서 사건과 지휘권 반납의 이유, 군사 장비와 허구 설정을 확인한다. LANTERN은 구조선단 호송대장의 호출부호다. 증언자는 출격한 캐릭터다. 구조등, 기록 수신과 호송 지원은 모두 공용 장비와 행동으로 처리한다. 키자루의 광선이 오인의 원인이 되지 않도록 유지한다.
- Data.CAMPAIGN_PILOTS로 공개 파일럿을 관리한다. Data.CHAPTERS의 기존 미국 슬롯과 ironman_swarm_save_v1은 유지한다. /flash1로 구간과 전체 시간을 분리해 /orbit3까지 이전 최고 기록을 보존한다. 예전 국가 자료를 별도 캠페인으로 열지 않는다.
- js/orbital.js 뒤, js/campaign.js 앞에 js/crisis.js를 둔다. window.IronGame.Crisis와 s.story가 17기 교신·기록·지원·결말을 처리한다. 마야·J-20·CF-18의 LINK는 1.60~10.60초, 반경 47, 누적 1.25초다. 교신으로 접촉을 완료하면 격추 보상은 없고 버지니아·포드·B-21에서 각각 탄막 제거를 지원한다. 실패 경로에는 확보하지 않은 증인의 지원이 없어야 한다. 재도전·시연 이동 시 초기화한다.
- DOM에서 stage-prev, stage-index, stage-next, mission-search를 제거하고 call-sign, radio-line, evidence, log-panel, call-log를 추가했다. country-modal, country-options, btn-missions는 Briefing에 재사용한다. 좌표·이전 저장값은 보존하고 지구본은 일본으로 향한다.
- X-37B 원본은 그대로다. 나머지 16기의 신규 WebP와 구조선·구명정·관측 장치를 사용한다. 원화 교체 시 tools/flight-masks.js로 윤곽과 실제 그림 위 포구를 대조하고 usa_reserve.webp와 release.json도 확인한다. 시연은 31개 지점, 17회 접촉, 기본 102개·광분 17개·핵 1개·최종 지령 3개다. X-37B와 재진입은 시연 인덱스 25와 26이다.
- 161개 규칙, 캠페인, 등급, 1,224회 회피 비교, Chromium·Firefox·WebKit 브라우저 시연과 3건 교신 완주, 폴더판·단일 HTML·갱신 및 손상 파일 복구, 계약 검증을 확인했다. 32개 스크립트, DOM 95개, 배포 목록 218개다. 실제 저사양 휴대폰의 발열·음량·손가락 가림은 추가 확인이 필요하다.

아래는 이전 버전 기록이다.

## [Codex] v9.7.2 X-37B 격추 후 대기권 재진입

- Data.META.version은 9.7.2다. 미국에서 X-37B가 격추되면 1.48초 뒤 reenter가 Passage.begin에 Passage.reentry를 전달한다. 이때 s.phase는 reentry이고 s.space와 s.passage가 함께 존재한다. 전용 하강 시계는 제거했다. 복귀 순간까지 s.space.time은 고정하고 s.passage.age로 비행과 시각을 진행한다.
- 10.4초 동안 고도는 자동으로 변하고 좌우를 직접 조종한다. 여섯 경로 중 하나를 골라 네 무리를 배치한다. Passage.fragment에서 그리기와 충돌 위치를 함께 산출한다. 불꽃과 연기는 연출용이다. 8.87초에 무사 통과한 무리당 4 SP씩 최대 16 SP를 한 번만 정산한다. 잔기와 화력은 유지한다. finishCrossing은 f.next를 복구하고 대서양 편대전 18.5초 지점으로 돌아간다.
- OrbitalArt.fall과 Horizon.descent는 Horizon.breakup을 공유한다. usa_x37b의 날개·동체와 wreck의 불꽃, usa_clouds의 구름을 재사용한다. 새 외부 파일은 없다. heatRush와 cloudBreak는 Web Audio 합성 효과음이다.
- 스크립트 31개, DOM ID와 캐시 각 94개다. 기존 review-parts에 버튼 한 개를 추가했다. Dev mode → Cape → Reentry는 part 10, section 22다. 전체 시연은 26개 지점이다. 대서양과 F-47, 마지막 교전은 section 23·24·25다. 미국·키자루의 새 기록은 /orbit3에 보관하고 이전 /orbit2 등은 그대로 둔다.
- 규칙 테스트 159개와 COLLAB_VERIFY_OK, Chromium·Firefox의 미국 캠페인 완주 및 오프라인 ZIP의 격추부터 복귀까지 확인했다. 다음 확인은 실제 휴대폰의 2× 조작 감도와 구름이 겹칠 때의 프레임 유지다.

## [Codex] v9.7.1 미국 저궤도 편대와 X-37B 보스전

- Data.META.version은 9.7.1이다. 미국 케이프 구간의 sector.orbital은 usa_x37b다. Data.encounters는 FQ-44와 F-47 사이에 X-37B를 넣는다. mid, raid, orbital이 모두 참이며 일반 6종과 광분 Solar eclipse를 포함해 미국 전체는 보스 12기, 패턴 103종, 배경 20개다.
- 스타쉽 비행 20.8초 뒤 위성 수신 결과와 관계없이 s.space에서 27초간 위성 쌍, Elytra Dawn, Cygnus, CubeSat이 출현한다. 기존 기술과 자동 사격을 복구한다. meetOrbiter가 등장 컷 3.6초와 교전을 시작한다. 격추 1.48초와 재진입 2.9초 뒤 returnFlight가 저장한 항로와 시각을 복구하고 케이프 후속 편대를 18.5초 지점에서 재개한다.
- js/passage.js와 js/campaign.js 사이에 js/orbital.js, js/horizon.js와 js/renderer.js 사이에 js/orbital-art.js를 읽는다. 스크립트 31개, DOM과 캐시 각 94개다. Orbital.locate와 port의 좌표를 조준과 발사, 그림과 판정에 함께 사용한다. 날개 두 곳과 사출구를 파괴하면 해당 장비의 예약과 지속 광선이 취소된다. 이미 분리된 탄과 위성은 계속 움직인다.
- usa_terminator, usa_orbitals, usa_x37b 원화를 추가했다. tools/us-reserve.sh로 7×6 축소 시트를 갱신한다. 실물의 용도와 가상 공격의 차이는 docs/US-ROUTES.md에 기록했다.
- Campaign.reviewRoute는 25개 지점이다. Dev mode → Cape에서 Low Earth Orbit은 section 20, part 8이고 X-37B는 section 21, part 9다. 키자루의 새 미국 코스 기록은 /orbit2로 구분하고 기존 /orbit 기록과 저장 키는 보존한다.
- 규칙 테스트 157개, 계약 검증, 미국 위협도 864회 측정과 Chromium·Firefox·WebKit 캠페인 완주를 확인했다. 세 엔진에서 동일 입력으로 577초, 피격 1회, 이어하기 0회다. 공개판의 미국 완주와 단일 HTML 오프라인판의 저궤도 진입부터 새벽 복귀까지 확인했다. 다음 확인은 실제 저사양 휴대폰에서 광선과 다수의 위성이 겹칠 때 드래그 반응과 프레임 유지다.

## [Codex] v9.7.0 미국 연속 출격과 스타쉽 궤도 비행

- Data.META.version은 9.7.0이다. Data.encounters의 미국 공중전은 랩터 → SR-71 → F-117 → B-21 순서다. 내부 구간 키는 로딩·배경음·저장에 계속 사용한다. 일반 비행에는 병과 표시나 중간 정산, 암전이 없다. Campaign.sunlight와 현지 시각은 전투 진행을 따르며, 잭슨빌 상공에서 나이트호크를 만나기 전에 밤이 된다. 발사장 방어 후 궤도에서 복귀하면 F-47 전투로 이어진다.
- 브라우저 스크립트 29개. campaign 앞에 js/passage.js, renderer 앞에 js/horizon.js를 로드한다. DOM과 캐시 각 94개. flight-brief, flight-op, flight-instruction이 비행 중 하단 기술 버튼 자리를 대신한다. 기존 저장 키는 유지하고 미국 개인 기록 키에 /orbit을 덧붙여 연장 전 기록을 보존한다.
- Passage.begin과 advance가 s.passage를 관리한다. gate·wake·spot·ship·rock·satellite의 좌표를 판정과 Horizon.draw에서 함께 쓴다. 120Hz 틱에서 8.4초, 8.8초, 8.4초, 20.8초 순으로 진행한다. 달성한 목표에 비례해 실전에서 최대 10·10·12·18 SP를 한 번씩 지급한다. 실패해도 잔기를 잃지 않으며 탑승을 놓치면 자력으로 합류한다. s.traces는 결과 화면용이다.
- Campaign.reviewRoute는 23개 지점이다. part 7이 비행이며 section 4·9·16·19에서 재현할 수 있다. Dev mode → Cape → Starship으로 발사 테스트를 시작한다. 처음에는 시범 비행을 보여 주고 드래그하면 수동으로 전환한다. 시연은 보상·기록에 영향을 주지 않는다.
- Stages.primePassage가 다음 배경과 스프라이트를 준비한다. usa_shores는 3열, usa_signal은 2×2이며 usa_starship은 선체·부스터·발사대·잔해가 분리된 원화다. usa_cape, usa_launch, usa_estuary, usa_orbit, usa_dawn을 추가하고 쓰지 않는 달 기지 usa_zone13은 삭제했다. 원화 배치와 확장 후보는 docs/US-ROUTES.md를 참조한다.
- 규칙 테스트 152개와 계약 검증, 미국 위협도 792회 측정을 통과했다. Chromium·Firefox·WebKit에서 동일 입력으로 523초, 피격 2회, 이어하기 0회, 목표 13/13을 확인했다. Firefox·WebKit에서 다운로드판 시작과 오프라인 캐시·업데이트를 확인했다. 다음 확인은 실제 휴대폰에서 발사 구간의 프레임, 저음과 드래그 감도다.

## [Codex] v9.6.32 미국 공군 요격전과 선택 도전

- 공개 범위와 저장 키는 그대로다. 신규 DOM ID가 없고 순차 스크립트 27개, HTML과 캐시 각각 91개다. 잠긴 지역·캐릭터의 전용 콘텐츠는 유지한다.
- Data.BOSSES에 usa_blackbird와 usa_nighthawk를 mid·raid로 추가했다. Data.encounters와 Campaign.reviewRoute가 실전과 시연의 순서를 관리한다. 미국 시연 19개 지점 중 9는 Intercept, 10은 랩터, 12는 Night raid, 13은 B-21이다. s.raidIndex·s.resumeWave로 기존 웨이브 시계와 다음 편대를 복구한다. 작은 F-117은 계속 출격한다.
- 정찰기에는 무장을 달지 않는다. Onslaught의 정찰 경로에 맞춰 좌우 F-16이 사격하고 촬영을 모두 피하면 9 SP, 광분에서는 15 SP를 준다. 나이트호크 그림자를 포착하면 12 SP와 남은 폭탄 최대 2발 취소를 얻는다. 발사된 탄은 유지한다. USScenes의 interceptLoss와 lossCenter는 마지막 피격 각도·위치에서 추락과 폭발을 잇는다. 기체별 다섯 조각, 이탈음, 파손 시점을 따로 둔다.
- Campaign의 makeCourse·courseStep과 전장 렌더러가 ARMY 유도등 3개와 NAVY 부표 2개의 도전을 처리한다. 전투는 멈추지 않는다. 성공 시 각각 10·12 SP를 한 번만 지급한다. 새 맵은 제안만 했다. docs/US-ROUTES.md와 docs/us-routes.webp를 참조한다.
- 기존 9기에 전용 패턴을 각 3개씩 더했다. 미국 시연은 기본 81개, 광분 11개, 잠수함 발사 1개와 마지막 지령 3개까지 96개다. missions.js의 FLIGHT_PLANS와 onslaught.js의 기동은 포구·텔레그래프·발사를 같은 좌표에 묶는다. 광분은 기존 강화 공격과 전용 패턴을 결합한다. B-21은 고리 대신 투하 궤적·기체 그림자·착탄점으로 읽힌다.
- 미국 전장 밝기와 채도를 낮추고 적탄 외곽과 중심을 보강했다. Tactics.sight는 야타의 거울 등으로 플레이어가 사라져도 마지막 위치를 반환한다. 천총운검은 검과 잔광이 지난 범위의 일반 빨간 탄만 자른다. F-47 뒤 가짜 결과에서는 기록을 확정하지 않는다. Data.commandTime으로 반전·음향·해치 컷을 함께 맞춘다.
- usa_blackbird·usa_nighthawk·usa_hatch·usa_course·usa_liveries·usa_motion 원화를 추가하고 usa_reserve를 다시 만들었다. 구 시안 break-contact와 signatures는 삭제했다. tools/release.py가 배포 art와 js의 고아 파일을 검사한다. 이후에도 동적 참조, 예비 시트, 잠금 콘텐츠와 기존 배포 링크를 확인하고 불필요한 파일은 함께 정리한다.
- 검증은 tests/rules.test.js, verify.js, tests/ratings.js, tests/us-pressure.js, 세 브라우저의 browser_smoke.py --campaign과 단일 HTML 확인으로 구성된다. 회피 부하 비교는 동일 시드의 가상 조작 기준이며 실제 클리어율과 다르다. 후속 확인은 실물 휴대폰의 효과음 밸런스와 손가락이 가린 상황에서의 부표·그림자 시인성이다.

## [Codex] v9.6.31 배포판 정리와 미국 전장별 기록

- 교체된 수평선과 전투기 시트, 통합 시트가 대신하는 구 배경 6장과 함체 11장을 제거했다. 43개 국가 172개 전장, 345개 보스의 실제 파일 경로 및 사전 로드 목록을 변경 전후 대조했다. art/에 남은 WebP는 159장이다. 후보 그림은 art/ 바깥에 보관한다.
- 미국 키자루 일반전의 근접 회피는 방향별 스파크와 변하는 소리, HUD 연속 횟수로 표시한다. 기술 비용 충족과 SP 보급으로 궁극기 충전 시 피드백을 추가했다. 전투 수치와 드롭 확률은 유지했다.
- 창 이탈로 자동 정지된 일반 전투는 재개 후 1.5초간 멈춘다. game.js의 readyTime은 배속과 무관하며 수동 정지와 개발자 모드에서는 사용하지 않는다.
- Campaign이 맵 교체와 마지막 정산에서 splits를 추가한다. Progression.bank는 기존 저장 키의 sectorBests에 완료된 구간당 한 번 기록한다. 기존 clearTimes는 별도로 유지한다.
- 모바일 화면 배치와 전투 완주, 원본·단일 HTML의 오프라인 동작을 브라우저에서 확인했다. 실제 기기의 알림 복귀와 음량은 후속 확인 대상이다.

## [Codex] v9.6.30 미국 무장·비행 경고·키자루 SP 효율

- 타이틀의 세 대장 합성 이미지와 로드 경로를 제거했다. 인물은 파일럿 카드에서 소개한다. 미국 선택 화면의 새 `btn-rain`은 저장 키 안의 선택 필드 `rain`을 바꾼다. `Campaign.usRoute(sortie,index,sector,rain)`은 대기권에만 비를 고정한다. 자동 순환과 기존 기록은 유지한다. 첫 대형기 그림자 폭은 59%에서 93%로 키웠다.
- `Data.flightContact(h)`를 이동 중 충돌과 예고에 함께 사용한다. 붉은 화살표는 남은 위험 경로이고 마름모가 탄 중심이다. 고각 포탄과 광분 폭격은 금색 점선과 빈 원을 사용한다. 직선 레이저는 선 전체에 판정이 있다.
- F-47과 B-21 원화, 32×32 충돌 윤곽, 로딩용 축소 시트를 교체했다. `Campaign.weaponPorts(id,index)`는 인트로와 전투에서 같은 발사구 수를 보장한다. B-21 코어는 양쪽 폭탄창으로 발사한다. F-47 포신은 기수 원화에 있으므로 기수 위에 또 그리지 않는다. 랩터·퓨리의 포구를 조정했고 랩터의 광분 응결층과 포드의 함수 물살, 레이저 뒤 물안개를 교체했다.
- 미국 키자루의 비용 10·20·30·40 SP는 유지한다. Q는 P10에 한해 `Arsenal.beam`의 마지막 선택 인자로 중단된 사격 5회분을 한 번 더한다. W는 본체 3,900·장비 2,020이며 E는 주포와 연동하고 본체에서 생존 장비로 52% 반사한다. Ult는 광탄당 133~197이다. 치명타와 부위 파괴 보너스가 없는 고정 본체에서 기본 사격 대비 3.5초 순증 피해를 비교했다. P10 F-47 기준 Q 1,540, W 3,900, E 10,692, Ult 30,350이다. 실전 피해는 명중률, 부위 상태, 은신에 따라 달라진다.
- COLLAB_VERIFY_OK, 규칙 129건, 추가로 9기 × P1~10 비교, Chromium 12개 전장·9기 연출 및 미국 완주, Firefox 오프라인 완주, 원본·단일 HTML의 저장·손상 거부·업데이트 검증을 통과했다. 실기에서 비와 교차 예고가 겹칠 때의 가독성과 프레임을 추가 확인하면 좋다.

## [Codex] v9.6.29 버지니아 수면 폭발과 B-21 선행 폭격

- 미국만 변경했다. 버지니아의 60초 제한은 그대로다. 발사 후 시계는 `strike.age`로 유지하고 `Data.VIRGINIA`에 착탄·자막·종료 시점을 모았다. `Data.seaTime`은 착탄을 기준으로 0.16배속까지 감속한 시간을 반환한다. 전장 시계, 수면 스크롤, 열파와 열 소멸이 함께 느려진다. `seaFollow`와 `USScenes.strikeCamera`는 수면과 폭발의 위치를 함께 움직인다.
- `whiteout` 시트의 수평선을 지우고 448px 임시 캔버스 한 장에서 화염을 합성한다. 같은 불빛을 파도 위에 반사한다. 기존 물보라·폭발 원화와 새 물살 및 폭음 타이밍을 사용한다.
- B-21의 등장 폭격은 `raidPass`와 `raidTargets`에서 같은 투하 지점을 구한다. 비행 중 분리, 착탄과 연기를 5.5초 안에 이어 붙였다. 2초 엄폐 판정과 실제 교전 중 폭격 패턴은 유지한다. DOM·저장 키·스크립트 순서·외부 의존성은 그대로다.
- COLLAB_VERIFY_OK, 규칙 125건, 새 브라우저에서 미국 12개 전장과 9기 연출, B-21의 6개 투하 순서와 동작 줄이기, Firefox 오프라인 미국 완주를 확인했다.
- 실기기에서는 핵폭발 절정의 화면 밝기, 저음과 물보라 음량, 폭격 시 프레임 유지 여부를 살핀다.

## [Codex] v9.6.28 미국 전용 무장과 최대 화력

- 미국 보스 9기에 기체별 두 종류씩 장착했다. 다른 기체에 같은 무장 원화를 재사용하지 않는다. `USScenes.installed/armament/wreckFittings`는 등장·교전·격추 때 같은 `fittings` 기준점으로 그린다. `Campaign.flankMuzzle`과 `auxiliary`는 탄과 무장에 같은 위치를 준다. 측면포를 모두 잃은 에이브람스는 다음 교차 사격 대신 주포 산탄을 쏜다. 장착점 수정 후에는 일반전, 광분과 파손 상태에서 발사 위치를 대조한다.
- 전용 원화 `usa_mounts`와 `usa_blue_angel`은 `tools/us-reserve.sh`에도 등록했다. 축소본은 28칸이며 원본 로드 뒤에도 위치가 같아야 한다. 블루 엔젤스 두 대가 에어포스 원을 지속 호위한다. 적기는 비행 기울기와 조준 방향을 분리한다.
- `Data.ARMOR_POWER=6`은 일반기 장갑 기준이다. `SEEKER` 대신 `suit.maxPower`에서 유도한다. 키자루 P6~9는 `PWR`의 총 피해를 5줄로 나누고 P10만 `GUIDED=12`와 지속음을 쓴다. 보스 체력은 GDD의 기체 순위를 적용하며 출현 순서와 난이도 배율은 그대로다.
- 키자루 초상화, 세 대장 타이틀, 작품별 `origin` 표식과 F-47 반응 컷 너비를 갱신했다. DOM ID·저장 키·스크립트 순서·공개 범위 변경 없음.
- 규칙 124건, Chromium UI·미국 완주·12개 전장·보스 9기, Firefox 파일 실행 완주·원본/단일 HTML 업데이트와 오프라인 복귀 통과. 실제 휴대폰에서 햇빛 아래 작은 포구의 대비와 P9↔10 전환 음량을 추가로 확인할 수 있다.

## [Codex] v9.6.27 미국 첫 편대와 마지막 교신

- 미국 ARMY 초반 배경의 호위기 그림자와 SAM 28000이 FINAL 위장 정산 직후 교신에 연결된다. 첫 전장에서도 Stages가 usa_af1·usa_raptor를 보유해야 한다. 전송 화면에는 기존 사용자 자료로 그린 트럼프 초상화와 “MAKE AMERICA GREAT AGAIN!” 자막, 무전 효과가 나온다. 음성 생성이 차단되어 육성 구호는 없다.
- 미국 일반 출격 본체 체력은 세 모드 모두 실제 9기 교전 순으로 증가한다. 버지니아·랩터·B-21·퓨리의 기본값을 조정했다. 버지니아의 60초 제한은 유지한다. 새 연출은 AGENTS.md의 무장과 환경 기준도 확인한다.
- Campaign.unitMuzzle과 보스 ports를 예고와 발사에 같이 쓴다. 파괴된 장착점은 예고와 지속 빔을 멈춘다. 광분과 격추에 남은 장비, 파손 상태를 반영한다. 성층권에서만 구름을 그리고 극궤도와 달에서는 배경에 맞는 빛의 궤적을 쓴다.
- Data.COMMAND_FINISH와 Data.finishAt(def)가 화면·효과음·감속 시간을 묶는다. 3.48초 주폭발과 5.45초 종료를 보통 보스의 1.54초·2.24초로 단축하지 않는다. 마지막 결과창에 들어갈 때 Audio.stopBgm(true)로 anthem을 계속 재생한다. 로비와 재출격은 일반 종료 경로를 쓴다.
- js/anthem.js는 js/samples.js 뒤에 불러온다. tools/anthem.py에서 1918년판 악보로 MP3와 합성용 음표를 함께 만든다. 새 DOM ID와 저장 키는 없다. 배포 전 27개 스크립트, DOM 90개, 전장 12개와 개발자 모드, 이전 단일 HTML 업데이트 경로를 확인한다. 실기기 음량과 연속 프레임 점검은 TODO.md 참고.

## [Codex] v9.6.26 잠금 파일럿 아카이누·아오키지

- 선택창은 Data.PILOTS를 사용한다. 기존 Data.SUITS 5명 다음에 akainu, aokiji를 표시한다. 두 사람은 미리보기 전용이며 전투·저장용 SUITS 및 unlockedSuits에는 넣지 않는다. 키자루와 미국만 출격할 수 있다.
- 두 참고 이미지로 제작한 384×576 WebP는 art/roster/에 있다. Stages.paths의 akainuPortrait, aokijiPortrait를 사용한다. Selection.card는 미리보기에 해군 표식과 속성 문양을 그린다. 새 DOM ID와 저장 키는 없다.
- verify.js, rules.test.js, browser_smoke.py와 portable.py에 카드 순서, 잠금, 원화와 저장값 검사를 추가했다. 휴대폰 실기기에서 세로 화면 정렬은 추가 확인이 필요하다.

## [Codex] v9.6.25 출격 로딩과 에어포스 원 3단계 공격

- 새 DOM ID는 loading, load-title, load-status, load-percent, load-bar, btn-load-back, btn-load-retry다. game.js의 start가 비동기로 바뀌었다. loading 상태에서는 전투 상태가 아직 없으므로 playing으로 바뀐 후에만 접근한다. 자동 검증과 브라우저 테스트도 이 순서에 맞췄다.
- Stages.onLaunchReady를 Stages.preload(map,index,chart,suit,part,signal,progress)로 대체했다. 선택 구간의 이미지 디코딩이 끝나야 출격한다. tools/release.py는 내장 이미지 스크립트보다 앞에 로딩 화면을 배치한다. 저장 형식과 국가·파일럿 잠금은 그대로다.
- usa_af1의 기존 wear에 맞춰 wingLock, thunderRun, lastDirective를 기본 덱 중간에 넣는다. Campaign.program에는 광분 뒤에 추가해 08~10번을 고정했다. Onslaught.directive는 포구별 예고·탄막·판정을 만들고 us-scenes.js는 같은 위치를 그린다. 파괴한 포구의 취소는 tactics.js에서 처리한다. 실기기 성능·효과음 확인은 남았다.

## [Codex] v9.6.24 미국 FINAL 교신 초상화

- 제공된 사진을 바탕으로 제작한 360×360 픽셀 초상화 art/usa_transmission.webp를 미국 FINAL에서 미리 불러온다. js/stages.js의 키는 usa_transmission이다. 원본 사진은 배포하지 않는다.
- js/renderer.js의 commandEntry가 F-47 격추 후 교신 시간에만 초상화와 파형을 표시한다. 이미지가 늦으면 텍스트로 진행하고, 모션 감소 시 스캔과 파형 움직임을 끈다. 짧은 연출은 기존 명판과 자막을 유지한다. 전투, 저장, DOM, Data 키의 변경은 없다.
- tests/browser_smoke.py에서 교신 전후와 컷인 해제 상태의 캔버스 호출을 검사한다. 실기기 확인은 남았다.

## [Codex] v9.6.23 미국 포드·F-47 위치 조정

- Campaign.geometry(pattern)은 width, height, top과 함께 entryY를 반환한다. carrier와 sentinel의 교전 기준점을 16px 위로 옮겼다. 부위와 발사구는 기존 방식대로 본체 위치를 따른다.
- us-scenes.js의 부상 연출은 첫 교전 자세와 같은 entryY를 사용한다. entrance.js는 F-47의 entryY를 기준 높이 640으로 환산하고 컷인 끝에서 흔들림을 멈춘다. 크기, 공격 일정, 체력, DOM, 저장과 Data 필드는 그대로다.
- 규칙 검사에 세 화면 비율의 좌표와 발사구 검증을 추가했다. 실제 휴대폰에서의 확인은 남았다.

## [Codex] v9.6.22 잔기 하트

- 일반 출격 시 기존 #hud-lives에 예비기 수만큼 픽셀 하트를 만든다. js/game.js의 hud()는 s.lives가 바뀔 때만 빈 칸과 영문 접근성 레이블을 갱신한다. 개발자 모드는 INVULN을 유지한다.
- 잔기 0에서 한 번 더 피격되면 패배하는 규칙과 저장 형식을 유지했다. 새 DOM ID, Data 키, 외부 함수 변경 없음.
- tests/browser_smoke.py에 하트 소진, 이어하기와 재시도 복구, 개발자 모드 전환, 화면 크기별 표시 검사를 추가했다. 실기기 확인은 남아 있다.

## [Codex] v9.6.21 미국 아파치 등장 구조물

- 미국 ARMY의 네바다는 조명탑과 레이더탑, 애리조나는 중계탑과 레이더 돔, 알래스카는 기상 관측탑과 감시탑을 사용한다. 지형에 따라 로터 바람, 파편과 착지음이 달라진다. 알래스카의 이름표는 눈발로 지운다.
- campaign.js의 runwayTowers(start,chart)가 오른쪽과 왼쪽 순서로 kind와 접촉 시각을 정한다. lightSound('mast',tower.kind,s.pace)가 절단과 착지를 맞춘다. 교전 시 boss.ruins로 넘기고 USScenes.runwayDamage가 잔해를 배경과 함께 이동시킨다. 도입 3.2초와 피격 규칙은 유지했다.
- art/usa_towers.webp 4칸과 usa_reserve.webp 마지막 칸을 함께 유지한다. 원화 변경 시 tools/us-reserve.sh를 실행하고 js/stages.js의 축소본 크기를 확인한다. DOM, 저장, Data 필드 변경 없음.
- 규칙 112개와 Chromium의 배경 12개, 보스 9기, 미국 완주를 통과했다. 실제 저사양 휴대폰에서 프레임과 효과음 크기 확인이 남았다.

## [Codex] v9.6.20 미국 개발자 모드

- Data.REVIEW_DEFAULT는 2다. 일반 출격과 시연 배속은 별개이며 저장 형식은 그대로다. btn-review-stage, btn-review-prev, pause-branch를 index.html과 cacheDomElements에 추가했다.
- Campaign.start의 stageOnly 옵션은 시연에서만 적용한다. 선택 전장의 마지막 보스가 퇴장하면 시연을 정산한다. FINAL의 추가 교전을 항상 먼저 처리한다. 전체 재생과 체크포인트 시작은 이전처럼 마지막 전장까지 이어진다.
- 하단 Prev와 Next는 전장 경계도 넘는다. 단독 시연의 경계를 수동으로 넘으면 새 전장으로 reviewStart를 옮기고 reviewed를 비운다. 일시정지에서 전장을 누르면 해당 전장의 단독 시연으로 새로 시작한다. 일반 출격에서는 숨긴다.
- 320×568 및 390×844 화면에서 버튼과 동작을 확인했다. 실기기의 터치감은 추가 확인한다.

## [Codex] v9.6.19 미국 해군 일반전

- js/campaign.js의 미국 NAVY 편대에서 flotilla가 구축함·호위함과 공격잠수함을 배치한다. 보급선까지 함선 41척이며 일반 함재기는 버지니아 전후 3기와 5기만 출격한다. 후반 airWing은 3개 경로 중 하나를 고른다. 포드의 사출기, 버지니아의 핵 시계와 전장 길이는 그대로다.
- attackSub, frigate, tender는 미국 일반전 전용 model이다. 기존 naval.webp의 n3·n5·n12 원화만 가져온다. 다른 국가의 잠수 패턴과 연결되는 hull 키는 쓰지 않는다. WorldArt.wake를 공유하고 tools/us-reserve.sh의 마지막 3칸은 js/stages.js의 reserveSizes와 순서를 맞춘다. 새 DOM, Data 키, 저장 필드가 없다.
- 버지니아 전후 함종별 수량, 어뢰 발사 전후 격침, 보급선과 항구 화면을 회귀 검사에 추가했다. 실제 휴대폰에서 소형 함선 식별과 프레임을 추가 확인한다.

## [Codex] v9.6.18 미국 9기 광분 외형과 연출

- 미국 전장에 usa_rage 원화를 추가했다. 900×900 WebP의 3×3 칸을 screen 합성으로 사용한다. 기존 장갑과 발광 링을 제거했다. USScenes.deployment와 ragePlating의 인자는 유지하며 unfold 대신 rageWake와 rageDetail을 기체 전후에 그린다. 두 함수 모두 (g,b,reduced,amount) 순서다. tank는 (g,b,ship,shadow=false)로 호출한다.
- 광분 조명 시각은 js/onslaught.js의 공격에 맞췄다. 공격 시각이나 포탑 좌표 변경 시 js/us-scenes.js와 함께 확인한다. HUD, 피격 마스크, 밸런스, 공개 DOM 및 저장 키는 그대로다. 실제 기기에서 광분과 화재가 겹칠 때의 가독성을 점검한다.

## [Codex] v9.6.17 미국 보스 피격과 장갑 파손

- 미국 출격에서만 usa_wear 원화를 읽는다. 724×543 WebP의 균열, 화염, 연기 좌표는 js/us-scenes.js에서 관리한다. USScenes.battleWear(g,b,time,reduced)는 기체 원화를 인자로 받지 않는다. USScenes.brokenMount(g,b,p,o,time,reduced)는 파괴된 장비의 포트별 잔열을 그린다.
- 미국 보스 장비의 brokenAt은 파괴 시각이다. 기존 wear와 peelAt은 본체 단계와 단계 진입 시각이다. 신규 DOM, 저장 키, 난이도 조정은 없다. 실기에서는 저사양 기기의 연기 프레임과 부분 은신 중 시인성을 확인한다.

## [Codex] v9.6.16 미국 버지니아 핵 발사까지 60초

- 모든 일반 난이도의 Data.DIFFICULTIES 항목이 launch 값으로 60초를 공유한다. 교전 시계의 누적 오차를 보정해 10초 경보와 HUD가 일치한다. 개발자 모드의 발사 시연은 마지막 10초부터 시작한다.
- DOM, 저장 형식, 공개 함수와 데이터 키는 그대로다. 배속은 게임 시간을 기준으로 하며 궁극기와 기절 중에는 카운트다운이 멈춘다.

## [Codex] v9.6.15 미국 FINAL의 위장 엔딩과 에어포스 원

- 미국 최종 구간은 FQ-44 → F-47 → Air Force One 순이다. map.bosses와 기존 인덱스는 유지한다. 미국 FINAL에만 sector.encore와 Data.BOSSES.usa_af1을 추가했다. 공개 목록 4개와 별도로 정산은 다섯 번째 구간 보스 격추 후 한 번만 발생한다.
- Campaign.stops(s)는 미국 시연 17개 지점을 반환한다. FINAL Boss에서 Next를 누르면 17번째 지점이 재생된다. 등장 중에는 암전과 교신, 호위 편대, 명판만 재생하고 보스 스폰과 저장은 하지 않는다. 대통령 탑승은 자막으로만 전달한다. 공격 6개와 광분 Eagle storm을 개별 재생할 수 있다.
- 신규 원화 키는 usa_af1과 usa_clouds다. 동체나 엔진 위치를 수정할 경우 arsenal.js의 32×32 마스크, campaign.js의 executive 좌표, us-scenes.js의 장갑과 파손 위치를 대조하고 예비 시트를 갱신한다. DOM과 저장 형식은 유지한다. 실제 휴대폰에서 구름과 광분의 프레임 속도, 엔진음과 경보의 음량을 확인한다.

## [Codex] v9.6.14 미국 적기 원화와 로딩 중 표시

- F-117의 도형 조립을 삭제하고 usa_f117 원화를 연결했다. 발키리, 슈퍼 호넷, 보급기는 기존 경로의 WebP를 교체했다. 미국 일반 적의 피격 섬광을 낮추고 원본 이미지별로 축소본을 캐시한다.
- Stages.onLaunchReady는 미국 예비 시트 usa_reserve의 로드 완료, 오류 또는 4초 경과 시 시작 버튼을 연다. Stages.hull은 원화 로드 중 예비 그림을 쓸 수 있지만 onArtReady는 원화가 실제로 준비된 뒤 호출한다. 피격 판정, 난이도, DOM ID와 저장 형식은 그대로다.
- 미국 기체 원화를 바꾸면 js/stages.js의 reserveSizes 원본 크기와 tools/us-reserve.sh 순서를 대조한 뒤 sh tools/us-reserve.sh, python3 tools/release.py 순으로 갱신한다. 실제 휴대폰 저속망에서 고해상도 전환과 기체 가독성을 확인한다.

## [Codex] v9.6.13 랩터 역습 자세와 키자루 발사점

- 랩터 역습에서 궁극기 정면 그림을 잘라 쓰던 facing과 rearPilot을 제거했다. 전투층은 Y를 뒤집으므로 비행 원화는 중심 기준 X만 추가로 뒤집는다. 회전과 복귀는 화면 좌표에서 그린다.
- 미국 키자루 주포는 arsenal.js의 flightTip에서 비행 원화 검지 좌표를 구한다. P1~P5 중앙 탄은 tip으로 시작부를 연결하고 양쪽 어깨탄은 유지한다. 유도 빔은 실제 판정 경로도 검지부터 시작한다. Q와 궁극기는 원화와 발사점의 좌우를 함께 반전한다.
- DOM ID, 저장 형식과 조작은 그대로다. 실제 기기에서는 고배속 이동 중 검지와 광선이 어긋나지 않는지 확인한다.

## [Codex] v9.6.12 미국 난이도별 보스 체력

- Data.DIFFICULTIES에 usaBossScale을 추가했다. spawnBoss에서 미국 일반 출격에만 Standard 본체 체력의 1배, 1.5배, 2배를 적용한 뒤 장비 체력을 계산한다. 기존 hp 배율을 중복 적용하지 않는다.
- 개발자 모드와 잠긴 국가, 일반 적, 버지니아의 발사 제한, DOM ID 및 저장 형식은 그대로다. 실제 플레이에서는 Apocalypse의 보스 교전 시간과 핵 발사 전 여유를 확인한다.

## [Codex] v9.6.11 키자루 Q 반구형 폭발

- js/light.js의 laserDome은 Q 폭발 판정 이후 착탄점에서 반구와 타원형 충격파를 그린다. 기존 flare 원화 6장과 빛을 반구 내부에 한정한다. 위쪽 화면 경계에서는 밑면을 내려 빛이 보이도록 한다.
- 피해 판정, 손끝, SP, 궁극기의 dome 효과와 DOM ID, Data 키, 저장 형식은 그대로다. 실제 휴대폰에서 화면 상단 적중과 적탄 가독성을 확인한다.

## [Codex] v9.6.10 F-47 호위 드론

- 미국 FINAL에서만 usa_f47_escort 원화를 미리 불러온다. sortie는 F-47이 발진시키는 발키리에만 e.escort47을 붙인다. 일반 발키리와 FQ-44는 그대로다.
- renderer.js의 drawEscort47은 unitTiles.escort47에 128×86 캔버스를 한 번 만들고 64×43으로 그린다. 은신 윤곽과 피격 섬광은 기존 sprite를 공유하고, 로드 전에는 일반 기체로 표시한다.
- DOM ID, Data 키, 저장 형식과 판정에는 변화가 없다. 실제 휴대폰에서 드론 교차 시 날개 표식과 발사 예광의 가독성을 확인한다.

## [Codex] v9.6.9 미국 항공기 개별 비행

- campaign.js의 disperse가 미국 스케줄에서 일반 항공 출격을 중간보스 전후로 나눠 각 한 번씩만 기존 편대로 남긴다. F-117 폭격조 2회와 포드 전 함재기 3회는 별도다.
- event.dispersed가 참이면 independent가 기체별 경로와 진입 시차를 배정한다. e.formation은 여전히 전멸 보급을 집계한다. flyPath는 기절·넉백 후 위치가 튀지 않도록 좌우 이동량만 더한다. A-10은 기수 방향으로 3발을 발사한다.
- 개발자 모드의 개별 비행 순서는 고정이다. DOM ID, Data 키, 저장 형식, 보스 패턴은 그대로다. 실기에서 고배속 교차 비행과 적탄 가독성을 확인한다.

## [Codex] v9.6.8 미국 잡몹 내구도와 네 보스 연출

- 미국 키자루 P6 이상만 Tactics.usLaserArmor 기준으로 내구도를 한 번 올린다. 하단 주황 화력 10칸과 청록 SP 15칸은 별도다. hud에서 --sp 값을 즉시 갱신한다. DOM ID와 저장 키, Data 키는 그대로다.
- USScenes.mastPart는 절단점을 원점으로 위·아래 2배 해상도 그림을 따로 캐시한다. 랩터의 은신은 WorldArt.raptorVeil이 그린다. 에이브람스 주포 전용 음향 4개 층에 0.7 배율을 적용했다.
- s.strike의 x, y는 발사 위치, impactX, impactY는 화면 비율로 저장한 착탄점이다. USScenes.strikeImpact는 기존 바다 위에 그린다. 예전 horizon 원화는 보존하되 해군 진입 시 미리 읽지 않는다. 열파가 닿으면 thermalPilot이 기존 비행 원화의 알파를 사용한다. 일반 사망과 부활 경로를 거치지 않는다.
- 실기에서 포성 음량, 작은 화면의 SP 칸, 핵폭발 중 프레임을 점검한다.

## [Codex] v9.6.7 키자루 야타의 거울

- Abilities.mirrorCast는 발동 시의 표적을 우선한다. mirrorTargets에서 보스는 코어 한 곳만 집계한다. 다른 무기의 부위 판정은 그대로다. 기본 6타보다 표적이 많아도 전체 공격 시간 0.96초는 고정한다.
- reflect는 실제 명중 시점에만 피해를 준다. c.trail의 turn은 반사점, hit은 타격점이다. Light.reflections에서 반사판·충격파와 이동 중 잔상을 구분한다. 은신·격추 시 표적을 바꾸거나 일찍 복귀한다.
- DOM, Data 키, 저장 형식과 스크립트 순서에 변경은 없다. 실기에서는 대편대 연속 격추 시 프레임과 반사광 가독성을 확인한다.

## [Codex] v9.6.6 미국 보스 광분 변형

- USScenes.deployment는 8종의 b.rage 시계로 전개·수납을 계산한다. USScenes.ragePlating은 원화의 투명 영역을 유지한 장갑 도색을 캐시한다. 전환 캔버스는 한 장만 공유하므로 Renderer에서 그림자는 원본 기체를 기준으로 캐시한다.
- USScenes.unfold는 기체 로컬 좌표에서 그린다. 아파치 회전날개, 에이브람스 포신, 포드 포탑과 피격 효과는 그 위에 남긴다. 랩터·퓨리는 WorldArt.hull의 기울기에 맞춘다. 완전 전개 동안 주기적 스텔스는 해제하고 별도 은신과 잠항은 보존한다.
- 기존 판정·포구·타이밍, DOM과 저장 키, 스크립트 순서, 원화 파일은 그대로다. 실기에서는 포드 레이저와 F-47 광분 때 프레임 및 탄막 가독성을 확인한다.

## [Codex] v9.6.5 키자루 유도 광선 지속음

- Arsenal.guided의 피해 판정에서 단발음 호출을 제거했다. Game.mainLoop는 시뮬레이션 갱신 후 s.ray와 port로 Audio.guidedBeam을 동기화한다. 보스 진입·전장 이탈 시 남던 ray도 초기화한다.
- Synthesis.guidedBeam은 위상이 이어지는 3초 모노 버퍼다. Audio는 버퍼를 캐시하고 P6~10에서 한 소스의 속도와 필터를 조절한다. 효과음 0, 음소거, 탭 숨김, stopBgm 또는 광선 종료 시 85ms 동안 감쇠 후 해제한다.
- DOM, 저장 키, 스크립트 순서, 공격력과 피해 주기는 그대로다. 휴대폰 스피커에서 장시간 들을 때 경고음과의 음량 균형을 확인한다.

## [Codex] v9.6.4 미국 공군 일반 편대 F-117 나이트호크

- 미국 공군 Wave 1·2에만 nighthawk 편대를 한 번씩 편성한다. deployUSA에서 5기 중 두 기를 f117로 배치해 편대 수와 보급 판정을 유지한다. unitUSA에서 시차를 두고 glide를 호출한다. 투하 전 격추 취소와 투하 후 충돌은 updatePayload의 기존 흐름을 따른다.
- Renderer.nighthawk가 기체 타일을 한 번 그린다. 미국 스텔스 일반기의 최저 불투명도와 피격 마스크를 공유한다. USScenes.payload와 Audio.signature에서 활공 폭탄과 낙하음을 구분한다.
- DOM, 저장 키와 스크립트 순서는 그대로다. 실기에서 작은 화면의 조준 원 두 개와 검은 기체의 야간 가독성을 확인한다.

## [Codex] v9.6.3 랩터 후방 역습과 미국 전장 반응

- Tactics.hit에서 랩터의 코어가 노출되면 breakAway로 마지막 교전을 예약한다. 기술이 끝나면 Campaign.rearAmbush와 turnStep이 turnCut을 2.24초 진행한다. 04 Rear ambush 시연도 같은 경로를 사용한다.
- Data.reversed(s)는 교전 중인 랩터와 격추 중인 잔해의 rear를 본다. 전투 좌표는 기존처럼 전방이 음의 Y다. Renderer에서 전투층만 반전하고 Tactics.move에서 입력 Y를 보정한다. 숫자·아이템·기술과 HUD 방향, 지면 스크롤은 별도로 유지한다. 격추 시 returnAge가 끝난 뒤 편대로 전환한다.
- 미국 보스의 wear, peelAt, roll은 파손 단계, 장갑 이탈 시각, 격파 기울기를 기록한다. USScenes가 기체별 파손과 과열, 전장 반사광, surfaceMarks와 vapor를 그린다. 모션 감소 시 반사광을 낮추고 수증기 입자와 급선회 잔상을 생략한다.
- DOM ID, 저장 키, 에셋 목록과 스크립트 순서는 그대로다. 실기에서는 역습 중 드래그, 회피와 기술 동시 입력, 포드 광선의 프레임 유지와 경고음 크기를 점검한다.

## [Codex] v9.6.2 부활 점멸과 미국 보스 격파 연출

- Renderer는 복귀한 캐릭터의 현재 자세만 192px 버퍼에 그려 금빛으로 점멸시킨다. 기존 player.shield를 사용한다. 모션 감소 설정에서는 점멸 없이 색만 밝아진다.
- Stages.hull은 usa_apache와 usa_raider에만 도색한 캔버스를 캐시한다. 기체 이미지 교체 시 usFinish의 조종석과 등화 위치를 확인한다. 미국의 스텔스 일반기는 최저 불투명도 56%와 윤곽선을 사용한다.
- 미국 중간보스의 down 시계는 감속 전 시간으로 진행한다. 아파치 로터는 추락 시점의 rotorEpoch로 회전을 이어 간다. Data.finishAt(def)가 USScenes.pressure와 Audio.defeat의 폭발 시점을 맞춘다. Samples.collapse는 내장 MP3이며 배경 음악만 별도 게인으로 잠시 낮춘다.
- DOM ID, 저장 키, 스크립트 순서와 피격 판정은 그대로다. 실기에서는 기체 점멸과 탄막의 구별, 최종 폭발과 다음 전장 음악의 상대 음량을 확인한다.

## [Codex] v9.6.1 아파치 구조물 파손과 포드 광분 포탑

- 키자루 팔척경곡옥은 시작할 때 평행탄과 유도 광선을 정리한다. 시전 중 Arsenal.update는 광탄을 계속 이동시키되 자동 사격과 주포 발사 시계는 멈춘다.
- 미국 해군 전용 `art/ford_gun.webp`를 Stages의 fordGun으로 로드한다. `Campaign.fordMuzzle`이 포구 좌표와 회전·반동을 함께 계산한다. 중앙 원자로 공격은 유지하고 광분 시 양쪽 포탑은 각자 현재 표적만 조준한다. 파괴 시 해당 포의 이온 광선을 즉시 취소한다. 잔해 연출은 부품의 brokenAt 기준이다.
- 아파치 구조물은 기존 로터 접촉 시점에 휘고 절단된 뒤 낙하한다. Synthesis.brakeRotor와 Synthesis.abrams에 내장 효과음과 잔향을 겹친다. 패배 음향은 기존 defeat 그룹에서 재개 시점을 처리한다.
- DOM, 저장 필드, 적의 공격 일정은 유지했다. 휴대폰 스피커에서 로터 급정지와 3연속 포성의 음량을 점검하면 좋다.

## [Codex] v9.6.0 키자루 야타의 거울과 포드 함재기 발진

- 키자루 기본 피해를 75로 올렸다. 유도 전환과 일반 적 장갑 강화 기준은 `Data.SEEKER` 6으로 유지한다. 강화 상한은 `suit.maxPower` 10이며 P6 이후 배율은 `Data.GUIDED`에서 읽는다.
- `Data.actions`의 키자루 기술 순서는 Q·W·E·Ult다. 기존 btn-skill-3을 야타의 거울에 쓰며 R 또는 Space가 궁극기다. `s.mirror`가 빛의 위치와 타격 기록을 관리한다. 실제 조작 기준점은 유지한다. 팔척경곡옥은 초기 1,800과 광탄당 100이다.
- 미국 편대전과 보스의 보급 기회를 늘렸다. 획득과 부활에 `Data.SP_CAP` 150을 적용한다. `Tactics.returning`으로 추락·하강을 구분하고 `Tactics.revive`는 재진입과 이어하기에 공통으로 쓴다. 비명 효과음은 samples.js에 내장했다.
- 포드의 `e.rail`은 갑판을 따라가는 0.6초 동안만 유지한다. 이 상태는 전투 대상에서 제외한다. 새 DOM ID와 저장 필드는 없다. 모바일 실기에서 비명 음량과 대규모 편대의 프레임을 추가 확인할 수 있다.

## [Codex] v9.5.2 계기판과 버지니아 핵 경보

- 선택 화면·전투·결과창을 남색 금속 패널과 청록·호박색 강조로 통일했다. CSS와 캔버스는 동봉한 Russo One과 Rajdhani를 사용한다. DOM ID, 저장 키, 밸런스, 잠금 범위는 그대로다.
- 미국 버지니아의 기존 b.launch가 10·5·2초를 지날 때 Audio.strike 경고음의 간격을 줄인다. 일시정지와 궁극기 중에 타이머는 멈춘다. 개발자 모드는 Nuclear strike에서 10초 경보를 포함한다. 4배속 전체 시연 시간이 2.5초 늘어 검증 스크립트도 해당 경보와 발사 상태를 각각 확인한다.
- Stages.paths.horizon은 미국 해군에서만 유지하는 art/usa_horizon.webp다. USScenes.whiteout은 기존 5.3초 동안 수평선의 64.6% 높이에 낙하와 8장 폭발 원화를 맞춘다. 재진입 1.43초, 착탄 2.13초, 잔향 3.32초를 Campaign.strike와 맞춘다. 기기 스피커에서의 경보 음량은 실기 점검 대상이다.

## [Codex] v9.5.1 소스 ZIP과 로컬 편집용 실행 경로

- 키자루 선택 화면의 .source-zip은 사용자 요청 시 공개 GitHub main 전체 ZIP을 내려받는다. 기존 다운로드판에도 index.html과 갱신 목록을 통해 적용된다. 새 DOM ID는 없다.
- 소스 ZIP의 edit.html은 index.html?edit=1로 이동한다. js/game.js에서 이 경로는 자동 갱신과 캐시 적용을 건너뛰고 ironman_swarm_save_v1_edit에만 저장한다. 일반 실행과 기존 세이브 키는 유지했다.
- edit.html은 소스 폴더용 진입점이며 단일 실행판이나 런타임 갱신 목록에 포함할 필요가 없다. README에 수정 후 새로고침과 로컬 공유 절차를 기록했다. 배포 라이선스나 저장소 권한은 변경하지 않았다.

## [Codex] v9.5.0 미국 전장 순환과 키자루 상향

- 기존 DOM 80개, 26개 스크립트, 저장 키와 기록은 유지했다. 로비 열람 커서와 실제 출격 저장값을 분리했다. cover는 타이틀 순번, sortie는 다음 일반 출격의 0~11 순번이다. 시연이 순번을 소모하지 않는다.
- Campaign.usRoute에서 배경, 지명, 날씨를 정한다. Stages.prepare의 네 번째 인수로 배경 키를 넘긴다. 기존 sector.art는 항구 이탈과 연출 분기에 필요하다. Stages.hull('usa_fury')는 전용 보스 그림이며 부대의 p0는 유지한다. 8개 보스 마스크는 새 WebP에 맞췄다.
- Campaign.longbowPose와 등장 시각을 기준으로 첫 교차를 계산해 arrival.towers에 보관한다. 오디오는 시뮬레이션에서만 울린다. 신규 타이틀·전장 파일명은 이전 다운로드판 경로 검증과 호환되는 소문자다.
- 키자루 기본 피해 60, Q 440 및 1,100, W 본체 2,300 및 장비 680, E 초기 360 및 광탄 20. Arsenal.area/beam이 명중 여부를 반환한다. Tactics.strike에 직접 타격 보급을 추가했다. 기존 부위 격파 SP와 별도다.
- 검증 명령은 TODO.md에 정리했다. 실제 휴대폰의 오디오 밸런스와 장시간 발열은 추가 확인 대상이다.

## [Codex] v9.4.0 미국 아파치와 다운로드판 갱신

- 미국 첫 중간보스의 3.2초 도입에서 `USScenes.longbow` 내부의 후광·기체·먼지와 `USScenes.rotorShade`를 렌더링한다. 교전 중에도 같은 시계를 사용한다. 기존 전투 수치와 다른 전장은 그대로다. 타이틀 세 시안은 선택 대기 중이고 원본은 유지했다.
- DOM 80개와 기존 세이브 키를 유지한다. 순차 스크립트는 26개다. `js/portable.js`를 `js/game.js` 직전에 둔다. 로컬 파일은 GitHub main에서 변경된 파일만 확인하고, 업데이트된 화면을 별도의 프레임에 준비한다. 로비와 저장소 상태를 확인한 뒤에만 전환한다. 저장은 `rr_portable_v1` IndexedDB에 경로 및 원본 버전별로 한다. 웹판은 종전과 같이 해당 서버에서 갱신한다.
- **배포 방법**. 매 릴리스마다 `js/data.js`와 `index.html`의 버전(스크립트와 CSS 포함)을 함께 올린다. 게임 코드와 에셋 수정이 모두 끝나면 `python3 tools/release.py --out dist`로 `index.html` 해시 목록과 `release.json`을 생성하고 verify.js를 실행한다. 두 파일을 게임 변경과 함께 푸시한다. 수동으로 만든 이전 단일 파일 패키저를 쓰면 변경 전 파일을 재사용할 수 없다. `dist/` 결과물은 별도 다운로드용이다. 브라우저 동작 검사는 TODO를 따른다.
- 파일 실행 v9.3.0과 이전 버전은 자동 갱신 기능이 없으므로 사용자에게 새 파일 1회 수령을 안내한다. 실물 휴대폰의 파일 실행 제한은 별도 확인이 필요하다.

## 이전 버전 기록

## [Codex] v9.3.0 지구본, 다섯 캐릭터와 전투 개편

- 순차 스크립트는 25개다. `roster.js`는 `arsenal.js` 다음, `onslaught.js`와 `formations.js`는 `campaign.js` 앞, `roster-art.js`는 `renderer.js` 앞, `globe.js`는 `selection.js` 다음과 `game.js` 사이에 둔다. `window.IronGame` 네임스페이스를 유지한다. 게임 디자인 수치는 GDD에 있다.
- DOM 80개를 `cacheDomElements()`와 맞췄다. 새 ID는 `pilot-step`, `mission-step`, `pilot-pages`, `btn-pilot-confirm`, `btn-change-pilot`, `mission-name`, `mission-globe`, `best-clear`, `hud-time`, `hud-time-label`, `result-time`, `result-label`이다. `best-score`, `hud-score`, `hud-score-label`, `result-score`를 지웠다. 캔버스가 두 개이므로 전투 검사는 `#game-canvas`를 지정한다.
- `Selection.picker`는 각 줄의 탭·스와이프·휠·키 입력을 모은다. `refreshStage`와 `showStep`에서 `Globe.select(code,enter)`를 호출한다. `Globe.tick(now)`는 지도 화면에서만 돈다. `Globe.position()`은 위경도, 반경, 궤도 각도, 국가 코드와 완료 상태를 돌려준다. 목적지와 도착 코드는 `dataset.destination`, `dataset.centered`다. 국가를 추가하면 `Globe.sites`, `Formations.profiles`, `missions.js`, 국기, 전장 아틀라스, 공개 사업 자료와 테스트를 함께 갱신한다. 지형 픽셀은 파일 실행 시 CORS를 피하려고 내장했다. `Globe`는 도착용 512px 지구를 행 단위로 미리 그린다. 목적지가 바뀌면 구체의 좌표와 조명 정보만 재사용하고 지형 투영은 처음부터 다시 한다.
- 새 파일럿 ID는 `shanks`, `shinchan`, `doraemon`이다. `Data.SUITS`의 `tech`와 `Data.actions(suit)`로 기술 및 버튼을 연결한다. `Roster`가 계산한 발사 지점과 시전 시간을 `RosterArt`에서 사용한다. `art/roster/`에는 초상화·후면 비행·동작·미국 반응과 공용 기술·컷인 시트가 있다. `Stages.prepare(map,null,suit)`는 로비에서 선택한 캐릭터의 비행 시트와 전장 지형을 먼저 읽는다. `Stages.prepare(map,sector,suit)`가 전투에 필요한 시트만 남기므로 구간 변경 후 원본 캔버스를 장기간 참조하지 않는다.
- `Tactics.strike`는 `critSeed`로 직접 공격을 굴리고 `Tactics.hit`은 장비 연동·장갑·실제 피해를 처리한다. `BOSS_SCALE`은 정의에 이미 적용된 10배다. `REVIVE_SP`는 80을 더한다. `Tactics.charging`은 무라사키 이동·주포·스킬 입력을 막는다. `PURPLE_CHARGE`, `PURPLE_DAMAGE`, `VOID_STUN`은 2초, 22,000, 3초다. `stasis`는 적과 위험 시계에만 적용한다.
- `Campaign.patterns(def)`는 중간 3개·구간 6개의 기본 공격을, `program(def)`는 광분과 미국 버지니아 전용 `launch`까지 포함한 시연 목록을 반환한다. `D.DIVES`는 잠수함, `D.STEALTH`는 은신, `D.BOMB_PLANS`는 B-21 폭격, `D.rageProfile`과 `Onslaught`는 광분을 담당한다. `s.strike`가 있는 5.3초 동안은 비행 입력·기술 사용과 시간 기록을 보류한다. 핵 결말 재개는 버튼과 `continueRun` 양쪽에서 막는다. 시연에서는 해당 장면 후 계속 진행한다.
- `ironman_swarm_save_v1`의 기존 자산과 통계·설정은 유지한다. `Progression.best`가 읽는 `clearTimes`의 키는 국가 코드/파일럿 ID/모드 이름 순이다. 과거 점수는 기존 저장에만 남는다. `review`는 결과에 기록을 쓰지 않는다. 음악 7종과 효과음은 `js/samples.js`, 대체 합성은 `js/synthesis.js`, 재생과 교차 전환은 `js/audio.js`에 있다. `fonts/arcade.css`에 글꼴과 OFL 고지를 포함했다.
- 배포 시 `Data.META.version`, `index.html`의 `roster-version` 메타와 25개 스크립트·스타일 2개의 `?v=`를 함께 올린다. HTTP(S)에서 `stages.js`가 그림에 같은 버전을 붙인다. `game.js`는 동일 출처에서 상위 버전을 확인하고 로비에서만 교체한다. 로컬 파일, 단일 HTML, 저장소 차단 환경에서는 자동 교체를 하지 않는다. 버전 표식이 들어간 HTML은 정적 리소스 업로드 뒤 배포한다.
- 검증은 `COLLAB_VERIFY_OK`, DOM 80/80, 규칙 검사 71개, 별점 실측 43개, 전장 렌더링 172개·보스 344기, 브라우저 조작과 캠페인 회귀 검사로 진행한다. 기기별 후속 확인과 재현 명령은 [TODO](TODO.md)를 따른다.

아래는 작성 시점의 이력이다. 현재 사양은 위 버전과 GDD를 기준으로 한다.


## [Codex] v9.0.0 전장 확장, 개발자 모드와 보스 내구도

- 파일럿은 키자루와 고죠만 유지한다. 기존 7개 선택 인덱스를 고정하고 확장 대상 36개를 붙였다. 보스 344개의 `id`와 `hull`을 각각 고유하게 할당했다. 국가별 FINAL 중간보스와 보스의 근거는 [공개 사업 출처](docs/PROJECTS.md)에 있다. 도입, 공동 개발, 개량, 시제기 보도와 공식 명칭을 구분한다.
- `index.html`에서 순차 스크립트 20개를 읽는다. `data.js` 뒤 `missions.js`가 `CHAPTERS`, `BOSSES`, `HULLS`, `PATTERNS`, `medium`과 `attackName`을 채우고 `atlas.js`가 `IronGame.Atlas`에 잘라낼 좌표와 32×32 피격 마스크를 제공한다. `operations.js`는 `campaign.js` 앞, `world-art.js`는 `renderer.js` 앞에 로드한다.
- `Data.BOSS_SCALE`은 10이며 `BOSSES[id].hp`에는 이미 반영했다. `Campaign.spawnBoss`가 전투 모드 계수를 한 번 더 적용한다. `Tactics.hit(s,t,damage,port,point)`의 마지막 두 인자는 선택 사항이다. `point`는 첫 접촉 좌표이고, `boss.hit`은 장갑과 초과 피해를 반영한 실제 감소량, `boss.contact`는 착탄 불꽃이다. `WorldArt.detonation`이 일반 적의 다중 폭발과 해상 포말을 그린다.
- `Data.SPEEDS`와 저장 필드 `pace`는 일반 출격 전용이다. `ironman_swarm_save_v1`과 이전 크레딧·기록·설정 및 업그레이드 필드를 유지한다. `Data.REVIEW_SPEEDS`는 시연 전용이다. `Campaign.start(save,{review:true,encounter,part,pace})`, `section(s)`, `jump(s,index)`는 0~15 지점을 쓴다. 4 × 전장 인덱스 + 세부 구간이며 각각 0부터 센다. 교전 중 일시정지한 경우에만 `seekAttack(s,index)`가 이전 위협을 비우고 공격 순서를 바꾼다.
- 시연은 플레이어의 사격·기술·피해·보급·점수만 차단하고 적은 실전과 동일하게 발사한다. 중간보스와 보스는 `Campaign.patterns(def)` 순서로 모두 공격한 뒤 자동 퇴장한다. `s.reviewed`는 재생 이력이며 저장하지 않는다. `Game`과 `Progression.bank` 모두 시연 기록 집계를 건너뛴다.
- `Stages.prepare(map,sector,suit)`는 필요한 배경과 현 구간의 시트를 남기고 이전 스프라이트와 지형 타일 캐시를 비운다. 미국 육군의 원본이 늦게 들어오면 예비 활주로를 먼저 그린다. 미국의 구간 보스와 교전할 때는 다음 전장의 지형을 미리 읽는다. `Stages.hull(id)`에는 보스 ID 또는 그림 키를 전달할 수 있다. `file://`에서 화소를 읽지 않는다. 병기 시트 변경 시 `Atlas` 좌표와 마스크를 함께 변경한다. `Arsenal.hullMask(key)`는 충돌·발사점·비행운 계산에 쓰인다. `Operations`에서 양쪽 날개에 공통으로 들어가는 장착 위치를 한 번 계산하고 `WorldArt`에서 같은 포트에 표시한다. 버지니아급의 3.65초 소개는 `WorldArt.approach`와 `Audio.approach`의 잠수함 음향을 사용한다.
- DOM ID는 총 72개다. `btn-help`, `guide-modal`, `btn-close-guide`, `guide-nav`, `guide-content`와 별도 도감 페이지를 삭제했다. 빠른 국가 선택 전용 ID는 `btn-missions`, `country-modal`, `btn-close-country`, `mission-search`, `country-options`다. 일반 배속은 `btn-speed`, `btn-pause-speed`다.
- 시연 설정에 `btn-review`, `review-modal`, `btn-close-review`, `review-mission`, `btn-review-pace`, `btn-review-all`, `review-branch`, `review-parts`를 쓴다. 전투·일시정지에는 `hud-score-label`, `hud-best-label`, `flight-controls`, `review-controls`, `review-index`, `review-action`, `btn-review-replay`, `btn-review-next`, `btn-review-speed`, `pattern-picker`를 추가했다.
- 검증기는 `COLLAB_VERIFY_OK`다. 규칙 테스트 57개와 실사격 시연, 43개 임무 별점 비교, 모바일 뷰포트에서의 로딩·입력, 세 브라우저의 배경 172개와 보스 344기 등장·교전·파괴를 검사한다. 실제 휴대폰 환경의 성능, 조작감과 속도별 난이도는 별도 확인이 필요하다.

## [Codex] v8.3.0 지구 타이틀과 항모별 공략, 보스 윤곽 판정

- 타이틀은 CSS 배경 대신 `.sky img`에 `Stages.paths.title`을 연결한다. SVG 그라데이션 `chrome`·`fire`를 포함한 DOM ID는 52개다. 기존 저장 키·국가 순서·스크립트 로드 순서와 `file://` 실행을 유지한다.
- 아파치는 편대 시계 12초에 등장한다. 연출 중에만 `waveSeed`가 `usa_apache`다. 4번째 패턴은 헬파이어다. 격추 후 12초에서 편대를 재개하고 23초에 에이브럼스가 등장한다. 실전에서는 난수를 고정하지 않는다.
- `art/usa_units.webp`는 F-35C, F-16C, M113과 A-10C 공용 시트다. `unitArt`와 `atlasRects`를 함께 관리한다. 해군은 F-35C·F/A-18E를 쓴다. 포드 외측 포탑은 조준탄, 내측 사출대는 출격을 담당한다.
- 푸젠은 `emals` 패턴으로 상부에서 진입한다. `parts[3]`은 기존 코어다. 0·1·2는 좌·우·중앙 사출로, 4·5는 양현 포탑이다. 모든 부위 보너스는 코어를 제외한 무장이 전멸해야 지급한다. 중국은 기존 2구간이며 J-20 보스는 확장 기획에만 있다.
- 보스 원화를 바꾸면 `js/arsenal.js`의 32×32 알파 마스크와 배치 좌표를 함께 갱신한다. `firstContact`에서 첫 충돌을 구하고, P6의 광선 및 유도탄은 그 자리에서 끝낸다. `Tactics.reinforce`는 일반 적에게 한 번만 적용한다.
- 고죠의 기술 ID는 그대로다. W는 아오 흡인, E는 무라사키 전방 관통이다. 음성 7종, `speak`와 `callout`을 삭제했다. 효과음과 음악은 유지한다.
- 규칙 48개, 공유 검증기, 3개 브라우저의 표준 난이도 7개국 양쪽 파일럿 자동 완주와 Firefox 로컬 단일 HTML 실행을 확인했다. 모바일 실기기에서 장갑 체감과 시인성을 추가 점검한다.

## [Codex] 전장 확장 기획 이력

- v8.3.0 당시 중국의 J-20 등 상세안 12개와 추가 후보 30개를 검토했다. v9.0.0에서 미국과 합쳐 43개 임무로 구현했다. 초기 도식과 별도의 검색·재생 페이지는 제거했다.

## [Codex] v8.2.1 별점 조정 및 6개국 확장 기획

- `Data.CHAPTERS[].stars`는 기존 순서대로 4, 5, 4, 5, 4, 4.5, 3.5다. `Selection.rating`은 소수점이 있는 칸에서 별의 왼쪽 절반을 겹쳐 그린다. 검증기는 1~5 사이 0.5 단위를 허용한다. DOM, 저장 키, 임무 순서와 기존 전투 공식은 유지했다.
- `s.threat`의 소수 부분은 탄속과 공격 간격에 그대로 사용한다. 발수 등 정수 조건만 구분한다. `node tests/ratings.js`로 미국 외 전장의 최초 19초 관측 탄수와 첫 보스의 평상시 사격 간격을 비교한다. 미국은 12초부터 아파치가 등장하므로 별도 비교한다.
- `COLLAB_VERIFY_OK`, 규칙 41개, Chromium·Firefox·WebKit에서 양쪽 파일럿의 7개국 표준 난이도 완주를 확인했다. 자동 플레이를 사람의 체감 난이도나 국가별 전력 통계로 해석하지 않는다.

## [Codex] v8.2.0 미국 지원 화기와 잠수함, 키자루와 고죠 전투 개편

- `art/title.png`를 교체했다. 신규 원화는 [검지·교차 자세](art/sunburst.webp), [연속 폭발](art/flare.webp), [영역전개](art/infinity.webp), [자주포·미사일·어뢰](art/battery.webp) 네 장이다. `Stages.paths`에 등록했다.
- `Data.actions(s.suit)`로 기술 순서와 SP를 읽는다. 기존 `Data.SKILLS`는 키자루 Q·W·Ult 전용이다. 고죠는 Q·W·E·R에 10·20·30·40 SP를 쓴다. 새 DOM `btn-skill-3`은 고죠 E 전용이며 `btn-ultimate`는 항상 마지막 기술이다. Space도 마지막 기술을 발동한다. 저장 키와 구조는 유지했다.
- `Abilities.domainPose`와 `Light.domain`이 R의 4초를 공유한다. 플레이어와 기술 시간은 유지하고 적과 위험물의 진행만 23%로 감속한다. `Samples.red/violet/azure/domain`은 별도 가상 남성의 일본어 대사다. 전투 시계와 일시정지 복귀는 기존 `s.callout`을 사용한다.
- 키자루의 P6는 `s.ray.points` 한 경로를 매 판정마다 다시 그린다. 충돌 선분과 렌더링을 따로 수정하지 않는다. Q는 오른 검지에서 발사하며 팔척경곡옥은 `Abilities.cinema`의 1.04초부터 `sunburst`의 오른쪽 칸에서 교차한 두 손으로 발사한다.
- 미국 편대전의 `hazard`는 `sortie`다. `Campaign`의 `payload`, `updatePayload`와 `USScenes.payload`가 발사원, 발사 여부, 비행과 폭발 상태를 공유한다. 발사 전 발사원을 격파하면 예고도 사라진다. 미국 보스 공격명 배너를 지우고 포구·위험 원·예고선을 유지했다.
- `sectors[1].midboss='usa_sub'`, `midAt=11.8`이다. `virginia`의 어뢰·순항미사일·일제 사격을 무작위로 섞는다. 격침 후 1.48초간 `down`을 거치며 `s.next`를 유지해서 기존 함재기 세 편대와 포드가 정상 진입한다. 중간보스 둘은 16개 정규 보스 경로에 포함하지 않는다.
- `COLLAB_VERIFY_OK` 스크립트 16개와 DOM 50개, 규칙 40개, Chromium·Firefox·WebKit 모두 두 파일럿으로 7개국 독립 완주를 확인했다. 모바일 실기기의 조작감과 스피커 음량은 추후 확인한다.

## [Codex] v8.1.0 유도 레이저, 무하한과 미국 보스 5기

- [전투 콘셉트 아트](docs/ghost-veil.webp)와 `art/usa_apache.webp`를 추가했다. `Stages.paths.usa_apache`의 기체에 `USScenes.apache`가 회전익·비산 먼지·추락 효과를 입힌다. 스크립트 16개, DOM 49개, 기존 저장 키와 필드가 유지된다.
- 두 파일럿 모두 `Data.SEEKER`(6)가 최대 파워다. P5 다음의 `seeker` 5줄은 전방 포트에 고정하고, 지나치거나 파괴되면 재탐색한다. `Data.INFINITY_RADIUS`(105) 안에서 고죠의 적탄 이동량만 최대 25% 줄인다. `b.slow`는 탄의 시각 효과에도 사용한다.
- 미국 `sectors[0].midboss`가 아파치다. `Campaign.spawnBoss(s,id=s.waveSeed)`가 `s.boss.mid`로 구분한다. `s.waveSeed`는 에이브럼스로 유지한다. 격추 시 `s.midDefeated`를 세우고 `down` 상태의 `s.falling`을 1.48초간 그린다. 구간 보스 배열과 `s.defeated`는 그대로 4기다. `Audio.rotor(on)`은 격추, 정지, 재개, 게임 오버에 맞춰 제어한다.
- 미국 전용 패턴은 `Campaign`의 `repertoires`와 `nextAttack`에서 기체별로 섞는다. `b.deck`은 남은 순서, `b.attack`은 직전 선택이다. `Campaign.tankGun`은 포신 원화와 반동, 그림자, 조준선, 발사 좌표를 공유한다. B-21의 `b.cloak` 중에는 표적 검색, 직접 피해, 몸체 접촉을 차단한다. Ult와 재개는 이미 떠 있는 예고와 이탈 중 예약된 폭격을 함께 지운다.
- F-47 그림자는 아래에서 위로 멀어진다. 전투기 본체는 중앙으로 진입한다. `Audio.signature` 및 기존 원자로 음향으로 미국 패턴 17종에 소리를 연결했다. `Samples.finger`, `blade`, `yasakani`를 같은 가상 화자의 새 일본어 녹음으로 교체했다. 연속 발동 시 이전 대사를 짧게 감쇠시킨다.
- `COLLAB_VERIFY_OK`, Node 36개, Chromium·Firefox·WebKit 두 파일럿의 표준 난이도 7개국 완주를 확인했다. 캠페인 테스트에서만 고정 시드를 쓴다. iOS와 Android 실기기에서 근접 감속과 음성·효과음의 균형을 추가로 확인한다.

## [Codex] v8.0.0 미국 외해 교전, 보스 필살기 및 키자루 후면 난사

- 미국 해군 구간은 22초다. `Campaign.deployUSA` 내부에서 `sub`와 `airWing`을 처리한다. `sub`의 세 포트는 한 적의 내구도를 공유한다. 함재기 전용 모델은 `deck`이다.
- `Campaign`의 `signature`와 `USScenes.signatures`가 `s.hazards`의 같은 좌표와 시계를 사용한다. 포드는 기존 `Light.reactor`를 사용한다. `b.heldTime`은 조준 종료 후 기체 위치가 튀는 것을 방지한다. `Stages.paths`에 `usa_bomb`, `usa_impact`, `usa_sub`, `usa_deck`, `techniques`를 추가했다.
- `Abilities.cinema`의 `sheet`를 읽어 1.04초부터 `techniques.webp`의 후면을 사용한다. 손끝은 1774×887 시트의 (1378,119), (1569,119)다. Q와 W는 `Light.pose`에서 그린다. 파란 점 표시만 제거했다.
- `Audio.setSector(key,mode)`가 전장과 전투곡을 함께 전환한다. `Samples.crisis`는 미국 전용 루프다. `Audio.yasakani`를 `Audio.speak(key,offset)`으로 교체했다. `s.callout`의 시작 시각과 키(`finger`, `blade`, `yasakani`)를 이용해 재개한다.
- 기존 스크립트 16개, DOM 49개, 저장 계약을 유지했다. 모바일 실기기에서 대사와 전투곡의 음량, 탄막 회피 난이도를 확인할 필요가 있다.

## [Codex] v7.9.0 보스 명판 퇴장, 해군 항로, 어깨 사격과 일본어 기술명

- `Data.branch(id)`는 육·해·공·최종을 0~3으로 구분한다. `Data.plateStart(s)`와 `BREAK_TIME`이 1.02초 명판 분해와 `Audio.breach`를 동기화한다. `art/interceptors.webp` 네 행을 `Entrance`에서 그린다. 축소 설정에서는 페이드로 대체한다.
- `Stages.paths.outlet`은 부두와 등대를 포함한 `art/usa_outlet.webp`다. `s.harborStart`부터 스크롤한 거리로 연결 지점을 계산한다. 해군 항로 캔버스는 크기별로 한 장만 유지하고 외해에서 해제한다.
- 키자루 광선의 `originY`와 `shoulder`가 4·5단계 발사점과 섬광을 맞춘다. 간격 12px, 자동 발사 주기와 탄당 피해는 유지했다.
- `art/yasakani.webp`는 1254×1254 투명 전신 시트다. `Abilities.cinema`의 교차 손끝은 (839,632), (1026,625)이고 `Light.cinematic`은 별도 배경이나 제목 없이 그린다. `Samples.yasakani`에 독창적인 일본어 합성 음성을 내장했다. `Audio.yasakani(offset)`은 일시정지 후 남은 구간부터 재생한다.
- 스크립트 16개, DOM 49개와 저장 형식은 유지했다. 규칙 26개, Chromium·Firefox·WebKit에서 두 파일럿의 7개 임무를 검증했다.

## [Codex] v7.8.0 교차 발사, 원형 엄폐, 피격과 격파 연출

- `shot-name`, `ultimate-name`, `stage-brief`를 제거했다. DOM은 49개, 스크립트는 16개다. `data-stars`와 `data-mode`에 따라 글자색이 달라진다.
- `Data.SKILLS[i].label`은 Q·W·Ult, `.key`는 Q·W·E다. 기존 `suit.labels`, `suit.keys`, `Data.skillKey`를 대체한다. Space도 Ult다. 저장 형식과 사격 수치는 그대로다.
- `Abilities.cinema`와 `Light.cinematic`은 제공된 00→01→03→02 네 컷으로 여섯 단계를 표현한다. 02의 교차 자세를 충전부터 발사 종료까지 유지한다. 손끝 좌표는 1536×1024 원본 기준 (1158,179), (1410,167)이다. `dome`은 광탄의 시각 효과이며 추가 피해를 주지 않는다.
- `Data.cover(s.arrival)`이 `u,v` 비율과 `Data.PILOT_SIZE`로 반경 49.5px의 원을 계산한다. 종전 `widthOfLane`과 `arrival.lane`을 제거했다. 2초에 코어 반경까지 검사하며 기존 무적과 1,000점 보너스를 유지한다.
- `Tactics.hit(s,t,damage,port)`의 마지막 인자는 선택 사항이다. `Data.HIT_TIME`은 0.105초다. 렌더러는 유닛별 불투명 영역을 WeakMap에 저장한다. `USScenes.remains`는 미국 격파 시계와 타 국가의 기존 회수 시간을 사용한다. `s.salvageBoss`는 렌더링에만 사용하고 회수 종료 때 해제한다.
- 규칙 25개 및 Chromium·Firefox·WebKit 두 파일럿의 7개 임무를 확인했다. 실제 휴대폰에서 발열, 터치와 화면 밝기 검토가 남았다.

## [Codex] v7.7.0 키자루 세 기술과 포드 원자로 레이저, 패배 후 재개

- 사용자 제공 6컷과 일치하는 원본을 `art/yasakani.webp`로 저장했다. 가로 1536px, 세로 1024px 기준으로 `Abilities.cinema(s,t)`가 6개 프레임과 손끝 좌표를 계산한다. 이미지 크기나 배치를 바꾸면 이 좌표를 함께 수정한다. 모바일의 기본 모드는 Cinematics 켜짐이다.
- `js/light.js`를 us-scenes 뒤, renderer 앞에 로드한다. `Light.skill`은 Q와 W, `Light.cinematic`은 E, `Light.reactor`는 포드의 발사 예고와 광선을 그린다. 조작과 표시는 `Data.skillKey(suit,index)`로 통일한다. `suit.maxPower`는 키자루 5, 고죠 4다.
- `art/usa_ocean.webp`와 `Stages.navalRoute`로 양쪽 구조물이 사라진 뒤 외해를 유지한다. 레이저는 `s.hazards`의 carrier 항목에 들어 있다. `Entrance.nameplate`가 보스별 이름과 병과별 통과 효과를 그린다.
- 스크립트 16개, DOM 52개다. 게임 오버에만 `btn-continue`가 표시된다. `Campaign.continueRun(s)`는 같은 런을 재개하며 `s.continues`를 늘린다. 중복 집계 방지를 위해 `s.counted`를 초기화하지 않는다. 저장 키와 저장 형식은 유지했다.
- 규칙 23개, 브라우저 3종, 파일럿별 국가 7개 완주와 게임 오버 후 재개를 확인했다.

## [Codex] v7.6.0 독립 임무와 선택 화면, 포드 정면 등장, 황금빛 난사

- `js/selection.js`를 `game.js` 바로 앞에 로드한다. `IronGame.Selection.picker`는 줄의 실제 카드 간격을 사용한다. 카드를 누른 터치가 줄로 넘어갈 때 자식의 `lostpointercapture`를 무시한다. 새 파일럿은 `Data.SUITS`의 `trait` 및 기본 속성, `Stages.paths`의 초상화와 비행 시트, 전용 전투 로직을 함께 준비한다.
- 스크립트 15개와 DOM 51개다. `pilot-prev`, `pilot-next`, `stage-prev`, `stage-next`, `hud-boss`를 추가했고 `btn-loop`는 제거했다. `Entrance.nameplate`가 보스 16종의 이름을 그린다.
- `selectedStage`는 한 임무를 뜻한다. `Data.CHAPTERS[].stars`는 1~5, `s.threat`는 0~4다. `BOSSES[].hp`에 단독 출격 기준 내구도를 저장한다. `stepOf`, `nextLoop`, `STEP_HP`, `STAGE_SCALES`를 삭제했다. 마지막 보스 후 `clear`에서 승리를 확정하고 3.85초 후 결과 화면으로 간다. `Progression.bank`는 승리를 한 번만 더하고 이전 `records[id].loop` 값은 보존한다.
- `usa_ford.webp`는 정면 이미지다. `Campaign.geometry`와 `mounts.carrier`는 폭 508px 상한과 세로 비율 1008/1561을 쓴다. 밝은 `usa_harbor.webp`는 별 입자와 기존 어두운 필터를 덜어 냈다.
- `Abilities.lightPose(s,t)`가 황금빛 발사점 두 개의 궤적과 발사 좌표를 함께 제공한다. 40 SP, 3초, 1.04초부터 50회 × 5발을 위로 쏜다. 키자루 본체는 기존 비행 시트다. 이후 전달받은 원화를 v7.7.0에 적용했다.
- 검증은 `COLLAB_VERIFY_OK`, 규칙 20개, Chromium·Firefox·WebKit에서 파일럿별 국가 7곳을 따로 완주하는 방식이다.

## [Codex] v7.5.0 미국 보스 진입과 SP 전투

- 전장별 연출과 음악은 미국 전용이다. `Campaign.wave` 내부에서 `Audio.setSector(title|null)`로 전환한다. `Synthesis.sector`와 `Synthesis.approach`는 전용 스테레오 버퍼를 만든다. `Audio.approach(id,offset)`은 일시정지 후 경과 시점부터 재생한다.
- `Data.CHAPTERS[1].sectors`의 첫 3개에 `intro`를 추가했다. `approach` 중 전투를 멈추고 이동을 허용한다. `s.arrival.lane`은 화면 비율로 저장한다. `USScenes.approach`는 `Campaign.geometry`와 같은 착지 좌표를 쓴다. F-47은 `flyby` 후 `sentinel` 패턴으로 사격한다. 사선 돌진은 삭제했다.
- 공통 전투에 `Data.ITEMS` P와 SP, `Data.SKILLS` 3개, `s.sp`, `s.ultimateTime`을 사용한다. `Abilities.ready/use(s,index)`는 0부터 2까지 E, R, Q 순이다. 메달, 서브 웨폰, 캡슐 슬롯, 폭탄과 회피 버튼은 없다. 기존 저장 규약은 유지했다.
- DOM 47개와 스크립트 14개다. `ultimate-name`, `hud-sp`, `btn-ultimate`를 추가했다. `bomb-name`, `hud-chain`, `hud-sub`, `hud-bombs`, `btn-dash`, `btn-bomb`은 삭제했다.
- 키자루의 궁극기는 40 SP로 발동하는 기존 250발이다. 하단에서 한 바퀴 돌며 카메라에 접근한 뒤 위로 발사하는 6컷 시안과 모형 영상을 별도 전달한다. 이 시안의 회전과 사격 타이밍은 v7.6.0의 빛 연출에 반영했다.

## [Codex] v7.4.0 미국 연출과 공통 영문 UI

- 미국에서만 `s.sector.title`, `s.wreck`, `depart`를 사용한다. `s.wreck.age`는 슬로 모션과 독립적인 연출 시간이다. 전투 시계는 감속하고 회수·스킬 시간은 기존 전투 시간을 따른다. `Arsenal.fly`는 격파 중 새 자동 사격 없이 이미 발사한 탄만 갱신한다. 최종전은 이탈 없이 정산한다.
- `js/synthesis.js`를 audio 앞에, `js/us-scenes.js`를 renderer 앞에 추가했다. `Synthesis.title(ctx)`와 `Synthesis.defeat(ctx,id)`는 로컬 합성 버퍼를 반환한다. `Audio.defeat(id,offset)`은 일시정지 후 재생 위치를 복원한다. `USScenes`는 타이틀·연쇄 폭발·이탈을 그린다.
- DOM 50개, 스크립트 14개다. `title-volume`과 `music-level`은 같은 저장 필드 `music`에 연결했다. 저장 키와 스키마는 동일하다. 공통 영문 화면과 표시 문자열 외에 다른 국가의 진행, 전투 규칙과 원화는 변경하지 않았다.
- 당시 키자루 궁극기는 4컷 콘셉트아트를 전달하고 기존 3초 250발 로직을 유지했다.

## [Codex] v7.3.0 미국 전장과 F-47 진입

- `Data.CHAPTERS[1].sectors`와 `bosses`의 순서는 에이브럼스, 포드, B-21, F-47이다. 나머지 6개국의 보스 인덱스와 편대 시드는 유지했다. 마지막 보스는 `bosses.at(-1)`로 찾는다. `Campaign.stepOf`는 국가 진행 단계, `s.encounter`는 해당 국가 안의 순번이다. 미국은 내구도를 `STEP_HP` 두 칸에서 4개 값으로 계산한다.
- `js/campaign.js`의 미국 편대, 부위 배치, 사출과 돌진은 `s.sector`, `e.model`, `b.def.pattern`으로 구분한다. 전장 이미지는 `s.sector?.art`를 우선한다. 비행 중인 보스의 폭과 장착 위치는 `locateUSA`에서 계산한다. 그림에 맞춘 부위 비율은 `mounts`를 참조한다.
- `js/stages.js` 뒤에 `js/entrance.js`를 로드한다. `IronGame.Entrance.draw(g,s)`는 `flyby`에서 기존 전투 캔버스를 사용한다. `Data.FLYBY_DURATION`은 7.2초다. 키자루 표정은 `kizaruReaction` 3열, 그림자는 `usa_f47`의 알파 채널을 캐시한다. `Samples.flyby`는 로컬 MP3다. `Audio.flyby(s.clock)`와 `stopFlyby()`가 일시정지 및 재개에 맞춰 엔진음과 배경 음악을 제어한다.
- DOM 49개 및 `ironman_swarm_save_v1` 저장 계약은 그대로다. 기존 `cutIns`가 보스 연출에도 적용된다. 공개 실물 정보가 제한된 F-47은 승인한 게임 시안에 기반한다.

## 이전 인계 요약

- v7.2.0 `c405e54` ([Antigravity]) 7개국 첫 출격 선택과 14종 보스, 국가별 기습 추가.
- v7.1.0 `dceb70b` (`[Antigravity]`): 상점 강화·아이언맨·회전 배리어(`S`) 삭제 및 전장 좌우 전체 폭(`100vw`) 반응형 확장.
- v7.0.0 `3ae3736` (`[Codex]`): 픽셀 원화와 캡슐 드롭 기반 아케이드 종스크롤 슈팅으로 전면 개편.
