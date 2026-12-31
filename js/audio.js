/**
 * ROSTER RIFT
 * js/audio.js — 로컬 샘플과 실시간 신디사이저를 함께 사용하는 Web Audio 엔진
 *
 * 키자루(광속 레이저·팔척경 굴절음),
 * 고죠 사토루(창 중력음·혁 척력파·허식 자 공간 소멸음·영역전개 무량공처 차임),
 * 보스 다층 장갑 파괴음 및 적 저격 락온 경고음까지 실시간 합성합니다.
 */
window.IronGame = window.IronGame || {};

(function () {
  'use strict';

  var cfg = window.IronGame.Data.AUDIO;
  var ctx = null;
  var intensity = 'normal';
  var banks = {};
  const decoded=new Map(), offsets=new Map();
  let pending=null, bossCue='abyss';
  var sectorKey=null, arrivalSound=null, sectorTrack=null;
  var musicLevel = 0.7, effectsLevel = 0.85;
  var pendingResume = false;
  var masterGain = null;
  var sfxGain = null;
  var bgmGain = null;
  var muted = false;
  var unlocked = false;
  var bgmActive = false;

  var lastPlayMap = {};

  var noiseBuffer = null;
  var menuActive=false, crash=null;

  function ensureContext() {
    if (ctx && ctx.state !== 'closed') {
      return true;
    }
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      bgmGain = ctx.createGain();
      masterGain.gain.value = muted || document.hidden ? 0 : cfg.master;
      sfxGain.gain.value = cfg.sfx * effectsLevel;
      bgmGain.gain.value = bgmActive ? cfg.music : 0;

      var limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.15;
      masterGain.connect(limiter);
      limiter.connect(ctx.destination);
      prepareSamples();

      sfxGain.connect(masterGain);
      defeatMix=ctx.createGain();
      bgmGain.connect(defeatMix);defeatMix.connect(masterGain);

      buildNoiseBuffer();
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function buildNoiseBuffer() {
    if (!ctx || noiseBuffer) return;
    try {
      var length = Math.floor(ctx.sampleRate * 0.6);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch (e) {
      noiseBuffer = null;
    }
  }

  function unlock() {
    if (unlocked && ctx?.state==='running') return;
    if (!ensureContext()) return;
    unlocked = true;
    if (ctx.state !== 'running' && !pendingResume) {
      pendingResume = true;
      ctx.resume().then(function () {
        pendingResume = false;
        syncBgm();
      }, function () { pendingResume = false; });
    }
    syncBgm();
  }

  function canPlay(key, minGapMs) {
    if (muted || document.hidden || !unlocked || !ctx || ctx.state === 'closed') return false;
    var now = performance.now();
    if (minGapMs && lastPlayMap[key] && now - lastPlayMap[key] < minGapMs) {
      return false;
    }
    lastPlayMap[key] = now;
    return true;
  }

  function playTone(type, freqStart, freqEnd, duration, volume, delay, dest) {
    if (!ctx) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(gain);
      gain.connect(dest || sfxGain);
      osc.start(t0);
      osc.stop(t0 + duration + 0.015);
    } catch (e) {}
  }

  function playNoise(duration, volume, filterType, cutoffStart, cutoffEnd, delay, dest) {
    if (!ctx || !noiseBuffer) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      var filter = ctx.createBiquadFilter();
      filter.type = filterType || 'lowpass';
      filter.frequency.setValueAtTime(cutoffStart || 900, t0);
      if (cutoffEnd) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, cutoffEnd), t0 + duration);
      }

      var gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest || sfxGain);

      src.start(t0);
      src.stop(t0 + duration + 0.02);
    } catch (e) {}
  }

  // [키자루 전용] 광속 레이저 & 팔척경 곡옥 사운드
  function playKizaruLaser() {
    if (!canPlay('kizaruLaser', 62)) return;
    playTone('sine', 2450, 780, 0.10, 0.15, 0);
    playTone('triangle', 1520, 3100, 0.06, 0.10, 0);
    playNoise(0.08, 0.09, 'highpass', 3200, 1400, 0.01);
  }

  // One sustained tone at P10, including changes of target.
  let beam=null;
  function guidedBeam(power=0,contact=false) {
    if (power!==window.IronGame.Data.SUITS.kizaru.maxPower || !unlocked || muted || document.hidden || !effectsLevel ||
        !ctx || ctx.state!=='running') {
      if (!beam) return;
      const {source,bus}=beam;
      beam=null;
      mix(bus,0,.014);
      source.stop(ctx.currentTime+.085);
      return;
    }
    if (beam && beam.source.context!==ctx) beam=null;
    if (beam && beam.contact===contact) return;
    const rate=1.128, cutoff=contact?4240:2590;
    const now=ctx.currentTime;
    if (!beam) {
      const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), bus=ctx.createGain();
      source.buffer=banks.guidedBeam ||= window.IronGame.Synthesis.guidedBeam(ctx);
      source.loop=true;
      filter.type='lowpass';
      filter.frequency.value=cutoff;
      filter.Q.value=.4;
      bus.gain.value=0;
      source.connect(filter);filter.connect(bus);bus.connect(sfxGain);
      source.onended=()=>{source.disconnect();filter.disconnect();bus.disconnect();};
      source.playbackRate.setValueAtTime(rate*.56,now);
      source.playbackRate.setTargetAtTime(rate,now,.038);
      source.start(now);
      beam={source,filter,bus,contact};
    } else {
      beam.filter.frequency.setTargetAtTime(cutoff,now,.045);
      beam.contact=contact;
    }
    mix(beam.bus,contact?.205:.175,.026);
  }

  // [키자루 전용] 팔척경 거울 반사 광속 이동음
  function playKizaruWarp() {
    if (!canPlay('kizaruWarp', 100)) return;
    var notes = [1174.66, 1760.00, 2349.32, 3520.00];
    for (var i = 0; i < notes.length; i++) {
      playTone('sine', notes[i], notes[i] * 1.12, 0.09, 0.15, i * 0.024);
    }
    playNoise(0.14, 0.14, 'highpass', 3800, 1600, 0);
  }

  // [고죠 사토루 전용] 술식순전 창(蒼) 인력 공명음 & 반전 혁(赫) 척력 파열음
  function playGojoBlue() {
    if (!canPlay('gojoBlue', 120)) return;
    playTone('sine', 340, 92, 0.28, 0.22, 0);
    playTone('triangle', 680, 190, 0.25, 0.12, 0.02);
  }

  function playGojoRed() {
    if (!canPlay('gojoRed', 120)) return;
    playTone('sawtooth', 140, 620, 0.09, 0.18, 0);
    playTone('sine', 210, 38, 0.28, 0.28, 0.05);
    playNoise(0.22, 0.24, 'bandpass', 1600, 260, 0.04);
  }

  // [고죠 사토루 전용] 허식 『자(茈)』 공간 소멸 사운드
  function playHollowPurple() {
    if (!canPlay('purple', 180)) return;
    playTone('sine', 440, 110, 0.42, 0.25, 0);
    playTone('sawtooth', 880, 165, 0.38, 0.17, 0.02);
    playTone('triangle', 1320, 220, 0.35, 0.16, 0.04);
    playNoise(0.36, 0.24, 'bandpass', 2400, 320, 0.02);
  }

  // [고죠 사토루 전용] 영역전개 무량공처 발동 사운드
  function playDomainExpansion() {
    if (!canPlay('domain', 450)) return;
    // 정적을 깨는 고역 종소리 차임 + 심연의 서브베이스 드롭
    playTone('sine', 1567.98, 1567.98, 0.65, 0.20, 0);
    playTone('sine', 2349.32, 2349.32, 0.55, 0.14, 0.03);
    playTone('sine', 190, 32, 0.85, 0.40, 0.12);
    playNoise(0.55, 0.22, 'lowpass', 1200, 90, 0.12);
  }

  // A single decoded effects reel keeps the number of mobile audio buffers
  // bounded. Trim a soft tail on every slice and track it for pause / seek.
  const playing=new Map();
  function foley(key,volume,rate=1,delay=0,skip=0,group='combat') {
    if (!ctx || muted || document.hidden || !unlocked) return false;
    const reel=window.IronGame.Foley?.[key];
    const buffer=reel?banks.foley:banks[key];
    if (!buffer) return false;
    const cut=reel || [0,buffer.duration];
    if (skip>=cut[1]) return false;
    const sound=ctx.createBufferSource(), bus=ctx.createGain();
    sound.buffer=buffer;
    sound.playbackRate.value=rate;
    const when=ctx.currentTime+delay, length=cut[1]-skip;
    bus.gain.setValueAtTime(volume,when);
    bus.gain.setValueAtTime(volume,when+length/rate*.83);
    bus.gain.linearRampToValueAtTime(0,when+length/rate);
    sound.connect(bus);bus.connect(sfxGain);
    playing.set(sound,group);
    sound.onended=()=>{playing.delete(sound);sound.disconnect();bus.disconnect();};
    sound.start(when,cut[0]+skip,length);
    return true;
  }
  function silence(group) {
    for(const [sound,tag] of playing) if (!group || tag===group) {
      sound.stop();sound.disconnect();playing.delete(sound);
    }
  }
  function scroll() {
    if (!canPlay('selector',73)) return;
    playNoise(.046,.076,'bandpass',2900,800,0);
    playTone('triangle',875,381,.047,.084,.002);
    playTone('sine',261,142,.061,.111,.013);
  }

  // 보스 다층 장갑 파괴 사운드
  function playLayerBreak() {
    if (!canPlay('layerBreak', 140)) return;
    if (!foley('crush',.63,1.19)) sample('break',.59);
    foley('gravel',.25,1.27,.11);
    playNoise(.24,.17,'bandpass',2200,240,0);
  }

  // 적 원거리/돌진 발사 직전 고대비 락온 경고음
  function playEnemyLockOn() {
    if (!canPlay('lockon', 140)) return;
    playTone('square', 1480, 1720, 0.045, 0.085, 0);
    playTone('square', 1720, 1960, 0.045, 0.085, 0.055);
  }

  let blastCount=0;
  function playExplosion(isBig,water=false) {
    if (!canPlay(isBig ? 'bigExp' : 'exp', isBig ? 110 : 69)) return;
    const shift=[.97,1.12,.93,1.06,1][blastCount++%5];
    const sound=water?'crush':isBig?'rupture':blastCount%3?'burst':'rupture';
    if (foley(sound,isBig?.48:water?.28:.22,shift*(isBig?.95:1.22))) {
      if (water) foley('spray',.16,1.49,.036);
      playTone('sine',isBig?104:156,45,isBig?.36:.15,isBig?.18:.094,0);
      return;
    }
    if (isBig) {
      playNoise(0.38, 0.28, 'lowpass', 920, 95, 0);
      playTone('sine', 135, 34, 0.35, 0.28, 0);
    } else {
      playNoise(0.15, 0.15, 'lowpass', 1100, 180, 0);
      playTone('sine', 165, 52, 0.13, 0.14, 0);
    }
  }

  function playPickup(charged) {
    if (charged) {
      if (!canPlay('charged',350)) return;
      playNoise(.16,.055,'highpass',1400,5200,0);
      playTone('sine',540,1620,.17,.17,0);
      playTone('triangle',1620,1610,.27,.075,.14);
      return;
    }
    if (!canPlay('pickup', 120)) return;
    var notes = [587.33, 739.99, 880.00, 1174.66];
    for (var i = 0; i < notes.length; i++) {
      playTone('triangle', notes[i], notes[i], 0.14, 0.15, i * 0.055);
    }
  }

  function playEvolution() {
    if (!canPlay('evolution', 150)) return;
    var chord = [293.66, 440.00, 587.33, 880.00, 1174.66, 1479.98];
    for (var i = 0; i < chord.length; i++) {
      playTone('sawtooth', chord[i] * 0.98, chord[i], 0.34, 0.09, i * 0.045);
      playTone('sine', chord[i], chord[i] * 1.01, 0.38, 0.10, i * 0.045);
    }
  }

  function playWarning() {
    if (!canPlay('warning', 300)) return;
    for (var i = 0; i < 2; i++) {
      playTone('sawtooth', 620, 410, 0.18, 0.16, i * 0.23);
      playTone('square', 310, 205, 0.18, 0.10, i * 0.23);
    }
  }

  // A short dry impact reads above continuous fire. Vary pitch in sequence
  // without consuming the random draws used for formations or attack order.
  const contact={
    tank:['plate',.84], gun:['plate',1.06], ifv:['rotorHit',.85],
    battery:['steel',1.18], rockets:['skin',.87], train:['plate',.94], flak:['steel',1.15],
    carrier:['steel',.67], landing:['steel',.89], destroyer:['steel',.79],
    frigate:['steel',.94], patrol:['plate',1.19], sub:['depth',.92],
    spaceplane:['plate',1.48],rotor:['rotorHit',1.1], bomber:['skin',.79], jet:['skin',1.17],
    prop:['rotorHit',.91], command:['skin',.92], drone:['skin',1.38], transport:['plate',1.17]
  };
  let tap=0;
  function impact(def,armor) {
    if (!canPlay('armor-contact',119)) return;
    const [name,pitch]=contact[def.kind] || ['plate',1];
    const rate=pitch*[.97,1.08,1,.92,1.03][tap++%5]*(armor?1.14:1);
    if(!foley(name,name==='skin'?.29:.204,rate)) {
      playNoise(.054,.076,'bandpass',3100*pitch,850,0);
      playTone('triangle',(armor?1210:712)*rate,178,.058,.04,.003);
    }
    if (def.kind==='rotor') foley('skin',.102,1.32,.054);
    if (def.kind==='carrier') foley('depth',.138,.73,.024);
    if (def.kind==='jet' || def.kind==='drone') playNoise(.123,.047,'highpass',4100,1850,.009);
    playTone('sine',164*pitch,58*pitch,.098,.063,0);
  }
  // Keep frequent fire short and behind enemy warning sounds. The long
  // envelopes are triggered by the actual release frames, including at 2×.
  function playSaber() {
    if (!canPlay('saber',155)) return;
    playNoise(.14,.116,'bandpass',3560,298,0);
    playTone('sine',1145,307,.125,.057,.009);
    playTone('triangle',268,110,.115,.067,0);
  }
  function playCrayon() {
    if (!canPlay('crayon',98)) return;
    playTone('triangle',472,142,.09,.108,0);
    playNoise(.046,.07,'bandpass',2750,650,0);
  }
  function playCannon() {
    if (!canPlay('air-cannon',143)) return;
    playNoise(.128,.158,'bandpass',1185,211,.013);
    playTone('sine',209,54,.134,.155,0);
  }
  function pilotCue(key) {
    if (!canPlay('pilot-'+key,64)) return;
    switch(key) {
      case 'slash': case 'gryphon': case 'haki':
        foley('skin',.26,1.42);
        playNoise(.31,.2,'bandpass',320,4690,0);
        playTone('sine',89,366,.37,.19,0);
        playTone('sine',1227,1915,.42,.061,.013);
        break;
      case 'slice':
        playNoise(.28,.3,'highpass',950,3700,0);
        playTone('triangle',850,74,.24,.28,.028);
        foley('gust',.26,2.1);
        break;
      case 'roar':
        foley('crush',.48,.75);
        playTone('sine',139,31,.68,.36,.05);
        playNoise(.58,.28,'lowpass',2870,100,.05);
        break;
      case 'shield': case 'crayon': case 'rainbow':
        for(let i=0;i<4;i++) {
          playTone('sine',370+i*207,970+i*175,.138,.105,i*.062);
          playNoise(.08,.058,'highpass',4700,790,i*.062);
        }
        break;
      case 'zip': case 'pop':
        playTone('sine',1321,key==='zip'?3010:429,.139,.117,0);
        playNoise(.086,.085,'bandpass',2174,469,.016);
        break;
      case 'rocket':
        playNoise(.29,.24,'bandpass',1697,420,0);
        playTone('sine',169,48,.22,.28,0);
        break;
      case 'burst':
        playTone('triangle',742,199,.396,.161,0);
        playTone('sine',1484,398,.41,.096,.012);
        playNoise(.39,.205,'bandpass',1177,4800,.02);
        break;
      case 'door': case 'pocket':
        foley('skin',.24,1.75);
        for(const hz of [790,1552,2386]) playTone('sine',hz,hz*.98,.6,.083,.06);
        playNoise(.34,.14,'highpass',4080,830,.08);
        break;
      case 'rebound':
        playTone('sine',438,1505,.123,.149,0);
        playNoise(.15,.14,'bandpass',2608,400,.02);
        break;
      case 'air':
        playNoise(.27,.185,'bandpass',334,2905,0);
        playTone('sine',120,425,.268,.145,0);
        break;
      case 'cannon':
        foley('gust',.49,1.63);
        playTone('sine',209,32,.49,.39,0);
        playNoise(.44,.28,'bandpass',2317,162,.011);
        break;
    }
  }

  function playPlayerHit() {
    if (!canPlay('phit', 120)) return;
    foley('burst',.47,.81);
    playNoise(0.16, 0.22, 'bandpass', 580, 140, 0);
    playTone('sawtooth', 190, 68, 0.16, 0.20, 0);
  }

  // Shattering light and falling, detuned resonance, keyed to the pilot.
  function fall(pilot,last,pace=1) {
    if (!canPlay('fall',140)) return;
    const yellow=pilot==='kizaru', k=1/pace;
    if (yellow) playTone('sine',1520,138,.34*k,.085,.025*k);
    if (pilot==='shanks') {
      foley('skin',.36,.68*pace);
      playNoise(.54*k,.19,'highpass',820,5800,.11*k);
      playTone('sine',980,108,.52*k,.19,.13*k);
    } else if (pilot==='shinchan') {
      for(let i=0;i<5;i++) playTone('triangle',940-i*139,188,.155*k,.13,i*.092*k);
      playNoise(.19*k,.16,'bandpass',1915,328,.52*k);
    } else if (pilot==='doraemon') {
      for(const hz of [1181,2364,3489]) playTone('sine',hz,hz*.72,.65*k,.085,.14*k);
      playTone('triangle',210,59,.54*k,.125,.12*k);
    } else {
      foley(yellow?'skin':'crush',.32,(yellow?1.15:.75)*pace,.04*k);
      foley(yellow?'gravel':'gust',.36,(yellow?1.71:1.24)*pace,.19*k);
      playNoise(.54*k,.16,yellow?'highpass':'bandpass',yellow?5740:1150,90,.06*k);
      for(let i=0;i<4;i++) {
        const pitch=(yellow?2270:750)*(1-.17*i);
        playTone('sine',pitch,pitch*.37,.18*k,.085,(.12+i*.079)*k);
      }
    }
    playTone('triangle',139,last?23:56,.68*k,.22,.1*k);
    if (last) {
      playTone('sine',113,28,.7*k,.33,.43*k);
      playNoise(.4*k,.15,'lowpass',410,46,.48*k);
    } else playTone('sine',174,726,.205*k,.098,.48*k);
  }

  function playUiClick() {
    if (!canPlay('ui', 30)) return;
    playTone('triangle', 640, 174, .078, .17, 0);
    playNoise(.047,.11,'bandpass',3600,920,0);
    playTone('sine', 1230, 1370, .052, .064, .024);
  }

  function playDeparture() {
    if (!canPlay('departure', 100)) return;
    playNoise(0.23, 0.33, 'bandpass', 410, 4800, 0);
    playTone('triangle', 100, 860, 0.14, 0.19, 0);
    playTone('sine', 172, 39, 0.22, 0.3, 0.055);
  }

  function playChainExplosion() {
    if (!canPlay('detonate', 60)) return;
    playNoise(0.46, 0.42, 'lowpass', 4800, 110, 0.012);
    playTone('triangle', 920, 75, 0.105, 0.22, 0);
    playTone('sine', 162, 32, 0.47, 0.37, 0.025);
    playNoise(0.2, 0.13, 'bandpass', 2200, 400, 0.135);
  }

  function mix(bus, value, seconds) {
    if (!ctx || !bus) return;
    var now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(value, now, seconds);
  }

  function setBgmIntensity(mode,mid=false) {
    if (mode!=='normal' && mode!=='intense' && mode!=='intercept' && mode!=='anthem') return intensity;
    if (mode==='anthem' && intensity!==mode) offsets.delete(mode);
    intensity=mode;
    bossCue=mid?'crisis':'abyss';
    syncBgm();
    return intensity;
  }

  // Avoid Uint8Array.from's intermediate array of millions of characters.
  function bytes(data) {
    const raw=atob(data), chunk=new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) chunk[i]=raw.charCodeAt(i);
    return chunk.buffer;
  }
  function prepareSamples() {
    banks={};sectorTrack=null;pending=null;
    decoded.clear();
    const engine=ctx;
    for (const [key,data] of Object.entries(window.IronGame.Samples || {})) {
      engine.decodeAudioData(bytes(data),buffer=>{
        if (ctx===engine) banks[key]=buffer;
      },()=>{}); // Synthesis is always available on browsers without MP3.
    }
  }

  function sample(key, gain) {
    if (!banks[key] || !canPlay('clip-' + key, 300)) return;
    var clip = ctx.createBufferSource(), bus = ctx.createGain();
    clip.buffer = banks[key];
    bus.gain.value = gain;
    clip.connect(bus); bus.connect(sfxGain);
    clip.start();
  }

  // 게임 시계와 비행음의 차이가 커진 경우에만 오프셋을 맞춰 다시 시작한다.
  var jet = null, jetStart = 0, flying = false;
  function stopFlyby() {
    if (jet) { jet.stop(); jet.disconnect(); jet=null; }
    flying=false;
    syncBgm();
  }
  function flyby(offset,pace=1) {
    if (!ctx || !unlocked || !bgmActive) return;
    if (!flying) { flying=true; syncBgm(); }
    if (!banks.flyby || offset>=banks.flyby.duration) return;
    if (jet && jet.playbackRate.value===pace && Math.abs((ctx.currentTime-jetStart)*pace-offset)<.16*pace) return;
    if (jet) { jet.stop(); jet.disconnect(); }
    jet=ctx.createBufferSource();
    jet.buffer=banks.flyby;
    const tail=ctx.createGain();
    tail.gain.setValueAtTime(offset<4.9?1:.42,ctx.currentTime);
    if (offset<4.9) {
      tail.gain.setValueAtTime(1,ctx.currentTime+(4.9-offset)/pace);
      tail.gain.linearRampToValueAtTime(.42,ctx.currentTime+(5.26-offset)/pace);
    }
    jet.connect(tail);tail.connect(sfxGain);
    jet.playbackRate.value=pace;
    jetStart=ctx.currentTime-offset/pace;
    jet.start(0,offset);
  }

  function setSector(key,mode=intensity) {
    intensity=mode;
    sectorKey=key;
    syncBgm();
  }
  function stopTrack(fade) {
    if (!sectorTrack) return;
    const {key,track,bus,origin}=sectorTrack;
    offsets.set(key,(ctx.currentTime-origin)%track.buffer.duration);
    mix(bus,0,fade);
    track.stop(ctx.currentTime+fade*6);
    sectorTrack=null;
  }
  // Only one decode in flight. An out-of-date completion never changes the
  // selected cue, even after a rapid review seek or a pause during loading.
  function loadMusic(key) {
    if (pending) return;
    pending=key;
    const engine=ctx;
    const done=buffer=>{
      if (engine!==ctx || pending!==key) return;
      if (!buffer) {
        const synth=window.IronGame.Synthesis;
        if (key==='anthem' && window.IronGame.AnthemNotes) buffer=synth.anthem(ctx);
        else if (key==='title') buffer=synth.title(ctx);
        else buffer=synth.sector(ctx,key==='crisis'?'AIR FORCE':key==='abyss' || key==='anthem'?'FINAL':key);
      }
      decoded.set(key,buffer);
      if (decoded.size>2) decoded.delete(decoded.keys().next().value);
      pending=null;
      syncBgm();
    };
    const data=window.IronGame.Music?.[key];
    if (!data) { done(null);return; }
    try {
      engine.decodeAudioData(bytes(data),done,()=>done(null));
    } catch { done(null); }
  }
  function syncSector(key) {
    if (!key) { stopTrack(.023);return; }
    if (sectorTrack?.key===key) return;
    const buffer=decoded.get(key);
    if (!buffer) { loadMusic(key);return; }
    decoded.delete(key);decoded.set(key,buffer);
    stopTrack(.22);
    const track=ctx.createBufferSource(),bus=ctx.createGain();
    track.buffer=buffer;track.loop=true;
    track.connect(bus);bus.connect(bgmGain);bus.gain.value=0;
    track.onended=()=>{track.disconnect();bus.disconnect();};
    const now=ctx.currentTime,offset=(offsets.get(key)||0)%buffer.duration;
    track.start(now,offset);
    sectorTrack={key,track,bus,origin:now-offset};
    mix(bus,key==='ARMY'?1.15:key==='crisis'||key==='abyss'?1.07:1,.22);
  }

  function stopApproach() {
    if (arrivalSound) { arrivalSound.stop(); arrivalSound.disconnect(); arrivalSound=null; }
  }
  function approach(id,offset,pace=1) {
    if (!ctx || !unlocked || !bgmActive) return;
    if(id==='link_j20'){
      stopApproach();
      for(const [at,key,gain,pitch] of [[0,'gust',.19,.63],[.68,'turbine',.28,1.24],
        [1.22,'gust',.32,1.37],[1.53,'depth',.14,1.6],[1.67,'turbine',.22,.74],[2.13,'gust',.13,.68]]){
        const t=at-offset;
        foley(key,gain,pitch*pace,Math.max(0,t/pace),Math.max(0,-t*pitch),'approach');
      }
      return;
    }
    if(id==='usa_blackbird'){
      stopApproach();
      for(const [at,key,gain,pitch] of [[.12,'gust',.13,.7],[.91,'turbine',.16,.68],[1.65,'gust',.23,.92],[2.36,'turbine',.25,.88],[2.92,'gust',.26,1.06]]){
        const t=at-offset;
        foley(key,gain,pitch*pace,Math.max(0,t/pace),Math.max(0,-t*pitch),'approach');
      }
      return;
    }
    if (id==='usa_apache') {
      // The loop continues into combat. Pause/resume restores the approach pitch.
      rotor(true);
      if (blades && offset<1.52) {
        const ramp=.65+.35*offset/1.52;
        blades.playbackRate.setValueAtTime(ramp,ctx.currentTime);
        blades.playbackRate.linearRampToValueAtTime(1,ctx.currentTime+(1.52-offset)/pace);
        playNoise(.56,.22,'lowpass',350,2000,0);
        playTone('triangle',79*ramp,79,(1.52-offset)/pace,.14,0);
      }
      return;
    }
    const def=window.IronGame.Data.BOSSES[id],span=def?.intro;
    if (!span || offset>=span) return;
    if (def.fusion) {
      // Match the camera cuts and detents. All sources belong to the approach
      // bus so that pause, seek and rate changes cancel pending cues together.
      stopApproach();
      const cue=(at,key,gain,pitch)=>{
        const t=at-offset;
        foley(key,gain,pitch*pace,Math.max(0,t/pace),Math.max(0,-t*pitch),'approach');
      };
      cue(0,'gust',.47,.59);
      for (const [i,t] of [1.84,2.96,4.08].entries()) {
        cue(t,'gust',.38,1.07+i*.16);
        cue(t+.24,'skin',.19,.7+i*.21);
      }
      // The fold, sliding rack and two-stage locks use the same clock
      // as the hinges. Short offsets keep the second pawl audible.
      for (const t of [2.04,3.16,4.28]){
        cue(t,'steel',.13,1.34);
        cue(t+.38,'gust',.23,1.77);
        cue(t+.92,'plate',.18,1.48);
      }
      const {keel,yoke,left,right,bolt,ignition}=window.IronGame.Trident.contacts;
      cue(5.2,'turbine',.18,.65);
      cue(6.25,'steel',.21,.74);
      cue(6.88,'skin',.17,1.59);
      cue(7.04,'plate',.21,1.12);
      cue(7.19,'gust',.27,1.03);
      cue(7.73,'groan',.14,1.32);
      cue(8.56,'gust',.19,.94);
      cue(9.04,'steel',.21,1.29);
      cue(10.06,'gust',.37,.86);
      for (const [i,t] of [6.18,6.28,keel,yoke,9.46,left,10.94,11.36,bolt].entries()) {
        const hard=t===keel || t===left || t===bolt;
        cue(t-.15,'skin',.14,1.35-(i%3)*.18);
        cue(t,'plate',hard?.41:.22,hard?.68:1.16);
        cue(t+.058,'steel',hard?.22:.11,1.49);
        if(hard)cue(t,'depth',.27,.77);
      }
      cue(right,'plate',.32,.91);cue(right+.075,'steel',.22,1.17);
      for(let j=0;j<4;j++)cue(right+.085+j*.08,'skin',.09+.02*(j%2),1.66-j*.12);
      cue(11.26,'steel',.17,1.08);
      cue(bolt+.06,'groan',.17,1.63);
      cue(11.83,'turbine',.19,.68);cue(11.99,'turbine',.16,.89);
      cue(11.89,'beam',.49,1.08);cue(12.32,'gust',.51,.46);
      cue(ignition,'crush',.54,.68);
      cue(12.83,'burst',.38,.69);cue(13.32,'beam',.22,.47);
      return;
    }
    if (def.orbital) {
      stopApproach();
      const cues=[[0,'beam',.29,.38],[.61,'plate',.21,.64],[1.18,'plate',.21,.82],
        [1.92,'beam',.23,1.18],[2.48,'beam',.17,1.48]];
      for (const [at,key,gain,pitch] of cues) {
        const time=at-offset;
        foley(key,gain,pitch*pace,Math.max(0,time/pace),Math.max(0,-time*pitch),'approach');
      }
      return;
    }
    // Cache reusable hull profiles rather than hundreds of stereo buffers.
    const family=id==='usa_raider'?id:def.kind==='sub'?'sub':
      def.medium==='sea'?'usa_ford':def.medium==='land'?'usa_abrams':def.kind==='rotor'?'rotor':'jet';
    if (offset<.04 && def.world) {
      const f=1+(def.index%9-4)*.05;
      if (window.IronGame.Data.isStealth(def.hull)) {
        foley('beam',.27,2.03*f*pace,span*.36/pace,0,'approach');
      } else if(def.kind==='tank' || def.kind==='gun') foley('plate',.33,.78*f*pace,span*.69/pace,0,'approach');
      else if(def.kind==='rotor') foley('stall',.31,1.32*f*pace,span*.25/pace,0,'approach');
      else if(def.kind==='sub')foley('depth',.37,.91*f*pace,span*.17/pace,0,'approach');
      else if(def.medium==='sea')foley('spray',.31,.9*f*pace,span*.51/pace,0,'approach');
      else foley('gust',.36,1.2*f*pace,span*.46/pace,0,'approach');
    }
    const key='entry_'+family+'_'+span;
    stopApproach();
    if (id==='usa_sub') {
      for(const [phase,key,gain,pitch] of [[.19,'depth',.28,.83],[.38,'groan',.24,1.16],[.54,'spray',.47,.89],[.69,'spray',.25,1.15]]){
        const delay=phase*span-offset;
        foley(key,gain,pitch*pace,Math.max(0,delay/pace),Math.max(0,-delay*pitch),'approach');
      }
    }
    if (id==='usa_nighthawk' && offset<1.56) {
      for (let j=0;j<5;j++) {
        const delay=(.22+.189*j-offset)/pace;
        if (delay>=0) foley('plate',.085-.009*j,(1.57-.17*j)*pace,delay,0,'approach');
      }
      foley('beam',.27,.57*pace,(1.56-offset)/pace,0,'approach');
      foley('plate',.36,.84*pace,(1.71-offset)/pace,0,'approach');
    }
    banks[key]=banks[key] || window.IronGame.Synthesis.approach(ctx,family,span);
    arrivalSound=ctx.createBufferSource();
    arrivalSound.buffer=banks[key];
    arrivalSound.playbackRate.value=pace;
    arrivalSound.connect(sfxGain);
    arrivalSound.start(0,offset);
  }

  function title(active) {
    menuActive=active;
    syncBgm();
  }
  // The music duck is independent of the user's volume. Cancel it on seek.
  let defeatMix;
  function stopDefeat() {
    if (defeatMix) {
      const now=ctx.currentTime;
      defeatMix.gain.cancelScheduledValues(now);
      defeatMix.gain.setTargetAtTime(1,now,.045);
    }
    silence('defeat');
    if (crash) { crash.stop(); crash.disconnect(); crash=null; }
  }
  // Anchor the last pressure wave to the large explosion. Timeline seeking
  // restarts a layer at its progressed offset and never repeats the attack.
  function defeat(id,offset=0,pace=1) {
    const def=window.IronGame.Data.BOSSES[id];
    const finale=id==='usa_af1'?window.IronGame.Data.COMMAND_FINISH:null;
    if (!ctx || !def || !unlocked || !bgmActive || offset>=(finale?.end??def.sinking?.end??(def.mid?1.48:2.24))) return;
    stopDefeat();
    const {kind,medium,mid}=def, water=medium==='sea', air=medium==='air';
    const last=def.country==='USA'?window.IronGame.Data.finishAt(def):mid?.91:1.54, shape=.96+(def.index%7)*.014;
    function layer(at,name,volume,speed=1) {
      const start=at-offset, pitch=speed*shape;
      foley(name,volume,pitch*pace,Math.max(0,start/pace),Math.max(0,-start*pitch),'defeat');
    }
    if (def.country==='USA') {
      const now=ctx.currentTime, release=last+.27;
      if (offset<release) {
        defeatMix.gain.setTargetAtTime(finale?.66:.34,now,.043);
        defeatMix.gain.setTargetAtTime(1,now+(release-offset)/pace,.29/pace);
      }
      // Preserve the thump on phones and the low tail on headphones.
      const rate=mid?1.18:water?.88:def.branch===3?.82:air?1.06:.96;
      layer(last,'collapse',mid?.79:.96,rate);
      layer(mid?.075:.105,'burst',mid?.38:.53,mid?1.06:.84);
      layer(last+.095,water?'depth':air?'dive':'gravel',.32,.81);
    }
    layer(.016,contact[kind]?.[0]||'plate',.47,.86);
    if (def.sinking) {
      const at=def.sinking.burst;
      layer(.04,'burst',.39,1.23); layer(.22,'groan',.42,.81);
      layer(.48,'rupture',.37,1.18); layer(at,'collapse',.86,.92);
      layer(at+.08,'depth',.47,.75); layer(at+.24,'spray',.56,.86);
      layer(at+.73,'steel',.18,.68); layer(at+.91,'spray',.31,1.13);
      return;
    }
    if (def.orbital) {
      layer(.13,'beam',.46,.69);
      layer(.39,'rupture',.41,1.54);
      layer(.62,'plate',.26,.86);
      layer(.94,'depth',.55,.72);
      return;
    }
    if (finale) {
      finale.chain.forEach((at,i)=>{
        layer(at,i<4?'turbine':'groan',.32,1.18-i*.105);
        layer(at+.028,i%2?'rupture':'burst',.26+i*.033,1.15-.083*i);
      });
      layer(last-.53,'beam',.35,.89);
      layer(last+.18,'thunder',.61,.59);
      layer(last+.38,'skin',.43,.73);
      layer(last+.61,'gust',.49,.71);
    } else if (id==='usa_apache') {
      banks.brakeRotor ||= window.IronGame.Synthesis.brakeRotor(ctx);
      layer(0,'brakeRotor',.92,1/shape);
      layer(0,'brake',.59,1.36);
      layer(.61,'plate',.47,.76);
    } else if (id==='usa_blackbird') {
      layer(.018,'stall',.43,1.32);
      layer(.112,'turbine',.31,1.46);
      layer(.29,'skin',.31,.82);
      layer(.42,'gust',.26,1.24);
    } else if (id==='usa_nighthawk') {
      layer(.033,'beam',.23,1.39);
      layer(.19,'plate',.31,.98);
      layer(.31,'skin',.32,1.27);
      layer(.49,'steel',.27,.75);
    } else if (kind==='rotor') {
      layer(.01,'stall',.48,1.29);layer(.44,'skin',.41,.72);
    } else if (kind==='sub') {
      layer(.04,'depth',.44,.71);layer(.34,'spray',.56,1.11);
    } else if (water) {
      layer(.023,'groan',.53,kind==='carrier'?.93:1.37);
      layer(.59,'spray',.46,1.29);
    } else if (air) {
      layer(.09,'turbine',.44,kind==='bomber'?.88:1.16);
      layer(.36,'dive',mid?.19:.24,kind==='drone'?1.59:1.19);
    } else {
      layer(.09,'crush',.49,1.21);layer(.35,'gravel',.39,.87);
      if (kind!=='tank') layer(.61,'burst',.32,1.23);
    }
    if (def.branch===3 && !mid) layer(.56,'beam',.28,1.6);
    layer(last,mid?'rupture':'thunder',mid?.54:.63,mid?1.14:water?.87:1.05);
    // Keep the four original low-end layers as a quiet underlay. Odd-sized
    // midboss exits use their own mechanical sequence at native pitch.
    if (mid && banks.foley) return;
    const profile=def.branch===3?'usa_f47':air?'usa_raider':water?'usa_ford':'usa_abrams';
    banks[profile]=banks[profile] || window.IronGame.Synthesis.defeat(ctx,profile);
    crash=ctx.createBufferSource();
    crash.buffer=banks[profile];
    const rate=pace*(finale?2.24/finale.end:mid?2.24/1.48:1);
    crash.playbackRate.value=rate;
    const bed=ctx.createGain();bed.gain.value=banks.foley?.43:.88;
    crash.connect(bed);bed.connect(sfxGain);
    crash.start(0,offset*rate/pace);
  }

  function syncBgm() {
    if (!ctx || !unlocked) return;
    const active=!muted && !document.hidden && musicLevel>0;
    const key=menuActive?'title':bgmActive && intensity!=='intercept' && sectorKey?(intensity==='anthem'?'anthem':intensity==='intense'?bossCue:sectorKey):null;
    syncSector(active?key:null);
    mix(bgmGain,active && key?cfg.music*musicLevel*(flying?.18:1):0,active?.05:.008);
  }

  function levels(music, effects) {
    musicLevel = music / 100; effectsLevel = effects / 100;
    if (!effectsLevel) guidedBeam();
    mix(sfxGain, cfg.sfx * effectsLevel, 0.025);
    syncBgm();
  }

  function graze(count=1) {
    if (!canPlay('graze', 140)) return;
    playNoise(0.09, 0.13, 'bandpass', 900, 5600, 0);
    const pitch=1+.055*Math.min(7,count-1);
    playTone('sine',980*pitch,2040*pitch,.12,.09,.015);
  }

  function startBgm() {
    menuActive=false;
    bgmActive = true;
    syncBgm();
  }

  var blades=null;
  function rotor(on) {
    if (blades) {
      blades.stop();blades.disconnect();blades=null;
    }
    if (!on || !ctx || !unlocked || !bgmActive) return;
    banks.rotor=banks.rotor || window.IronGame.Synthesis.rotor(ctx);
    blades=ctx.createBufferSource();
    blades.buffer=banks.rotor;blades.loop=true;
    blades.connect(sfxGain);blades.start();
  }

  // Short attack cues share the effects volume.
  function abramsShot() {
    banks.abrams ||= window.IronGame.Synthesis.abrams(ctx);
    const rate=1+.042*Math.sin(ctx.currentTime*13);
    const trim=.7;
    foley('abrams',.89*trim,rate);
    foley('bore',.43*trim,rate);
    foley('plate',.37*trim,rate*.72,.092);
    foley('thunder',.22*trim,rate*.91,.145);
  }
  function signature(kind,bore=false,single=false) {
    if (!canPlay('pattern-'+kind,single?35:100)) return;
    if (bore) return abramsShot();
    switch (kind) {
      case 'tridentPitch':
        foley('turbine',.22,.77);foley('gust',.21,1.18,.1);break;
      case 'tridentFocus':
        foley('plate',.22,.76);foley('beam',.24,.65,.04);
        for(const f of [135,178,260])playTone('sine',f,844,1.13,.084,.05);
        playNoise(.86,.09,'bandpass',480,4100,.15);break;
      case 'tridentLance':
        foley('crush',.43,.71);foley('beam',.52,.59,.025);
        playTone('sine',112,37,.93,.29,0);
        playNoise(.95,.19,'lowpass',4800,610,.052);break;
      case 'tridentVent':
        foley('steel',.16,1.33);playNoise(.68,.12,'highpass',1700,7200,.03);break;
      case 'dragonSplit':
        playNoise(.46,.075,'bandpass',2800,420,0);
        for(let i=0;i<3;i++)playTone('sine',1220-i*190,940-i*190,.14,.055,i*.13);
        break;
      case 'dragonPass':
        foley('turbine',.18,1.35);foley('gust',.14,.81,.19);
        break;
      case 'dragonBay':
        foley('steel',.09,1.78);
        playTone('triangle',650,244,.19,.05,.053);
        break;
      case 'dragonBreak':
        playNoise(.13,.069,'highpass',1050,4520,0);
        playTone('sine',1280,1700,.23,.03,.13);
        break;
      case 'dragonMiss':
        for(let j=0;j<2;j++)playTone('triangle',440,319,.17,.081,j*.24);
        break;
      case 'dragonFall':
        foley('stall',.29,1.39);foley('gust',.2,.67,.16);
        playTone('triangle',235,39,.82,.074,.01);
        break;
      case 'dragonSplash':
        foley('depth',.39,.88);foley('gust',.34,.78,.08);
        playNoise(.76,.18,'lowpass',3220,203,.01);
        break;
      case 'radarPing':
        playTone('sine',690,592,.16,.05,0);
        break;
      case 'radarLock':
        playTone('sine',770,770,.083,.048,0);
        playTone('sine',1155,1155,.15,.042,.084);
        break;
      case 'orbitReady':
        playTone('sine',365,365,.19,.058,0);
        playTone('sine',730,730,.36,.049,.14);
        break;
      case 'aperture':
        playTone('triangle',160,705,.31,.049,0);
        playNoise(.28,.074,'bandpass',350,1670,0);
        break;
      case 'crosslink':
        playTone('sine',967,482,.22,.041,0);
        playNoise(.31,.087,'bandpass',2300,380,.03);
        break;
      case 'sunbeam':
        foley('beam',.34,1.07);
        playTone('triangle',214,67,.65,.089,0);
        break;
      case 'eject':
        playNoise(.17,.1,'highpass',1240,620,.023);
        playTone('triangle',348,87,.113,.045,0);
        break;
      case 'breaker':
        playNoise(1.42,.21,'lowpass',310,2210,0);
        playNoise(1.16,.11,'bandpass',3180,480,.54);
        break;
      case 'tailwind':
        foley('turbine',.21,1.12);
        playNoise(1.78,.21,'bandpass',125,1630,0);
        playTone('sine',83,212,1.09,.067,.09);
        playTone('triangle',233,92,.83,.041,1.07);
        break;
      case 'runway':
        playNoise(.8,.13,'highpass',210,3090,.04);
        playTone('sine',696,562,.23,.066,.33);
        playTone('sine',366,280,.37,.045,.54);
        break;
      case 'lamp':
        foley('plate',.058,1.93);
        playNoise(.35,.068,'bandpass',222,1540,.02);
        break;
      case 'countdown':
        playTone('sine',859,855,.092,.061,0);
        playTone('sine',1718,1714,.068,.021,.006);
        break;
      case 'liftReady':
        playNoise(.65,.13,'bandpass',3340,691,0);
        playTone('sine',55,61,1.7,.12,.02);
        playTone('sine',818,711,.19,.065,.61);
        playTone('sine',824,719,.19,.06,.93);
        break;
      case 'confirm':
        playTone('sine',632,993,.127,.075,0);
        playTone('triangle',1197,1266,.24,.044,.088);
        break;
      case 'mine':
        playTone('sine',130,39,.44,.21,.03);
        playNoise(.46,.25,'lowpass',2350,117,.01);
        playNoise(.54,.18,'bandpass',640,2220,.06);
        break;
      case 'grazeHull':
        foley('plate',.21,1.38);
        playNoise(.36,.18,'highpass',342,1930,.02);
        playTone('triangle',210,56,.31,.08,.076);
        break;
      case 'staticDrop':
        playNoise(.38,.15,'bandpass',2511,273,.02);
        playTone('triangle',317,118,.15,.07,0);
        break;
      case 'dock':
        playTone('sine',240,1100,.22,.089,0);
        playNoise(.41,.09,'bandpass',181,1750,.025);
        break;
      case 'clamp':
        foley('plate',.173,.82);
        playNoise(.49,.13,'bandpass',2920,647,.05);
        playTone('sine',128,44,.22,.145,.046);
        break;
      case 'ignition':
        playNoise(1.77,.36,'lowpass',108,1780,0);
        playTone('sine',29,63,1.34,.19,.07);
        playNoise(1.22,.21,'bandpass',1140,370,.28);
        break;
      case 'thrust':
        // Partially overlapping envelopes sustain a rumble even at 1x.
        playNoise(.54,.157,'lowpass',512,128,0);
        playNoise(.38,.062,'bandpass',1150,246,.058);
        playTone('sine',57,44,.49,.068,.043);
        break;
      case 'stageSep':
        foley('plate',.18,.83);
        playNoise(.78,.26,'lowpass',3683,180,.08);
        playTone('sine',180,36,.74,.153,.05);
        playNoise(.89,.115,'highpass',650,3090,.18);
        break;
      case 'acquire':
        playTone('sine',1177,545,.37,.077,.05);
        playTone('sine',735,1470,.36,.052,.34);
        break;
      case 'hatchOpen':
        foley('plate',.113,1.21);
        playNoise(.89,.123,'bandpass',3700,760,.12);
        playTone('sine',260,960,.63,.067,.132);
        break;
      case 'heatRush':
        playNoise(.59,.11,'bandpass',490,2160,0);
        playNoise(.54,.13,'lowpass',3070,372,.43);
        playTone('sine',128,46,.41,.069,.46);
        break;
      case 'cloudBreak':
        playNoise(.53,.13,'highpass',620,2400,0);
        playNoise(.55,.105,'lowpass',1440,230,.27);
        break;
      case 'reentry':
        playTone('sine',194,38,.62,.147,0);
        playNoise(1.21,.24,'lowpass',2400,175,.02);
        playNoise(1.46,.16,'bandpass',493,2630,.09);
        break;
      case 'course':
        playNoise(.19,.08,'bandpass',270,1450,0);
        playTone('triangle',257,588,.19,.069,.04);
        break;
      case 'sonarStart':
        playTone('sine',1220,725,.52,.092,0);
        playTone('sine',730,495,.65,.038,.22);
        break;
      case 'gate':
        playNoise(.12,.13,'highpass',1040,4380,0);
        playTone('sine',560,1390,.12,.094,.012);
        break;
      case 'echoFound':
        playTone('sine',486,934,.32,.13,0);
        playTone('sine',935,755,.44,.06,.14);
        break;
      case 'optics':
        playNoise(.42,.14,'bandpass',300,2500,0);
        playTone('sine',285,1120,.29,.089,.02);
        break;
      case 'focus':
        for (let i=0;i<2;i++) playTone('sine',1180,980,.054,.066,i*.089);
        break;
      case 'shutter':
        playNoise(.083,.3,'highpass',4200,1520,0);
        playNoise(.07,.18,'bandpass',790,2100,.089);
        playTone('triangle',365,84,.12,.081,.012);
        break;
      case 'lightsOut':
        playNoise(.39,.21,'lowpass',1500,93,0);
        playTone('sine',410,38,.52,.19,.032);
        break;
      case 'exposed':
        playNoise(.1,.12,'highpass',1400,5600,0);
        playTone('sine',370,840,.16,.094,.022);
        playTone('triangle',841,1120,.19,.066,.12);
        break;
      case 'wingLock':
        for(const pitch of [182,191]) playTone('triangle',pitch,805,.89,.083,0);
        playNoise(1,.19,'bandpass',290,3400,0);
        break;
      case 'thunderRun':
        for(let i=0;i<3;i++) {
          playTone('sine',139,41,.4,.24,i*.19);
          playNoise(.25,.18,'lowpass',1010,137,i*.19);
        }
        break;
      case 'lastDirective':
        playTone('sine',89,32,1.32,.26,0);
        playNoise(1.06,.23,'bandpass',326,4980,0);
        for (let i=0;i<4;i++) playTone('triangle',610,320,.18,.1,.205*i);
        break;
      case 'glide':
        playNoise(.095,.18,'highpass',3300,940,0);
        playTone('sine',1470,340,.82,.065,.028);
        playNoise(.72,.11,'bandpass',3700,590,.1);
        break;
      case 'emals':
        playTone('sine',130,1870,.19,.14,0);
        playNoise(.44,.21,'bandpass',4700,580,.06);
        playTone('triangle',285,59,.32,.13,.085);
        break;
      case 'hellfire':
        playNoise(.09,.36,'highpass',2300,370,0);
        playTone('sine',174,48,.34,.21,0);
        playNoise(.6,.43,'bandpass',610,4200,.035);
        playTone('triangle',1140,305,.71,.09,.045);
        break;
      case 'separate':
        foley('plate',.16,1.76);
        for (const k of [0,.045]) playNoise(.24,.11,'highpass',3100,780,k);
        playTone('sine',946,225,.4,.06,.022);
        break;
      case 'flechette':
        foley('rupture',.22,1.46);
        for(let i=0;i<4;i++) playNoise(.076,.11,'bandpass',4100-i*450,780,.03*i);
        break;
      case 'diamond':
        foley('turbine',.29,.78);
        playNoise(1.18,.16,'bandpass',414,2920,0);
        playNoise(1.24,.14,'highpass',4150,650,.72);
        break;
      case 'induction':
        playTone('sine',790,118,.155,.109,0);
        playNoise(.146,.067,'bandpass',5800,1060,0);
        playTone('triangle',242,53,.14,.074,.014);
        break;
      case 'drone':
        foley('turbine',.14,1.97);
        playTone('triangle',392,1160,.23,.072,0);
        playNoise(.28,.1,'bandpass',900,4140,0);
        break;
      case 'release':
        // Bomb rack unlatches, followed by air rushing over the fins.
        foley('plate',.108,1.61);
        playNoise(.48,.073,'bandpass',2760,635,.022);
        playTone('sine',1260,321,.53,.032,.034);
        break;
      case 'feed':
        foley('plate',.14,1.42);
        playNoise(.27,.075,'bandpass',270,1550,.02);
        break;
      case 'siegeUnlock':
        foley('steel',.23,.69);
        playTone('sine',39,79,.68,.13,0);
        playNoise(.67,.14,'bandpass',260,1520,.045);
        break;
      case 'siegeSlide':
        foley('plate',.18,.72);
        playTone('triangle',168,61,.51,.066,.04);
        playNoise(.44,.09,'bandpass',1960,330,.04);
        break;
      case 'siegeLatch':
        foley('plate',.28,.91);
        foley('steel',.17,1.48,.056);
        playTone('sine',97,41,.28,.17,0);
        break;
      case 'siegeShot':
        foley('bore',.24,1.27);
        playTone('triangle',1280,141,.13,.095,0);
        playNoise(.19,.15,'bandpass',4500,380,.006);
        playTone('sine',132,45,.29,.13,.015);
        break;
      case 'railBrace':
      case 'railFeed': {
        const fast=kind==='railFeed',span=fast?.72:1.1;
        foley('plate',.29,fast?1.24:.76);
        foley('steel',.16,1.43,.085);
        playTone('sine',49,110,span,.12,.025);
        playTone('triangle',133,1250,span,.055,.078);
        playNoise(span,.09,'bandpass',180,5450,.042);
        break;
      }
      case 'railBreak':
        foley('bore',.44,.92);
        playNoise(.083,.29,'highpass',4700,1100,0);
        playTone('triangle',2030,87,.17,.14,0);
        playTone('sine',126,34,.56,.24,.006);
        foley('steel',.16,.95,.08);
        break;
      case 'railImpact':
      case 'railEcho':
        foley('rupture',.4,kind==='railEcho'?1.41:.87);
        foley('thunder',.21,1.23,.066);
        playNoise(.36,.13,'bandpass',1950,410,.036);
        for(let i=0;i<4;i++) playNoise(.043,.062,'highpass',5600,2500,.069*i);
        break;
      case 'railFuse':
        for(const delay of [0,.093]){
          playTone('sine',1320,730,.078,.081,delay);
          foley('plate',.072,1.83,delay);
        }
        break;
      case 'railVent':
        foley('plate',.16,.78);
        playNoise(.89,.11,'bandpass',4700,710,.074);
        break;
      case 'railCharge':
        playTone('sine',94,689,.54,.085,0);
        playTone('triangle',181,1420,.55,.032,.025);
        playNoise(.45,.052,'bandpass',570,4900,.04);
        break;
      case 'railLock':
        foley('plate',.19,1.62);
        playTone('sine',1060,1380,.07,.07,0);
        break;
      case 'railShot':
        playNoise(.089,.24,'highpass',2800,1050,0);
        playTone('triangle',1580,103,.14,.15,0);
        playTone('sine',119,32,.46,.24,.009);
        foley('rupture',.38,1.45);
        foley('steel',.14,1.26,.067);
        foley('thunder',.19,1.18,.126);
        break;
      case 'm230':
        // Fire from the simulation clock. No scheduled loop can outlive a cancelled burst.
        playNoise(.044,.145,'bandpass',4700,780,0);
        playTone('sine',138,48,.117,.174,0);
        playNoise(.121,.105,'lowpass',1050,135,.008);
        playNoise(.025,.061,'bandpass',2400,5300,.049);
        break;
      case 'gunTail':
        playNoise(.35,.069,'bandpass',425,112,.046);
        foley('plate',.06,1.65,.074);
        break;
      case 'chain':
        for (let i=0;i<(single?1:6);i++) {
          playNoise(.066,.17,'bandpass',3900,350,.054*i);
          playTone('triangle',174,62,.068,.14,.054*i);
        }
        break;
      case 'submerge':
        foley('dive',.39,.97);
        playTone('sine',1070,920,.35,.18,0);
        playTone('sine',870,763,.44,.1,.35);
        break;
      case 'breach':
        foley('spray',.64,1.19);
        foley('crush',.32,.92,.047);
        playNoise(.48,.28,'bandpass',117,1100,.033);
        playTone('sine',145,37,.61,.28,0);
        break;
      case 'ping':
        for (const delay of [0,.38]) {
          playTone('sine',1040,975,.42,.14,delay);
          playTone('sine',500,477,.56,.063,delay+.08);
        }
        break;
      case 'depth':
      case 'torpedo':
        playNoise(.74,.3,'bandpass',kind==='depth'?650:1870,86,0);
        playTone('sine',kind==='depth'?106:203,32,.64,.21,.035);
        for (let i=0;i<6;i++) playTone('sine',160+i*32,540,.08,.04,.065*i);
        break;
      case 'repel':
        playTone('sine',216,40,.28,.31,0);
        playNoise(.19,.2,'lowpass',4800,140,.014);
        break;
      case 'solar':
        playTone('triangle',1350,81,.32,.13,0);
        playNoise(.68,.34,'lowpass',6400,88,.045);
        playTone('sine',81,29,.52,.31,.084);
        break;
      case 'purple':
        playTone('sine',1930,204,.29,.16,.016);
        playNoise(.42,.22,'bandpass',7800,440,0);
        break;
      case 'domain':
        for (const f of [76,113,155]) playTone('sine',f,f*.49,1.88,.18,0);
        playNoise(1.48,.15,'bandpass',4200,420,.15);
        break;
      case 'cruise':
      case 'intercept':
      case 'rocket':
      case 'catapult':
      case 'escort':
        playNoise(.55,.24,'bandpass',470,kind==='rocket'?4200:8200,0);
        playTone('triangle',kind==='escort'?230:95,1120,.44,.085,0);
        playNoise(.39,.18,'lowpass',2300,95,.12);
        break;
      case 'barrage':
      case 'curtain':
      case 'broadside':
      case 'pincer':
        for (let i=0;i<3;i++) {
          playTone('triangle',kind==='curtain'?590:kind==='pincer'?1120:380,82,.17,.14,.084*i);
          playNoise(.16,.19,'bandpass',kind==='broadside'?1240:4600,320,.084*i);
        }
        break;
      case 'six':
        for (const t of [0,.122,.244]) {
          playTone('triangle',1150,890,.096,.16,t);
          playTone('sine',565,510,.089,.12,t);
        }
        foley('turbine',.36,1.47);
        break;
      case 'overtake':
        foley('dive',.71,1.38);
        playNoise(.73,.32,'bandpass',330,4200,0);
        playNoise(.53,.34,'lowpass',1900,87,.21);
        playTone('sine',169,38,.59,.26,.17);
        break;
      case 'vanish':
        playNoise(.52,.19,'bandpass',5200,130,0);
        playTone('sine',1500,68,.46,.135,0);
        break;
      case 'distant':
        foley('gust',.21,.69);foley('turbine',.15,.66,.38);
        break;
      case 'latch':
        foley('plate',.23,1.29);
        playNoise(.36,.103,'bandpass',560,2820,.046);
        playNoise(.12,.085,'lowpass',3100,510,.41);
        playTone('triangle',214,92,.18,.064,.41);
        break;
      case 'radio':
        playNoise(.73,.115,'bandpass',2020,890,0);
        for(const t of [0,.16,.66]) playTone('sine',1040,1030,.077,.115,t);
        break;
      case 'jumbo':
        foley('turbine',.56,.68);
        foley('gust',.47,.82,.24);
        playNoise(1.35,.24,'lowpass',135,1170,0);
        playTone('sine',51,78,1.23,.245,0);
        break;
      case 'command':
        foley('thunder',.65,.83);
        foley('plate',.48,.72);
        playTone('sine',138,33,1.11,.31,.02);
        playNoise(.64,.19,'bandpass',3520,162,.03);
        break;
      case 'glitch':
        for (let i=0;i<7;i++) {
          const t=i*.066+(i%2)*.024;
          playNoise(.041,.19,'highpass',1200,6400,t);
          playTone('square',310+(i%3)*370,170,.035,.048,t);
        }
        playTone('sine',80,260,.55,.16,0);
        break;
      case 'split':
        playTone('sawtooth',1380,90,.48,.12,0);
        playNoise(.46,.29,'bandpass',7800,360,0);
        break;
      case 'pulse':
        playTone('sine',560,60,.43,.28,0);
        playTone('triangle',1360,180,.33,.12,.05);
        break;
      case 'bomb':
        foley('rupture',.37,1.23);
        playNoise(.39,.4,'lowpass',2600,58,0);
        playTone('sine',106,31,.45,.29,.02);
        break;
      case 'meteor':
        playTone('triangle',680,34,.27,.15,0);
        playNoise(.44,.37,'lowpass',8400,110,.04);
        break;
      case 'shell':
      case 'shrapnel':
      case 'cannon':
      case 'triple':
        playTone('sine',kind==='triple'?101:155,31,.53,.41,0);
        playNoise(.4,.46,'lowpass',5200,90,.01);
        playNoise(.17,.21,'highpass',kind==='shrapnel'?3600:1900,440,.08);
        if (kind==='cannon') for (let i=1;i<6;i++) {
          playNoise(.057,.11,'bandpass',1600,360,.032*i);
        }
        if (kind==='triple') foley('burst',.42,.92);
        break;
    }
  }
  function strike(cue,pace=1) {
    if (!canPlay('strike-'+cue,0)) return;
    const k=1/pace;
    if (cue==='warn' || cue==='alarm' || cue==='critical') {
      // A rising klaxon with a lower, slightly detuned horn under each pulse.
      const pitch=cue==='warn'?620:cue==='alarm'?755:915;
      const duration=(cue==='critical'?.16:.3)*k;
      playTone('triangle',pitch,pitch*1.24,duration,.32,0);
      playTone('sine',pitch*.51,pitch*.62,duration,.22,0);
      playTone('sine',pitch*1.27,pitch*1.21,duration*.61,.19,duration*.29);
    } else if (cue==='launch') {
      playTone('triangle',950,1440,.78*k,.24,0);
      foley('spray',.53,1.16*pace);
      playNoise(.86*k,.27,'bandpass',240,2300,.03*k);
      playTone('sine',48,208,.54*k,.35,0);
    } else if (cue==='dive') {
      playTone('triangle',1170,456,1.02*k,.23,0);
      foley('depth',.56,1.09*pace);
      playTone('sine',581,97,.74*k,.23,.02*k);
    } else if (cue==='fall') {
      playNoise(.65*k,.23,'highpass',2900,70,0);
      playTone('triangle',1710,92,.65*k,.14,0);
    } else if (cue==='blast') {
      foley('burst',.82,.73*pace);
      foley('depth',.72,.62*pace,.11*k);
      playNoise(1.65*k,.43,'lowpass',2970,40,.05*k);
      playTone('sine',110,28,2.35*k,.59,0);
    } else if (cue==='surf') {
      foley('spray',.42,.67*pace);
      foley('depth',.46,.53*pace,.28*k);
      playNoise(2.64*k,.29,'lowpass',1450,82,.04*k);
      playTone('sine',52,29,2.62*k,.29,0);
    } else {
      foley('gust',.39,.65*pace);
      playNoise(1.62*k,.28,'bandpass',460,47,0);
      playTone('sine',1840,1345,1.48*k,.041,0);
    }
  }

  function stopBgm(keepAnthem=false) {
    guidedBeam();
    rotor(false);
    silence();
    bgmActive = bgmActive && keepAnthem && intensity==='anthem';
    stopApproach();
    stopDefeat();
    stopFlyby();
  }

  function setMuted(nextMuted) {
    muted = !!nextMuted;
    if (muted || document.hidden) guidedBeam();
    mix(masterGain, muted || document.hidden ? 0 : cfg.master, 0.008);
    syncBgm();
    return muted;
  }

  document.addEventListener('visibilitychange', function () {
    setMuted(muted);
  });

  function toggleMute() {
    unlock();
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  // Short cues triggered on combat ticks, without a second playback clock.
  function lightSound(kind,prop,pace=1) {
    if (!canPlay('light-'+(kind==='mast'?prop:kind),kind==='shatter'?105:70)) return;
    // Yata's pulse, glass edge and contact are separate events. Place each
    // transient in the same part of the stereo field as the visible bounce.
    if (['mirror','facet','reflect','mirrorBreak','recall','reform'].includes(kind)) {
      let out=sfxGain;
      if (Number.isFinite(prop) && ctx.createStereoPanner) {
        out=ctx.createStereoPanner();
        out.pan.value=Math.max(-.78,Math.min(.78,(prop-.5)*1.6));
        out.connect(sfxGain);
      }
      const tone=(type,f,end,span,gain,delay=0)=>playTone(type,f,end,span,gain,delay,out);
      const air=(span,gain,from,to)=>playNoise(span,gain,'bandpass',from,to,0,out);
      if(kind==='mirror'){
        air(.22,.16,450,6600);
        tone('sine',270,2290,.21,.18);
        tone('triangle',810,3550,.14,.069,.075);
      }else if(kind==='facet'){
        tone('sine',3530,2280,.094,.052);
        tone('sine',1870,1860,.14,.04);
      }else if(kind==='recall'){
        air(.29,.13,4700,380);
        tone('sine',1550,215,.32,.10);
      }else if(kind==='reform'){
        tone('sine',920,889,.34,.087);
        tone('sine',1810,1802,.24,.052,.022);
      }else{
        const last=kind==='mirrorBreak';
        air(last?.24:.12,last?.23:.12,3500,420);
        tone('triangle',last?270:490,last?52:118,last?.29:.115,last?.21:.12);
        tone('sine',last?2540:2040,1090,.135,.074);
        if(last)tone('sine',113,45,.37,.24,.03);
      }
      return;
    }
    if (kind==='return') {
      playNoise(.29,.17,'bandpass',310,5300,0);
      playTone('sine',340,1890,.28,.21,0);
      playTone('triangle',790,2760,.22,.11,.05);
      return;
    }
    if (kind==='guard') {
      playTone('triangle',735,1540,.22,.16,0);
      playTone('sine',1480,1680,.28,.085,.015);
      playNoise(.15,.14,'highpass',1900,780,.01);
      return;
    }
    if (kind==='deck') {
      playNoise(.19,.26,'highpass',670,3600,0);
      playTone('triangle',184,870,.34,.13,0);
      playNoise(.54,.23,'bandpass',540,2450,.04);
      return;
    }
    if (kind==='scorch') {
      // Hard flash, then the expanding low-frequency pressure front.
      playNoise(.085,.28,'highpass',7200,1250,0);
      playTone('sine',235,36,.46,.40,.017);
      playNoise(.53,.30,'lowpass',3400,114,.025);
      foley('depth',.38,1.58,.045);
      return;
    }
    if (kind==='parry') {
      playNoise(.058,.074,'highpass',7250,2800,0);
      playTone('sine',2270,1185,.094,.06,0);
      playTone('sine',3380,2940,.142,.035,.012);
      return;
    }
    if (kind==='cleave') {
      playNoise(.12,.23,'bandpass',7300,850,0);
      playTone('triangle',418,66,.13,.21,.01);
      for (const freq of [1260,1988,3090]) playTone('sine',freq,freq*.91,.27,.057,.016);
      return;
    }
    if (kind==='salvo') {
      for (let i=0;i<3;i++) playTone('sine',1710+420*i,422+i*90,.107,.096,i*.032);
      playNoise(.13,.12,'highpass',2500,730,0);
      return;
    }
    if (kind==='shatter') {
      playTone('sine',310,55,.165,.185,0);
      playNoise(.16,.16,'bandpass',4100,240,0);
      playTone('triangle',2910,1180,.078,.055,.024);
      return;
    }
    if (kind==='rupture') {
      foley('rupture',.56,1.32);
      foley('plate',.38,.86,.094);
      foley('burst',.42,1.31,.186);
      return;
    }
    if (kind==='mast') {
      const snow=prop==='weather' || prop==='lookout', dome=prop==='radome';
      const impact=.62/pace;
      foley('plate',.43,prop==='relay'?1.65:1.39);
      foley('skin',.38,dome?.79:1.22,.145/pace);
      foley('crush',snow?.34:.49,dome?.62:.84,impact);
      if (snow) {
        playNoise(.46,.21,'lowpass',2700,180,impact);
        for (const f of [3200,4610,5700]) playTone('sine',f,f*.63,.13,.055,.04/pace);
      } else foley('gravel',.55,1.22,dome?impact:0);
      playNoise(.34,.26,'bandpass',5600,215,0);
      playTone('triangle',721,95,.21,.21,0);
      playTone('sine',135,42,.31,.24,.03);
      return;
    }
    if (kind==='cut') {
      foley('gust',.32,1.81);
      playNoise(.49,.28,'bandpass',560,8400,0);
      playTone('triangle',2050,210,.44,.18,0);
      playTone('sine',121,47,.25,.27,.17);
    } else if (kind==='fire') {
      foley('beam',.38,1.92);
      playTone('sine',3420,810,.11,.125,0);
      playTone('triangle',2270,90,.23,.3,0);
      playNoise(.24,.22,'highpass',4000,1500,0);
    } else {
      playTone('sine',kind==='draw'?120:450,2180,.27,.16,0);
      playNoise(.23,.15,'bandpass',440,4900,0);
    }
  }

  function identify(pace=1) {
    if (!canPlay('final-lock',110)) return;
    const rate=Math.min(pace,1.55);
    foley('depth',.54,.96*rate);
    foley('gust',.29,1.45*rate);
    playTone('sine',132,37,.67/rate,.26,0);
  }
  function breach(branch,pace=1) {
    if (!canPlay('breach',158)) return;
    const speed=Math.min(pace,1.68);
    if (branch===3) {
      foley('beam',.52,1.61*speed);
      playNoise(.44/speed,.18,'bandpass',3400,280,.04);
      playTone('sine',171,42,.62/speed,.245,.01);
      return;
    }
    const key=['sand','spray','gust'][branch];
    foley(key,.48,[1.22,1.54,1.25][branch]*speed);
    if (branch===0) foley('gravel',.29,1.38*speed,.07/speed);
    playNoise(.71/speed,.19,'bandpass',branch===1?340:810,branch===1?4100:1800,0);
  }

  function overdrive(def,cue) {
    if (!canPlay('heavy-'+cue,cue==='burst'?127:72)) return;
    const sea=def.medium==='sea',air=def.medium==='air';
    if(cue==='charge') {
      foley(sea?'groan':air?'turbine':'crush',.37,sea?1.24:air?1.45:1.13);
      playTone('triangle',94,485,.67,.14,0);
      playTone('sine',67,168,.88,.26,.056);
    } else if(cue==='line') {
      foley('beam',.53,1.28);
      playTone('sawtooth',223,71,.23,.089,0);
    } else if(cue==='fire') {
      if (def.id==='usa_abrams') return abramsShot();
      foley('plate',.62,.92);foley('rupture',.47,.97,.04);
      playNoise(.41,.38,'lowpass',1800,65,.01);
      playTone('sine',153,39,.49,.39,.055);
    } else if(cue==='impact') {
      foley('thunder',.67,.98);foley('gravel',.34,1.39,.14);
      playTone('sine',93,23,.68,.41,.016);
    } else {
      foley(sea?'depth':air?'burst':'rupture',.32,1.07+(def.index%7)*.049);
      if(sea)foley('spray',.21,1.56,.07);
      playNoise(.27,.11,'bandpass',1100,113,.015);
    }
  }

  window.IronGame.Audio = {
    overdrive, strike, breach, identify, scroll,
    critical() {
      if (!canPlay('critical',157)) return;
      playNoise(.053,.12,'highpass',1450,7200,0);
      playTone('triangle',1610,637,.106,.15,0);
      playTone('sine',330,125,.113,.18,.008);
    },
    lightSound: lightSound,
    setSector: setSector, approach: approach,
    flyby: flyby, stopFlyby: stopFlyby,
    levels: levels, graze: graze,
    rankUp(n) {
      if(!canPlay('rank',225))return;
      playTone('triangle',380+55*n,805+65*n,.13,.08,0);
      playTone('sine',790+55*n,1380+55*n,.16,.072,.07);
    },
    power: function () { sample('power', 0.98); },
    unlock: unlock,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setBgmIntensity: setBgmIntensity,
    getBgmIntensity: function () { return intensity; },
    playDeparture: playDeparture,
    playKizaruLaser: playKizaruLaser, guidedBeam,
    playKizaruWarp: playKizaruWarp,
    signature, rotor, playSaber, playCrayon, playCannon, pilotCue,
    playGojoBlue: playGojoBlue,
    playGojoRed: playGojoRed,
    playHollowPurple: playHollowPurple,
    playDomainExpansion: playDomainExpansion,
    playLayerBreak: playLayerBreak,
    playEnemyLockOn: playEnemyLockOn,
    playChainExplosion: playChainExplosion,
    startBgm: startBgm,
    stopBgm: stopBgm,
    playExplosion: playExplosion,
    playPickup: playPickup,
    playEvolution: playEvolution,
    playWarning: playWarning,
    impact, fall, playPlayerHit: playPlayerHit,
    title: title, defeat: defeat,
    hover: function () {
      if (canPlay('hover',55)) playTone('sine',710,908,.036,.06,0);
    },
    playUiClick: playUiClick
  };
})();
