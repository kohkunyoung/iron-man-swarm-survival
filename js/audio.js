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
  var banks = {}, stems = {};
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
  var menuActive=false, menuTrack=null, menuGain=null, crash=null;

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
      menuGain=ctx.createGain();
      menuGain.gain.value=0;
      menuGain.connect(masterGain);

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
      bgmGain.connect(masterGain);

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

  // 보스 다층 장갑 파괴 사운드
  function playLayerBreak() {
    if (!canPlay('layerBreak', 140)) return;
    sample('break', 0.85);
    playNoise(0.34, 0.25, 'bandpass', 2200, 240, 0);
    playTone('sawtooth', 740, 95, 0.30, 0.24, 0);
    playTone('triangle', 1174.66, 587.33, 0.22, 0.18, 0.05);
  }

  // 적 원거리/돌진 발사 직전 고대비 락온 경고음
  function playEnemyLockOn() {
    if (!canPlay('lockon', 140)) return;
    playTone('square', 1480, 1720, 0.045, 0.085, 0);
    playTone('square', 1720, 1960, 0.045, 0.085, 0.055);
  }

  function playExplosion(isBig) {
    if (!canPlay(isBig ? 'bigExp' : 'exp', isBig ? 90 : 55)) return;
    if (isBig) {
      playNoise(0.38, 0.28, 'lowpass', 920, 95, 0);
      playTone('sine', 135, 34, 0.35, 0.28, 0);
    } else {
      playNoise(0.15, 0.15, 'lowpass', 1100, 180, 0);
      playTone('sine', 165, 52, 0.13, 0.14, 0);
    }
  }

  function playPickup() {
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

  function impact(armor) {
    if (!canPlay('armor-contact', 145)) return;
    playNoise(.046,.044,'bandpass',3100,850,0);
    playTone('triangle',armor?1210:712,armor?470:178,.059,.040,.003);
    playTone('sine',186,81,.083,.056,0);
  }
  function playPlayerHit() {
    if (!canPlay('phit', 120)) return;
    playNoise(0.16, 0.22, 'bandpass', 580, 140, 0);
    playTone('sawtooth', 190, 68, 0.16, 0.20, 0);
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

  function setBgmIntensity(mode) {
    if (mode !== 'normal' && mode !== 'intense') return intensity;
    if (mode !== intensity) {
      intensity = mode;
      if (bgmActive && unlocked) syncSector();
      transition();
    }
    return intensity;
  }

  // 한 번만 디코딩하고 두 트랙의 재생 위치를 맞춘다. 파일을 직접 열어도 fetch가 필요 없다.
  function prepareSamples() {
    banks = {}; stems = {}; sectorTrack=null;
    var engine = ctx, tracks = window.IronGame.Samples || {};
    Object.keys(tracks).forEach(function (key) {
      var bytes = Uint8Array.from(atob(tracks[key]), function (c) { return c.charCodeAt(0); });
      engine.decodeAudioData(bytes.buffer, function (buffer) {
        if (ctx !== engine) return;
        banks[key] = buffer;
        syncBgm();
      }, function () { /* 지원하지 않는 코덱에서는 합성 효과음을 유지한다. */ });
    });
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
    jet.connect(sfxGain);
    jet.playbackRate.value=pace;
    jetStart=ctx.currentTime-offset/pace;
    jet.start(0,offset);
  }

  function setSector(key,mode=intensity) {
    intensity=mode;
    sectorKey=key;
    syncBgm();
  }
  function transition() {
    mix(stems.flight, !sectorKey && intensity==='normal' ? 1 : 0, .18);
    mix(stems.boss, !sectorKey && intensity==='intense' ? 1 : 0, .18);
    if (sectorTrack) mix(sectorTrack.bus,sectorTrack.key==='crisis'?1.15:1,.14);
  }
  function syncSector() {
    // Switch on the approach cue. Until MP3 decoding completes, keep the field loop.
    const key=sectorKey && intensity==='intense' && banks.crisis ? 'crisis' : sectorKey;
    if ((sectorTrack?.key || null)===key) return;
    if (key && !banks[key]) banks[key]=window.IronGame.Synthesis.sector(ctx,key);
    if (sectorTrack) {
      mix(sectorTrack.bus,0,.14);
      sectorTrack.track.stop(ctx.currentTime+.82);
      sectorTrack=null;
    }
    if (key) {
      var track=ctx.createBufferSource(), bus=ctx.createGain();
      track.buffer=banks[key]; track.loop=true;
      track.connect(bus); bus.connect(bgmGain); bus.gain.value=0;
      track.onended=function(){ track.disconnect(); bus.disconnect(); };
      track.start();
      sectorTrack={key,track,bus};
    }
    transition();
  }
  function stopApproach() {
    if (arrivalSound) { arrivalSound.stop(); arrivalSound.disconnect(); arrivalSound=null; }
  }
  function approach(id,offset,pace=1) {
    if (!ctx || !unlocked || !bgmActive) return;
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
    // Cache reusable hull profiles rather than hundreds of stereo buffers.
    const family=id==='usa_raider'?id:def.kind==='sub'?'sub':
      def.medium==='sea'?'usa_ford':def.medium==='land'?'usa_abrams':def.kind==='rotor'?'rotor':'jet';
    const key='entry_'+family+'_'+span;
    stopApproach();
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
  function syncTitle() {
    if (!ctx || !unlocked) return;
    if (!menuActive) {
      if (menuTrack) {
        mix(menuGain,0,.026);
        menuTrack.stop(ctx.currentTime+.16);
        menuTrack=null;
      }
      return;
    }
    if (!menuTrack && !muted && !document.hidden && musicLevel) {
      banks.title=banks.title || window.IronGame.Synthesis.title(ctx);
      menuTrack=ctx.createBufferSource();
      menuTrack.buffer=banks.title;
      menuTrack.loop=true;
      menuTrack.connect(menuGain);
      menuTrack.start();
    }
    mix(menuGain,muted || document.hidden?0:cfg.music*musicLevel,.065);
  }
  function stopDefeat() {
    if (crash) { crash.stop(); crash.disconnect(); crash=null; }
  }
  function defeat(id,offset,pace=1) {
    if (!ctx || !unlocked || !bgmActive || offset>=2.24) return;
    stopDefeat();
    const def=window.IronGame.Data.BOSSES[id];
    const profile=def.branch===3?'usa_f47':def.medium==='air'?'usa_raider':def.medium==='sea'?'usa_ford':'usa_abrams';
    banks[profile]=banks[profile] || window.IronGame.Synthesis.defeat(ctx,profile);
    crash=ctx.createBufferSource();
    crash.buffer=banks[profile];
    crash.playbackRate.value=pace;
    crash.connect(sfxGain);
    crash.start(0,offset);
  }

  function syncBgm() {
    syncTitle();
    var enabled = ctx && unlocked && bgmActive && !muted && !document.hidden;
    if (enabled) syncSector();
    if (enabled && banks.flight && banks.boss && !stems.flight) {
      var at = ctx.currentTime + 0.03;
      ['flight', 'boss'].forEach(function (key) {
        var track = ctx.createBufferSource(), bus = ctx.createGain();
        track.buffer = banks[key]; track.loop = true;
        track.connect(bus); bus.connect(bgmGain);
        stems[key] = bus; bus.gain.value = 0;
        track.start(at);
      });
      transition();
    }
    mix(bgmGain, enabled ? cfg.music * musicLevel * (flying ? .18 : 1) : 0, enabled ? 0.05 : 0.008);
  }

  function levels(music, effects) {
    musicLevel = music / 100; effectsLevel = effects / 100;
    mix(sfxGain, cfg.sfx * effectsLevel, 0.025);
    syncBgm();
  }

  function graze() {
    if (!canPlay('graze', 140)) return;
    playNoise(0.09, 0.13, 'bandpass', 900, 5600, 0);
    playTone('sine', 980, 2040, 0.12, 0.09, 0.015);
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
  function signature(kind) {
    if (!canPlay('pattern-'+kind,100)) return;
    switch (kind) {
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
      case 'chain':
        for (let i=0;i<6;i++) {
          playNoise(.066,.17,'bandpass',3900,350,.054*i);
          playTone('triangle',174,62,.068,.14,.054*i);
        }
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
      case 'vanish':
        playNoise(.52,.19,'bandpass',5200,130,0);
        playTone('sine',1500,68,.46,.135,0);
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
      case 'fault':
        playTone('sine',kind==='fault'?101:155,31,.53,.41,0);
        playNoise(.4,.46,'lowpass',5200,90,.01);
        playNoise(.17,.21,'highpass',kind==='shrapnel'?3600:1900,440,.08);
        if (kind==='cannon') for (let i=1;i<6;i++) {
          playNoise(.057,.11,'bandpass',1600,360,.032*i);
        }
        if (kind==='fault') for (let i=0;i<4;i++) {
          playNoise(.18,.28,'bandpass',1200,130,.105*i+.1);
        }
        break;
    }
  }
  function stopBgm() {
    rotor(false);
    bgmActive = false;
    stopApproach();
    stopDefeat();
    stopFlyby();
  }

  function setMuted(nextMuted) {
    muted = !!nextMuted;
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
  function lightSound(kind) {
    if (!canPlay('light-'+kind,70)) return;
    if (kind==='reactor') {
      playTone('sawtooth',58,215,.88,.08,0);
      playTone('sine',420,1680,.95,.13,0);
    } else if (kind==='sweep') {
      playNoise(.87,.26,'bandpass',3500,360,0);
      playTone('sawtooth',228,43,.89,.14,0);
      playTone('sine',95,41,.78,.32,0);
    } else if (kind==='cut') {
      playNoise(.49,.28,'bandpass',560,8400,0);
      playTone('triangle',2050,210,.44,.18,0);
      playTone('sine',121,47,.25,.27,.17);
    } else if (kind==='fire') {
      playTone('triangle',2270,90,.23,.3,0);
      playNoise(.24,.22,'highpass',4000,1500,0);
    } else {
      playTone('sine',kind==='draw'?120:450,2180,.27,.16,0);
      playNoise(.23,.15,'bandpass',440,4900,0);
    }
  }

  function breach(branch) {
    if (!canPlay('breach',300)) return;
    playNoise(.67,.23,'bandpass',branch===1?320:780,branch===1?4900:3200,0);
    if (branch===0) {
      for (let i=0;i<6;i++) playNoise(.085,.25,'highpass',2400,450,.08*i);
      playTone('triangle',134,39,.52,.38,.07);
    } else if (branch===1) {
      playNoise(.74,.31,'lowpass',3300,210,.13);
    } else {
      playTone('triangle',branch===3?1520:850,130,.51,.13,.06);
      playNoise(.48,.27,'lowpass',5800,320,.24);
      if (branch===3) playTone('sine',152,42,.55,.33,.21);
    }
  }

  window.IronGame.Audio = {
    breach,
    lightSound: lightSound,
    setSector: setSector, approach: approach,
    flyby: flyby, stopFlyby: stopFlyby,
    levels: levels, graze: graze,
    power: function () { sample('power', 0.98); },
    unlock: unlock,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setBgmIntensity: setBgmIntensity,
    getBgmIntensity: function () { return intensity; },
    playDeparture: playDeparture,
    playKizaruLaser: playKizaruLaser,
    playKizaruWarp: playKizaruWarp,
    signature, rotor,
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
    impact, playPlayerHit: playPlayerHit,
    title: title, defeat: defeat,
    hover: function () {
      if (canPlay('hover',55)) playTone('sine',710,908,.036,.06,0);
    },
    playUiClick: playUiClick
  };
})();
