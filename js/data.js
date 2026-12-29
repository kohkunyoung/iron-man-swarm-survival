/* ROSTER RIFT 7.1 · 순수 실력 아케이드 출격 데이터. 기본 논리 높이는 740이며 폭은 화면비에 맞춰 확장된다. */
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
    '1UP': { name: '익스텐드', color: '#ff8ecb', info: '예비기 +1 · 20만, 60만, 120만 점 또는 지정 보스 부위 전멸' }
  };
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
  return {
    META: {title: 'ROSTER RIFT', version: '7.1.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
    AUDIO: {master: .80, music: .84, sfx: .82},
    BASE_WIDTH: 420, BASE_HEIGHT: 740, WIDTH: 420, HEIGHT: 740, CORE: 5.5, GRAZE: 24, TRACKING: 1.15,
    SUITS, ITEMS, CHAPTERS, BOSSES,
    MEDALS: [200, 500, 1000, 2000, 5000], EXTENDS: [200000, 600000, 1200000],
    DEFAULT_SUIT: 'kizaru', DEFAULT_DIFFICULTY: 'standard',
    DIFFICULTIES: {
      standard: {name: 'STANDARD', speed: 1, hp: 1.15},
      overload: {name: 'OVERLOAD', speed: 1.16, hp: 1.5},
      apocalypse: {name: 'APOCALYPSE', speed: 1.31, hp: 2}
    }
  };
})();
