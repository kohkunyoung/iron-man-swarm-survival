# HANDOFF.md — Antigravity ↔ Codex(GPT) 실시간 인수인계 보드

이 문서는 **Antigravity**와 **Codex(GPT)**가 교대로 작업할 때 직전 작업 맥락과 인터페이스 변경 사항을 10초 만에 파악하기 위한 공유 현황판입니다. 작업을 마친 에이전트는 커밋 전 이 문서를 최신 상태로 갱신합니다.

---

## 1. 현재 최신 상태 요약

- **현재 버전:** `v3.0.0 OVERLORD` (`Data.META.version = '3.0.0'`, `Data.META.edition = 'OVERLORD'`)
- **저장소 키:** `ironman_swarm_save_v1` (v1 · v2 · v3 하위 호환 유지)
- **빠른 무결성 검증 명령:** `node .agents/skills/swarm-collab/scripts/verify.js`

---

## 2. 핵심 인터페이스 & DOM 계약 메모 (수정 시 주의)

- **캐릭터 5종 (`Data.SUITS`):**
  - 기본 무료 해금(`cost: 0`): `interceptor`(아이언맨), `kizaru`(보르살리노/키자루), `gojo`(고죠 사토루)
  - 크레딧 해금: `patriot`(워머신, `350`), `centurion`(실버 센츄리온, `500`)
- **무기 7종 & 진화 7종 (`Data.WEAPONS` / `Data.EVOLUTIONS`):**
  - 공용 5종: `repulsor`→`unibeam`, `missile`→`valkyrie_missile`, `barrier`→`hyper_shield`, `laser`→`orbital_laser`, `emp`→`hulkbuster`
  - 캐릭터 전용(`exclusiveSuit`): `pika_laser`(`kizaru`)→`yasakani`(`jarvis_overclock`), `limitless`(`gojo`)→`hollow_purple`(`arc_amplifier`)
  - 보조 모듈이 복수 무기의 진화 파트너가 될 때는 `Data.MODULES[*].altPartners` 배열을 사용한다.
- **다층 보스 & 적 위험 전경 레이어:**
  - 타임라인 보스(`vanguard` 2층, `commander` 3층, `inquisitor` 2층×2, `sentinel` 4층)는 `layerHp` / `layerIndex` 기반으로 [`onBossLayerBreak`](js/game.js)를 거쳐 마지막 층 파괴 시에만 [`onBossKilled`](js/game.js)가 호출된다.
  - 적 탄환·돌진 레인·수렴 조준선·폭격 카운트다운 링은 아군 이펙트와 데미지 텍스트 **위**에 그려지는 `drawEnemyDangerForeground` 패스에서 렌더링된다.
- **`0b190aa` UI 개편으로 확장된 DOM ID (`cacheDomElements` 총 86개):**
  - 난이도 버튼 내부: `#btn-difficulty`, `#diff-name`, `#diff-reward`, 인게임 `#hud-diff-badge`
  - 콤보 & 토스트 내부: `#hud-combo` 안의 `#combo-count`, `#jarvis-toast` 안의 `#toast-message`
  - 액티브 스킬 라벨: `#overdrive-label`, `#dash-label`
  - 다층 보스 HUD: `#boss-hud`, `#boss-name`, `#boss-layer-count`, `#boss-layer-name`, `#boss-layer-pips`, `#boss-hp-track`, `#boss-hp-fill`

---

## 3. 최근 에이전트 인계 로그 (최신순)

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
