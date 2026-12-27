/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/game.js — 메인 게임 루프, 오브젝트 풀링, 전투·스폰·진화·룰렛·상점·UI 컨트롤러
 */
window.IronGame = window.IronGame || {};

(function () {
  'use strict';

  var Data = null;
  var Audio = null;
  var Renderer = null;

  // 영구 저장 데이터 (localStorage 미지원 환경 대비 메모리 폴백 내장)
  var saveData = {
    credits: 0,
    bestTime: 0,
    bestKills: 0,
    muted: false,
    upgrades: {
      damage: 0,
      maxHp: 0,
      moveSpeed: 0,
      magnet: 0,
      cooldown: 0,
      startCredit: 0
    }
  };

  // DOM 캐시
  var dom = {};

  // 키보드 입력 상태
  var keys = {};

  // 런타임 게임 상태
  var state = {
    mode: 'lobby', // 'lobby' | 'playing' | 'paused' | 'levelup' | 'roulette' | 'result'
    time: 0,
    endless: false,
    victoryAchieved: false,
    nextEndlessBossTime: 360,
    spawnTimer: 0,
    triggeredEvents: {},
    pendingLevelUps: 0,
    currentCards: [],
    rouletteRewards: [],
    rouletteSpinTimer: null,
    toastTimer: null,
    bannerTimer: null,
    lowHpWarned: false,

    camera: { x: 0, y: 0, shakeTime: 0, shakePower: 0, shakeX: 0, shakeY: 0 },

    joystick: {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      knobX: 0,
      knobY: 0,
      dx: 0,
      dy: 0,
      maxRadius: 54
    },

    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facingAngle: -Math.PI * 0.5,
      bankAmount: 0,
      hp: 120,
      maxHp: 120,
      moveSpeed: 215,
      damageMult: 1,
      cooldownMult: 1,
      magnetRadius: 95,
      critChance: 0.08,
      critMult: 1.85,
      armor: 0,
      damageReduction: 0,
      xpMult: 1,
      creditMult: 1,
      level: 1,
      xp: 0,
      nextXp: 20,
      invincibleTimer: 0,
      fireFlashTimer: 0,
      hasHulkbuster: false,
      hulkbusterAuraRadius: 130,
      hulkbusterDps: 0,
      hulkbusterSlow: 1,
      hulkbusterTickTimer: 0,
      trail: [],
      trailTimer: 0
    },

    // 보유 무기 및 보조 모듈 배열
    weapons: [], // [{ id, level, evolved, evolveId, timer }]
    modules: [], // [{ id, level }]

    // 특수 지속형 무기 렌더/판정 상태
    barrierState: {
      active: false,
      evolved: false,
      weaponKey: 'barrier',
      count: 0,
      orbitRadius: 66,
      orbSize: 12,
      rotSpeed: 2.8,
      damage: 15,
      hitInterval: 0.4,
      knockback: 95,
      blockBullets: false,
      angle: 0
    },

    unibeamState: {
      active: false,
      timer: 0,
      tickTimer: 0,
      angle: 0,
      length: 620,
      width: 30,
      tickDamage: 38,
      burstDamage: 46,
      burstRadius: 58
    },

    // 현재 판 통계
    runStats: {
      kills: 0,
      credits: 0,
      weaponDamage: {}
    },

    // 고정 크기 오브젝트 풀
    enemiesPool: [],
    bosses: [],
    projectilesPool: [],
    particlesPool: [],
    damageTextsPool: [],
    coresPool: [],
    pickupsPool: [],

    vfx: {
      shockwaves: [],
      lightnings: [],
      screenFlash: { alpha: 0, color: '#FFFFFF' }
    }
  };

  var lastFrameTime = 0;

  /* =========================================================================
   * 1. 저장소(localStorage) 안전 입출력
   * ========================================================================= */
  function loadSaveData() {
    try {
      var raw = window.localStorage.getItem(Data.CONFIG.saveKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (typeof parsed.credits === 'number') saveData.credits = Math.max(0, Math.floor(parsed.credits));
        if (typeof parsed.bestTime === 'number') saveData.bestTime = Math.max(0, parsed.bestTime);
        if (typeof parsed.bestKills === 'number') saveData.bestKills = Math.max(0, Math.floor(parsed.bestKills));
        if (typeof parsed.muted === 'boolean') saveData.muted = parsed.muted;
        if (parsed.upgrades && typeof parsed.upgrades === 'object') {
          for (var i = 0; i < Data.SHOP_UPGRADES.length; i++) {
            var uid = Data.SHOP_UPGRADES[i].id;
            var maxLv = Data.SHOP_UPGRADES[i].maxLevel;
            var val = Number(parsed.upgrades[uid] || 0);
            saveData.upgrades[uid] = Math.max(0, Math.min(maxLv, Math.floor(val)));
          }
        }
      }
    } catch (e) {
      // 시크릿 모드·파일 프로토콜 제한 시 메모리 상태 유지
    }
  }

  function persistSaveData() {
    try {
      window.localStorage.setItem(Data.CONFIG.saveKey, JSON.stringify(saveData));
    } catch (e) {}
  }

  function resetAllSaveData() {
    saveData.credits = 0;
    saveData.bestTime = 0;
    saveData.bestKills = 0;
    for (var i = 0; i < Data.SHOP_UPGRADES.length; i++) {
      saveData.upgrades[Data.SHOP_UPGRADES[i].id] = 0;
    }
    persistSaveData();
    updateLobbyStatsUI();
    renderShopUI();
  }

  /* =========================================================================
   * 2. 오브젝트 풀 초기화 및 할당 유틸리티
   * ========================================================================= */
  function createPools() {
    var cfg = Data.CONFIG;
    var i;

    state.enemiesPool = [];
    for (i = 0; i < cfg.maxEnemies; i++) {
      state.enemiesPool.push({
        active: false,
        type: 'drone',
        x: 0, y: 0, vx: 0, vy: 0,
        angle: 0,
        hp: 10, maxHp: 10,
        speed: 60, damage: 10, radius: 14,
        knockbackResist: 0,
        xpType: 'small',
        creditChance: 0.08,
        rareChance: 0.01,
        flashTimer: 0,
        slowTimer: 0,
        barrierHitTimer: 0,
        aiming: false,
        aimTimer: 0,
        fireTimer: 1.5,
        aimAngle: 0
      });
    }

    state.projectilesPool = [];
    for (i = 0; i < cfg.maxProjectiles; i++) {
      state.projectilesPool.push({
        active: false,
        isEnemy: false,
        kind: 'repulsor',
        weaponKey: 'repulsor',
        x: 0, y: 0, vx: 0, vy: 0,
        speed: 500,
        angle: 0,
        radius: 7,
        damage: 15,
        pierce: 1,
        splashRadius: 0,
        turnRate: 0,
        knockback: 40,
        life: 0,
        lastHitEnemy: null
      });
    }

    state.particlesPool = [];
    for (i = 0; i < cfg.maxParticles; i++) {
      state.particlesPool.push({
        active: false,
        x: 0, y: 0, vx: 0, vy: 0,
        size: 3, color: '#00E5FF',
        alpha: 1, life: 0, maxLife: 0.4
      });
    }

    state.damageTextsPool = [];
    for (i = 0; i < cfg.maxDamageTexts; i++) {
      state.damageTextsPool.push({
        active: false,
        x: 0, y: 0, vy: -42,
        text: '0',
        isCrit: false,
        isHeal: false,
        alpha: 1,
        life: 0,
        maxLife: 0.55
      });
    }

    state.coresPool = [];
    for (i = 0; i < cfg.maxCores; i++) {
      state.coresPool.push({
        active: false,
        type: 'small',
        xp: 6,
        x: 0, y: 0,
        magnetized: false,
        pullSpeed: 0
      });
    }

    state.pickupsPool = [];
    for (i = 0; i < cfg.maxPickups; i++) {
      state.pickupsPool.push({
        active: false,
        kind: 'credit',
        value: 5,
        x: 0, y: 0,
        bobPhase: 0,
        magnetized: false,
        important: false
      });
    }

    state.vfx.shockwaves = [];
    for (i = 0; i < 16; i++) {
      state.vfx.shockwaves.push({
        active: false,
        x: 0, y: 0,
        radius: 10, maxRadius: 150,
        alpha: 1, color: '#00E5FF', width: 3.5,
        life: 0, maxLife: 0.32
      });
    }

    state.vfx.lightnings = [];
    for (i = 0; i < 24; i++) {
      state.vfx.lightnings.push({
        active: false,
        points: [],
        alpha: 1,
        color: '#00E5FF',
        width: 3.2,
        isOrbital: false,
        strikeX: 0,
        strikeY: 0,
        life: 0,
        maxLife: 0.18
      });
    }
  }

  function clearAllPools() {
    var pools = [
      state.enemiesPool,
      state.projectilesPool,
      state.particlesPool,
      state.damageTextsPool,
      state.coresPool,
      state.pickupsPool,
      state.vfx.shockwaves,
      state.vfx.lightnings
    ];
    for (var p = 0; p < pools.length; p++) {
      var arr = pools[p];
      for (var i = 0; i < arr.length; i++) {
        arr[i].active = false;
      }
    }
    state.bosses = [];
    state.vfx.screenFlash.alpha = 0;
  }

  function allocFromPool(pool, reclaimOldest) {
    for (var i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        return pool[i];
      }
    }
    if (reclaimOldest && pool.length > 0) {
      // 중요 아이템(보급 상자)은 덮어쓰지 않음
      for (var j = 0; j < pool.length; j++) {
        if (!pool[j].important) {
          return pool[j];
        }
      }
    }
    return null;
  }

  /* =========================================================================
   * 3. 게임 시작·초기화 및 플레이어 스탯 재계산
   * ========================================================================= */
  function calcNextXp(lv) {
    var c = Data.XP_CURVE;
    var n = lv - 1;
    return Math.round(c.base + n * c.linear + n * n * c.quad);
  }

  function startNewGame() {
    Audio.unlock();
    Audio.playUiClick();
    Audio.startBgm();

    if (state.rouletteSpinTimer) {
      window.clearInterval(state.rouletteSpinTimer);
      state.rouletteSpinTimer = null;
    }

    clearAllPools();
    hideAllModals();

    state.mode = 'playing';
    state.time = 0;
    state.endless = false;
    state.victoryAchieved = false;
    state.nextEndlessBossTime = 360;
    state.spawnTimer = 0.35;
    state.triggeredEvents = {};
    state.pendingLevelUps = 0;
    state.currentCards = [];
    state.lowHpWarned = false;

    state.camera.x = 0;
    state.camera.y = 0;
    state.camera.shakeTime = 0;
    state.camera.shakePower = 0;
    state.camera.shakeX = 0;
    state.camera.shakeY = 0;

    resetJoystick();

    var p = state.player;
    p.x = 0;
    p.y = 0;
    p.vx = 0;
    p.vy = 0;
    p.facingAngle = -Math.PI * 0.5;
    p.bankAmount = 0;
    p.level = 1;
    p.xp = 0;
    p.nextXp = calcNextXp(1);
    p.invincibleTimer = 0;
    p.fireFlashTimer = 0;
    p.trail = [];
    p.trailTimer = 0;

    // 기본 무기: 리펄서 빔 Lv.1 장착
    state.weapons = [
      { id: 'repulsor', level: 1, evolved: false, evolveId: null, timer: 0.15 }
    ];
    state.modules = [];

    state.barrierState.active = false;
    state.unibeamState.active = false;

    var startBonusCredits = (saveData.upgrades.startCredit || 0) * getShopPerLevel('startCredit');
    state.runStats = {
      kills: 0,
      credits: startBonusCredits,
      weaponDamage: { repulsor: 0 }
    };

    recomputePlayerStats(true);

    dom.lobbyScreen.classList.add('hidden');
    dom.hudLayer.classList.remove('hidden');
    dom.bossHud.classList.add('hidden');
    dom.warningBanner.classList.add('hidden');

    updateHudSlots();
    updateHudNumbers();
    showJarvisToast('start');
  }

  function getShopPerLevel(id) {
    for (var i = 0; i < Data.SHOP_UPGRADES.length; i++) {
      if (Data.SHOP_UPGRADES[i].id === id) {
        return Data.SHOP_UPGRADES[i].perLevel;
      }
    }
    return 0;
  }

  function getModuleLevel(modId) {
    for (var i = 0; i < state.modules.length; i++) {
      if (state.modules[i].id === modId) {
        return state.modules[i].level;
      }
    }
    return 0;
  }

  function getWeaponSlot(weaponId) {
    for (var i = 0; i < state.weapons.length; i++) {
      if (state.weapons[i].id === weaponId) {
        return state.weapons[i];
      }
    }
    return null;
  }

  /**
   * 기본 스탯 + 상점 영구 강화 + 인게임 보조 모듈 + 진화 패시브 합산
   */
  function recomputePlayerStats(fullHeal) {
    var base = Data.PLAYER_BASE;
    var up = saveData.upgrades;
    var p = state.player;
    var prevMaxHp = p.maxHp || base.maxHp;

    // 1) 상점 영구 보너스
    var shopDmgPct = (up.damage || 0) * getShopPerLevel('damage');
    var shopHpAdd = (up.maxHp || 0) * getShopPerLevel('maxHp');
    var shopSpdPct = (up.moveSpeed || 0) * getShopPerLevel('moveSpeed');
    var shopMagPct = (up.magnet || 0) * getShopPerLevel('magnet');
    var shopCdRed = (up.cooldown || 0) * getShopPerLevel('cooldown');

    // 2) 보조 모듈 보너스
    var modHpAdd = 0;
    var modArmor = 0;
    var modSpdPct = 0;
    var modMagPct = 0;
    var modCdRed = 0;
    var modDmgPct = 0;
    var modCritAdd = 0;
    var modXpPct = 0;
    var modCreditPct = 0;

    for (var i = 0; i < state.modules.length; i++) {
      var mSlot = state.modules[i];
      var mDef = Data.MODULES[mSlot.id];
      if (!mDef) continue;
      var lvObj = mDef.levels[mSlot.level - 1];
      if (!lvObj) continue;

      modHpAdd += lvObj.maxHpBonus || 0;
      modArmor += lvObj.armorBonus || 0;
      modSpdPct += lvObj.speedPct || 0;
      modMagPct += lvObj.magnetPct || 0;
      modCdRed += lvObj.cooldownReduction || 0;
      modDmgPct += lvObj.damagePct || 0;
      modCritAdd += lvObj.critBonus || 0;
      modXpPct += lvObj.xpPct || 0;
      modCreditPct += lvObj.creditPct || 0;
    }

    p.maxHp = Math.round(base.maxHp + shopHpAdd + modHpAdd);
    if (fullHeal) {
      p.hp = p.maxHp;
    } else if (p.maxHp > prevMaxHp) {
      p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - prevMaxHp));
    }

    p.moveSpeed = base.moveSpeed * (1 + shopSpdPct + modSpdPct);
    p.damageMult = base.damageMult * (1 + shopDmgPct + modDmgPct);
    p.cooldownMult = Math.max(base.minCooldownMult, 1 - shopCdRed - modCdRed);
    p.magnetRadius = base.magnetRadius * (1 + shopMagPct + modMagPct);
    p.critChance = Math.min(0.75, base.critChance + modCritAdd);
    p.critMult = base.critMult;
    p.armor = base.armor + modArmor;
    p.xpMult = base.xpMult * (1 + modXpPct);
    p.creditMult = base.creditMult * (1 + modCreditPct);

    // 3) 지속형 무기(아크 배리어 / 헐크버스터 오버드라이브) 동기화
    p.hasHulkbuster = false;
    p.damageReduction = 0;

    var empSlot = getWeaponSlot('emp');
    if (empSlot && empSlot.evolved) {
      var hbStats = Data.EVOLUTIONS.hulkbuster.stats;
      p.hasHulkbuster = true;
      p.hulkbusterAuraRadius = hbStats.auraRadius;
      p.hulkbusterDps = hbStats.auraDps;
      p.hulkbusterSlow = hbStats.auraSlowFactor;
      p.damageReduction = hbStats.damageReduction;
    }

    var barSlot = getWeaponSlot('barrier');
    if (barSlot) {
      state.barrierState.active = true;
      if (barSlot.evolved) {
        var hs = Data.EVOLUTIONS.hyper_shield.stats;
        state.barrierState.evolved = true;
        state.barrierState.weaponKey = 'barrier';
        state.barrierState.count = hs.count;
        state.barrierState.orbitRadius = hs.orbitRadius;
        state.barrierState.orbSize = hs.orbSize;
        state.barrierState.rotSpeed = hs.rotSpeed;
        state.barrierState.damage = hs.damage;
        state.barrierState.hitInterval = hs.hitInterval;
        state.barrierState.knockback = hs.knockback;
        state.barrierState.blockBullets = true;
      } else {
        var blv = Data.WEAPONS.barrier.levels[barSlot.level - 1];
        state.barrierState.evolved = false;
        state.barrierState.weaponKey = 'barrier';
        state.barrierState.count = blv.count;
        state.barrierState.orbitRadius = blv.orbitRadius;
        state.barrierState.orbSize = blv.orbSize;
        state.barrierState.rotSpeed = blv.rotSpeed;
        state.barrierState.damage = blv.damage;
        state.barrierState.hitInterval = blv.hitInterval;
        state.barrierState.knockback = blv.knockback;
        state.barrierState.blockBullets = false;
      }
    } else {
      state.barrierState.active = false;
    }
  }

  /* =========================================================================
   * 4. 이펙트·파티클·데미지 숫자·에너지 코어 병합
   * ========================================================================= */
  function triggerShake(duration, power) {
    if (power >= state.camera.shakePower || state.camera.shakeTime <= 0) {
      state.camera.shakePower = power;
    }
    state.camera.shakeTime = Math.max(state.camera.shakeTime, duration);
  }

  function spawnParticles(x, y, count, color, speedMax, sizeBase) {
    for (var i = 0; i < count; i++) {
      var pt = allocFromPool(state.particlesPool, true);
      if (!pt) return;
      var ang = Math.random() * Math.PI * 2;
      var spd = (0.25 + Math.random() * 0.75) * (speedMax || 150);
      pt.active = true;
      pt.x = x;
      pt.y = y;
      pt.vx = Math.cos(ang) * spd;
      pt.vy = Math.sin(ang) * spd;
      pt.size = (sizeBase || 3.5) * (0.7 + Math.random() * 0.7);
      pt.color = color;
      pt.maxLife = 0.22 + Math.random() * 0.25;
      pt.life = pt.maxLife;
      pt.alpha = 1;
    }
  }

  function spawnDamageText(x, y, text, isCrit, isHeal) {
    var dtObj = allocFromPool(state.damageTextsPool, true);
    if (!dtObj) return;
    dtObj.active = true;
    dtObj.x = x + (Math.random() - 0.5) * 14;
    dtObj.y = y - 10;
    dtObj.vy = isCrit ? -56 : -40;
    dtObj.text = text;
    dtObj.isCrit = !!isCrit;
    dtObj.isHeal = !!isHeal;
    dtObj.maxLife = isCrit ? 0.68 : 0.50;
    dtObj.life = dtObj.maxLife;
    dtObj.alpha = 1;
  }

  function spawnShockwave(x, y, maxRadius, color, width, duration) {
    var sw = allocFromPool(state.vfx.shockwaves, true);
    if (!sw) return;
    sw.active = true;
    sw.x = x;
    sw.y = y;
    sw.radius = 12;
    sw.maxRadius = maxRadius;
    sw.color = color || '#00E5FF';
    sw.width = width || 3.5;
    sw.maxLife = duration || 0.28;
    sw.life = sw.maxLife;
    sw.alpha = 0.95;
  }

  function spawnLightningVfx(points, color, width, isOrbital, strikeX, strikeY) {
    var bolt = allocFromPool(state.vfx.lightnings, true);
    if (!bolt) return;
    // 지그재그 세분화 좌표 생성
    var jagged = [];
    for (var i = 0; i < points.length; i++) {
      var cur = points[i];
      jagged.push({ x: cur.x, y: cur.y });
      if (i < points.length - 1) {
        var nxt = points[i + 1];
        var mx = (cur.x + nxt.x) * 0.5 + (Math.random() - 0.5) * 24;
        var my = (cur.y + nxt.y) * 0.5 + (Math.random() - 0.5) * 24;
        jagged.push({ x: mx, y: my });
      }
    }
    bolt.active = true;
    bolt.points = jagged;
    bolt.color = color || '#00E5FF';
    bolt.width = width || 3.4;
    bolt.isOrbital = !!isOrbital;
    bolt.strikeX = strikeX || 0;
    bolt.strikeY = strikeY || 0;
    bolt.maxLife = isOrbital ? 0.24 : 0.16;
    bolt.life = bolt.maxLife;
    bolt.alpha = 1;
  }

  /**
   * 바닥 에너지 코어 160개 초과 시 하위 코어들을 상위 코어로 무손실 자동 병합
   */
  function mergeExcessCores() {
    var order = [
      { from: 'small', to: 'medium', count: 4 },
      { from: 'medium', to: 'large', count: 4 },
      { from: 'large', to: 'mega', count: 3 }
    ];
    for (var step = 0; step < order.length; step++) {
      var rule = order[step];
      var found = [];
      for (var i = 0; i < state.coresPool.length; i++) {
        var c = state.coresPool[i];
        if (c.active && !c.magnetized && c.type === rule.from) {
          found.push(c);
          if (found.length >= rule.count * 4) {
            break;
          }
        }
      }
      if (found.length >= rule.count) {
        for (var g = 0; g + rule.count <= found.length; g += rule.count) {
          var anchor = found[g];
          var sumXp = anchor.xp;
          for (var k = 1; k < rule.count; k++) {
            sumXp += found[g + k].xp;
            found[g + k].active = false;
          }
          anchor.type = rule.to;
          anchor.xp = sumXp;
        }
        return;
      }
    }
  }

  function spawnCore(x, y, type) {
    var slot = allocFromPool(state.coresPool, false);
    if (!slot) {
      mergeExcessCores();
      slot = allocFromPool(state.coresPool, true);
    }
    if (!slot) return;
    var def = Data.DROPS.cores[type] || Data.DROPS.cores.small;
    slot.active = true;
    slot.type = def.id;
    slot.xp = def.xp;
    slot.x = x + (Math.random() - 0.5) * 14;
    slot.y = y + (Math.random() - 0.5) * 14;
    slot.magnetized = false;
    slot.pullSpeed = 0;
  }

  function spawnPickup(x, y, kind, value) {
    var isImportant = kind === 'crate';
    var slot = allocFromPool(state.pickupsPool, true);
    if (!slot) return;
    slot.active = true;
    slot.kind = kind;
    slot.value = value || Data.DROPS.credit.baseValue;
    slot.x = x;
    slot.y = y;
    slot.bobPhase = Math.random() * Math.PI * 2;
    slot.magnetized = false;
    slot.important = isImportant;
  }

  /* =========================================================================
   * 5. 스폰 시스템 (5분 웨이브 테이블 + 1:30/3:30 러시 + 2:30/5:00 보스)
   * ========================================================================= */
  function getCurrentWave() {
    var t = state.time;
    var waves = Data.WAVES;
    for (var i = 0; i < waves.length; i++) {
      if (t >= waves[i].start && t < waves[i].end) {
        return waves[i];
      }
    }
    // 5:00 이후 무한 모드 스케일링
    var overMin = Math.max(0, (t - 300) / 60);
    return {
      spawnInterval: Math.max(0.32, 0.48 - overMin * 0.03),
      batchSize: Math.min(9, 6 + Math.floor(overMin)),
      hpMult: 3.3 * Math.pow(1.34, overMin),
      speedMult: Math.min(1.45, 1.20 + overMin * 0.04),
      weights: { drone: 22, spider: 30, heavy: 26, turret: 22 }
    };
  }

  function rollWeightedKey(weights) {
    var total = 0;
    var k;
    for (k in weights) {
      if (Object.prototype.hasOwnProperty.call(weights, k)) {
        total += weights[k];
      }
    }
    var r = Math.random() * total;
    var acc = 0;
    for (k in weights) {
      if (Object.prototype.hasOwnProperty.call(weights, k)) {
        acc += weights[k];
        if (r <= acc) return k;
      }
    }
    return 'drone';
  }

  function getEdgeSpawnPosition(extraRadius) {
    var vp = Renderer.getViewport();
    var margin = Data.CONFIG.spawnMargin + (extraRadius || 0);
    var halfW = vp.width * 0.5 + margin;
    var halfH = vp.height * 0.5 + margin;
    var px = state.player.x;
    var py = state.player.y;
    var side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: px + (Math.random() * 2 - 1) * halfW, y: py - halfH };
    if (side === 1) return { x: px + halfW, y: py + (Math.random() * 2 - 1) * halfH };
    if (side === 2) return { x: px + (Math.random() * 2 - 1) * halfW, y: py + halfH };
    return { x: px - halfW, y: py + (Math.random() * 2 - 1) * halfH };
  }

  function spawnEnemy(typeId, x, y, hpMult, speedMult) {
    var en = allocFromPool(state.enemiesPool, false);
    if (!en) return null;
    var def = Data.ENEMIES[typeId] || Data.ENEMIES.drone;
    en.active = true;
    en.type = def.id;
    en.x = x;
    en.y = y;
    en.vx = 0;
    en.vy = 0;
    en.angle = 0;
    en.maxHp = Math.round(def.hp * (hpMult || 1));
    en.hp = en.maxHp;
    en.speed = def.speed * (speedMult || 1);
    en.damage = def.damage;
    en.radius = def.radius;
    en.knockbackResist = def.knockbackResist || 0;
    en.xpType = def.xpType;
    en.creditChance = def.creditChance;
    en.rareChance = def.rareChance;
    en.flashTimer = 0;
    en.slowTimer = 0;
    en.barrierHitTimer = 0;
    en.aiming = false;
    en.aimTimer = 0;
    en.fireTimer = 1.1 + Math.random() * 1.3;
    en.aimAngle = 0;
    return en;
  }

  function spawnBoss(bossId, endlessScale) {
    var def = Data.BOSSES[bossId];
    if (!def) return;
    var vp = Renderer.getViewport();
    var spawnDist = Math.max(vp.width, vp.height) * 0.46;
    var ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.8;
    var scale = endlessScale || 1;

    var boss = {
      active: true,
      id: def.id,
      name: def.name,
      isMiniBoss: !!def.isMiniBoss,
      x: state.player.x + Math.cos(ang) * spawnDist,
      y: state.player.y + Math.sin(ang) * spawnDist,
      vx: 0,
      vy: 0,
      angle: 0,
      maxHp: Math.round(def.hp * scale),
      hp: Math.round(def.hp * scale),
      speed: def.speed,
      damage: Math.round(def.damage * Math.sqrt(scale)),
      radius: def.radius,
      knockbackResist: def.knockbackResist || 0.9,
      flashTimer: 0,
      barrierHitTimer: 0,
      phase: 1,
      stateName: 'chase',
      patternTimer: 2.0,
      actionTimer: 0,
      spiralAngle: 0,
      spiralShotTimer: 0,
      patternIndex: 0,
      telegraphType: null,
      telegraphAngle: 0,
      laserActive: false,
      laserAngles: [],
      laserLength: def.laserLength || 680,
      laserWidth: def.laserWidth || 26,
      laserHitCooldown: 0,
      dashDirX: 0,
      dashDirY: 0,
      dropsCrate: !!def.dropsCrate,
      triggersVictory: !!def.triggersVictory && !state.victoryAchieved,
      creditReward: def.creditReward || 50,
      coreCount: def.coreCount || 8,
      def: def
    };
    state.bosses.push(boss);
    updateBossHud();
  }

  function updateWaveAndEvents(dt) {
    // 1) 고정 타임라인 이벤트 체크 (1:30 러시, 2:30 커맨더, 3:30 러시, 5:00 센티널)
    var events = Data.EVENTS;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!state.triggeredEvents[ev.id] && state.time >= ev.time) {
        state.triggeredEvents[ev.id] = true;
        triggerTimelineEvent(ev);
      }
    }

    // 무한 모드 60초 주기 보스 스폰
    if (state.endless && state.time >= state.nextEndlessBossTime) {
      var endlessFactor = 1.35 + ((state.time - 300) / 60) * 0.55;
      var nextBossId = Math.floor((state.time - 300) / 60) % 2 === 1 ? 'commander' : 'sentinel';
      spawnBoss(nextBossId, endlessFactor);
      showWarningBanner('WARNING: ENDLESS OVERLORD');
      Audio.playWarning();
      state.nextEndlessBossTime += 60;
    }

    // 2) 일반 웨이브 스폰
    var wave = getCurrentWave();
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = wave.spawnInterval;
      for (var b = 0; b < wave.batchSize; b++) {
        var eType = rollWeightedKey(wave.weights);
        var pos = getEdgeSpawnPosition(10);
        spawnEnemy(eType, pos.x, pos.y, wave.hpMult, wave.speedMult);
      }
    }
  }

  function triggerTimelineEvent(ev) {
    var wave = getCurrentWave();
    Audio.playWarning();
    showWarningBanner(ev.bannerText);
    if (ev.jarvisKey) {
      showJarvisToast(ev.jarvisKey);
    }

    if (ev.type === 'rush') {
      // 플레이어 주변 원형 포위망 스폰
      var vp = Renderer.getViewport();
      var ringR = Math.max(vp.width, vp.height) * 0.54;
      for (var i = 0; i < ev.ringCount; i++) {
        var ang = (i * Math.PI * 2) / ev.ringCount;
        var rx = state.player.x + Math.cos(ang) * ringR;
        var ry = state.player.y + Math.sin(ang) * ringR;
        spawnEnemy(ev.ringEnemy, rx, ry, wave.hpMult, wave.speedMult);
      }
      if (ev.spawnCarrier) {
        spawnBoss('rush_carrier', wave.hpMult * 0.85);
      }
    } else if (ev.type === 'boss') {
      spawnBoss(ev.bossId, 1);
      for (var k = 0; k < (ev.escortCount || 8); k++) {
        var pos = getEdgeSpawnPosition(20);
        spawnEnemy('drone', pos.x, pos.y, wave.hpMult, wave.speedMult);
      }
    }
  }

  /* =========================================================================
   * 6. 무기 자동 발사 및 오버차지 진화 공격 처리
   * ========================================================================= */
  function findNearestTarget(fromX, fromY, maxRange, excludeSet) {
    var best = null;
    var bestD2 = maxRange ? maxRange * maxRange : Infinity;
    var i, t, dx, dy, d2;

    // 보스 우선/동등 거리 탐색
    for (i = 0; i < state.bosses.length; i++) {
      t = state.bosses[i];
      if (!t.active || (excludeSet && excludeSet.indexOf(t) !== -1)) continue;
      dx = t.x - fromX;
      dy = t.y - fromY;
      d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = t;
      }
    }

    for (i = 0; i < state.enemiesPool.length; i++) {
      t = state.enemiesPool[i];
      if (!t.active || (excludeSet && excludeSet.indexOf(t) !== -1)) continue;
      dx = t.x - fromX;
      dy = t.y - fromY;
      d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = t;
      }
    }
    return best;
  }

  function updateWeapons(dt) {
    var p = state.player;
    if (p.fireFlashTimer > 0) {
      p.fireFlashTimer -= dt;
    }

    // 1) 보유 무기 쿨타임 및 자동 발사
    for (var i = 0; i < state.weapons.length; i++) {
      var slot = state.weapons[i];
      if (slot.id === 'barrier') continue; // 배리어는 상시 궤도 판정

      slot.timer -= dt;
      if (slot.timer <= 0) {
        var fired = fireWeaponSlot(slot);
        if (!fired) {
          // 사거리 내 표적이 없으면 0.12초 후 재탐색
          slot.timer = 0.12;
        }
      }
    }

    // 2) 아크 배리어 / 하이퍼 아크 실드 회전 및 충돌
    if (state.barrierState.active) {
      updateBarrierWeapon(dt);
    }

    // 3) 오버차지 유니빔 지속 조사 판정
    if (state.unibeamState.active) {
      updateUnibeamActive(dt);
    }

    // 4) 헐크버스터 오버드라이브 상시 아우라 감속·도트 피해
    if (p.hasHulkbuster) {
      updateHulkbusterAura(dt);
    }
  }

  function fireWeaponSlot(slot) {
    var p = state.player;
    var cdMult = p.cooldownMult;

    if (slot.id === 'repulsor') {
      if (slot.evolved) {
        var uStats = Data.EVOLUTIONS.unibeam.stats;
        var uTarget = findNearestTarget(p.x, p.y, uStats.beamLength * 0.95);
        if (!uTarget) return false;
        slot.timer = uStats.cooldown * cdMult;
        startUnibeam(uTarget, uStats);
        return true;
      }
      var rLv = Data.WEAPONS.repulsor.levels[slot.level - 1];
      var rTarget = findNearestTarget(p.x, p.y, 460);
      if (!rTarget) return false;

      slot.timer = rLv.cooldown * cdMult;
      var baseAng = Math.atan2(rTarget.y - p.y, rTarget.x - p.x);
      var spread = 0.10;
      for (var c = 0; c < rLv.count; c++) {
        var offset = (c - (rLv.count - 1) * 0.5) * spread;
        spawnPlayerProjectile('repulsor', 'repulsor', p.x, p.y, baseAng + offset, rLv.speed, rLv.damage, rLv.pierce, 0, 0, rLv.size, rLv.knockback);
      }
      p.fireFlashTimer = 0.09;
      Audio.playRepulsor();
      return true;
    }

    if (slot.id === 'missile') {
      var isValkyrie = slot.evolved;
      var mStats = isValkyrie ? Data.EVOLUTIONS.valkyrie_missile.stats : Data.WEAPONS.missile.levels[slot.level - 1];
      var mTarget = findNearestTarget(p.x, p.y, 520);
      if (!mTarget) return false;

      slot.timer = mStats.cooldown * cdMult;
      var centerAng = Math.atan2(mTarget.y - p.y, mTarget.x - p.x);
      for (var m = 0; m < mStats.count; m++) {
        var fan = (m - (mStats.count - 1) * 0.5) * 0.24;
        spawnPlayerProjectile(
          isValkyrie ? 'valkyrie' : 'missile',
          'missile',
          p.x,
          p.y,
          centerAng + fan,
          mStats.speed,
          mStats.damage,
          1,
          mStats.splashRadius,
          mStats.turnRate,
          9,
          mStats.knockback
        );
      }
      Audio.playMissile();
      return true;
    }

    if (slot.id === 'laser') {
      if (slot.evolved) {
        return fireOrbitalStormLaser(slot, cdMult);
      }
      var lLv = Data.WEAPONS.laser.levels[slot.level - 1];
      var usedRoots = [];
      var firedAny = false;
      for (var b = 0; b < lLv.beams; b++) {
        var first = findNearestTarget(p.x, p.y, lLv.range, usedRoots);
        if (!first) break;
        usedRoots.push(first);
        firedAny = true;

        var chainTargets = [first];
        var curr = first;
        for (var ch = 1; ch < lLv.chains; ch++) {
          var nextT = findNearestTarget(curr.x, curr.y, lLv.chainRange, chainTargets);
          if (!nextT) break;
          chainTargets.push(nextT);
          curr = nextT;
        }

        var pts = [{ x: p.x, y: p.y }];
        for (var ti = 0; ti < chainTargets.length; ti++) {
          var tgt = chainTargets[ti];
          pts.push({ x: tgt.x, y: tgt.y });
          var falloff = Math.max(0.65, 1 - ti * 0.06);
          var pushA = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          applyWeaponDamage(tgt, lLv.damage * falloff, lLv.knockback, pushA, 'laser');
        }
        spawnLightningVfx(pts, '#FFE600', 3.2, false, 0, 0);
      }
      if (!firedAny) return false;
      slot.timer = lLv.cooldown * cdMult;
      Audio.playLaser(false);
      return true;
    }

    if (slot.id === 'emp') {
      if (slot.evolved) {
        var hb = Data.EVOLUTIONS.hulkbuster.stats;
        slot.timer = hb.cooldown * cdMult;
        emitEmpPulse(hb.shockRadius, hb.shockDamage, hb.knockback, 2.0, '#F5C542', true);
        return true;
      }
      var eLv = Data.WEAPONS.emp.levels[slot.level - 1];
      slot.timer = eLv.cooldown * cdMult;
      emitEmpPulse(eLv.radius, eLv.damage, eLv.knockback, eLv.slowSec, '#39FF14', false);
      return true;
    }

    return false;
  }

  function spawnPlayerProjectile(kind, weaponKey, x, y, angle, speed, damage, pierce, splashRadius, turnRate, radius, knockback) {
    var pr = allocFromPool(state.projectilesPool, true);
    if (!pr) return;
    pr.active = true;
    pr.isEnemy = false;
    pr.kind = kind;
    pr.weaponKey = weaponKey;
    pr.x = x;
    pr.y = y;
    pr.angle = angle;
    pr.speed = speed;
    pr.vx = Math.cos(angle) * speed;
    pr.vy = Math.sin(angle) * speed;
    pr.damage = damage;
    pr.pierce = pierce || 1;
    pr.splashRadius = splashRadius || 0;
    pr.turnRate = turnRate || 0;
    pr.radius = radius || 7;
    pr.knockback = knockback || 45;
    pr.life = splashRadius > 0 ? 2.4 : 1.5;
    pr.lastHitEnemy = null;
  }

  function startUnibeam(target, uStats) {
    var p = state.player;
    var ang = Math.atan2(target.y - p.y, target.x - p.x);
    var u = state.unibeamState;
    u.active = true;
    u.timer = uStats.beamDuration;
    u.tickTimer = 0;
    u.angle = ang;
    u.length = uStats.beamLength;
    u.width = uStats.beamWidth;
    u.tickDamage = uStats.tickDamage;
    u.burstDamage = uStats.burstDamage;
    u.burstRadius = uStats.burstRadius;

    // 보조 리펄서 볼트 동시 발사
    for (var s = 0; s < uStats.subBolts; s++) {
      var off = (s - (uStats.subBolts - 1) * 0.5) * 0.22;
      spawnPlayerProjectile('repulsor', 'repulsor', p.x, p.y, ang + off, 700, uStats.subBoltDamage, 4, 0, 0, 8, 70);
    }

    p.fireFlashTimer = uStats.beamDuration;
    triggerShake(0.18, 4);
    Audio.playUnibeam();
  }

  function updateUnibeamActive(dt) {
    var u = state.unibeamState;
    var p = state.player;
    u.timer -= dt;
    if (u.timer <= 0) {
      u.active = false;
      return;
    }

    // 가까운 표적 방향으로 부드럽게 조준 추적
    var nearest = findNearestTarget(p.x, p.y, u.length);
    if (nearest) {
      var desired = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      var diff = normalizeAngle(desired - u.angle);
      u.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }

    u.tickTimer -= dt;
    if (u.tickTimer <= 0) {
      u.tickTimer = Data.EVOLUTIONS.unibeam.stats.tickInterval;
      var x2 = p.x + Math.cos(u.angle) * u.length;
      var y2 = p.y + Math.sin(u.angle) * u.length;
      var halfW = u.width * 0.55;
      var burstCount = 0;

      // 선분-원 거리 제곱 판정으로 광선 관통 타격
      var hitTargets = collectLineTargets(p.x, p.y, x2, y2, halfW);
      for (var i = 0; i < hitTargets.length; i++) {
        var t = hitTargets[i];
        applyWeaponDamage(t, u.tickDamage, 50, u.angle, 'repulsor');
        if (burstCount < 3) {
          burstCount++;
          spawnShockwave(t.x, t.y, u.burstRadius, '#00E5FF', 2.4, 0.18);
          damageArea(t.x, t.y, u.burstRadius, u.burstDamage * 0.5, 45, 'repulsor');
        }
      }
    }
  }

  function fireOrbitalStormLaser(slot, cdMult) {
    var oStats = Data.EVOLUTIONS.orbital_laser.stats;
    var p = state.player;
    var chosen = [];
    var fired = false;

    for (var s = 0; s < oStats.strikes; s++) {
      var root = findNearestTarget(p.x, p.y, oStats.range, chosen);
      if (!root) break;
      chosen.push(root);
      fired = true;

      // 위성 착탄 충격파
      spawnShockwave(root.x, root.y, oStats.strikeRadius, '#00E5FF', 3, 0.22);
      damageArea(root.x, root.y, oStats.strikeRadius, oStats.damage * 0.55, oStats.knockback, 'laser');

      // 주변 연쇄 방전
      var chain = [root];
      var cur = root;
      for (var c = 1; c < oStats.chains; c++) {
        var nxt = findNearestTarget(cur.x, cur.y, oStats.chainRange, chain);
        if (!nxt) break;
        chain.push(nxt);
        cur = nxt;
      }

      var pts = [];
      for (var ci = 0; ci < chain.length; ci++) {
        var ct = chain[ci];
        pts.push({ x: ct.x, y: ct.y });
        var pushAng = Math.atan2(ct.y - p.y, ct.x - p.x);
        applyWeaponDamage(ct, oStats.damage * Math.max(0.7, 1 - ci * 0.04), oStats.knockback, pushAng, 'laser');
      }
      if (pts.length === 1) {
        pts.push({ x: root.x + 12, y: root.y - 12 });
      }
      spawnLightningVfx(pts, '#00E5FF', 4.0, true, root.x, root.y);
    }

    if (!fired) return false;
    slot.timer = oStats.cooldown * cdMult;
    Audio.playLaser(true);
    return true;
  }

  function emitEmpPulse(radius, damage, knockback, slowSec, color, isHulkbuster) {
    var p = state.player;
    spawnShockwave(p.x, p.y, radius, color, isHulkbuster ? 5 : 3.6, 0.32);
    if (isHulkbuster) {
      triggerShake(0.14, 4);
    }
    Audio.playEmp(isHulkbuster);

    var r2 = radius * radius;
    var i, pr, dx, dy;

    // 범위 내 적 탄환 완전 소거
    for (i = 0; i < state.projectilesPool.length; i++) {
      pr = state.projectilesPool[i];
      if (!pr.active || !pr.isEnemy) continue;
      dx = pr.x - p.x;
      dy = pr.y - p.y;
      if (dx * dx + dy * dy <= r2) {
        pr.active = false;
        spawnParticles(pr.x, pr.y, 3, '#00E5FF', 70, 2.5);
      }
    }

    // 범위 내 적 타격 + 넉백 + 감속
    for (i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;
      dx = en.x - p.x;
      dy = en.y - p.y;
      if (dx * dx + dy * dy <= (radius + en.radius) * (radius + en.radius)) {
        en.slowTimer = Math.max(en.slowTimer, slowSec);
        applyWeaponDamage(en, damage, knockback, Math.atan2(dy, dx), 'emp');
      }
    }

    for (i = 0; i < state.bosses.length; i++) {
      var boss = state.bosses[i];
      if (!boss.active) continue;
      dx = boss.x - p.x;
      dy = boss.y - p.y;
      if (dx * dx + dy * dy <= (radius + boss.radius) * (radius + boss.radius)) {
        applyWeaponDamage(boss, damage, knockback, Math.atan2(dy, dx), 'emp');
      }
    }
  }

  function updateBarrierWeapon(dt) {
    var b = state.barrierState;
    var p = state.player;
    b.angle = (b.angle + b.rotSpeed * dt) % (Math.PI * 2);

    // 하이퍼 아크 실드 진화 시 궤도 안쪽 적 탄환 차단
    if (b.blockBullets) {
      var shieldR2 = (b.orbitRadius + b.orbSize) * (b.orbitRadius + b.orbSize);
      for (var pi = 0; pi < state.projectilesPool.length; pi++) {
        var pr = state.projectilesPool[pi];
        if (!pr.active || !pr.isEnemy) continue;
        var pdx = pr.x - p.x;
        var pdy = pr.y - p.y;
        if (pdx * pdx + pdy * pdy <= shieldR2) {
          pr.active = false;
          spawnParticles(pr.x, pr.y, 3, '#FFE600', 80, 2.5);
        }
      }
    }

    for (var oi = 0; oi < b.count; oi++) {
      var oa = b.angle + (oi * Math.PI * 2) / b.count;
      var ox = p.x + Math.cos(oa) * b.orbitRadius;
      var oy = p.y + Math.sin(oa) * b.orbitRadius;

      // 일반 적 충돌
      for (var ei = 0; ei < state.enemiesPool.length; ei++) {
        var en = state.enemiesPool[ei];
        if (!en.active || en.barrierHitTimer > 0) continue;
        var dx = en.x - ox;
        var dy = en.y - oy;
        var rSum = b.orbSize + en.radius;
        if (dx * dx + dy * dy <= rSum * rSum) {
          en.barrierHitTimer = b.hitInterval;
          applyWeaponDamage(en, b.damage, b.knockback, Math.atan2(en.y - p.y, en.x - p.x), 'barrier');
        }
      }

      // 보스 충돌
      for (var bi = 0; bi < state.bosses.length; bi++) {
        var boss = state.bosses[bi];
        if (!boss.active || boss.barrierHitTimer > 0) continue;
        var bdx = boss.x - ox;
        var bdy = boss.y - oy;
        var brSum = b.orbSize + boss.radius;
        if (bdx * bdx + bdy * bdy <= brSum * brSum) {
          boss.barrierHitTimer = b.hitInterval;
          applyWeaponDamage(boss, b.damage, b.knockback, Math.atan2(boss.y - p.y, boss.x - p.x), 'barrier');
        }
      }
    }
  }

  function updateHulkbusterAura(dt) {
    var p = state.player;
    var r = p.hulkbusterAuraRadius;
    var i, en, dx, dy;

    // 아우라 내 적 상시 감속 갱신
    for (i = 0; i < state.enemiesPool.length; i++) {
      en = state.enemiesPool[i];
      if (!en.active) continue;
      dx = en.x - p.x;
      dy = en.y - p.y;
      if (dx * dx + dy * dy <= (r + en.radius) * (r + en.radius)) {
        en.slowTimer = Math.max(en.slowTimer, 0.2);
      }
    }

    // 0.25초마다 도트 피해 적용
    p.hulkbusterTickTimer -= dt;
    if (p.hulkbusterTickTimer <= 0) {
      p.hulkbusterTickTimer = 0.25;
      damageArea(p.x, p.y, r, p.hulkbusterDps * 0.25, 25, 'emp');
    }
  }

  /* =========================================================================
   * 7. 피해 계산, 피격 플래시, 넉백, 사망 및 드롭 처리
   * ========================================================================= */
  function damageArea(cx, cy, radius, baseDmg, knockback, weaponKey) {
    var i, dx, dy, rSum;
    for (i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;
      dx = en.x - cx;
      dy = en.y - cy;
      rSum = radius + en.radius;
      if (dx * dx + dy * dy <= rSum * rSum) {
        applyWeaponDamage(en, baseDmg, knockback, Math.atan2(dy, dx), weaponKey);
      }
    }
    for (i = 0; i < state.bosses.length; i++) {
      var boss = state.bosses[i];
      if (!boss.active) continue;
      dx = boss.x - cx;
      dy = boss.y - cy;
      rSum = radius + boss.radius;
      if (dx * dx + dy * dy <= rSum * rSum) {
        applyWeaponDamage(boss, baseDmg, knockback, Math.atan2(dy, dx), weaponKey);
      }
    }
  }

  function collectLineTargets(x1, y1, x2, y2, halfWidth) {
    var results = [];
    var segDx = x2 - x1;
    var segDy = y2 - y1;
    var segLen2 = segDx * segDx + segDy * segDy || 1;

    function checkTarget(t) {
      var proj = ((t.x - x1) * segDx + (t.y - y1) * segDy) / segLen2;
      if (proj < 0) proj = 0;
      else if (proj > 1) proj = 1;
      var cx = x1 + proj * segDx;
      var cy = y1 + proj * segDy;
      var dx = t.x - cx;
      var dy = t.y - cy;
      var r = halfWidth + t.radius;
      if (dx * dx + dy * dy <= r * r) {
        results.push(t);
      }
    }

    for (var i = 0; i < state.enemiesPool.length; i++) {
      if (state.enemiesPool[i].active) checkTarget(state.enemiesPool[i]);
    }
    for (var b = 0; b < state.bosses.length; b++) {
      if (state.bosses[b].active) checkTarget(state.bosses[b]);
    }
    return results;
  }

  function applyWeaponDamage(target, rawBaseDmg, knockback, pushAngle, weaponKey) {
    if (!target || !target.active) return;

    var p = state.player;
    var isCrit = Math.random() < p.critChance;
    var mult = p.damageMult * (isCrit ? p.critMult : 1);
    var dmg = Math.max(1, Math.round(rawBaseDmg * mult));

    target.hp -= dmg;
    target.flashTimer = Data.CONFIG.hitFlashDuration;

    // 무기별 누적 피해량 집계
    var key = weaponKey || 'repulsor';
    state.runStats.weaponDamage[key] = (state.runStats.weaponDamage[key] || 0) + dmg;

    // 넉백 (저항률 반영)
    var kb = (knockback || 0) * (1 - (target.knockbackResist || 0));
    if (kb > 1 && typeof pushAngle === 'number') {
      target.x += Math.cos(pushAngle) * kb * 0.16;
      target.y += Math.sin(pushAngle) * kb * 0.16;
    }

    spawnDamageText(target.x, target.y - target.radius * 0.5, isCrit ? 'CRIT ' + dmg : String(dmg), isCrit, false);
    spawnParticles(target.x, target.y, isCrit ? 4 : 2, isCrit ? '#FFE600' : '#00E5FF', 110, 2.8);
    Audio.playHit(isCrit);

    if (target.hp <= 0) {
      if (target.def) {
        onBossKilled(target);
      } else {
        onEnemyKilled(target);
      }
    } else if (target.def) {
      updateBossHud();
    }
  }

  function onEnemyKilled(en) {
    en.active = false;
    state.runStats.kills++;

    spawnParticles(en.x, en.y, en.type === 'heavy' ? 12 : 6, en.type === 'heavy' ? '#FF3B30' : '#F5C542', 170, 3.6);
    Audio.playExplosion(en.type === 'heavy');

    // 에너지 코어 드롭
    spawnCore(en.x, en.y, en.xpType || 'small');

    // 스타크 크레딧 드롭 확률
    if (Math.random() < (en.creditChance || 0.08)) {
      var cVal = en.type === 'heavy' ? Data.DROPS.credit.heavyValue : Data.DROPS.credit.baseValue;
      spawnPickup(en.x + 8, en.y - 6, 'credit', cVal);
    }

    // 희귀 아이템(리페어 키트 / 마그넷 펄스 / 아크 폭탄) 드롭
    if (Math.random() < (en.rareChance || 0.01)) {
      var rareKind = rollWeightedKey(Data.DROPS.rareWeights);
      spawnPickup(en.x - 8, en.y + 6, rareKind, 0);
    }
  }

  function onBossKilled(boss) {
    boss.active = false;
    state.runStats.kills++;

    spawnParticles(boss.x, boss.y, 28, '#FFE600', 260, 5.2);
    spawnParticles(boss.x, boss.y, 20, '#FF3B30', 220, 4.5);
    spawnShockwave(boss.x, boss.y, 210, '#FFE600', 5.5, 0.42);
    triggerShake(0.42, 10);
    Audio.playExplosion(true);

    // 대량 코어 및 크레딧 보상
    for (var i = 0; i < boss.coreCount; i++) {
      var ang = (i * Math.PI * 2) / boss.coreCount;
      var dist = 16 + (i % 3) * 14;
      spawnCore(boss.x + Math.cos(ang) * dist, boss.y + Math.sin(ang) * dist, 'large');
    }

    var gainedCredits = Math.round(boss.creditReward * state.player.creditMult);
    state.runStats.credits += gainedCredits;
    spawnDamageText(boss.x, boss.y - 24, '+' + gainedCredits + ' ⬢', true, false);

    // 스타크 보급 상자 드롭
    if (boss.dropsCrate && !boss.triggersVictory) {
      spawnPickup(boss.x, boss.y, 'crate', 0);
    }

    updateBossHud();

    // 5:00 최종 보스(울트론 센티널) 첫 처치 시 승리 화면 진입!
    if (boss.triggersVictory) {
      state.victoryAchieved = true;
      state.vfx.screenFlash.color = '#FFFFFF';
      state.vfx.screenFlash.alpha = 0.7;
      openResultModal(true);
    }
  }

  /* =========================================================================
   * 8. 프레임 시뮬레이션 루프 (플레이어·적·보스·투사체·아이템)
   * ========================================================================= */
  function updateGameplay(dt) {
    state.time += dt;

    updatePlayerMovement(dt);
    updateWaveAndEvents(dt);
    updateWeapons(dt);
    updateProjectiles(dt);
    updateEnemies(dt);
    updateBosses(dt);
    updateCoresAndPickups(dt);
    updateVfxAndCamera(dt);
    updateHudNumbers();
  }

  function updatePlayerMovement(dt) {
    var p = state.player;
    if (p.invincibleTimer > 0) {
      p.invincibleTimer -= dt;
    }

    var moveX = 0;
    var moveY = 0;

    // 1) 플로팅 터치 조이스틱 입력 우선
    if (state.joystick.active) {
      moveX = state.joystick.dx;
      moveY = state.joystick.dy;
    } else {
      // 2) PC WASD / 화살표 입력
      if (keys['KeyW'] || keys['ArrowUp']) moveY -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) moveY += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
      if (moveX !== 0 && moveY !== 0) {
        var inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
      }
    }

    p.vx = moveX * p.moveSpeed;
    p.vy = moveY * p.moveSpeed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // 비행 방향 각도 및 기울기(Banking) 보간
    if (moveX * moveX + moveY * moveY > 0.01) {
      var targetAng = Math.atan2(moveY, moveX);
      var diff = normalizeAngle(targetAng - p.facingAngle);
      p.bankAmount = Math.max(-1, Math.min(1, diff * 1.8));
      p.facingAngle = normalizeAngle(p.facingAngle + diff * Math.min(1, dt * 14));

      // 이동 시 비행 잔상 기록
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.045;
        p.trail.unshift({ x: p.x, y: p.y, angle: p.facingAngle, alpha: 0.24 });
        if (p.trail.length > 5) {
          p.trail.pop();
        }
      }
    } else {
      p.bankAmount *= Math.max(0, 1 - dt * 10);
    }

    for (var i = p.trail.length - 1; i >= 0; i--) {
      p.trail[i].alpha -= dt * 1.1;
      if (p.trail[i].alpha <= 0.01) {
        p.trail.splice(i, 1);
      }
    }

    // 카메라가 아이언맨을 부드럽게 추적
    state.camera.x += (p.x - state.camera.x) * Math.min(1, dt * 16);
    state.camera.y += (p.y - state.camera.y) * Math.min(1, dt * 16);
  }

  function damagePlayer(rawDmg) {
    var p = state.player;
    if (p.invincibleTimer > 0 || state.mode !== 'playing') return;

    var reduced = rawDmg * (1 - (p.damageReduction || 0)) - (p.armor || 0);
    var finalDmg = Math.max(1, Math.round(reduced));

    p.hp = Math.max(0, p.hp - finalDmg);
    p.invincibleTimer = Data.PLAYER_BASE.invincibleDuration;

    triggerShake(0.18, 6);
    state.vfx.screenFlash.color = '#FF2A85';
    state.vfx.screenFlash.alpha = 0.22;
    spawnDamageText(p.x, p.y - 16, '-' + finalDmg, false, false);
    Audio.playPlayerHit();

    if (p.hp > 0 && p.hp <= p.maxHp * 0.28 && !state.lowHpWarned) {
      state.lowHpWarned = true;
      showJarvisToast('lowHp');
    }

    if (p.hp <= 0) {
      openResultModal(false);
    }
  }

  function healPlayer(amount) {
    var p = state.player;
    var actual = Math.max(1, Math.round(amount));
    p.hp = Math.min(p.maxHp, p.hp + actual);
    if (p.hp > p.maxHp * 0.35) {
      state.lowHpWarned = false;
    }
    spawnDamageText(p.x, p.y - 18, '+' + actual + ' HP', false, true);
    spawnParticles(p.x, p.y, 8, '#39FF14', 110, 3.2);
  }

  function updateProjectiles(dt) {
    var p = state.player;
    var hitR = Data.PLAYER_BASE.hitRadius;

    for (var i = 0; i < state.projectilesPool.length; i++) {
      var pr = state.projectilesPool[i];
      if (!pr.active) continue;

      pr.life -= dt;
      if (pr.life <= 0) {
        if (!pr.isEnemy && pr.splashRadius > 0) {
          explodeMissile(pr);
        }
        pr.active = false;
        continue;
      }

      // 유도 미사일 선회 추적
      if (!pr.isEnemy && pr.turnRate > 0) {
        var homingTarget = findNearestTarget(pr.x, pr.y, 380);
        if (homingTarget) {
          var desired = Math.atan2(homingTarget.y - pr.y, homingTarget.x - pr.x);
          var diff = normalizeAngle(desired - pr.angle);
          var maxTurn = pr.turnRate * dt;
          pr.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
          pr.vx = Math.cos(pr.angle) * pr.speed;
          pr.vy = Math.sin(pr.angle) * pr.speed;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // 적 탄환 → 플레이어 충돌
      if (pr.isEnemy) {
        var pdx = pr.x - p.x;
        var pdy = pr.y - p.y;
        var prSum = pr.radius + hitR;
        if (pdx * pdx + pdy * pdy <= prSum * prSum) {
          pr.active = false;
          damagePlayer(pr.damage);
        }
        continue;
      }

      // 플레이어 탄환 → 보스 및 일반 적 충돌 (거리 제곱 비교)
      var hitTarget = null;
      var bi, boss, bdx, bdy, brSum;
      for (bi = 0; bi < state.bosses.length; bi++) {
        boss = state.bosses[bi];
        if (!boss.active || pr.lastHitEnemy === boss) continue;
        bdx = boss.x - pr.x;
        bdy = boss.y - pr.y;
        brSum = boss.radius + pr.radius;
        if (bdx * bdx + bdy * bdy <= brSum * brSum) {
          hitTarget = boss;
          break;
        }
      }

      if (!hitTarget) {
        for (var ei = 0; ei < state.enemiesPool.length; ei++) {
          var en = state.enemiesPool[ei];
          if (!en.active || pr.lastHitEnemy === en) continue;
          var edx = en.x - pr.x;
          var edy = en.y - pr.y;
          var erSum = en.radius + pr.radius;
          if (edx * edx + edy * edy <= erSum * erSum) {
            hitTarget = en;
            break;
          }
        }
      }

      if (hitTarget) {
        if (pr.splashRadius > 0) {
          explodeMissile(pr);
          pr.active = false;
        } else {
          applyWeaponDamage(hitTarget, pr.damage, pr.knockback, pr.angle, pr.weaponKey);
          pr.lastHitEnemy = hitTarget;
          pr.pierce--;
          if (pr.pierce <= 0) {
            pr.active = false;
          }
        }
      }
    }
  }

  function explodeMissile(pr) {
    var isValk = pr.kind === 'valkyrie';
    spawnShockwave(pr.x, pr.y, pr.splashRadius, isValk ? '#FFE600' : '#FF3B30', 3, 0.20);
    spawnParticles(pr.x, pr.y, isValk ? 9 : 6, isValk ? '#FFE600' : '#FF3B30', 150, 3.5);
    Audio.playExplosion(false);
    damageArea(pr.x, pr.y, pr.splashRadius, pr.damage, pr.knockback, pr.weaponKey);
  }

  function spawnEnemyBullet(x, y, angle, speed, damage) {
    var pr = allocFromPool(state.projectilesPool, true);
    if (!pr) return;
    pr.active = true;
    pr.isEnemy = true;
    pr.kind = 'enemy';
    pr.x = x;
    pr.y = y;
    pr.angle = angle;
    pr.speed = speed;
    pr.vx = Math.cos(angle) * speed;
    pr.vy = Math.sin(angle) * speed;
    pr.damage = damage;
    pr.radius = 6;
    pr.life = 3.6;
    pr.splashRadius = 0;
    pr.turnRate = 0;
  }

  function updateEnemies(dt) {
    var p = state.player;
    var pHitR = Data.PLAYER_BASE.hitRadius;
    var despawnD2 = Data.CONFIG.despawnDistance * Data.CONFIG.despawnDistance;
    var turretDef = Data.ENEMIES.turret;

    for (var i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;

      if (en.flashTimer > 0) en.flashTimer -= dt;
      if (en.slowTimer > 0) en.slowTimer -= dt;
      if (en.barrierHitTimer > 0) en.barrierHitTimer -= dt;

      var dx = p.x - en.x;
      var dy = p.y - en.y;
      var d2 = dx * dx + dy * dy;

      // 플레이어와 너무 멀어진 일반 적은 진행 방향 앞쪽으로 재배치
      if (d2 > despawnD2) {
        var npos = getEdgeSpawnPosition(10);
        en.x = npos.x;
        en.y = npos.y;
        en.aiming = false;
        continue;
      }

      var dist = Math.sqrt(d2) || 1;
      var dirX = dx / dist;
      var dirY = dy / dist;
      var slowMult = en.slowTimer > 0 ? (p.hasHulkbuster ? p.hulkbusterSlow : 0.62) : 1;

      if (en.type === 'turret') {
        if (en.aiming) {
          en.aimTimer -= dt;
          en.angle = en.aimAngle;
          if (en.aimTimer <= 0) {
            en.aiming = false;
            en.fireTimer = turretDef.fireCooldown;
            spawnEnemyBullet(en.x, en.y, en.aimAngle, turretDef.bulletSpeed, turretDef.bulletDamage);
          }
        } else {
          en.angle = Math.atan2(dy, dx);
          if (dist > turretDef.stopRange) {
            en.x += dirX * en.speed * slowMult * dt;
            en.y += dirY * en.speed * slowMult * dt;
          } else {
            en.fireTimer -= dt;
            if (en.fireTimer <= 0) {
              en.aiming = true;
              en.aimTimer = turretDef.aimDuration;
              en.aimAngle = Math.atan2(dy, dx);
            }
          }
        }
      } else {
        en.angle = Math.atan2(dy, dx);
        en.x += dirX * en.speed * slowMult * dt;
        en.y += dirY * en.speed * slowMult * dt;
      }

      // 인접 적끼리 과도한 겹침 완화 (가벼운 로컬 샘플링)
      var neighbor = state.enemiesPool[(i + 7) % state.enemiesPool.length];
      if (neighbor && neighbor.active && neighbor !== en) {
        var ndx = en.x - neighbor.x;
        var ndy = en.y - neighbor.y;
        var minSep = en.radius + neighbor.radius;
        var nd2 = ndx * ndx + ndy * ndy;
        if (nd2 > 0.1 && nd2 < minSep * minSep) {
          var nDist = Math.sqrt(nd2);
          var push = (minSep - nDist) * 0.35;
          en.x += (ndx / nDist) * push;
          en.y += (ndy / nDist) * push;
        }
      }

      // 플레이어 본체 접촉 피격
      var hitSum = en.radius + pHitR;
      if (d2 <= hitSum * hitSum) {
        damagePlayer(en.damage);
      }
    }
  }

  function updateBosses(dt) {
    var p = state.player;
    var pHitR = Data.PLAYER_BASE.hitRadius;

    for (var i = state.bosses.length - 1; i >= 0; i--) {
      var boss = state.bosses[i];
      if (!boss.active) {
        state.bosses.splice(i, 1);
        continue;
      }

      if (boss.flashTimer > 0) boss.flashTimer -= dt;
      if (boss.barrierHitTimer > 0) boss.barrierHitTimer -= dt;
      if (boss.laserHitCooldown > 0) boss.laserHitCooldown -= dt;

      var dx = p.x - boss.x;
      var dy = p.y - boss.y;
      var dist = Math.hypot(dx, dy) || 1;
      var toPlayerAng = Math.atan2(dy, dx);

      // 1) 러시 지휘 기체 (어설트 캐리어)
      if (boss.id === 'rush_carrier') {
        boss.angle = toPlayerAng;
        boss.x += (dx / dist) * boss.speed * dt;
        boss.y += (dy / dist) * boss.speed * dt;
        boss.patternTimer -= dt;
        if (boss.patternTimer <= 0) {
          boss.patternTimer = 2.8;
          for (var s = -2; s <= 2; s++) {
            spawnEnemyBullet(boss.x, boss.y, toPlayerAng + s * 0.24, 195, 13);
          }
        }
      }

      // 2) 2:30 중간 보스 — 울트론 커맨더 (돌진 + 원형 탄막)
      else if (boss.id === 'commander') {
        var cDef = boss.def;
        if (boss.stateName === 'chase') {
          boss.angle = toPlayerAng;
          boss.x += (dx / dist) * boss.speed * dt;
          boss.y += (dy / dist) * boss.speed * dt;
          boss.patternTimer -= dt;
          if (boss.patternTimer <= 0) {
            if (boss.patternIndex % 2 === 0) {
              // 돌진 예고 돌입
              boss.stateName = 'dash_telegraph';
              boss.telegraphType = 'dash';
              boss.telegraphAngle = toPlayerAng;
              boss.angle = toPlayerAng;
              boss.actionTimer = cDef.dashTelegraphSec;
            } else {
              // 원형 탄막 방사
              for (var r = 0; r < cDef.ringBulletCount; r++) {
                var ra = (r * Math.PI * 2) / cDef.ringBulletCount;
                spawnEnemyBullet(boss.x, boss.y, ra, cDef.ringBulletSpeed, cDef.ringBulletDamage);
              }
              spawnShockwave(boss.x, boss.y, 95, '#FF3B30', 3, 0.24);
              boss.patternTimer = cDef.patternInterval * 0.75;
            }
            boss.patternIndex++;
          }
        } else if (boss.stateName === 'dash_telegraph') {
          boss.actionTimer -= dt;
          if (boss.actionTimer <= 0) {
            boss.stateName = 'dashing';
            boss.telegraphType = null;
            boss.dashDirX = Math.cos(boss.telegraphAngle);
            boss.dashDirY = Math.sin(boss.telegraphAngle);
            boss.actionTimer = cDef.dashDuration;
            Audio.playMissile();
          }
        } else if (boss.stateName === 'dashing') {
          boss.x += boss.dashDirX * cDef.dashSpeed * dt;
          boss.y += boss.dashDirY * cDef.dashSpeed * dt;
          boss.actionTimer -= dt;
          if (boss.actionTimer <= 0) {
            boss.stateName = 'chase';
            boss.patternTimer = cDef.patternInterval * 0.7;
          }
        }
      }

      // 3) 5:00 최종 보스 — 울트론 센티널 (페이즈별 회전 탄막 + 예고선 고출력 레이저)
      else if (boss.id === 'sentinel') {
        var sDef = boss.def;
        if (boss.phase === 1 && boss.hp <= boss.maxHp * sDef.phase2Threshold) {
          boss.phase = 2;
          boss.speed *= 1.18;
          spawnShockwave(boss.x, boss.y, 240, '#FF2A85', 5, 0.36);
          triggerShake(0.3, 8);
          showJarvisToast('bossPhase2');
          Audio.playWarning();
        }

        if (boss.stateName === 'chase') {
          boss.angle = toPlayerAng;
          boss.x += (dx / dist) * boss.speed * dt;
          boss.y += (dy / dist) * boss.speed * dt;
          boss.patternTimer -= dt;
          if (boss.patternTimer <= 0) {
            if (boss.patternIndex % 2 === 0) {
              // 회전 탄막 페이즈
              boss.stateName = 'spiral';
              boss.actionTimer = 1.65;
              boss.spiralShotTimer = 0;
            } else {
              // 고출력 레이저 조준 예고선
              boss.stateName = 'laser_telegraph';
              boss.telegraphType = 'laser';
              var count = boss.phase === 2 ? sDef.laserCountP2 : sDef.laserCountP1;
              boss.laserAngles = [];
              for (var lc = 0; lc < count; lc++) {
                var spreadA = (lc - (count - 1) * 0.5) * 0.52;
                boss.laserAngles.push(toPlayerAng + spreadA);
              }
              boss.actionTimer = sDef.laserTelegraphSec;
              Audio.playWarning();
            }
            boss.patternIndex++;
          }
        } else if (boss.stateName === 'spiral') {
          boss.x += (dx / dist) * boss.speed * 0.45 * dt;
          boss.y += (dy / dist) * boss.speed * 0.45 * dt;
          boss.spiralAngle += (boss.phase === 2 ? 3.2 : 2.3) * dt;
          boss.spiralShotTimer -= dt;
          if (boss.spiralShotTimer <= 0) {
            boss.spiralShotTimer = boss.phase === 2 ? 0.16 : 0.22;
            var arms = boss.phase === 2 ? sDef.spiralArmsP2 : sDef.spiralArmsP1;
            for (var a = 0; a < arms; a++) {
              var sa = boss.spiralAngle + (a * Math.PI * 2) / arms;
              spawnEnemyBullet(boss.x, boss.y, sa, sDef.spiralBulletSpeed, sDef.spiralBulletDamage);
            }
          }
          boss.actionTimer -= dt;
          if (boss.actionTimer <= 0) {
            boss.stateName = 'chase';
            boss.patternTimer = boss.phase === 2 ? 1.8 : 2.4;
          }
        } else if (boss.stateName === 'laser_telegraph') {
          boss.actionTimer -= dt;
          if (boss.actionTimer <= 0) {
            boss.stateName = 'laser_fire';
            boss.telegraphType = null;
            boss.laserActive = true;
            boss.actionTimer = sDef.laserFireSec;
            triggerShake(0.25, 6);
            Audio.playUnibeam();
          }
        } else if (boss.stateName === 'laser_fire') {
          boss.actionTimer -= dt;
          // 레이저 선분 vs 플레이어 충돌 검사
          if (boss.laserHitCooldown <= 0) {
            for (var li = 0; li < boss.laserAngles.length; li++) {
              var la = boss.laserAngles[li];
              var lx2 = boss.x + Math.cos(la) * boss.laserLength;
              var ly2 = boss.y + Math.sin(la) * boss.laserLength;
              if (pointToSegmentDistSq(p.x, p.y, boss.x, boss.y, lx2, ly2) <= Math.pow(boss.laserWidth * 0.48 + pHitR, 2)) {
                boss.laserHitCooldown = 0.25;
                damagePlayer(sDef.laserTickDamage);
                break;
              }
            }
          }
          if (boss.actionTimer <= 0) {
            boss.laserActive = false;
            boss.stateName = 'chase';
            boss.patternTimer = boss.phase === 2 ? 1.7 : 2.3;
          }
        }
      }

      // 보스 본체 접촉 피해
      var hitSum = boss.radius + pHitR;
      if (dx * dx + dy * dy <= hitSum * hitSum) {
        damagePlayer(boss.damage);
      }
    }
  }

  function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len2 = dx * dx + dy * dy || 1;
    var t = ((px - x1) * dx + (py - y1) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    var cx = x1 + t * dx;
    var cy = y1 + t * dy;
    var ddx = px - cx;
    var ddy = py - cy;
    return ddx * ddx + ddy * ddy;
  }

  function updateCoresAndPickups(dt) {
    var p = state.player;
    var magR2 = p.magnetRadius * p.magnetRadius;
    var pickR2 = Data.PLAYER_BASE.pickupRadius * Data.PLAYER_BASE.pickupRadius;
    var i, dx, dy, d2, dist;

    // 1) 에너지 코어 자석 가속 흡수
    for (i = 0; i < state.coresPool.length; i++) {
      var core = state.coresPool[i];
      if (!core.active) continue;
      dx = p.x - core.x;
      dy = p.y - core.y;
      d2 = dx * dx + dy * dy;

      if (!core.magnetized && d2 <= magR2) {
        core.magnetized = true;
        core.pullSpeed = 240;
      }

      if (core.magnetized) {
        core.pullSpeed = Math.min(820, core.pullSpeed + 920 * dt);
        dist = Math.sqrt(d2) || 1;
        core.x += (dx / dist) * core.pullSpeed * dt;
        core.y += (dy / dist) * core.pullSpeed * dt;
        dx = p.x - core.x;
        dy = p.y - core.y;
        d2 = dx * dx + dy * dy;
      }

      if (d2 <= pickR2) {
        core.active = false;
        Audio.playCore();
        gainPlayerXp(core.xp * p.xpMult);
      }
    }

    // 2) 스타크 크레딧·희귀 아이템·스타크 보급 상자 획득
    for (i = 0; i < state.pickupsPool.length; i++) {
      var item = state.pickupsPool[i];
      if (!item.active) continue;
      dx = p.x - item.x;
      dy = p.y - item.y;
      d2 = dx * dx + dy * dy;

      // 보급 상자를 제외한 일반 픽업은 자석 범위에 들어오면 끌려옴
      if (item.kind !== 'crate' && !item.magnetized && d2 <= magR2) {
        item.magnetized = true;
      }
      if (item.magnetized) {
        dist = Math.sqrt(d2) || 1;
        item.x += (dx / dist) * 440 * dt;
        item.y += (dy / dist) * 440 * dt;
        dx = p.x - item.x;
        dy = p.y - item.y;
        d2 = dx * dx + dy * dy;
      }

      var itemPickR2 = item.kind === 'crate' ? 34 * 34 : pickR2;
      if (d2 <= itemPickR2) {
        item.active = false;
        item.important = false;
        consumePickupItem(item);
      }
    }
  }

  function consumePickupItem(item) {
    var p = state.player;
    if (item.kind === 'credit') {
      var gained = Math.max(1, Math.round(item.value * p.creditMult));
      state.runStats.credits += gained;
      Audio.playCredit();
      spawnDamageText(p.x, p.y - 20, '+' + gained + ' ⬢', true, false);
    } else if (item.kind === 'repair') {
      var healVal = Math.max(Data.DROPS.repairMinHeal, p.maxHp * Data.DROPS.repairHealRatio);
      healPlayer(healVal);
      Audio.playPickupSpecial('repair');
    } else if (item.kind === 'magnet') {
      for (var c = 0; c < state.coresPool.length; c++) {
        if (state.coresPool[c].active) {
          state.coresPool[c].magnetized = true;
          state.coresPool[c].pullSpeed = 460;
        }
      }
      for (var pk = 0; pk < state.pickupsPool.length; pk++) {
        if (state.pickupsPool[pk].active && state.pickupsPool[pk].kind === 'credit') {
          state.pickupsPool[pk].magnetized = true;
        }
      }
      spawnShockwave(p.x, p.y, 260, '#00E5FF', 3.5, 0.35);
      Audio.playPickupSpecial('magnet');
      showJarvisToast('magnet');
    } else if (item.kind === 'bomb') {
      // 아크 폭탄: 화면 및 주변 일반 적 즉시 전멸 + 보스 강타 + 섬광
      var vp = Renderer.getViewport();
      var wipeR2 = Math.pow(Math.max(vp.width, vp.height) * 0.8, 2);
      for (var ei = 0; ei < state.enemiesPool.length; ei++) {
        var en = state.enemiesPool[ei];
        if (!en.active) continue;
        var dx = en.x - p.x;
        var dy = en.y - p.y;
        if (dx * dx + dy * dy <= wipeR2) {
          onEnemyKilled(en);
        }
      }
      for (var bi = 0; bi < state.bosses.length; bi++) {
        if (state.bosses[bi].active) {
          applyWeaponDamage(state.bosses[bi], Data.DROPS.bombBossDamage, 0, 0, 'repulsor');
        }
      }
      state.vfx.screenFlash.color = '#00E5FF';
      state.vfx.screenFlash.alpha = 0.55;
      triggerShake(0.35, 9);
      Audio.playPickupSpecial('bomb');
      showJarvisToast('bomb');
    } else if (item.kind === 'crate') {
      openStarkCrateRoulette();
    }
  }

  function updateVfxAndCamera(dt) {
    var i;
    // 충격파 업데이트
    for (i = 0; i < state.vfx.shockwaves.length; i++) {
      var sw = state.vfx.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        continue;
      }
      var prog = 1 - sw.life / sw.maxLife;
      sw.radius = 12 + (sw.maxRadius - 12) * prog;
      sw.alpha = (1 - prog) * 0.9;
    }

    // 번개 업데이트
    for (i = 0; i < state.vfx.lightnings.length; i++) {
      var bolt = state.vfx.lightnings[i];
      if (!bolt.active) continue;
      bolt.life -= dt;
      if (bolt.life <= 0) {
        bolt.active = false;
        continue;
      }
      bolt.alpha = bolt.life / bolt.maxLife;
    }

    // 파티클 업데이트
    for (i = 0; i < state.particlesPool.length; i++) {
      var pt = state.particlesPool[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.alpha = pt.life / pt.maxLife;
    }

    // 데미지 팝업 업데이트
    for (i = 0; i < state.damageTextsPool.length; i++) {
      var dtItem = state.damageTextsPool[i];
      if (!dtItem.active) continue;
      dtItem.life -= dt;
      if (dtItem.life <= 0) {
        dtItem.active = false;
        continue;
      }
      dtItem.y += dtItem.vy * dt;
      dtItem.vy *= 0.93;
      dtItem.alpha = Math.min(1, (dtItem.life / dtItem.maxLife) * 1.3);
    }

    // 화면 섬광 감쇠
    if (state.vfx.screenFlash.alpha > 0) {
      state.vfx.screenFlash.alpha = Math.max(0, state.vfx.screenFlash.alpha - dt * 1.9);
    }

    // 카메라 흔들림 감쇠
    if (state.camera.shakeTime > 0) {
      state.camera.shakeTime -= dt;
      var pow = state.camera.shakePower;
      state.camera.shakeX = (Math.random() * 2 - 1) * pow;
      state.camera.shakeY = (Math.random() * 2 - 1) * pow;
      if (state.camera.shakeTime <= 0) {
        state.camera.shakeX = 0;
        state.camera.shakeY = 0;
        state.camera.shakePower = 0;
      }
    }
  }

  /* =========================================================================
   * 9. 레벨업 카드 선택 & 오버차지 진화 & 스타크 상자 룰렛
   * ========================================================================= */
  function gainPlayerXp(amount) {
    var p = state.player;
    p.xp += amount;
    var leveled = false;
    while (p.xp >= p.nextXp) {
      p.xp -= p.nextXp;
      p.level++;
      p.nextXp = calcNextXp(p.level);
      state.pendingLevelUps++;
      leveled = true;
    }
    if (leveled && state.mode === 'playing') {
      openNextLevelUpModal();
    }
  }

  function buildCandidateUpgrades() {
    var candidates = [];
    var wKey, wDef, wSlot, mKey, mDef, mSlot;

    // 1) 무기 후보 (보유 중 Lv < 5 또는 슬롯 여유 시 NEW)
    for (wKey in Data.WEAPONS) {
      if (!Object.prototype.hasOwnProperty.call(Data.WEAPONS, wKey)) continue;
      wDef = Data.WEAPONS[wKey];
      wSlot = getWeaponSlot(wKey);
      if (wSlot) {
        if (!wSlot.evolved && wSlot.level < 5) {
          var nextWLv = wDef.levels[wSlot.level];
          candidates.push(createWeaponCardOption(wDef, wSlot.level, wSlot.level + 1, nextWLv.desc));
        }
      } else if (state.weapons.length < Data.CONFIG.maxWeaponSlots) {
        candidates.push(createWeaponCardOption(wDef, 0, 1, wDef.levels[0].desc));
      }
    }

    // 2) 보조 모듈 후보 (보유 중 Lv < 5 또는 슬롯 여유 시 NEW)
    for (mKey in Data.MODULES) {
      if (!Object.prototype.hasOwnProperty.call(Data.MODULES, mKey)) continue;
      mDef = Data.MODULES[mKey];
      mSlot = null;
      for (var i = 0; i < state.modules.length; i++) {
        if (state.modules[i].id === mKey) {
          mSlot = state.modules[i];
          break;
        }
      }
      if (mSlot) {
        if (mSlot.level < 5) {
          var nextMLv = mDef.levels[mSlot.level];
          candidates.push(createModuleCardOption(mDef, mSlot.level, mSlot.level + 1, nextMLv.desc));
        }
      } else if (state.modules.length < Data.CONFIG.maxModuleSlots) {
        candidates.push(createModuleCardOption(mDef, 0, 1, mDef.levels[0].desc));
      }
    }

    return candidates;
  }

  function createWeaponCardOption(wDef, curLv, nextLv, desc) {
    var partnerMod = Data.MODULES[wDef.evolveModule];
    var evoDef = Data.EVOLUTIONS[wDef.evolveId];
    var hasPartner = getModuleLevel(wDef.evolveModule) >= 1;
    return {
      category: 'weapon',
      id: wDef.id,
      name: wDef.name,
      shortCode: wDef.shortCode,
      color: wDef.color,
      badge: curLv === 0 ? 'NEW' : 'LV.' + curLv + ' → LV.' + nextLv,
      isNew: curLv === 0,
      desc: desc,
      synergyText: '진화 조합: + ' + partnerMod.name + ' → ' + evoDef.name,
      synergyReady: hasPartner
    };
  }

  function createModuleCardOption(mDef, curLv, nextLv, desc) {
    var partnerWep = Data.WEAPONS[mDef.partnerWeapon];
    var evoDef = Data.EVOLUTIONS[mDef.evolveId];
    var hasPartner = !!getWeaponSlot(mDef.partnerWeapon);
    return {
      category: 'module',
      id: mDef.id,
      name: mDef.name,
      shortCode: mDef.shortCode,
      color: mDef.color,
      badge: curLv === 0 ? 'NEW' : 'LV.' + curLv + ' → LV.' + nextLv,
      isNew: curLv === 0,
      desc: desc,
      synergyText: '진화 시너지: ' + partnerWep.name + ' Lv.5 → ' + evoDef.name,
      synergyReady: hasPartner
    };
  }

  function openNextLevelUpModal() {
    if (state.pendingLevelUps <= 0) return;
    state.pendingLevelUps--;
    state.mode = 'levelup';
    resetJoystick();
    Audio.playLevelUp();

    var pool = buildCandidateUpgrades();
    // 셔플 후 최대 3장 추출
    for (var i = pool.length - 1; i > 0; i--) {
      var r = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[r];
      pool[r] = tmp;
    }

    var picks = pool.slice(0, 3);

    // 모든 슬롯이 만렙이거나 후보가 3장 미만이면 회복/크레딧 보너스 카드로 채움
    var fallbacks = [
      {
        category: 'fallback_heal',
        id: 'nano_repair',
        name: '나노 긴급 수리',
        shortCode: 'HP+',
        color: '#39FF14',
        badge: 'BONUS',
        desc: '슈트 손상 부위를 즉시 수리하여 HP +45 회복합니다.',
        synergyText: '자비스 전술 응급 복구 프로토콜',
        synergyReady: false
      },
      {
        category: 'fallback_credit',
        id: 'stark_fund',
        name: '스타크 전술 보너스',
        shortCode: '⬢+',
        color: '#FFE600',
        badge: 'BONUS',
        desc: '스타크 크레딧 +35를 즉시 획득합니다.',
        synergyText: '영구 아머 강화 연구 자금 확보',
        synergyReady: false
      },
      {
        category: 'fallback_hybrid',
        id: 'arc_surge',
        name: '아크 리액터 안정화',
        shortCode: 'ARC',
        color: '#00E5FF',
        badge: 'BONUS',
        desc: 'HP +25 회복 및 스타크 크레딧 +20을 동시에 획득합니다.',
        synergyText: '아크 코어 잉여 출력 전환',
        synergyReady: false
      }
    ];
    var fIdx = 0;
    while (picks.length < 3 && fIdx < fallbacks.length) {
      picks.push(fallbacks[fIdx++]);
    }

    state.currentCards = picks;
    renderLevelUpCardsUI(picks);
    dom.levelupSubtitle.textContent = 'LV.' + pad2(state.player.level) + ' 달성 — 강화 모듈 선택 (숫자키 1·2·3)';
    dom.levelupModal.classList.remove('hidden');
  }

  function selectLevelUpCard(index) {
    if (state.mode !== 'levelup') return;
    var card = state.currentCards[index];
    if (!card) return;

    Audio.playUiClick();
    applyUpgradeOption(card);
    updateHudSlots();
    updateHudNumbers();

    if (state.pendingLevelUps > 0) {
      openNextLevelUpModal();
    } else {
      dom.levelupModal.classList.add('hidden');
      state.mode = 'playing';
    }
  }

  function applyUpgradeOption(opt) {
    if (opt.category === 'weapon') {
      var wSlot = getWeaponSlot(opt.id);
      if (wSlot) {
        wSlot.level = Math.min(5, wSlot.level + 1);
      } else {
        state.weapons.push({ id: opt.id, level: 1, evolved: false, evolveId: null, timer: 0.1 });
        if (typeof state.runStats.weaponDamage[opt.id] !== 'number') {
          state.runStats.weaponDamage[opt.id] = 0;
        }
      }
      recomputePlayerStats(false);
    } else if (opt.category === 'module') {
      var found = null;
      for (var i = 0; i < state.modules.length; i++) {
        if (state.modules[i].id === opt.id) {
          found = state.modules[i];
          break;
        }
      }
      var newLevel = 1;
      if (found) {
        found.level = Math.min(5, found.level + 1);
        newLevel = found.level;
      } else {
        state.modules.push({ id: opt.id, level: 1 });
      }
      recomputePlayerStats(false);

      // 티타늄 아머 즉시 회복 적용
      var mDef = Data.MODULES[opt.id];
      if (mDef && mDef.levels[newLevel - 1] && mDef.levels[newLevel - 1].instantHeal) {
        healPlayer(mDef.levels[newLevel - 1].instantHeal);
      }
    } else if (opt.category === 'evolution') {
      var targetW = getWeaponSlot(opt.baseWeapon);
      if (targetW) {
        targetW.evolved = true;
        targetW.evolveId = opt.id;
        targetW.timer = 0.05;
      }
      recomputePlayerStats(false);
    } else if (opt.category === 'fallback_heal') {
      healPlayer(45);
    } else if (opt.category === 'fallback_credit') {
      state.runStats.credits += Math.round(35 * state.player.creditMult);
    } else if (opt.category === 'fallback_hybrid') {
      healPlayer(25);
      state.runStats.credits += Math.round(20 * state.player.creditMult);
    }
  }

  /**
   * 스타크 보급 상자 획득 → 자비스 룰렛 연출 & 오버차지 진화 최우선 지급
   */
  function openStarkCrateRoulette() {
    state.mode = 'roulette';
    resetJoystick();
    showJarvisToast('crate');

    // 보상 개수 추첨 (1개 52%, 2개 33%, 3개 15% 잭팟)
    var roll = Math.random();
    var rewardCount = roll < 0.52 ? 1 : (roll < 0.85 ? 2 : 3);
    var rewards = [];
    var hasEvolution = false;

    // 1순위: 조건 충족된 오버차지 진화 (무기 Lv.5 + 대응 모듈 Lv.1+)
    for (var i = 0; i < state.weapons.length; i++) {
      var wSlot = state.weapons[i];
      if (wSlot.evolved || wSlot.level < 5) continue;
      var wDef = Data.WEAPONS[wSlot.id];
      if (wDef && getModuleLevel(wDef.evolveModule) >= 1) {
        var evo = Data.EVOLUTIONS[wDef.evolveId];
        rewards.push({
          category: 'evolution',
          id: evo.id,
          baseWeapon: wSlot.id,
          name: evo.name,
          shortCode: evo.shortCode,
          color: '#FFE600',
          badge: 'OVERCHARGE 진화!',
          desc: evo.desc,
          isEvolution: true
        });
        hasEvolution = true;
        if (rewards.length >= rewardCount) break;
      }
    }

    // 2순위: 현재 보유 중인 미완성 무기/모듈 레벨업 (임시 적용 시뮬레이션 대신 중복 없이 추출)
    if (rewards.length < rewardCount) {
      var ownedPool = [];
      for (var wi = 0; wi < state.weapons.length; wi++) {
        var ws = state.weapons[wi];
        if (!ws.evolved && ws.level < 5) {
          var wd = Data.WEAPONS[ws.id];
          ownedPool.push(createWeaponCardOption(wd, ws.level, ws.level + 1, wd.levels[ws.level].desc));
        }
      }
      for (var mi = 0; mi < state.modules.length; mi++) {
        var ms = state.modules[mi];
        if (ms.level < 5) {
          var md = Data.MODULES[ms.id];
          ownedPool.push(createModuleCardOption(md, ms.level, ms.level + 1, md.levels[ms.level].desc));
        }
      }
      // 보유 아이템이 모두 만렙이면 신규 후보도 허용
      if (ownedPool.length === 0) {
        ownedPool = buildCandidateUpgrades();
      }
      for (var si = ownedPool.length - 1; si > 0; si--) {
        var sr = Math.floor(Math.random() * (si + 1));
        var stmp = ownedPool[si];
        ownedPool[si] = ownedPool[sr];
        ownedPool[sr] = stmp;
      }
      for (var k = 0; k < ownedPool.length && rewards.length < rewardCount; k++) {
        rewards.push(ownedPool[k]);
      }
    }

    // 보너스 크레딧 + 아머 수리 항상 동봉
    var bonusCredits = Math.round((45 + rewardCount * 20) * state.player.creditMult);
    state.rouletteRewards = rewards;
    state.rouletteBonusCredits = bonusCredits;
    state.rouletteHasEvolution = hasEvolution;

    // 룰렛 슬롯 타일 6칸 구성
    var reelTiles = [];
    for (var rIdx = 0; rIdx < rewards.length; rIdx++) {
      reelTiles.push({
        code: rewards[rIdx].shortCode,
        label: rewards[rIdx].name,
        color: rewards[rIdx].color,
        winner: true
      });
    }
    var fillerDefs = [
      { code: 'REP', label: '리펄서 코어', color: '#00E5FF' },
      { code: 'MSL', label: '발키리 탄두', color: '#FF3B30' },
      { code: 'ARC', label: '아크 실드', color: '#00E5FF' },
      { code: 'LZR', label: '위성 레이저', color: '#FFE600' },
      { code: 'HBK', label: '헐크버스터', color: '#F5C542' },
      { code: '⬢+', label: '스타크 펀드', color: '#39FF14' }
    ];
    var fCursor = 0;
    while (reelTiles.length < 6) {
      reelTiles.push({
        code: fillerDefs[fCursor].code,
        label: fillerDefs[fCursor].label,
        color: fillerDefs[fCursor].color,
        winner: false
      });
      fCursor++;
    }

    dom.rouletteReel.innerHTML = '';
    for (var ti = 0; ti < reelTiles.length; ti++) {
      var tile = reelTiles[ti];
      var el = document.createElement('div');
      el.className = 'roulette-tile';
      el.setAttribute('data-winner', tile.winner ? '1' : '0');
      el.innerHTML =
        '<span class="rt-code" style="color:' + tile.color + '">' + tile.code + '</span>' +
        '<span class="rt-name">' + tile.label + '</span>';
      dom.rouletteReel.appendChild(el);
    }

    dom.rouletteResults.innerHTML = '';
    dom.rouletteResults.classList.add('hidden');
    dom.btnRouletteSkip.classList.remove('hidden');
    dom.btnRouletteClose.classList.add('hidden');
    dom.rouletteStatus.textContent = 'J.A.R.V.I.S. 오버차지 모듈 매칭 분석 중...';
    dom.rouletteModal.classList.remove('hidden');

    var step = 0;
    var totalSteps = 16;
    var tileNodes = dom.rouletteReel.querySelectorAll('.roulette-tile');

    if (state.rouletteSpinTimer) {
      window.clearInterval(state.rouletteSpinTimer);
    }
    state.rouletteSpinTimer = window.setInterval(function () {
      for (var n = 0; n < tileNodes.length; n++) {
        tileNodes[n].classList.toggle('active-spin', n === step % tileNodes.length);
      }
      Audio.playRouletteTick(step);
      step++;
      if (step >= totalSteps) {
        finishRouletteAnimation();
      }
    }, 95);
  }

  function finishRouletteAnimation() {
    if (state.rouletteSpinTimer) {
      window.clearInterval(state.rouletteSpinTimer);
      state.rouletteSpinTimer = null;
    }

    var tileNodes = dom.rouletteReel.querySelectorAll('.roulette-tile');
    for (var n = 0; n < tileNodes.length; n++) {
      tileNodes[n].classList.remove('active-spin');
      if (tileNodes[n].getAttribute('data-winner') === '1') {
        tileNodes[n].classList.add('winner-lock');
      }
    }

    // 보상 실제 반영
    for (var i = 0; i < state.rouletteRewards.length; i++) {
      applyUpgradeOption(state.rouletteRewards[i]);
    }
    state.runStats.credits += state.rouletteBonusCredits;
    healPlayer(state.player.maxHp * 0.22);
    updateHudSlots();
    updateHudNumbers();

    if (state.rouletteHasEvolution) {
      Audio.playEvolution();
      dom.rouletteStatus.textContent = '아크 오버차지 진화 성공! 전술 무장 업그레이드 완료';
    } else {
      Audio.playRouletteWin();
      dom.rouletteStatus.textContent = '스타크 전술 보급품 장착 완료!';
    }

    var html = '';
    for (var r = 0; r < state.rouletteRewards.length; r++) {
      var rw = state.rouletteRewards[r];
      html +=
        '<div class="roulette-reward-row ' + (rw.isEvolution ? 'evo-row' : '') + '">' +
          '<div class="rr-head">' +
            '<span class="rr-title" style="color:' + rw.color + '">[' + rw.shortCode + '] ' + rw.name + '</span>' +
            '<span class="rr-badge">' + rw.badge + '</span>' +
          '</div>' +
          '<p class="rr-desc">' + rw.desc + '</p>' +
        '</div>';
    }
    html +=
      '<div class="roulette-reward-row">' +
        '<div class="rr-head">' +
          '<span class="rr-title" style="color:#FFE600">보급 보너스 & 나노 수리</span>' +
          '<span class="rr-badge">+' + state.rouletteBonusCredits + ' ⬢</span>' +
        '</div>' +
        '<p class="rr-desc">스타크 크레딧 지급 및 아머 내구도 22% 즉시 수리 완료</p>' +
      '</div>';

    dom.rouletteResults.innerHTML = html;
    dom.rouletteResults.classList.remove('hidden');
    dom.btnRouletteSkip.classList.add('hidden');
    dom.btnRouletteClose.classList.remove('hidden');
  }

  function closeRouletteModal() {
    if (state.mode !== 'roulette') return;
    Audio.playUiClick();
    dom.rouletteModal.classList.add('hidden');
    if (state.rouletteHasEvolution) {
      showJarvisToast('evolution');
    }
    if (state.pendingLevelUps > 0) {
      openNextLevelUpModal();
    } else {
      state.mode = 'playing';
    }
  }

  /* =========================================================================
   * 10. 일시정지, 게임오버/승리 결과 모달(누적 피해량 막대그래프), 무한 모드, 상점
   * ========================================================================= */
  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      resetJoystick();
      Audio.playUiClick();
      var p = state.player;
      dom.pauseStats.innerHTML =
        '<div><span>생존 시간</span><strong>' + formatTime(state.time) + '</strong></div>' +
        '<div><span>현재 체력</span><strong>' + Math.ceil(p.hp) + ' / ' + p.maxHp + '</strong></div>' +
        '<div><span>공격력 배율</span><strong>' + Math.round(p.damageMult * 100) + '%</strong></div>' +
        '<div><span>쿨타임 감소</span><strong>-' + Math.round((1 - p.cooldownMult) * 100) + '%</strong></div>' +
        '<div><span>치명타 확률</span><strong>' + Math.round(p.critChance * 100) + '%</strong></div>' +
        '<div><span>자석 반경</span><strong>' + Math.round(p.magnetRadius) + ' px</strong></div>';
      dom.pauseModal.classList.remove('hidden');
    } else if (state.mode === 'paused') {
      resumeGame();
    }
  }

  function resumeGame() {
    if (state.mode !== 'paused') return;
    Audio.playUiClick();
    dom.pauseModal.classList.add('hidden');
    state.mode = 'playing';
  }

  function openResultModal(isVictory) {
    state.mode = 'result';
    resetJoystick();

    // 기록 및 획득 크레딧 영구 반영 (무한 모드 재진입 시 중복 적립 방지 위해 정산 후 0 기준 차액 추적)
    var unbanked = state.runStats.credits - (state.runStats.bankedCredits || 0);
    if (unbanked > 0) {
      saveData.credits += unbanked;
      state.runStats.bankedCredits = state.runStats.credits;
    }
    if (state.time > saveData.bestTime) {
      saveData.bestTime = state.time;
    }
    if (state.runStats.kills > saveData.bestKills) {
      saveData.bestKills = state.runStats.kills;
    }
    persistSaveData();
    updateLobbyStatsUI();

    if (isVictory) {
      Audio.playEvolution();
      dom.resultBadge.textContent = 'MISSION ACCOMPLISHED';
      dom.resultBadge.className = 'result-badge victory';
      dom.resultTitle.textContent = '울트론 센티널 격파 승리!';
      dom.btnEndless.classList.remove('hidden');
    } else {
      Audio.playExplosion(true);
      dom.resultBadge.textContent = 'ARMOR SYSTEM OFFLINE';
      dom.resultBadge.className = 'result-badge defeat';
      dom.resultTitle.textContent = state.victoryAchieved ? '무한 서바이벌 종료' : '아머 가동 중단';
      dom.btnEndless.classList.add('hidden');
    }

    dom.resTime.textContent = formatTime(state.time);
    dom.resKills.textContent = state.runStats.kills.toLocaleString();
    dom.resLevel.textContent = 'LV. ' + state.player.level;
    dom.resCredits.textContent = '⬢ ' + state.runStats.credits.toLocaleString();

    renderWeaponDamageChart();
    dom.resultModal.classList.remove('hidden');
  }

  function renderWeaponDamageChart() {
    var rows = [];
    var totalDmg = 0;
    var maxDmg = 1;

    for (var i = 0; i < state.weapons.length; i++) {
      var ws = state.weapons[i];
      var baseDef = Data.WEAPONS[ws.id];
      var evoDef = ws.evolved ? Data.EVOLUTIONS[ws.evolveId] : null;
      var dmg = Math.round(state.runStats.weaponDamage[ws.id] || 0);
      totalDmg += dmg;
      if (dmg > maxDmg) maxDmg = dmg;
      rows.push({
        name: evoDef ? evoDef.name : baseDef.name,
        evolved: ws.evolved,
        level: ws.level,
        color: evoDef ? '#FFE600' : baseDef.color,
        damage: dmg
      });
    }

    rows.sort(function (a, b) {
      return b.damage - a.damage;
    });

    var html = '';
    for (var r = 0; r < rows.length; r++) {
      var item = rows[r];
      var widthPct = Math.max(4, Math.round((item.damage / maxDmg) * 100));
      var sharePct = totalDmg > 0 ? Math.round((item.damage / totalDmg) * 100) : 0;
      var tag = item.evolved ? '★ OVERCHARGE' : 'LV.' + item.level;
      html +=
        '<div class="dmg-bar-item">' +
          '<div class="dmg-bar-label">' +
            '<span class="dmg-wname">' + item.name + ' <em>' + tag + '</em></span>' +
            '<span class="dmg-wval">' + item.damage.toLocaleString() + ' (' + sharePct + '%)</span>' +
          '</div>' +
          '<div class="dmg-bar-track">' +
            '<div class="dmg-bar-fill" style="width:' + widthPct + '%;background:' + item.color + '"></div>' +
          '</div>' +
        '</div>';
    }
    dom.damageChart.innerHTML = html || '<p class="empty-chart">기록된 무기 피해량이 없습니다.</p>';
  }

  function continueEndlessMode() {
    if (state.mode !== 'result') return;
    Audio.playUiClick();
    dom.resultModal.classList.add('hidden');
    state.endless = true;
    state.mode = 'playing';
    state.nextEndlessBossTime = Math.floor(state.time / 60) * 60 + 60;
    healPlayer(state.player.maxHp * 0.5);
    spawnPickup(state.player.x, state.player.y - 52, 'crate', 0);
    showJarvisToast('endless');
  }

  function returnToLobby() {
    Audio.playUiClick();
    if (state.rouletteSpinTimer) {
      window.clearInterval(state.rouletteSpinTimer);
      state.rouletteSpinTimer = null;
    }
    hideAllModals();
    clearAllPools();
    state.mode = 'lobby';
    dom.hudLayer.classList.add('hidden');
    dom.lobbyScreen.classList.remove('hidden');
    updateLobbyStatsUI();
  }

  function openShopModal() {
    Audio.unlock();
    Audio.playUiClick();
    renderShopUI();
    dom.shopModal.classList.remove('hidden');
  }

  function closeShopModal() {
    Audio.playUiClick();
    dom.shopModal.classList.add('hidden');
  }

  function renderShopUI() {
    dom.shopCredits.textContent = '⬢ ' + saveData.credits.toLocaleString();
    var listHtml = '';

    for (var i = 0; i < Data.SHOP_UPGRADES.length; i++) {
      var up = Data.SHOP_UPGRADES[i];
      var curLv = saveData.upgrades[up.id] || 0;
      var isMax = curLv >= up.maxLevel;
      var cost = isMax ? 0 : up.costs[curLv];
      var canAfford = !isMax && saveData.credits >= cost;

      var pips = '';
      for (var p = 0; p < up.maxLevel; p++) {
        pips += '<span class="shop-pip ' + (p < curLv ? 'filled' : '') + '"></span>';
      }

      listHtml +=
        '<div class="shop-card">' +
          '<div class="shop-card-info">' +
            '<div class="shop-card-head">' +
              '<span class="shop-icon">' + up.icon + '</span>' +
              '<span class="shop-name">' + up.name + '</span>' +
              '<span class="shop-unit">' + up.unitText + '</span>' +
            '</div>' +
            '<p class="shop-desc">' + up.desc + '</p>' +
            '<div class="shop-pips">' + pips + '</div>' +
          '</div>' +
          '<button type="button" class="btn-shop-buy ' + (isMax ? 'maxed' : (canAfford ? 'ready' : 'locked')) + '" ' +
            'data-upgrade-id="' + up.id + '" ' + (isMax || !canAfford ? 'disabled' : '') + '>' +
            (isMax ? 'MAX' : '⬢ ' + cost) +
          '</button>' +
        '</div>';
    }

    dom.shopList.innerHTML = listHtml;

    var btns = dom.shopList.querySelectorAll('.btn-shop-buy');
    for (var b = 0; b < btns.length; b++) {
      btns[b].addEventListener('click', onBuyShopUpgrade);
    }
  }

  function onBuyShopUpgrade(ev) {
    var id = ev.currentTarget.getAttribute('data-upgrade-id');
    var def = null;
    for (var i = 0; i < Data.SHOP_UPGRADES.length; i++) {
      if (Data.SHOP_UPGRADES[i].id === id) {
        def = Data.SHOP_UPGRADES[i];
        break;
      }
    }
    if (!def) return;
    var curLv = saveData.upgrades[id] || 0;
    if (curLv >= def.maxLevel) return;
    var cost = def.costs[curLv];
    if (saveData.credits < cost) return;

    saveData.credits -= cost;
    saveData.upgrades[id] = curLv + 1;
    persistSaveData();
    Audio.playLevelUp();
    updateLobbyStatsUI();
    renderShopUI();
  }

  /* =========================================================================
   * 11. HUD 및 토스트·카드 UI 업데이트
   * ========================================================================= */
  function updateLobbyStatsUI() {
    dom.statBestTime.textContent = formatTime(saveData.bestTime);
    dom.statBestKills.textContent = saveData.bestKills.toLocaleString();
    dom.statTotalCredits.textContent = '⬢ ' + saveData.credits.toLocaleString();
  }

  function updateHudSlots() {
    var wHtml = '';
    for (var i = 0; i < Data.CONFIG.maxWeaponSlots; i++) {
      var ws = state.weapons[i];
      if (ws) {
        var wDef = Data.WEAPONS[ws.id];
        var evoDef = ws.evolved ? Data.EVOLUTIONS[ws.evolveId] : null;
        var code = evoDef ? evoDef.shortCode : wDef.shortCode;
        var stars = ws.evolved ? '<span class="evo-star">★MAX</span>' : repeatChar('★', ws.level);
        wHtml +=
          '<div class="hud-slot filled ' + (ws.evolved ? 'evolved' : '') + '">' +
            '<span class="slot-code">' + code + '</span>' +
            '<span class="slot-stars">' + stars + '</span>' +
          '</div>';
      } else {
        wHtml += '<div class="hud-slot empty"></div>';
      }
    }
    dom.weaponSlots.innerHTML = wHtml;

    var mHtml = '';
    for (var j = 0; j < Data.CONFIG.maxModuleSlots; j++) {
      var ms = state.modules[j];
      if (ms) {
        var mDef = Data.MODULES[ms.id];
        mHtml +=
          '<div class="hud-slot module filled">' +
            '<span class="slot-code">' + mDef.shortCode + '</span>' +
            '<span class="slot-stars">' + repeatChar('★', ms.level) + '</span>' +
          '</div>';
      } else {
        mHtml += '<div class="hud-slot module empty"></div>';
      }
    }
    dom.moduleSlots.innerHTML = mHtml;
  }

  function updateHudNumbers() {
    var p = state.player;
    var xpPct = Math.min(100, Math.round((p.xp / Math.max(1, p.nextXp)) * 100));
    dom.xpBarFill.style.width = xpPct + '%';
    dom.hudLevel.textContent = 'LV. ' + pad2(p.level);
    dom.hudTimer.textContent = formatTime(state.time);
    dom.hudHpText.textContent = 'HP ' + Math.ceil(p.hp) + ' / ' + p.maxHp;
    dom.hudKills.textContent = state.runStats.kills.toLocaleString();
    dom.hudRunCredits.textContent = '⬢ ' + state.runStats.credits.toLocaleString();
  }

  function updateBossHud() {
    var mainBoss = null;
    for (var i = 0; i < state.bosses.length; i++) {
      var b = state.bosses[i];
      if (b.active && !b.isMiniBoss) {
        mainBoss = b;
        break;
      }
    }
    if (!mainBoss) {
      dom.bossHud.classList.add('hidden');
      return;
    }
    dom.bossHud.classList.remove('hidden');
    dom.bossName.textContent = mainBoss.name + (mainBoss.phase === 2 ? ' [OVERDRIVE]' : '');
    var pct = Math.max(0, Math.min(100, (mainBoss.hp / mainBoss.maxHp) * 100));
    dom.bossHpFill.style.width = pct + '%';
  }

  function renderLevelUpCardsUI(cards) {
    var html = '';
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var catLabel = c.category === 'weapon' ? '무기 시스템' : (c.category === 'module' ? '보조 모듈' : '긴급 보급');
      html +=
        '<button type="button" class="upgrade-card" data-card-index="' + i + '">' +
          '<div class="uc-icon" style="border-color:' + c.color + ';color:' + c.color + '">' +
            '<span>' + c.shortCode + '</span>' +
            '<small>[' + (i + 1) + ']</small>' +
          '</div>' +
          '<div class="uc-body">' +
            '<div class="uc-top">' +
              '<span class="uc-cat">' + catLabel + '</span>' +
              '<span class="uc-badge ' + (c.isNew ? 'new' : '') + '">' + c.badge + '</span>' +
            '</div>' +
            '<div class="uc-name">' + c.name + '</div>' +
            '<div class="uc-desc">' + c.desc + '</div>' +
            '<div class="uc-synergy ' + (c.synergyReady ? 'ready' : '') + '">' +
              (c.synergyReady ? '★ ' : '◇ ') + c.synergyText +
            '</div>' +
          '</div>' +
        '</button>';
    }
    dom.levelupCards.innerHTML = html;

    var nodes = dom.levelupCards.querySelectorAll('.upgrade-card');
    for (var n = 0; n < nodes.length; n++) {
      nodes[n].addEventListener('click', function (ev) {
        var idx = Number(ev.currentTarget.getAttribute('data-card-index'));
        selectLevelUpCard(idx);
      });
    }
  }

  function showJarvisToast(key) {
    var list = Data.JARVIS_LINES[key];
    if (!list || list.length === 0) return;
    var msg = list[Math.floor(Math.random() * list.length)];
    dom.jarvisToast.textContent = msg;
    dom.jarvisToast.classList.remove('hidden');
    if (state.toastTimer) {
      window.clearTimeout(state.toastTimer);
    }
    state.toastTimer = window.setTimeout(function () {
      dom.jarvisToast.classList.add('hidden');
    }, 2200);
  }

  function showWarningBanner(text) {
    dom.warningBanner.textContent = text;
    dom.warningBanner.classList.remove('hidden');
    if (state.bannerTimer) {
      window.clearTimeout(state.bannerTimer);
    }
    state.bannerTimer = window.setTimeout(function () {
      dom.warningBanner.classList.add('hidden');
    }, 2800);
  }

  function hideAllModals() {
    dom.levelupModal.classList.add('hidden');
    dom.rouletteModal.classList.add('hidden');
    dom.pauseModal.classList.add('hidden');
    dom.resultModal.classList.add('hidden');
    dom.shopModal.classList.add('hidden');
    dom.confirmModal.classList.add('hidden');
  }

  function syncMuteButtons() {
    var icon = Audio.isMuted() ? '🔇' : '🔊';
    dom.btnLobbyMute.textContent = icon;
    dom.btnHudMute.textContent = icon;
  }

  /* =========================================================================
   * 12. 입력 바인딩 (플로팅 홀로그램 조이스틱 & 키보드 & 브라우저 제스처 차단)
   * ========================================================================= */
  function resetJoystick() {
    state.joystick.active = false;
    state.joystick.pointerId = null;
    state.joystick.dx = 0;
    state.joystick.dy = 0;
  }

  function bindInputEvents() {
    var canvasEl = dom.canvas;

    // 플로팅 터치/포인터 조이스틱
    canvasEl.addEventListener('pointerdown', function (ev) {
      Audio.unlock();
      if (state.mode !== 'playing') return;
      if (state.joystick.active) return;

      ev.preventDefault();
      var rect = canvasEl.getBoundingClientRect();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;

      state.joystick.active = true;
      state.joystick.pointerId = ev.pointerId;
      state.joystick.originX = x;
      state.joystick.originY = y;
      state.joystick.knobX = x;
      state.joystick.knobY = y;
      state.joystick.dx = 0;
      state.joystick.dy = 0;

      if (canvasEl.setPointerCapture) {
        try { canvasEl.setPointerCapture(ev.pointerId); } catch (e) {}
      }
    });

    canvasEl.addEventListener('pointermove', function (ev) {
      if (!state.joystick.active || ev.pointerId !== state.joystick.pointerId) return;
      ev.preventDefault();
      var rect = canvasEl.getBoundingClientRect();
      var x = ev.clientX - rect.left;
      var y = ev.clientY - rect.top;

      var dx = x - state.joystick.originX;
      var dy = y - state.joystick.originY;
      var dist = Math.hypot(dx, dy);
      var maxR = state.joystick.maxRadius;

      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
        dist = maxR;
      }

      state.joystick.knobX = state.joystick.originX + dx;
      state.joystick.knobY = state.joystick.originY + dy;

      if (dist > 5) {
        state.joystick.dx = dx / maxR;
        state.joystick.dy = dy / maxR;
      } else {
        state.joystick.dx = 0;
        state.joystick.dy = 0;
      }
    });

    function onPointerEnd(ev) {
      if (state.joystick.active && ev.pointerId === state.joystick.pointerId) {
        resetJoystick();
      }
    }
    canvasEl.addEventListener('pointerup', onPointerEnd);
    canvasEl.addEventListener('pointercancel', onPointerEnd);

    // 모바일 스크롤·더블탭 확대·컨텍스트 메뉴 방지
    canvasEl.addEventListener('touchmove', function (ev) {
      ev.preventDefault();
    }, { passive: false });

    window.addEventListener('contextmenu', function (ev) {
      if (ev.target === canvasEl) ev.preventDefault();
    });

    // PC 키보드 제어
    window.addEventListener('keydown', function (ev) {
      keys[ev.code] = true;
      Audio.unlock();

      if (ev.code === 'KeyP' || ev.code === 'Escape') {
        if (!dom.confirmModal.classList.contains('hidden')) {
          dom.confirmModal.classList.add('hidden');
          return;
        }
        if (!dom.shopModal.classList.contains('hidden')) {
          closeShopModal();
          return;
        }
        if (state.mode === 'playing' || state.mode === 'paused') {
          ev.preventDefault();
          togglePause();
        }
      } else if (state.mode === 'levelup') {
        if (ev.key === '1' || ev.code === 'Digit1' || ev.code === 'Numpad1') selectLevelUpCard(0);
        else if (ev.key === '2' || ev.code === 'Digit2' || ev.code === 'Numpad2') selectLevelUpCard(1);
        else if (ev.key === '3' || ev.code === 'Digit3' || ev.code === 'Numpad3') selectLevelUpCard(2);
      }
    });

    window.addEventListener('keyup', function (ev) {
      keys[ev.code] = false;
    });

    window.addEventListener('blur', function () {
      keys = {};
      resetJoystick();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.mode === 'playing') {
        togglePause();
      }
    });

    window.addEventListener('resize', function () {
      Renderer.resize();
    });

    // UI 버튼 이벤트
    dom.btnStartGame.addEventListener('click', startNewGame);
    dom.btnOpenShop.addEventListener('click', openShopModal);
    dom.btnCloseShop.addEventListener('click', closeShopModal);

    dom.btnResetSave.addEventListener('click', function () {
      Audio.playUiClick();
      dom.confirmModal.classList.remove('hidden');
    });
    dom.btnConfirmYes.addEventListener('click', function () {
      Audio.playExplosion(false);
      resetAllSaveData();
      dom.confirmModal.classList.add('hidden');
    });
    dom.btnConfirmNo.addEventListener('click', function () {
      Audio.playUiClick();
      dom.confirmModal.classList.add('hidden');
    });

    function onToggleMute() {
      var next = Audio.toggleMute();
      saveData.muted = next;
      persistSaveData();
      syncMuteButtons();
    }
    dom.btnLobbyMute.addEventListener('click', onToggleMute);
    dom.btnHudMute.addEventListener('click', onToggleMute);

    dom.btnPause.addEventListener('click', togglePause);
    dom.btnResume.addEventListener('click', resumeGame);
    dom.btnPauseRestart.addEventListener('click', startNewGame);
    dom.btnPauseLobby.addEventListener('click', returnToLobby);

    dom.btnRouletteSkip.addEventListener('click', finishRouletteAnimation);
    dom.btnRouletteClose.addEventListener('click', closeRouletteModal);

    dom.btnEndless.addEventListener('click', continueEndlessMode);
    dom.btnResultShop.addEventListener('click', openShopModal);
    dom.btnResultRetry.addEventListener('click', startNewGame);
    dom.btnResultLobby.addEventListener('click', returnToLobby);
  }

  /* =========================================================================
   * 13. 유틸리티 & 메인 requestAnimationFrame 루프
   * ========================================================================= */
  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return pad2(m) + ':' + pad2(r);
  }

  function repeatChar(ch, count) {
    var out = '';
    for (var i = 0; i < count; i++) out += ch;
    return out;
  }

  function mainLoop(nowMs) {
    if (!lastFrameTime) lastFrameTime = nowMs;
    var dt = Math.min(Math.max((nowMs - lastFrameTime) / 1000, 0), Data.CONFIG.maxDt);
    lastFrameTime = nowMs;

    if (state.mode === 'lobby') {
      Renderer.renderLobbyPreview(nowMs * 0.001, dt);
    } else {
      if (state.mode === 'playing') {
        updateGameplay(dt);
      }
      Renderer.renderGame(state, state.mode === 'playing' ? dt : 0);
    }

    window.requestAnimationFrame(mainLoop);
  }

  function cacheDomElements() {
    var ids = {
      canvas: 'game-canvas',
      lobbyScreen: 'lobby-screen',
      btnLobbyMute: 'btn-lobby-mute',
      statBestTime: 'stat-best-time',
      statBestKills: 'stat-best-kills',
      statTotalCredits: 'stat-total-credits',
      btnStartGame: 'btn-start-game',
      btnOpenShop: 'btn-open-shop',

      hudLayer: 'hud-layer',
      xpBarFill: 'xp-bar-fill',
      hudLevel: 'hud-level',
      weaponSlots: 'weapon-slots',
      moduleSlots: 'module-slots',
      hudTimer: 'hud-timer',
      hudHpText: 'hud-hp-text',
      bossHud: 'boss-hud',
      bossName: 'boss-name',
      bossHpFill: 'boss-hp-fill',
      hudKills: 'hud-kills',
      btnPause: 'btn-pause',
      btnHudMute: 'btn-hud-mute',
      hudRunCredits: 'hud-run-credits',
      warningBanner: 'warning-banner',
      jarvisToast: 'jarvis-toast',

      levelupModal: 'levelup-modal',
      levelupSubtitle: 'levelup-subtitle',
      levelupCards: 'levelup-cards',

      rouletteModal: 'roulette-modal',
      rouletteStatus: 'roulette-status',
      rouletteReel: 'roulette-reel',
      rouletteResults: 'roulette-results',
      btnRouletteSkip: 'btn-roulette-skip',
      btnRouletteClose: 'btn-roulette-close',

      pauseModal: 'pause-modal',
      pauseStats: 'pause-stats',
      btnResume: 'btn-resume',
      btnPauseRestart: 'btn-pause-restart',
      btnPauseLobby: 'btn-pause-lobby',

      resultModal: 'result-modal',
      resultBadge: 'result-badge',
      resultTitle: 'result-title',
      resTime: 'res-time',
      resKills: 'res-kills',
      resLevel: 'res-level',
      resCredits: 'res-credits',
      damageChart: 'damage-chart',
      btnEndless: 'btn-endless',
      btnResultShop: 'btn-result-shop',
      btnResultRetry: 'btn-result-retry',
      btnResultLobby: 'btn-result-lobby',

      shopModal: 'shop-modal',
      shopCredits: 'shop-credits',
      shopList: 'shop-list',
      btnResetSave: 'btn-reset-save',
      btnCloseShop: 'btn-close-shop',

      confirmModal: 'confirm-modal',
      btnConfirmYes: 'btn-confirm-yes',
      btnConfirmNo: 'btn-confirm-no'
    };

    for (var k in ids) {
      if (Object.prototype.hasOwnProperty.call(ids, k)) {
        dom[k] = document.getElementById(ids[k]);
      }
    }
  }

  function init() {
    Data = window.IronGame.Data;
    Audio = window.IronGame.Audio;
    Renderer = window.IronGame.Renderer;

    cacheDomElements();
    loadSaveData();
    Audio.setMuted(saveData.muted);
    syncMuteButtons();

    Renderer.init(dom.canvas);
    createPools();
    bindInputEvents();
    updateLobbyStatsUI();

    window.requestAnimationFrame(mainLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.IronGame.Game = {
    startNewGame: startNewGame,
    togglePause: togglePause,
    getState: function () { return state; }
  };
})();
