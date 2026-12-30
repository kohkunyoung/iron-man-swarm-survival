# Antigravity ↔ Codex(GPT) 양방향 작업 및 인수인계 규약

이 지침은 `kohkunyoung/iron-man-swarm-survival` 저장소에서 **Antigravity**와 **Codex(GPT)** 두 AI 작업자가 번갈아 협업할 때 공통으로 적용한다. 사용자가 작업별로 다른 방식을 지정하면 그 지시를 우선한다.

---

## 1. 작업 시작 전 필수 동기화 (코드 수정 · 프리뷰/링크 제공 · 상태 질문 공통)

1. **항상 원격 최신 이력부터 확인한다:** 코드 수정뿐 아니라 게임 프리뷰/링크 안내, 현재 기능 점검, 밸런스 질문에 답하기 전에도 먼저 `git fetch origin main`을 실행한다.
2. **상대 작업자의 변경 보존 및 반영:** `git status -sb`와 `git log -5 --stat origin/main`으로 상대 에이전트가 남긴 새 커밋과 로컬 미커밋 작업을 확인한다. 로컬 미커밋 작업이 없다면 `git pull --ff-only origin main`으로 즉시 최신화한다.
   - *Antigravity 전용:* 로컬 프리뷰 서버 루트(`/home/antigravity`)와 연결 저장소 복제본(`/home/antigravity/kohkunyoung/iron-man-swarm-survival`) 양쪽을 동일한 최신 `origin/main` 커밋으로 동기화한 뒤 프리뷰 카드를 안내한다.
3. **인수인계 현황판 확인:** 작업에 들어가기 전 `HANDOFF.md` 상단의 **현재 최신 상태**와 직전 작업자의 인계 메모(신규 DOM ID, 데이터 키, 렌더러 캐시 주의사항)를 읽는다. 세부 기획·수치는 `GDD.md`, 전체 점검표는 `TODO.md`, 특정 커밋의 실제 차이는 `git show <커밋>`에서 확인한다.

---

## 2. 절대 불변 아키텍처 계약 (상대 작업 파손 방지)

한 에이전트가 UI나 연출을 개편할 때 다른 에이전트가 구현한 전투 로직이나 저장 데이터가 깨지지 않도록 아래 4가지 계약을 반드시 지킨다.

1. **Zero-Build & Zero-External-Asset:** `npm` 번들러, ES Module(`type="module"`, `import`/`export`), 외부 CDN 스크립트·폰트·이미지·오디오 URL을 추가하지 않는다. `file://`로 `index.html`을 직접 열어도 CORS 에러 없이 동작해야 한다.
2. **스크립트 로드 순서 및 네임스페이스 고정:** `index.html` 하단의 순차 로드(`js/data.js` → `js/audio.js` → `js/renderer.js` → `js/game.js`)와 `window.IronGame.{Data, Audio, Renderer, Game}` 공개 인터페이스를 유지한다.
3. **저장 데이터 하위 호환:** `localStorage` 키 `ironman_swarm_save_v1`의 기존 필드(`credits`, `bestTime`, `bestKills`, `muted`, `upgrades`, `unlockedSuits`, `selectedSuit`, `difficulty`)를 하위 호환되게 읽고 보존한다.
4. **DOM ID 1:1 계약:** `index.html`의 요소 `id`를 추가·변경·삭제할 때는 반드시 `js/game.js`의 `cacheDomElements()` 매핑과 일치시키고, 중복 `id`나 `null` 참조가 발생하지 않게 한다.

---

### 사용자 연출 기준

- 무장 원화는 기체마다 따로 설계한다. 기체 장갑의 색·재질·축척을 맞추고, 다른 기체의 포탑 그림을 공용으로 돌려 쓰지 않는다.
- 새 공격을 만들 때는 기체의 어떤 무장이 공격하는지 먼저 정한다. 조준·충전, 발사광과 탄의 시작점을 실제 포구·발사대의 같은 좌표에 묶는다. 자세가 바뀌면 함께 움직인다. 장비가 파괴되면 예고와 지속 공격을 끊고 이미 발사된 탄은 독립적으로 진행한다.
- 등장·광분·격추는 직전 기체의 움직임과 파손을 이어받고 각 전장의 빛, 날씨, 수면·대기 유무를 반영한다. 모바일 크기에서 연속 장면을 확인해 발사원과 피격 범위를 읽을 수 있고 끊김이나 장비의 갑작스러운 복구가 없는지 점검한다.

## 3. 작업 완료 게이트 · 문서 동기화 · 즉시 푸시

1. **자동 계약 검증 실행 (필수):** 커밋 전 반드시 아래 공유 검증 스크립트를 실행해 구문, 스크립트 순서, DOM ID 매핑, 데이터 스키마, 헤드리스 부팅 스모크 테스트가 모두 통과(`COLLAB_VERIFY_OK`)하는지 확인한다.
   ```bash
   node .agents/skills/swarm-collab/scripts/verify.js
   ```
2. **인수인계 문서 함께 갱신:**
   - **`HANDOFF.md` (필수):** 상단 최신 상태와 최근 인계 로그에 이번 작업 요약, 새로 추가·변경한 DOM ID / `Data` 키 / 함수 계약, 다음 작업자 참고 사항을 기록한다.
   - **`GDD.md` / `TODO.md` (해당 시):** 수치·패턴·캐릭터·규칙이 바뀌면 `GDD.md`를, 완료 기능·검증 항목이 바뀌면 `TODO.md`를 코드와 일치하게 갱신한다.
3. **명확한 한글 커밋 작성:** 이번 작업에 해당하는 파일만 스테이징한다. 다음 에이전트가 GitHub 로그만 봐도 즉시 맥락을 알 수 있도록 커밋 제목 앞에 `[Antigravity]` 또는 `[Codex]` 말머리와 핵심 변경을 적고, 본문에 **변경 이유 · 검증 결과 · 남은 확인 사항**을 적는다.
4. **즉시 `main` 반영 및 링크 공유:** 완료한 커밋은 별도 요청을 기다리지 않고 GitHub `main`에 푸시한다. 원격이 앞서 있으면 새 변경을 먼저 확인해 안전하게 통합하고 `verify.js`를 다시 통과시킨 뒤 푸시한다(강제 푸시 금지). 원격 `main` 반영을 확인한 뒤 사용자에게 커밋 링크를 공유하며, 충돌이나 권한 문제로 푸시하지 못했다면 원인과 로컬에만 남은 작업을 명시한다.
