/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/audio.js — 외부 오디오 파일 제로(Zero-Asset) Web Audio API 신디사이저 엔진
 *
 * 효과음(리펄서, 미사일, 레이저, EMP, 폭발, 코어 연속 피치 상승, 레벨업, 보스 경고, 상자 룰렛)과
 * 음소거 토글 가능한 다크 신스웨이브 BGM 루프를 실시간 합성합니다.
 */
window.IronGame = window.IronGame || {};

(function () {
  'use strict';

  var cfg = window.IronGame.Data.AUDIO;
  var ctx = null;
  var intensity = 'normal';
  var nextBeat = 0;
  var accentGain = null;
  var stepSec = 60 / cfg.bpm / 4;
  var pendingResume = false;
  var masterGain = null;
  var sfxGain = null;
  var bgmGain = null;
  var muted = false;
  var unlocked = false;
  var bgmActive = false;
  var bgmTimer = null;
  var bgmStep = 0;

  // 연속 코어 획득 피치 상승 추적용
  var coreCombo = 0;
  var lastCoreTime = 0;

  // 동일 효과음 과다 중첩 방지용 타임스탬프 맵
  var lastPlayMap = {};

  // 신스웨이브 D 마이너 아르페지오 베이스라인 노트 (Hz)
  var BASS_NOTES = [
    73.42, 73.42, 146.83, 73.42, 73.42, 110.00, 130.81, 146.83, // Dm
    58.27, 58.27, 116.54, 58.27, 58.27, 87.31,  116.54, 130.81, // Bb
    65.41, 65.41, 130.81, 65.41, 65.41, 98.00,  130.81, 146.83, // C
    55.00, 55.00, 110.00, 55.00, 69.30, 82.41,  110.00, 138.59  // A
  ];

  var LEAD_NOTES = [
    293.66, 0, 349.23, 0, 440.00, 0, 392.00, 349.23,
    233.08, 0, 293.66, 0, 349.23, 0, 329.63, 293.66,
    261.63, 0, 329.63, 0, 392.00, 0, 440.00, 392.00,
    220.00, 0, 277.18, 0, 329.63, 0, 440.00, 329.63
  ];

  // 노이즈 버퍼 캐시 (폭발·미사일 분사음용)
  var noiseBuffer = null;

  function ensureContext() {
    if (ctx && ctx.state !== 'closed') {
      return true;
    }
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        return false;
      }
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      bgmGain = ctx.createGain();

      accentGain = ctx.createGain();
      accentGain.connect(bgmGain);
      accentGain.gain.value = intensity === 'intense' ? 1 : 0;
      masterGain.gain.value = muted || document.hidden ? 0 : cfg.master;
      sfxGain.gain.value = cfg.sfx;
      bgmGain.gain.value = bgmActive ? cfg.music : 0;
      var limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.15;
      masterGain.connect(limiter);
      limiter.connect(ctx.destination);
      nextBeat = 0;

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
    if (!ctx || noiseBuffer) {
      return;
    }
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

  /**
   * 첫 사용자 입력(터치/클릭/키입력) 시 오디오 컨텍스트 잠금 해제
   */
  function unlock() {
    if (!ensureContext()) {
      return;
    }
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

  // 기본 오실레이터 톤 생성 헬퍼
  function playTone(type, freqStart, freqEnd, duration, volume, delay, dest) {
    if (!ctx) {
      return;
    }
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

  // 필터링된 노이즈 재생 헬퍼 (폭발/추진음)
  function playNoise(duration, volume, filterType, cutoffStart, cutoffEnd, delay, dest) {
    if (!ctx || !noiseBuffer) {
      return;
    }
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

  // 1. 리펄서 빔 사운드
  function playRepulsor() {
    if (!canPlay('repulsor', 55)) {
      return;
    }
    playTone('triangle', 980, 290, 0.09, 0.16, 0);
    playTone('sine', 1650, 520, 0.07, 0.10, 0);
  }

  // 2. 오버차지 유니빔 사운드
  function playUnibeam() {
    if (!canPlay('unibeam', 180)) {
      return;
    }
    playTone('sawtooth', 220, 440, 0.36, 0.15, 0);
    playTone('sine', 880, 1320, 0.34, 0.16, 0.03);
    playNoise(0.28, 0.14, 'bandpass', 1400, 650, 0);
  }

  // 3. 마이크로 미사일 발사 사운드
  function playMissile() {
    if (!canPlay('missile', 90)) {
      return;
    }
    playNoise(0.13, 0.14, 'bandpass', 1800, 620, 0);
    playTone('sawtooth', 420, 690, 0.10, 0.08, 0);
  }

  // 4. 스마트 레이저 & 오비탈 레이저 사운드
  function playLaser(isOrbital) {
    if (!canPlay('laser', 80)) {
      return;
    }
    if (isOrbital) {
      playTone('sawtooth', 1760, 220, 0.18, 0.16, 0);
      playNoise(0.16, 0.15, 'highpass', 1200, 400, 0);
    } else {
      playTone('sawtooth', 1420, 380, 0.11, 0.12, 0);
      playTone('square', 2100, 740, 0.07, 0.07, 0.02);
    }
  }

  // 5. EMP 쇼크웨이브 / 헐크버스터 충격파
  function playEmp(isHulkbuster) {
    if (!canPlay('emp', 160)) {
      return;
    }
    playTone('sine', isHulkbuster ? 160 : 210, 42, 0.34, 0.28, 0);
    playTone('triangle', 620, 130, 0.24, 0.14, 0.02);
    playNoise(0.22, 0.15, 'lowpass', 950, 140, 0);
  }

  // 6. 적 피격 타격음
  function playHit(isCrit) {
    if (!canPlay('hit', 42)) {
      return;
    }
    if (isCrit) {
      playTone('triangle', 1320, 660, 0.07, 0.14, 0);
      playTone('sine', 1980, 1100, 0.06, 0.10, 0.01);
    } else {
      playTone('triangle', 520, 210, 0.045, 0.09, 0);
    }
  }

  // 7. 적 격파 및 미사일 폭발음
  function playExplosion(isBig) {
    if (!canPlay(isBig ? 'bigExp' : 'exp', isBig ? 90 : 55)) {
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

  // 8. 에너지 코어(XP) 획득음 — 연속 획득 시 피치 상승!
  function playCore() {
    if (!canPlay('core', 34)) {
      return;
    }
    var now = performance.now();
    if (now - lastCoreTime < 650) {
      coreCombo = Math.min(coreCombo + 1, 16);
    } else {
      coreCombo = 0;
    }
    lastCoreTime = now;

    // 반음계/펜타토닉 느낌으로 자연스럽게 피치 상승
    var baseFreq = 540 * Math.pow(1.055, coreCombo);
    playTone('sine', baseFreq, baseFreq * 1.25, 0.075, 0.12, 0);
  }

  // 9. 스타크 크레딧 & 특수 아이템 획득음
  function playCredit() {
    if (!canPlay('credit', 50)) {
      return;
    }
    playTone('sine', 1046.5, 1046.5, 0.06, 0.13, 0);
    playTone('sine', 1567.98, 1567.98, 0.10, 0.13, 0.055);
  }

  function playPickupSpecial(kind) {
    if (!canPlay('special', 80)) {
      return;
    }
    if (kind === 'bomb') {
      playExplosion(true);
      playTone('sawtooth', 680, 120, 0.38, 0.18, 0);
    } else if (kind === 'magnet') {
      playTone('sine', 380, 1280, 0.28, 0.16, 0);
      playTone('triangle', 520, 1640, 0.26, 0.12, 0.04);
    } else {
      // repair
      playTone('sine', 523.25, 659.25, 0.12, 0.14, 0);
      playTone('sine', 659.25, 1046.5, 0.18, 0.15, 0.09);
    }
  }

  // 10. 레벨업 홀로그램 팡파르
  function playLevelUp() {
    if (!canPlay('levelup', 120)) {
      return;
    }
    var notes = [587.33, 739.99, 880.00, 1174.66]; // D5 - F#5 - A5 - D6
    for (var i = 0; i < notes.length; i++) {
      playTone('triangle', notes[i], notes[i], 0.14, 0.15, i * 0.055);
    }
  }

  // 11. 오버차지 진화 완료 사운드
  function playEvolution() {
    if (!canPlay('evolution', 150)) {
      return;
    }
    var chord = [293.66, 440.00, 587.33, 880.00, 1174.66, 1479.98];
    for (var i = 0; i < chord.length; i++) {
      playTone('sawtooth', chord[i] * 0.98, chord[i], 0.34, 0.09, i * 0.045);
      playTone('sine', chord[i], chord[i] * 1.01, 0.38, 0.10, i * 0.045);
    }
  }

  // 12. 러시 & 보스 출현 사이렌 경고음
  function playWarning() {
    if (!canPlay('warning', 300)) {
      return;
    }
    for (var i = 0; i < 2; i++) {
      playTone('sawtooth', 620, 410, 0.18, 0.16, i * 0.23);
      playTone('square', 310, 205, 0.18, 0.10, i * 0.23);
    }
  }

  // 13. 스타크 상자 자비스 룰렛 틱 & 당첨음
  function playRouletteTick(stepIndex) {
    if (!canPlay('rtick', 25)) {
      return;
    }
    var f = 680 + (stepIndex % 6) * 75;
    playTone('triangle', f, f * 1.08, 0.04, 0.12, 0);
  }

  function playRouletteWin() {
    if (!canPlay('rwin', 100)) {
      return;
    }
    playTone('triangle', 587.33, 587.33, 0.10, 0.16, 0);
    playTone('triangle', 880.00, 880.00, 0.12, 0.16, 0.08);
    playTone('triangle', 1174.66, 1174.66, 0.26, 0.18, 0.16);
  }

  // 14. 플레이어 피격음
  function playPlayerHit() {
    if (!canPlay('phit', 120)) {
      return;
    }
    playNoise(0.16, 0.22, 'bandpass', 580, 140, 0);
    playTone('sawtooth', 190, 68, 0.16, 0.20, 0);
  }

  // 15. UI 버튼 클릭음
  function playUiClick() {
    if (!canPlay('ui', 30)) {
      return;
    }
    playTone('sine', 920, 1240, 0.045, 0.09, 0);
  }

  // 부스터 순간 가속, 편대 점화, 비콘 잠금 해제, 셀 유폭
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

  function playBeaconComplete() {
    if (!canPlay('beacon', 150)) return;
    [660, 988, 1320, 1760].forEach(function (f, i) {
      playTone('sine', f, f, i === 3 ? 0.36 : 0.1, 0.17, i * 0.065);
    });
  }

  function playChainExplosion() {
    if (!canPlay('cell', 60)) return;
    playNoise(0.46, 0.42, 'lowpass', 4800, 110, 0.012);
    playTone('triangle', 920, 75, 0.105, 0.22, 0);
    playTone('sine', 162, 32, 0.47, 0.37, 0.025);
    playNoise(0.2, 0.13, 'bandpass', 2200, 400, 0.135);
  }

  // 원곡의 16분음표 진행을 유지하고 전투 파트만 별도 버스로 혼합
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
      mix(accentGain, mode === 'intense' ? 1 : 0, 0.055);
    }
    return intensity;
  }

  function scheduleStep(idx, delay) {
    var bass = BASS_NOTES[idx];
    var note = LEAD_NOTES[idx];
    var beat = idx % 16;
    playTone('sawtooth', bass, bass * 0.995, 0.12, 0.15, delay, bgmGain);
    if (idx % 2 === 0) playTone('triangle', bass * 0.5, bass * 0.5, 0.14, 0.17, delay, bgmGain);
    if (note) playTone('triangle', note, note, 0.19, 0.12, delay, bgmGain);
    if (intensity !== 'intense') return;

    // 킥의 빠른 피치 하강과 어택
    if (beat % 4 === 0 || beat === 10) {
      playTone('sine', 164, 40, 0.22, 0.73, delay, accentGain);
      playNoise(0.026, 0.17, 'highpass', 2400, 930, delay, accentGain);
    }
    // 스네어와 엇박 하이햇
    if (beat === 4 || beat === 12) {
      playTone('triangle', 244, 118, 0.135, 0.32, delay, accentGain);
      playNoise(0.19, 0.48, 'bandpass', 3600, 1320, delay, accentGain);
    } else if (beat % 2) {
      playNoise(beat % 4 === 3 ? 0.09 : 0.045, 0.105, 'highpass', 6200, 4500, delay, accentGain);
    }
    // 상단 옥타브 리드와 지연 응답
    if (note) {
      playTone('sawtooth', note * 1.98, note * 2, 0.195, 0.105, delay, accentGain);
      playTone('triangle', note, note, 0.18, 0.12, delay + stepSec * 1.5, accentGain);
    }
  }

  function pump() {
    if (!ctx || ctx.state !== 'running' || !bgmActive || muted || document.hidden) return;
    var now = ctx.currentTime;
    // 탭 복귀 시 밀린 노트를 한꺼번에 재생하지 않음
    if (nextBeat < now) nextBeat = now + 0.012;
    while (nextBeat < now + cfg.lookAhead) {
      scheduleStep(bgmStep, Math.max(0, nextBeat - ctx.currentTime));
      nextBeat += stepSec;
      bgmStep = (bgmStep + 1) % BASS_NOTES.length;
    }
  }

  function syncBgm() {
    var enabled = ctx && unlocked && bgmActive && !muted && !document.hidden;
    if (enabled && bgmTimer === null) {
      mix(bgmGain, cfg.music, 0.04);
      pump();
      bgmTimer = window.setInterval(pump, cfg.pollMs);
    } else if (!enabled && bgmTimer !== null) {
      window.clearInterval(bgmTimer);
      bgmTimer = null;
      mix(bgmGain, 0, 0.012);
    }
  }

  function startBgm() {
    bgmActive = true;
    syncBgm();
  }

  function stopBgm() {
    bgmActive = false;
    syncBgm();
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
    unlock: unlock,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setBgmIntensity: setBgmIntensity,
    getBgmIntensity: function () { return intensity; },
    playDash: playDash,
    playOverdrive: playOverdrive,
    playBeaconComplete: playBeaconComplete,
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
    playCore: playCore,
    playCredit: playCredit,
    playPickupSpecial: playPickupSpecial,
    playLevelUp: playLevelUp,
    playEvolution: playEvolution,
    playWarning: playWarning,
    playRouletteTick: playRouletteTick,
    playRouletteWin: playRouletteWin,
    playPlayerHit: playPlayerHit,
    playUiClick: playUiClick
  };
})();
