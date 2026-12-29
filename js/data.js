/* ROSTER RIFT 7.3 · 7개국 실존·개발 무기 전장 및 스테이지 선택 데이터. */
window.IronGame = window.IronGame || {};
window.IronGame.Data = (function () {
  'use strict';
  const SUITS = {
    kizaru: {
      id: 'kizaru', name: '키자루', call: 'KIZARU', color: '#ffdf45',
      shot: '광속 관통 레이저', bomb: '팔척경공옥', U: '천총운검 · 프리즘 레이저', W: '빛의 분신 합동 사격',
      sound: 'playKizaruLaser', interval: .125, damage: 46
    },
    gojo: {
      id: 'gojo', name: '고죠 사토루', call: 'SATORU GOJO', color: '#bf96ff',
      shot: '술식순전 창 · 반전 혁', bomb: '영역전개 무량공처', U: '대형 허식 『자(茈)』', W: '무하한 · 창과 혁의 연쇄',
      sound: 'playGojoBlue', interval: .165, damage: 61
    }
  };
  const ITEMS = {
    P: { name: '파워 업', color: '#ff505d', info: '주포와 호위기 강화 · 최대 화력에서 +5,000점' },
    M: { name: '유도 미사일', color: '#ff893b', sub: '발키리 다연장 폭격', info: '자동 추적 · 진화 시 융단폭격' },
    L: { name: '연쇄 레이저', color: '#31e7ff', sub: '오비탈 스톰', info: '전방 관통과 연쇄 · 진화 시 쌍극 광자 격자포' },
    E: { name: 'EMP 방전', color: '#5086ff', sub: '감응 폭풍', info: '충격파와 마비 · 진화 시 탄막 소거와 중력 압축탄' },
    U: { name: '오버차지', color: '#ff396f', active: true },
    W: { name: '윙맨', color: '#3dffd7', active: true },
    F: { name: '특이점', color: '#bb76ff', active: true, info: '전방 중력장으로 적을 끌어당겨 빙결 폭발' },
    B: { name: '스마트 봄', color: '#ffcf34', info: '폭탄 +1 · 최대 5개 · 사용 시 무적과 전체 적탄 소거' },
    '1UP': { name: '익스텐드', color: '#ff8ecb', info: '예비기 +1 · 20만, 60만, 120만 점 또는 지정 기함 부위 전멸' }
  };
  // 국가별 중간보스(현용 주력 기함/폭격기) · 최종보스(전략 플랫폼/차세대 개발 병기) 16종
  const roster = [
    ['kor_aegis', '정조대왕함 이지스 구축함', 6200, 'fan', 'KVLS 수직발사관 · CIWS'],
    ['kor_arsenal', '한국형 합동화력함', 13800, 'salvo', '현무-V VLS · 천광 레이저'],
    ['usa_abrams', 'M1A2 에이브럼스 SEPv3', 19200, 'cannon', '궤도 파괴로 감속 · 주포 조준선 이탈'],
    ['usa_ford', 'USS 제럴드 R. 포드', 26400, 'carrier', '좌우 사출대 파괴로 함재기 출격 차단'],
    ['jpn_izumo', '이즈모급 경항모 개장형', 42000, 'fan', 'F-35B 갑판 · 팔랑크스'],
    ['jpn_asev', '차세대 이지스 탑재함 ASEV', 57200, 'salvo', '쌍열 전자기 레일건 · HVGP'],
    ['chn_sichuan', '076형 쓰촨 드론강습함', 68000, 'cross', 'EMALS 사출기 · GJ-21 편대'],
    ['chn_fujian', '003형 푸젠 전자기항모', 82000, 'spiral', '3트랙 EMALS · 초음속 대함포'],
    ['rus_nakhimov', '키로프급 나히모프 제독함', 94000, 'salvo', '80셀 UKSK · 판치르-M'],
    ['rus_belgorod', 'K-329 벨고로드 핵잠수함', 114000, 'spiral', '포세이돈 어뢰관 · 잠수 사일로'],
    ['eur_pang', '차세대 핵추진 항모 PANG', 128000, 'cross', '아스터-30 · 라팔 M 편대'],
    ['eur_fcas', 'FCAS 6세대 합동지휘기', 148000, 'scissor', '원격 캐리어 · 라인메탈 레이저'],
    ['isr_saar', '사르 6급 C-Dome 초계함', 168000, 'fan', 'C-Dome · 가브리엘 V'],
    ['isr_ironbeam', '아이언 빔 · 애로우-3 요새', 216000, 'collapse', '아이언 빔 450 · 애로우-3'],
    ['usa_raider', 'B-21 레이더', 28800, 'pincer', '날개 그림자 경보 · 교차 탄막'],
    ['usa_f47', 'F-47', 49200, 'intercept', '고속 돌파 · 무인기 호위 · 교차 돌진']
  ];
  const BOSSES = {};
  roster.forEach(([id, name, hp, pattern, arms], index) => {
    BOSSES[id] = { id, name, hp, pattern, arms, index, extend: id === 'jpn_asev' || id === 'eur_fcas' };
  });
  const STAGE_SCALES = [1, 2.4, 4.3, 6.5, 8.5, 10.8, 14];
  const STEP_HP = [
    [6200, 13800], [21500, 34000], [42000, 57200], [68000, 82000],
    [94000, 114000], [128000, 148000], [168000, 216000]
  ];
  const CHAPTERS = [
    ['KOR', '대한민국', '서해 초계 방공선', 'kor', 110, 1, 'gunboat',
      'KF-21 보라매 · 가오리-X 무인기', 'hyunmoo', '현무-V · HyCORE 극초음속 미사일', ['kor_aegis', 'kor_arsenal']],
    ['USA', '미국', '육·해·공 연속전', 'usa', 104, 2.4, 'turret',
      '스트라이커 · 브래들리 · 알레이 버크 · F/A-18E · F-22A · XQ-58A', 'arrw', 'AGM-183A ARRW 극초음속 활공탄', ['usa_abrams', 'usa_ford', 'usa_raider', 'usa_f47']],
    ['JPN', '일본', '도쿄만 야간 해상 기지', 'jpn', 102, 4.3, 'gunboat',
      'F-2A · GCAP 스텔스기 · 모가미급', 'railgun', 'ATLA 함재 전자기 레일건', ['jpn_izumo', 'jpn_asev']],
    ['CHN', '중국', '남중국해 인공섬 요새', 'chn', 106, 6.5, 'gunboat',
      'J-20 · GJ-11 리젠 · 055형 구축함', 'df17', 'DF-17 극초음속 활공 탄도탄', ['chn_sichuan', 'chn_fujian']],
    ['RUS', '러시아', '북극해 유빙 잠수함 기지', 'rus', 96, 8.5, 'train',
      'Su-57 · S-70 오호트니크 · 판치르 열차', 'zircon', '3M22 지르콘 극초음속 순항미사일', ['rus_nakhimov', 'rus_belgorod']],
    ['EUR', '유럽연합', '알프스 설산 방공 협곡', 'eur', 114, 10.8, 'turret',
      '라팔 · 타이푼 · nEUROn · IRIS-T', 'taurus', '스톰 섀도 · 타우러스 순항미사일', ['eur_pang', 'eur_fcas']],
    ['ISR', '이스라엘', '네게브 다층 방공 벨트', 'isr', 98, 14, 'turret',
      'F-35I · 하롭 자폭드론 · 트로피 포대', 'ironbeam', '아이언 돔 & 아이언 빔 레이저망', ['isr_saar', 'isr_ironbeam']]
  ].map(([code, country, zone, art, speed, scale, ground, units, hazard, hazardName, bosses]) => ({
    code, country, zone, name: code + ' ' + country + ' · ' + zone,
    art, speed, scale, ground, units, hazard, hazardName, bosses
  }));
  // 진행 단계의 중간/최종 내구도에 배율을 적용한다. 다른 국가의 편대 시드는 유지한다.
  CHAPTERS[1].sectors = [
    {art:'usa', name:'네바다 기지', duration:12, hp:.8, floor:8000},
    {art:'usa_harbor', name:'태평양 군항', duration:12, hp:1, floor:11000},
    {art:'usa_air', name:'구름 위 방공선', duration:12, hp:.75, floor:12000},
    {art:'usa_sky', name:'성층권', duration:9, hp:1.2, floor:20500}
  ];
  return {
    FLYBY_DURATION:7.2,
    META: {title: 'ROSTER RIFT', version: '7.3.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
    AUDIO: {master: .80, music: .84, sfx: .82},
    BASE_WIDTH: 420, BASE_HEIGHT: 740, WIDTH: 420, HEIGHT: 740, CORE: 5.5, GRAZE: 24, TRACKING: 1.15,
    SUITS, ITEMS, CHAPTERS, BOSSES, STAGE_SCALES, STEP_HP,
    MEDALS: [200, 500, 1000, 2000, 5000], EXTENDS: [200000, 600000, 1200000],
    DEFAULT_SUIT: 'kizaru', DEFAULT_STAGE: 0, DEFAULT_DIFFICULTY: 'standard',
    DIFFICULTIES: {
      standard: {name: 'STANDARD', speed: 1, hp: 1.15},
      overload: {name: 'OVERLOAD', speed: 1.16, hp: 1.5},
      apocalypse: {name: 'APOCALYPSE', speed: 1.31, hp: 2}
    }
  };
})();
