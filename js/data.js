/* ROSTER RIFT · Flight rules. missions.js populates the campaign before boot. */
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
  const CHAPTERS=[], BOSSES={};
  return {
    FLYBY_DURATION:7.2, BREAK_TIME:1.02,
    BOSS_SCALE:10, SPEEDS:[1,1.25,1.5,2], REVIEW_SPEEDS:[1,2,4,6],
    branch(id) { return BOSSES[id]?.branch ?? 0; },
    plateStart(s) {
      const end=s.phase==='flyby'?this.FLYBY_DURATION:s.phase==='warning'?2.2:
        (s.arrival?.duration || s.sector.intro);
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
    META: {title: 'ROSTER RIFT', version: '9.0.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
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
