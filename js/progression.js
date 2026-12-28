/* 출격마다 고르는 특화, 캐릭터별 장비 변형, 영구 숙련 기록. 전투 중에는 원본 카탈로그를 바꾸지 않는다. */
window.IronGame.Progression = (function (Data) {
  'use strict';

  var kits = {
    interceptor: {
      ultimateIcon: 'DRONE', ultimate: '슈트 8기가 주변을 돌며 리펄서와 추적 미사일을 발사합니다.',
      dash: '부스터 점화 지점에 충격파를 남깁니다.',
      awakening: '나노 슈트', effect: '모든 무장 동시 발사 · 재사용 시간 절반',
      counter: '역추적 사격', color: '#49eaff', icon: 'REP',
      branches: [
        ['lock', '다중 조준', 'GRID', '추가 표적 두 곳에 리펄서 발사'],
        ['rail', '고출력 관통', 'UNI', '리펄서 관통 +3 · 주무기 피해 +35%'],
        ['relay', '연쇄 방전', 'LZR', '적중 지점에서 주변 적에게 전류 전파']
      ]
    },
    kizaru: {
      ultimateIcon: 'YSK', ultimate: '유도 광탄 250발을 쏩니다. 보스가 있으면 5발 중 2발이 보스를 추적하고 마지막 폭발이 주변 탄막을 지웁니다.',
      dash: '광속 이동 경로의 적을 베고 2초 동안 공격 속도가 50% 오릅니다.',
      awakening: '빛의 분신', effect: '이동 속도 +40% · 분신 2기 추가 사격',
      counter: '광자 반사', color: '#ffe354', icon: 'PIKA',
      branches: [
        ['pierce', '광선 관통', 'RAY', '광선이 궤적 끝까지 뻗고 관통 피해 2배'],
        ['fan', '광탄 산개', 'YSK', '레이저 발사 시 유도 광탄 6발 추가'],
        ['clone', '빛의 분신', 'PIKA', '분신이 상시 사격 · 4레벨부터 대시 시 한 기 추가']
      ]
    },
    gojo: {
      ultimateIcon: 'PRP', ultimate: '일반 적과 적탄을 정지시키고 보스 속도를 90% 낮춥니다. 무기 피해가 3배가 되고 마지막에 대형 허식 자를 발사합니다.',
      dash: '공간을 건너뛰고 착지 지점으로 적을 끌어당깁니다.',
      awakening: '무하한 해방', effect: '무하한 반경 +50% · 술식 재사용 시간 절반',
      counter: '반전 폭발', color: '#bc96ff', icon: 'PRP',
      branches: [
        ['pull', '창 · 압축', 'BLUE', '흡입 범위 +40% · 진화 시 추가 표적에 창 생성'],
        ['burst', '혁 · 파열', 'RED', '혁의 피해 +60% · 진화 시 즉시 추가 폭발'],
        ['void', '자 · 관통', 'PRP', '결합 시 관통탄 추가 · 허식 자 크기 +35%']
      ]
    },
    patriot: {
      ultimateIcon: 'CARPET', ultimate: '기관포 사격과 동시에 유도 미사일을 쏘고 표적 위로 폭격을 가합니다.',
      dash: '돌진을 마친 지점에서 큰 폭발을 일으킵니다.',
      awakening: '무한 탄창', effect: '탄막 연사 · 미사일 폭발 반경 2배',
      counter: '보복 포격', color: '#ffac5c', icon: 'MSL',
      branches: [
        ['cluster', '다탄두', 'MSL', '첫 미사일이 자탄 4발을 추가로 발사'],
        ['siege', '벙커 버스터', 'VLK', '보스 미사일 피해 +60% · 보스 우선 추적'],
        ['napalm', '연쇄 폭격', 'RED', '미사일 착탄 시 2차 폭발 · 반경 +25%']
      ]
    },
    centurion: {
      ultimateIcon: 'SLASH', ultimate: '근처 보스를 우선해 적 사이를 연속으로 이동하며 경로의 적을 벱니다.',
      dash: '적을 관통하며 추적 칼날과 섬광 연쇄를 즉시 재충전합니다.',
      awakening: '한계 돌파', effect: '대시 무제한 · 검기 속도 2배',
      counter: '은빛 절단', color: '#9ef7fc', icon: 'ARC',
      branches: [
        ['reflect', '반사 장갑', 'HYP', '접근한 탄환을 전부 반사 · 반사 피해 2배'],
        ['blade', '비상 검기', 'SLASH', '0.7초마다 가까운 적에게 관통 검기 발사'],
        ['rush', '섬광 돌진', 'BST', '대시 충전 시간 절반 · 관통 돌진 피해 2배']
      ]
    }
  };

  // [이름, 아이콘, 색상, 획득 설명, 진화 이름]
  var forms = {
    gojo: {
      repulsor: ['주력탄', 'CHARGE', '#5acfff', '관통탄이 명중한 적을 감속', '주력 관통포'],
      missile: ['추적형 혁', 'RED', '#ff7796', '붉은 유도탄이 폭발하며 탄막을 지움', '연발 혁'],
      barrier: ['무하한 역장', 'INF', '#6bdfff', '구체 회전 · 무하한 반경 단계마다 +6', '극한 역장'],
      laser: ['소형 허식 자', 'SMALL', '#c8a1ff', '작은 관통 구체가 적과 탄막을 소거', '허식 연성'],
      emp: ['공간 압축', 'HOLE', '#77bcff', '주변 적을 끌어당기며 탄막을 소거', '중력 장막']
    },
    kizaru: {
      repulsor: ['광속탄', 'RAY', '#ffe870', '황금 관통탄 속도 +35%', '섬광 관통포'],
      missile: ['유도 광탄', 'YSK', '#ffdf54', '고속 광탄이 적을 추적해 십자 폭발', '황금 탄막'],
      barrier: ['회전 광검', 'LIGHTS', '#ffeb82', '황금 검기의 회전 속도 +35%', '광검 폭풍'],
      laser: ['굴절 광선', 'LZR', '#ffef8e', '주변 표적 두 곳에 추가 반사', '프리즘 폭격'],
      emp: ['섬광 폭발', 'FLASH', '#ffd04f', '빛의 충격파가 적을 잠시 기절시킴', '섬광 장막']
    },
    interceptor: {
      missile: ['록온 미사일', 'MSL', '#81deff', '유도 미사일 회전력 +50%', '록온 발키리'],
      barrier: ['방어 드론', 'DRONE', '#65f7ff', '회전 드론 1기 추가', '전술 방어망'],
      laser: ['다중 조준 레이저', 'GRID', '#77f6ff', '보조 표적에 광선 1줄기 추가', '궤도 집중포'],
      emp: ['리액터 펄스', 'EMP', '#38eaff', '발동 시 궁극기 충전 +2', '리액터 아머']
    },
    patriot: {
      repulsor: ['폭발 철갑탄', 'SHELL', '#ffc071', '착탄 지점에서 추가 폭발', '철갑 유니빔'],
      barrier: ['방어 기뢰', 'MINE', '#ffb452', '기뢰 충돌 피해 +35%', '중장갑 기뢰'],
      laser: ['포격 유도선', 'TRACK', '#ffe194', '첫 타격 지점에 소형 폭격', '위성 융단폭격'],
      emp: ['고폭 충격파', 'RED', '#ffb657', '중폭발 반경 +25%', '중장갑 충격파']
    },
    centurion: {
      repulsor: ['은빛 검기', 'SLASH', '#d1fbff', '관통 +2 · 빠른 검기 발사', '초승달 광검'],
      missile: ['추적 칼날', 'SHARD', '#a4ebff', '대시 중 미사일 재장전', '폭풍 칼날'],
      laser: ['섬광 연쇄', 'LZR', '#8ffaff', '대시 후 레이저 즉시 충전', '섬광 낙뢰'],
      emp: ['칼날 파동', 'EMP', '#b3e8ff', '발동 시 대시 대기 시간 0.5초 감소', '은빛 파동']
    }
  };
  var signatureEvos = {
    patriot: ['융단폭격', '미사일 10발과 함께 전방 세 지점을 연속 폭격합니다.'],
    centurion: ['플라즈마 블레이드', '검기 8개가 탄환을 반사하고 주기적으로 관통 검기를 날립니다.']
  };

  function weapon(suit, id, level, evolved) {
    var base = Data.WEAPONS[id];
    var def = evolved ? Data.EVOLUTIONS[base.evolveId] : base;
    var variant = forms[suit][id];
    if (variant) {
      return { name: evolved ? variant[4] : variant[0], shortCode: variant[1], color: variant[2],
        desc: evolved ? variant[3] + ' · 최종 출력으로 강화' : variant[3] };
    }
    if (evolved && signatureEvos[suit]) {
      return { name: signatureEvos[suit][0], desc: signatureEvos[suit][1],
        shortCode: suit === 'centurion' ? 'BLADES' : 'CARPET', color: kits[suit].color };
    }
    if (suit === 'centurion' && !evolved && id === 'barrier') {
      return { name: '회전 아크 블레이드', shortCode: 'CRES', color: kits[suit].color, desc: base.desc };
    }
    if (!evolved && id === 'limitless') {
      return { name: level === 1 ? '술식순전 창' : level < 4 ? '창 · 반전 혁' : '창 · 혁 결합',
        shortCode: level === 1 ? 'BLUE' : level < 4 ? 'DUAL' : 'FUSE', color: level < 4 ? '#77cfff' : '#d5a5ff' };
    }
    return def;
  }

  var goals = [
    ['first', '첫 출격', '한 판에 30기 처치', 30, function (s) { return s.runStats.kills >= 30; }],
    ['dodge', '찰나의 반격', '한 판에 완벽 회피 3회', 60, function (s) { return s.runStats.dodges >= 3; }],
    ['part', '정밀 타격', '보스 부위 3개 파괴', 60, function (s) { return s.runStats.parts >= 3; }],
    ['evolve', '한계 돌파', '전용 무기 최종 진화', 75, function (s) { return s.weapons[0].evolved; }],
    ['awake', '잠재력 해방', '첫 각성 발동', 80, function (s) { return s.awakeUsed; }],
    ['twin', '공중전의 지배자', '트윈 보스 2기 격파', 100, function (s) { return s.runStats.twins >= 2; }],
    ['clear', '궤도 수호자', '프라임 센티널 격파', 150, function (s) { return s.victoryAchieved; }],
    ['endless', '차원 여행자', '무한 모드에서 보스 격파', 180, function (s) { return s.runStats.endlessBosses > 0; }]
  ];
  var thresholds = [100, 400, 900, 1800, 3600, 7200];
  var talents = [
    ['주무기 출력', '전용 무기 피해', '+8%', 'AMP'],
    ['반격 훈련', '대시 대기 시간', '−6%', 'BST'],
    ['각성 지속', '각성 유지 시간', '+2초', 'PRP']
  ];

  function mastery(record) {
    return thresholds.filter(function (n) { return record.total >= n; }).length;
  }
  function remaining(record) {
    return mastery(record) - record.points[0] - record.points[1] - record.points[2];
  }
  function load(save, number) {
    var records = save.records || {};
    save.records = {};
    Object.keys(Data.SUITS).forEach(function (id) {
      var old = records[id] || {};
      var record = save.records[id] = {
        total: Math.floor(number(old.total)), kills: Math.floor(number(old.kills)), time: number(old.time),
        wins: Math.floor(number(old.wins)), points: [0, 0, 0]
      };
      if (Array.isArray(old.points)) {
        record.points.forEach(function (_, i) {
          record.points[i] = Math.min(remaining(record), 2, Math.floor(number(old.points[i])));
        });
      }
    });
    save.achievements = goals.filter(function (g) {
      return Array.isArray(save.achievements) && save.achievements.indexOf(g[0]) >= 0;
    }).map(function (g) { return g[0]; });
    save.cutIns = save.cutIns !== false;
  }

  function bank(s, save) {
    var run = s.runStats, record = save.records[s.suit.id];
    var oldLevel = mastery(record);
    record.total += run.kills - run.bankedKills;
    run.bankedKills = run.kills;
    record.time = Math.max(record.time, s.time);
    record.kills = Math.max(record.kills, run.kills);
    if (s.victoryAchieved && !run.winRecorded) {
      run.winRecorded = true;
      record.wins++;
    }
    var unlocked = [];
    goals.forEach(function (g) {
      if (save.achievements.indexOf(g[0]) >= 0 || !g[4](s)) return;
      save.achievements.push(g[0]);
      save.credits += g[3];
      unlocked.push(g[1] + ' +' + g[3] + ' ⬢');
    });
    if (oldLevel < mastery(record)) unlocked.push('숙련 포인트 +' + (mastery(record) - oldLevel));
    return unlocked;
  }
  function grade(s) {
    var run = s.runStats;
    var score = Math.floor(s.time / 60) + Math.min(2, Math.floor(run.dodges / 3)) + Math.min(2, Math.floor(run.maxCombo / 80));
    if (s.victoryAchieved) return score >= 8 || s.endless ? 'SSS' : 'SS';
    return ['C', 'B', 'A', 'S'][Math.min(3, Math.floor(score / 2))];
  }

  return { kits: kits, forms: forms, weapon: weapon, goals: goals, talents: talents, thresholds: thresholds,
    load: load, bank: bank, grade: grade, mastery: mastery, remaining: remaining };
})(window.IronGame.Data);
