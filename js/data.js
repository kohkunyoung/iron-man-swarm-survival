/* ROSTER RIFT 8.3 · 7개국 실존·개발 무기 전장 및 스테이지 선택 데이터. */
window.IronGame = window.IronGame || {};
window.IronGame.Data = (function () {
  'use strict';
  const SEEKER=6;
  const SUITS = {
    kizaru: {
      id: 'kizaru', name: 'Kizaru', call: 'KIZARU', trait:'Light', color: '#ffdf45',
      shot:'Parallel Lasers', maxPower:SEEKER,
      skills:['Finger Laser', 'Ama no Murakumo', 'Yasakani no Magatama'],
      sound: 'playKizaruLaser', interval: .125, damage: 46
    },
    gojo: {
      id: 'gojo', name: 'Satoru Gojo', call: 'SATORU GOJO', trait:'Infinity', color: '#bf96ff',
      shot: 'Blue & Red', maxPower:SEEKER, skills: ['Reversal Red', 'Lapse Blue', 'Hollow Purple', 'Unlimited Void'],
      sound: 'playGojoBlue', interval: .165, damage: 61
    }
  };
  const SKILLS = [
    {id:'strike', key:'Q', label:'Q', cost:10, color:'#74ecff'},
    {id:'support', key:'W', label:'W', cost:20, color:'#c9acff'},
    {id:'ultimate', key:'E', label:'Ult', cost:40, color:'#ffdc64'}
  ];
  const VOID_SKILLS = [
    {id:'repel', key:'Q', label:'Q', cost:10, color:'#ff737b'},
    {id:'vortex', key:'W', label:'W', cost:20, color:'#65dfff'},
    {id:'lance', key:'E', label:'E', cost:30, color:'#df94ff'},
    {id:'ultimate', key:'R', label:'R', cost:40, color:'#e8eaff'}
  ];
  function actions(suit) { return suit.id==='gojo'?VOID_SKILLS:SKILLS; }
  const ITEMS = {
    P: {name:'Power Up', color:'#ffbc3b', info:'At power 5, collect one more P for homing fire. Extra P capsules are worth 5,000 points each.'},
    SP: {name:'Skill Points', color:'#40f3ff', amount:10, info:'Bank 10 SP. Tap a skill below or press its key to spend points.'}
  };
  // 국가별 중간보스(현용 주력 기함/폭격기) · 최종보스(전략 플랫폼/차세대 개발 병기) 16종 + 전술 중간보스 2종
  const roster = [
    ['kor_aegis', 'ROKS Jeongjo the Great', 6200, 'fan', 'KVLS · CIWS'],
    ['kor_arsenal', 'Arsenal Ship', 13800, 'salvo', 'Hyunmoo-V VLS · Cheongwang Laser'],
    ['usa_abrams', 'M1A2 Abrams SEPv3', 8000, 'cannon', 'Dodge the main gun and the three ground strikes.'],
    ['usa_ford', 'USS Gerald R. Ford', 11000, 'carrier', 'Dodge the reactor beam. Destroy the catapults.'],
    ['jpn_izumo', 'JS Izumo', 6200, 'fan', 'F-35B Flight Deck · Phalanx'],
    ['jpn_asev', 'Aegis System Equipped Vessel', 13800, 'salvo', 'Twin Railguns · HVGP'],
    ['chn_sichuan', 'Type 076 Sichuan', 6200, 'cross', 'EMALS · GJ-21 Squadron'],
    ['chn_fujian', 'Type 003 Fujian', 15700, 'emals', 'Triple catapults · J-15 strike groups'],
    ['rus_nakhimov', 'Admiral Nakhimov', 6200, 'salvo', 'UKSK Launchers · Pantsir-M'],
    ['rus_belgorod', 'K-329 Belgorod', 13800, 'spiral', 'Poseidon Tubes · Submerged Silos'],
    ['eur_pang', 'PANG Carrier', 6200, 'cross', 'Aster 30 · Rafale M'],
    ['eur_fcas', 'FCAS Command Aircraft', 13800, 'scissor', 'Remote Carriers · Rheinmetall Laser'],
    ['isr_saar', 'Saar 6 Corvette', 6200, 'fan', 'C-Dome · Gabriel V'],
    ['isr_ironbeam', 'Iron Beam / Arrow 3', 13800, 'collapse', 'Iron Beam 450 · Arrow 3'],
    ['usa_raider', 'B-21 Raider', 12000, 'pincer', 'Stay clear of bomb impact zones.'],
    ['usa_f47', 'F-47', 20500, 'sentinel', 'Watch the wings and dodge through gaps in the rings.'],
    ['usa_apache','AH-64D Apache Longbow',5800,'longbow','Hellfire missiles · Rocket pods · Chain gun'],
    ['usa_sub','Virginia-class Submarine',7100,'virginia','Bow torpedoes · Cruise missiles']
  ];
  const BOSSES = {};
  roster.forEach(([id, name, hp, pattern, arms], index) => {
    BOSSES[id] = { id, name, hp, pattern, arms, index };
  });
  // The star rating selects the formation and bullet difficulty for a standalone sortie.
  const CHAPTERS = [
    ['KOR', 'South Korea', 'Yellow Sea Patrol', 'kor', 110, 4, 'gunboat',
      'KF-21 Boramae · KUS-FC', 'hyunmoo', 'Hyunmoo-V · HyCORE', ['kor_aegis', 'kor_arsenal']],
    ['USA', 'United States', 'Combined Arms', 'usa', 104, 5, 'turret',
      'Stryker · Bradley · M113 · A-10C · Arleigh Burke · Attack sub · F/A-18E · F-35C · F-16C · F-22A · XQ-58A', 'sortie', 'Artillery, cruise missiles and interceptors', ['usa_abrams', 'usa_ford', 'usa_raider', 'usa_f47']],
    ['JPN', 'Japan', 'Tokyo Bay Naval Base', 'jpn', 102, 4, 'gunboat',
      'F-2A · GCAP · Mogami', 'railgun', 'ATLA Railgun', ['jpn_izumo', 'jpn_asev']],
    ['CHN', 'China', 'South China Sea Outpost', 'chn', 106, 5, 'gunboat',
      'J-20 · GJ-11 · Type 055', 'df17', 'DF-17 Glide Vehicle', ['chn_sichuan', 'chn_fujian']],
    ['RUS', 'Russia', 'Arctic Ice Field', 'rus', 96, 4, 'train',
      'Su-57 · S-70 · Pantsir Train', 'zircon', '3M22 Zircon', ['rus_nakhimov', 'rus_belgorod']],
    ['EUR', 'European Union', 'Alpine Pass', 'eur', 114, 4.5, 'turret',
      'Rafale · Typhoon · nEUROn · IRIS-T', 'taurus', 'Storm Shadow · Taurus', ['eur_pang', 'eur_fcas']],
    ['ISR', 'Israel', 'Negev Defense Line', 'isr', 98, 3.5, 'turret',
      'F-35I · Harop', 'ironbeam', 'Iron Dome · Iron Beam', ['isr_saar', 'isr_ironbeam']]
  ].map(([code, country, zone, art, speed, stars, ground, units, hazard, hazardName, bosses]) => ({
    code, country, zone, name: code + ' ' + country + ' · ' + zone,
    art, speed, stars, ground, units, hazard, hazardName, bosses
  }));
  CHAPTERS[1].sectors = [
    {art:'usa', intro:3.2, name:'Nevada Base', title:'ARMY', duration:23, midboss:'usa_apache', midAt:12},
    {art:'usa_harbor', intro:4.0, name:'Pacific Harbor', title:'NAVY', duration:22, midboss:'usa_sub', midAt:11.8},
    {art:'usa_air', intro:5.5, name:'Above the Clouds', title:'AIR FORCE', duration:12},
    {art:'usa_sky', name:'Stratosphere', title:'FINAL', duration:9}
  ];
  return {
    FLYBY_DURATION:7.2, BREAK_TIME:1.02,
    branch(id) {
      if (id==='usa_f47') return 3;
      if (id==='usa_raider' || id==='eur_fcas') return 2;
      return id==='usa_abrams' || id==='usa_apache' || id==='isr_ironbeam' ? 0 : 1;
    },
    plateStart(s) {
      const end=s.phase==='flyby'?this.FLYBY_DURATION:s.phase==='warning'?2.2:s.sector.intro;
      return end-this.BREAK_TIME-.04;
    },
    PILOT_SIZE:66, HIT_TIME:.105,
    cover(a) {
      const r=.75*this.PILOT_SIZE;
      // Normalized anchors track the pilot on resize. Leave space for the marker.
      const x=Math.max(r+12,Math.min(this.WIDTH-r-12,a.u*this.WIDTH));
      const y=Math.max(r+40,Math.min(this.HEIGHT-r-12,a.v*this.HEIGHT));
      return {x,y,r};
    },
    META: {title: 'ROSTER RIFT', version: '8.3.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
    AUDIO: {master: .80, music: .84, sfx: .82},
    BASE_WIDTH: 420, BASE_HEIGHT: 740, WIDTH: 420, HEIGHT: 740, CORE: 5.5, GRAZE: 24, TRACKING: 1.15,
    SEEKER, actions, INFINITY_RADIUS:105, SUITS, ITEMS, SKILLS, THREAT:'#ff1460', CHAPTERS, BOSSES,
    DEFAULT_SUIT: 'kizaru', DEFAULT_STAGE: 0, DEFAULT_DIFFICULTY: 'standard',
    DIFFICULTIES: {
      standard: {name: 'STANDARD', speed: 1, hp: 1.15},
      overload: {name: 'OVERLOAD', speed: 1.16, hp: 1.5},
      apocalypse: {name: 'APOCALYPSE', speed: 1.31, hp: 2}
    }
  };
})();
