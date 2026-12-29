# 로스터 리프트 인수인계

## 현재 최신 상태

**v7.2.0**은 로비에서 **파일럿 2명(`kizaru`, `gojo`)**과 **첫 출격 국가 스테이지 7개국(`KOR · USA · JPN · CHN · RUS · EUR · ISR`)**을 직접 선택해, 실물 사진·공식 컨셉 도면 기반으로 제작된 각국의 현존·차세대 개발 실전 병기 편대·중간 기습 무기·기함 14종을 순수 실력(피지컬)으로 돌파하는 풀스크린 아케이드 종스크롤 슈팅이다.

직전 기준 커밋은 `dceb70b` (`[Antigravity] 상점 강화·아이언맨·회전 배리어 삭제 및 전장 좌우 전체 폭 확장 (v7.1.0)`)이다. 실행법은 [README.md](README.md), 수치는 [GDD.md](GDD.md), 검증은 [TODO.md](TODO.md)에 있다.

## [Antigravity] v7.2.0 인계 (7개국 스테이지 선택 & 실물·컨셉도 기반 현존·차세대 병기 1차 적용)

### 이번 작업 핵심 변경

1. **실물 사진 및 공식 컨셉 도면 기반 7개국 전장·14종 보스 32비트 픽셀 원화 전면 교체 (`art/*.webp`):**
   - 기존 추상·판타지풍 배경 7종과 보스 17종 WebP를 제거하고, 실제 위성/항공 지형과 방산 컨셉 도면 비례를 반영한 **7개국 지형 타일**(`kor`, `usa`, `jpn`, `chn`, `rus`, `eur`, `isr`)과 **14종 중간/최종 기함·폭격기·잠수함 스프라이트**(`kor_aegis`, `kor_arsenal`, `usa_raider`, `usa_ford`, `jpn_izumo`, `jpn_asev`, `chn_sichuan`, `chn_fujian`, `rus_nakhimov`, `rus_belgorod`, `eur_pang`, `eur_fcas`, `isr_saar`, `isr_ironbeam`)를 `Stages.paths`에 연결했다. 고유 WebP 수는 **25개**(지형 7 + 기함 14 + 파일럿 2×2) + `art/title.png` 1개다.
2. **로비 7개국 스테이지 선택 및 순회 밸런스 스케일링:**
   - 로비에 `#stage-index`(7개국 선택 버튼)와 `#stage-brief`(선택 국가 기습 무기·주력 기함 브리핑), 도감 모달에 `theaters`(`7개국 병기`) 탭을 추가했고 `Progression.load`가 `save.selectedStage`(`0..6`, 기본값 `0 = KOR`)를 저장·복원한다.
   - `Campaign.stepOf(s)`가 시작 국가(`s.startStage`) 대비 현재 진행 단계(`0..6`)를 계산해 `Data.STAGE_SCALES`와 `Data.STEP_HP`를 적용하므로, 어느 국가를 첫 스테이지로 선택해도 파워 1 기준 밸런스가 맞고 7개국을 모두 클리어하면 `1CC` 및 `2-ALL` 루프로 이어진다.
3. **국가별 실존 전투기·스텔스 UCAV 도트 및 중간 기습 무기(`s.hazards`):**
   - `Renderer.init`에서 국가별 주력기(`KF-21`, `F-22A`, `F-2A 해양미채`, `J-20`, `Su-57 북극미채`, `라팔`, `F-35I/하롭`)와 전익 스텔스 무인기(`가오리-X`, `XQ-58A`, `GCAP`, `GJ-11`, `S-70`, `nEUROn`, `헤론 TP`) 도트를 국가별 실물 도장으로 베이킹한다.
   - 편대 구간 `6.9초`·`13.9초`마다 `Campaign.launchHazard(s, volley)`가 국가 고유 기습 무기(`hyunmoo`, `arrw`, `railgun`, `df17`, `zircon`, `taurus`, `ironbeam`)를 0.85초 예고선·경보음(`Audio.playEnemyLockOn`)과 함께 발동하며, 스마트 봄(`Tactics.clear(s)`) 사용 시 예고 중인 기습도 함께 소거된다.

### DOM과 저장 계약

- HTML ID **49개** 모두 `js/game.js`의 `cacheDomElements()`와 1:1 일치한다(`COLLAB_VERIFY_OK {"scripts":11,"htmlDomIds":49,"boundDomIds":49}`).
- 신규 추가된 DOM ID: `stage-index`, `stage-brief`.
- 저장 키 `ironman_swarm_save_v1`의 기존 하위 호환 필드(`credits`, `bestTime`, `bestKills`, `muted`, `upgrades`, `unlockedSuits`, `selectedSuit`, `difficulty`)에 더해 `selectedStage`(`0..6`)를 안전하게 읽고 보존한다.

### 다음 작업자 참고 사항

- 보스 ID 목록이 14종(`kor_aegis`~`isr_ironbeam`)으로 개편되었으며 `extend: true` 기함은 `jpn_asev`와 `eur_fcas`(또는 `startStage > 0`일 때 진행 단계 3·6번째 최종 기함)다.
- 화면 폭이 동적으로 확장되므로 기습 패턴·보스 연출 추가 시 항상 실시간 `Data.WIDTH`, `Data.HEIGHT`를 사용한다.

## 이전 인계 요약

- v7.1.0 `dceb70b` (`[Antigravity]`): 상점 강화·아이언맨·회전 배리어(`S`) 삭제 및 전장 좌우 전체 폭(`100vw`) 반응형 확장.
- v7.0.0 `3ae3736` (`[Codex]`): 픽셀 원화와 캡슐 드롭 기반 아케이드 종스크롤 슈팅으로 전면 개편.
