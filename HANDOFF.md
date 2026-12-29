# 로스터 리프트 인수인계

## 현재 최신 상태

**v7.0.0**은 픽셀 원화와 드롭 캡슐을 쓰는 아케이드 종스크롤 슈팅이다. 7개 스테이지, 보스 17종, 캐릭터 3명, 난이도 3개를 제공한다. 마지막 넥서스를 격파하면 1CC 결과에서 고속 2주차를 선택하고 클리어할 때마다 다음 주차로 진행한다. 단일 캠페인으로 통합했다.

기준 커밋은 `b93cf9e`다. 원격 main의 v6.0.5는 v6.0.4 타이틀과 보스 내구도 상향을 포함한다. 보스의 이전 기본 내구도와 비공개 표시를 유지했다. 실행법은 [README.md](README.md), 수치는 [GDD.md](GDD.md), 검증은 [TODO.md](TODO.md)에 있다.

## [Codex] v7.0.0 인계

### 게임과 렌더링

- `index.html`에서 `js/`의 일반 스크립트를 data → progression → samples → audio → tactics → arsenal → abilities → campaign → stages → renderer → game 순으로 읽는다. 공개 객체는 `window.IronGame`이다. 외부 요청이나 빌드가 필요 없다.
- `Data.SUITS`에는 interceptor, kizaru, gojo가 있다. `Data.ITEMS`에서 P, M/L/S/E, U/W/F, B, 1UP을 정의한다. 골드바의 내부 ID는 `gold`다. `Data.MEDALS`, `Data.EXTENDS`, `Data.CHAPTERS`, `Data.BOSSES`, `Data.SHOP_UPGRADES`가 점수, 보급, 전장, 보스와 강화의 원본이다.
- `Game.getState()`는 현재 상태를 반환한다. 로비 복귀나 새 출격 시 객체가 바뀌므로 다시 호출한다. `mode`는 lobby / playing / paused / result다. `phase`는 wave / warning / boss / salvage / clear다. `chapter`는 0부터, `loop`는 1부터 시작한다.
- `Campaign.start(save)`, `Campaign.advance(state, seconds, input)`, `Campaign.nextLoop(state)`가 브라우저와 규칙 테스트에서 같은 전투를 진행한다. 시간은 초 단위다. 420 × 740 논리 좌표를 사용한다. 상대 드래그에는 캔버스의 실제 표시 크기를 반영한다.
- `Tactics`에서 드롭·획득·피격·처치와 보상을 처리한다. `Arsenal`은 주포, 호위기, 서브 화기와 아군 선분 판정을 담당한다. `Abilities.use(s, 0|1)`, `bomb(s)`, `dash(s)`는 상태를 검사한 후 즉시 발동한다.
- `s.boss.parts`의 순서는 left / right / engine / core다. 추진기 두 위치는 `ports`에 있고 한 내구도를 공유한다. `dead`인 부위는 탄을 발사하지 않는다. 마지막 코어 격파 후에만 다음 편대 구간이나 정산으로 넘어간다.
- `Stages.paths`는 기존 WebP 파일 30개와 `art/title.png`를 연결한다. 비행 시트는 528 × 264로 좌측이 비행, 우측이 공격이다. 초상화는 280 × 424다. `Stages.hull`은 디코딩 전 빈 그림을 사용하지 않는다. 전장 타일 상단의 13% 혼합 영역은 클립을 유지한다.
- `Renderer.renderGame`의 마지막 호출은 `drawEnemyDangerForeground`다. 적탄과 코어를 최상단에 둔다. 사운드 샘플은 `js/samples.js`를 그대로 읽고 경보 시 `Audio.setBgmIntensity`로 보스 트랙을 전환한다.

### DOM과 저장 계약

- HTML ID 54개 모두 `js/game.js`의 `cacheDomElements()`에 한 번씩 연결한다. 전투 표시는 `hud-score`, `hud-best`, `hud-stage`, `hud-lives`, `hud-chain`, `hud-graze`, `hud-power`, `hud-sub`, `hud-bombs`다. 동작 버튼은 `btn-dash`, `btn-skill-1`, `btn-skill-2`, `btn-bomb`, `btn-pause`다. 후속 주차 버튼은 `btn-loop`다. 이전 성장과 보급 선택 창 및 수동 조준은 제거했다.
- 저장 키는 `ironman_swarm_save_v1`이다. `Progression.load`가 credits, bestTime, bestKills, bestScore, records, difficulty, selectedSuit, 음량·표시 옵션을 이관한다. 이전 highScore와 hiScore도 최고 점수에 반영한다. 기존 미사용 필드는 보존하고 현재 세 캐릭터는 모두 해금한다.
- 구매 이관은 startCredit → power, maxHp → bombs, damage → damage, magnet → sub, cooldown → active, moveSpeed → auto다. 새 키에 값이 없을 때만 이전 단계를 읽고 강화별 상한을 적용한다. 연구소의 캐릭터별 points는 주포, 롤, 전술 순서다.
- `Progression.bank`는 `paid`와 `counted`로 출격 내 차액만 더하고 `winRecorded`로 여러 주차를 완주해도 승리를 출격당 한 번만 센다. `records[id].loop`는 최고 완주 주차다.

### 검증과 다음 작업

공유 검증, Node 16개, 브라우저 3종, 세 캐릭터의 1CC와 고죠 2-ALL을 통과했다. 재현 명령과 실기기 확인 범위는 [TODO.md](TODO.md)에 있다. 다음 작업은 [AGENTS.md](AGENTS.md)에 따라 원격 상태를 확인한 뒤 시작한다.

### 이전 인계 요약

- v6.0.5 `b93cf9e`에서 보스 기본 내구도를 2배로 변경하고 표시를 숨겼다.
- v6.0.4 `24045ae`에서 표시 제목을 ROSTER RIFT로 바꿨다.
- v6.0.3 `cd3157e`에서 전투용 후면 비행 자세를 도입했다. 이전 인계 원문은 기준 커밋의 HANDOFF.md에 있다.
