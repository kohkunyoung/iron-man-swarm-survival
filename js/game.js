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
  var saveData;
  var previewSuit;
  var saveBlocked = false;
  var suitIds;
  var hudTimer = 0;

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

  var mergeBuffer = [];
  var lastMode = '';
  var lastFrameTime = 0;

  /* =========================================================================
   * 1. 저장소(localStorage) 안전 입출력
   * ========================================================================= */
  function safeNumber(value) {
    var n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  // v1 값과 알 수 없는 확장 필드도 보존한다. 손상된 원본은 명시적 초기화 전까지 쓰지 않는다.
  function loadSaveData() {
    suitIds = Object.keys(Data.SUITS);
    var saved = {};
    try {
      var raw = window.localStorage.getItem(Data.CONFIG.saveKey);
      if (raw !== null) {
        var parsed = JSON.parse(raw);
        if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('저장 형식 오류');
        saved = parsed;
      }
    } catch (e) {
      saveBlocked = true;
    }
    saveData = saved;
    saveData.credits = Math.floor(safeNumber(saved.credits));
    saveData.bestTime = safeNumber(saved.bestTime);
    saveData.bestKills = Math.floor(safeNumber(saved.bestKills));
    saveData.muted = saved.muted === true;
    if (!saved.upgrades || typeof saved.upgrades !== 'object' || Array.isArray(saved.upgrades)) {
      saveData.upgrades = {};
    }
    Data.SHOP_UPGRADES.forEach(function (up) {
      saveData.upgrades[up.id] = Math.min(up.maxLevel, Math.floor(safeNumber(saved.upgrades[up.id])));
    });
    var unlocked = saved.unlockedSuits;
    saveData.unlockedSuits = suitIds.filter(function (id) {
      return id === Data.DEFAULT_SUIT || (Array.isArray(unlocked) ? unlocked.indexOf(id) >= 0 : unlocked && unlocked[id] === true);
    });
    if (saveData.unlockedSuits.indexOf(saved.selectedSuit) < 0) saveData.selectedSuit = Data.DEFAULT_SUIT;
    previewSuit = saveData.selectedSuit;
    saveData.version = Data.META.version;
    persistSaveData();
  }

  function persistSaveData() {
    if (!saveBlocked) {
      try {
        window.localStorage.setItem(Data.CONFIG.saveKey, JSON.stringify(saveData));
      } catch (e) {
        saveBlocked = true;
      }
    }
    dom.saveNotice.classList.toggle('hidden', !saveBlocked);
  }

  function resetAllSaveData() {
    saveData.credits = saveData.bestTime = saveData.bestKills = 0;
    saveData.selectedSuit = previewSuit = Data.DEFAULT_SUIT;
    saveData.unlockedSuits = [previewSuit];
    Data.SHOP_UPGRADES.forEach(function (up) { saveData.upgrades[up.id] = 0; });
    saveBlocked = false;
    persistSaveData();
    updateLobbyStatsUI();
    renderShopUI();
  }

  /* =========================================================================
   * 2. 오브젝트 풀 초기화 및 할당 유틸리티
   * ========================================================================= */
  function makePool(count) {
    return Array.from({ length: count }, function () { return { active: false }; });
  }

  function createPools() {
    var cfg = Data.CONFIG;
    var i;

    state.bosses = makePool(cfg.maxBosses);
    state.bosses.forEach(function (b) { b.laserAngles = []; });
    state.player.trail = makePool(cfg.maxTrail);
    state.drones = makePool(Data.OVERDRIVE.count);
    state.beacons = makePool(Data.FIELD.beacon.capacity);
    state.cells = makePool(Data.FIELD.cell.capacity);
    state.zones = makePool(cfg.maxZones);
    state.decals = makePool(cfg.maxDecals);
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
    for (i = 0; i < cfg.maxRings; i++) {
      state.vfx.shockwaves.push({
        active: false,
        x: 0, y: 0,
        radius: 10, maxRadius: 150,
        alpha: 1, color: '#00E5FF', width: 3.5,
        life: 0, maxLife: 0.32
      });
    }

    state.vfx.lightnings = [];
    var maxPoints = Data.EVOLUTIONS.orbital_laser.stats.chains;
    Data.WEAPONS.laser.levels.forEach(function (lv) {
      maxPoints = Math.max(maxPoints, lv.chains + 1);
    });
    for (i = 0; i < cfg.maxBolts; i++) {
      state.vfx.lightnings.push({
        active: false,
        points: new Float64Array(maxPoints * 4), pointCount: 0,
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
      state.bosses, state.player.trail, state.drones, state.beacons, state.cells, state.zones, state.decals,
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
    state.vfx.screenFlash.alpha = 0;
  }

  function allocFromPool(pool, reclaimOldest) {
    for (var i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        return pool[i];
      }
    }
    if (reclaimOldest && pool.length > 0) {
      // 중요한 보급 상자는 보존하고 나머지는 순환 재사용한다.
      for (var j = 0; j < pool.length; j++) {
        var cursor = pool.cursor || 0;
        pool.cursor = (cursor + 1) % pool.length;
        if (!pool[cursor].important) return pool[cursor];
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
    Audio.setBgmIntensity('normal');
    Audio.startBgm();

    if (state.rouletteSpinTimer) {
      window.clearInterval(state.rouletteSpinTimer);
      state.rouletteSpinTimer = null;
    }

    clearAllPools();
    hideAllModals();

    state.mode = 'playing';
    lastMode = '';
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
    state.suit = Data.SUITS[saveData.selectedSuit];
    state.freeRerolls = Data.REROLL.free;
    state.charge = state.overdrive = state.combo = state.comboTime = state.buff = 0;
    state.fever = null;
    state.hitStop = state.burstLock = state.rushUntil = 0;
    state.nextBeacon = Data.FIELD.beacon.interval;
    state.nextCell = Data.FIELD.cell.firstSec;
    state.trailIndex = 0;
    state.victoryPending = false;
    state.barrierState.angle = 0;
    p.hulkbusterTickTimer = p.docking = p.dashTime = p.dashCooldown = 0;
    p.dashMax = Data.DASH.cooldown * state.suit.dash;
    hudTimer = 0;
    p.trailTimer = 0;

    // 출격 슈트의 전용 시작 무기
    state.weapons = [
      { id: state.suit.weapon, level: 1, evolved: false, evolveId: null, timer: 0.15 }
    ];
    state.modules = [];

    state.barrierState.active = false;
    state.unibeamState.active = false;

    var startBonusCredits = (saveData.upgrades.startCredit || 0) * getShopPerLevel('startCredit');
    state.runStats = {
      kills: 0,
      credits: startBonusCredits,
      bankedCredits: 0, maxCombo: 0, rerolls: 0, weaponDamage: {}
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

    var suit = state.suit;
    p.maxHp = Math.round((base.maxHp + shopHpAdd + modHpAdd) * suit.hp);
    if (fullHeal) {
      p.hp = p.maxHp;
    } else if (p.maxHp > prevMaxHp) {
      p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - prevMaxHp));
    }

    p.moveSpeed = base.moveSpeed * suit.speed * (1 + shopSpdPct + modSpdPct);
    p.damageMult = base.damageMult * (1 + shopDmgPct + modDmgPct);
    p.cooldownMult = Math.max(base.minCooldownMult, 1 - shopCdRed - modCdRed);
    p.magnetRadius = base.magnetRadius * (1 + shopMagPct + modMagPct);
    p.critChance = Math.min(0.75, base.critChance + modCritAdd + suit.crit);
    p.critMult = base.critMult;
    p.armor = base.armor + modArmor;
    p.xpMult = base.xpMult * (1 + modXpPct);
    p.creditMult = base.creditMult * (1 + modCreditPct);

    // 3) 지속형 무기(아크 배리어 / 헐크버스터 오버드라이브) 동기화
    var missile = getWeaponSlot('missile');
    var laser = getWeaponSlot('laser');
    p.pods = missile ? (missile.evolved ? 2 : 1) : 0;
    p.satellite = laser ? (laser.evolved ? 2 : 1) : 0;
    var wasDocked = p.hasHulkbuster;
    p.hasHulkbuster = false;
    p.damageReduction = 0;

    var empSlot = getWeaponSlot('emp');
    if (empSlot && empSlot.evolved) {
      var hbStats = Data.EVOLUTIONS.hulkbuster.stats;
      p.hasHulkbuster = true;
      if (!wasDocked) p.docking = Data.IMPACT.dockSec;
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
      pt.spark = i % 2 === 0;
      pt.attractor = null;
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
    var coords = bolt.points;
    var n = 0;
    for (var i = 0; i < points.length; i++) {
      var cur = points[i];
      coords[n++] = cur.x;
      coords[n++] = cur.y;
      if (i < points.length - 1) {
        var nxt = points[i + 1];
        var mx = (cur.x + nxt.x) * 0.5 + (Math.random() - 0.5) * 24;
        var my = (cur.y + nxt.y) * 0.5 + (Math.random() - 0.5) * 24;
        coords[n++] = mx;
        coords[n++] = my;
      }
    }
    bolt.active = true;
    bolt.pointCount = n / 2;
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
    var order = Data.DROPS.merge;
    for (var step = 0; step < order.length; step++) {
      var rule = order[step];
      var found = mergeBuffer;
      found.length = 0;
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
    // 전부 압축 코어이거나 흡인 중이어도 두 슬롯의 합을 보존한다.
    var first = state.coresPool[0];
    var second = state.coresPool[1];
    first.type = 'mega';
    first.xp += second.xp;
    first.magnetized = first.magnetized || second.magnetized;
    first.pullSpeed = Math.max(first.pullSpeed, second.pullSpeed);
    second.active = false;
  }

  function spawnCore(x, y, type) {
    var slot = allocFromPool(state.coresPool, false);
    if (!slot) {
      mergeExcessCores();
      slot = allocFromPool(state.coresPool, false);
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

    var boss = allocFromPool(state.bosses, false);
    if (!boss) return;
    boss.laserAngles.length = 0;
    Object.assign(boss, {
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
      patternTimer: def.firstAttack || def.patternInterval,
      actionTimer: 0,
      spiralAngle: 0,
      spiralShotTimer: 0,
      patternIndex: 0,
      telegraphType: null,
      telegraphAngle: 0,
      laserActive: false,
      cross: false, chargeTimer: 0,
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
    });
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
      showWarningBanner('WARNING: ENDLESS OVERLORD', nextBossId);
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
    showWarningBanner(ev.bannerText, ev.bossId);
    if (ev.jarvisKey) {
      showJarvisToast(ev.jarvisKey);
    }

    if (ev.type === 'rush') {
      state.rushUntil = state.time + ev.duration;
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
    var cdMult = p.cooldownMult / (state.fever ? state.fever.speed : 1);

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
      var rTarget = projectileTarget(p.x, p.y, 460);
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
      var mTarget = projectileTarget(p.x, p.y, 520);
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
    pr.splashRadius = (splashRadius || 0) * state.suit.blast;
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
    u.burstRadius = uStats.burstRadius * state.suit.blast;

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
          if (!burstCount) hitStop(true);
          burstCount++;
          spawnShockwave(t.x, t.y, u.burstRadius, '#00E5FF', 2.4, 0.18);
          damageArea(t.x, t.y, u.burstRadius, u.burstDamage * 0.5, 45, 'repulsor');
        }
      }
    }
  }

  function fireOrbitalStormLaser(slot, cdMult) {
    var oStats = Data.EVOLUTIONS.orbital_laser.stats;
    var impactRadius = oStats.strikeRadius * state.suit.blast;
    var p = state.player;
    var chosen = [];
    var fired = false;

    for (var s = 0; s < oStats.strikes; s++) {
      var root = findNearestTarget(p.x, p.y, oStats.range, chosen);
      if (!root) break;
      chosen.push(root);
      fired = true;

      hitStop(true);
      crater(root.x, root.y, impactRadius);
      // 위성 착탄 충격파
      spawnShockwave(root.x, root.y, impactRadius, '#00E5FF', 3, 0.22);
      damageArea(root.x, root.y, impactRadius, oStats.damage * 0.55, oStats.knockback, 'laser');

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
    if (isHulkbuster) radius *= state.suit.blast;
    spawnShockwave(p.x, p.y, radius, color, isHulkbuster ? 5 : 3.6, 0.32);
    if (isHulkbuster) {
      hitStop(true);
      crater(p.x, p.y, radius * 0.55);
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
    var rate = state.fever ? state.fever.speed : 1;
    b.angle = (b.angle + b.rotSpeed * rate * dt) % (Math.PI * 2);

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
          en.barrierHitTimer = b.hitInterval / rate;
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
          boss.barrierHitTimer = b.hitInterval / rate;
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
    var mult = p.damageMult * (isCrit ? p.critMult : 1) * (state.buff > 0 ? Data.FIELD.beacon.damageMult : 1);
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
    registerKill(false);
    if (en.type === 'heavy') crater(en.x, en.y, en.radius * 2);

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
    registerKill(true);
    hitStop(false);
    crater(boss.x, boss.y, boss.radius * 3);
    for (var zi = 0; zi < state.zones.length; zi++) {
      if (state.zones[zi].owner === boss) state.zones[zi].active = false;
    }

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

    var gainedCredits = Math.round(boss.creditReward * creditBonus());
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
      state.victoryPending = true;
    }
  }

  /* =========================================================================
   * 8. 프레임 시뮬레이션 루프 (플레이어·적·보스·투사체·아이템)
   * ========================================================================= */
  function hitStop(burst) {
    if (burst && state.burstLock > 0) return;
    state.hitStop = Data.IMPACT.stopSec;
    state.burstLock = Data.IMPACT.burstGap;
  }

  function crater(x, y, radius) {
    var mark = allocFromPool(state.decals, true);
    mark.active = true;
    mark.x = x;
    mark.y = y;
    mark.radius = radius;
    mark.angle = Math.random() * Math.PI * 2;
    mark.life = Data.IMPACT.craterSec;
  }

  function chargeArc(amount) {
    var max = Data.OVERDRIVE.maxCharge;
    if (state.charge >= max || state.overdrive > 0) return;
    state.charge = Math.min(max, state.charge + amount);
    if (state.charge >= max) showJarvisToast('overdriveReady');
  }

  function registerKill(isBoss) {
    state.runStats.kills++;
    state.combo = state.comboTime > 0 ? state.combo + 1 : 1;
    state.comboTime = Data.COMBO.windowSec;
    state.runStats.maxCombo = Math.max(state.runStats.maxCombo, state.combo);
    var tiers = Data.COMBO.tiers;
    for (var i = 0; i < tiers.length; i++) {
      if (state.combo >= tiers[i].kills) state.fever = tiers[i];
    }
    chargeArc(isBoss ? Data.OVERDRIVE.bossCharge : Data.OVERDRIVE.killCharge);
  }

  function creditBonus() {
    return state.player.creditMult * (state.fever ? state.fever.credits : 1);
  }

  function dash() {
    var p = state.player;
    var cfg = Data.DASH;
    if (state.mode !== 'playing' || state.victoryPending || p.dashCooldown > 0) return;
    var joy = state.joystick;
    var dx = joy.active ? joy.dx : Number(!!(keys.KeyD || keys.ArrowRight)) - Number(!!(keys.KeyA || keys.ArrowLeft));
    var dy = joy.active ? joy.dy : Number(!!(keys.KeyS || keys.ArrowDown)) - Number(!!(keys.KeyW || keys.ArrowUp));
    if (!dx && !dy) {
      var aim = findNearestTarget(p.x, p.y, cfg.aimRange);
      if (aim) {
        dx = aim.x - p.x;
        dy = aim.y - p.y;
      }
    }
    if (dx || dy) p.facingAngle = Math.atan2(dy, dx);
    p.dashVx = Math.cos(p.facingAngle) * cfg.distance / cfg.duration;
    p.dashVy = Math.sin(p.facingAngle) * cfg.distance / cfg.duration;
    p.dashTime = cfg.duration;
    p.dashCooldown = p.dashMax;
    p.invincibleTimer = Math.max(p.invincibleTimer, cfg.invincible);
    p.trailTimer = 0;
    spawnShockwave(p.x, p.y, cfg.ringRadius, Data.PALETTE.arcCyan, 4, cfg.invincible);
    spawnParticles(p.x, p.y, 14, '#82f7ff', 175, 3);
    Audio.playDash();
    updateHudNumbers();
  }

  function launchParty() {
    var cfg = Data.OVERDRIVE;
    if (state.mode !== 'playing' || state.victoryPending || state.overdrive > 0 || state.charge < cfg.maxCharge) return;
    state.charge = 0;
    state.overdrive = cfg.duration;
    for (var i = 0; i < state.drones.length; i++) {
      var d = state.drones[i];
      d.active = true;
      d.x = state.player.x;
      d.y = state.player.y;
      d.angle = state.player.facingAngle;
      d.offset = Math.PI * 2 * i / cfg.count;
      d.bolt = i * cfg.bolt.cooldown / cfg.count;
      d.missile = i * cfg.missile.cooldown / cfg.count;
    }
    state.vfx.screenFlash.color = '#a4faff';
    state.vfx.screenFlash.alpha = 0.64;
    spawnShockwave(state.player.x, state.player.y, cfg.orbit * 2, '#ffda66', 5, cfg.deploySec);
    showJarvisToast('overdrive');
    Audio.playOverdrive();
    updateHudNumbers();
  }

  function updateParty(dt) {
    if (state.overdrive <= 0) return;
    var cfg = Data.OVERDRIVE;
    state.overdrive = Math.max(0, state.overdrive - dt);
    var age = cfg.duration - state.overdrive;
    var orbit = cfg.orbit * Math.min(1, age / cfg.deploySec, state.overdrive / cfg.deploySec);
    for (var i = 0; i < state.drones.length; i++) {
      var d = state.drones[i];
      d.active = state.overdrive > 0;
      if (!d.active) continue;
      var angle = d.offset + cfg.rotation * age;
      d.x = state.player.x + Math.cos(angle) * orbit;
      d.y = state.player.y + Math.sin(angle) * orbit;
      d.bolt -= dt;
      d.missile -= dt;
      if (d.bolt > 0 && d.missile > 0) continue;
      var target = findNearestTarget(d.x, d.y, cfg.range);
      if (!target) continue;
      d.angle = Math.atan2(target.y - d.y, target.x - d.x);
      if (d.bolt <= 0) {
        var b = cfg.bolt;
        spawnPlayerProjectile('repulsor', 'repulsor', d.x, d.y, d.angle, b.speed, b.damage, b.pierce, 0, 0, b.size, b.knockback);
        d.bolt = b.cooldown;
        Audio.playRepulsor();
      }
      if (d.missile <= 0) {
        var m = cfg.missile;
        spawnPlayerProjectile('missile', 'missile', d.x, d.y, d.angle, m.speed, m.damage, 1, m.splashRadius, m.turnRate, m.size, m.knockback);
        d.missile = m.cooldown;
        Audio.playMissile();
      }
    }
  }

  // 플레이어를 중심으로 투하한다. 셀은 서로 유폭할 수 있는 간격으로 배치한다.
  function dropField(pool, cfg, count) {
    var angle = Math.random() * Math.PI * 2;
    var radius = cfg.minDistance + Math.random() * (cfg.maxDistance - cfg.minDistance);
    for (var i = 0; i < count; i++) {
      var obj = allocFromPool(pool, false);
      if (!obj) break;
      var side = (i - (count - 1) * 0.5) * (cfg.spacing || 0);
      obj.active = true;
      obj.x = state.player.x + Math.cos(angle) * radius - Math.sin(angle) * side;
      obj.y = state.player.y + Math.sin(angle) * radius + Math.cos(angle) * side;
      obj.life = cfg.lifetime;
      obj.progress = obj.fuse = 0;
      obj.hp = cfg.hp;
    }
  }

  function detonateCell(cell) {
    var cfg = Data.FIELD.cell;
    var r = cfg.blast * state.suit.blast;
    cell.active = false;
    crater(cell.x, cell.y, r * 0.7);
    spawnShockwave(cell.x, cell.y, r, '#ff6837', 5, 0.34);
    spawnParticles(cell.x, cell.y, 22, '#ffbd56', 280, 4);
    damageArea(cell.x, cell.y, r, cfg.damage, cfg.knockback, 'cell');
    triggerShake(0.19, 5);
    Audio.playChainExplosion();
    for (var i = 0; i < state.cells.length; i++) {
      var next = state.cells[i];
      if (!next.active || next.fuse > 0) continue;
      var dx = next.x - cell.x;
      var dy = next.y - cell.y;
      if (dx * dx + dy * dy <= r * r) next.fuse = cfg.chainDelay;
    }
  }

  function updateField(dt) {
    var p = state.player;
    var cfg = Data.FIELD.beacon;
    var cellCfg = Data.FIELD.cell;
    state.buff = Math.max(0, state.buff - dt);
    if (state.time >= state.nextBeacon) {
      state.nextBeacon += cfg.interval;
      dropField(state.beacons, cfg, 1);
      showJarvisToast('beacon');
    }
    if (state.time >= state.nextCell) {
      state.nextCell += cellCfg.interval;
      dropField(state.cells, cellCfg, cellCfg.cluster);
    }
    var i, dx, dy;
    for (i = 0; i < state.beacons.length; i++) {
      var b = state.beacons[i];
      if (!b.active) continue;
      dx = p.x - b.x;
      dy = p.y - b.y;
      b.progress = dx * dx + dy * dy <= cfg.radius * cfg.radius ? b.progress + dt : 0;
      if (b.progress >= cfg.holdSec) {
        b.active = false;
        state.buff = cfg.buffSec;
        var credits = Math.round(cfg.credits * creditBonus());
        state.runStats.credits += credits;
        spawnDamageText(p.x, p.y - 20, '+' + credits + ' ⬢', true, false);
        spawnShockwave(b.x, b.y, cfg.radius * 2, '#00e5ff', 4, 0.45);
        showJarvisToast('hacked');
        Audio.playBeaconComplete();
      } else if ((b.life -= dt) <= 0 && !b.progress) {
        b.active = false;
      }
    }
    for (i = 0; i < state.cells.length; i++) {
      var cell = state.cells[i];
      if (!cell.active) continue;
      if (cell.fuse > 0) {
        cell.fuse -= dt;
        if (cell.fuse <= 0) detonateCell(cell);
      } else if ((cell.life -= dt) <= 0) {
        cell.active = false;
      }
    }
  }

  // 셀을 인접한 적과 함께 맞힐 수 있을 때만 자동 사격을 유도한다.
  function projectileTarget(x, y, range) {
    var target = findNearestTarget(x, y, range);
    if (!target) return null;
    var r = Data.FIELD.cell.autoAimRadius;
    for (var i = 0; i < state.cells.length; i++) {
      var c = state.cells[i];
      if (!c.active || c.fuse > 0) continue;
      var dx = c.x - target.x, dy = c.y - target.y;
      var sx = c.x - x, sy = c.y - y;
      if (dx * dx + dy * dy < r * r && sx * sx + sy * sy <= range * range) return c;
    }
    return target;
  }

  function hitCell(pr, oldX, oldY) {
    var radius = Data.FIELD.cell.radius + pr.radius;
    for (var i = 0; i < state.cells.length; i++) {
      var c = state.cells[i];
      if (!c.active || c.fuse > 0) continue;
      if (pointToSegmentDistSq(c.x, c.y, oldX, oldY, pr.x, pr.y) > radius * radius) continue;
      c.hp -= pr.damage * state.player.damageMult;
      if (c.hp <= 0) detonateCell(c);
      if (pr.splashRadius > 0) explodeMissile(pr);
      pr.active = false;
      return true;
    }
    return false;
  }

  function updateBattleMusic() {
    var intense = state.time < state.rushUntil;
    for (var i = 0; !intense && i < state.bosses.length; i++) intense = state.bosses[i].active;
    Audio.setBgmIntensity(intense ? 'intense' : 'normal');
  }

  function updateGameplay(dt) {
    if (state.victoryPending) {
      state.victoryPending = false;
      openResultModal(true);
      return;
    }
    state.time += dt;
    state.burstLock = Math.max(0, state.burstLock - dt);
    if (state.comboTime > 0 && (state.comboTime -= dt) <= 0) {
      state.combo = 0;
      state.fever = null;
    }
    updatePlayerMovement(dt);
    updateWaveAndEvents(dt);
    updateField(dt);
    updateParty(dt);
    updateWeapons(dt);
    updateProjectiles(dt);
    if (!state.victoryPending && state.mode === 'playing') updateEnemies(dt);
    if (!state.victoryPending && state.mode === 'playing') updateBosses(dt);
    if (!state.victoryPending && state.mode === 'playing') updateZones(dt);
    if (!state.victoryPending && state.mode === 'playing') updateCoresAndPickups(dt);
    updateVfxAndCamera(dt);
    if (state.mode !== 'result') updateBattleMusic();
    hudTimer -= dt;
    if (hudTimer <= 0 || state.mode !== 'playing') {
      updateHudNumbers();
      hudTimer = 1 / 30;
    }
  }

  function recordTrail(p, isDash, offset) {
    var tr = p.trail[state.trailIndex];
    state.trailIndex = (state.trailIndex + 1) % p.trail.length;
    tr.active = true;
    tr.x = p.x + p.vx * offset;
    tr.y = p.y + p.vy * offset;
    tr.angle = p.facingAngle;
    tr.dash = isDash;
    tr.life = tr.maxLife = isDash ? Data.DASH.trailLife : 0.18;
    tr.alpha = isDash ? 0.65 : 0.20;
  }

  function updatePlayerMovement(dt) {
    var p = state.player;
    if (p.invincibleTimer > 0) {
      p.invincibleTimer -= dt;
    }

    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.docking = Math.max(0, p.docking - dt);
    for (var t = 0; t < p.trail.length; t++) {
      var tr = p.trail[t];
      if (!tr.active) continue;
      tr.life -= dt;
      tr.active = tr.life > 0;
      tr.alpha = (tr.dash ? 0.65 : 0.20) * tr.life / tr.maxLife;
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

    // 마지막 프레임에 남은 돌진 시간만 소비하여 저주사율에서도 거리를 유지한다.
    var boost = Math.min(dt, p.dashTime);
    if (boost > 0) {
      p.dashTime -= boost;
      p.vx = p.dashVx;
      p.vy = p.dashVy;
      p.bankAmount = 0;
      while (p.trailTimer < boost) {
        recordTrail(p, true, p.trailTimer);
        p.trailTimer += Data.DASH.trailInterval;
      }
      p.trailTimer -= boost;
      p.x += p.vx * boost;
      p.y += p.vy * boost;
      if (p.dashTime === 0) spawnShockwave(p.x, p.y, Data.DASH.ringRadius * 0.6, '#89faff', 2, 0.2);
    } else {
      p.vx = moveX * p.moveSpeed;
      p.vy = moveY * p.moveSpeed;
      if (moveX * moveX + moveY * moveY > 0.01) {
        var diff = normalizeAngle(Math.atan2(moveY, moveX) - p.facingAngle);
        p.bankAmount = Math.max(-1, Math.min(1, diff * 1.8));
        p.facingAngle = normalizeAngle(p.facingAngle + diff * Math.min(1, dt * 14));
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.045;
          recordTrail(p, false, 0);
        }
      } else p.bankAmount *= Math.max(0, 1 - dt * 10);
    }
    p.x += moveX * p.moveSpeed * (dt - boost);
    p.y += moveY * p.moveSpeed * (dt - boost);

    // 카메라가 아이언맨을 부드럽게 추적
    state.camera.x += (p.x - state.camera.x) * Math.min(1, dt * 16);
    state.camera.y += (p.y - state.camera.y) * Math.min(1, dt * 16);
  }

  function damagePlayer(rawDmg) {
    var p = state.player;
    if (state.victoryPending || p.invincibleTimer > 0 || state.mode !== 'playing') return;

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
      if (state.mode === 'result') break;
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
        var homingTarget = projectileTarget(pr.x, pr.y, 380);
        if (homingTarget) {
          var desired = Math.atan2(homingTarget.y - pr.y, homingTarget.x - pr.x);
          var diff = normalizeAngle(desired - pr.angle);
          var maxTurn = pr.turnRate * dt;
          pr.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
          pr.vx = Math.cos(pr.angle) * pr.speed;
          pr.vy = Math.sin(pr.angle) * pr.speed;
        }
      }

      var oldX = pr.x, oldY = pr.y;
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

      if (hitCell(pr, oldX, oldY)) continue;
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
    if (isValk) hitStop(true);
    crater(pr.x, pr.y, pr.splashRadius * 0.76);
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

  // 폭격 장판은 생성 시 위치를 고정한다. 예고와 피격 반경은 같은 데이터를 참조한다.
  function markBarrage(boss) {
    var cfg = boss.def.barrage;
    var offset = Math.random() * Math.PI * 2;
    for (var i = 0; i < cfg.count; i++) {
      var z = allocFromPool(state.zones, false);
      if (!z) break;
      var a = offset + Math.PI * 2 * i / (cfg.count - 1);
      z.active = true;
      z.owner = boss;
      z.x = state.player.x + (i ? Math.cos(a) * cfg.spread : 0);
      z.y = state.player.y + (i ? Math.sin(a) * cfg.spread : 0);
      z.radius = cfg.radius;
      z.duration = z.remaining = cfg.warnSec + i * cfg.stagger;
    }
    Audio.playMissile();
  }

  function updateZones(dt) {
    for (var i = 0; i < state.zones.length; i++) {
      var z = state.zones[i];
      if (!z.active) continue;
      z.remaining -= dt;
      if (z.remaining > 0) continue;
      z.active = false;
      var dx = z.x - state.player.x;
      var dy = z.y - state.player.y;
      var r = z.radius + Data.PLAYER_BASE.hitRadius;
      if (dx * dx + dy * dy <= r * r) damagePlayer(z.owner.def.barrage.damage);
      crater(z.x, z.y, z.radius);
      spawnShockwave(z.x, z.y, z.radius, '#ff2a85', 4, 0.3);
      spawnParticles(z.x, z.y, 15, '#ff6070', 195, 3);
      triggerShake(0.1, 3);
      Audio.playExplosion(false);
    }
  }

  function startPattern(b, angle) {
    var d = b.def;
    var list = b.phase === 2 ? d.patternsP2 : d.patterns;
    var pattern = list[b.patternIndex++ % list.length];
    b.patternTimer = b.phase === 2 ? d.recoveryP2 : d.patternInterval;
    b.telegraphAngle = angle;
    if (pattern === 'barrage') {
      markBarrage(b);
    } else if (pattern === 'dash') {
      b.stateName = 'dash_telegraph';
      b.telegraphType = 'dash';
      b.actionTimer = d.dashTelegraphSec;
    } else if (pattern === 'ring') {
      for (var i = 0; i < d.ringBulletCount; i++) {
        spawnEnemyBullet(b.x, b.y, i * Math.PI * 2 / d.ringBulletCount, d.ringBulletSpeed, d.ringBulletDamage);
      }
      spawnShockwave(b.x, b.y, 95, '#FF3B30', 3, 0.24);
    } else if (pattern === 'spiral') {
      b.stateName = 'spiral';
      b.actionTimer = d.spiralSec;
      b.spiralShotTimer = 0;
    } else {
      b.cross = pattern === 'cross';
      b.stateName = 'laser_telegraph';
      b.telegraphType = 'laser';
      b.chargeTimer = 0;
      b.laserWidth = b.cross ? d.cross.width : d.laserWidth;
      b.laserLength = b.cross ? d.cross.length : d.laserLength;
      b.actionTimer = b.cross ? d.cross.warnSec : d.laserTelegraphSec;
      var count = b.cross ? d.cross.arms : (b.phase === 2 ? d.laserCountP2 : d.laserCountP1);
      b.laserAngles.length = count;
      for (var j = 0; j < count; j++) {
        b.laserAngles[j] = angle + (b.cross ? j * Math.PI * 2 / count : (j - (count - 1) / 2) * d.laserSpread);
      }
      Audio.playWarning();
    }
  }

  function pullSpark(b) {
    var pt = allocFromPool(state.particlesPool, true);
    var a = Math.random() * Math.PI * 2;
    pt.active = pt.spark = true;
    pt.attractor = b;
    pt.x = b.x + Math.cos(a) * Data.SCENE.chargeRadius;
    pt.y = b.y + Math.sin(a) * Data.SCENE.chargeRadius;
    pt.maxLife = pt.life = Math.min(b.actionTimer, Data.SCENE.chargeLife);
    pt.color = '#ff77b6';
    pt.size = 3;
    pt.alpha = 1;
    pt.vx = pt.vy = 0;
  }

  function updateBosses(dt) {
    var p = state.player;
    for (var i = 0; i < state.bosses.length; i++) {
      var b = state.bosses[i];
      if (!b.active) continue;
      var d = b.def;
      b.flashTimer -= dt;
      b.barrierHitTimer -= dt;
      b.laserHitCooldown -= dt;
      var dx = p.x - b.x, dy = p.y - b.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var aim = Math.atan2(dy, dx);
      if (b.id === 'sentinel' && b.phase === 1 && b.hp <= b.maxHp * d.phase2Threshold) {
        b.phase = 2;
        b.speed *= d.phase2Speed;
        b.patternIndex = b.patternTimer = 0;
        b.stateName = 'chase';
        b.laserActive = false;
        b.telegraphType = null;
        spawnShockwave(b.x, b.y, 240, '#FF2A85', 5, 0.36);
        triggerShake(0.3, 8);
        showJarvisToast('cross');
        updateBossHud();
      }

      b.actionTimer -= dt;
      if (b.stateName === 'chase') {
        b.angle = aim;
        b.x += dx / dist * b.speed * dt;
        b.y += dy / dist * b.speed * dt;
        b.patternTimer -= dt;
        if (b.patternTimer <= 0) {
          if (b.isMiniBoss) {
            b.patternTimer = d.patternInterval;
            for (var j = 0; j < d.fanCount; j++) {
              var offset = (j - (d.fanCount - 1) / 2) * d.spread;
              spawnEnemyBullet(b.x, b.y, aim + offset, d.bulletSpeed, d.bulletDamage);
            }
          } else startPattern(b, aim);
        }
      } else if (b.stateName === 'dash_telegraph' && b.actionTimer <= 0) {
        b.stateName = 'dashing';
        b.telegraphType = null;
        b.actionTimer = d.dashDuration;
        b.dashDirX = Math.cos(b.telegraphAngle);
        b.dashDirY = Math.sin(b.telegraphAngle);
        Audio.playMissile();
      } else if (b.stateName === 'dashing') {
        var travel = d.dashSpeed * Math.min(dt, b.actionTimer + dt);
        b.x += b.dashDirX * travel;
        b.y += b.dashDirY * travel;
        if (b.actionTimer <= 0) b.stateName = 'chase';
      } else if (b.stateName === 'spiral') {
        b.x += dx / dist * b.speed * d.spiralMove * dt;
        b.y += dy / dist * b.speed * d.spiralMove * dt;
        b.spiralAngle += d.spiralRotation[b.phase - 1] * dt;
        b.spiralShotTimer -= dt;
        if (b.spiralShotTimer <= 0) {
          b.spiralShotTimer += d.spiralGap[b.phase - 1];
          var arms = b.phase === 2 ? d.spiralArmsP2 : d.spiralArmsP1;
          for (var a = 0; a < arms; a++) {
            var sa = b.spiralAngle + a * Math.PI * 2 / arms;
            spawnEnemyBullet(b.x, b.y, sa, d.spiralBulletSpeed, d.spiralBulletDamage);
          }
        }
        if (b.actionTimer <= 0) b.stateName = 'chase';
      } else if (b.stateName === 'laser_telegraph') {
        b.chargeTimer -= dt;
        if (b.actionTimer <= 0) {
          b.stateName = 'laser_fire';
          b.telegraphType = null;
          b.laserActive = true;
          b.actionTimer = b.cross ? d.cross.fireSec : d.laserFireSec;
          triggerShake(0.25, 6);
          Audio.playUnibeam();
        } else if (b.chargeTimer <= 0) {
          pullSpark(b);
          b.chargeTimer += Data.SCENE.chargeInterval;
        }
      } else if (b.stateName === 'laser_fire') {
        var hit = b.laserWidth * 0.5 + Data.PLAYER_BASE.hitRadius;
        for (var li = 0; li < b.laserAngles.length; li++) {
          if (b.cross) b.laserAngles[li] += d.cross.rotation * dt;
          if (b.laserHitCooldown > 0) continue;
          var la = b.laserAngles[li];
          var x2 = b.x + Math.cos(la) * b.laserLength;
          var y2 = b.y + Math.sin(la) * b.laserLength;
          if (pointToSegmentDistSq(p.x, p.y, b.x, b.y, x2, y2) <= hit * hit) {
            b.laserHitCooldown = d.laserInterval;
            damagePlayer(b.cross ? d.cross.damage : d.laserTickDamage);
          }
        }
        if (b.actionTimer <= 0) {
          b.laserActive = false;
          b.stateName = 'chase';
        }
      }
      dx = b.x - p.x;
      dy = b.y - p.y;
      var contact = b.radius + Data.PLAYER_BASE.hitRadius;
      if (dx * dx + dy * dy <= contact * contact) damagePlayer(b.damage);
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
        chargeArc(core.xp * Data.OVERDRIVE.chargePerXp);
        gainPlayerXp(core.xp * p.xpMult);
      }
    }

    // 2) 스타크 크레딧·희귀 아이템·스타크 보급 상자 획득
    for (i = 0; i < state.pickupsPool.length; i++) {
      var item = state.pickupsPool[i];
      if (state.victoryPending || state.mode !== 'playing') break;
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
      var gained = Math.max(1, Math.round(item.value * creditBonus()));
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
      hitStop(false);
      crater(p.x, p.y, 145);
      // 아크 폭탄: 화면 및 주변 일반 적 즉시 전멸 + 보스 강타 + 섬광
      var vp = Renderer.getViewport();
      var wipeR2 = Math.pow(Math.max(vp.width, vp.height) * 0.8 * state.suit.blast, 2);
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
          applyWeaponDamage(state.bosses[bi], Data.DROPS.bombBossDamage, 0, 0, 'bomb');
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
    for (i = 0; i < state.decals.length; i++) {
      var mark = state.decals[i];
      if (mark.active && (mark.life -= dt) <= 0) mark.active = false;
    }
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
      if (pt.attractor) {
        if (!pt.attractor.active) {
          pt.active = false;
          continue;
        }
        pt.vx = (pt.attractor.x - pt.x) / (pt.life + dt);
        pt.vy = (pt.attractor.y - pt.y) / (pt.life + dt);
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
    if (leveled && !state.victoryPending && state.mode === 'playing') {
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

    dealCards(false);
  }

  function availableCredits() {
    return saveData.credits + state.runStats.credits - state.runStats.bankedCredits;
  }

  function rerollCards() {
    if (state.mode !== 'levelup' || !state.canReroll) return;
    var cost = state.freeRerolls ? 0 : Data.REROLL.cost;
    if (availableCredits() < cost) return;
    if (state.freeRerolls > 0) state.freeRerolls--;
    if (cost > 0) {
      var run = state.runStats;
      var fromRun = Math.min(cost, run.credits - run.bankedCredits);
      run.credits -= fromRun;
      if (fromRun < cost) {
        saveData.credits -= cost - fromRun;
        persistSaveData();
      }
    }
    state.runStats.rerolls++;
    Audio.playRouletteTick(state.runStats.rerolls);
    dealCards(true);
    updateHudNumbers();
  }

  function dealCards(reroll) {
    var pool = buildCandidateUpgrades();
    // 셔플 후 최대 3장 추출
    for (var i = pool.length - 1; i > 0; i--) {
      var r = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i];
      pool[i] = pool[r];
      pool[r] = tmp;
    }

    var cfg = Data.REROLL;
    state.canReroll = pool.length > cfg.cards;
    if (reroll) {
      var previous = state.currentCards.map(function (card) { return card.id; });
      var fresh = pool.filter(function (card) { return previous.indexOf(card.id) < 0; });
      var rest = pool.filter(function (card) { return previous.indexOf(card.id) >= 0; });
      pool = fresh.concat(rest);
    }
    var picks = pool.slice(0, cfg.cards);
    var balance = availableCredits();
    dom.reroll.disabled = !state.canReroll || (!state.freeRerolls && balance < cfg.cost);
    dom.reroll.textContent = !state.canReroll ? '다른 후보 없음' :
      '🎲 전술 재추첨  ·  ' + (state.freeRerolls ? '무료 ' + state.freeRerolls + '회 남음 / 이후 ⬢ ' : '⬢ ') + cfg.cost;
    dom.rerollInfo.textContent = '사용 가능 ⬢ ' + balance.toLocaleString() + '  ·  이번 판 수입 먼저 사용';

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
    while (picks.length < cfg.cards && fIdx < fallbacks.length) {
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
      state.runStats.credits += Math.round(35 * creditBonus());
    } else if (opt.category === 'fallback_hybrid') {
      healPlayer(25);
      state.runStats.credits += Math.round(20 * creditBonus());
    }
  }

  /**
   * 스타크 보급 상자 획득 → 자비스 룰렛 연출 & 오버차지 진화 최우선 지급
   */
  function openStarkCrateRoulette() {
    state.rouletteSettled = false;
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
    var bonusCredits = Math.round((45 + rewardCount * 20) * creditBonus());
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
    dom.rouletteStatus.textContent = 'J.A.R.V.I.S. 오버차지 모듈 매칭 분석 중';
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

    if (state.mode !== 'roulette' || state.rouletteSettled) return;
    state.rouletteSettled = true;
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
    if (state.mode !== 'roulette' || !state.rouletteSettled) return;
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
    if (state.mode === 'playing' && !state.victoryPending) {
      Audio.stopBgm();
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
    Audio.unlock();
    Audio.startBgm();
    dom.pauseModal.classList.add('hidden');
    state.mode = 'playing';
  }

  function openResultModal(isVictory) {
    if (state.mode === 'result') return;
    Audio.stopBgm();
    Audio.setBgmIntensity('normal');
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
    dom.resultCombo.textContent = '최고 콤보 ×' + state.runStats.maxCombo;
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

    // 미장착 무기의 지원 편대 피해와 환경 피해도 누락하지 않는다.
    Object.keys(state.runStats.weaponDamage).forEach(function (key) {
      if (getWeaponSlot(key)) return;
      var dmg = state.runStats.weaponDamage[key];
      var def = Data.WEAPONS[key];
      rows.push({
        name: def ? def.name : (key === 'cell' ? '에너지 셀' : '아크 폭탄'),
        label: def ? '지원 편대' : '전술', color: def ? def.color : '#ff904b', damage: dmg
      });
      maxDmg = Math.max(maxDmg, dmg);
      totalDmg += dmg;
    });

    rows.sort(function (a, b) {
      return b.damage - a.damage;
    });

    var html = '';
    for (var r = 0; r < rows.length; r++) {
      var item = rows[r];
      var widthPct = Math.round((item.damage / maxDmg) * 100);
      var sharePct = totalDmg > 0 ? Math.round((item.damage / totalDmg) * 100) : 0;
      var tag = item.label || (item.evolved ? '★ OVERCHARGE' : 'LV.' + item.level);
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
    if (state.mode !== 'result' || !state.victoryAchieved || state.endless) return;
    Audio.playUiClick();
    dom.resultModal.classList.add('hidden');
    updateBattleMusic();
    Audio.startBgm();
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
    Audio.stopBgm();
    Audio.setBgmIntensity('normal');
    previewSuit = saveData.selectedSuit;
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
  function cycleSuit(step) {
    if (state.mode !== 'lobby' || !dom.shopModal.classList.contains('hidden')) return;
    Audio.unlock();
    Audio.playUiClick();
    previewSuit = suitIds[(suitIds.indexOf(previewSuit) + step + suitIds.length) % suitIds.length];
    if (saveData.unlockedSuits.indexOf(previewSuit) >= 0) {
      saveData.selectedSuit = previewSuit;
      persistSaveData();
    }
    updateLobbyStatsUI();
  }

  function launchOrUnlock() {
    if (state.mode !== 'lobby') return;
    var suit = Data.SUITS[previewSuit];
    if (saveData.unlockedSuits.indexOf(suit.id) < 0) {
      if (saveData.credits < suit.cost) return;
      Audio.unlock();
      saveData.credits -= suit.cost;
      saveData.unlockedSuits.push(suit.id);
      saveData.selectedSuit = suit.id;
      persistSaveData();
      Audio.playEvolution();
      updateLobbyStatsUI();
      return;
    }
    startNewGame();
  }

  function suitSummary(suit) {
    var result = [];
    function add(label, amount) {
      if (amount) result.push(label + (amount > 0 ? ' +' : ' ') + Math.round(amount * 100) + '%');
    }
    add('폭발', suit.blast - 1);
    add('HP', suit.hp - 1);
    add('속도', suit.speed - 1);
    add('치명타', suit.crit);
    add('대시 쿨타임', suit.dash - 1);
    return result.join('  ·  ') || '균형 잡힌 화력과 기동성';
  }

  function updateLobbyStatsUI() {
    var s = Data.SUITS[previewSuit];
    var locked = saveData.unlockedSuits.indexOf(s.id) < 0;
    dom.suitName.textContent = s.name;
    dom.suitRole.textContent = s.role;
    dom.suitWeapon.textContent = Data.WEAPONS[s.weapon].name;
    dom.suitStats.textContent = suitSummary(s);
    dom.suitIndex.innerHTML = suitIds.map(function (id) {
      return '<i class="' + (id === previewSuit ? 'selected' : '') + '"></i>';
    }).join('');
    dom.btnStartGame.classList.toggle('locked', locked);
    dom.btnStartGame.disabled = locked && saveData.credits < s.cost;
    dom.startLabel.textContent = locked ? '슈트 해금  ⬢ ' + s.cost : '출격하기';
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

  function setText(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function skillMeter(button, value, ready, text) {
    var percent = Math.floor(value * 100);
    if (button.meter !== percent) {
      button.meter = percent;
      button.style.setProperty('--progress', percent + '%');
    }
    if (button.ready !== ready) {
      button.ready = ready;
      button.classList.toggle('ready', ready);
      button.setAttribute('aria-disabled', String(!ready));
    }
    setText(button.lastElementChild, text);
  }

  function updateHudNumbers() {
    var p = state.player;
    var xpPct = Math.min(100, Math.round((p.xp / Math.max(1, p.nextXp)) * 100));
    dom.xpBarFill.style.width = xpPct + '%';
    setText(dom.hudLevel, 'LV. ' + pad2(p.level));
    setText(dom.hudTimer, formatTime(state.time));
    setText(dom.hudHpText, 'HP ' + Math.ceil(p.hp) + ' / ' + p.maxHp);
    setText(dom.hudKills, state.runStats.kills.toLocaleString());
    setText(dom.hudRunCredits, '⬢ ' + state.runStats.credits.toLocaleString());
    var cd = p.dashCooldown;
    skillMeter(dom.dash, 1 - cd / p.dashMax, !cd, cd ? (Math.ceil(cd * 10) / 10).toFixed(1) + 's' : 'READY');
    var od = state.overdrive;
    var ratio = state.charge / Data.OVERDRIVE.maxCharge;
    skillMeter(dom.party, od ? od / Data.OVERDRIVE.duration : ratio, !od && ratio >= 1,
      od ? od.toFixed(1) + 's' : (ratio >= 1 ? 'READY' : Math.floor(ratio * 100) + '%'));
    dom.party.classList.toggle('active', od > 0);
    dom.combo.classList.toggle('hidden', state.combo < 2);
    dom.combo.classList.toggle('fever', !!state.fever);
    setText(dom.combo, (state.fever ? 'FEVER  ' : '') + 'COMBO ×' + state.combo);
    dom.combo.style.setProperty('--left', Math.max(0, state.comboTime / Data.COMBO.windowSec * 100) + '%');
    setText(dom.buff, state.buff > 0 ? '화력 증폭  ' + state.buff.toFixed(1) + 's' : '');
  }

  function updateBossHud() {
    var mainBoss = null;
    for (var i = 0; i < state.bosses.length; i++) {
      var b = state.bosses[i];
      if (b.active && !b.isMiniBoss) {
        mainBoss = b;
        if (b.id === 'sentinel') break;
      }
    }
    if (!mainBoss) {
      dom.bossHud.classList.add('hidden');
      return;
    }
    dom.bossHud.classList.remove('hidden');
    setText(dom.bossName, mainBoss.name + (mainBoss.phase === 2 ? ' · P2' : ''));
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
    }, Data.SCENE.toastSec * 1000);
  }

  function showWarningBanner(text, id) {
    var def = Data.BOSSES[id];
    dom.warningBanner.classList.toggle('rush-banner', !def);
    dom.warningBanner.classList.toggle('cut-in', !!def);
    dom.warningBanner.innerHTML = '<small>J.A.R.V.I.S. &nbsp; // &nbsp; ' +
      (def ? 'BOSS ALERT' : 'THREAT DETECTED') + '</small><strong>' + (def ? def.name : '스웜 러시') +
      '</strong><span>' + text + '</span>';
    dom.warningBanner.classList.remove('hidden');
    if (state.bannerTimer) {
      window.clearTimeout(state.bannerTimer);
    }
    state.bannerTimer = window.setTimeout(function () {
      dom.warningBanner.classList.add('hidden');
    }, Data.SCENE.cutInSec * 1000);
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
    [dom.btnLobbyMute, dom.btnHudMute].forEach(function (btn) {
      btn.classList.toggle('muted', Audio.isMuted());
      btn.setAttribute('aria-pressed', String(Audio.isMuted()));
    });
  }

  // 캔버스의 포인터 캡처와 별도의 경로로 처리한다. 키보드·보조기기 클릭도 지원한다.
  function bindSkill(button, action) {
    button.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      Audio.unlock();
      action();
    });
    button.addEventListener('click', function (ev) {
      if (ev.detail === 0) action();
    });
  }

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
    canvasEl.addEventListener('lostpointercapture', onPointerEnd);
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

      if (ev.repeat) {
        if (state.mode === 'playing') ev.preventDefault();
        return;
      }
      if (state.mode === 'lobby' && (ev.code === 'ArrowLeft' || ev.code === 'ArrowRight')) {
        cycleSuit(ev.code === 'ArrowRight' ? 1 : -1);
      }
      if (state.mode === 'playing') {
        if (ev.code === 'Space' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
          ev.preventDefault();
          dash();
        } else if (ev.code === 'KeyQ' || ev.code === 'KeyE') {
          ev.preventDefault();
          launchParty();
        }
      }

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
      lastMode = '';
    });

    // UI 버튼 이벤트
    dom.btnStartGame.addEventListener('click', launchOrUnlock);
    dom.prevSuit.addEventListener('click', function () { cycleSuit(-1); });
    dom.nextSuit.addEventListener('click', function () { cycleSuit(1); });
    dom.reroll.addEventListener('click', rerollCards);
    bindSkill(dom.dash, dash);
    bindSkill(dom.party, launchParty);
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

    // 정지 모달에서는 마지막 프레임을 재사용한다.
    if (state.mode === 'lobby') {
      Renderer.renderLobbyPreview(nowMs * 0.001, dt, previewSuit);
    } else {
      if (state.mode === 'playing') {
        var frozen = Math.min(state.hitStop, dt);
        state.hitStop -= frozen;
        dt -= frozen;
        if (dt > 0) updateGameplay(dt);
      } else dt = 0;
      if (state.mode === 'playing' || state.mode !== lastMode) Renderer.renderGame(state, dt);
    }
    lastMode = state.mode;
    window.requestAnimationFrame(mainLoop);
  }

  function cacheDomElements() {
    var ids = {
      prevSuit: 'suit-prev', nextSuit: 'suit-next', suitName: 'suit-name',
      suitRole: 'suit-role', suitWeapon: 'suit-weapon', suitStats: 'suit-stats',
      suitIndex: 'suit-index', startLabel: 'start-label', saveNotice: 'save-notice',
      dash: 'btn-dash', party: 'btn-overdrive', combo: 'hud-combo', buff: 'hud-buff',
      reroll: 'btn-reroll', rerollInfo: 'reroll-info',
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
      resultCombo: 'result-combo',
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
