# 로스터 리프트 v7.1.0 점검표

## 구현 완료

- [x] 상점 영구 강화(`SHOP_UPGRADES`), 연구소 스탯 포인트, 오토 봄, 크레딧 UI를 전면 제거하고 모든 출격이 동일 조건(예비기 3 · 봄 2 · 파워 1)에서 승부하는 **100% 순수 피지컬 아케이드 모드**로 전환했다.
- [x] 아이언맨(`interceptor`) 캐릭터와 전용 아트(`art/interceptor-*.webp`) 및 분기 로직을 제거하고, **키자루**와 **고죠 사토루** 2인 체제로 로비 2열 카드와 기본 선택 이관을 정리했다.
- [x] 원거리 슈팅 템포와 맞지 않던 근접 회전 기술(`S` — 아크 배리어 / 하이퍼 플라즈마 실드)을 드롭·무기고·렌더러에서 제거하고 원거리 서브 화기 3종(`M`, `L`, `E`) 회전 보급으로 통일했다.
- [x] 전투 화면(`#battle`, `.cabinet`, `#game-canvas`)이 모바일·태블릿·PC 와이드 해상도 모두에서 **좌우 빈 여백 없이 화면 전체 폭(`100vw`)을 꽉 채우도록** 반응형 논리 해상도(`Renderer.resize`)와 이음새 없는 대칭 픽셀 배경 타일링(`Stages.draw`)을 적용했다.
- [x] 기존 `ironman_swarm_save_v1` 저장소의 하위 호환 필드(`credits`, `upgrades`, `bestTime`, `bestKills`, `muted`, `unlockedSuits`, `selectedSuit`, `difficulty`) 보존 계약을 유지했다.

## 재현 명령

저장소 루트에서 실행한다. 게임 자체는 이 테스트 도구가 없어도 동작한다.

```sh
node .agents/skills/swarm-collab/scripts/verify.js
node --test tests/rules.test.js
python3 tests/browser_smoke.py --campaign
```

## 이번 검증 결과

- [x] 협업 검증 통과: `COLLAB_VERIFY_OK {"scripts":11,"htmlDomIds":47,"boundDomIds":47}` (28개 WebP 원화 경로, 2인 로스터, `S` 및 `SHOP_UPGRADES` 제거, 헤드리스 전투 부팅 확인).
- [x] Node 규칙 테스트 16개 전원 통과 (`tests/rules.test.js`).
- [x] Playwright Chromium 스모크 및 캠페인 완주 통과 (`tests/browser_smoke.py --campaign`):
  - `1280×720`, `390×844`, `360×640` 전 해상도에서 `#game-canvas` 좌우 여백 `0px` 전체 폭 채움 및 `960×740` 와이드 배경 타일 공백 없음 확인.
  - 키자루 표준 난이도 순수 실력 초기 조건으로 `505초` 1CC 및 2주차 진입 성공 (`643 kills`, `43 parts`).
  - 고죠 사토루 표준 난이도 순수 실력 초기 조건으로 `479초` 무피격 1CC 및 `971초` `2-ALL` 달성, 3주차 재출격·중복 정산 방지 확인.

## 다음 업데이트 후보 (기획 확정 후 반영 예정)

- [ ] **국가별 스테이지 선택 및 현존·개발 중 실전 무기 기반 적·기습 공격·중간보스·최종보스 개편:** 스테이지 선택 화면을 도입하고, 각 스테이지를 서로 다른 국가 전장으로 구성해 해당 국가의 현용 및 차세대 개발 무기를 잡몹·중간 기습 패턴·중간보스·최종보스로 구현한다.
- [ ] 추후 근접 특화 신규 캐릭터 추가 시 전용 근접 메커니즘 재검토.
- [ ] 실기기(iOS / Android) 장시간 플레이 시 조작감 및 상위 난이도 체류 시간 점검.
