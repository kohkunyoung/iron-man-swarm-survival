# 로스터 리프트 인수인계

## 현재 최신 상태

**v7.1.0**은 상점 영구 강화 없이 순수 실력(피지컬)만으로 돌파하는 풀스크린 아케이드 종스크롤 슈팅이다. 7개 스테이지, 보스 17종, 캐릭터 2명(`kizaru`, `gojo`), 원거리 서브 화기 3종(`M`, `L`, `E`), 난이도 3개를 제공하며, 전투 화면(`#game-canvas`)이 모바일과 PC 와이드 화면 모두에서 좌우 빈 여백 없이 화면 전체 폭을 채운다.

직전 기준 커밋은 `3ae3736` (`[Codex] 로스터 리프트를 픽셀 아케이드 종스크롤 슈팅으로 전면 개편`)이다. 실행법은 [README.md](README.md), 수치는 [GDD.md](GDD.md), 검증은 [TODO.md](TODO.md)에 있다.

## [Antigravity] v7.1.0 인계 (순수 피지컬 모드 · 아이언맨/배리어 삭제 · 좌우 여백 제거)

### 이번 작업 핵심 변경

1. **상점 강화 기능 전면 삭제 (순수 실력 아케이드 전환):**
   - `Data.SHOP_UPGRADES`, `Progression.purchase` / `talents` / `remaining` / `thresholds`, `Tactics.reward`, 오토 봄(`s.auto`), 주포·서브·전술·배럴 롤 영구 스탯 배율을 모두 제거했다. 모든 출격은 `lives: 3`, `bombs: 2`, `power: 1` 고정 조건으로 시작한다.
   - 로비와 결과 화면의 `CR` 재화 표시 및 `#btn-open-shop` / `#shop-modal`을 제거하고, `#btn-help`로 여는 읽기 전용 **도감 · 파일럿 전적 모달**(`#guide-modal`, `#btn-close-guide`, `#guide-nav`, `#guide-content`)로 대체했다.
2. **아이언맨(`interceptor`) 삭제:**
   - `Data.SUITS`에서 `interceptor`를 제거해 `kizaru`, `gojo` 2인 로스터로 구성하고 `Data.DEFAULT_SUIT`를 `'kizaru'`로 변경했다.
   - `Stages.paths`와 `art/`에서 `interceptor-portrait.webp`, `interceptor-flight.webp`를 삭제해 고유 WebP 에셋 수는 **28개**(전장 7 + 보스 17 + 파일럿 2×2)다.
   - 기존 저장 데이터에 `selectedSuit: 'interceptor'`가 남아 있어도 `Progression.load`가 자동으로 `'kizaru'`로 안전하게 이관한다.
3. **회전 배리어(`S`) 서브 기술 삭제:**
   - `Data.ITEMS`에서 `S`(`아크 배리어` / `하이퍼 플라즈마 실드`), `Arsenal.barrier`, `Renderer`의 회전 호 렌더링을 제거하고 `Campaign.deploy`의 서브 보급 순환을 `'MLE'[s.index % 3]`으로 조정했다.
4. **전투 화면 좌우 빈 여백 완전 제거 (Full-Width Playfield):**
   - `#battle`의 좌우 `<aside>` 패널(`pilot-art`, `pilot-name`, `route`, `quick-guide`)과 `.cabinet`의 고정 좁은 폭(`--field`) 제한을 제거해 `#game-canvas`가 항상 뷰포트 전체 폭(`100vw`)을 채운다.
   - `Renderer.resize(canvas, state)`가 실제 캔버스 표시 비율에 맞춰 `Data.WIDTH`(420~1680)와 `Data.HEIGHT`(740~940)를 정수로 갱신하며, `Tactics` / `Arsenal` / `Abilities` / `Campaign` / `Renderer` 모두 고정 상수가 아닌 실시간 `Data.WIDTH`, `Data.HEIGHT`를 참조한다(Node 단위 테스트에서는 기본 `420 × 740` 유지).
   - `Stages.draw`는 폭이 560px을 넘을 때 중앙 타일을 기준으로 좌우 대칭(미러링) 타일링을 수행해 픽셀 밀도 왜곡이나 경계선 이음새 없이 와이드 화면 전체를 채운다.

### DOM과 저장 계약

- HTML ID **47개** 모두 `js/game.js`의 `cacheDomElements()`와 1:1 일치한다(`COLLAB_VERIFY_OK {"scripts":11,"htmlDomIds":47,"boundDomIds":47}`).
- 신규/변경 DOM ID: `guide-modal`, `btn-close-guide`, `guide-nav`, `guide-content`.
- 제거된 DOM ID: `credits`, `btn-open-shop`, `pilot-art`, `pilot-name`, `route`, `quick-guide`, `shop-modal`, `shop-credits`, `btn-close-shop`, `lab-nav`, `shop-content`.
- 저장 키 `ironman_swarm_save_v1`의 기존 하위 호환 필드(`credits`, `bestTime`, `bestKills`, `muted`, `upgrades`, `unlockedSuits`, `selectedSuit`, `difficulty`)는 `Progression.load`에서 손실 없이 보존된다.

### 다음 작업자(Codex / Antigravity) 참고 사항

- 사용자가 **국가별 스테이지 선택 기능 + 국가별 현존·개발 중 실전 무기 기반 잡몹/중간 기습 공격/중간보스/최종보스 구성**을 차기 업데이트로 기획 중이다(이번 커밋에서는 사용자 지시에 따라 코드 미적용, 구상안만 전달).
- 화면 폭이 동적으로 변하므로 신규 적 패턴이나 UI 오버레이를 추가할 때는 `210`이나 `420`을 하드코딩하지 말고 반드시 `D.WIDTH / 2`, `D.WIDTH`, `D.HEIGHT`를 실시간으로 읽어야 한다.

## 이전 인계 요약

- v7.0.0 `3ae3736` (`[Codex]`): 픽셀 원화 30종과 캡슐 드롭 기반 아케이드 종스크롤 슈팅으로 전면 개편.
- v6.0.5 `b93cf9e`: 보스 기본 내구도 2배 상향 및 체력 수치 비공개 처리.
- v6.0.4 `24045ae`: 표시 제목을 `ROSTER RIFT`로 변경.
