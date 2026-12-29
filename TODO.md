# 로스터 리프트 v7.4.0 점검표

## 작업 우선순위

새 디자인과 전투 변경은 **키자루와 미국**에 먼저 적용한다. 다른 국가와 파일럿에 영향을 주는 공통 코드도 회귀 검사를 한다.

## 구현 및 검증 완료

- [x] 미국 영어 UI와 캔버스 출력, 금속 버튼, 첫 입력으로 시작되는 타이틀 루프 및 음량 설정
- [x] 미국 전용 중앙 타이틀, 히트스톱, 0.25배속과 정상 속도 복원, 단계별 폭발과 격파음 4종, 가속 이탈과 맵 페이드
- [x] 미국 외 6개국의 기존 회수 시간과 편대 진행 회귀 검사

- [x] 미국 직접 선택과 7개국 순회에서 네바다 기지 → 태평양 군항 → 구름 위 방공선 → 성층권 전환
- [x] 에이브럼스 주포 예고, 포드 함재기 사출 및 봉인, B-21 교차탄, F-47 돌진 및 무인기 호위
- [x] 전용 적과 수송기 7종, 미국 전장 내 4회 ARRW, 최종전 전 B 보급
- [x] F-47 그림자, 키자루 3컷, 기체 급제동, 엔진음 재개, 입력 잠금, 컷인 비활성 시 일반 경보
- [x] `COLLAB_VERIFY_OK` 스크립트 14개, DOM 50개 일치, WebP 38개와 타이틀 PNG, 로컬 비행음
- [x] Node 규칙 테스트 23개 통과
- [x] Chromium, Firefox, WebKit에서 로비·전장·저장·F-47 컷인 테스트 통과
- [x] Chromium 표준 난이도 한국 출발 자동 조작으로 키자루 464초, 고죠 444초 1CC 및 고죠 899초 2-ALL 통과

## 재현 명령

```sh
node .agents/skills/swarm-collab/scripts/verify.js
node --test tests/rules.test.js
python3 tests/browser_smoke.py --campaign
python3 tests/browser_smoke.py --engine firefox
python3 tests/browser_smoke.py --engine webkit
```

브라우저 테스트에는 Python Playwright가 필요하다. 시스템 브라우저는 `--executable`로 지정한다.

## 남은 점검

- [ ] 키자루 궁극기 4컷 시안에 대한 사용자 승인 후 애니메이션 구현

- [ ] iOS와 Android 실기기에서 키자루 미국 첫 출격 시 터치 조작, 엔진음 크기, 보스 연전 난이도 확인
