# 로스터 리프트 v9.6.0 점검표

## 자동 검사 범위

- [x] 버지니아의 발사 전 경보 19회와 정지·격침 시 중단, 잠항·낙하·착탄·잔향 순서, 시연에서 경보와 폭발을 재생하고 다음 구간으로 이동하는 동작을 검사한다.
- [x] 내장 Russo One과 Rajdhani 로딩, 320·390·430px 폭에서의 하단 조작 배치를 검사한다.
- [x] 소스 ZIP 링크와 모바일 터치 높이, 편집판의 갱신 검사 생략·별도 저장·출격, 다운로드판의 갱신 전후 링크 표시를 검사한다.
- [x] 순차 스크립트 26개와 DOM 80개, 파일 무결성, 로컬 리소스, 기존 저장 기록 호환을 검증한다.
- [x] 잠긴 파일럿 4명과 국가 42개에 자물쇠와 SOON을 표시한다. 키보드, 검색, 시연, 이전 저장값으로 우회할 수 없음을 확인한다.
- [x] 타이틀 네 장의 교체, 병과별 세 장소와 네 날씨 조합, 보스 여덟 기의 소개·공격·퇴장, 로터 접촉 시 구조물의 파손 시각을 점검한다.
- [x] 키자루 P6~P10의 첫 접촉 피해와 강화 상한, 편대전 2회 보급과 SP 150 상한, 야타의 거울 연쇄·무적·복귀 및 팔척경곡옥 250발의 피해를 확인한다.
- [x] 추락과 하강 도중 입력 잠금, 복귀 후 3초 보호막, 예비기 소진과 이어하기, 포드 함재기 이륙 전후 판정을 확인한다.
- [x] Q·W·E·Ult 명중 여부에 따른 효과음과 SP 비용, 주포 강화와 유도, 부호 없는 피해 합계와 치명타, 직접 타격 보급 횟수와 최대 화력 시 SP 지급을 검증한다.
- [x] 미국 일반 캠페인과 시연, 모바일 동시 터치, 배속, 일시정지 및 결과 기록을 확인한다.
- [x] 폴더판과 단일 HTML에서 손상 파일 거부, 전투·검색 중 갱신 보류, 오프라인 재시작과 연속 갱신을 검사한다.

## 재현 명령

저장소 루트에서 실행한다. 게임 실행에는 Node와 Python이 필요 없다. 브라우저 검사에서만 Python Playwright와 해당 엔진을 사용한다.

```sh
python3 tools/release.py --check --out dist
python3 -B tests/portable.py firefox "" index.html dist/Roster-Rift.html
python3 -B tests/portable.py webkit "" index.html dist/Roster-Rift.html
node .agents/skills/swarm-collab/scripts/verify.js
node --test tests/rules.test.js
node tests/ratings.js
python3 -B tests/browser_smoke.py --engine chromium --campaign
python3 -B tests/browser_smoke.py --engine firefox --campaign
python3 -B tests/browser_smoke.py --engine webkit --campaign
```

시스템 브라우저는 --executable 옵션으로 지정한다. --campaign은 미국의 12개 배경과 8개 보스, 키자루 자동 조작을 추가로 검사한다.

## 실기 확인 권장

- [ ] iPhone과 Android에서 긴 화면·홈 인디케이터·주소 표시줄 높이가 바뀌어도 한 손으로 이동하면서 왼손으로 기술을 누를 수 있는지 확인한다.
- [ ] 저사양 기기에서 국기를 연속 스와이프하고 국가 검색 직후 바로 출격해 지구본과 전장이 부드럽게 이어지는지 확인한다.
- [ ] 스피커와 이어폰에서 전장 및 보스 BGM 전환, 명중음과 경보음의 상대 음량을 확인한다. 장시간 반복 플레이 시 발열과 배터리 사용량을 관찰한다.
- [ ] 스마트폰 내장 스피커에서 버지니아 경보와 전투음의 상대 음량을 확인한다.
- [ ] 미국 버지니아 제한 시간과 P·SP 수급, 키자루 화력 상향에 따른 보스전 길이를 실기에서 점검한다.
