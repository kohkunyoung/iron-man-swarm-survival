# ROSTER RIFT · Endless Flight

한 번 출격해 얼마나 오래 버티고 얼마나 높은 배율을 유지할 수 있을까요? 활주로에서 시작해 해상과 밤하늘, 저궤도를 지나 새벽으로 돌아오는 종스크롤 슈팅 게임입니다. v12.0.1은 전투 중 임무 선택이나 대화 없이 이어집니다.

[바로 플레이](https://roster-rift.geonyeonggo6.chatgpt.site/) · [전체 소스 내려받기](https://codeload.github.com/kohkunyoung/iron-man-swarm-survival/zip/refs/heads/main)

## 시작하기

- **START**로 키자루가 곧바로 출격합니다. 자동 사격하며, 화면을 드래그한 만큼 이동합니다. 키보드에서는 방향키로 움직이고 Shift로 정밀 이동합니다. Esc로 일시정지하거나 복귀합니다.
- **STANDARD · OVERLOAD · APOCALYPSE**는 차례로 적 기동과 공격 간격, 보급 간격, 편대와 반격 조합이 더 까다로워집니다. **HI-SCORE**에서 현재 난이도의 상위 다섯 기록을 확인하세요. 기록은 이 기기와 브라우저에 저장됩니다.
- **BOSS DRILL**에서는 원하는 보스 한 기와 싸울 수 있습니다. SP 150으로 시작하며 연습 기록은 순위에 올라가지 않습니다.
- **설정**에서 음악, 효과음, 스킬 불투명도, 전체 연출, 효과 간소화를 조정할 수 있습니다. 첫 터치 또는 출격 후 사운드가 활성화됩니다.

세로로 플레이하면 전장이 좌우 끝까지 이어집니다. 왼쪽 아래의 네 버튼은 차례로 손끝 광선, 검과 참격, 거울 사이를 반사하는 빛, 교차한 두 팔에서 쏘는 광탄을 그렸습니다. 오른쪽 아래 숫자는 SP 비용이며 궁극기를 사용하면 남은 대기 시간으로 바뀝니다.

## 전투 요령

빨간 탄의 흰 중심을 봐 주세요. 몸 중앙만 피격되므로 외곽을 스치면 점수와 SP를 얻습니다. 3.25초 안에 적 격추, 무장 파괴, 스치기를 이어 가면 다섯 번마다 배율이 오릅니다. 최대 8배입니다. 보스 등장과 격추 연출 중에는 연속 판정 시간이 흐르지 않습니다.

| 조작 | 비용 | 쓰임새 |
| --- | --- | --- |
| Q | 10 SP | 검지 레이저와 전방 폭발. W로 탄을 베면 다음 Q의 기본 피해가 1.5배가 됩니다. |
| W | 20 SP | 오른쪽에서 왼쪽으로 검을 휘둘러 지나간 자리에 들어온 일반 탄도 지웁니다. 미사일과 기뢰는 피하세요. |
| E | 30 SP | 무적으로 여러 적을 돌파하거나 단일 표적을 반복해서 때린 뒤 원래 자리로 돌아옵니다. |
| ULT · R · Space | 40 SP | 무적으로 광탄 250발을 발사합니다. 11초의 재사용 시간이 있으며 무장을 파괴할 때마다 1초씩 줄어듭니다. |

**P**는 화력을 한 단계 올립니다. 5줄까지 늘어나고 10단계에서 첫 대상에 멈추는 유도 광선으로 바뀝니다. **SP**는 10씩 최대 150까지 찹니다. 잔기는 세 개입니다. 피격 후 살아남으면 화력 한 단계를 잃고 80 SP를 더 받습니다. 복귀 후 3초간 깜박이는 동안은 무적입니다. 보스 여섯 대마다 잔기를 하나 돌려받습니다.

열여덟 번째 보스를 격파하면 보너스를 받고 같은 전장에서 다음 바퀴가 이어집니다. 피격 없이 보스를 잡거나 빨리 끝낼수록 더 많은 점수를 얻습니다. 잔기가 다 떨어지거나 일시정지에서 **END RUN**을 누르면 결과가 확정됩니다. **RETRY**는 새 판을 시작합니다.

## 오프라인과 수정

플레이 ZIP을 풀고 `Roster-Rift.html`을 브라우저로 여세요. 소스 ZIP은 전체를 풀고 `index.html`을 열면 됩니다. 별도 설치나 게임 실행용 서버가 필요 없습니다.

- 파일판은 연결 시 GitHub의 `main/release.json`에서 변경 파일을 확인합니다. 시작, 온라인 복귀, 탭 복귀 및 60초 주기로 점검합니다. 형식과 해시, 시작 화면을 확인한 뒤 메뉴에서만 새 버전을 적용합니다. 업데이트는 브라우저에 저장됩니다. 원본 HTML과 ZIP은 바뀌지 않습니다.
- 파일 접근이나 브라우저 저장소가 제한된 환경에서는 저장이나 업데이트가 동작하지 않을 수 있습니다. 같은 경로와 브라우저를 유지하세요. 공개판은 새 배포를 확인하고 메뉴에서 새로고침합니다.
- 친구와 수정할 때는 **Settings → Download source**에서 소스를 받은 뒤 `edit.html`을 여세요. 자동 업데이트가 꺼지며 기록도 별도 저장합니다. 공유할 때는 폴더 전체를 압축하세요.
- 기존 `ironman_swarm_save_v1`의 재화, 설정, 기록과 과거 진행 데이터는 보존됩니다. 새 기록 경쟁은 영구 강화나 이어하기 없이 시작합니다.

## 제작과 확인

[규칙과 확장 경로](GDD.md) · [검수 현황](TODO.md) · [개발 인계](HANDOFF.md) · [예비 기체 자료](docs/PROJECTS.md)

```sh
node --test tests/rules.test.js
node .agents/skills/swarm-collab/scripts/verify.js
python3 tests/browser_smoke.py --full 0 1 2 --drills
python3 tests/browser_smoke.py --engine firefox --file
python3 tests/portable.py firefox '' index.html
```

검사 도구는 Node.js, Python과 Playwright를 사용합니다. 한글을 바꿨다면 fontTools와 Noto Sans CJK KR Bold가 있는 환경에서 `python3 tools/hangul.py --refresh`를 실행하세요. 배포할 때는 HTML의 버전과 리소스 쿼리 및 `js/data.js` 버전을 맞추고 `python3 tools/release.py --out dist`로 해시와 단일 파일판을 만든 뒤 검증합니다.

Russo One, Rajdhani, Noto Sans CJK KR 기반 Rift Hangul과 SIL OFL 고지는 [fonts/arcade.css](fonts/arcade.css)에 있습니다. 기존 미국 국가 연주는 [1918년판 악보](https://imslp.org/wiki/Special:ReverseLookup/54846)를 바탕으로 제작한 [동봉 음원](tools/anthem.py)을 사용합니다. 모든 플레이용 그림과 소리는 로컬 자산입니다.
