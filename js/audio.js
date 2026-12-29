/**
 * ROSTER RIFT
 * js/audio.js — 로컬 샘플과 실시간 신디사이저를 함께 사용하는 Web Audio 엔진
 *
 * 아이언맨 무장 효과음뿐 아니라 키자루(광속 레이저·팔척경 굴절음),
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

  function playRepulsor() {
    if (!canPlay('repulsor', 55)) return;
    playTone('triangle', 980, 290, 0.09, 0.16, 0);
    playTone('sine', 1650, 520, 0.07, 0.10, 0);
  }

  function playUnibeam() {
    if (!canPlay('unibeam', 180)) return;
    playTone('sawtooth', 220, 440, 0.36, 0.15, 0);
    playTone('sine', 880, 1320, 0.34, 0.16, 0.03);
    playNoise(0.28, 0.14, 'bandpass', 1400, 650, 0);
  }

  function playMissile() {
    if (!canPlay('missile', 90)) return;
    playNoise(0.13, 0.14, 'bandpass', 1800, 620, 0);
    playTone('sawtooth', 420, 690, 0.10, 0.08, 0);
  }

  function playLaser(isOrbital) {
    if (!canPlay('laser', 80)) return;
    if (isOrbital) {
      playTone('sawtooth', 1760, 220, 0.18, 0.16, 0);
      playNoise(0.16, 0.15, 'highpass', 1200, 400, 0);
    } else {
      playTone('sawtooth', 1420, 380, 0.11, 0.12, 0);
      playTone('square', 2100, 740, 0.07, 0.07, 0.02);
    }
  }

  function playEmp(isHulkbuster) {
    if (!canPlay('emp', 160)) return;
    playTone('sine', isHulkbuster ? 160 : 210, 42, 0.34, 0.28, 0);
    playTone('triangle', 620, 130, 0.24, 0.14, 0.02);
    playNoise(0.22, 0.15, 'lowpass', 950, 140, 0);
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

  function playHit(isCrit) {
    if (!canPlay('hit', 42)) return;
    if (isCrit) {
      playTone('triangle', 1320, 660, 0.07, 0.14, 0);
      playTone('sine', 1980, 1100, 0.06, 0.10, 0.01);
    } else {
      playTone('triangle', 520, 210, 0.045, 0.09, 0);
    }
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

  function playCredit() {
    if (!canPlay('credit', 50)) return;
    playTone('sine', 1046.5, 1046.5, 0.06, 0.13, 0);
    playTone('sine', 1567.98, 1567.98, 0.10, 0.13, 0.055);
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

  function playDash() {
    if (!canPlay('dash', 100)) return;
    playNoise(0.23, 0.33, 'bandpass', 410, 4800, 0);
    playTone('triangle', 100, 860, 0.14, 0.19, 0);
    playTone('sine', 172, 39, 0.22, 0.3, 0.055);
  }

  function playOverdrive() {
    if (!canPlay('overdrive', 450)) return;
    playTone('sine', 280, 45, 0.56, 0.39, 0);
    playNoise(0.42, 0.26, 'highpass', 400, 4200, 0);
    for (var i = 0; i < 3; i++) {
      var f = [293.66, 440, 698.46][i];
      playTone('triangle', f * 0.5, f * 2, 0.31, 0.22, i * 0.11);
      playTone('sine', f, f, 0.49, 0.18, i * 0.11 + 0.13);
      playNoise(0.18, 0.2, 'bandpass', 2650, 300, i * 0.11 + 0.09);
    }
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
      transition();
    }
    return intensity;
  }

  // 한 번만 디코딩하고 두 트랙의 재생 위치를 맞춘다. 파일을 직접 열어도 fetch가 필요 없다.
  function prepareSamples() {
    banks = {}; stems = {};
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
  function flyby(offset) {
    if (!ctx || !unlocked || !bgmActive) return;
    if (!flying) { flying=true; syncBgm(); }
    if (!banks.flyby || offset>=banks.flyby.duration) return;
    if (jet && Math.abs(ctx.currentTime-jetStart-offset)<.16) return;
    if (jet) { jet.stop(); jet.disconnect(); }
    jet=ctx.createBufferSource();
    jet.buffer=banks.flyby;
    jet.connect(sfxGain);
    jetStart=ctx.currentTime-offset;
    jet.start(0,offset);
  }

  function transition() {
    mix(stems.flight, intensity === 'normal' ? 1 : 0, 0.24);
    mix(stems.boss, intensity === 'intense' ? 1 : 0, 0.24);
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
  function defeat(id,offset) {
    if (!ctx || !unlocked || !bgmActive || offset>=2.24) return;
    stopDefeat();
    banks[id]=banks[id] || window.IronGame.Synthesis.defeat(ctx,id);
    crash=ctx.createBufferSource();
    crash.buffer=banks[id];
    crash.connect(sfxGain);
    crash.start(0,offset);
  }

  function syncBgm() {
    syncTitle();
    var enabled = ctx && unlocked && bgmActive && !muted && !document.hidden;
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

  function stopBgm() {
    bgmActive = false;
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

  window.IronGame.Audio = {
    flyby: flyby, stopFlyby: stopFlyby,
    levels: levels, graze: graze,
    power: function () { sample('power', 0.98); },
    unlock: unlock,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setBgmIntensity: setBgmIntensity,
    getBgmIntensity: function () { return intensity; },
    playDash: playDash,
    playOverdrive: playOverdrive,
    playKizaruLaser: playKizaruLaser,
    playKizaruWarp: playKizaruWarp,
    playGojoBlue: playGojoBlue,
    playGojoRed: playGojoRed,
    playHollowPurple: playHollowPurple,
    playDomainExpansion: playDomainExpansion,
    playLayerBreak: playLayerBreak,
    playEnemyLockOn: playEnemyLockOn,
    playChainExplosion: playChainExplosion,
    startBgm: startBgm,
    stopBgm: stopBgm,
    playRepulsor: playRepulsor,
    playUnibeam: playUnibeam,
    playMissile: playMissile,
    playLaser: playLaser,
    playEmp: playEmp,
    playHit: playHit,
    playExplosion: playExplosion,
    playCredit: playCredit, playPickup: playPickup,
    playEvolution: playEvolution,
    playWarning: playWarning,
    playPlayerHit: playPlayerHit,
    title: title, defeat: defeat,
    hover: function () {
      if (canPlay('hover',55)) playTone('sine',710,908,.036,.06,0);
    },
    playUiClick: playUiClick
  };
})();
