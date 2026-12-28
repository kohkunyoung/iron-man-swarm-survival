# HANDOFF.md — Antigravity ↔ Codex(GPT) 실시간 인수인계 보드

이 문서는 **Antigravity**와 **Codex(GPT)**가 교대로 작업할 때 직전 작업 맥락과 인터페이스 변경 사항을 10초 만에 파악하기 위한 공유 현황판입니다. 작업을 마친 에이전트는 커밋 전 이 문서를 최신 상태로 갱신합니다.

---

## 1. 현재 최신 상태 요약

- **현재 버전:** `v4.0.0 AWAKENING` (`Data.META.version = '4.0.0'`, `Data.META.edition = 'AWAKENING'`)
- **저장소 키:** `ironman_swarm_save_v1` (v1 · v2 · v3 하위 호환 유지). 캐릭터별 `records`, 달성한 `achievements`, 컷인 옵션 `cutIns` 추가
- **빠른 무결성 검증 명령:** `node .agents/skills/swarm-collab/scripts/verify.js`

---

## 2. 핵심 인터페이스 & DOM 계약 메모 (수정 시 주의)

- **캐릭터 5종 (`Data.SUITS`):**
  - 기본 무료 해금(`cost: 0`): `interceptor`(아이언맨), `kizaru`(보르살리노/키자루), `gojo`(고죠 사토루)
  - 크레딧 해금: `patriot`(워머신, `350`), `centurion`(실버 센츄리온, `500`)
- **무기 7종 & 진화 7종 (`Data.WEAPONS` / `Data.EVOLUTIONS`):**
  - 공용 5종: `repulsor`→`unibeam`, `missile`→`valkyrie_missile`, `barrier`→`hyper_shield`, `laser`→`orbital_laser`, `emp`→`hulkbuster`
  - 캐릭터 전용(`exclusiveSuit`): `pika_laser`(`kizaru`)→`light_sword`(`jarvis_overclock`), `limitless`(`gojo`)→`hollow_purple`(`arc_amplifier`)
  - 보조 모듈이 복수 무기의 진화 파트너가 될 때는 `Data.MODULES[*].altPartners` 배열을 사용한다.
- **다층 보스 & 적 위험 전경 레이어:**
  - 타임라인 보스(`vanguard` 2층, `commander` 3층, `inquisitor` 2층×2, `sentinel` 4층)는 `layerHp` / `layerIndex` 기반으로 [`onBossLayerBreak`](js/game.js)를 거쳐 마지막 층 파괴 시에만 [`onBossKilled`](js/game.js)가 호출된다.
  - 적 탄환·돌진 레인·수렴 조준선·폭격 카운트다운 링은 아군 이펙트와 데미지 텍스트 **위**에 그려지는 `drawEnemyDangerForeground` 패스에서 렌더링된다.
- **v4.0 DOM 계약** — HTML ID 106개, `cacheDomElements` 96개
  - 전투에 `#boss-parts`, `#hud-chapter`, `#combat-notice`, `#btn-awaken` 추가
  - 일시정지와 결과에 `#pause-loadout`, `#cinema-enabled`, `#run-awards`, `#extra-stats` 추가
  - 연구소에 `#lab-nav` 추가. 기존 `#levelup-heading`도 매핑해 특화 선택과 일반 강화를 구별한다.
- **`0b190aa` UI 개편으로 확장된 DOM ID**
  - 난이도 버튼 내부: `#btn-difficulty`, `#diff-name`, `#diff-reward`, 인게임 `#hud-diff-badge`
  - 콤보 & 토스트 내부: `#hud-combo` 안의 `#combo-count`, `#jarvis-toast` 안의 `#toast-message`
  - 액티브 스킬 라벨: `#overdrive-label`, `#dash-label`
  - 다층 보스 HUD: `#boss-hud`, `#boss-name`, `#boss-layer-count`, `#boss-layer-name`, `#boss-layer-pips`, `#boss-hp-track`, `#boss-hp-fill`

---

## 3. 최근 에이전트 인계 로그 (최신순)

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
