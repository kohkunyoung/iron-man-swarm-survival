# ROSTER RIFT · 게임 규칙 v9.6.29

## 소스 다운로드와 로컬 수정

PILOT SELECT의 DOWNLOAD SOURCE ZIP은 사용자 입력 시 GitHub main의 최신 전체 소스 ZIP을 요청한다. 게임 진행에는 연결이 필요 없다. 소스에 포함된 edit.html은 index.html?edit=1로 진입한다. 이 실행 경로에서만 다운로드판·웹판 모두 갱신 검사를 건너뛰며 로컬 기록은 별도 키에 저장한다. 로컬 수정은 일반 출격 잠금과 전투 규칙을 바꾸지 않는다.

## 현재 공개 범위

키자루와 미국만 출격할 수 있다. 다른 파일럿·국가의 데이터와 기록은 보존한다. 아래 다른 캐릭터와 국가의 사양은 잠금 전 자료다. 로비는 자물쇠와 SOON을 표시하며 일반 출격과 시연을 모두 막는다.

타이틀은 선택 화면에서 8초마다 네 장을 순환한다. 연출 줄이기에서는 대기 중 순환을 멈춘다. 일반 출격과 재시도는 장소를 3주기, 날씨를 4주기로 이동하며 총 12회 후 같은 조합이 돌아온다. 날씨 순서는 낮·비·눈·밤이며 병과마다 한 칸씩 앞선다. 궤도 전장의 비와 눈은 유성우와 얼음 결정으로 표현한다. 시연과 이어하기는 순번을 소모하지 않는다.

| 병과 | 기본 | 두 번째 | 세 번째 |
|---|---|---|---|
| ARMY | Nevada Base | Arizona Canyon | Alaska Airfield |
| NAVY | Pacific Harbor | Pearl Harbor | Puget Sound |
| AIR FORCE | Above the Clouds | Colorado Rockies | Manhattan |
| FINAL | Stratosphere | Polar Orbit | Lunar Gateway |

미국 보스 9기의 원화와 32×32 피격 윤곽을 갱신했다. 아파치가 등장할 때 회전날이 오른쪽 구조물을 먼저 꺾고 이어서 왼쪽을 꺾는다. 전장별로 네바다 기지의 조명탑과 레이더탑, 애리조나 협곡의 통신 중계탑과 레이더 돔, 알래스카 비행장의 기상 관측탑과 감시탑이 등장한다. 철탑이 휘면서 절단면에 불꽃이 튀고 분리된 윗부분이 회전하며 떨어진다. 접촉 0.62초 후 지면에 부딪혀 한 번 튕긴다. 협곡에서는 붉은 먼지와 돔 파편이, 설원에서는 눈발과 얼음 조각이 튄다. 잔해는 교전 중에도 지형과 함께 아래로 흘러가며 플레이어에게 피해를 주지 않는다.

## 한 번의 출격

작품 표식과 능력치가 보이는 파일럿 카드 → 지구본과 국기, 별점이 보이는 국가 선택 → 선택한 임무의 전장 네 곳 → 결과 순서로 진행한다. 게임의 모든 메뉴와 안내는 미국 영어다. 다른 국가로 자동 이동하지 않는다. 로비에는 보스 수와 정체를 공개하지 않는다.

**지구본**은 43개 임무를 각각 북위·동경 기준 좌표에 연결한다. 음수는 남위와 서경이다. 위치는 지역 대표점이고 유럽연합은 브뤼셀을 쓴다. 실제 전투 지점이나 영유권을 나타내지 않는다. 국기 탭, 스와이프, 좌우 버튼, 키보드, 휠, 국가 검색이 동일한 선택 상태를 변경한다. 이동 도중 재선택하면 현재 각도부터 다시 계산한다. 경도 차를 −180° 이상 180° 미만으로 맞추어 날짜변경선에서도 가까운 방향으로 돈다.

- 첫 실행 시 SYSTEM START를 표시한다. 스크립트 오류나 30초 지연 시 Retry로 페이지를 다시 읽을 수 있다.
- 출격·재시도·개발자 모드 시작 시 선택한 전장과 날씨를 보여 준다. 진행률은 전장, 비행 원화, 기본 효과, 기술, 적 축소 시트 등 필요한 묶음의 디코딩 완료 비율이다. 해군은 수면과 항구 이음새, 보스부터 시작할 때는 해당 원화도 기다린다. 축소 시트 오류 시 개별 원화로 대체한다.
- 로딩 중 이동·시간·출격 순환·업데이트 적용을 멈춘다. 15초 안에 준비되지 않거나 이미지 오류가 나면 Retry로 같은 조건에서 재시도할 수 있다. Main menu 또는 Esc로 취소한다. 문서가 보이고 첫 전투 프레임을 그린 뒤에만 일반 출격 순번을 올린다.
- 임무 선택 때 캐릭터의 비행 시트와 선택한 지형을 미리 읽는다. 국기를 넘겨도 비행 시트를 유지하고 전투용 동작과 이펙트 시트는 출격 시 읽는다.
- `Globe.sites`에 대표점을 두고 Natural Earth 지형을 가공한 2048×1024 텍스처를 구체에 정사 투영한다. 로컬 파일에서도 픽셀에 접근하도록 이미지 데이터를 `js/globe.js`에 내장한다.
- `min(980, 460 + 3 × hypot(경도 차, 위도 차))` 밀리초 동안 회전과 확대를 잇는다. 회전 중 264px, 도착 시 512px 지구를 760×608 캔버스에 합성한다. 구체 양쪽의 위도와 경도 차를 한 번에 계산한다. 회전 중 여러 프레임에 걸쳐 도착 화면을 미리 그리고 목적지가 바뀌면 이전 지형의 색상 데이터를 다시 채운다. 지평선 뒤에 있는 표식은 숨긴다. 목적지에 도달하면 표식과 3자 코드가 고정되고 그리기를 멈춘다.
- 운영체제의 동작 줄이기가 켜져 있으면 최종 위치로 바로 간다. 애니메이션 완료를 기다리지 않고 출격할 수 있다. 잠긴 임무를 살펴봐도 저장된 출격지는 미국으로 유지된다.

## 시간과 조작

게임 좌표의 기준 폭과 높이는 420×740이다. 세로 화면 비율과 터치 입력을 반영하며 전투는 1/120초 단위로 진행한다. 표에 적은 초는 배속 적용 후의 게임 시간이다. 일반 속도는 1·1.25·1.5·2배이고 시연은 1·2·4·6배다. 주포는 자동이다. 전장 터치는 이동량의 1.15배를 반영한다. 이동 포인터와 왼쪽 아래 기술 입력은 동시에 사용할 수 있다. 방향키, Shift 정밀 이동, Esc 일시정지, Space 궁극기를 지원한다.

- 시작 자원은 예비기 3개와 현재 캐릭터, 파워 1, SP 0이다. 왼쪽 위 빨간 하트는 예비기 수를 나타낸다. 피격 시 오른쪽부터 한 칸씩 비고, 이어하기와 재시도 시 세 칸이 채워진다. 개발자 모드에서는 같은 자리에 INVULN을 표시한다. 피격 반경 5.5px, 그레이즈 기준 24px이며 중심점은 그리지 않는다. 적의 위험 표시는 마젠타색 외곽과 밝은 중심으로 가장 앞에 그린다.
- 피격 시 186px 이내의 적탄이 사라지고 파워가 한 단계 감소한다. 키자루는 비명과 함께 0.84초 동안 추락한다. 예비기를 하나 소모한 뒤 SP를 80 추가하고 0.58초 동안 하늘에서 내려온다. 추락과 하강 동안 전투를 멈춘다. 조작 재개 시점부터 3초간 무적이며 몸이 금빛으로 초당 2회, 마지막 1초는 초당 2.8회 깜박인다. 모션 감소 시 밝은 색을 유지한다. 예비기가 0일 때 맞으면 추락이 끝난 뒤 결과를 표시한다.
- 일반 패배 후 `Continue`는 예비기 3개, SP 80 추가, 3초 무적과 화면 탄막 소거를 제공한다. 임무, 전투 진행과 피격 뒤의 파워가 유지된다. 핵폭발 결말에서는 재개할 수 없다.
- 시간 기록은 `s.elapsed`를 쓴다. 전투, 등장·격파·이동은 포함하고 일시정지와 최종 정산 대기는 제외한다. 승리 시 국가 코드·파일럿 ID·모드 이름 조합별 최단 시간을 `clearTimes`에 저장한다. 이어하기도 별도 횟수로 표시한다. 점수, 경험치, 레벨, 골드, 봄, 상점, 도감은 없다.

## 보급과 공격

주황색 P와 청록색 SP만 떨어진다. 10.5초 동안 튕기는 아이템을 직접 받는다. 미국에서는 중간보스 전후 각 편대전의 보급 대상 격파 시 P는 1초, SP는 3초 이후부터 첫 보상을 지급한다. 두 번째는 양쪽 모두 8초 이후 가능하다. 전장 진입 시 종류별로 독립적으로 추가 한 개를 추첨하며, 당첨된 편대전에서 14초 이후 앞선 두 보상을 지급한 다음 조건을 충족하면 추가 지급한다. 중간보스 격파와 구간 보스의 무장 두 번째 파괴도 각각 SP 한 개를 준다. 최대 파워에서는 편대전의 P가 나오지 않는다. SP는 한 개당 10이며 부활을 포함한 누적 상한은 150이다.

| 전투 모드 | 공통 적탄 속도 배율 | 일반 적 내구도 배율 | 미국 보스 체력 (Standard 대비) | 미국 추가 보급 확률 | 버지니아 발사 제한 |
|---|---:|---:|---:|---:|---:|
| Standard | 1 | 1.15 | 1배 | 82% | 60초 |
| Overload | 1.16 | 1.5 | 1.5배 | 59% | 60초 |
| Apocalypse | 1.31 | 2 | 2배 | 40% | 60초 |

미국 일반 출격에서는 중간보스와 구간 보스 총 9기의 Standard 본체 체력에 모드별 보스 배율을 한 번 적용한다. Standard 체력은 `round(def.hp × 1.15)`다. 파괴 가능한 장비는 조정된 본체 체력에 비례한다. Standard 본체 체력을 낮은 순으로 나열하면 아파치 66,700 → 버지니아 92,000 → FQ-44 퓨리 108,100 → 에이브람스 126,500 → 랩터 143,750 → 포드 166,750 → B-21 195,500 → F-47 235,750 → 에어포스 원 281,750이다. 전장별 등장 순서는 유지한다. F-47 본체는 순서대로 235,750 / 353,625 / 471,500이다. 에어포스 원은 281,750 / 422,625 / 563,500이다. 개발자 모드와 다른 국가의 보스는 기존 일반 적 내구도 배율을 그대로 사용한다.

잠금 상태인 다른 국가에서는 모드 기본 보급 확률이 64%, 41%, 22%이며 별이 한 단계 낮아질 때마다 4.5%p 증가한다. 공통 적탄 속도에는 `0.78 + 0.07 × 별점`을 곱하고 보스 교전에는 1.16배를 추가한다. 국제 임무 공통 보스는 `t = 별점 − 1`일 때 기본 속도 `169 + 17t + 6 × 전장 인덱스`를 쓴다. 코어 노출 시 24가 더해진다. 기본 사격 간격은 `1.8 − 0.09t`초이며 중간보스는 0.19초 추가, 노출 후 0.17초 단축한다. 공격에 따라 추가 보정이 있다. 일반 보스 발사 대기에는 0.88배, 보스의 기본 경고 시간에는 0.74배를 적용한다. 은신·광분 등은 자체 연출 시간을 쓴다. `tests/ratings.js`로 같은 무기를 비교하면 4성 277.89px/s·1.346초, 4.5성 297.86px/s·1.307초, 5성 318.52px/s·1.267초다.

`Tactics.strike`에서 공격마다 기본 12% 확률로 2배 치명타를 굴린다. 추첨 상태는 적 편대 생성 난수와 분리한다. 즉사, 장비 파괴로 인한 연동 피해와 시연 종료는 `hit`을 직접 사용한다. 보스는 실제 명중 위치에서 불꽃과 점멸을 보인다. 과잉 피해와 장갑 전환으로 막힌 양을 제외해 약 0.3초 단위의 누적 피해와 타수를 표시한다. 치명타는 전용 배지, 음색과 글자로 구별한다.

## 파일럿

타이틀 중앙에 키자루, 양쪽에 아카이누와 아오키지를 그린 원화를 배치한다. 세 대장 카드는 상반신 구도로 맞춘다. 카드 왼쪽 위 표식은 작품명으로 선택하며 원피스 4명은 모두 밀짚모자 해골을 쓴다. 미국 F-47 등장 시 키자루의 반응 컷은 전장 가로폭을 채운다.

선택창에는 기존 다섯 명 뒤에 아카이누(Akainu, Sakazuki, Magma)와 아오키지(Aokiji, Kuzan, Ice)가 차례로 나온다. 두 카드는 One Piece 표식, 초상화, 속성 문양과 자물쇠를 표시한다. 전투용 능력치와 기술을 갖지 않으며 이전 저장값으로도 출격 또는 시연할 수 없다.

일반 주포의 단계별 총 피해 배수는 1.3, 2.45, 3.85, 5.4, 6.5다. 카드의 Power는 1단계 일제 사격의 반올림 값이고 Rate는 기본 초당 발사 횟수다. 파일럿별 최고 단계에서 유도 공격으로 바뀐다. 키자루는 P10, 기존 잠긴 전투 파일럿은 P6이다. 유도 공격의 개별 발사체는 첫 피격 대상에서 멈춘다. P6 진입 시 일반 적의 남은 체력 비율을 유지하면서 장갑을 한 번만 강화한다. 미국 키자루의 P6~P10 기준 내구도는 일반기 1,750, 중형 3,420, 포대 2,130, 열차 2,510, 함포 2,440이다. 이외의 기존 기준은 각각 610, 1,350, 805, 950, 930이다. 전투 모드 배율을 적용하며 보급기와 보스는 제외한다.

| 파일럿 | 기본 피해 | 간격 | 최대 단계 전 | HOMING 한 번의 기본 피해 |
|---|---:|---:|---|---|
| 키자루 | 75 | 0.125초 | P1~5는 1~5줄, P6~9는 강화된 5줄 | P10 단일 유도 광선 900 |
| 고죠 | 70 | 0.165초 | 굵어지는 청·적 주포 | 유도탄 5×126 |
| 샹크스 | 88 | 0.195초 | 좌우를 번갈아 베는 관통 검기 | 추적 검격 2×343.2 |
| 짱구 | 38 | 0.1초 | 1~5색 크레용 연사 | 추적탄 5×69.16 |
| 도라에몽 | 69 | 0.17초 | 압축 공기와 주변 피해 | 압축탄 3×200.1 |

Q 10 SP, W 20 SP, 궁극기 40 SP가 공통이다. 키자루와 고죠의 E는 30 SP이고 R 또는 Space가 궁극기다. 다른 파일럿은 화면의 Ult 또는 E로 궁극기를 쓴다. 같은 기술이 진행 중이거나 무라사키를 충전하거나 궁극기를 쓰는 동안에는 해당 제약에 따라 새 기술이 잠긴다. 궁극기 시작과 종료 시 적탄을 지우고 시전 시간보다 0.35초 더 길게 무적을 준다. 기술에 음성 대사를 사용하지 않는다.

### 키자루

하단의 주황 화력 10칸과 청록 SP 15칸은 독립적으로 채워진다. SP 한 칸은 10이며 사용 즉시 차감한다.

미국 키자루의 평행탄은 오른손 검지에서 빛을 모아 전방으로 갈라진다. P4~9의 바깥 두 줄은 어깨에서 출발한다. 유도 광선은 비행 원화의 검지 끝에서 시작해 첫 표적에서 멈추며, 발뒤꿈치에서는 짧은 금빛 입자가 흩어진다.

주포 1단계는 75 × 1.3으로 97.5이며 카드에 98로 표시한다. P6~9에서는 평행 관통탄 다섯 줄의 합계가 각각 7.5, 8.5, 9.5, 10.5배가 된다. 각 줄의 반경은 P5의 4px에서 단계당 0.33px씩 늘어난다. P10에서만 폭 23px의 12배 유도 광선이 나온다. 피격으로 P9가 되면 유도와 지속음이 멈춘다. 치명타 없이 초당 8회 모두 명중하면 각각 4,500, 5,100, 5,700, 6,300, 7,200 피해다. 명중 피해 합계는 부호를 빼고 표시한다.

미국 보스 직접 명중은 본체 최대 체력에 대한 실제 피해량을 누적한다. 장비 명중을 포함하며 파손에 따른 본체 추가 피해와 초과 피해는 제외한다. 첫 보급 기준은 15~22%다. 중간보스는 55~64%에 한 번 더, 주력 보스는 42~51%, 73~82%에 두 번 더 지급한다. 첫 보급은 P 48%, SP 52%이고 이후 번갈아 지급한다. 최대 강화 상태에서는 SP로 대체한다. 시연·최종 격파 타격에는 추가 보급이 없다. 기존 부위 파괴와 중간보스 격파 보급은 유지한다.

- Q는 등을 보인 채 오른손 검지에서 0.27초에 레이저 440, 0.34초에 반경 `min(202, 화면 폭 × 0.39)`의 폭발 1,100을 준다. 손끝 좌표는 시전 원화와 공유한다. 착탄점에 금빛 반구가 솟아오르고 밑면에서 타원형 충격파가 퍼진다. 연출은 0.74초 동안 유지되며 피해는 기존처럼 전 방향에 한 번만 적용한다.
- W는 오른쪽에서 왼쪽으로 쓸며 포착한 일반 적을 즉사시킨다. 보스 본체 2,300, 장비 680으로 각각 한 번 판정한다.
- E 야타의 거울은 화면에 공격 가능한 적이 있고 다른 기술이 진행 중이지 않을 때 발동한다. 0.1초 준비 후 0.96초 동안 기본 6회, 타격당 기본 피해 930을 준다. 발동 시 표적 수가 6을 넘으면 그 수만큼 균등한 간격으로 타격한다. 발동 시점에 있던 적부터 한 기씩 방문하고 생존자가 있으면 남은 횟수를 이어간다. 보스는 코어 한 곳만 센다. 같은 표적을 연속 공격할 때마다 다른 방향으로 튕긴 뒤 재진입한다. 반사점에서는 피해를 주지 않는다. 표적이 모두 사라지거나 타격이 끝나면 0.3초간 원위치로 돌아온다. 빛으로 변해 있는 동안 무적이며 다른 공격과 이동을 막는다.
- Ult 팔척경곡옥은 3초간 상승·회전·교차·후면 사격·복귀를 잇는다. 1.04초부터 0.031초마다 5발씩 50번, 총 250발을 양손에서 발사한다. 시전 즉시 기존 평행탄과 유도 광선을 없애며 P1~10 전 단계에서 3초 동안 주포와 그 발사음을 멈춘다. 시작 광역 피해는 1,800이다. 각 광탄은 100 피해를 주며 반경 54px 안의 인접 일반 적에게 55%의 피해를 준다. 착탄 지점에 황금 반구가 생긴다.

### 고죠 사토루

- 무하한은 반경 116px 안의 적탄을 최대 40% 늦춘다. 느려지는 탄 주위의 청록 테두리와 원호로 범위를 보여 준다. 광선과 지면 폭발은 예고된 시간을 유지한다.
- Q 혁은 0.16초 뒤 발사하는 전방 관통 구체다. 직접 피해 1,190과 넉백을 준다. W 창은 전방의 일반 적을 끌어당기고 0.23초부터 0.2초 간격으로 175씩 12회 피해를 준다. 보스는 위치를 유지한다.
- E 허식 무라사키는 2초 동안 이동을 차단한다. 충전 중 피격되면 취소되며 발사 프레임부터 움직일 수 있다. 폭 `min(132, 화면 폭 × 0.29)`의 전방 직선에 22,000의 기본 피해를 준다. 날개에만 닿아도 본체에 한 번 들어간다.
- R 무량공처는 4초간 도약·수인·섬광·공간 전개·복귀를 잇는다. 적 이동과 공격은 23% 속도로 흐른다. 은신·잠항 중인 대상을 불러내고 1.82초부터 0.365초 간격으로 3,200과 960씩 5회, 총 8,000의 기본 피해를 준다. 종료 후 3초간 적과 적탄·공격·위험 예고·편대 진행·접촉 피해를 멈춘다. 플레이어는 이때 E를 충전할 수 있다.

### 샹크스

Q 카무사리는 0.26초에 전방 폭 최대 210px의 적탄을 베고 1,740 피해를 준다. W 패왕색 패기는 0.24초에 적탄을 지우고 전장 전체에 1,040 피해를 주며 일반 적을 1.65초 기절시킨다. 잔여 효과가 끝나는 4.5초까지 치명타 확률은 36%다. 궁극기는 3.2초 동안 그리폰이 솟고 0.76·1.19·1.58초에 2,160씩, 2.17초에 5,200 피해를 준다.

### 짱구

Q 크레용 로켓은 0.34초부터 0.116초 간격으로 650 피해의 유도탄 3발을 발사한다. W 별 방패는 5초 동안 반경 59px의 궤도를 도는 별 네 개가 적탄을 막고 0.16초마다 접촉 범위에 189 피해를 준다. 3.2초 궁극기 액션 빔은 0.87초부터 0.11초마다 728씩 16회 타격한다. 전방 무지개 빔의 폭은 화면의 76%다.

### 도라에몽

Q 공기포는 0.29초에 오른손에서 1,850 피해의 관통 압축탄을 발사한다. 비행 중인 일반 적을 밀어낸다. W 어디로든 문은 4.2초 동안 캐릭터 앞 입구와 반대편 위쪽 출구를 연결한다. 열린 입구를 지나는 적탄을 흡수하고 한 판정에 최대 3개의 유도탄을 460 피해로 돌려보낸다. 3.2초 궁극기는 문 세 개에서 교대로 15번 발사해 전장 전체에 684씩 14회, 마지막 2,030의 기본 피해를 준다.

## 임무 진행과 조우

| 전장 | 일반 편대 총 시간 | 중간보스 전 / 후 | 미국 등장 길이 중간 / 구간 | 그 외 등장 길이 중간 / 구간 |
|---|---:|---:|---:|---:|
| ARMY | 44초 | 22 / 22 | 3.2 / 3.2 | 2.6 / 3.15 |
| NAVY | 44초 | 21 / 23 | 3.65 / 4 | 3.05 / 3.7 |
| AIR FORCE | 40초 | 20 / 20 | 2.9 / 5.5 | 2.68 / 3.28 |
| FINAL | 38초 | 18.5 / 19.5 | 3.2 / 7.2 | 3 / 4.15 |

표의 길이는 초 단위다. 일반 편대전 166초에 보스 소개와 교전, 격파와 이동 시간이 더해진다. 국가별 전장 네 곳에 중간보스와 구간 보스가 한 기씩 등장한다. 전장 시작 시 중앙에 영문 병과가 표시된다. 등장 연출 중에는 무적이고 기술 발동이 제한된다. 시네마틱을 끄면 긴 등장을 줄이고 구간 보스에게는 2.2초 경고를 적용한다.

- 미국 일반전의 항공 출격 38회 중 ARMY 7회 중 5회, AIR FORCE 15회 중 11회, FINAL 14회 중 12회는 개별 비행이다. 이 세 전장은 중간보스 전후에 일반 편대를 한 번씩 유지한다. 나이트호크 2개 조와 NAVY 지원기 2개 조는 편대를 유지한다.
- 개별 비행은 횡단, 되돌아오기, S자 선회, 반대편으로 꺾기, 중앙으로 완만하게 접근, 뒤늦은 급선회 중 같은 출격 안에서 서로 다른 경로를 고른다. 일반 플레이는 시차·속도·좌우 폭·사격 시점이 달라진다. 개발자 모드에서는 같은 경로를 다시 볼 수 있다. A-10의 3연발은 기수 방향을 따른다. 전멸 보상은 출격 단위로 유지한다.
- 미국은 군용 차량·항공기·함재기별 전용 경로를 사용한다. 다른 42개 임무는 서로 다른 경로 세 개와 주 공격·지원 사격·템포 조합을 쓴다. 출격마다 편대 배치와 시간이 조금씩 달라진다. 지면 및 해면 유닛은 지형 스크롤에 맞춰 움직인다. 지원 화기는 발사 전에 파괴하면 차단된다.
- 중간보스 기본 3종, 구간 보스 기본 6종을 무작위 순서로 한 번씩 사용한 뒤 다시 섞는다. 별도 광분 공격은 13개 유형이다. 최초 후보 시간은 중간 9초, 구간 12초이며 기본 공격 수와 진행 중인 연출을 확인하고 발동한다. 코어 노출 직후에는 필요한 공격 수가 2회로 줄어든다. 전차의 대구경 포격과 연쇄 폭발, 항모의 갑판 공격, 스텔스기의 교차 기습 등이 있다. [광분 연출 시안](docs/overdrive.webp)
- 본체는 기체 윤곽 전체가 피격 대상이며 장비 포트도 독립적으로 맞는다. 기본 내구도에 10배 계수와 모드 배율을 곱한다. 좌우 부위는 각각 본체의 14%, 추진부는 11%, 푸젠의 추가 함포는 6.5%씩이다. 파괴 시 본체 최대치의 12%, 추가 함포는 4%를 연동하되 본체가 최소 1 남는다. 본체가 처음 43% 이하로 떨어지면 0.62초간 장갑이 벗겨지고 그 타격으로는 36% 밑으로 내려가지 않는다. 잔여 체력 수치는 숨긴다.
- 보스 명판은 먼지·물보라·바람·레이저가 지나가며 사라지고, 상단에는 현재 보스 이름을 유지한다. [병과별 명판 시안](docs/elemental-plates.webp) 일반 적과 장비 폭발은 바다·지면·공중 및 크기에 따라 다르다. 미국 중간보스는 0.075초 정지 후 0.28배속으로 진행하며 0.94~1.48초 사이에 속도를 회복한다. 진행 중인 궁극기가 끝나야 후속 편대로 넘어간다. F-47까지의 구간 보스는 0.10초 정지 후 0.25배속으로 진행하다 1.60~2.24초에 원래 속도를 회복한다. 부위별 파손, 파편, 연기와 마지막 폭발은 기체 종류에 맞춘다.
- 미국 격파 장면의 충격파와 폭음은 아파치 0.70초, 버지니아 0.648초, 나머지 중간보스 0.91초, F-47까지의 구간 보스 1.54초, 에어포스 원 3.48초에 시작한다. 이 시간은 기본 배속 기준이다. 음악은 에어포스 원 격추 때 평소의 66%, 나머지는 34%까지 작아지고 폭발 0.27초 후부터 복원된다.
- 미국 아파치는 회색, B-21은 흰색 동체에 기존 조종석과 항법등을 유지한다. 미국 스텔스 일반기는 어두운 테두리와 밝은 윤곽을 더하고 불투명도를 56% 이상으로 유지한다. 모션 감소 시 최저 79%다. 보스 은신은 별개다.
- 구간 보스 격파 뒤 잔여 전리품 수집과 궁극기 복귀를 마치면 첫 세 전장은 1.18초간 위로 가속해 이탈한다. 화면이 어두워진 뒤 다음 배경을 연결하고 영문 타이틀을 띄운다. FINAL에서는 격추율, 피격과 시간을 집계하고 3.85초 뒤 결과 화면을 연다. 승리 표기는 NO MISS CLEAR, ONE CREDIT CLEAR, MISSION COMPLETE 순으로 구분한다.

### 잠수함, 항모, 스텔스

22척의 잠수함 보스와 호위 잠수함 두 종류가 서로 다른 잠항 시간·수면 궤적·부상 반경·탄형을 사용한다. 추적, 수직, 측면, 원호, 회전 경로를 조합한다. 잠수 중에는 일반 공격에 맞지 않는다. 부상 전 고정된 예고 원이 생기고, 수면 돌파 시 원 안의 피해와 후속 공격을 함께 적용한다.

항모의 일반 함재기 외에 고속기와 자폭기가 있다. 고속기는 기본 속도 402로 돌진하며 조준탄 두 발을 한 번 쏜다. 자폭기는 조준 지점을 고정하고 0.34초 대기 후 0.41~0.98초간 가속한다. 최종 폭발 반경은 42px이며 도달 전 격추하면 폭발을 막는다. 중국의 푸젠은 상부 갑판의 세 사출로에서 시차·교차·연속·평행 출격을 하고 함포 공격을 섞는다. 사출로와 양현 함포를 개별 파괴할 수 있다. 중국 편대와 보급기에는 전용 원화를 사용한다.

스텔스 기종 29종에는 색과 분할 방향, 잔상 주기와 간격을 부여한다. 랩터의 푸른 항적, B-21의 보랏빛 간섭, J-20의 붉은 파편, 일본 GCAP의 수평 주사선과 이탈리아 GCAP의 세로 분할을 구분한다. 흐려지는 표시와 실제 잠항·은신 중 무적은 개별 패턴이 결정한다.

### 미국

| 전장 | 중간보스와 기본 패턴 | 구간 보스와 기본 패턴 |
|---|---|---|
| ARMY | 아파치 · 로켓, 기관포, 헬파이어 | 에이브럼스 · 주포, 포신 회전 3연사, 산탄, 좌우 회전포 교차 사격, 거리차 포격, 공중 폭발 |
| NAVY | 버지니아 · 어뢰, 수직 발사, 잠항 부상 | 제럴드 R. 포드 · 원자로 광선, 사출, 측면 함포, 수직 발사, 근접 방어, 전투 초계 |
| AIR FORCE | F-22 · 사각 기습, 양익 협공, 고속 통과 | B-21 · 은신 폭격, 협공, 날개 탄막, 미사일, 연속 폭격, 분산 폭격 |
| FINAL | FQ-44 · 호위 편대와 드론 전용 조합 | F-47 · 분광 광선, 펄스, 유성탄, 호위, 연속 탄막, 나선탄 → Air Force One · 숨은 최종전 |

미국 보스 9기는 각자 두 종류씩 총 18종의 전용 무장 원화를 쓴다. 기체의 색, 장갑선과 조명에 맞춰 그리며 등장·교전·격추 시 동일한 장착점을 따른다. 좌우 대칭 무장은 같은 기체 안에서만 반전한다.

| 기체 | 발사 장치 |
| --- | --- |
| AH-64D | 로켓 포드와 안쪽 헬파이어 레일. 기관포는 기수 아래에 있다. |
| 에이브람스 | 좌우 회전포와 급탄식 기관총. 주포는 포신 끝에서 발사한다. |
| 버지니아 | 함수 어뢰관과 선체 위 수직발사 해치 |
| 포드 | 갑판의 수직발사대와 함수 투사기. 좌우 레이저 포탑은 따로 회전한다. |
| 랩터 | 매립식 날개 무장창과 기수 기관포 |
| B-21 | 톱니형 폭탄창과 흰색 날개 포신 |
| FQ-44 | 적색 발사 레일과 동체 발광 렌즈 |
| F-47 | 은색 투사기와 청색 발사 셀 |
| 에어포스 원 | 엔진의 금빛 터빈 발사기와 중앙 독수리 문양의 코어 |

- 에이브람스 측면포는 0.32초 동안 안쪽으로 돌린 뒤 0.143초마다 바깥으로 각도를 넓혀 한쪽당 6발, 노출 시 8발을 쏜다. 측면포 하나를 잃으면 그쪽의 예약 사격을 취소하고, 양쪽 모두 파괴된 뒤 이 패턴을 다시 선택하면 주포가 산탄 5발을 쏜다.
- 미국 육군 전장 세 곳의 AH-64D 아파치 도입은 3.2초다. 네 개의 회전날개 그림자가 활주로 위를 훑고 0.45초부터 지형에 따라 먼지나 눈발이 퍼진다. 0.88초부터 본체가 내려오며 2.08초에 불투명해진다. 3초에 교전 위치에 안착하고 그림자와 로터의 회전은 교전까지 이어진다. 효과 축소 모드에서는 먼지, 기울기, 확대를 생략한다. 로터가 전장별 구조물 상단을 끊으면 전선이 튕기고 윗부분이 회전하며 떨어진다. 격추 시 0.63초간 로터 회전과 날개 소리가 함께 느려지다 잠기고 큰 폭발이 이어진다. 중간 편대전 이후 전차 엔진과 궤도 진동이 이어진다. 주포 발사 시 초기 충격음, 저역 압력파, 금속 반동음과 지형 잔향을 겹쳐 종전 출력의 70%로 재생한다. 에이브럼스 3연사는 회전 중인 포신 끝과 섬광·발사점이 매번 일치하고 발사 후 반동이 들어간다.
- 미국 NAVY 일반전은 구축함 16척(순항미사일 지원함 4척 포함), 호위함 13척, 공격잠수함 10척, P 보급선 2척으로 구성된다. 전반 19척, 후반 22척이다. 10초부터 진입하는 함선은 외해에서 간격을 넓힌다. 구축함은 3방향 함포, 호위함은 양쪽에서 조준 2연발을 쏜다. 보급선은 1.2초와 22.5초에 나타나며 기존 드롭 상한을 적용한다.
- 잠수함은 4.2·12.2·21.4·30.1·36.5초에 2척씩 접근한다. 각각 플레이어의 조준 당시 위치에서 좌우 34px 떨어진 곳을 노린다. 0.59초 예고 중 격침하면 해당 어뢰만 취소된다. 발사 후 1.26초 뒤 반경 26px에 착탄한다. 일반 함재기는 전반 10.5초에 3기, 후반 31.3초에 5기다. 출현 시각은 중간보스전을 제외한 편대 시계 기준이며 일반 출격에서 보급선과 순항미사일 지원 외에는 최대 ±0.16초 차이가 난다.
- 군항의 양쪽 구조물이 사라진 외해에서 소나와 함께 버지니아급이 부상한다. 미국 일반 출격에서는 난이도와 관계없이 부상 연출이 끝난 뒤 교전 시간 60초가 지나면 핵을 발사한다. 궁극기와 기절 중에는 멈춘다. 발사까지 10초가 남으면 10칸 경고등이 켜지고 초당 한 번 경보가 울린다. 5초부터 초당 두 번, 2초부터 초당 네 번 울리며 배속은 게임 시계를 따른다. 시간 만료 전에 격침하면 취소된다.
- 발사 후 8.1초 동안은 조작을 막는다. 잠항 후에도 기존 전장과 플레이어가 보인다. 1.43초에 탄두가 재진입하고 2.13초에 화면 안 해상에 착탄한다. 착탄 후 0.1초 동안 연출 속도를 0.16배로 줄이고 2.5초간 유지한다. 이어 1.4초 동안 정상 속도로 돌아간다. 이 시간은 선택한 게임 배속을 따른다. 바다와 날씨, 물보라, 폭발 8장의 전환과 캐릭터의 열 소멸에는 같은 감속을 적용한다. 폭발 원화 한 변은 폭의 1.92배와 높이의 1.09배 중 작은 값까지 커진다. 폭발 중심에서 파도가 밀려나고 전장의 실제 바다 위로 불빛이 반사된다. 해수면과 폭발 지점을 함께 이동해 솟아오르는 구름을 따라간다. 3.32초에는 파도, 5.36초에는 저음 잔향이 들리고 7.05초부터 결과 문구가 나타난다. 첫 열파가 플레이어에 닿은 순간부터 비행 실루엣이 위에서 아래로 타들어가며 불티로 흩어진다. 추락이나 부활은 없다. 일반 출격은 NUCLEAR STRIKE로 끝난다. 이 공격은 게임 전용 가상 설정이다.
- 잠수함을 격침하면 F-35C와 F/A-18E 편대가 지나간다. 수중 그림자·솟는 물기둥·선체 균열음과 함께 포드가 선수를 정면에 두고 부상한다. 함재기는 0.18초 점화 후 0.42초 동안 움직이는 갑판을 따라 가속한다. 갑판에 있는 동안 공격과 피격, 충돌에서 제외하며 사출기가 파괴되면 발진을 취소한다. 이륙한 기체는 독립적으로 비행한다. 광분하면 양쪽 포탑이 각자의 포구에서 1.18초와 2.13초 시점에 각각 0.44초 동안 이온 광선을 방출한다. 첫 사격을 마친 후 두 번째 조준 방향을 표시한다. 포탑이 파괴되면 해당 포의 경고와 광선을 즉시 끄고 장갑 파편, 연쇄 폭발, 그을린 포좌를 표시한다. 두 포가 이미 파괴된 경우 기존 선수 예비 발사기를 쓴다. 중앙 원자로 횡단 공격은 별개다.
- 미국 보스는 광분 3.54초 동안 원화의 윤곽에 맞춰 색과 명암이 바뀐다. 처음 0.39초 동안 강해지고 마지막 0.32초에 복귀한다. 동작 줄이기에서는 광분 전용 기류와 빛을 고정한다. 전용 외형은 판정을 바꾸지 않는다. 광분이 최고조에 이르면 부분 은신이 풀린다. 잠항과 완전 은신 중에는 광분 효과를 숨긴다.
- 아파치는 로터로 먼지를 휘감고 로켓 발사부에 불빛이 맺힌다. 에이브람스는 배기가스를 뿜으며 주포가 달아오른다. 버지니아는 선수에서 선미로 물살이 넘어가고, 포드는 가동 중인 포탑에서 충전과 함께 증기를 분출한다.
- 랩터는 날개 위 응결운과 쌍발 배기, B-21은 검붉은 기체와 날개 앞쪽의 열파, 퓨리는 진홍색 잔상과 배기 불꽃, F-47은 코어에 모이는 분광 효과가 특징이다. 에어포스 원은 금빛 기체에 작동 중인 엔진과 중앙부를 잇는 방전이 흐른다. 배기는 비와 밤, 극궤도와 달의 주변광을 반영한다.
- 미국 일반 공격기는 측면 기동 중에도 발사 약 0.39초 전부터 플레이어를 향해 기수를 돌린다. 발사 직후 조준 방향을 잠깐 유지하고 비행 경로에 맞게 돌아간다. 보급기와 별도 투하 패턴을 쓰는 F-117은 제외한다.
- 미국 기체의 발사 예고와 발사광은 포구를 따라간다. 지상차량의 좌우 기관포와 전투기의 기울기, 보스의 개별 발사대를 구분한다. 파괴한 발사대의 지속 빔과 예약 발사를 취소한다. 이미 떨어져 나간 탄은 비행을 마친다.
- 미국 보스 9기의 코어 잔량이 72%, 43%, 20%를 지날 때 장갑이 단계별로 파손된다. 72%에서는 장갑이 찢어지고 연기가 남는다. 43%에서는 두 곳에 불이 붙고 20%에서는 세 곳으로 번진다. 전투기는 후방으로, 헬기는 양옆으로 연기가 흐른다. 함선과 지상 차량은 기류에 따라 연기의 방향과 속도가 다르다. 파괴된 장비는 포드 양쪽 포탑 4.15초, 나머지 2.35초 후 불이 식고 균열만 남는다. 모션 감소 시 지속 파손에 연기와 파편을 그리지 않는다. 광분 시에는 포신과 엔진이 달아오른다. 마지막 타격의 좌우 위치와 공격 방향으로 격파 시 기울기를 정한다. 폭발 반사광은 적탄과 경고선보다 먼저 그린다. 포격 탄흔은 지면과 함께 스크롤되고 포드의 광선에는 물결과 수증기가 따라간다. 키자루의 급선회 잔상은 모션 감소 시 생략한다.
- 미국은 선택 화면에서 적 기체와 보스, 포탑, 블루 엔젤스와 전용 무장 등 28개 원화를 축소한 시트를 먼저 읽는다. 원화가 도착하면 축소본을 교체한다. 두 자료의 장착점과 표시 크기는 동일하다. F-117, XQ-58A, F/A-18E와 보급기는 개별 항공기 그림을 사용한다. 일반 적의 피격 발광은 원래 기체의 명암이 남도록 최대 불투명도 44%로 제한한다.
- 미국 랩터의 은신에는 은빛 반사와 날개 끝 응결운을 사용한다. 미국 AIR FORCE의 편대 시계 2.6초와 20.4초(일반 출격 ±0.16초)에 F-117 Nighthawk가 두 대씩 진입한다. 기존 5기 중 안쪽 2기를 대체하며, 랩터 전에는 무인기 3기, 이후에는 전투기 3기가 호위한다. 나이트호크는 체력 68에 난이도 배율과 기존 P6 이상 보강을 적용한다. 기체가 투명해져도 윤곽은 남는다.
- 투하 지점은 등장 1.10초와 1.54초에 한 번씩 고정한다. 0.54초 예고 후 투하하며 폭탄은 0.87초 뒤 반경 35px로 폭발한다. 투하 전 격추하면 해당 조준이 취소된다. 투하 후에는 폭탄 자체와 착탄 지점에 피격 판정이 있다.
- F-22 랩터는 기본 기습 3종과 교차 광분 외에 코어 노출(43%) 시 최종 역습을 한 번 실행한다. 연타로 건너뛰지 않게 역습 전까지 코어를 최소 30% 남긴다. 사용 중인 기술이 끝나면 적탄을 걷고 2.24초간 무적 상태로 완전 은신, 후방 경고, 하단 재진입, 키자루의 놀람과 상승을 연출한다. 이후 랩터는 아래에서 위로 공격한다. 키자루는 기존 비행 자세로 반 바퀴 돌아 아래로 발사한다. 회피 잔상, 부활, 기술 원화와 광선 발사점도 전방을 따른다. 동작 줄이기는 중간 회전 없이 방향을 바꾼다. 조작 방향은 화면 기준이다. 격추 시 진행 중인 궁극기가 끝나고 0.68초 동안 원래 배치로 복귀한다. 개발자 모드에서는 04 Rear ambush로 바로 확인한다.
- 랩터 격추 후 후속 편대를 지나 B-21 등장 때 전장에 위험 예고와 반경 49.5px의 원을 그린다. 반투명한 기체가 지나가는 동안 각 폭탄이 서로 다른 시점에 분리되어 표적을 향해 떨어진다. 엄폐 원과 가까운 착탄점은 제외한다. 2초에 원 안의 위치를 판정한다. 여섯 가지 순서 중 하나를 골라 2.00~2.76초에 걸쳐 연속으로 폭발하고 화염이 연기로 바뀐다. 3.44초에 전자 잡음이 들리고 스텔스가 풀리며 5.5초에 교전으로 전환한다. 소개 장면은 무적이고 보너스나 SAFE 문구가 없다. 실제 보스전의 은신 폭격은 여섯 착탄 배치를 중복 없이 섞는다. 폭탄과 착탄을 따로 그리며 사라진 기체는 간섭 노이즈와 함께 복귀한다.
- F-47은 호위 패턴에서 파괴되지 않은 날개마다 드론 한 기를 발진시킨다. 은색 삼각익과 금색 센서, 보라색 쌍발 추진광으로 일반 발키리와 구분한다. 추진광은 출격 후 0.45초에 걸쳐 짧아지고, 기수는 발사 직전 0.28초 동안 빛난다. 동작 줄이기에서는 추진광 길이를 고정한다. 충돌 반경 14와 기존 사격, 체력, 비행 규칙은 동일하다.
- 포드와 F-47은 교전 중 상하 이동의 중심에서 기체 상단과 화면 위쪽 경계 사이에 20px의 여백을 둔다. 포드가 부상한 위치는 교전 시작 자세와 일치한다. F-47은 화면 높이의 41.6% 지점보다 16px 위에서 진입 연출을 마치고 1.18초 동안 상단 교전 위치로 이동한다. 좌표는 게임 캔버스 기준이다.
- F-47의 그림자는 캐릭터 뒤에서 위쪽으로 가른다. 미국에서만 파일럿별 시선과 놀라는 표정 3장씩을 쓰고, 기체가 정면에 들어온다. 명판에 전용 저음과 전자 파열음을 사용한다.

### 미국 FINAL 추가 교전

- 첫 ARMY 웨이브 3.38~7.06초에 대형기와 호위기 두 대의 그림자, 멀리서 나는 엔진 소리와 짧은 SAM 28000 신호가 지나간다. 적 생성, 피격 판정, 난수 순서에 영향을 주지 않는다.
- F-47 격추 뒤 7.2초간 위장 정산, 전파 간섭, 트럼프 대통령의 픽셀 초상화와 교신, 호위 편대 돌파, REAL FINAL BOSS 명판을 보여 준다. 1.55~4.64초에 PRIORITY // 28000과 탑승 메시지, “MAKE AMERICA GREAT AGAIN!” 두 줄 자막이 나온다. 무전 효과만 재생한다. 모션 감소 시 스캔과 파형을 멈춘다. 컷인을 끄면 교신창을 생략하고 2.2초의 짧은 진입과 명판, 탑승 자막을 보여 준다.
- 기체 폭은 화면 폭의 98%, 높이의 55%, 488px 중 최솟값으로 제한한다. 성층권에서는 구름이 날개 양옆으로 갈라지고 극궤도와 달에서는 빛과 입자가 갈라진다. 노란 광선은 엔진 및 중앙 발사구를 따라간다. 밝은 내부 폭을 판정에 맞추고 바깥 전광은 연출용으로 쓴다.
- 격추 후 0.18초 정지하고 4.12초까지 0.09배속으로 진행한다. 0.22·0.78·1.37·1.95·2.44·2.91초에 피격 방향을 따라 엔진과 날개 접합부가 차례로 터진다. 3.48초에 동체와 날개가 분리되며 대형 화염과 충격파가 퍼지고 4.12~5.45초에 정상 속도를 회복한다.
- 연출 중 조작과 공격을 막고, 장비와 SP, 잔기와 전투 시계를 이어 간다. 정산 화면의 기록은 연출 시작 시점 값으로 고정한다. 에어포스 원 격파 후에만 승리와 최고 기록을 정산한다. 이전 기록 키는 유지한다.
- 블루 엔젤스 F/A-18 두 대가 교전 0.48초 후부터 4.7초마다, 코어 노출 후에는 3.65초마다 진입한다. 선회와 교차를 번갈아 쓰고 시차를 두고 조준한다. 호위 호출 패턴도 직전 출격에서 최소 2.6초를 띄운다.
- 기체 좌우 바깥 엔진, 안쪽 엔진 한 쌍과 중앙 코어를 타격할 수 있다. 공격은 호위기 진입, 교차 광선 두 차례, 7발씩 세 차례 예포, 네 발의 요격탄, 터빈 회전 탄막, 틈이 이동하는 부채꼴 탄막이다. 광분 시 바깥 광선, 충격파 세 발과 중앙 광선을 시간차로 쏜다. 파괴한 포구는 침묵하며 남은 무장이나 코어가 공격을 맡는다.

- 에어포스 원 본체의 손상이 1·2·3단계에 도달하면 다음 공격 기회부터 새 패턴을 순서대로 사용한다. 기존 무작위 덱을 유지한다. 1·2단계에서는 다른 공격 세 번, 3단계에서는 두 번마다 열린 특수 공격을 순환한다. 엔진을 부수면 해당 포구의 빔과 예약 사격은 즉시 중단된다. 이미 발사된 일반 탄환은 남는다.
  - 72% 이하 **Wing lock**. 외측 엔진에서 양옆을 조이고 1.97초에 플레이어의 가로 위치를 고정한다. 1.16초 뒤 중앙에서 추적을 멈춘 굵은 빔을 쏜다.
  - 43% 이하 **Thunder run**. 화면 아래로 내려오는 폭격 세 줄 사이로 탄막이 이어진다. 여섯 칸 중 비어 있는 두 칸이 한 줄마다 한 칸 움직인다. 안쪽 엔진을 파괴하면 양 끝의 폭격도 사라진다.
  - 20% 이하 **Last directive**. 외측 봉쇄, 내측 교차 빔, 반경 34px의 중앙 주포와 이동식 탄막이 이어진다. 외측 엔진과 내측 엔진이 모두 파괴되어도 중앙 코어는 공격한다.

## 소리와 렌더링

키자루의 기본 사격음은 P1~9에서 각 발사에 맞춰 재생한다. P10에서는 유도 광선이 화면에 있는 동안 에너지 빔 효과음 하나를 유지한다. 표적에 닿으면 고음이 선명해진다. 피해 판정 주기와 배속은 재생 속도를 바꾸지 않는다. 빔이 사라지거나 일시정지·음소거할 때 짧게 감쇠한다. 효과음 음량으로 조절한다.

미국 최종 교신 3.46초 지점부터(짧은 진입은 0.12초부터) 약 79초의 미 국가 The Star Spangled Banner를 반복한다. 출처는 The University Society가 1918년에 간행한 악보 1642~1643쪽, 판 번호 467-2, IMSLP #54846이다. tools/anthem.py로 직접 연주하며 MP3 해독 실패 시 같은 악보의 선율과 저음을 합성한다. 최종 격추 때 음량만 낮추고 클리어와 결과창에서도 곡을 유지한다. 로비나 새 출격에서는 종료한다.

제목 약 64초, ARMY 75초, NAVY 80초, AIR FORCE 80초, FINAL 88초, 중간보스 115초, 구간 보스 107초의 오리지널 루프가 있다. 전장 및 교전 상태에 따라 교차 전환하고 돌아온 곡의 진행 위치를 이어 간다. 해독한 음악 버퍼는 최근 두 곡까지 유지한다. MP3 디코딩을 사용할 수 없을 때에는 내장 합성 루틴을 쓴다. 첫 상호작용 후 Web Audio가 활성화된다. 버튼, 선택 이동, 피격, 낙하, 재진입, 장비 파괴, 광분, 제압 효과를 분리한다. 기체별 소재와 매질에 맞춰 폭발음과 타격음을 달리한다.

전장 배경 → 부대와 보스 → 아군 공격과 기술 및 명중 표시 → 적 위험 전경의 순서를 유지한다. UI는 별도 DOM을 사용한다. 강철색 계기판 위에 시간과 SP는 청록색, 최고 기록과 화력은 호박색으로 표시한다. 큰 제목은 Russo One, 계기판 보조 문구는 Rajdhani를 쓴다. 전장 원화는 현재 작전과 구간에서 사용하는 시트만 유지한다. 구조물과 외해는 공통 해수면을 이어 그리며, 로딩 중에는 배경 대체 그림을 먼저 사용한다.

## 개발자 모드

개발자 시연은 2×로 시작한다. 1×·2×·4×·6× 중 고른 값은 페이지를 열어 둔 동안 유지하며 일반 출격 속도와 저장값에 영향을 주지 않는다. ARMY·NAVY·AIR FORCE·FINAL 중 한 전장을 선택한 뒤 Watch … only를 누르면 그 전장의 첫 편대부터 보스 퇴장까지 재생한다. FINAL은 추가 교전까지 포함한다. Watch full mission은 항상 ARMY부터 전체를 재생한다. 체크포인트로 시작하면 선택한 지점부터 임무 끝까지 이어진다.

Prev는 이전 구간 처음으로, Replay는 현 구간 처음으로, Next는 다음 구간 처음으로 이동한다. 처음과 마지막의 바깥 방향은 비활성화한다. 단독 시연 중에도 수동으로 경계를 넘을 수 있다. 이때 새 전장 기준으로 시연 집계와 Watch again 시작 위치를 바꾼다. 일시정지 화면의 전장 버튼으로도 그 전장 단독 시연을 새로 시작한다.

일반 시작 지점 16개는 각 전장의 Wave 1, Midboss, Wave 2, Boss 순이다. `Campaign.jump`로 진입하고 일시정지에서 `seekAttack`으로 해당 공격부터 시연한다. 미국은 17번째에 에어포스 원이 추가된다. 미국 전체 시연은 일반 공격 42개와 광분 9개, 버지니아 핵 발사와 에어포스 원 전용 공격 3개를 합친 55개다. 실제 적이 사격하며 플레이어는 무적 이동만 가능하다. 아이템·플레이어 공격·기술·저장을 막는다. 시연의 Nuclear strike는 10초 경보부터 시작한다. 시연에서 핵 발사 후에는 후반 편대로 복귀한다. 시연 완료 시 교전 수와 공격 횟수를 확인할 수 있다.

## 43개 임무와 172개 전장

각 칸은 전장명과 중간보스 → 구간 보스 순서다. FINAL은 신규 개발·공동 사업·도입·후속 건조·개량을 포함한다. 86개 실제 사업의 자료와 잠정 명칭은 [공개 사업 대조표](docs/PROJECTS.md)에 정리했다. 무기 외형과 공격 연출, 별점은 게임용 각색이다.

| 임무 | 별점 | ARMY | NAVY | AIR FORCE | FINAL |
|---|---:|---|---|---|---|
| South Korea (KOR) | 4 | **Taebaek Pass**<br>K239 Chunmoo → K9 Thunder | **Yellow Sea**<br>PKG Yoon Youngha → ROKS Jeongjo the Great | **Southern Islands**<br>FA-50 Fighting Eagle → KF-21 Boramae | **Geoje Trials**<br>KSS-III Batch II → KDDX Destroyer |
| United States (USA) | 5 | **Nevada Base**<br>AH-64D Apache Longbow → M1A2 Abrams SEPv3 | **Pacific Harbor**<br>Virginia-class Submarine → USS Gerald R. Ford | **Above the Clouds**<br>F-22A Raptor → B-21 Raider | **Stratosphere**<br>FQ-44 Fury → F-47 → Air Force One |
| Japan (JPN) | 4 | **Yoshino Gorge**<br>Type 16 MCV → Type 10 | **Tokyo Bay**<br>JS Maya → JS Izumo | **Fuji Approach**<br>F-2A → F-15J Eagle | **Pacific Test Range**<br>Aegis System Equipped Vessel → GCAP Fighter |
| China (CHN) | 5 | **Loess Plateau**<br>Z-10 → HQ-9 Battery | **South China Sea**<br>Type 076 Sichuan → Type 003 Fujian | **Shanghai Skyline**<br>H-6K → J-20 Mighty Dragon | **Crimson Ceiling**<br>Shenyang J-XDS → Chengdu J-36 |
| Russia (RUS) | 4 | **Siberian Line**<br>Mi-28 Havoc → Armored Train | **Kara Sea**<br>Kilo-class Submarine → Admiral Nakhimov | **Polar Lights**<br>MiG-31 Foxhound → Tu-160 | **Northern Trials**<br>Su-75 Checkmate → Tupolev PAK DA |
| European Union (EUR) | 4.5 | **Alpine Pass**<br>Puma IFV → IRIS-T SLM | **Strait of Sicily**<br>FREMM Frigate → Horizon Destroyer | **Alpine Divide**<br>nEUROn → Eurofighter Typhoon | **Offshore Trials**<br>Eurodrone → European Patrol Corvette |
| Israel (ISR) | 3.5 | **Negev Corridor**<br>Merkava Mk 4 → Iron Dome | **Haifa Channel**<br>Sa’ar 5 → Sa’ar 6 Corvette | **Dead Sea Rift**<br>Heron TP → F-35I Adir | **Desert Proving Ground**<br>Reshef Corvette → Arrow 4 Battery |
| India (IND) | 4.5 | **Himalayan Line**<br>LCH Prachand → Pinaka | **Mumbai Harbor**<br>INS Kolkata → INS Vikrant | **Deccan Plateau**<br>Su-30MKI → HAL Tejas | **High Range**<br>Ghatak UCAV → AMCA |
| United Kingdom (GBR) | 4 | **Salisbury Plain**<br>AS90 → Challenger 2 | **Portsmouth**<br>HMS Daring → HMS Queen Elizabeth | **Thames Crossing**<br>Hawk T2 → Typhoon FGR4 | **Clyde Deep**<br>Type 26 Glasgow → Dreadnought |
| Türkiye (TUR) | 3.5 | **Cappadocia**<br>T129 ATAK → Altay | **Bosphorus**<br>TCG Istanbul → TCG Anadolu | **Black Sea Cloudbank**<br>Bayraktar Akinci → F-16 Block 50 | **Anatolian Flight Lab**<br>Kizilelma Supersonic → KAAN |
| Australia (AUS) | 3.5 | **Red Center**<br>Boxer CRV → NASAMS | **Sydney Heads**<br>Collins Submarine → HMAS Hobart | **Coral Sea**<br>EA-18G Growler → E-7A Wedgetail | **Western Shelf**<br>MQ-28 Block 3 → SSN-AUKUS |
| Sweden (SWE) | 3 | **Småland Track**<br>Strv 122 → Archer | **Baltic Skerries**<br>CB90 → HSwMS Visby | **Stockholm Night**<br>S 100B Argus → JAS 39 Gripen E | **Ice Basin**<br>A26 Blekinge → Luleå Frigate |
| Brazil (BRA) | 2.5 | **Amazon Highway**<br>EE-9 Cascavel → ASTROS II | **Guanabara Bay**<br>Niterói Frigate → NAM Atlântico | **Sugarloaf**<br>A-29 Super Tucano → KC-390 Millennium | **Atlantic Basin**<br>Tamandaré Batch II → Álvaro Alberto |
| France (FRA) | 4.5 | **Rhône Vineyards**<br>Tiger HAD → Leclerc | **Toulon Roads**<br>FS Aquitaine → Charles de Gaulle | **Paris After Dark**<br>Mirage 2000D → Rafale B | **Atlantic Proving Sea**<br>Rafale F5 → PA-NG |
| Germany (DEU) | 4.5 | **Black Forest**<br>Gepard → Leopard 2A7 | **Kiel Canal**<br>Type 212A → Sachsen Frigate | **Rhine Valley**<br>Tornado IDS → Typhoon Tranche 3 | **Baltic Yards**<br>Type 212CD → F127 Frigate |
| Italy (ITA) | 4 | **Tuscan Hills**<br>A129 Mangusta → C1 Ariete | **Venetian Lagoon**<br>Carlo Bergamini → ITS Cavour | **Vesuvius**<br>M-346 Master → F-2000A | **Tyrrhenian Range**<br>DDX Destroyer → GCAP Interceptor |
| Spain (ESP) | 3.5 | **La Mancha**<br>Pizarro → Leopardo 2E | **Gibraltar Strait**<br>Álvaro de Bazán → Juan Carlos I | **Castile Heights**<br>C-295 → EF-18M | **Atlantic Wind Farm**<br>S-83 Submarine → F110 Frigate |
| Netherlands (NLD) | 3 | **Polder Road**<br>CV9035NL → PzH 2000NL | **Rotterdam**<br>Holland OPV → De Zeven Provinciën | **Delta Skies**<br>AH-64E → F-35A | **Maas Test Lock**<br>ASW Frigate NL → Orka Submarine |
| Norway (NOR) | 3 | **Fjord Road**<br>K9 Vidar → NASAMS III | **Bergen Fjord**<br>Skjold Patrol Ship → Fridtjof Nansen | **Lofoten Lights**<br>P-8A Poseidon → F-35A Lightning | **Arctic Pens**<br>Type 212CD Norway → Type 26 Norway |
| Finland (FIN) | 3 | **Lapland Road**<br>Patria AMOS → NEMO Mortar | **Turku Archipelago**<br>Jehu Landing Craft → Hamina Missile Boat | **Lake District**<br>Hawk Mk 51 → F/A-18C Hornet | **Frozen Sound**<br>HX F-35A → Pohjanmaa Corvette |
| Poland (POL) | 3.5 | **Masurian Marsh**<br>M120 Rak → AHS Krab | **Gdansk Yard**<br>Orkan Missile Ship → ORP Slazak | **Warsaw Overflight**<br>Warmate Flight → F-16C Jastrzab | **Baltic Slipway**<br>Borsuk IFV → Miecznik Frigate |
| Ukraine (UKR) | 3.5 | **Golden Steppe**<br>2S22 Bohdana → BM Oplot | **Black Sea Port**<br>Magura V5 → Neptune Battery | **Dnipro Lights**<br>Bayraktar TB2 → Su-27 Flanker | **Estuary Trials**<br>Ada Corvette F212 → Sapsan Launcher |
| Czechia (CZE) | 3 | **Bohemian Hills**<br>RM-70 → DANA vz. 77 | **Vltava Crossing**<br>River Patrol → Pontoon Convoy | **Prague Mist**<br>L-159 ALCA → JAS 39C Gripen | **Bohemian Hangars**<br>CV90 Mk IV CZ → Czech F-35A |
| Serbia (SRB) | 2.5 | **Balkan Rail Line**<br>M-77 Oganj → Nora B-52 | **Danube Fortress**<br>Neštin River Patrol → Kozara | **Sava Heights**<br>G-4 Super Galeb → J-22 Orao | **Canyon Test Road**<br>Sumadija MLRS → Rafale Serbia |
| Switzerland (CHE) | 2.5 | **Alpine Tunnel**<br>Piranha V → Panzer 87 | **Lake Lucerne**<br>Lake Patrol → Patrol Boat 16 | **Matterhorn**<br>PC-21 → F/A-18C | **Glacier Station**<br>Piranha IV AGM → Air2030 F-35A |
| Austria (AUT) | 2.5 | **Styrian Forest**<br>SK-105 Kürassier → Ulan IFV | **Wachau Valley**<br>Engineer Boat → Danube Ferry Group | **Vienna Dawn**<br>S-70 Black Hawk → Typhoon T1 | **Alpine Airstrip**<br>Pandur Skyranger → M-346 F Block 20 |
| Romania (ROU) | 2.5 | **Carpathian Tracks**<br>TR-85M1 → LAROM | **Black Sea Delta**<br>Mihail Kogalniceanu → Marasesti Frigate | **Transylvanian Ridge**<br>IAR-99 Soim → F-16AM | **Mountain Watch**<br>K9 Romania → F-35A Romania |
| Slovakia (SVK) | 2.5 | **Tatra Forest**<br>RM-70 Modular → Zuzana 2 | **Danube Locks**<br>River Engineers → Amphibious Column | **High Tatras**<br>L-39 Albatros → F-16 Block 70 | **Armor Test Center**<br>Patria AMV XP → CV9035 Mk IV |
| Belgium (BEL) | 2.5 | **Ardennes Road**<br>Piranha IIIC → Cockerill 90 | **Zeebrugge**<br>Castor Patrol → Leopold I | **Brussels Dusk**<br>NH90 NFH → F-16AM Falcon | **North Sea Docks**<br>City Minehunter → ASW Frigate BE |
| Denmark (DNK) | 3 | **Jutland Road**<br>Piranha V DK → Leopard 2A7DK | **Danish Straits**<br>HDMS Absalon → Iver Huitfeldt | **Great Belt**<br>MH-60R Seahawk → F-16 MLU | **Dune Air Station**<br>Skyranger 30 DK → F-35A Expansion |
| Greece (GRC) | 2.5 | **Olympus Pass**<br>Leonidas 2 → Leopard 2HEL | **Aegean Passage**<br>Roussen Missile Boat → Hydra Frigate | **Caldera Skies**<br>Mirage 2000-5 → Rafale EG | **Moonlit Sea**<br>FDI HN Formion → F-35A Greece |
| Pakistan (PAK) | 3.5 | **Indus Gate**<br>Al-Zarrar → Al-Khalid | **Karachi Harbor**<br>Azmat Missile Boat → Tughril Frigate | **Karakoram**<br>Shahpar II → JF-17 Block III | **Arabian Sea Trials**<br>Hangor Program → Jinnah Frigate |
| Taiwan (TWN) | 3.5 | **Jade Highway**<br>Thunderbolt 2000 → Hsiung Feng Battery | **Island Strait**<br>Tuo Chiang → Keelung Destroyer | **Taipei Basin**<br>T-5 Brave Eagle → F-CK-1 Ching-kuo | **Deep Trials**<br>Light Frigate AAW → Hai Kun Program |
| Iran (IRN) | 3.5 | **Zagros Road**<br>Karrar Tank → Bavar-373 | **Hormuz**<br>Fateh Submarine → Moudge Frigate | **Plateau Storm**<br>Mohajer-6 → F-14A Tomcat | **Gulf Test Basin**<br>JAS-313 Drone → Besat Submarine |
| Singapore (SGP) | 3 | **Forest Link**<br>Primus → Hunter AFV | **Marina Passage**<br>Independence LMV → Formidable Frigate | **Lion City**<br>G550 AEW → F-15SG | **Southern Test Harbor**<br>F-35B STOVL → MRCV |
| Indonesia (IDN) | 3 | **Volcanic Road**<br>Anoa → Harimau | **Java Passage**<br>KCR-60 → Martadinata | **Ring of Fire**<br>CN-235 Patrol → Su-30MK2 | **Archipelago Lab**<br>Scorpène Evolved → KAAN Indonesia |
| United Arab Emirates (ARE) | 3 | **Dune Highway**<br>Jais → Rabdan | **Palm Islands**<br>Falaj 2 → Baynunah Corvette | **Gulf Towers**<br>Garmousha → F-16E Desert Falcon | **Solar Flight Lab**<br>Calidus B-250 → Rafale F4 UAE |
| North Korea (PRK) | 3 | **Snow Ridge**<br>Koksan → Chonma Tank | **Eastern Roadstead**<br>Yono Submarine → Sinpo Submarine | **Winter Sky**<br>MiG-21 → MiG-29 | **East Coast Yard**<br>Choe Hyon No. 3 → New SSBN Project |
| South Africa (ZAF) | 3.5 | **Highveld**<br>Rooikat → G6 Rhino | **Cape Approach**<br>Warrior Patrol Ship → Valour Frigate | **Cape Heights**<br>Oryx → Gripen C | **Bushveld Test Track**<br>Badger IFV → Rooivalk Upgrade |
| Egypt (EGY) | 3 | **Western Desert**<br>Fahd APC → Sakr Battery | **Suez Canal**<br>Ambassador Mk III → El Fateh Corvette | **Nile Delta**<br>K-8E → Rafale EM | **Desert Trials**<br>K9A1 EGY → AH-64E Egypt |
| Canada (CAN) | 3.5 | **Maple Line**<br>Coyote → LAV 6.0 | **Arctic Passage**<br>Harry DeWolf → Halifax Frigate | **Rocky Divide**<br>CH-148 Cyclone → CF-18 Hornet | **Atlantic Sea Trials**<br>Patrol Submarine Project → River Destroyer |
| Argentina (ARG) | 2.5 | **Pampas**<br>VCTP → TAM | **River Plate**<br>Espora Corvette → Almirante Brown | **Patagonian Skies**<br>IA-58 Pucará → IA-63 Pampa III | **Southern Flight Lab**<br>TAM 2C Upgrade → F-16AM Follow-on |
| Chile (CHL) | 2.5 | **Atacama Road**<br>Piranha → Leopard 2A4CHL | **Magellan Strait**<br>Piloto Pardo → Almirante Cochrane | **Andes Crossing**<br>F-5E Tiger III → F-16 Block 50M | **Pacific Construction**<br>Pillán II → Escotillón IV |
