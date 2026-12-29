/* ROSTER RIFT 7.0 · 출격 데이터. 위치와 속도는 420 × 740 논리 좌표 기준. */
window.IronGame = window.IronGame || {};
window.IronGame.Data = (function () {
  'use strict';
  const SUITS = {
    interceptor: {
      id: 'interceptor', name: '아이언맨', call: 'IRON MAN', color: '#64eeff',
      shot: '리펄서 연사', bomb: '하우스 파티 전탄 폭격', U: '초고출력 관통 유니빔', W: '자율 전투 드론 군단',
      sound: 'playRepulsor', interval: .084, damage: 32
    },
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
    S: { name: '아크 배리어', color: '#63ff77', sub: '하이퍼 플라즈마 실드', info: '회전 절단 · 진화 시 적탄 반사' },
    E: { name: 'EMP 방전', color: '#5086ff', sub: '감응 폭풍', info: '충격파와 마비 · 진화 시 탄막 소거와 중력 압축탄' },
    U: { name: '오버차지', color: '#ff396f', active: true },
    W: { name: '윙맨', color: '#3dffd7', active: true },
    F: { name: '특이점', color: '#bb76ff', active: true, info: '전방 중력장으로 적을 끌어당겨 빙결 폭발' },
    B: { name: '스마트 봄', color: '#ffcf34', info: '폭탄 +1 · 최대 5개 · 사용 시 무적과 전체 적탄 소거' },
    '1UP': { name: '익스텐드', color: '#ff8ecb', info: '예비기 +1 · 20만, 60만, 120만 점 또는 지정 보스 부위 전멸' }
  };
  // 장갑과 코어가 합쳐진 기본 내구도는 6.0.5와 같다. 좌우 포와 엔진은 별도 판정한다.
  const roster = [
    ['talon', '블러드 탈론', 5800, 'fan'], ['vanguard', '울트론 뱅가드', 13600, 'cross'],
    ['crusher', '아이언 크러셔', 21000, 'scissor'], ['commander', '울트론 커맨더', 33600, 'salvo'],
    ['reef', '심해의 리프', 38400, 'spiral'], ['rush_carrier', '어설트 캐리어', 43000, 'cross'],
    ['dread', '기함 드레드노트', 57200, 'salvo'], ['volt', '썬더볼트', 66000, 'scissor'],
    ['citadel', '천공의 성채', 78000, 'spiral'], ['stalker', '애시 스토커', 88000, 'fan'],
    ['furnace', '용광로 타이탄', 103000, 'salvo'], ['lance', '실버 랜스', 110000, 'scissor'],
    ['inquisitor', '트윈 인퀴지터', 57000, 'cross'], ['sentinel', '프라임 센티널', 136000, 'spiral'],
    ['reaper', '보이드 리퍼', 149000, 'fan'], ['eclipse', '침식의 일식', 164000, 'spiral'],
    ['nexus', '균열의 심장 넥서스', 216000, 'collapse']
  ];
  const BOSSES = {};
  roster.forEach(([id, name, hp, pattern], index) => {
    BOSSES[id] = { id, name, hp, pattern, index, extend: id === 'dread' || id === 'sentinel' };
  });
  const CHAPTERS = [
    ['네온 시티', 'city', 112, 1, ['talon', 'vanguard']],
    ['기계 병기 공장', 'factory', 98, 2.4, ['crusher', 'commander']],
    ['해상 항공모함', 'sea', 104, 4.3, ['reef', 'rush_carrier', 'dread']],
    ['공중 요새', 'sky', 80, 6.5, ['volt', 'citadel']],
    ['붕괴 도시', 'ruins', 117, 8.5, ['stalker', 'furnace']],
    ['우주 궤도', 'void', 71, 10.8, ['lance', 'inquisitor', 'sentinel']],
    ['차원 균열', 'rift', 90, 14, ['reaper', 'eclipse', 'nexus']]
  ].map(([name, art, speed, scale, bosses]) => ({name, art, speed, scale, bosses}));
  const SHOP_UPGRADES = [
    ['power', 'P', '초기 화력', '출격 파워 +1', [250, 650, 1400], 'startCredit'],
    ['bombs', 'B', '예비 폭탄', '출격 봄 +1', [180, 480, 960], 'maxHp'],
    ['damage', 'U', '주포 출력', '메인 샷 피해 +8%', [50, 110, 210, 350, 540], 'damage'],
    ['sub', 'M', '보조 화기', '서브 화력 +12% · 대기 −5%', [60, 120, 225, 350, 540], 'magnet'],
    ['active', 'W', '전술 증폭', '전술 위력과 지속 +10%', [70, 150, 260, 430, 660], 'cooldown'],
    ['auto', 'S', '오토 봄', '피격 직전 보유 봄 자동 사용 · 출격당 +1회', [450, 950, 1600], 'moveSpeed']
  ].map(([id, icon, name, desc, costs, old]) => ({id, icon, name, desc, costs, old}));
  return {
    META: {title: 'ROSTER RIFT', version: '7.0.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
    AUDIO: {master: .80, music: .84, sfx: .82},
    WIDTH: 420, HEIGHT: 740, CORE: 5.5, GRAZE: 24, TRACKING: 1.15,
    SUITS, ITEMS, CHAPTERS, BOSSES, SHOP_UPGRADES,
    MEDALS: [200, 500, 1000, 2000, 5000], EXTENDS: [200000, 600000, 1200000],
    DEFAULT_SUIT: 'interceptor', DEFAULT_DIFFICULTY: 'standard',
    DIFFICULTIES: {
      standard: {name: 'STANDARD', speed: 1, hp: 1.15, reward: 1},
      overload: {name: 'OVERLOAD', speed: 1.16, hp: 1.5, reward: 1.45},
      apocalypse: {name: 'APOCALYPSE', speed: 1.31, hp: 2, reward: 2}
    }
  };
})();
