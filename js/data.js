/* ROSTER RIFT 7.4 · 7개국 실존·개발 무기 전장 및 스테이지 선택 데이터. */
window.IronGame = window.IronGame || {};
window.IronGame.Data = (function () {
  'use strict';
  const SUITS = {
    kizaru: {
      id: 'kizaru', name: 'Kizaru', call: 'KIZARU', color: '#ffdf45',
      shot: 'Piercing Laser', bomb: 'Yasakani no Magatama', U: 'Ama no Murakumo · Prism Laser', W: 'Light Clones',
      sound: 'playKizaruLaser', interval: .125, damage: 46
    },
    gojo: {
      id: 'gojo', name: 'Satoru Gojo', call: 'SATORU GOJO', color: '#bf96ff',
      shot: 'Blue & Red', bomb: 'Unlimited Void', U: 'Hollow Purple', W: 'Infinity · Blue & Red',
      sound: 'playGojoBlue', interval: .165, damage: 61
    }
  };
  const ITEMS = {
    P: { name: 'Power Up', color: '#ff505d', info: 'Boost your main shot and escorts. Worth 5,000 points at max power.' },
    M: { name: 'Homing Missiles', color: '#ff893b', sub: 'Valkyrie Barrage', info: 'Seek out enemies. Upgrade to carpet bombing.' },
    L: { name: 'Chain Laser', color: '#31e7ff', sub: 'Orbital Storm', info: 'Pierce and chain through targets. Upgrade to a twin photon grid.' },
    E: { name: 'EMP Pulse', color: '#5086ff', sub: 'Ion Storm', info: 'Stun nearby targets. Upgrade to clear bullets and fire gravity rounds.' },
    U: { name: 'Overcharge', color: '#ff396f', active: true },
    W: { name: 'Wingmen', color: '#3dffd7', active: true },
    F: { name: 'Singularity', color: '#bb76ff', active: true, info: 'Pull enemies into a gravity field and trigger a freezing blast.' },
    B: { name: 'Smart Bomb', color: '#ffcf34', info: 'Gain one bomb (max 5). Use it to clear bullets and become invincible.' },
    '1UP': { name: 'Extra Life', color: '#ff8ecb', info: 'Earn a life at 200K, 600K or 1.2M points, or destroy all parts on select bosses.' }
  };
  // 국가별 중간보스(현용 주력 기함/폭격기) · 최종보스(전략 플랫폼/차세대 개발 병기) 16종
  const roster = [
    ['kor_aegis', 'ROKS Jeongjo the Great', 6200, 'fan', 'KVLS · CIWS'],
    ['kor_arsenal', 'Arsenal Ship', 13800, 'salvo', 'Hyunmoo-V VLS · Cheongwang Laser'],
    ['usa_abrams', 'M1A2 Abrams SEPv3', 19200, 'cannon', 'Break the tracks. Dodge the cannon.'],
    ['usa_ford', 'USS Gerald R. Ford', 26400, 'carrier', 'Disable the catapults to stop launches.'],
    ['jpn_izumo', 'JS Izumo', 42000, 'fan', 'F-35B Flight Deck · Phalanx'],
    ['jpn_asev', 'Aegis System Equipped Vessel', 57200, 'salvo', 'Twin Railguns · HVGP'],
    ['chn_sichuan', 'Type 076 Sichuan', 68000, 'cross', 'EMALS · GJ-21 Squadron'],
    ['chn_fujian', 'Type 003 Fujian', 82000, 'spiral', 'Triple EMALS · Heavy Guns'],
    ['rus_nakhimov', 'Admiral Nakhimov', 94000, 'salvo', 'UKSK Launchers · Pantsir-M'],
    ['rus_belgorod', 'K-329 Belgorod', 114000, 'spiral', 'Poseidon Tubes · Submerged Silos'],
    ['eur_pang', 'PANG Carrier', 128000, 'cross', 'Aster 30 · Rafale M'],
    ['eur_fcas', 'FCAS Command Aircraft', 148000, 'scissor', 'Remote Carriers · Rheinmetall Laser'],
    ['isr_saar', 'Saar 6 Corvette', 168000, 'fan', 'C-Dome · Gabriel V'],
    ['isr_ironbeam', 'Iron Beam / Arrow 3', 216000, 'collapse', 'Iron Beam 450 · Arrow 3'],
    ['usa_raider', 'B-21 Raider', 28800, 'pincer', 'Watch the shadow. Evade the crossfire.'],
    ['usa_f47', 'F-47', 49200, 'intercept', 'High-speed pass · Drone escort · Cross strike']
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
    ['KOR', 'South Korea', 'Yellow Sea Patrol', 'kor', 110, 1, 'gunboat',
      'KF-21 Boramae · KUS-FC', 'hyunmoo', 'Hyunmoo-V · HyCORE', ['kor_aegis', 'kor_arsenal']],
    ['USA', 'United States', 'Combined Arms', 'usa', 104, 2.4, 'turret',
      'Stryker · Bradley · Arleigh Burke · F/A-18E · F-22A · XQ-58A', 'arrw', 'AGM-183A ARRW', ['usa_abrams', 'usa_ford', 'usa_raider', 'usa_f47']],
    ['JPN', 'Japan', 'Tokyo Bay Naval Base', 'jpn', 102, 4.3, 'gunboat',
      'F-2A · GCAP · Mogami', 'railgun', 'ATLA Railgun', ['jpn_izumo', 'jpn_asev']],
    ['CHN', 'China', 'South China Sea Outpost', 'chn', 106, 6.5, 'gunboat',
      'J-20 · GJ-11 · Type 055', 'df17', 'DF-17 Glide Vehicle', ['chn_sichuan', 'chn_fujian']],
    ['RUS', 'Russia', 'Arctic Ice Field', 'rus', 96, 8.5, 'train',
      'Su-57 · S-70 · Pantsir Train', 'zircon', '3M22 Zircon', ['rus_nakhimov', 'rus_belgorod']],
    ['EUR', 'European Union', 'Alpine Pass', 'eur', 114, 10.8, 'turret',
      'Rafale · Typhoon · nEUROn · IRIS-T', 'taurus', 'Storm Shadow · Taurus', ['eur_pang', 'eur_fcas']],
    ['ISR', 'Israel', 'Negev Defense Line', 'isr', 98, 14, 'turret',
      'F-35I · Harop', 'ironbeam', 'Iron Dome · Iron Beam', ['isr_saar', 'isr_ironbeam']]
  ].map(([code, country, zone, art, speed, scale, ground, units, hazard, hazardName, bosses]) => ({
    code, country, zone, name: code + ' ' + country + ' · ' + zone,
    art, speed, scale, ground, units, hazard, hazardName, bosses
  }));
  // 진행 단계의 중간/최종 내구도에 배율을 적용한다. 다른 국가의 편대 시드는 유지한다.
  CHAPTERS[1].sectors = [
    {art:'usa', name:'Nevada Base', title:'ARMY', duration:12, hp:.8, floor:8000},
    {art:'usa_harbor', name:'Pacific Harbor', title:'NAVY', duration:12, hp:1, floor:11000},
    {art:'usa_air', name:'Above the Clouds', title:'AIR FORCE', duration:12, hp:.75, floor:12000},
    {art:'usa_sky', name:'Stratosphere', title:'FINAL', duration:9, hp:1.2, floor:20500}
  ];
  return {
    FLYBY_DURATION:7.2,
    META: {title: 'ROSTER RIFT', version: '7.4.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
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
