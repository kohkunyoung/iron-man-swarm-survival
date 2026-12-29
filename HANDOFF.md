# 로스터 리프트 인수인계

## 현재 최신 상태

**v7.4.0** · 직전 기준은 `6b61a98`다. 7개국과 파일럿 2명, 보스 16종, WebP 38개와 타이틀 PNG 1개를 사용한다. [README.md](README.md)에 실행법, [GDD.md](GDD.md)에 패턴과 수치, [TODO.md](TODO.md)에 검증 절차를 기록했다.

**사용자 작업 우선순위**는 키자루와 미국 전장이다. 다음 변경도 이 조합을 먼저 구현하고 확인한다. 다른 파일럿과 국가로의 확장은 별도 요청에 맞춘다. 기존 저장의 캐릭터와 첫 출격 국가 선택은 보존한다.

## [Codex] v7.4.0 미국 연출과 공통 영문 UI

- 미국에서만 `s.sector.title`, `s.wreck`, `depart`를 사용한다. `s.wreck.age`는 슬로 모션과 독립적인 연출 시간이다. 전투 시계는 감속하고 회수·스킬 시간은 기존 전투 시간을 따른다. `Arsenal.fly`는 격파 중 새 자동 사격 없이 이미 발사한 탄만 갱신한다. 최종전은 이탈 없이 정산한다.
- `js/synthesis.js`를 audio 앞에, `js/us-scenes.js`를 renderer 앞에 추가했다. `Synthesis.title(ctx)`와 `Synthesis.defeat(ctx,id)`는 로컬 합성 버퍼를 반환한다. `Audio.defeat(id,offset)`은 일시정지 후 재생 위치를 복원한다. `USScenes`는 타이틀·연쇄 폭발·이탈을 그린다.
- DOM 50개, 스크립트 14개다. `title-volume`과 `music-level`은 같은 저장 필드 `music`에 연결했다. 저장 키와 스키마는 동일하다. 공통 영문 화면과 표시 문자열 외에 다른 국가의 진행, 전투 규칙과 원화는 변경하지 않았다.
- **키자루의 새 궁극기 동작은 승인 대기 중이다.** 4컷 콘셉트아트만 별도 전달했다. 승인 전에는 기존 3초 250발 로직을 유지한다.

## [Codex] v7.3.0 미국 전장과 F-47 진입

- `Data.CHAPTERS[1].sectors`와 `bosses`의 순서는 에이브럼스, 포드, B-21, F-47이다. 나머지 6개국의 보스 인덱스와 편대 시드는 유지했다. 마지막 보스는 `bosses.at(-1)`로 찾는다. `Campaign.stepOf`는 국가 진행 단계, `s.encounter`는 해당 국가 안의 순번이다. 미국은 내구도를 `STEP_HP` 두 칸에서 4개 값으로 계산한다.
- `js/campaign.js`의 미국 편대, 부위 배치, 사출과 돌진은 `s.sector`, `e.model`, `b.def.pattern`으로 구분한다. 전장 이미지는 `s.sector?.art`를 우선한다. 비행 중인 보스의 폭과 장착 위치는 `locateUSA`에서 계산한다. 그림에 맞춘 부위 비율은 `mounts`를 참조한다.
- `js/stages.js` 뒤에 `js/entrance.js`를 로드한다. `IronGame.Entrance.draw(g,s)`는 `flyby`에서 기존 전투 캔버스를 사용한다. `Data.FLYBY_DURATION`은 7.2초다. 키자루 표정은 `kizaruReaction` 3열, 그림자는 `usa_f47`의 알파 채널을 캐시한다. `Samples.flyby`는 로컬 MP3다. `Audio.flyby(s.clock)`와 `stopFlyby()`가 일시정지 및 재개에 맞춰 엔진음과 배경 음악을 제어한다.
- DOM 49개 및 `ironman_swarm_save_v1` 저장 계약은 그대로다. 기존 `cutIns`가 보스 연출에도 적용된다. 공개 실물 정보가 제한된 F-47은 승인한 게임 시안에 기반한다.

## 이전 인계 요약

- v7.2.0 `c405e54` ([Antigravity]) 7개국 첫 출격 선택과 14종 보스, 국가별 기습 추가.
- v7.1.0 `dceb70b` (`[Antigravity]`): 상점 강화·아이언맨·회전 배리어(`S`) 삭제 및 전장 좌우 전체 폭(`100vw`) 반응형 확장.
- v7.0.0 `3ae3736` (`[Codex]`): 픽셀 원화와 캡슐 드롭 기반 아케이드 종스크롤 슈팅으로 전면 개편.
