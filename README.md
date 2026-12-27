# IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)

별도의 빌드 도구(`npm`, `webpack`, `vite`)나 외부 이미지·오디오 파일 없이 **브라우저에서 즉시 실행**되는 모바일 세로형(9:16) 다크 사이버펑크 뱀서라이크 웹 게임입니다.

GitHub 저장소 관리와 ChatGPT/AI 기반 문서·밸런스 협업에 최적화되어 설계되었습니다.

---

## 1. 주요 특징

- **Zero-Build & Zero-Asset:** 모든 그래픽(비행 아이언맨 실루엣, 부스터 화염, 비 내리는 네온 밤도시, 울트론 군단)은 HTML5 Canvas 2D로, 모든 효과음과 신스웨이브 BGM은 Web Audio API로 실시간 합성합니다.
- **로컬 직접 실행 지원 (CORS 에러 없음):** ES Module(`type="module"`) 대신 표준 `<script>` 로드 순서와 `window.IronGame` 네임스페이스를 사용하여 `index.html`을 더블클릭(`file://`)해도 바로 동작합니다.
- **모바일 60fps 최적화:** 오프스크린 스프라이트 사전 캐싱, 고정 크기 오브젝트 풀링, 바닥 에너지 코어 자동 병합(160개 상한)을 적용했습니다.
- **5분 압축 서바이벌 & 오버차지 진화:** 무기 5종, 보조 모듈 5종, 오버차지 진화 5종, 러시 포위 이벤트(`1:30`, `3:30`), 중간/최종 보스(`2:30`, `5:00`), 스타크 보급 상자 룰렛, `localStorage` 영구 아머 강화 상점 및 무한 모드를 포함합니다.

---

## 2. 폴더 및 파일 구조

```text
.
├── index.html      # 한국어 반응형 홀로그램 UI 마크업 및 스크립트 순차 로드
├── style.css       # 다크 사이버펑크 + 자비스 글래스모피즘 스타일 (100dvh, safe-area 대응)
├── js/
│   ├── data.js     # [밸런스 핵심] 무기·모듈·진화·적·5분 웨이브·상점·자비스 대사 데이터
│   ├── audio.js    # Web Audio API 실시간 효과음 & 신스웨이브 BGM 합성 엔진
│   ├── renderer.js # 오프스크린 광원/기체 캐시 및 Canvas 2D 60fps 렌더러
│   └── game.js     # 메인 루프, 오브젝트 풀링, 전투·진화·룰렛·상점·UI 컨트롤러
├── GDD.md          # 게임 기획서 (무기/모듈/진화 조합표 + 5분 웨이브 밸런스 표)
├── TODO.md         # 구현 완료 내역 및 다음 업데이트 백로그 (GPT 작업 인계용)
├── README.md       # 실행 방법, 모바일 테스트, GitHub Pages 배포 및 협업 안내
└── .gitignore      # OS·에디터·임시 파일 Git 제외 설정
```

---

## 3. 실행 방법 (PC)

### 방법 A — 가장 간단한 직접 실행
1. 프로젝트 폴더에서 `index.html` 파일을 크롬(Chrome), 엣지(Edge), 사파리(Safari) 브라우저로 더블클릭해 엽니다.
2. 화면의 **[게임 시작]** 버튼을 누르고 마우스 드래그 또는 `WASD` / 방향키로 플레이합니다.

### 방법 B — 로컬 웹 서버 실행 (권장)
VS Code의 **Live Server** 확장을 실행하거나, 터미널에서 아래 명령어를 실행한 뒤 `http://localhost:8080`에 접속합니다.

```bash
python3 -m http.server 8080
```

- **PC 단축키:** `WASD` 또는 `방향키` 비행 이동 / `1`, `2`, `3` 레벨업 카드 선택 / `P` 또는 `Esc` 일시정지

---

## 4. 스마트폰(모바일) 테스트 방법

1. **GitHub Pages 주소로 접속 (가장 간편):** 아래 5번 절차로 배포한 `https://<내아이디>.github.io/<저장소이름>/` 링크를 스마트폰 브라우저(Safari / Chrome)로 열면 어디서든 즉시 플레이할 수 있습니다.
2. **같은 Wi-Fi에서 로컬 테스트:**
   - PC에서 `python3 -m http.server 8080 --bind 0.0.0.0`을 실행합니다.
   - PC의 내부 IP(예: `192.168.0.10`)를 확인한 뒤 스마트폰 브라우저 주소창에 `http://192.168.0.10:8080`을 입력합니다.
3. **전체 화면 앱처럼 실행:** iOS Safari의 **[공유 → 홈 화면에 추가]** 또는 Android Chrome의 **[메뉴 → 홈 화면에 추가]**를 누르면 상하단 주소창 없이 네이티브 모바일 게임처럼 즐길 수 있습니다.

---

## 5. GitHub 저장 및 GitHub Pages 무료 배포 절차

### 5.1 GitHub에 코드 올리기
1. [GitHub](https://github.com)에 로그인한 뒤 우측 상단 **`+` → `New repository`**를 클릭합니다.
2. 저장소 이름(예: `iron-man-swarm-survival`)을 입력하고 **Public**으로 생성합니다.
3. 로컬 터미널(또는 GitHub Desktop / 안티그래비티 Git 연동)에서 원격 저장소를 연결하고 푸시합니다.

```bash
git init -b main
git add .
git commit -m "feat: initial playable IRON MAN Swarm Survival"
git remote add origin https://github.com/<내아이디>/<저장소이름>.git
git push -u origin main
```

### 5.2 GitHub Pages로 모바일 웹 배포하기
1. GitHub 저장소 상단 탭에서 **`Settings`** → 좌측 메뉴의 **`Pages`**로 이동합니다.
2. **Build and deployment** 아래의 **Source**를 `Deploy from a branch`로 유지합니다.
3. **Branch**에서 `main`과 `/(root)` 폴더를 선택한 뒤 **`Save`**를 클릭합니다.
4. 약 1분 뒤 상단에 생성된 `https://<내아이디>.github.io/<저장소이름>/` 링크로 접속하거나 스마트폰에 공유해 바로 플레이합니다!

---

## 6. GPT 협업 시 참고할 핵심 파일 안내

다른 AI(ChatGPT 등)와 기획·밸런스·기능 추가를 협업할 때는 전체 코드를 매번 붙여넣을 필요 없이 목적에 맞는 파일만 첨부해 요청하세요.

1. **기획 및 밸런스 수정 (`GDD.md` + `js/data.js`):**
   - 무기 공격력, 쿨타임, 5분 웨이브 물량, 보스 체력, 상점 강화 비용이 모두 한글 주석과 함께 `js/data.js` 한곳에 모여 있습니다.
   - 예: *"첨부한 `GDD.md`와 `js/data.js`를 보고 3분 이후 난이도를 15% 높이고 스마트 레이저 연쇄 수를 상향해 줘."*
2. **신규 기능 기획 및 작업 인계 (`TODO.md` + `js/game.js`):**
   - `TODO.md`에 현재 구현 완료된 스펙과 다음 업데이트 후보(신규 슈트 선택, 궁극기, 스테이지 2, 도감 등) 및 수정 대상 파일이 정리되어 있습니다.
3. **그래픽 연출 튜닝 (`js/renderer.js`) / 사운드 튜닝 (`js/audio.js`):**
   - 각각 렌더링과 Web Audio 합성만 전담하므로 게임 로직을 망가뜨리지 않고 독립적으로 개선할 수 있습니다.
