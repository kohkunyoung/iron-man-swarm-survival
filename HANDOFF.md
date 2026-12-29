# HANDOFF.md — Antigravity ↔ Codex(GPT) 실시간 인수인계 보드

이 문서는 **Antigravity**와 **Codex(GPT)**가 교대로 작업할 때 직전 작업 맥락과 인터페이스 변경 사항을 10초 만에 파악하기 위한 공유 현황판입니다. 작업을 마친 에이전트는 커밋 전 이 문서를 최신 상태로 갱신합니다.

---

## 1. 현재 최신 상태 요약

- 현재 버전은 **로스터 리프트 v6.0.5**다. `Data.META.targetSurvivalSec`은 630초다. 캠페인 마지막 보스 넥서스를 격파하면 승리한다.
- 세 캐릭터로 캠페인, 보스 러시, 무한 탄막, 하드코어를 플레이한다. 일곱 전장에 보스 17종 18기가 등장한다. `index.html` 옆에 `js/`, `art/`, `style.css`가 있어야 한다.
- 세이브 키는 `ironman_swarm_save_v1`이다. 모드와 표시·음량 옵션을 기존 저장에 추가했다. 같은 브라우저와 같은 출처에서 이전 기록을 이어받는다.
- 빠른 검증은 `node .agents/skills/swarm-collab/scripts/verify.js`, 전체 실행 절차는 [점검표](TODO.md)에 있다.

---

## 2. 핵심 인터페이스와 DOM 계약

- **출격 명단**은 `Data.SUITS`의 `interceptor`(아이언맨), `kizaru`(키자루), `gojo`(고죠 사토루)다. 세 캐릭터 모두 즉시 출격한다. `Progression.kits`에서 특화 9개, `forms`에서 보조 무기 14개를 관리한다.
- **세로 전장**은 `Data.FLIGHT`, `Data.CHAPTERS`와 `state.field`를 사용한다. 원점은 위쪽 중앙이다. `Tactics.field`가 화면 비율에 맞춰 높이를 정하고 `contain`이 이동 범위를 제한한다. `position`은 편대 좌표, `muzzle`은 기울기를 반영한 발사 위치를 반환한다.
- **캔버스**는 `Stages.draw`, `Stages.hull`, `Stages.drawRails`를 사용한다. `art/`의 로컬 WebP 30장을 읽는다. 스크롤 타일을 합성할 때 `destination-in`의 클립 영역을 유지해야 한다. `cache.plume`이 준비된 후 `bakeFlight`가 정지 자세와 잔상을 만든다.
- **기본 무기와 진화 7종**은 `Data.WEAPONS`와 `Data.EVOLUTIONS`, 추가 진화 기술 30종은 `Arsenal.paths`를 사용한다.
  - 공용 5종: `repulsor`→`unibeam`, `missile`→`valkyrie_missile`, `barrier`→`hyper_shield`, `laser`→`orbital_laser`, `emp`→`hulkbuster`
  - 캐릭터 전용(`exclusiveSuit`): `pika_laser`(`kizaru`)→`light_sword`(`jarvis_overclock`), `limitless`(`gojo`)→`hollow_purple`(`arc_amplifier`)
  - 보조 모듈이 복수 무기의 진화 파트너가 될 때는 `Data.MODULES[*].altPartners` 배열을 사용한다.
- **다층 보스 & 적 위험 전경 레이어:**
  - `Data.EVENTS`는 `js/data.js` 끝의 원정표에서 생성한다. `layerHp`와 `layerIndex`로 장갑 파괴를 처리하고 마지막 층 파괴 시 `onBossKilled`에서 무기를 흡수한다. 인퀴지터는 두 번째 기체 격파 시에만 흡수하고 상자를 받는다.
  - 적 탄환·돌진 레인·수렴 조준선·폭격 카운트다운 링은 아군 이펙트와 데미지 텍스트 **위**에 그려지는 `drawEnemyDangerForeground` 패스에서 렌더링된다.
- **v6.0.5 DOM 계약**은 HTML ID 107개와 `cacheDomElements` 연결 100개다. 로비의 `#btn-mode`, `#mode-name`, `#mode-hint`, 전투의 `#hud-cores`, 일시정지의 `#fx-opacity`, `#music-level`, `#sfx-level`이 추가됐다. 일시정지 체크박스 `#reduced-effects`를 `dom.reduceFx`에 연결했다.
  - 전투에 `#boss-parts`, `#hud-chapter`, `#combat-notice`, `#btn-awaken` 추가
  - 일시정지와 결과에 `#pause-loadout`, `#cinema-enabled`, `#run-awards`, `#extra-stats` 추가
  - 연구소에 `#lab-nav` 추가. 기존 `#levelup-heading`도 매핑해 특화 선택과 일반 강화를 구별한다.
- **`0b190aa` UI 개편으로 확장된 DOM ID**
  - 난이도 버튼 내부: `#btn-difficulty`, `#diff-name`, `#diff-reward`, 인게임 `#hud-diff-badge`
  - 콤보 & 토스트 내부: `#hud-combo` 안의 `#combo-count`, `#jarvis-toast` 안의 `#toast-message`
  - 액티브 스킬 라벨: `#overdrive-label`, `#dash-label`
  - 다층 보스 HUD는 `#boss-hud`, `#boss-name`, `#boss-layer-name`을 사용한다.

---

## 3. 최근 에이전트 인계 로그 (최신순)

### [Codex] 로스터 리프트 v6.0.5 — 보스 체력 비공개와 내구도 상향

- 타임라인에 있는 보스 17종의 기본 체력을 이전 2배로 조정했다. 기존 모드·난이도 배율과 부위 내구도 비율을 적용한다.
- HUD에서는 보스의 이름, 현재 장갑 상태, 부위 조준 및 파괴 여부를 표시한다. 이전 체력 막대, 장갑 수 배지, 부위 내구도 막대, 기체 위 소형 체력 막대를 제거했다.
- 키자루의 팔척경, 천총운검, 팔척경공옥은 별도의 전투 콘셉트 시트를 제작했다.

### [Codex] 로스터 리프트 v6.0.4 — 게임 제목 변경

- 표시 이름은 `ROSTER RIFT` / `로스터 리프트`다. 로비 타이틀은 CSS 텍스트로 그린다. 브라우저 제목, 페이지 설명, 캔버스 접근성 이름과 `Data.META`의 이름을 함께 바꿨다.
- 기존 저장 키 `ironman_swarm_save_v1`과 저장소 경로를 유지한다. 키자루 레이저 시안은 별도 이미지이며 전투 코드에는 반영하지 않았다.

### [Codex] v6.0.3 RIFT — 전투 시점에 맞춘 후면 비행자

- 아이언맨, 키자루, 고죠의 비행과 공격 자세를 등 뒤에서 내려다보는 구도로 교체했다. 화면 상단으로 전진하는 자세이며 등 장갑과 추진구, 흰 코트와 금 견장, 은발과 어두운 칼라로 캐릭터를 구분한다.
- 기존 `art/*-flight.webp`에 그대로 적용했다. 각 프레임은 264×264이고 몸통 중심을 같은 위치에 둔다. 분신·잔상과 아이언맨 지원 드론은 같은 비행 그림에서 캐시한다.
- `Stages.hull`은 이미지 다운로드가 끝날 때까지 대기한다. 브라우저 스모크 테스트는 각 자세를 복사한 캔버스의 중심 픽셀이 투명하지 않은지 확인한다.
- 아이언맨의 뒤쪽 추진구 두 곳에 움직임과 대시에 따라 빛을 추가했다. 로비·궁극기 원화와 발사 좌표, 피격 판정, 저장 방식은 기존 데이터를 사용한다.

### [Codex] v6.0.2 RIFT — 캐릭터 원화와 비행 자세 교체

- 로비, 선택 썸네일과 궁극기 컷인이 3종의 새 `*-portrait.webp`를 공유한다. 원화는 880×660이며 얼굴을 위쪽 중앙에 맞춘다.
- `*-flight.webp` 3장은 264×264의 기본 비행/공격 자세를 가로로 배치한 아틀라스다. `loadFlightArt`가 두 자세를 미리 잘라 캐싱하고 기본 자세에서 잔상을 만든다. 두 자세의 몸통을 화면 피격점에 맞췄다.
- 키자루와 고죠는 기존 게임 디자인을 참고해 얼굴과 원단의 명암을 새로 그렸다. 아이언맨은 붉은 장갑과 청색 반응로를 쓰는 프로젝트 전용 헬멧과 슈트로 적용했다. 효과와 배경을 약하게 조정해 새 초상화가 먼저 보이게 했다.
- `Stages.onArtReady`에서 로딩이 끝난 이미지를 렌더러에 연결한다. 디코딩 전이나 파일 로딩 실패 시 기존 캔버스 그림을 사용한다. 외부 호출과 저장 데이터 변경은 없다.

### [Codex] v6.0.1 RIFT — 로비 초상화와 전투 스프라이트 개편

- `js/renderer.js`에서 아이언맨의 정면 면갑과 리펄서 손, 키자루의 얼굴과 코트, 고죠의 검은 안대와 손동작을 다시 그렸다. 로비와 캐릭터 선택 버튼, 궁극기 컷인에 같은 초상화 캐시를 사용한다.
- 인게임은 기존 `bakeFlight`와 `drawFlight`의 파츠 조립을 사용한다. 원형 반응로와 접힌 견갑, 줄무늬 양복과 흰 코트, 하이넥과 시전 자세로 세 실루엣을 구별한다. 몸통 중심의 피격 표시와 전투 수치는 유지한다.
- 레퍼런스는 [아이언맨 영화 포스터](https://en.wikipedia.org/wiki/File:Iron_Man_(2008_film)_poster.jpg), [키자루 애니메이션 이미지](https://myanimelist.net/character/21093/Borsalino), [고죠 공식 캐릭터 설정화](https://jujutsukaisen.jp/character/shibuyajihen.php)다. 게임용 그림은 캔버스에서 그리며 참고 이미지를 로드하지 않는다.

### [Codex] v6.0 RIFT — 일곱 전장과 보스 무기 흡수

- `Data.MODES`와 `saveData.modeKey`가 출격 방식을 정한다. `state.mode`는 기존처럼 로비·전투·일시정지 등 게임 화면 상태다. `state.encounter`는 다음 교전 번호이며 전환할 전장은 처형 연출 종료 시 `pendingChapter`에서 가져온다. `Data.WAVES`의 구간은 63초 단위다.
- `js/arsenal.js`는 `cards.js` 앞에 로드한다. `variants`가 캐릭터와 무기로 기술 3개를 찾는다. 상자를 닫으면 `evoQueue`에 든 순서대로 `category: 'path'` 카드를 고르고, 특화 및 레벨업 선택으로 돌아간다. 선택한 배열은 `slot.path`에 저장한다. `Arsenal.tick`이 흡수 무기 2개, 합체 조합 10개, 숙련 2P 기술과 진화 기술의 쿨타임을 관리한다.
- `js/effects.js`의 시간은 게임 루프에서만 흐른다. `Effects.draw` 다음에 탄막 경고를 별도로 그린다. 비행 장비와 초상은 기존 프로젝트의 캔버스 원화를 확장했다. 전장·보스 WebP는 `js/stages.js`에서 읽고 캐릭터·예비 기체는 `renderer.js`가 캐시한다.
- `js/samples.js`는 오프라인용 MP3 4개를 담은 로컬 스크립트다. 두 전투곡의 공통 재생 시작점과 장갑 파괴·궁극기 샘플을 `Audio`가 관리한다. `Audio.levels`와 `saveData.music/sfx`는 0~100, `saveData.opacity`는 20~100이다.
- 세 브라우저에서 UI와 샘플 재생을 확인했다. 표준 캠페인 9회와 보스 러시 3회, 승리 후 무한 모드 재정산을 확인했다. 다음 점검은 실제 스마트폰의 멀티터치와 후반부 프레임 유지다.

### [Codex] v5.0 SKYLINE — 세로 스크롤 슈팅과 3인 출격 명단

- `state.chapter`의 범위는 0~2다. 뱅가드를 격파하면 기계 병기 공장으로, 커맨더를 격파하면 우주 궤도로 이동한다. V자 편대, 두 열과 레일 포격, 교차 편대와 나선 탄막 순서로 진행한다. `state.scroll`은 전장 이동 거리, `state.rails`는 경고와 착탄 상태를 담는다. 일반 적과 보스는 위쪽에서 진입한다.
- `patriot`, `centurion`을 출격 명단, 도감, 보상과 해금 처리에서 제외했다. 이전 저장에서 이들을 선택한 경우 `interceptor`로 시작한다. 크레딧, 강화, 난이도, 업적과 남은 캐릭터의 기록은 유지한다.
- `Data.SUITS[id].arm`의 길이와 각도를 비행 자세와 발사 위치가 공유한다. 피격 반경은 13px이다. 팔척경공옥은 0.17초간 펼친 뒤 추적한다. 무량공처 중 상쇄된 적탄은 `frozenHit`로 표시하고 영역이 해제될 때 지운다. `Data.EVENTS`의 `ringCount`와 `ringEnemy`는 러시 편대의 수량과 기종이다.
- 기존 스크립트 순서와 전역 인터페이스를 유지했다. `COLLAB_VERIFY_OK`, 규칙 9건, 표준 난이도 특화 9개 캠페인 및 무한 모드, 브라우저 3종의 UI와 이전 저장 복원을 확인했다. 상세 범위는 [점검표](TODO.md)에 있다.

### [Codex] v4.0 AWAKENING — 전용 무기 특화, 궁극기, 5개 전장과 성장 시스템
- 5명의 주 무기에 Lv.3 특화 15개를 추가했다. Lv.5와 파트너 모듈을 갖추고 보급 상자를 회수하면 진화한다. 보조 무기 변형 22개, 강화 카드, 전투 도감은 `IronGame.Progression.kits`와 `forms`를 함께 사용한다.
- `Data.OVERDRIVE`에 패트리어트와 센츄리온 설정을 추가했다. 키자루 팔척경공옥은 5초에 250발이며, 광속 손가락 레이저는 천총운검(`light_sword`)으로 진화한다. `yasakani`는 광탄 종류에 쓰인다. 고죠 무량공처는 6초간 일반 적과 적탄을 정지시키고 보스를 90% 감속한다.
- `Data.AWAKENING`, `Data.PERFECT`, `Data.CHAPTERS`를 추가했다. `state.chapter`는 0부터 4까지다. 뱅가드, 커맨더, 트윈 두 기 처치 후 각각 다음 전장에 진입하며 300초에 최종 전장으로 이동한다. 무한 모드에서 `Progression.bank`의 누적 처치·승리 중복 방지 로직을 유지한다.
- `index.html`의 동기 로드 순서는 `data → progression → icons → cards → tactics → audio → abilities → stages → renderer → game`이다. 기존 전역 API 외에 `IronGame.Progression`, `icon`, `Cards`, `Tactics`, `createAbilities(state, fx)`, `Stages`를 사용한다. 부위 조준과 회피 판정은 `Tactics`, 궁극기·각성·반격은 `createAbilities`가 맡는다.
- `cache.armor[id]`는 `bakeFlight`로 만든 머리·몸통·팔다리와 잔상 묶음이다. 격납고 초상화와 머리 그림을 공유한다. 전장 타일은 첫 진입 때 생성해 재사용한다. 피격 반경은 13px로 유지했다.
- 공유 검사기에서 10개 스크립트를 로드하고 부팅 시 해금 목록을 주입한 뒤 로비 선택과 실제 시작 무기를 검증한다. `COLLAB_VERIFY_OK`, 규칙 검사 7개, 3종 브라우저와 15개 특화 캠페인을 확인했다. 재현 명령 및 휴대폰 실기기 확인 항목은 [점검표](TODO.md)에 있다.

### [Antigravity] 양방향 협업 프로토콜 · `HANDOFF.md` · 공유 검증 스크립트 구축
- **작업 내용:**
  - `AGENTS.md`를 Antigravity와 Codex(GPT) 공통 양방향 동기화·아키텍처 계약 문서로 확장.
  - 실시간 인계 현황판 `HANDOFF.md` 신설.
  - 두 에이전트가 공통으로 실행할 수 있는 무의존성 계약 검증 스킬 및 스크립트(`.agents/skills/swarm-collab/SKILL.md`, `.agents/skills/swarm-collab/scripts/verify.js`) 추가.
- **게임 런타임 변경:** 없음 (`0b190aa` UI·밸런스 100% 그대로 유지).

### [Codex / GPT] `0b190aa` — v3.0 모바일 격납고 초상화 5종·전장·HUD와 강화 화면 디자인 개편
- **작업 내용:**
  - 모바일 격납고에서 캐릭터 5종 초상화를 바로 비교하고 좌우 스와이프 및 `#suit-index` 버튼으로 즉시 선택할 수 있도록 개편.
  - 장비 슬롯 SVG 아이콘, 스킬 게이지, 다층 보스 HUD 및 콤보(`#combo-count`), 토스트(`#toast-message`), 난이도(`#diff-name`, `#diff-reward`) 마크업과 `style.css` 전면 정리.
  - 옥상 구조물과 적 기체 스프라이트를 오프스크린 캐시에 구워 재사용하도록 `js/renderer.js` 최적화.
- **남은 확인 사항:** iOS Safari / Android Chrome 실기기에서 발열과 후반부(`APOCALYPSE` 난이도) 프레임 유지율 확인.

### [Antigravity] `fad33c7` — v3.0 OVERLORD 엔진·콘텐츠 업그레이드
- **작업 내용:**
  - 다층 보스 4종 타임라인 및 층 파괴 패턴 진화, 3단계 난이도(`STANDARD`/`OVERLOAD`/`APOCALYPSE`), 신규 엘리트 적 3종(`rusher`, `shielder`, `sniper`) 구현.
  - 원피스 키자루(`kizaru`) 및 주술회전 고죠 사토루(`gojo`) 캐릭터·전용 무기·진화·대시·궁극기·합성 효과음 구현.
  - 적 위험 전경 렌더 레이어 분리 및 투사체 리본/유니빔 나선/검기 애니메이션 개선.
