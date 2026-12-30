/* ROSTER RIFT · Flight rules. missions.js populates the campaign before boot. */
window.IronGame = window.IronGame || {};
window.IronGame.Data = (function () {
  'use strict';
  const ARMOR_POWER=6, VIRGINIA_LAUNCH_SECONDS=60;
  const SUITS = {
    kizaru: {
      id: 'kizaru', name: 'Kizaru', call: 'KIZARU', origin:'One Piece', trait:'Light', color: '#ffdf45',
      shot:'Parallel Lasers', maxPower:10,
      skills:['Finger Laser', 'Ama no Murakumo', 'Yata no Kagami', 'Yasakani no Magatama'],
      sound: 'playKizaruLaser', interval: .125, damage: 75
    },
    gojo: {
      id: 'gojo', name: 'Satoru Gojo', call: 'SATORU GOJO', origin:'Jujutsu Kaisen', trait:'Infinity', color: '#bf96ff',
      shot: 'Blue & Red', maxPower:6, skills: ['Reversal Red', 'Lapse Blue', 'Hollow Purple', 'Unlimited Void'],
      sound: 'playGojoBlue', interval: .165, damage: 70
    },
    shanks:{
      id:'shanks',name:'Shanks',call:'SHANKS',origin:'One Piece',trait:'Red Hair',color:'#ff8777',
      shot:'Gryphon',maxPower:6,skills:['Divine Departure', 'Conqueror’s Haki', 'Red-Haired Gryphon'],
      sound:'playSaber',interval:.195,damage:88,style:'Piercing cuts',tech:['slash','haki','gryphon']
    },
    shinchan:{
      id:'shinchan',name:'Shin-chan',call:'SHIN-CHAN',origin:'Crayon Shin-chan',trait:'Action Kid',color:'#ffdf52',
      shot:'Crayon Volley',maxPower:6,skills:['Rocket Crayon','Star Guard','Action Beam'],
      sound:'playCrayon',interval:.1,damage:38,style:'Burst stars',tech:['crayon','shield','rainbow']
    },
    doraemon:{
      id:'doraemon',name:'Doraemon',call:'DORAEMON',origin:'Doraemon',trait:'Gadgets',color:'#70eaff',
      shot:'Air Cannon',maxPower:6,skills:['Air Cannon Burst','Anywhere Door','4D Pocket Parade'],
      sound:'playCannon',interval:.17,damage:69,style:'Air pressure',tech:['air','door','pocket']
    }
  };
  // Selection-only profiles never enter the combat registry or unlockedSuits.
  const PILOTS = {
    ...SUITS,
    akainu:{id:'akainu',name:'Akainu',call:'AKAINU',origin:'One Piece',trait:'Magma',color:'#ff8556',alias:'Sakazuki'},
    aokiji:{id:'aokiji',name:'Aokiji',call:'AOKIJI',origin:'One Piece',trait:'Ice',color:'#74eaff',alias:'Kuzan'}
  };
  const BASE_SKILLS = [
    {id:'strike', key:'Q', label:'Q', cost:10, color:'#74ecff'},
    {id:'support', key:'W', label:'W', cost:20, color:'#c9acff'},
    {id:'ultimate', key:'E', label:'Ult', cost:40, color:'#ffdc64'}
  ];
  const SKILLS = [
    BASE_SKILLS[0],BASE_SKILLS[1],
    {id:'mirror',key:'E',label:'E',cost:30,color:'#61ffce'},
    {...BASE_SKILLS[2],key:'R'}
  ];
  const VOID_SKILLS = [
    {id:'repel', key:'Q', label:'Q', cost:10, color:'#ff737b'},
    {id:'vortex', key:'W', label:'W', cost:20, color:'#65dfff'},
    {id:'lance', key:'E', label:'E', cost:30, color:'#df94ff'},
    {id:'ultimate', key:'R', label:'R', cost:40, color:'#e8eaff'}
  ];
  const colors={
    shanks:['#ff9480','#d993ff','#ffde74'],
    shinchan:['#ff9570','#ffe450','#83f7ff'],
    doraemon:['#6eeaff','#ff9adb','#fff587']
  };
  for (const suit of Object.values(SUITS)) if (suit.tech) {
    suit.actions=BASE_SKILLS.map((skill,i)=>({...skill,color:colors[suit.id][i],id:i===2?'ultimate':suit.tech[i]}));
  }
  function actions(suit) { return suit.id==='gojo'?VOID_SKILLS:suit.actions||SKILLS; }
  const ITEMS = {
    P: {name:'Power Up', color:'#ff9426', info:'Five parallel shots. Homing laser at P10.'},
    SP: {name:'Skill Points', color:'#24f5df', amount:10, info:'Bank 10 SP. Tap a skill below or press its key to spend points.'}
  };
  const CHAPTERS=[], BOSSES={};
  return {
    FLYBY_DURATION:7.2, BREAK_TIME:1.02,
    // USA campaign multipliers, applied exactly once to freshly emitted
    // hostile rounds and the pause between attacks, never the whole clock.
    US_TEMPO:[
      {shot:1,     pause:1},     // Army
      {shot:1.055, pause:.96},   // Navy
      {shot:1.12,  pause:.91},   // Air Force
      {shot:1.18,  pause:.87},   // Final
      {shot:1.23,  pause:.83}    // Command aircraft
    ],
    BOSS_SCALE:10, BOSS_WARNING:.74, BOSS_SHOT:1.16, SOLAR_RADIUS:54, SPEEDS:[1,1.25,1.5,2], REVIEW_SPEEDS:[1,2,4,6], REVIEW_DEFAULT:2,
    clock(seconds,fine=false) {
      const cs=Math.floor(seconds*100+1e-6);
      const pad=n=>String(n).padStart(2,'0');
      return pad(Math.floor(cs/6000))+':'+pad(Math.floor(cs/100)%60)+(fine?'.'+pad(cs%100):'');
    },
    branch(id) { return BOSSES[id]?.branch ?? 0; },
    plateStart(s) {
      const end=s.phase==='flyby'?this.FLYBY_DURATION:s.phase==='warning'?2.2:
        (s.arrival?.duration || s.sector.intro);
      return end-this.BREAK_TIME-.04;
    },
    PILOT_SIZE:66, HIT_TIME:.105, CRIT_CHANCE:.12, CRIT_MULTIPLIER:2,
    cover(a) {
      const r=.75*this.PILOT_SIZE;
      // Normalized anchors track the pilot on resize. Leave space for the marker.
      const x=Math.max(r+12,Math.min(this.WIDTH-r-12,a.u*this.WIDTH));
      const y=Math.max(r+40,Math.min(this.HEIGHT-r-12,a.v*this.HEIGHT));
      return {x,y,r};
    },
    META: {title: 'ROSTER RIFT', version: '11.0.0'}, CONFIG: {saveKey:'ironman_swarm_save_v1'},
    AUDIO: {master: .80, music: .84, sfx: .82},
    BASE_WIDTH: 420, BASE_HEIGHT: 740, WIDTH: 420, HEIGHT: 740, CORE: 5.5, GRAZE: 24, TRACKING: 1.15,
    // Integrate the time ramp analytically so pause, speed changes and replay
    // all advance the sea, pressure front and pilot by exactly the same amount.
    VIRGINIA:{impact:2.13,end:8.1,caption:7.05},
    seaTime(age) {
      const t=age-this.VIRGINIA.impact;
      if(t<=0) return t;
      const start=Math.min(t,.1), release=Math.max(0,t-2.6), ramp=Math.min(1.4,release);
      return .16*t+.84*(start-5*start*start+ramp*ramp/2.8+release-ramp);
    },
    seaFollow(k) {
      const t=Math.min(1,Math.max(0,this.seaTime(k.age)/1.36));
      return Math.max(0,.70-k.impactY)*this.HEIGHT*t*t*(3-2*t);
    },
    // Final detonation on the unscaled cutscene timeline.
    // The false clear runs its usual entrance and then holds at full opacity.
    // Clock, portrait, audio and HUD all release from that same held frame.
    COMMAND_ENTRY:{hold:3.05,identify:4.65,flight:7.2,short:2.2},
    commandTime(s) {
      return s.cutIns?Math.max(Math.min(s.clock,1.07),s.clock-this.COMMAND_ENTRY.hold):s.clock;
    },
    COMMAND_FINISH:{hold:.18,slow:.09,chain:[.22,.78,1.37,1.95,2.44,2.91],burst:3.48,recover:4.12,end:5.45},
    finishAt(def) { return def.id==='usa_af1'?this.COMMAND_FINISH.burst:!def.mid?1.54:def.id==='usa_apache'?.70:def.id==='usa_sub'?.648:.91; },
    // Combat runs in local forward coordinates. Only the Raptor can swap ends.
    reversed(s) { return !!(s.boss?.rear || s.falling?.rear); },
    REAR_CUT:2.24,
    SP_CAP:150, RETURN_TIME:.58, SHIELD_TIME:3,
    GUIDED:12, MIRROR_HITS:6, MIRROR_DAMAGE:930,
    // A solid chevron is a live round. Other payloads are hazardous only on impact.
    payloadX(h,u,bend=h.bend) {
      const turn=h.wire?Math.sin(u*2*Math.PI)*h.wire:0;
      return h.x0+(h.x1-h.x0)*u+4*(bend+turn)*u*(1-u);
    },
    flightContact:h=>!!h.ordnance && h.kind!=='shell',
    PWR:[1.3,2.45,3.85,5.4,6.5,7.5,8.5,9.5,10.5], ARMOR_POWER, actions, INFINITY_RADIUS:116, INFINITY_SLOW:.4, REVIVE_SP:80, PURPLE_CHARGE:2, PURPLE_DAMAGE:22000, VOID_STUN:3, PILOTS, SUITS, ITEMS, SKILLS, THREAT:'#ff1460', CHAPTERS, BOSSES,
    CAMPAIGN_PILOTS:['kizaru'], DEFAULT_SUIT: 'kizaru', DEFAULT_STAGE: 0, DEFAULT_DIFFICULTY: 'standard',
    DIFFICULTIES: {
      standard: {name: 'STANDARD', speed: 1, hp: 1.15, usaBossScale:1, launch:VIRGINIA_LAUNCH_SECONDS, supply:.64},
      overload: {name: 'OVERLOAD', speed: 1.16, hp: 1.5, usaBossScale:1.5, launch:VIRGINIA_LAUNCH_SECONDS, supply:.41},
      apocalypse: {name: 'APOCALYPSE', speed: 1.31, hp: 2, usaBossScale:2, launch:VIRGINIA_LAUNCH_SECONDS, supply:.22}
    }
  };
})();
