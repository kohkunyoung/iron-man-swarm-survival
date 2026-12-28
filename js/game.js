/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/game.js — v6.0 종스크롤 게임 루프, 다층 보스, 난이도, 키자루·고죠 고유 이능 및 UI 컨트롤러
 */
window.IronGame = window.IronGame || {};

(function () {
  'use strict';

  var Progress = window.IronGame.Progression;
  var Tactics = window.IronGame.Tactics;
  var Data = null;
  var Audio = null;
  var Renderer = null;
  var abilities, combat;
  var Arsenal = window.IronGame.Arsenal;
  var Effects = window.IronGame.Effects;

  var saveData;
  var previewSuit;
  var saveBlocked = false;
  var suitIds;
  var diffIds;
  var hudTimer = 0;

  var dom = {};
  var keys = {};

  var state = {
    mode: 'lobby',
    time: 0,
    endless: false,
    victoryAchieved: false,
    nextEndlessBossTime: 28,
    spawnTimer: 0,
    pendingLevelUps: 0,
    currentCards: [],
    rouletteRewards: [],
    rouletteSpinTimer: null,
    toastTimer: null,
    bannerTimer: null,
    lowHpWarned: false,
    domainTimer: 0,
    chapter: 0,
    kizaruSwordTimer: 0,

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
      lean: 0,
      hp: 120,
      maxHp: 120,
      moveSpeed: 218,
      damageMult: 1,
      cooldownMult: 1,
      magnetRadius: 96,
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
      kizaruHaste: 0,
      hasHulkbuster: false,
      hulkbusterAuraRadius: 132,
      hulkbusterDps: 0,
      hulkbusterSlow: 1,
      hulkbusterTickTimer: 0,
      trail: [],
      trailTimer: 0
    },

    weapons: [],
    modules: [],

    barrierState: {
      active: false,
      evolved: false,
      weaponKey: 'barrier',
      count: 0,
      orbitRadius: 68,
      orbSize: 13,
      rotSpeed: 3.0,
      damage: 16,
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
      length: 640,
      width: 32,
      tickDamage: 42,
      burstDamage: 50,
      burstRadius: 62
    },

    runStats: {
      kills: 0,
      credits: 0,
      weaponDamage: {}
    },

    enemiesPool: [],
    bosses: [],
    projectilesPool: [],
    specialOrbs: [],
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
   * 1. 저장소(localStorage) 안전 입출력 (v1 · v2 완벽 하위 호환)
   * ========================================================================= */
  function safeNumber(value) {
    var n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function loadSaveData() {
    suitIds = Object.keys(Data.SUITS);
    diffIds = Object.keys(Data.DIFFICULTIES);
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
    if (!Object.prototype.hasOwnProperty.call(Data.MODES, saved.modeKey)) saveData.modeKey = 'campaign';
    function setting(key, fallback, min) {
      var raw = saved[key];
      return Number.isFinite(raw) ? Math.min(100, Math.max(min, Math.round(raw))) : fallback;
    }
    saveData.opacity = setting('opacity', 86, 20);
    saveData.music = setting('music', 70, 0);
    saveData.sfx = setting('sfx', 85, 0);
    Audio.levels(saveData.music, saveData.sfx);

    if (!saved.upgrades || typeof saved.upgrades !== 'object' || Array.isArray(saved.upgrades)) {
      saveData.upgrades = {};
    }
    Data.SHOP_UPGRADES.forEach(function (up) {
      saveData.upgrades[up.id] = Math.min(up.maxLevel, Math.floor(safeNumber(saved.upgrades[up.id])));
    });

    // 이전 버전의 배열·객체형 해금 목록은 현재 무료 명단으로 이관한다.
    saveData.unlockedSuits = suitIds.slice();
    if (saveData.unlockedSuits.indexOf(saved.selectedSuit) < 0) {
      saveData.selectedSuit = Data.DEFAULT_SUIT;
    }
    previewSuit = saveData.selectedSuit;

    Progress.load(saveData, safeNumber);
    if (diffIds.indexOf(saved.difficulty) < 0) {
      saveData.difficulty = Data.DEFAULT_DIFFICULTY;
    }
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
    if (dom.saveNotice) dom.saveNotice.classList.toggle('hidden', !saveBlocked);
  }

  function resetAllSaveData() {
    saveData.credits = saveData.bestTime = saveData.bestKills = 0;
    saveData.selectedSuit = previewSuit = Data.DEFAULT_SUIT;
    saveData.difficulty = Data.DEFAULT_DIFFICULTY;
    saveData.modeKey = 'campaign';
    saveData.unlockedSuits = suitIds.slice();
    Data.SHOP_UPGRADES.forEach(function (up) { saveData.upgrades[up.id] = 0; });
    saveData.records = {};
    saveData.achievements = [];
    Progress.load(saveData, safeNumber);
    saveBlocked = false;
    persistSaveData();
    updateLobbyStatsUI();
    renderShopUI();
  }

  /* =========================================================================
   * 2. 오브젝트 풀 초기화 및 할당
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

    state.clones = makePool(4);
    state.specialOrbs = [];
    for (i = 0; i < cfg.maxSpecialOrbs; i++) {
      state.specialOrbs.push({
        active: false,
        kind: 'gojo_blue',
        weaponKey: 'limitless',
        x: 0, y: 0, vx: 0, vy: 0,
        radius: 20, pullRadius: 110,
        damage: 20, knockback: 50,
        life: 0, maxLife: 1, age: 0, tickTimer: 0,
        nodes: new Float64Array(8), nodeCount: 0
      });
    }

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
        frontShield: 0,
        xpType: 'small',
        creditChance: 0.08,
        rareChance: 0.01,
        flashTimer: 0,
        slowTimer: 0,
        barrierHitTimer: 0,
        aiming: false,
        aimTimer: 0,
        aimMax: 0.85,
        lockBeeped: false,
        fireTimer: 1.5,
        aimAngle: 0,
        chargeWarn: 0,
        chargeActive: 0,
        chargeCooldown: 1.2,
        chargeAngle: 0
      });
    }

    state.projectilesPool = [];
    for (i = 0; i < cfg.maxProjectiles; i++) {
      state.projectilesPool.push({
        active: false,
        isEnemy: false,
        kind: 'repulsor',
        weaponKey: 'repulsor',
        x: 0, y: 0, prevX: 0, prevY: 0, tailX: 0, tailY: 0,
        vx: 0, vy: 0,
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
        spark: false,
        attractor: null,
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
        fillBloom: false,
        life: 0, maxLife: 0.32
      });
    }

    state.vfx.lightnings = [];
    var maxPoints = 16;
    for (i = 0; i < cfg.maxBolts; i++) {
      state.vfx.lightnings.push({
        active: false,
        points: new Float64Array(maxPoints * 4),
        pointCount: 0,
        alpha: 1,
        color: '#00E5FF',
        width: 3.2,
        style: 'electric',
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
      state.specialOrbs,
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
      if (!pool[i].active) return pool[i];
    }
    if (reclaimOldest && pool.length > 0) {
      for (var j = 0; j < pool.length; j++) {
        var cursor = pool.cursor || 0;
        pool.cursor = (cursor + 1) % pool.length;
        if (!pool[cursor].important) return pool[cursor];
      }
    }
    return null;
  }

  /* =========================================================================
   * 3. 게임 시작·초기화 및 캐릭터별 스탯 계산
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
    state.modeKey = saveData.modeKey;
    dom.warningBanner.classList.add('hidden');
    state.endless = state.modeKey === 'endless';
    state.victoryAchieved = false;
    state.encounter = 0;
    state.pendingChapter = null;
    state.nextBoss = state.modeKey === 'rush' ? 1 : Data.EVENTS[0].time;
    state.nextEndlessBossTime = 28;
    state.spawnTimer = 0;
    state.evoQueue = [];
    state.cores = [];
    state.links = [];
    state.flourishes = [];
    state.perkTimers = [0, 0, 0];
    state.dashPerk = state.rushGrowth = false;
    state.execution = state.gravity = state.graze = state.burstDamage = 0;
    state.dpsTime = 1;
    state.pendingLevelUps = 0;
    state.currentCards = [];
    state.lowHpWarned = false;
    state.domainTimer = 0;
    state.branch = '';
    state.branchPending = false;
    state.kit = Progress.kits[saveData.selectedSuit];
    syncEffects();
    state.talents = saveData.records[saveData.selectedSuit].points.slice();
    state.awakeDuration = Data.AWAKENING.duration + state.talents[2] * 2;
    state.awake = state.awakeCharge = state.perfectTime = 0;
    state.awakeUsed = false;
    state.chapter = state.warp = state.cutIn = 0;
    state.field = Tactics.field(Renderer.getViewport());
    state.scroll = state.formation = state.railCycle = 0;
    state.nextRail = state.endless ? 6 : Infinity;
    state.rails = [];
    state.ultTimer = 0;
    state.cloneCount = state.ultimateShots = 0;
    state.finisher = false;
    state.focusBoss = null;
    state.preferredPart = 0;
    state.flashMessage = '';
    state.flashTime = 0;
    state.kizaruSwordTimer = 0;

    state.camera.x = 0;
    state.camera.y = state.field.height / 2;
    state.camera.shakeTime = 0;
    state.camera.shakePower = 0;
    state.camera.shakeX = 0;
    state.camera.shakeY = 0;

    resetJoystick();

    state.suit = Data.SUITS[saveData.selectedSuit] || Data.SUITS[Data.DEFAULT_SUIT];
    state.diff = Data.DIFFICULTIES[saveData.difficulty] || Data.DIFFICULTIES[Data.DEFAULT_DIFFICULTY];

    var p = state.player;
    p.x = 0;
    p.y = state.field.height * 0.72;
    p.vx = 0;
    p.vy = 0;
    p.facingAngle = -Math.PI * 0.5;
    p.lean = 0;
    p.level = 1;
    p.xp = 0;
    p.nextXp = calcNextXp(1);
    p.invincibleTimer = 0;
    p.warpPose = p.fireFlashTimer = 0;
    p.kizaruHaste = 0;
    state.freeRerolls = Data.REROLL.free;
    state.charge = state.overdrive = state.combo = state.comboTime = state.buff = 0;
    state.fever = null;
    state.hitStop = state.burstLock = 0;
    state.nextBeacon = Data.FIELD.beacon.interval;
    state.nextCell = Data.FIELD.cell.firstSec;
    state.trailIndex = 0;
    state.victoryPending = false;
    state.barrierState.angle = 0;
    p.hulkbusterTickTimer = p.docking = p.dashTime = p.dashCooldown = 0;
    p.dashMax = Data.DASH.cooldown * state.suit.dash * (1 - state.talents[1] * 0.06);
    hudTimer = 0;
    p.trailTimer = 0;

    // 캐릭터 고유 시작 무기 장착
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
      bankedCredits: 0,
      bankedKills: 0,
      damageTaken: 0,
      dodges: 0,
      parts: 0,
      twins: 0,
      endlessBosses: 0,
      bossTimes: [],
      grazes: 0, passed: 0, hits: 0, peak: 0,
      maxCombo: 0,
      rerolls: 0,
      weaponDamage: {}
    };

    recomputePlayerStats(true);

    // 액티브 스킬 버튼 라벨 동기화 (아이언맨 / 키자루 / 고죠 사토루)
    if (dom.dashLabel) dom.dashLabel.textContent = state.suit.dashLabel || 'DASH';
    if (dom.overdriveLabel) dom.overdriveLabel.textContent = state.suit.overdriveLabel || 'OVERDRIVE';
    if (dom.hudDiffBadge) {
      dom.hudDiffBadge.textContent = state.diff.name;
      dom.hudDiffBadge.style.color = state.diff.badgeColor;
    }

    dom.party.firstElementChild.outerHTML = equipmentIcon(state.kit.ultimateIcon);
    dom.awaken.firstElementChild.outerHTML = equipmentIcon(state.kit.icon);
    dom.party.setAttribute('aria-label', state.suit.overdriveLabel + ' 궁극기 (Q 또는 E)');
    dom.awaken.setAttribute('aria-label', state.kit.awakening + ' 각성 (R)');
    dom.lobbyScreen.classList.add('hidden');
    dom.hudLayer.classList.remove('hidden', 'cinematic');
    dom.bossHud.classList.add('hidden');
    dom.warningBanner.classList.add('hidden');

    updateHudSlots();
    updateHudNumbers();

    var startKey = state.suit.archetype === 'kizaru' ? 'startKizaru' : (state.suit.archetype === 'gojo' ? 'startGojo' : 'start');
    showJarvisToast(startKey);
  }

  function getShopPerLevel(id) {
    for (var i = 0; i < Data.SHOP_UPGRADES.length; i++) {
      if (Data.SHOP_UPGRADES[i].id === id) return Data.SHOP_UPGRADES[i].perLevel;
    }
    return 0;
  }

  function getModuleLevel(modId) {
    for (var i = 0; i < state.modules.length; i++) {
      if (state.modules[i].id === modId) return state.modules[i].level;
    }
    return 0;
  }

  function getWeaponSlot(weaponId) {
    for (var i = 0; i < state.weapons.length; i++) {
      if (state.weapons[i].id === weaponId) return state.weapons[i];
    }
    return null;
  }

  function recomputePlayerStats(fullHeal) {
    var base = Data.PLAYER_BASE;
    var up = saveData.upgrades;
    var p = state.player;
    var prevMaxHp = p.maxHp || base.maxHp;

    var shopDmgPct = (up.damage || 0) * getShopPerLevel('damage');
    var shopHpAdd = (up.maxHp || 0) * getShopPerLevel('maxHp');
    var shopSpdPct = (up.moveSpeed || 0) * getShopPerLevel('moveSpeed');
    var shopMagPct = (up.magnet || 0) * getShopPerLevel('magnet');
    var shopCdRed = (up.cooldown || 0) * getShopPerLevel('cooldown');

    var modHpAdd = 0, modArmor = 0, modSpdPct = 0, modMagPct = 0;
    var modCdRed = 0, modDmgPct = 0, modCritAdd = 0, modXpPct = 0, modCreditPct = 0;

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
    p.cooldownMult = Math.max(base.minCooldownMult, 1 - shopCdRed - modCdRed - (suit.id === 'interceptor' ? 0.08 : 0));
    p.dashMax = Data.DASH.cooldown * suit.dash * (1 - state.talents[1] * 0.06);
    p.dashCooldown = Math.min(p.dashCooldown, p.dashMax);
    p.infinitySlow = suit.id === 'gojo' ? suit.infinitySlow - 0.08 * (state.weapons[0].level - 1) : 1;
    p.infinityRadius = 0;
    p.magnetRadius = base.magnetRadius * (1 + shopMagPct + modMagPct);
    p.critChance = Math.min(0.80, base.critChance + modCritAdd + suit.crit);
    p.critMult = base.critMult;
    p.armor = base.armor + modArmor;
    p.xpMult = base.xpMult * (1 + modXpPct);
    p.creditMult = base.creditMult * (1 + modCreditPct);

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
    if (suit.id === 'gojo') p.infinityRadius = (suit.infinityRadius + (barSlot ? 6 * barSlot.level : 0)) * (state.awake > 0 ? 1.5 : 1);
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
    if (barSlot) {
      var barrier = state.barrierState;
      if (suit.id === 'interceptor') barrier.count++;
      if (suit.id === 'kizaru') barrier.rotSpeed *= 1.35;

    }
  }

  /* =========================================================================
   * 4. 이펙트·파티클·데미지 숫자·에너지 코어 병합
   * ========================================================================= */
  function syncEffects() {
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    state.opacity = saveData.opacity / 100;
    state.showCutIns = saveData.cutIns && !reducedMotion;
    state.reducedEffects = saveData.reducedEffects || reducedMotion;
    if (state.reducedEffects) {
      state.camera.shakeTime = state.camera.shakePower = 0;
      state.camera.shakeX = state.camera.shakeY = 0;
    }
  }

  function triggerShake(duration, power) {
    if (state.reducedEffects) return;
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
    dtObj.maxLife = isCrit ? 0.65 : 0.48;
    dtObj.life = dtObj.maxLife;
    dtObj.alpha = 1;
  }

  function spawnShockwave(x, y, maxRadius, color, width, duration, fillBloom) {
    var sw = allocFromPool(state.vfx.shockwaves, true);
    if (!sw) return;
    sw.active = true;
    sw.x = x;
    sw.y = y;
    sw.radius = 10;
    sw.maxRadius = maxRadius;
    sw.color = color || '#00E5FF';
    sw.width = width || 3.5;
    sw.fillBloom = !!fillBloom;
    sw.maxLife = duration || 0.28;
    sw.life = sw.maxLife;
    sw.alpha = 0.95;
  }

  function spawnLightningVfx(points, color, width, isOrbital, strikeX, strikeY, style) {
    var bolt = allocFromPool(state.vfx.lightnings, true);
    if (!bolt) return;
    var coords = bolt.points;
    var n = 0;
    var isPhoton = style === 'photon';
    for (var i = 0; i < points.length; i++) {
      var cur = points[i];
      coords[n++] = cur.x;
      coords[n++] = cur.y;
      if (!isPhoton && style !== 'pull' && i < points.length - 1) {
        var nxt = points[i + 1];
        coords[n++] = (cur.x + nxt.x) * 0.5 + (Math.random() - 0.5) * 26;
        coords[n++] = (cur.y + nxt.y) * 0.5 + (Math.random() - 0.5) * 26;
      }
    }
    bolt.active = true;
    bolt.pointCount = n / 2;
    bolt.color = color || '#00E5FF';
    bolt.width = width || 3.4;
    bolt.style = style || 'electric';
    bolt.isOrbital = !!isOrbital;
    bolt.strikeX = strikeX || 0;
    bolt.strikeY = strikeY || 0;
    bolt.maxLife = isOrbital ? 0.25 : (isPhoton ? 0.14 : 0.18);
    bolt.life = bolt.maxLife;
    bolt.alpha = 1;
  }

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
          if (found.length >= rule.count * 4) break;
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
    slot.age = 0;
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
    slot.age = 0;
    slot.important = isImportant;
  }

  /* =========================================================================
   * 5. 스폰 시스템 (상향된 웨이브 + 난이도 배율 + 다층 보스 4구간)
   * ========================================================================= */
  function getCurrentWave() {
    var t = state.time;
    var waves = Data.WAVES;
    for (var i = 0; i < waves.length; i++) {
      if (t >= waves[i].start && t < waves[i].end) {
        return waves[i];
      }
    }
    var overMin = Math.max(0, (state.time - Data.META.targetSurvivalSec) / 60);
    return {
      spawnInterval: Math.max(1.15, 1.5 - overMin * 0.03),
      batchSize: Math.min(11, 8 + Math.floor(overMin)),
      hpMult: 4.5 * Math.pow(1.38, overMin),
      speedMult: Math.min(1.55, 1.26 + overMin * 0.05),
      weights: { drone: 14, spider: 20, heavy: 18, turret: 14, rusher: 14, shielder: 10, sniper: 10 }
    };
  }

  function rollWeightedKey(weights) {
    var total = 0, k;
    for (k in weights) {
      if (Object.prototype.hasOwnProperty.call(weights, k)) total += weights[k];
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

  function spawnFormation(wave, amount, type) {
    var turn = state.formation++;
    var speed = (94 + 9 * (turn % 3)) * wave.speedMult * state.diff.enemySpeedMult;
    for (var i = 0; i < amount; i++) {
      var pos = Tactics.position(state.chapter, turn, i, amount);
      var kind = type || (turn === 0 ? 'drone' : rollWeightedKey(wave.weights));
      var enemy = spawnEnemy(kind, pos.x, pos.y, wave.hpMult, speed);
      if (!enemy) return;
      if (i === 0 && turn > 1 && turn % 4 === 2 && state.chapter > 0) {
        enemy.elite = ['shield', 'warp', 'split'][(state.chapter + (turn - 2) / 4) % 3];
        enemy.hp = enemy.maxHp = enemy.hp * 2;
        enemy.guard = enemy.elite === 'shield' ? 3 : 0;
        enemy.xpType = 'medium';
      }
      enemy.phase = pos.phase;
      enemy.sway = pos.sway;
      enemy.age = 0;
      enemy.canShoot = i % 2 === turn % 2 || kind === 'heavy' || kind === 'shielder';
      enemy.fireTimer = state.chapter === 0 ? (i % 3) * 0.13 + 0.12 : (i % 3) * 0.15;
    }
  }

  function spawnEnemy(typeId, x, y, hpMult, speed) {
    var en = allocFromPool(state.enemiesPool, false);
    if (!en) return null;
    var def = Data.ENEMIES[typeId] || Data.ENEMIES.drone;
    var diff = state.diff;
    en.elite = ''; en.guard = 0; en.warpTarget = null; en.warped = false;
    en.active = true;
    en.type = def.id;
    en.x = x;
    en.y = y;
    en.vx = 0;
    en.vy = 0;
    en.angle = Math.PI / 2;
    en.maxHp = Math.round(def.hp * (hpMult || 1) * diff.enemyHpMult);
    en.hp = en.maxHp;
    en.speed = speed;
    en.damage = Math.round(def.damage * diff.enemyDmgMult);
    en.radius = def.radius;
    en.knockbackResist = def.knockbackResist || 0;
    en.frontShield = def.frontShieldReduction || 0;
    en.xpType = def.xpType;
    en.creditChance = def.creditChance;
    en.rareChance = def.rareChance;
    en.flashTimer = 0;
    en.slowTimer = 0;
    en.barrierHitTimer = 0;
    en.aiming = false;
    en.aimTimer = 0;
    en.aimMax = def.aimDuration || 0.85;
    en.lockBeeped = false;
    en.aimAngle = 0;
    en.chargeWarn = 0;
    en.chargeActive = 0;
    en.stun = 0;
    en.chargeCooldown = 0;
    en.chargeAngle = 0;
    return en;
  }

  function spawnBoss(bossId, endlessScale, wing) {
    var def = Data.BOSSES[bossId];
    if (!def) return null;
    var scale = (endlessScale || 1) * state.diff.bossHpMult;

    var boss = allocFromPool(state.bosses, false);
    if (!boss) return null;

    var totalLayers = Math.max(1, def.layers || 1);
    var totalHp = Math.round(def.hp * scale);
    var layerMaxHp = Math.max(1, Math.round(totalHp / totalLayers));

    boss.laserAngles.length = 0;
    Object.assign(boss, {
      active: true,
      id: def.id,
      name: def.name,
      isMiniBoss: !!def.isMiniBoss,
      x: (wing || 0) * 91,
      y: -96,
      wing: wing || 0,
      span: def.id === 'commander' || wing ? 38 : def.id === 'lance' ? 52 : 75,
      nextText: 0,
      flightTime: 0,
      entering: true,
      vx: 0,
      vy: 0,
      angle: Math.PI / 2,
      spawnedAt: state.time,
      parts: Tactics.parts.map(function (part) { return Math.round(part.portion * layerMaxHp * totalLayers); }),
      targetPart: state.preferredPart,
      totalLayers: totalLayers,
      layerIndex: 0,
      layerMaxHp: layerMaxHp,
      layerHp: layerMaxHp,
      maxHp: layerMaxHp * totalLayers,
      hp: layerMaxHp * totalLayers,
      speed: def.speed * state.diff.enemySpeedMult,
      damage: Math.round(def.damage * state.diff.enemyDmgMult * Math.sqrt(endlessScale || 1)),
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
      gravityActive: false,
      cross: false,
      chargeTimer: 0,
      laserLength: def.laserLength || 680,
      laserWidth: def.laserWidth || 26,
      laserHitCooldown: 0,
      dashDirX: 0,
      dashDirY: 0,
      dropsCrate: !!def.dropsCrate,
      triggersVictory: !!def.triggersVictory && !state.victoryAchieved && !state.endless,
      creditReward: def.creditReward || 50,
      coreCount: def.coreCount || 8,
      def: def
    });
    updateBossHud();
    return boss;
  }

  function updateWaveAndEvents(dt) {
    var events = Data.EVENTS;
    var rush = state.modeKey === 'rush' && !state.endless;
    if (!hasMajorBoss()) {
      if (state.endless && state.time >= state.nextEndlessBossTime) {
        var index = state.encounter++ % events.length;
        var loop = Math.floor((state.encounter - 1) / events.length);
        var ev = events[index];
        if (state.victoryAchieved || loop) {
          shiftRift();
          ev = events[10 + index % 7];
        } else enterChapter(ev.chapter);
        triggerTimelineEvent(ev, 1 + loop * 0.46);
        state.nextEndlessBossTime = Math.max(state.time + 5, state.nextEndlessBossTime + (state.victoryAchieved ? 60 : 38));
      } else if (!state.endless && state.time >= state.nextBoss && state.encounter < events.length) {
        triggerTimelineEvent(events[state.encounter++], rush ? 0.55 : 1);
        state.nextBoss = Infinity;
      }
    }
    if (state.domainTimer > 0 || rush) return;
    var wave = getCurrentWave();
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      var bossFight = hasMajorBoss();
      var interval = wave.spawnInterval * (bossFight ? 2.15 : 1);
      state.spawnTimer += interval / state.diff.spawnRateMult;
      var amount = bossFight ? 3 : wave.batchSize;
      spawnFormation(wave, amount);
    }
  }

  function hasMajorBoss() {
    return state.bosses.some(function (boss) { return boss.active && !boss.isMiniBoss; });
  }

  function triggerTimelineEvent(ev, scale) {
    Audio.playWarning();
    showWarningBanner('격파 시 ' + Data.BOSSES[ev.bossId].core + ' 흡수', ev.bossId);
    for (var c = 0; c < ev.count; c++) {
      spawnBoss(ev.bossId, scale, ev.count === 1 ? 0 : (c ? 1 : -1));
    }
    if (state.modeKey !== 'rush' || state.endless) spawnFormation(getCurrentWave(), ev.escortCount, 'drone');
    state.spawnTimer = 4;
  }

  /* =========================================================================
   * 6. 무기 자동 발사 · 키자루 광속 레이저/곡옥 · 고죠 창/혁/허식 자
   * ========================================================================= */
  function inPlay(target) {
    return target.active && !target.entering && target.y >= Data.FLIGHT.targetY && target.y < state.field.height &&
      Math.abs(target.x) < state.field.width * 0.5 + target.radius;
  }

  // 주무기 사선은 위쪽으로 제한한다. 연쇄 공격은 최초 명중 위치에서 주변으로 퍼진다.
  function forwardTarget(x, y, excluded) {
    var best = null, score = Infinity;
    function consider(target) {
      if (!inPlay(target) || target.y > y - 8 || (excluded && excluded.indexOf(target) !== -1)) return;
      var ahead = y - target.y, cross = Math.abs(target.x - x);
      if (cross > 34 + ahead * 1.3) return;
      var cost = ahead + cross * 1.8;
      if (target.def) cost *= 0.62;
      if (cost < score) { best = target; score = cost; }
    }
    state.bosses.forEach(consider);
    state.enemiesPool.forEach(consider);
    return best;
  }

  function findNearestTarget(fromX, fromY, maxRange, excludeSet) {
    var best = null;
    var bestD2 = maxRange ? maxRange * maxRange : Infinity;
    var i, t, dx, dy, d2;

    for (i = 0; i < state.bosses.length; i++) {
      t = state.bosses[i];
      if (!inPlay(t) || (excludeSet && excludeSet.indexOf(t) !== -1)) continue;
      dx = t.x - fromX; dy = t.y - fromY;
      d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = t; }
    }

    for (i = 0; i < state.enemiesPool.length; i++) {
      t = state.enemiesPool[i];
      if (!inPlay(t) || (excludeSet && excludeSet.indexOf(t) !== -1)) continue;
      dx = t.x - fromX; dy = t.y - fromY;
      d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = t; }
    }
    return best;
  }

  function updateWeapons(dt) {
    var p = state.player;
    if (p.warpPose > 0) p.warpPose -= dt;
    if (p.fireFlashTimer > 0) p.fireFlashTimer -= dt;
    if (p.kizaruHaste > 0) p.kizaruHaste = Math.max(0, p.kizaruHaste - dt);
    if (state.suit.id === 'kizaru') updateLight(dt);

    for (var i = 0; i < state.weapons.length; i++) {
      var slot = state.weapons[i];
      if (slot.id === 'barrier') continue;

      slot.timer -= dt;
      if (slot.timer <= 0) {
        var fired = fireWeaponSlot(slot);
        if (!fired) slot.timer = 0.10;
      }
    }

    if (state.barrierState.active) updateBarrierWeapon(dt);
    if (state.unibeamState.active) updateUnibeamActive(dt);
    if (p.hasHulkbuster) updateHulkbusterAura(dt);
    updateSpecialOrbs(dt);
  }

  function supportShots(main, damage) {
    var p = state.player;
    var used = [main];
    for (var i = 0; i < 2; i++) {
      var other = forwardTarget(p.x, p.y, used);
      if (!other) break;
      used.push(other);
      spawnPlayerProjectile('repulsor', 'repulsor', p.x, p.y, Math.atan2(other.y - p.y, other.x - p.x),
        680, damage, 2, 0, 0, 6, 35);
    }
  }

  function fireWeaponSlot(slot) {
    var p = state.player;
    var hasteMult = (state.fever ? state.fever.speed : 1) * (p.kizaruHaste > 0 ? Data.DASH.kizaruHasteMult : 1);
    var cdMult = p.cooldownMult / hasteMult;
    var suit = state.suit.id;
    if (state.awake && (suit === 'gojo' || suit === 'interceptor')) cdMult *= 0.5;

    // 1) 리펄서 빔 / 오버차지 유니빔
    if (slot.id === 'repulsor') {
      if (slot.evolved) {
        var uStats = Data.EVOLUTIONS.unibeam.stats;
        var uTarget = nearestBoss(p.x, p.y) || forwardTarget(p.x, p.y);
        if (!uTarget) return false;
        slot.timer = uStats.cooldown * cdMult;
        startUnibeam(uTarget, uStats);
        if (state.branch === 'lock') supportShots(uTarget, uStats.tickDamage * 2);
        return true;
      }
      var rLv = Data.WEAPONS.repulsor.levels[slot.level - 1];
      var rTarget = projectileTarget(p.x, p.y, 830);
      if (!rTarget && suit !== 'interceptor') return false;
      slot.timer = rLv.cooldown * cdMult;
      if (state.branch === 'lock' && rTarget) supportShots(rTarget, rLv.damage);
      var roots = [rTarget];
      for (var c = 0; c < rLv.count; c++) {
        var side = c % 2 === 0 ? -1 : 1;
        var hand = Tactics.muzzle(p, suit, side);
        var muzzleX = hand.x, muzzleY = hand.y;
        var mark = rTarget;
        if (suit === 'interceptor' && c > 0 && slot.level >= 2) {
          var next = forwardTarget(p.x, p.y, roots);
          if (next) { roots.push(next); mark = next; }
        }
        // 선행 조준은 적의 하강과 좌우 이동을 모두 고려한다.
        var aimAngle = -Math.PI / 2;
        if (mark) {
          var lead = state.domainTimer || !mark.speed || mark.def || mark.aiming ? 0 :
            Math.max(0, (muzzleY - mark.y) / (rLv.speed + mark.speed));
          var aimX = lead ? mark.x + Math.cos(mark.angle) * mark.speed * lead : mark.x;
          var aimY = mark.y + (mark.speed || 0) * lead;
          aimAngle = Math.atan2(Math.min(-4, aimY - muzzleY), aimX - muzzleX);
        } else if (c >= 2) aimAngle += side * 0.13;
        spawnPlayerProjectile('repulsor', 'repulsor', muzzleX, muzzleY, aimAngle, rLv.speed, rLv.damage,
          rLv.pierce, 0, 0, rLv.size, rLv.knockback);
      }
      p.fireFlashTimer = 0.09;
      Audio.playRepulsor();
      return true;
    }

    // 2) 마이크로 미사일 / 스웜 발키리 미사일
    if (slot.id === 'missile') {
      var isValkyrie = slot.evolved;
      var mStats = isValkyrie ? Data.EVOLUTIONS.valkyrie_missile.stats : Data.WEAPONS.missile.levels[slot.level - 1];
      var mTarget = projectileTarget(p.x, p.y, 720);
      if (!mTarget) return false;

      slot.timer = mStats.cooldown * cdMult;
      var centerAng = Math.atan2(mTarget.y - p.y, mTarget.x - p.x);
      for (var m = 0; m < mStats.count; m++) {
        var fan = (m - (mStats.count - 1) * 0.5) * 0.24;
        spawnPlayerProjectile(
          suit === 'kizaru' ? 'yasakani' : suit === 'gojo' ? 'redOrb' : isValkyrie ? 'valkyrie' : 'missile',
          'missile',
          p.x, p.y,
          centerAng + fan,
          mStats.speed * (suit === 'kizaru' ? 1.45 : 1), mStats.damage, 1,
          mStats.splashRadius, mStats.turnRate * (suit === 'interceptor' ? 1.5 : 1), 9, mStats.knockback
        );
      }
      Audio.playMissile();
      return true;
    }

    // 3) 스마트 레이저 / 오비탈 스톰 레이저
    if (slot.id === 'laser') {
      if (suit === 'gojo') {
        var small = Data.WEAPONS.laser.levels[slot.level - 1];
        var aims = [];
        for (var n = 0; n < small.beams + (slot.evolved ? 1 : 0); n++) {
          var aim = findNearestTarget(p.x, p.y, small.range + 130, aims);
          if (!aim) break;
          aims.push(aim);
          shootPurple(aim, 'laser', slot.evolved ? 0.73 : 0.46, small.damage * (slot.evolved ? 1 : 0.75));
        }
        if (!aims.length) return false;
        slot.timer = small.cooldown * cdMult;
        Audio.playLaser(false);
        return true;
      }
      if (slot.evolved) return fireOrbitalStormLaser(slot, cdMult);
      var lLv = Data.WEAPONS.laser.levels[slot.level - 1];
      var usedRoots = [];
      var firedAny = false;
      for (var b = 0; b < lLv.beams + (suit === 'interceptor' ? 1 : 0); b++) {
        var first = findNearestTarget(p.x, p.y, lLv.range, usedRoots);
        if (!first) break;
        usedRoots.push(first);
        firedAny = true;

        var chainTargets = [first];
        var curr = first;
        for (var ch = 1; ch < lLv.chains + (suit === 'kizaru' ? 2 : 0); ch++) {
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
          applyWeaponDamage(tgt, lLv.damage * falloff, lLv.knockback, Math.atan2(tgt.y - p.y, tgt.x - p.x), 'laser');
        }
        spawnLightningVfx(pts, '#FFE600', 3.4, false, 0, 0, 'electric');
      }
      if (!firedAny) return false;
      slot.timer = lLv.cooldown * cdMult;
      Audio.playLaser(false);
      return true;
    }

    // 4) EMP 쇼크웨이브 / 헐크버스터 오버드라이브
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

    if (slot.id === 'pika_laser') return fireLight(slot, cdMult);
    if (slot.id === 'limitless') return fireGravity(slot, cdMult);
    return false;
  }

  function fireLight(slot, cd) {
    var lv = Data.WEAPONS.pika_laser.levels[slot.level - 1];
    var p = state.player, used = [];
    var hand = Tactics.muzzle(p, 'kizaru', 1);
    var first = forwardTarget(hand.x, hand.y);
    if (!first) return false;
    slot.timer = (slot.evolved ? Data.EVOLUTIONS.light_sword.stats.cooldown : lv.cooldown) * cd;
    p.fireFlashTimer = 0.11;
    var base = Math.atan2(first.y - hand.y, first.x - hand.x);
    for (var i = 0; i < lv.beams; i++) {
      var t = forwardTarget(hand.x, hand.y, used);
      var repeat = !t;
      if (!t) t = forwardTarget(hand.x, hand.y);
      if (!t) break;
      used.push(t);
      var x = t.x, y = t.y, a = Math.atan2(y - hand.y, x - hand.x);
      var ex = x, ey = y;
      if (slot.level > 1) {
        var length = state.branch === 'pierce' ? 1024 : Math.hypot(x - hand.x, y - hand.y) + 95;
        ex = hand.x + Math.cos(a) * length;
        ey = hand.y + Math.sin(a) * length;
        var line = collectLineTargets(hand.x, hand.y, ex, ey, 6);
        for (var j = 0; j < line.length; j++) {
          if (line[j] !== t) applyWeaponDamage(line[j], lv.damage * (state.branch === 'pierce' ? 1 : 0.5), 20, a, 'pika_laser');
        }
      }
      if (!repeat) spawnLightningVfx([hand, { x: ex, y: ey }], '#ffcf35', 2.5, false, 0, 0, 'photon');
      if (slot.level === 1) applyWeaponDamage(t, lv.damage, lv.knockback, a, 'pika_laser');
      else {
        if (!repeat) spawnShockwave(x, y, lv.blastRadius, '#ffe94d', 2.6, 0.18, true);
        damageArea(x, y, lv.blastRadius * state.suit.blast, lv.damage, 22, 'pika_laser');
      }
      if (slot.level >= 3) {
        var bounce = findNearestTarget(x, y, 155, [t]);
        if (bounce) {
          if (!repeat) spawnLightningVfx([{ x: x, y: y }, { x: bounce.x, y: bounce.y }], '#ffefa2', 2, false, 0, 0, 'photon');
          if (slot.level === 5) {
            if (!repeat) spawnShockwave(bounce.x, bounce.y, 45, '#ffbc41', 2, 0.17, false);
            damageArea(bounce.x, bounce.y, 45, lv.damage * 0.42, 10, 'pika_laser');
          } else applyWeaponDamage(bounce, lv.damage * 0.55, 20, a, 'pika_laser');
        }
      }
    }
    if (state.branch === 'fan') {
      for (var f = 0; f < 6; f++) {
        spawnPlayerProjectile('yasakani', 'pika_laser', p.x, p.y, base + (f - 2.5) * 0.42, 530, lv.damage * 0.52, 1, 30, 9, 5, 14);
      }
    }
    for (var c = 0; c < state.cloneCount; c++) {
      var clone = state.clones[c];
      var target = forwardTarget(clone.x, clone.y);
      if (target) hitLine(clone.x, clone.y, target.x, target.y, 12, lv.damage, '#ffeda6', 'pika_laser');
    }
    Audio.playKizaruLaser();
    return true;
  }

  function updateLight(dt) {
    var p = state.player;
    var slot = state.weapons[0];
    state.cloneCount = (state.branch === 'clone' ? 1 : 0) + (p.kizaruHaste && slot.level >= 4 ? 1 : 0) + (state.awake ? 2 : 0);
    for (var i = 0; i < state.cloneCount; i++) {
      var a = state.time * 2 + Math.PI * 2 * i / state.cloneCount;
      state.clones[i].x = p.x + Math.cos(a) * 61;
      state.clones[i].y = p.y + Math.sin(a) * 61;
    }
    state.kizaruSwordTimer -= dt;
    if (slot.evolved && state.kizaruSwordTimer <= 0) {
      var cfg = Data.EVOLUTIONS.light_sword.stats;
      state.kizaruSwordTimer = cfg.interval;
      damageArea(p.x, p.y, cfg.radius, cfg.damage, 62, 'pika_laser');
      spawnShockwave(p.x, p.y, cfg.radius, '#ffe34b', 2.3, 0.15, false);
    }
  }

  // 각 창이 자신의 위치와 충돌 시간을 가지고 혁을 예약한다. 쿨타임과 투사체의 비행 시간은 독립적이다.
  function placeBlue(target, lv, stage) {
    var orb = allocFromPool(state.specialOrbs, true);
    if (!orb) return;
    orb.active = true;
    orb.kind = 'gojo_blue';
    spawnLightningVfx([Tactics.muzzle(state.player, 'gojo', -1),
      { x: target.x, y: target.y }], '#51dfff', 2, false, 0, 0, 'pull');
    orb.x = target.x; orb.y = target.y;
    orb.vx = orb.vy = orb.age = 0;
    orb.radius = 22;
    orb.pullRadius = lv.pullRadius * state.suit.blast * (state.branch === 'pull' ? 1.4 : 1);
    orb.damage = lv.blueDamage;
    orb.life = orb.maxLife = lv.duration;
    orb.tickTimer = 0.04;
    orb.stage = stage;
    orb.redDelay = stage >= 2 ? 0.43 : Infinity;
    orb.redRadius = lv.redRadius * state.suit.blast;
    orb.redDamage = lv.redDamage * (state.branch === 'burst' ? 1.6 : 1);
  }

  function releaseRed(blue) {
    var p = state.player, life = 0.26;
    blue.redDelay = Infinity;
    var red = allocFromPool(state.specialOrbs, false);
    if (!red) return;
    red.active = true;
    red.kind = 'gojo_red';
    p.fireFlashTimer = 0.12;
    var hand = Tactics.muzzle(p, 'gojo', 1);
    red.x = hand.x; red.y = hand.y;
    red.destX = blue.x; red.destY = blue.y;
    red.vx = (blue.x - red.x) / life; red.vy = (blue.y - red.y) / life;
    red.radius = 13;
    red.pullRadius = blue.redRadius;
    red.damage = blue.redDamage;
    red.stage = blue.stage;
    red.knockback = 120;
    red.life = red.maxLife = life;
    red.age = 0;
    Audio.playGojoRed();
  }

  function fireGravity(slot, cd) {
    var p = state.player, lv = Data.WEAPONS.limitless.levels[slot.level - 1];
    var first = forwardTarget(p.x, p.y);
    if (!first) return false;
    if (slot.evolved) {
      var stats = Data.EVOLUTIONS.hollow_purple.stats;
      slot.timer = stats.cooldown * cd;
      first = nearestBoss(p.x, p.y) || first;
      // 자로 진화한 뒤에도 창·혁이 적을 묶어 관통 경로를 만든다.
      placeBlue(first, lv, 5);
      shootPurple(first, 'limitless', state.branch === 'void' ? 1.35 : 1, stats.tickDamage);
      if (state.branch === 'pull') {
        var second = forwardTarget(p.x, p.y, [first]);
        if (second) placeBlue(second, lv, 1);
      }
      if (state.branch === 'burst') {
        spawnShockwave(first.x, first.y, lv.redRadius, '#ff497e', 3, 0.24, true);
        damageArea(first.x, first.y, lv.redRadius, lv.redDamage * 1.6, 70, 'limitless');
      }
      return true;
    }
    slot.timer = lv.cooldown * cd;
    p.fireFlashTimer = 0.14;
    var used = [];
    for (var i = 0; i < lv.count; i++) {
      var target = forwardTarget(p.x, p.y, used) || first;
      used.push(target);
      placeBlue(target, lv, slot.level);
    }
    Audio.playGojoBlue();
    return true;
  }

  function shootPurple(target, key, scale, damage, origin) {
    var stats = Data.EVOLUTIONS.hollow_purple.stats;
    var p = origin || state.player;
    var a = target ? Math.atan2(target.y - p.y, target.x - p.x) : -Math.PI / 2;
    var orb = allocFromPool(state.specialOrbs, key === 'domain');
    if (!orb) return;
    var speed = key === 'domain' ? 610 : scale < 1 ? 485 : stats.orbSpeed;
    orb.active = true;
    orb.kind = 'hollow_purple';
    orb.weaponKey = key;
    orb.x = p.x; orb.y = p.y;
    orb.vx = Math.cos(a) * speed;
    orb.vy = Math.sin(a) * speed;
    orb.radius = stats.orbRadius * scale * Math.sqrt(state.suit.blast);
    orb.pullRadius = stats.pullRadius * scale;
    orb.damage = damage;
    orb.knockback = stats.knockback;
    orb.life = orb.maxLife = scale < 1 ? 1.12 : stats.life;
    orb.age = orb.tickTimer = 0;
    if (scale >= 1) {
      state.player.fireFlashTimer = 0.25;
      spawnShockwave(orb.x, orb.y, 95, '#B54CFF', 4.5, 0.28, true);
      triggerShake(0.14, 3);
      Audio.playHollowPurple();
    }
  }

  function updateSpecialOrbs(dt) {
    var i, ei, bi, orb, en, boss, dx, dy, d2, dist;

    for (i = 0; i < state.specialOrbs.length; i++) {
      orb = state.specialOrbs[i];
      if (!orb.active) continue;

      orb.life -= dt;
      orb.age += dt;
      if (orb.life <= 0) {
        if (orb.kind === 'gojo_red') detonateRedOrb(orb);
        orb.active = false;
        continue;
      }

      if (orb.kind === 'yata_mirror') continue;

      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      // 1) 술식순전 창(Blue): 주변 적들을 중심부로 강제 흡입 + 다단 압축 타격!
      if (orb.kind === 'gojo_blue') {
        orb.redDelay -= dt;
        if (orb.redDelay <= 0) releaseRed(orb);
        var pullR2 = orb.pullRadius * orb.pullRadius;
        for (ei = 0; ei < state.enemiesPool.length; ei++) {
          en = state.enemiesPool[ei];
          if (!en.active) continue;
          dx = orb.x - en.x; dy = orb.y - en.y;
          d2 = dx * dx + dy * dy;
          if (!state.domainTimer && d2 > 4 && d2 <= pullR2) {
            dist = Math.sqrt(d2);
            var pullForce = (1 - dist / orb.pullRadius) * 240 * (1 - en.knockbackResist * 0.6);
            en.x += (dx / dist) * pullForce * dt;
            en.y += (dy / dist) * pullForce * dt;
          }
        }
        orb.tickTimer -= dt;
        if (orb.tickTimer <= 0) {
          orb.tickTimer = 0.24;
          damageArea(orb.x, orb.y, orb.pullRadius * 0.72, orb.damage, -25, 'limitless');
        }
      }

      // 혁은 중간에 있는 적에 막히지 않고 예약된 창의 중심에서만 폭발한다.
      else if (orb.kind === 'hollow_purple') {
        var eraseR2 = Math.pow(orb.radius + 14, 2);
        for (var pi = 0; pi < state.projectilesPool.length; pi++) {
          var pr = state.projectilesPool[pi];
          if (!pr.active || !pr.isEnemy || pr.frozenHit) continue;
          dx = pr.x - orb.x; dy = pr.y - orb.y;
          if (dx * dx + dy * dy <= eraseR2) {
            eraseBullet(pr);
            spawnParticles(pr.x, pr.y, 2, '#E879F9', 90, 2.5);
          }
        }

        // 주변 적 미세 흡입
        var pPull2 = orb.pullRadius * orb.pullRadius;
        for (ei = 0; ei < state.enemiesPool.length; ei++) {
          en = state.enemiesPool[ei];
          if (!en.active) continue;
          dx = orb.x - en.x; dy = orb.y - en.y;
          d2 = dx * dx + dy * dy;
          if (!state.domainTimer && d2 > 9 && d2 <= pPull2) {
            dist = Math.sqrt(d2);
            en.x += (dx / dist) * 145 * (1 - en.knockbackResist * 0.7) * dt;
            en.y += (dy / dist) * 145 * (1 - en.knockbackResist * 0.7) * dt;
          }
        }

        orb.tickTimer -= dt;
        if (orb.tickTimer <= 0) {
          orb.tickTimer = Data.EVOLUTIONS.hollow_purple.stats.tickInterval;
          crater(orb.x, orb.y, orb.radius * 0.85);
          damageArea(orb.x, orb.y, orb.radius * 1.12, orb.damage, orb.knockback, orb.weaponKey);
        }
      }
    }
  }

  function detonateRedOrb(orb) {
    orb.x = orb.destX; orb.y = orb.destY;
    hitStop(true);
    crater(orb.x, orb.y, orb.pullRadius * 0.72);
    spawnShockwave(orb.x, orb.y, orb.pullRadius, '#FF2E63', 4.8, 0.28, true);
    spawnParticles(orb.x, orb.y, 16, '#FDA4AF', 230, 3.8);
    clearShots(orb.x, orb.y, orb.pullRadius);
    damageArea(orb.x, orb.y, orb.pullRadius, orb.damage, orb.knockback, 'limitless');
    if (orb.stage >= 4) {
      spawnShockwave(orb.x, orb.y, orb.pullRadius * 0.7, '#c275ff', 4, 0.42, true);
      damageArea(orb.x, orb.y, orb.pullRadius * 0.7, orb.damage * 0.5, 20, 'limitless');
    }
    if (orb.stage === 5 || state.branch === 'void') {
      shootPurple(findNearestTarget(orb.x, orb.y, 520), 'limitless', state.branch === 'void' ? 0.65 : 0.42, orb.damage * 0.38, orb);
    }
    Audio.playExplosion(false);
  }

  function spawnPlayerProjectile(kind, weaponKey, x, y, angle, speed, damage, pierce, splashRadius, turnRate, radius, knockback) {
    // 아군 연사로 적의 경고 탄환이 덮어써지지 않게 한다.
    var pr = allocFromPool(state.projectilesPool, false);
    if (!pr) return;
    pr.active = true;
    pr.isEnemy = false;
    pr.energy = null;
    if (weaponKey === 'repulsor') {
      if (state.suit.id === 'kizaru') { kind = 'yasakani'; speed *= 1.35; }
      if (state.branch === 'rail') pierce += 3;
    }
    pr.kind = kind;
    pr.weaponKey = weaponKey;
    pr.x = pr.prevX = pr.tailX = x;
    pr.y = pr.prevY = pr.tailY = y;
    pr.angle = angle;
    pr.speed = speed;
    pr.vx = Math.cos(angle) * speed;
    pr.vy = Math.sin(angle) * speed;
    pr.damage = damage;
    pr.pierce = pierce || 1;
    pr.splashRadius = (splashRadius || 0) * state.suit.blast;
    pr.turnRate = turnRate || 0;
    pr.straightTime = 0;
    pr.radius = radius || 7;
    pr.knockback = knockback || 45;
    pr.life = splashRadius > 0 ? 2.4 : 1.5;
    pr.lastHitEnemy = null;
    pr.lock = null;
    return pr;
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

    for (var s = 0; s < uStats.subBolts; s++) {
      var off = (s - (uStats.subBolts - 1) * 0.5) * 0.22;
      spawnPlayerProjectile('repulsor', 'repulsor', p.x, p.y, ang + off, 710, uStats.subBoltDamage, 4, 0, 0, 8, 70);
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

    var nearest = nearestBoss(p.x, p.y, u.length) || forwardTarget(p.x, p.y);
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

      var hitTargets = collectLineTargets(p.x, p.y, x2, y2, halfW);
      for (var i = 0; i < hitTargets.length; i++) {
        var t = hitTargets[i];
        applyWeaponDamage(t, u.tickDamage, 50, u.angle, 'repulsor');
        if (burstCount < 3) {
          if (!burstCount) hitStop(true);
          burstCount++;
          spawnShockwave(t.x, t.y, u.burstRadius, '#00E5FF', 2.6, 0.18, true);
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

    for (var s = 0; s < oStats.strikes + (state.suit.id === 'interceptor' ? 1 : 0); s++) {
      var root = findNearestTarget(p.x, p.y, oStats.range, chosen);
      if (!root) break;
      chosen.push(root);
      fired = true;

      hitStop(true);
      crater(root.x, root.y, impactRadius);
      spawnShockwave(root.x, root.y, impactRadius, '#00E5FF', 3.2, 0.22, true);
      damageArea(root.x, root.y, impactRadius, oStats.damage * 0.55, oStats.knockback, 'laser');

      var chain = [root];
      var cur = root;
      for (var c = 1; c < oStats.chains + (state.suit.id === 'kizaru' ? 2 : 0); c++) {
        var nxt = findNearestTarget(cur.x, cur.y, oStats.chainRange, chain);
        if (!nxt) break;
        chain.push(nxt);
        cur = nxt;
      }

      var pts = [];
      for (var ci = 0; ci < chain.length; ci++) {
        var ct = chain[ci];
        pts.push({ x: ct.x, y: ct.y });
        applyWeaponDamage(ct, oStats.damage * Math.max(0.7, 1 - ci * 0.04), oStats.knockback, Math.atan2(ct.y - p.y, ct.x - p.x), 'laser');
      }
      if (pts.length === 1) pts.push({ x: root.x + 12, y: root.y - 12 });
      spawnLightningVfx(pts, '#00E5FF', 4.0, true, root.x, root.y, 'electric');
    }

    if (!fired) return false;
    slot.timer = oStats.cooldown * cdMult;
    Audio.playLaser(true);
    return true;
  }

  function emitEmpPulse(radius, damage, knockback, slowSec, color, isHulkbuster) {
    var p = state.player;
    if (isHulkbuster) radius *= state.suit.blast;
    switch (state.suit.id) {
      case 'gojo': knockback = -Math.abs(knockback); color = '#ad8cff'; break;
      case 'kizaru': color = '#ffe355'; break;
      case 'interceptor': chargeArc(2); color = '#39edff'; break;
    }
    spawnShockwave(p.x, p.y, radius, color, isHulkbuster ? 5 : 3.8, 0.32, isHulkbuster);
    if (isHulkbuster) {
      hitStop(true);
      crater(p.x, p.y, radius * 0.55);
      triggerShake(0.14, 4);
    }
    Audio.playEmp(isHulkbuster);

    var r2 = radius * radius;
    var i, pr, dx, dy;

    for (i = 0; i < state.projectilesPool.length; i++) {
      pr = state.projectilesPool[i];
      if (!pr.active || !pr.isEnemy || pr.frozenHit) continue;
      dx = pr.x - p.x; dy = pr.y - p.y;
      if (dx * dx + dy * dy <= r2) {
        eraseBullet(pr);
        spawnParticles(pr.x, pr.y, 3, '#00E5FF', 70, 2.5);
      }
    }

    for (i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;
      dx = en.x - p.x; dy = en.y - p.y;
      if (dx * dx + dy * dy <= Math.pow(radius + en.radius, 2)) {
        if (state.suit.id === 'kizaru') en.stun = 0.52;
        en.slowTimer = Math.max(en.slowTimer, slowSec);
        applyWeaponDamage(en, damage, knockback, Math.atan2(dy, dx), 'emp');
      }
    }

    for (i = 0; i < state.bosses.length; i++) {
      var boss = state.bosses[i];
      if (!boss.active) continue;
      dx = boss.x - p.x; dy = boss.y - p.y;
      if (dx * dx + dy * dy <= Math.pow(radius + boss.radius, 2)) {
        applyWeaponDamage(boss, damage, knockback, Math.atan2(dy, dx), 'emp');
      }
    }
  }

  function updateBarrierWeapon(dt) {
    var b = state.barrierState;
    var p = state.player;
    var rate = (state.fever ? state.fever.speed : 1) * (p.kizaruHaste > 0 ? Data.DASH.kizaruHasteMult : 1);
    b.angle = (b.angle + b.rotSpeed * rate * dt) % (Math.PI * 2);

    if (b.blockBullets) {
      var shieldR2 = Math.pow(b.orbitRadius + b.orbSize, 2);
      for (var pi = 0; pi < state.projectilesPool.length; pi++) {
        var pr = state.projectilesPool[pi];
        if (!pr.active || !pr.isEnemy || pr.frozenHit) continue;
        var pdx = pr.x - p.x, pdy = pr.y - p.y;
        if (pdx * pdx + pdy * pdy <= shieldR2) {
          eraseBullet(pr);
          spawnParticles(pr.x, pr.y, 3, '#FFE600', 80, 2.5);

        }
      }
    }

    for (var oi = 0; oi < b.count; oi++) {
      var oa = b.angle + (oi * Math.PI * 2) / b.count;
      var ox = p.x + Math.cos(oa) * b.orbitRadius;
      var oy = p.y + Math.sin(oa) * b.orbitRadius;

      for (var ei = 0; ei < state.enemiesPool.length; ei++) {
        var en = state.enemiesPool[ei];
        if (!en.active || en.barrierHitTimer > 0) continue;
        var dx = en.x - ox, dy = en.y - oy;
        var rSum = b.orbSize + en.radius;
        if (dx * dx + dy * dy <= rSum * rSum) {
          en.barrierHitTimer = b.hitInterval / rate;
          applyWeaponDamage(en, b.damage, b.knockback, Math.atan2(en.y - p.y, en.x - p.x), 'barrier');
        }
      }

      for (var bi = 0; bi < state.bosses.length; bi++) {
        var boss = state.bosses[bi];
        if (!boss.active || boss.barrierHitTimer > 0) continue;
        var bdx = boss.x - ox, bdy = boss.y - oy;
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
    for (var i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;
      var dx = en.x - p.x, dy = en.y - p.y;
      if (dx * dx + dy * dy <= Math.pow(r + en.radius, 2)) {
        en.slowTimer = Math.max(en.slowTimer, 0.2);
      }
    }
    p.hulkbusterTickTimer -= dt;
    if (p.hulkbusterTickTimer <= 0) {
      p.hulkbusterTickTimer = 0.25;
      damageArea(p.x, p.y, r, p.hulkbusterDps * 0.25, 25, 'emp');
    }
  }

  /* =========================================================================
   * 7. 피해 계산, 이지스 실드 판정, 다층 보스 장갑 격파, 사망 및 드롭
   * ========================================================================= */
  function damageArea(cx, cy, radius, baseDmg, knockback, weaponKey) {
    var i, dx, dy, rSum;
    for (i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;
      dx = en.x - cx; dy = en.y - cy;
      rSum = radius + en.radius;
      if (dx * dx + dy * dy <= rSum * rSum) {
        applyWeaponDamage(en, baseDmg, knockback, Math.atan2(dy, dx), weaponKey);
      }
    }
    for (i = 0; i < state.bosses.length; i++) {
      var boss = state.bosses[i];
      if (!boss.active) continue;
      dx = boss.x - cx; dy = boss.y - cy;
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
      var dx = t.x - cx, dy = t.y - cy;
      var r = halfWidth + t.radius;
      if (dx * dx + dy * dy <= r * r) results.push(t);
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
    if (!target || !inPlay(target)) return;

    var p = state.player;
    var isCrit = Math.random() < p.critChance;
    var mult = p.damageMult * (isCrit ? p.critMult : 1) * (state.buff > 0 ? Data.FIELD.beacon.damageMult : 1);

    if (weaponKey === state.suit.weapon) mult *= 1 + state.talents[0] * 0.08;
    if (weaponKey === 'repulsor' && state.branch === 'rail') mult *= 1.35;
    if (state.domainTimer > 0 && (Data.WEAPONS[weaponKey] || weaponKey === 'counter')) mult *= Data.OVERDRIVE.gojo.damageMult;
    if (target.def && !target.isMiniBoss) {
      if (target.parts[3] <= 0) mult *= 1.15;
      if (target.parts[4] <= 0 && isCrit) mult *= 2;
    }

    // 이지스 실드 가드 전면 방패 피해 경감 (무량공처/허식 자 제외)
    if (target.frontShield > 0 && state.domainTimer <= 0 && weaponKey !== 'domain' && weaponKey !== 'limitless' && typeof pushAngle === 'number') {
      var hitCos = Math.cos(pushAngle - target.angle);
      if (hitCos < -0.15) {
        mult *= (1 - target.frontShield);
      }
    }

    if (target.guard > 0) {
      target.guard--;
      mult *= 0.15;
      if (!target.guard) spawnShockwave(target.x, target.y, 48, '#6effea', 2, 0.28, false);
    }
    var dmg = Math.max(1, Math.round(rawBaseDmg * mult));
    var freshHit = target.flashTimer <= 0;
    var showText = !target.def || !(target.nextText > state.time);
    target.flashTimer = Data.CONFIG.hitFlashDuration;

    var key = weaponKey || 'repulsor';
    // 초과 피해를 빼야 공격 속도가 빠른 무기와 한 방이 강한 무기를 공정하게 비교할 수 있다.
    var effective = Math.min(dmg, target.def ? target.layerHp : target.hp);
    state.burstDamage += effective;
    state.runStats.peak = Math.max(state.runStats.peak, state.burstDamage);
    state.runStats.weaponDamage[key] = (state.runStats.weaponDamage[key] || 0) + effective;
    if (target.def && !target.isMiniBoss) damagePart(target, effective);

    var kb = (knockback || 0) * (1 - (target.knockbackResist || 0));
    if (!target.def && !state.domainTimer && Math.abs(kb) > 1 && typeof pushAngle === 'number') {
      target.x += Math.cos(pushAngle) * kb * 0.16;
      target.y = Math.max(Data.FLIGHT.targetY, target.y + Math.sin(pushAngle) * kb * 0.16);
    }

    var sparkCol = isCrit ? '#FFE600' : (key === 'pika_laser' ? '#FFE94D' : (key === 'limitless' || key === 'domain' ? '#C084FC' : '#00E5FF'));
    if (freshHit || (isCrit && showText)) {
      if (target.def) target.nextText = state.time + 0.13;
      if (showText) spawnDamageText(target.x, target.y - target.radius * 0.5, isCrit ? '✦ ' + dmg : String(dmg), isCrit, false);
      var hitY = target.y + target.radius * 0.4;
      spawnParticles(target.x, hitY, isCrit ? 6 : 3, sparkCol, 190, 3.2);
      if (key === 'repulsor') spawnParticles(target.x, hitY, 4, '#ffba55', 255, 2.6);
    }
    Audio.playHit(isCrit);

    // 다층 보스 체력층 처리
    if (target.def) {
      target.layerHp -= dmg;
      var remLayers = target.totalLayers - 1 - target.layerIndex;
      target.hp = Math.max(0, remLayers * target.layerMaxHp + Math.max(0, target.layerHp));

      if (target.layerHp <= 0) {
        if (target.layerIndex < target.totalLayers - 1) {
          onBossLayerBreak(target);
        } else {
          onBossKilled(target);
        }
      }
      return;
    }

    target.hp -= dmg;
    if (target.hp <= 0) {
      onEnemyKilled(target);
    }
  }

  /**
   * 다층 보스의 외장 장갑층 1개가 깨졌을 때의 파편 폭발 & 패턴 진화 처리
   */
  function onBossLayerBreak(boss) {
    var prevColors = boss.def.layerColors || ['#00E5FF', '#FFB800', '#FF3B30'];
    var breakCol = prevColors[boss.layerIndex % prevColors.length];

    Effects.emit(state, 'shatter', boss.x, boss.y, 132, breakCol);
    boss.layerIndex++;
    boss.layerHp = boss.layerMaxHp;
    boss.hp = (boss.totalLayers - 1 - boss.layerIndex) * boss.layerMaxHp + boss.layerHp;
    boss.phase = boss.layerIndex + 1;

    // 진행 중이던 공격 예고를 초기화하고 짧은 그로기 후 강화된 다음 층 패턴 개시
    boss.stateName = 'chase';
    boss.telegraphType = null;
    boss.laserActive = false;
    boss.gravityActive = false;
    boss.patternIndex = 0;
    boss.patternTimer = 0.75;
    boss.speed *= 1.07;

    hitStop(false);
    triggerShake(0.28, 7);
    spawnShockwave(boss.x, boss.y, 175, breakCol, 5, 0.35, true);
    spawnParticles(boss.x, boss.y, 20, breakCol, 240, 4.4);
    Audio.playLayerBreak();

    // 장갑 파열 충격으로 보스 주변 적 탄환 일부 소거 + 중간 코어 보상 드롭
    for (var i = 0; i < state.projectilesPool.length; i++) {
      var pr = state.projectilesPool[i];
      if (!pr.active || !pr.isEnemy || pr.frozenHit) continue;
      var dx = pr.x - boss.x, dy = pr.y - boss.y;
      if (dx * dx + dy * dy <= 165 * 165) eraseBullet(pr);
    }
    for (var c = 0; c < 3; c++) {
      spawnCore(boss.x + (c - 1) * 18, boss.y, 'medium');
    }

    if (boss.id === 'sentinel' && boss.layerIndex === boss.totalLayers - 1) {
      showJarvisToast('bossPhase2');
    } else {
      showJarvisToast('layerBreak');
    }
    updateBossHud();
  }

  function onEnemyKilled(en) {
    if (en.elite === 'split') {
      for (var side = -1; side <= 1; side += 2) {
        var child = spawnEnemy('drone', en.x + 24 * side, en.y, 1.45, en.speed * 1.3);
        if (child) Object.assign(child, { age: 0, sway: side * 38, phase: 0, canShoot: false, fireTimer: 2 });
      }
    }
    en.active = false;
    registerKill(false);
    if (en.type === 'heavy' || en.type === 'shielder') crater(en.x, en.y, en.radius * 2);
    spawnShockwave(en.x, en.y, en.radius * 1.85, '#ffb668', 1.6, 0.21, true);

    spawnParticles(en.x, en.y, (en.type === 'heavy' || en.type === 'shielder') ? 11 : 6,
      en.type === 'rusher' ? '#FF6B00' : '#F5C542', 175, 3.6);
    Audio.playExplosion(en.type === 'heavy' || en.type === 'shielder');

    spawnCore(en.x, en.y, en.xpType || 'small');

    if (Math.random() < (en.creditChance || 0.08)) {
      var cVal = (en.type === 'heavy' || en.type === 'shielder') ? Data.DROPS.credit.heavyValue : Data.DROPS.credit.baseValue;
      spawnPickup(en.x + 8, en.y - 6, 'credit', cVal);
    }

    if (Math.random() < (en.rareChance || 0.01)) {
      var rareKind = rollWeightedKey(Data.DROPS.rareWeights);
      spawnPickup(en.x - 8, en.y + 6, rareKind, 0);
    }
  }

  function onBossKilled(boss) {
    boss.active = false;
    boss.gravityActive = false;
    registerKill(true);
    var run = state.runStats;
    if (!boss.isMiniBoss) {
      run.bossTimes.push({ id: boss.id, seconds: Math.max(0, state.time - boss.spawnedAt) });
      if (state.endless) run.endlessBosses++;
      if (boss.id === 'inquisitor') run.twins++;
    }
    hitStop(false);
    crater(boss.x, boss.y, boss.radius * 3);
    for (var zi = 0; zi < state.zones.length; zi++) {
      if (state.zones[zi].owner === boss) state.zones[zi].active = false;
    }

    spawnParticles(boss.x, boss.y, 30, '#FFE600', 260, 5.2);
    spawnParticles(boss.x, boss.y, 22, '#FF1E56', 220, 4.5);
    spawnShockwave(boss.x, boss.y, 220, '#FFE600', 5.5, 0.42, true);
    triggerShake(0.42, 10);
    Audio.playExplosion(true);

    for (var i = 0; i < boss.coreCount; i++) {
      var ang = (i * Math.PI * 2) / boss.coreCount;
      var dist = 16 + (i % 3) * 14;
      spawnCore(boss.x + Math.cos(ang) * dist, boss.y + Math.sin(ang) * dist, 'large');
    }

    var gainedCredits = Math.round(boss.creditReward * creditBonus());
    state.runStats.credits += gainedCredits;
    spawnDamageText(boss.x, boss.y - 24, '+' + gainedCredits + ' ⬢', true, false);

    // 쌍둥이 보스(인퀴지터)의 경우 두 기 중 마지막 한 기가 쓰러질 때 보급 상자를 드롭하여 교전 중 흐름 끊김 방지
    var sameBossAlive = false;
    for (var sb = 0; sb < state.bosses.length; sb++) {
      if (state.bosses[sb].active && state.bosses[sb].id === boss.id) {
        sameBossAlive = true;
        break;
      }
    }
    Effects.emit(state, 'shatter', boss.x, boss.y, 258, '#ffbb60');
    Audio.playLayerBreak();
    state.execution = state.reducedEffects ? 0.16 : 0.54;
    state.player.invincibleTimer = Math.max(1.2, state.player.invincibleTimer);
    if (!sameBossAlive) {
      Arsenal.absorb(state, boss);
      flashMessage('흡수  ·  ' + boss.def.core);
      var next = Data.EVENTS[state.encounter];
      if (!state.endless && next) {
        if (state.modeKey === 'rush') {
          state.nextBoss = state.time + 4;
          state.rushGrowth = true;
        } else state.nextBoss = Math.max(next.time, state.time + 6);
        if (next.chapter !== state.chapter) state.pendingChapter = next.chapter;
      }
    }
    if (boss.dropsCrate && !boss.triggersVictory && !sameBossAlive) {
      spawnPickup(boss.x, boss.y, 'crate', 0);
    }

    updateBossHud();

    if (boss.triggersVictory) {
      state.victoryAchieved = true;
      state.vfx.screenFlash.color = '#FFFFFF';
      state.vfx.screenFlash.alpha = 0.7;
      state.victoryPending = true;
    }
  }

  /* =========================================================================
   * 8. 프레임 시뮬레이션 루프 (이동·대시·궁극기·무하한·적·다층 보스)
   * ========================================================================= */
  function hitStop(burst) {
    if (burst && state.burstLock > 0) return;
    state.hitStop = Data.IMPACT.stopSec;
    state.burstLock = Data.IMPACT.burstGap;
  }

  function crater(x, y, radius) {
    var mark = allocFromPool(state.decals, true);
    if (!mark) return;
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
    addAwake(isBoss ? Data.AWAKENING.boss : Data.AWAKENING.kill);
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
    return state.player.creditMult * (state.fever ? state.fever.credits : 1) * state.diff.creditMult * (state.modeKey === 'hardcore' ? 1.5 : 1);
  }

  /**
   * 캐릭터별 고유 대시 (아이언맨 부스터 대시 / 키자루 팔척경 광속 굴절 / 고죠 무하한 공간 도약)
   */
  function dash() {
    var p = state.player;
    var cfg = Data.DASH;
    if (!abilities.available() || p.dashCooldown > 0 || p.dashTime > 0) return;
    var perfect = Tactics.danger(state);

    var joy = state.joystick;
    var dx = joy.active ? joy.dx : Number(!!(keys.KeyD || keys.ArrowRight)) - Number(!!(keys.KeyA || keys.ArrowLeft));
    var dy = joy.active ? joy.dy : Number(!!(keys.KeyS || keys.ArrowDown)) - Number(!!(keys.KeyW || keys.ArrowUp));
    // 정지 상태에서는 가까운 측면 경계를 피해 가로로 회피한다.
    if (!dx && !dy) dx = p.x > 0 ? -1 : 1;
    if (dx || dy) p.facingAngle = Math.atan2(dy, dx);

    var arch = state.suit.archetype;
    p.dashCooldown = p.dashMax;
    state.dashPerk = true;
    if (perfect) abilities.counter();
    p.invincibleTimer = Math.max(p.invincibleTimer, cfg.invincible + 0.06);

    if (arch !== 'ironman') {
      p.warpPose = 0.2;
      p.lean = Math.cos(p.facingAngle) * 0.46;
      recordTrail(p, true, 0);
    }
    // 1) 키자루: 팔척경(야타의 거울) 지그재그 황금 광선 반사 순간이동!
    if (arch === 'kizaru') {
      var sx = p.x, sy = p.y;
      var dist = cfg.kizaruDistance;
      var ex = sx + Math.cos(p.facingAngle) * dist;
      var ey = sy + Math.sin(p.facingAngle) * dist;
      ex = Tactics.clamp(ex, -state.field.edge, state.field.edge);
      ey = Tactics.clamp(ey, state.field.top, state.field.bottom);
      var perpX = -Math.sin(p.facingAngle) * 32;
      var perpY = Math.cos(p.facingAngle) * 32;

      var mirror = allocFromPool(state.specialOrbs, true);
      if (mirror) {
        mirror.active = true;
        mirror.kind = 'yata_mirror';
        mirror.life = mirror.maxLife = 0.30;
        mirror.nodeCount = 4;
        mirror.nodes[0] = sx; mirror.nodes[1] = sy;
        mirror.nodes[2] = sx + (ex - sx) * 0.33 + perpX; mirror.nodes[3] = sy + (ey - sy) * 0.33 + perpY;
        mirror.nodes[4] = sx + (ex - sx) * 0.68 - perpX; mirror.nodes[5] = sy + (ey - sy) * 0.68 - perpY;
        mirror.nodes[6] = ex; mirror.nodes[7] = ey;
      }

      // 광속 이동 경로상 모든 적 관통 타격
      var hitAlong = collectLineTargets(sx, sy, ex, ey, 36);
      for (var hi = 0; hi < hitAlong.length; hi++) {
        applyWeaponDamage(hitAlong[hi], cfg.kizaruSlashDamage, 90, p.facingAngle, 'pika_laser');
      }

      p.x = ex;
      p.y = ey;
      p.kizaruHaste = cfg.kizaruHasteSec;
      spawnShockwave(ex, ey, 96, '#FFE94D', 4, 0.24, true);
      spawnParticles(ex, ey, 14, '#FFF7CC', 200, 3.4);
      Audio.playKizaruWarp();
      updateHudNumbers();
      return;
    }

    // 2) 고죠 사토루: 무하한 단거리 공간 압축 워프!
    if (arch === 'gojo') {
      var gsx = p.x, gsy = p.y;
      var gex = gsx + Math.cos(p.facingAngle) * cfg.gojoDistance;
      var gey = gsy + Math.sin(p.facingAngle) * cfg.gojoDistance;
      gex = Tactics.clamp(gex, -state.field.edge, state.field.edge);
      gey = Tactics.clamp(gey, state.field.top, state.field.bottom);

      spawnShockwave(gsx, gsy, 68, '#38BDF8', 3.5, 0.22, false);
      p.x = gex;
      p.y = gey;
      spawnShockwave(gex, gey, cfg.gojoPulseRadius, '#B54CFF', 4.2, 0.26, true);
      spawnParticles(gex, gey, 14, '#C084FC', 190, 3.4);
      damageArea(gex, gey, cfg.gojoPulseRadius, cfg.gojoPulseDamage, -45, 'limitless');
      Audio.playGojoBlue();
      updateHudNumbers();
      return;
    }

    // 3) 아이언맨 계열: 부스터 대시
    p.dashVx = Math.cos(p.facingAngle) * cfg.distance / cfg.duration;
    p.dashVy = Math.sin(p.facingAngle) * cfg.distance / cfg.duration;
    p.dashTime = cfg.duration;
    damageArea(p.x, p.y, cfg.ringRadius, 48, 115, 'dash');
    p.trailTimer = 0;
    spawnShockwave(p.x, p.y, cfg.ringRadius, Data.PALETTE.arcCyan, 4, cfg.invincible, false);
    spawnParticles(p.x, p.y, 14, '#82f7ff', 175, 3);
    Audio.playDash();
    updateHudNumbers();
  }

  function flashMessage(text) {
    state.flashMessage = text;
    state.flashTime = 1.35;
  }

  function addAwake(amount) {
    if (state.awakeUsed || state.awakeCharge >= Data.AWAKENING.max) return;
    state.awakeCharge = Math.min(Data.AWAKENING.max, state.awakeCharge + amount);
    if (state.awakeCharge >= Data.AWAKENING.max) flashMessage('각성 준비 완료  ·  ' + state.kit.awakening);
  }

  // 영역에서 상쇄된 적 탄환은 정지한 채로 보이다가 해제될 때 소멸한다.
  function eraseBullet(pr) {
    if (state.domainTimer > 0) pr.frozenHit = true;
    else pr.active = false;
  }

  function clearShots(x, y, radius) {
    for (var i = 0; i < state.projectilesPool.length; i++) {
      var pr = state.projectilesPool[i];
      if (!pr.active || !pr.isEnemy) continue;
      var dx = pr.x - x, dy = pr.y - y;
      if (dx * dx + dy * dy <= radius * radius) eraseBullet(pr);
    }
  }

  function nearestBoss(x, y, range) {
    var best = null, distance = range ? range * range : Infinity;
    for (var i = 0; i < state.bosses.length; i++) {
      var b = state.bosses[i];
      if (!inPlay(b) || b.y >= y) continue;
      var d = (x - b.x) * (x - b.x) + (y - b.y) * (y - b.y);
      if (d < distance) { best = b; distance = d; }
    }
    return best;
  }

  function hitLine(x, y, ex, ey, width, damage, color, key) {
    spawnLightningVfx([{ x: x, y: y }, { x: ex, y: ey }], color, 4.5, false, 0, 0, 'photon');
    var targets = collectLineTargets(x, y, ex, ey, width);
    var a = Math.atan2(ey - y, ex - x);
    for (var i = 0; i < targets.length; i++) applyWeaponDamage(targets[i], damage, 35, a, key);
  }

  function disabledPattern(b, pattern) {
    if (pattern === 'barrage' || pattern === 'gravity_barrage' || pattern === 'mine' || pattern === 'torpedo') return !b.parts[0];
    if (pattern === 'laser' || pattern === 'cross' || pattern === 'fan') return !b.parts[1];
    return false;
  }

  function damagePart(b, damage) {
    var index = b.targetPart;
    if (index < 0) return;
    b.parts[index] = Math.max(0, b.parts[index] - damage);
    if (b.parts[index]) return;
    var part = Tactics.parts[index];
    state.runStats.parts++;
    if (index === 0) {
      state.zones.forEach(function (z) { if (z.owner === b) z.active = false; });
      if (b.gravityActive) { b.gravityActive = false; b.stateName = 'chase'; }
    }
    if (index === 1 && (b.laserActive || b.telegraphType === 'laser')) {
      b.stateName = 'chase';
      b.telegraphType = null;
      b.laserActive = false;
    }
    if (index === 2) b.speed *= 0.65;
    b.targetPart = Tactics.nextPart(b, index + 1);
    var point = Tactics.partPosition(b, index);
    var x = point.x, y = point.y;
    spawnParticles(x, y, 12, '#ffd877', 230, 4);
    spawnShockwave(x, y, 74, '#ffbd50', 3, 0.24, false);
    flashMessage(part.name + ' 파괴  ·  ' + part.effect);
    updateBossHud();
    Audio.playLayerBreak();
  }

  function selectPart(index) {
    var boss = state.focusBoss;
    if (state.mode !== 'playing' || !boss || !boss.active || !boss.parts[index]) return;
    state.preferredPart = index;
    state.bosses.forEach(function (b) { if (b.active && b.parts[index]) b.targetPart = index; });
    flashMessage(Tactics.parts[index].name + ' 조준  ·  ' + Tactics.parts[index].effect);
    updateBossHud();
  }

  function enterChapter(index) {
    if (index === state.chapter) return;
    dom.warningBanner.classList.add('hidden');
    state.chapter = index;
    state.warp = 1.5;
    state.scroll = state.formation = state.railCycle = 0;
    state.nextRail = index || state.endless ? state.time + 4.5 : Infinity;
    state.gravity = 0;
    state.rails.length = 0;
    state.enemiesPool.forEach(function (en) { en.active = false; });
    state.cells.forEach(function (cell) { cell.active = false; });
    state.beacons.forEach(function (b) { b.active = false; });
    state.projectilesPool.forEach(function (shot) { shot.active = false; });
    state.specialOrbs.forEach(function (orb) { orb.active = false; });
    state.unibeamState.active = false;
    state.spawnTimer = 0.3;
    state.zones.forEach(function (z) { z.active = false; });
    state.decals.forEach(function (d) { d.active = false; });
    state.player.invincibleTimer = Math.max(state.player.invincibleTimer, 0.7);
    Audio.playDash();
  }

  function shiftRift() {
    enterChapter((state.chapter + 1 + Math.floor(Math.random() * (Data.CHAPTERS.length - 1))) % Data.CHAPTERS.length);
  }

  function updateChapter(dt) {
    if (state.domainTimer > 0) return;
    var p = state.player;
    if (state.gravity > 0) {
      state.gravity -= dt;
      p.x -= p.x * dt * 0.55;
      p.y -= 42 * dt;
    }
    if (state.time >= state.nextRail && !state.rails.length) {
      state.nextRail = state.time + (hasMajorBoss() ? 9 : 6.8);
      var cycle = state.railCycle++ % 3;
      var chapter = state.chapter;
      if (state.endless) {
        for (var fan = -3; fan <= 3; fan++) {
          spawnEnemyBullet(0, 68, Math.PI / 2 + Math.sin(state.time) * 0.3 + fan * 0.16, 180, 13, 'enemy');
        }
      }
      if (chapter === 6) {
        state.gravity = 1.8;
        Effects.emit(state, 'rift', 0, 155, 205, '#f076ff');
        chapter = [2, 3, 5][cycle];
      }
      if (chapter === 2) {
        for (var side = -1; side <= 1; side += 2) {
          spawnEnemyBullet(168 * side, 90, Math.PI / 2 + side * 0.43, 199, 17, 'torpedo');
        }
      }
      if (chapter >= 4 || chapter === 2) {
        var count = chapter === 2 ? 1 : 4;
        for (var n = 0; n < count; n++) {
          var z = allocFromPool(state.zones, false);
          if (!z) break;
          z.owner = null; z.mine = false; z.active = true;
          z.x = n ? (n - 2) * 125 : p.x; z.y = n ? p.y + Math.cos(n + cycle) * 138 : p.y;
          z.radius = chapter === 4 ? 49 : 38;
          z.damage = Math.round(17 * state.diff.enemyDmgMult);
          z.duration = z.remaining = 1.45 + n * 0.16;
          if (chapter >= 4) Effects.emit(state, 'meteor', z.x, z.y, z.radius, '#ffb676', 0, 0, z.duration);
        }
      }
      var lanes = [[-108, 108], [-62, 0, 62], [-155, -78, 78, 155]][cycle];
      if (chapter === 3) lanes = [-105, 105];
      else if (chapter !== 1) lanes = [];
      for (var i = 0; i < lanes.length; i++) {
        state.rails.push({ x: lanes[i], drift: chapter === 3 ? (i ? -51 : 51) : 0, width: Data.FLIGHT.railWidth, remaining: Data.FLIGHT.railWarning });
      }
      Audio.playEnemyLockOn();
    }
    for (var j = state.rails.length - 1; j >= 0; j--) {
      var rail = state.rails[j];
      var warning = rail.remaining > 0;
      if (warning && rail.remaining > 0.45) rail.x += rail.drift * dt;
      rail.remaining -= dt;
      if (warning && rail.remaining <= 0) {
        if (j === 0) { Audio.playUnibeam(); triggerShake(0.14, 3); }
        if (Math.abs(state.player.x - rail.x) <= rail.width / 2 + Data.PLAYER_BASE.hitRadius) {
          damagePlayer(18 * state.diff.enemyDmgMult);
        }
      }
      if (rail.remaining <= -0.24) state.rails.splice(j, 1);
    }
  }

  function dropField(pool, cfg, count) {
    var center = (Math.random() - 0.5) * 162;
    for (var i = 0; i < count; i++) {
      var obj = allocFromPool(pool, false);
      if (!obj) break;
      obj.active = true;
      obj.x = center + (i - (count - 1) * 0.5) * (cfg.spacing || 0);
      obj.y = -35;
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
    spawnShockwave(cell.x, cell.y, r, '#ff6837', 5, 0.34, true);
    spawnParticles(cell.x, cell.y, 22, '#ffbd56', 280, 4);
    damageArea(cell.x, cell.y, r, cfg.damage, cfg.knockback, 'cell');
    triggerShake(0.19, 5);
    Audio.playChainExplosion();
    for (var i = 0; i < state.cells.length; i++) {
      var next = state.cells[i];
      if (!next.active || next.fuse > 0) continue;
      var dx = next.x - cell.x, dy = next.y - cell.y;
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
      if (!b.progress) b.y = Math.min(state.field.height * 0.60, b.y + 120 * dt);
      dx = p.x - b.x; dy = p.y - b.y;
      b.progress = dx * dx + dy * dy <= cfg.radius * cfg.radius ? b.progress + dt : 0;
      if (b.progress >= cfg.holdSec) {
        b.active = false;
        state.buff = cfg.buffSec;
        var credits = Math.round(cfg.credits * creditBonus());
        state.runStats.credits += credits;
        spawnDamageText(p.x, p.y - 20, '+' + credits + ' ⬢', true, false);
        spawnShockwave(b.x, b.y, cfg.radius * 2, '#00e5ff', 4, 0.45, true);
        showJarvisToast('hacked');
        Audio.playBeaconComplete();
      } else if ((b.life -= dt) <= 0 && !b.progress) {
        b.active = false;
      }
    }
    for (i = 0; i < state.cells.length; i++) {
      var cell = state.cells[i];
      if (!cell.active) continue;
      cell.y += dt * 78;
      if (cell.y > state.field.height + 24) { cell.active = false; continue; }
      if (cell.fuse > 0) {
        cell.fuse -= dt;
        if (cell.fuse <= 0) detonateCell(cell);
      } else if ((cell.life -= dt) <= 0) {
        cell.active = false;
      }
    }
  }

  function projectileTarget(x, y, range) {
    var target = forwardTarget(x, y);
    if (!target) return null;
    var r = Data.FIELD.cell.autoAimRadius;
    for (var i = 0; i < state.cells.length; i++) {
      var c = state.cells[i];
      if (!c.active || c.fuse > 0 || c.y > y - 10) continue;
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
      if (pr.splashRadius > 0) explodeProjectile(pr);
      pr.active = false;
      return true;
    }
    return false;
  }

  function updateBattleMusic() {
    var intense = state.domainTimer > 0;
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
    if (state.time >= state.dpsTime) {
      state.burstDamage = 0;
      state.dpsTime++;
    }
    if (state.rushGrowth) {
      state.rushGrowth = false;
      healPlayer(16);
      var need = state.player.nextXp - state.player.xp;
      gainPlayerXp(need + (state.player.level < 26 ? calcNextXp(state.player.level + 1) : 0));
      return;
    }
    state.graze = Math.max(0, state.graze - dt);
    Effects.update(state, dt);
    if (state.domainTimer <= 0) state.scroll += Data.CHAPTERS[state.chapter].speed * dt;
    state.flashTime = Math.max(0, state.flashTime - dt);
    state.burstLock = Math.max(0, state.burstLock - dt);
    if (state.comboTime > 0 && (state.comboTime -= dt) <= 0) {
      state.combo = 0;
      state.fever = null;
    }
    updatePlayerMovement(dt);
    updateWaveAndEvents(dt);
    updateField(dt);
    updateChapter(dt);
    abilities.update(dt);
    updateWeapons(dt);
    if (!state.victoryPending) Arsenal.tick(state, dt, combat);
    updateProjectiles(dt);
    if (!state.victoryPending && state.mode === 'playing') updateEnemies(dt);
    if (!state.victoryPending && state.mode === 'playing') updateBosses(dt);
    Tactics.contain(state.player, state.field);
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
    tr.angle = p.lean;
    tr.dash = isDash;
    tr.life = tr.maxLife = isDash ? Data.DASH.trailLife : 0.18;
    tr.alpha = isDash ? 0.65 : 0.22;
  }

  function updatePlayerMovement(dt) {
    var p = state.player;
    if (p.invincibleTimer > 0) p.invincibleTimer -= dt;

    p.dashCooldown = Math.max(0, p.dashCooldown - dt * (state.chapter >= 4 ? 1.35 : 1));
    p.docking = Math.max(0, p.docking - dt);
    for (var t = 0; t < p.trail.length; t++) {
      var tr = p.trail[t];
      if (!tr.active) continue;
      tr.life -= dt;
      tr.active = tr.life > 0;
      tr.alpha = (tr.dash ? 0.65 : 0.22) * (tr.life / tr.maxLife);
    }

    var moveX = 0, moveY = 0;
    if (state.joystick.active) {
      moveX = state.joystick.dx;
      moveY = state.joystick.dy;
    } else {
      if (keys['KeyW'] || keys['ArrowUp']) moveY -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) moveY += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
      if (moveX !== 0 && moveY !== 0) {
        var inv = 1 / Math.SQRT2;
        moveX *= inv; moveY *= inv;
      }
    }

    var moveRate = p.moveSpeed * (state.suit.id === 'kizaru' && state.awake > 0 ? 1.4 : 1);
    var boost = Math.min(dt, p.dashTime);
    if (boost > 0) {
      p.dashTime -= boost;
      p.vx = p.dashVx;
      p.vy = p.dashVy;
      p.lean = Math.cos(p.facingAngle) * 0.58;
      while (p.trailTimer < boost) {
        recordTrail(p, true, p.trailTimer);
        p.trailTimer += Data.DASH.trailInterval;
      }
      p.trailTimer -= boost;
      p.x += p.vx * boost;
      p.y += p.vy * boost;
      if (p.dashTime === 0) {
        spawnShockwave(p.x, p.y, Data.DASH.ringRadius * 0.6, '#89faff', 2, 0.2, false);
      }
    } else {
      p.vx = moveX * moveRate;
      p.vy = moveY * moveRate;
      if (moveX * moveX + moveY * moveY > 0.01) {
        var diff = normalizeAngle(Math.atan2(moveY, moveX) - p.facingAngle);
        p.lean += (moveX * 0.34 - p.lean) * Math.min(1, dt * 12);
        p.facingAngle = normalizeAngle(p.facingAngle + diff * Math.min(1, dt * 14));
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.045;
          recordTrail(p, false, 0);
        }
      } else {
        p.lean *= Math.max(0, 1 - dt * 10);
      }
    }
    p.x += moveX * moveRate * (dt - boost);
    p.y += moveY * moveRate * (dt - boost);

    Tactics.contain(p, state.field);
  }

  function damagePlayer(rawDmg) {
    var p = state.player;
    if (state.victoryPending || p.invincibleTimer > 0 || state.mode !== 'playing') return;

    if (state.modeKey === 'hardcore') rawDmg *= 1.45;
    var reduced = rawDmg * (1 - (p.damageReduction || 0)) - (p.armor || 0);
    var finalDmg = Math.max(1, Math.round(reduced));

    state.runStats.damageTaken += Math.min(p.hp, finalDmg);
    p.hp = Math.max(0, p.hp - finalDmg);
    p.invincibleTimer = Data.PLAYER_BASE.invincibleDuration;

    triggerShake(0.18, 6);
    state.vfx.screenFlash.color = '#FF1E56';
    state.vfx.screenFlash.alpha = 0.24;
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
    if (p.hp >= p.maxHp) return;
    var actual = Math.max(1, Math.round(amount * (state.modeKey === 'hardcore' ? 0.5 : 1)));
    actual = Math.min(p.maxHp - p.hp, actual);
    p.hp += actual;
    if (p.hp > p.maxHp * 0.35) state.lowHpWarned = false;
    spawnDamageText(p.x, p.y - 18, '+' + actual + ' HP', false, true);
    spawnParticles(p.x, p.y, 8, '#39FF14', 110, 3.2);
  }

  // 프레임이 길어도 탄환이 작은 적을 건너뛰지 않도록 직전 좌표부터 검사한다.
  function crossesTarget(pr, target, radius) {
    var x = target.x, y = target.y;
    if (x < Math.min(pr.prevX, pr.x) - radius || x > Math.max(pr.prevX, pr.x) + radius ||
        y < Math.min(pr.prevY, pr.y) - radius || y > Math.max(pr.prevY, pr.y) + radius) return false;
    return pointToSegmentDistSq(x, y, pr.prevX, pr.prevY, pr.x, pr.y) <= radius * radius;
  }

  function updateProjectiles(dt) {
    var p = state.player;
    var hitR = Data.PLAYER_BASE.hitRadius;
    var hasInfinity = state.suit.archetype === 'gojo';
    var infR2 = p.infinityRadius * p.infinityRadius;
    for (var i = 0; i < state.projectilesPool.length; i++) {
      var pr = state.projectilesPool[i];
      if (state.mode === 'result') break;
      if (!pr.active) continue;

      if (pr.isEnemy && state.domainTimer > 0) continue;
      if (pr.isEnemy && pr.frozenHit) { pr.active = false; continue; }
      var stepDt = dt;

      // 고죠 사토루 상시 패시브: 무하한 반경 내 적 탄환 급감속!
      if (pr.isEnemy && hasInfinity) {
        var idx = pr.x - p.x, idy = pr.y - p.y;
        if (idx * idx + idy * idy <= infR2) {
          stepDt *= p.infinitySlow;
        }
      }

      pr.life -= stepDt;
      if (pr.life <= 0) {
        if (pr.isEnemy) state.runStats.passed++;
        if (!pr.isEnemy && pr.splashRadius > 0) explodeProjectile(pr);
        pr.active = false;
        continue;
      }

      if (pr.isEnemy && pr.tracking > 0) {
        pr.tracking -= stepDt;
        var steer = normalizeAngle(Math.atan2(p.y - pr.y, p.x - pr.x) - pr.angle);
        pr.angle += Tactics.clamp(steer, -1.1 * stepDt, 1.1 * stepDt);
        pr.vx = pr.speed * Math.cos(pr.angle);
        pr.vy = pr.speed * Math.sin(pr.angle);
      }
      if (pr.straightTime > 0) pr.straightTime -= stepDt;
      else if (!pr.isEnemy && pr.turnRate > 0) {
        var homingTarget = pr.lock && pr.lock.active ? pr.lock : projectileTarget(pr.x, pr.y, 520);
        if (homingTarget) {
          var desired = Math.atan2(homingTarget.y - pr.y, homingTarget.x - pr.x);
          var diff = normalizeAngle(desired - pr.angle);
          var maxTurn = pr.turnRate * stepDt;
          pr.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
          pr.vx = Math.cos(pr.angle) * pr.speed;
          pr.vy = Math.sin(pr.angle) * pr.speed;
        }
      }

      var oldX = pr.x, oldY = pr.y;
      pr.tailX = pr.prevX;
      pr.tailY = pr.prevY;
      pr.prevX = pr.x;
      pr.prevY = pr.y;

      pr.x += pr.vx * stepDt;
      pr.y += pr.vy * stepDt;

      if (Math.abs(pr.x) > state.field.width / 2 + 50 || pr.y < -50 || pr.y > state.field.height + 44) {
        if (pr.isEnemy) state.runStats.passed++;
        pr.active = false;
        continue;
      }
      if (pr.isEnemy) {
        var reach = pr.radius + hitR;
        if (crossesTarget(pr, p, reach)) {
          pr.active = false;
          if (p.invincibleTimer <= 0) state.runStats.hits++;
          else state.runStats.passed++;
          damagePlayer(pr.damage);
        } else if (!pr.grazed && p.invincibleTimer <= 0 && crossesTarget(pr, p, reach + 14) &&
            (pr.x - p.x) * pr.vx + (pr.y - p.y) * pr.vy >= 0) {
          pr.grazed = true;
          state.graze = 0.35;
          state.runStats.grazes++;
          if (state.overdrive > 0) state.charge = Math.min(Data.OVERDRIVE.maxCharge, state.charge + 3);
          else chargeArc(3);
          addAwake(1);
          Audio.graze();
          Effects.emit(state, 'graze', p.x, p.y, 40, '#78fff0');
        }
        continue;
      }

      // 보스 지정탄은 사이에 있는 에너지 셀이나 일반 적에 가로막히지 않는다.
      var locked = pr.lock && pr.lock.active;
      if (!locked && hitCell(pr, oldX, oldY)) continue;

      var hitTarget = null;
      var bi, boss;
      for (bi = 0; bi < state.bosses.length; bi++) {
        boss = state.bosses[bi];
        if (!inPlay(boss) || pr.lastHitEnemy === boss || (locked && boss !== pr.lock)) continue;
        if (crossesTarget(pr, boss, boss.radius + pr.radius)) { hitTarget = boss; break; }
      }

      if (!hitTarget && !locked) {
        for (var ei = 0; ei < state.enemiesPool.length; ei++) {
          var en = state.enemiesPool[ei];
          if (!inPlay(en) || pr.lastHitEnemy === en) continue;
          if (crossesTarget(pr, en, en.radius + pr.radius)) { hitTarget = en; break; }
        }
      }

      if (hitTarget) {
        if (pr.splashRadius > 0) {
          explodeProjectile(pr);
          pr.active = false;
        } else {
          if (pr.weaponKey === 'repulsor') {
            if (state.suit.id === 'gojo' && !hitTarget.def) hitTarget.slowTimer = 0.72;
            if (state.branch === 'relay' || (state.suit.id === 'interceptor' && state.weapons[0].level >= 4)) {
              var other = findNearestTarget(pr.x, pr.y, 140, [hitTarget]);
              if (other) {
                spawnLightningVfx([{ x: pr.x, y: pr.y }, { x: other.x, y: other.y }], '#4beeff', 2.1, false, 0, 0, 'electric');
                applyWeaponDamage(other, pr.damage * (state.branch === 'relay' ? 0.86 : 0.35), 20, pr.angle, 'repulsor');
              }
            }
          }
          applyWeaponDamage(hitTarget, pr.damage, pr.knockback, pr.angle, pr.weaponKey);
          pr.lastHitEnemy = hitTarget;
          pr.pierce--;
          if (pr.pierce <= 0) pr.active = false;
        }
      }
    }
  }

  function explodeProjectile(pr) {
    var isGold = pr.kind === 'valkyrie' || pr.kind === 'yasakani';
    if (pr.kind === 'valkyrie') hitStop(true);
    var col = isGold ? '#FFE94D' : '#38BDF8';
    if (pr.kind === 'redOrb') {
      col = '#f85581';
      clearShots(pr.x, pr.y, pr.splashRadius);
    }
    if (pr.kind === 'yasakani') {
      var span = pr.splashRadius * 0.78;
      spawnLightningVfx([{ x: pr.x - span, y: pr.y }, { x: pr.x + span, y: pr.y }], '#ffdd52', 2.4, false, 0, 0, 'photon');
      spawnLightningVfx([{ x: pr.x, y: pr.y - span }, { x: pr.x, y: pr.y + span }], '#fffcc8', 2.4, false, 0, 0, 'photon');
    } else crater(pr.x, pr.y, pr.splashRadius * 0.72);
    spawnShockwave(pr.x, pr.y, pr.splashRadius, col, 3.4, 0.22, true);
    spawnParticles(pr.x, pr.y, isGold ? 9 : 6, col, 165, 3.5);
    Audio.playExplosion(false);
    damageArea(pr.x, pr.y, pr.splashRadius, pr.damage, pr.knockback, pr.weaponKey);
  }

  function spawnEnemyBullet(x, y, angle, speed, baseDamage, kind) {
    var pr = allocFromPool(state.projectilesPool, true);
    if (!pr) return;
    pr.active = true;
    pr.lock = null;
    pr.isEnemy = true;
    pr.grazed = false;
    pr.tracking = kind === 'torpedo' ? 1.15 : 0;
    pr.frozenHit = false;
    pr.kind = kind || 'enemy';
    pr.x = pr.prevX = pr.tailX = x;
    pr.y = pr.prevY = pr.tailY = y;
    pr.angle = angle;
    pr.speed = speed * state.diff.enemySpeedMult;
    pr.vx = Math.cos(angle) * pr.speed;
    pr.vy = Math.sin(angle) * pr.speed;
    pr.damage = Math.round(baseDamage * state.diff.enemyDmgMult);
    pr.radius = kind === 'enemyFast' ? 6.5 : 6.2;
    pr.life = 3.8;
    pr.splashRadius = 0;
    pr.turnRate = pr.straightTime = 0;
  }

  function enemyVolley(en, aim) {
    var count = state.chapter >= 5 ? (en.type === 'heavy' ? 5 : 3) : en.type === 'heavy' ? 3 : 1;
    for (var i = 0; i < count; i++) {
      var offset = (i - (count - 1) / 2) * 0.31;
      spawnEnemyBullet(en.x, en.y + 5, aim + offset, 168 + state.chapter * 9, 11 + state.chapter, 'enemy');
    }
    en.canShoot = false;
    en.fireTimer = Infinity;
  }

  function updateEnemies(dt) {
    var p = state.player;
    for (var i = 0; i < state.enemiesPool.length; i++) {
      var en = state.enemiesPool[i];
      if (!en.active) continue;
      en.flashTimer -= dt;
      en.slowTimer -= dt;
      en.barrierHitTimer -= dt;
      if (state.domainTimer > 0) continue;
      if (en.stun > 0) { en.stun -= dt; continue; }
      var dx = p.x - en.x, dy = p.y - en.y;
      var dist = Math.hypot(dx, dy);
      var slow = en.slowTimer > 0 ? (p.hasHulkbuster ? p.hulkbusterSlow : 0.62) : 1;
      if (state.suit.id === 'gojo' && dist < p.infinityRadius) slow *= p.infinitySlow;
      var step = dt * slow;
      var def = Data.ENEMIES[en.type];
      var aim = Math.atan2(Math.max(40, dy), dx);
      en.age += step;
      if (en.elite === 'warp' && en.age >= 1.45 && !en.warped) {
        if (en.warpTarget === null) en.warpTarget = Tactics.clamp(-en.x + 36, -145, 145);
        if (en.age >= 2.03) {
          spawnShockwave(en.x, en.y, 38, '#bc83ff', 3, 0.24, false);
          en.x = en.warpTarget; en.warpTarget = null; en.warped = true;
          en.fireTimer = 0.4;
        }
      }

      if (en.chargeWarn > 0) {
        en.chargeWarn -= dt;
        if (en.chargeWarn <= 0) en.chargeActive = def.chargeSec;
      } else if (en.chargeActive > 0) {
        en.chargeActive -= dt;
        var travel = def.chargeSpeed * state.diff.enemySpeedMult * step;
        en.x += Math.cos(en.chargeAngle) * travel;
        en.y += Math.sin(en.chargeAngle) * travel;
      } else if (en.aiming) {
        en.aimTimer -= dt;
        if (!en.lockBeeped && en.aimTimer <= 0.22) {
          en.lockBeeped = true;
          Audio.playEnemyLockOn();
        }
        if (en.aimTimer <= 0) {
          en.aiming = false;
          spawnEnemyBullet(en.x, en.y, en.aimAngle, def.bulletSpeed, def.bulletDamage, def.bulletKind);
          en.fireTimer = def.fireCooldown;
        }
      } else {
        var drift = Math.cos(en.age * 1.45 + en.phase) * en.sway;
        en.angle = Math.atan2(en.speed, drift);
        en.x = Tactics.clamp(en.x + drift * step, -177, 177);
        en.y += en.speed * step;
        // 궤도 편대는 전방 조준이 열리기 직전에 첫 광탄을 퍼뜨린다.
        var opening = Data.FLIGHT.targetY - state.chapter * 9;
        if (en.y >= opening && dy > 48) {
          en.fireTimer -= dt;
          if (en.type === 'rusher' && en.chargeCooldown === 0 && dist < def.chargeRange + 132) {
            en.chargeWarn = def.chargeWarnSec;
            en.chargeCooldown = Infinity;
            en.angle = en.chargeAngle = aim;
            Audio.playEnemyLockOn();
          } else if ((en.type === 'sniper' || en.type === 'turret') && en.fireTimer <= 0) {
            en.aiming = true;
            en.lockBeeped = false;
            en.aimMax = en.aimTimer = def.aimDuration;
            en.angle = en.aimAngle = aim;
          } else if (en.canShoot && en.fireTimer <= 0 && en.type !== 'rusher') {
            enemyVolley(en, aim);
          }
        }
      }
      if (en.y > state.field.height + 45 || Math.abs(en.x) > state.field.width / 2 + 38) {
        en.active = false;
      } else if (dist <= en.radius + Data.PLAYER_BASE.hitRadius) {
        damagePlayer(en.damage);
      }
    }
  }

  function markBarrage(boss) {
    var cfg = boss.def.barrage;
    if (!cfg) return;
    var offset = Math.random() * Math.PI * 2;
    for (var i = 0; i < cfg.count; i++) {
      var z = allocFromPool(state.zones, false);
      if (!z) break;
      var a = offset + (Math.PI * 2 * i) / Math.max(1, cfg.count - 1);
      z.active = true;
      z.owner = boss; z.mine = false;
      z.x = state.player.x + (i ? Math.cos(a) * cfg.spread : 0);
      z.y = state.player.y + (i ? Math.sin(a) * cfg.spread : 0);
      z.radius = cfg.radius;
      z.damage = Math.round(cfg.damage * state.diff.enemyDmgMult);
      z.duration = z.remaining = cfg.warnSec + i * cfg.stagger;
    }
    Audio.playEnemyLockOn();
  }

  function updateZones(dt) {
    var domainMult = state.domainTimer > 0 ? Data.OVERDRIVE.gojo.bossSpeed : 1;
    for (var i = 0; i < state.zones.length; i++) {
      var z = state.zones[i];
      if (!z.active) continue;
      z.remaining -= dt * domainMult;
      if (z.remaining > 0) continue;
      z.active = false;
      var dx = z.x - state.player.x;
      var dy = z.y - state.player.y;
      var r = z.radius + Data.PLAYER_BASE.hitRadius;
      if (dx * dx + dy * dy <= r * r) damagePlayer(z.damage);
      if (z.mine) {
        for (var j = 0; j < 7; j++) spawnEnemyBullet(z.x, z.y, j * 2 * Math.PI / 7, 145, 14, 'enemy');
      }
      crater(z.x, z.y, z.radius);
      spawnShockwave(z.x, z.y, z.radius, '#FF1E56', 4.2, 0.28, true);
      spawnParticles(z.x, z.y, 14, '#FF6070', 195, 3);
      triggerShake(0.1, 3);
      Audio.playExplosion(false);
    }
  }

  function startPattern(b, angle) {
    var d = b.def;
    var table = d.patternsByLayer;
    var list = table ? table[Math.min(b.layerIndex, table.length - 1)] : (d.patterns || ['dash']);
    var pattern = list[b.patternIndex++ % list.length];
    // 파괴된 포대는 해당 공격을 건너뛴다. 남은 공격이 없을 때는 접촉 기동만 한다.
    for (var skipped = 0; skipped < list.length; skipped++) {
      if (!disabledPattern(b, pattern)) break;
      pattern = list[b.patternIndex++ % list.length];
    }
    if (disabledPattern(b, pattern)) { b.patternTimer = 1; return; }
    var isFinalLayer = b.layerIndex >= b.totalLayers - 1;
    b.patternTimer = isFinalLayer ? (d.recoveryFinal || 1.75) : (d.patternInterval || 2.8);
    b.telegraphAngle = angle;
    b.gravityActive = false;

    if (pattern === 'tide' || pattern === 'collapse') {
      var gap = (b.patternIndex * 3 + b.layerIndex) % 9;
      for (var k = 0; k < 11; k++) {
        if (k === gap || k === gap + 1) continue;
        spawnEnemyBullet(-170 + k * 34, b.y + Math.sin(k * 0.8) * 42, Math.PI / 2, 184, 16, 'enemy');
      }
      if (pattern === 'collapse') {
        markBarrage(b);
        state.gravity = 1.55;
      }
    } else if (pattern === 'scissors' || pattern === 'torpedo') {
      for (var side = -1; side <= 1; side += 2) {
        var x = b.x + side * b.span;
        var aim = Math.atan2(state.player.y - b.y, state.player.x - x);
        if (pattern === 'torpedo') {
          spawnEnemyBullet(x, b.y, aim - side * 0.68, 220, 19, 'torpedo');
        } else {
          for (var n = -2; n <= 2; n++) spawnEnemyBullet(x, b.y, aim + n * 0.14, 214 + n * 16, 16, 'enemy');
        }
      }
    } else if (pattern === 'mine') {
      for (var m = -1; m <= 1; m++) {
        var mine = allocFromPool(state.zones, false);
        if (mine) Object.assign(mine, { active: true, owner: b, x: m * 124, y: state.player.y - 60,
          mine: true, radius: 37, damage: 17 * state.diff.enemyDmgMult, remaining: 1.35 + m * 0.25, duration: 1.35 + m * 0.25 });
      }
      Audio.playEnemyLockOn();
    } else if (pattern === 'barrage') {
      markBarrage(b);
    } else if (pattern === 'gravity_barrage') {
      b.gravityActive = true;
      b.stateName = 'gravity';
      b.actionTimer = 1.45;
      markBarrage(b);
    } else if (pattern === 'fan') {
      var fc = d.fanCount || 7;
      var fs = d.fanSpread || 0.20;
      for (var f = 0; f < fc; f++) {
        spawnEnemyBullet(b.x, b.y, angle + (f - (fc - 1) * 0.5) * fs, d.fanSpeed || 240, d.fanDamage || 17, 'enemy');
      }
    } else if (pattern === 'dash') {
      b.stateName = 'dash_telegraph';
      b.telegraphType = 'dash';
      b.actionTimer = d.dashTelegraphSec || 0.82;
      Audio.playEnemyLockOn();
    } else if (pattern === 'ring') {
      var rc = d.ringBulletCount || 14;
      for (var i = 0; i < rc; i++) {
        spawnEnemyBullet(b.x, b.y, (i * Math.PI * 2) / rc, d.ringBulletSpeed || 220, d.ringBulletDamage || 18, 'enemy');
      }
      spawnShockwave(b.x, b.y, 95, '#FF1E56', 3.2, 0.24, false);
    } else if (pattern === 'spiral') {
      b.stateName = 'spiral';
      b.actionTimer = d.spiralSec || 1.6;
      b.spiralShotTimer = 0;
    } else {
      b.cross = pattern === 'cross' && !!d.cross;
      b.stateName = 'laser_telegraph';
      b.telegraphType = 'laser';
      b.chargeTimer = 0;
      b.laserWidth = b.cross ? d.cross.width : (d.laserWidth || 24);
      b.laserLength = b.cross ? d.cross.length : (d.laserLength || 680);
      b.actionTimer = b.cross ? d.cross.warnSec : (d.laserTelegraphSec || 0.95);
      var count = b.cross ? d.cross.arms : (isFinalLayer ? (d.laserCountP2 || 3) : (d.laserCountP1 || 2));
      b.laserAngles.length = count;
      for (var j = 0; j < count; j++) {
        b.laserAngles[j] = angle + (b.cross ? (j * Math.PI * 2) / count : (j - (count - 1) / 2) * (d.laserSpread || 0.48));
      }
      Audio.playWarning();
    }
  }

  function pullSpark(b) {
    var pt = allocFromPool(state.particlesPool, true);
    if (!pt) return;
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
    var domainMult = state.domainTimer > 0 ? Data.OVERDRIVE.gojo.bossSpeed : 1;

    for (var i = 0; i < state.bosses.length; i++) {
      var b = state.bosses[i];
      if (!b.active) continue;
      var d = b.def;
      var actDt = dt * domainMult;

      b.flashTimer -= dt;
      b.barrierHitTimer -= dt;
      b.laserHitCooldown -= actDt;
      b.flightTime += actDt;
      var hoverY = state.field.height * 0.30 + 27;
      if (b.entering) {
        b.y = Math.min(hoverY, b.y + 195 * actDt);
        b.entering = b.y < hoverY;
        if (!b.entering) dom.warningBanner.classList.add('hidden');
        continue;
      }
      var lane = b.wing ? 91 * b.wing : 0;
      var amplitude = b.wing ? 38 : b.id === 'commander' ? 59 : 69;
      var offset = Math.sin(b.flightTime * 1.08) * amplitude * (b.wing || 1);
      var returnRate = b.speed * actDt;
      var targetX = lane + offset;
      var targetY = hoverY + Math.sin(b.flightTime * 1.7) * 20;

      var dx = p.x - b.x, dy = p.y - b.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var aim = Math.atan2(dy, dx);

      b.actionTimer -= actDt;
      if (b.stateName === 'chase') {
        b.x += Tactics.clamp(targetX - b.x, -returnRate, returnRate);
        b.y += Tactics.clamp(targetY - b.y, -returnRate * 2.2, returnRate * 2.2);
        b.patternTimer -= actDt;
        if (b.patternTimer <= 0) {
          if (b.isMiniBoss) {
            b.patternTimer = d.patternInterval;
            for (var j = 0; j < d.fanCount; j++) {
              var offset = (j - (d.fanCount - 1) / 2) * d.spread;
              spawnEnemyBullet(b.x, b.y, aim + offset, d.bulletSpeed, d.bulletDamage, 'enemy');
            }
          } else {
            startPattern(b, aim);
          }
        }
      } else if (b.stateName === 'gravity') {
        // 프라임 센티널 중력 흡입: 플레이어를 보스 쪽으로 서서히 당김
        var pullSpd = (d.gravityPullSpeed || 70) * actDt;
        if (dist > 60 && p.dashTime <= 0) {
          p.x -= (dx / dist) * pullSpd;
          p.y -= (dy / dist) * pullSpd;
        }
        if (b.actionTimer <= 0) {
          b.gravityActive = false;
          b.stateName = 'chase';
        }
      } else if (b.stateName === 'dash_telegraph' && b.actionTimer <= 0) {
        b.stateName = 'dashing';
        b.telegraphType = null;
        b.actionTimer = d.dashDuration;
        b.dashDirX = Math.cos(b.telegraphAngle);
        b.dashDirY = Math.sin(b.telegraphAngle);
        Audio.playMissile();
      } else if (b.stateName === 'dashing') {
        var travel = d.dashSpeed * (b.parts[2] ? 1 : 0.65) * Math.min(actDt, b.actionTimer + actDt);
        b.x += b.dashDirX * travel;
        b.y += b.dashDirY * travel;
        if (b.actionTimer <= 0) b.stateName = 'chase';
      } else if (b.stateName === 'spiral') {
        var rotArr = d.spiralRotation || [2.5];
        var gapArr = d.spiralGap || [0.20];
        var lIdx = Math.min(b.layerIndex, rotArr.length - 1);
        b.x += Tactics.clamp(targetX - b.x, -returnRate, returnRate) * 0.48;
        b.spiralAngle += rotArr[lIdx] * actDt;
        b.spiralShotTimer -= actDt;
        if (b.spiralShotTimer <= 0) {
          b.spiralShotTimer += gapArr[Math.min(b.layerIndex, gapArr.length - 1)];
          var arms = b.layerIndex >= b.totalLayers - 1 ? (d.spiralArmsP2 || 5) : (d.spiralArmsP1 || 3);
          for (var a = 0; a < arms; a++) {
            var sa = b.spiralAngle + (a * Math.PI * 2) / arms;
            spawnEnemyBullet(b.x, b.y, sa, d.spiralBulletSpeed || 225, d.spiralBulletDamage || 18, 'enemy');
          }
        }
        if (b.actionTimer <= 0) b.stateName = 'chase';
      } else if (b.stateName === 'laser_telegraph') {
        b.chargeTimer -= actDt;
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
          if (b.cross) b.laserAngles[li] += d.cross.rotation * actDt;
          if (b.laserHitCooldown > 0) continue;
          var la = b.laserAngles[li];
          var x2 = b.x + Math.cos(la) * b.laserLength;
          var y2 = b.y + Math.sin(la) * b.laserLength;
          if (pointToSegmentDistSq(p.x, p.y, b.x, b.y, x2, y2) <= hit * hit) {
            b.laserHitCooldown = d.laserInterval || 0.25;
            var rawLaserDmg = b.cross ? d.cross.damage : d.laserTickDamage;
            damagePlayer(Math.round(rawLaserDmg * state.diff.enemyDmgMult));
          }
        }
        if (b.actionTimer <= 0) {
          b.laserActive = false;
          b.stateName = 'chase';
        }
      }

      b.x = Tactics.clamp(b.x, -state.field.edge + b.radius, state.field.edge - b.radius);
      b.y = Tactics.clamp(b.y, 155, state.field.height - 185);
      dx = b.x - p.x;
      dy = b.y - p.y;
      var contact = b.radius + Data.PLAYER_BASE.hitRadius;
      if (dx * dx + dy * dy <= contact * contact) damagePlayer(b.damage);
    }
  }

  function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy || 1;
    var t = ((px - x1) * dx + (py - y1) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    var cx = x1 + t * dx, cy = y1 + t * dy;
    var ddx = px - cx, ddy = py - cy;
    return ddx * ddx + ddy * ddy;
  }

  function updateCoresAndPickups(dt) {
    var p = state.player;
    var magR2 = p.magnetRadius * p.magnetRadius;
    var pickR2 = Data.PLAYER_BASE.pickupRadius * Data.PLAYER_BASE.pickupRadius;
    var i, dx, dy, d2, dist;

    for (i = 0; i < state.coresPool.length; i++) {
      var core = state.coresPool[i];
      if (!core.active) continue;
      dx = p.x - core.x; dy = p.y - core.y;
      d2 = dx * dx + dy * dy;

      core.age += dt;
      if (!core.magnetized) core.y += dt * 112;
      if (!core.magnetized && (d2 <= magR2 || core.age > 1.1 || core.y > state.field.bottom)) {
        core.magnetized = true;
        core.pullSpeed = 240;
      }

      if (core.magnetized) {
        core.pullSpeed = Math.min(840, core.pullSpeed + 940 * dt);
        dist = Math.sqrt(d2) || 1;
        core.x += (dx / dist) * core.pullSpeed * dt;
        core.y += (dy / dist) * core.pullSpeed * dt;
        dx = p.x - core.x; dy = p.y - core.y;
        d2 = dx * dx + dy * dy;
      }

      if (d2 <= pickR2) {
        core.active = false;
        Audio.playCore();
        chargeArc(core.xp * Data.OVERDRIVE.chargePerXp);
        gainPlayerXp(core.xp * p.xpMult);
      }
    }

    for (i = 0; i < state.pickupsPool.length; i++) {
      var item = state.pickupsPool[i];
      if (state.victoryPending || state.mode !== 'playing') break;
      if (!item.active) continue;
      dx = p.x - item.x; dy = p.y - item.y;
      d2 = dx * dx + dy * dy;

      item.age += dt;
      if (!item.magnetized) item.y += dt * 127;
      if (!item.magnetized && (d2 <= magR2 || item.y >= state.field.bottom || item.age >= 3.5)) {
        item.magnetized = true;
      }
      if (item.magnetized) {
        dist = Math.sqrt(d2) || 1;
        item.x += (dx / dist) * 450 * dt;
        item.y += (dy / dist) * 450 * dt;
        dx = p.x - item.x; dy = p.y - item.y;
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
          state.coresPool[c].pullSpeed = 480;
        }
      }
      for (var pk = 0; pk < state.pickupsPool.length; pk++) {
        if (state.pickupsPool[pk].active && state.pickupsPool[pk].kind === 'credit') {
          state.pickupsPool[pk].magnetized = true;
        }
      }
      spawnShockwave(p.x, p.y, 260, '#00E5FF', 3.5, 0.35, false);
      Audio.playPickupSpecial('magnet');
      showJarvisToast('magnet');
    } else if (item.kind === 'bomb') {
      hitStop(false);
      crater(p.x, p.y, 145);
      var vp = state.field;
      var wipeR2 = Math.pow(Math.max(vp.width, vp.height) * 0.8 * state.suit.blast, 2);
      for (var ei = 0; ei < state.enemiesPool.length; ei++) {
        var en = state.enemiesPool[ei];
        if (!en.active) continue;
        var dx = en.x - p.x, dy = en.y - p.y;
        if (dx * dx + dy * dy <= wipeR2) {
          state.runStats.weaponDamage.bomb = (state.runStats.weaponDamage.bomb || 0) + en.hp;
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
      if (mark.active) {
        mark.y += dt * Data.CHAPTERS[state.chapter].speed;
        if ((mark.life -= dt) <= 0 || mark.y > state.field.height + mark.radius) mark.active = false;
      }
    }
    for (i = 0; i < state.vfx.shockwaves.length; i++) {
      var sw = state.vfx.shockwaves[i];
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) { sw.active = false; continue; }
      var prog = 1 - sw.life / sw.maxLife;
      sw.radius = 10 + (sw.maxRadius - 10) * prog;
      sw.alpha = (1 - prog) * 0.92;
    }
    for (i = 0; i < state.vfx.lightnings.length; i++) {
      var bolt = state.vfx.lightnings[i];
      if (!bolt.active) continue;
      bolt.life -= dt;
      if (bolt.life <= 0) { bolt.active = false; continue; }
      bolt.alpha = bolt.life / bolt.maxLife;
    }
    for (i = 0; i < state.particlesPool.length; i++) {
      var pt = state.particlesPool[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) { pt.active = false; continue; }
      if (pt.attractor) {
        if (!pt.attractor.active) { pt.active = false; continue; }
        pt.vx = (pt.attractor.x - pt.x) / (pt.life + dt);
        pt.vy = (pt.attractor.y - pt.y) / (pt.life + dt);
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.92;
      pt.vy *= 0.92;
      pt.alpha = pt.life / pt.maxLife;
    }
    for (i = 0; i < state.damageTextsPool.length; i++) {
      var dtItem = state.damageTextsPool[i];
      if (!dtItem.active) continue;
      dtItem.life -= dt;
      if (dtItem.life <= 0) { dtItem.active = false; continue; }
      dtItem.y += dtItem.vy * dt;
      dtItem.vy *= 0.93;
      dtItem.alpha = Math.min(1, (dtItem.life / dtItem.maxLife) * 1.3);
    }
    if (state.vfx.screenFlash.alpha > 0) {
      state.vfx.screenFlash.alpha = Math.max(0, state.vfx.screenFlash.alpha - dt * 1.9);
    }
    if (state.camera.shakeTime > 0) {
      state.camera.shakeTime -= dt;
      var pow = state.camera.shakePower;
      state.camera.shakeX = (Math.random() * 2 - 1) * pow;
      state.camera.shakeY = (Math.random() * 2 - 1) * pow;
      if (state.camera.shakeTime <= 0) {
        state.camera.shakeX = state.camera.shakeY = state.camera.shakePower = 0;
      }
    }
  }

  /* =========================================================================
   * 9. 레벨업 카드 선택 & 캐릭터 전용 진화 시너지 & 보급 상자 룰렛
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

    for (wKey in Data.WEAPONS) {
      if (!Object.prototype.hasOwnProperty.call(Data.WEAPONS, wKey)) continue;
      wDef = Data.WEAPONS[wKey];
      // 캐릭터 전용 무기 필터링
      if (wDef.exclusiveSuit && wDef.exclusiveSuit !== state.suit.id) continue;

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

    for (mKey in Data.MODULES) {
      if (!Object.prototype.hasOwnProperty.call(Data.MODULES, mKey)) continue;
      mDef = Data.MODULES[mKey];
      mSlot = null;
      for (var i = 0; i < state.modules.length; i++) {
        if (state.modules[i].id === mKey) { mSlot = state.modules[i]; break; }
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
    return window.IronGame.Cards.weapon(state.suit.id, wDef, curLv, nextLv, desc, getModuleLevel(wDef.evolveModule) >= 1);
  }

  function createModuleCardOption(mDef, curLv, nextLv, desc) {
    return window.IronGame.Cards.moduleCard(state.suit.id, mDef, curLv, nextLv, desc, getWeaponSlot);
  }

  function continueUpgrades() {
    if (state.evoQueue.length) {
      var slot = state.evoQueue[0];
      state.mode = 'levelup';
      state.canReroll = false;
      state.currentCards = Arsenal.variants(state.suit.id, slot.id).map(function (path, i) {
        return { id: path[3], category: 'path', path: path, name: path[0], shortCode: path[1],
          color: state.kit.color, badge: '0' + (i + 1), desc: path[2], stats: path[4] + '초마다 자동 발동',
          synergyText: slot === state.weapons[0] ? '궁극기 중 발동 빈도 3배 · 위력 +30%' : '기본 진화 효과에 추가' };
      });
      dom.levelHeading.textContent = '최종 진화 선택';
      dom.levelupSubtitle.textContent = Progress.weapon(state.suit.id, slot.id, 5, true).name + '에 기술 하나를 더합니다';
      dom.reroll.parentElement.classList.add('hidden');
      renderLevelUpCardsUI(state.currentCards);
      dom.levelupModal.classList.remove('hidden');
      Audio.playEvolution();
    } else if (state.branchPending) {
      state.mode = 'levelup';
      state.canReroll = false;
      state.currentCards = state.kit.branches.map(function (entry, index) {
        return { id: entry[0], category: 'branch', name: entry[1], shortCode: entry[2], color: state.kit.color,
          badge: '0' + (index + 1), desc: entry[3], synergyText: '진화 후에도 유지' };
      });
      dom.levelHeading.textContent = '전용 무기 특화';
      dom.levelupSubtitle.textContent = '이번 출격에 적용할 한 가지를 선택하세요';
      dom.reroll.parentElement.classList.add('hidden');
      renderLevelUpCardsUI(state.currentCards);
      dom.levelupModal.classList.remove('hidden');
      Audio.playLevelUp();
    } else if (state.pendingLevelUps > 0) {
      openNextLevelUpModal();
    } else {
      dom.levelupModal.classList.add('hidden');
      state.mode = 'playing';
    }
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
    for (var i = pool.length - 1; i > 0; i--) {
      var r = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[r]; pool[r] = tmp;
    }

    var cfg = Data.REROLL;
    state.canReroll = pool.length > cfg.cards;
    if (reroll) {
      var previous = state.currentCards.map(function (card) { return card.id; });
      var fresh = pool.filter(function (card) { return previous.indexOf(card.id) < 0; });
      var rest = pool.filter(function (card) { return previous.indexOf(card.id) >= 0; });
      pool = fresh.concat(rest);
    }
    // 운이 나빠 전용 특화에 진입하지 못하는 일을 줄인다. 재추첨은 후보를 고정하지 않는다.
    if (!reroll) {
      var main = state.weapons[0];
      var priority = main.level < 5 ? main.id : Data.WEAPONS[main.id].evolveModule;
      if ((main.level < 5 && state.player.level % 2 === 0) || (main.level === 5 && !getModuleLevel(priority))) {
        var index = pool.findIndex(function (item) { return item.id === priority; });
        if (index > 0) pool.unshift(pool.splice(index, 1)[0]);
      }
    }
    dom.levelHeading.textContent = '무장 · 모듈 강화';
    dom.reroll.parentElement.classList.remove('hidden');
    var picks = pool.slice(0, cfg.cards);
    var balance = availableCredits();
    dom.reroll.disabled = !state.canReroll || (!state.freeRerolls && balance < cfg.cost);
    dom.reroll.lastElementChild.textContent = !state.canReroll ? '다른 후보 없음' :
      '전술 재추첨  ·  ' + (state.freeRerolls ? '무료 ' + state.freeRerolls + '회 남음 / 이후 ⬢ ' : '⬢ ') + cfg.cost;
    dom.rerollInfo.textContent = '보유 ⬢ ' + balance.toLocaleString() + '  ·  이번 판 획득분부터 사용';

    var fallbacks = [
      {
        category: 'fallback_heal', id: 'nano_repair', name: '나노 긴급 수리',
        shortCode: 'HP+', color: '#39FF14', badge: 'BONUS',
        desc: '손상 부위를 즉시 수리하여 HP +45 회복합니다.',
        synergyText: '전술 응급 복구 프로토콜', synergyReady: false
      },
      {
        category: 'fallback_credit', id: 'stark_fund', name: '스타크 전술 보너스',
        shortCode: '⬢+', color: '#FFE600', badge: 'BONUS',
        desc: '스타크 크레딧 +35를 즉시 획득합니다.',
        synergyText: '영구 아머 강화 연구 자금 확보', synergyReady: false
      },
      {
        category: 'fallback_hybrid', id: 'arc_surge', name: '코어 안정화',
        shortCode: 'ARC', color: '#00E5FF', badge: 'BONUS',
        desc: 'HP +25 회복 및 스타크 크레딧 +20을 동시에 획득합니다.',
        synergyText: '잉여 출력 에너지 전환', synergyReady: false
      }
    ];
    var fIdx = 0;
    while (picks.length < cfg.cards && fIdx < fallbacks.length) {
      picks.push(fallbacks[fIdx++]);
    }

    state.currentCards = picks;
    renderLevelUpCardsUI(picks);
    dom.levelupSubtitle.innerHTML = 'LV. ' + pad2(state.player.level) + ' 달성 · 하나를 선택하세요<span class="key-hint"> (1 / 2 / 3)</span>';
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

    continueUpgrades();
  }

  function applyUpgradeOption(opt) {
    if (opt.category === 'path') {
      var slot = state.evoQueue.shift();
      slot.path = opt.path;
      slot.pathTime = 0;
      flashMessage('진화  ·  ' + opt.name);
    } else if (opt.category === 'branch') {
      state.branch = opt.id;
      state.branchPending = false;
      recomputePlayerStats(false);
      flashMessage('특화  ·  ' + opt.name);
    } else if (opt.category === 'weapon') {
      var wSlot = getWeaponSlot(opt.id);
      if (wSlot) {
        wSlot.level = Math.min(5, wSlot.level + 1);
        if (wSlot === state.weapons[0] && wSlot.level === 3 && !state.branch) state.branchPending = true;
      } else {
        state.weapons.push({ id: opt.id, level: 1, evolved: false, evolveId: null, timer: 0.1 });
        if (typeof state.runStats.weaponDamage[opt.id] !== 'number') {
          state.runStats.weaponDamage[opt.id] = 0;
        }
      }
      Arsenal.refresh(state, flashMessage);
      recomputePlayerStats(false);
    } else if (opt.category === 'module') {
      var found = null;
      for (var i = 0; i < state.modules.length; i++) {
        if (state.modules[i].id === opt.id) { found = state.modules[i]; break; }
      }
      var newLevel = 1;
      if (found) {
        found.level = Math.min(5, found.level + 1);
        newLevel = found.level;
      } else {
        state.modules.push({ id: opt.id, level: 1 });
      }
      recomputePlayerStats(false);

      var mDef = Data.MODULES[opt.id];
      if (mDef && mDef.levels[newLevel - 1] && mDef.levels[newLevel - 1].instantHeal) {
        healPlayer(mDef.levels[newLevel - 1].instantHeal);
      }
    } else if (opt.category === 'evolution') {
      var targetW = getWeaponSlot(opt.baseWeapon);
      if (targetW) {
        state.evoQueue.push(targetW);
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

  function openStarkCrateRoulette() {
    state.rouletteSettled = false;
    state.mode = 'roulette';
    resetJoystick();
    showJarvisToast('crate');

    var roll = Math.random();
    var rewardCount = roll < 0.50 ? 1 : (roll < 0.85 ? 2 : 3);
    var rewards = [];
    var hasEvolution = false;

    for (var i = 0; i < state.weapons.length; i++) {
      var wSlot = state.weapons[i];
      if (wSlot.evolved || wSlot.level < 5) continue;
      var wDef = Data.WEAPONS[wSlot.id];
      if (wDef && getModuleLevel(wDef.evolveModule) >= 1) {
        var evo = Progress.weapon(state.suit.id, wSlot.id, 5, true);
        rewards.push({
          category: 'evolution',
          id: wDef.evolveId,
          baseWeapon: wSlot.id,
          name: evo.name,
          shortCode: evo.shortCode,
          color: evo.color || '#FFE600',
          badge: '각성 · 최종 진화',
          desc: evo.desc,
          isEvolution: true
        });
        hasEvolution = true;
        if (rewards.length >= rewardCount) break;
      }
    }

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
      if (ownedPool.length === 0) ownedPool = buildCandidateUpgrades();
      for (var si = ownedPool.length - 1; si > 0; si--) {
        var sr = Math.floor(Math.random() * (si + 1));
        var stmp = ownedPool[si]; ownedPool[si] = ownedPool[sr]; ownedPool[sr] = stmp;
      }
      for (var k = 0; k < ownedPool.length && rewards.length < rewardCount; k++) {
        rewards.push(ownedPool[k]);
      }
    }

    var bonusCredits = Math.round((45 + rewardCount * 20) * creditBonus());
    state.rouletteRewards = rewards;
    state.rouletteBonusCredits = bonusCredits;
    state.rouletteHasEvolution = hasEvolution;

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
      { code: 'UNI', label: '오버차지 코어', color: '#00E5FF' },
      { code: 'SWD', label: '천총운검', color: '#FFE94D' },
      { code: 'PRP', label: '허식 자(茈)', color: '#B54CFF' },
      { code: 'ORB', label: '위성 레이저', color: '#38BDF8' },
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
        '<span class="rt-code" style="color:' + tile.color + '">' + equipmentIcon(tile.code) + '</span>' +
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

    if (state.rouletteSpinTimer) window.clearInterval(state.rouletteSpinTimer);
    state.rouletteSpinTimer = window.setInterval(function () {
      for (var n = 0; n < tileNodes.length; n++) {
        tileNodes[n].classList.toggle('active-spin', n === step % tileNodes.length);
      }
      Audio.playRouletteTick(step);
      step++;
      if (step >= totalSteps) finishRouletteAnimation();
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

    for (var i = 0; i < state.rouletteRewards.length; i++) {
      applyUpgradeOption(state.rouletteRewards[i]);
    }
    state.runStats.credits += state.rouletteBonusCredits;
    healPlayer(state.player.maxHp * 0.22);
    updateHudSlots();
    updateHudNumbers();

    if (state.rouletteHasEvolution) {
      Audio.playEvolution();
      dom.rouletteStatus.textContent = '한계 돌파 각성 성공! 최상위 필살 무장 개방 완료';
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
            '<span class="rr-title">' + equipmentIcon(rw.shortCode) + rw.name + '</span>' +
            '<span class="rr-badge">' + rw.badge + '</span>' +
          '</div>' +
          '<p class="rr-desc">' + rw.desc + '</p>' +
        '</div>';
    }
    html +=
      '<div class="roulette-reward-row">' +
        '<div class="rr-head">' +
          '<span class="rr-title">보급 보너스 · 긴급 수리</span>' +
          '<span class="rr-badge">+' + state.rouletteBonusCredits + ' ⬢</span>' +
        '</div>' +
        '<p class="rr-desc">스타크 크레딧 지급 및 최대 체력 22% 즉시 회복 완료</p>' +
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
    if (state.rouletteHasEvolution) showJarvisToast('evolution');
    continueUpgrades();
  }

  /* =========================================================================
   * 10. 일시정지, 결과 리포트, 무한 모드, 아머 강화 상점
   * ========================================================================= */
  function togglePause() {
    if (state.mode === 'playing' && !state.victoryPending) {
      Audio.stopBgm();
      state.mode = 'paused';
      resetJoystick();
      Audio.playUiClick();
      var p = state.player;
      dom.pauseStats.innerHTML =
        '<div><span>출격 캐릭터</span><strong>' + state.suit.name + '</strong></div>' +
        '<div><span>작전 난이도</span><strong>' + state.diff.koName + '</strong></div>' +
        '<div><span>생존 시간</span><strong>' + formatTime(state.time) + '</strong></div>' +
        '<div><span>현재 체력</span><strong>' + Math.ceil(p.hp) + ' / ' + p.maxHp + '</strong></div>' +
        '<div><span>공격력 배율</span><strong>' + Math.round(p.damageMult * 100) + '%</strong></div>' +
        '<div><span>치명타 확률</span><strong>' + Math.round(p.critChance * 100) + '%</strong></div>';
      var branch = state.kit.branches.find(function (b) { return b[0] === state.branch; });
      var weapon = Data.WEAPONS[state.suit.weapon];
      var module = Data.MODULES[weapon.evolveModule];
      var evo = Progress.weapon(state.suit.id, weapon.id, 5, true);
      dom.loadout.innerHTML = '<strong>' + (branch ? branch[1] + ' · ' + branch[3] : '전용 무기 Lv.3에서 특화 선택') + '</strong>' +
        '<div>' + equipmentIcon(evo.shortCode) + evo.name + ' · ' + (state.weapons[0].evolved ? '진화 완료' : 'Lv.5 + ' + module.name + ' + 보급 상자') + '</div>' +
        '<div>각성 · ' + state.kit.effect + ' (' + state.awakeDuration + '초)</div>' +
        '<div>' + Data.CHAPTERS[state.chapter].name + ' · ' + Data.CHAPTERS[state.chapter].hint + '</div>';
      var paths = state.weapons.filter(function (w) { return w.path; }).map(function (w) { return w.path[0]; });
      var names = function (items) { return items.map(function (v) { return v.name; }).join(' · '); };
      dom.loadout.innerHTML += (paths.length ? '<div>진화　' + paths.join(' · ') + '</div>' : '') +
        '<div>흡수　' + (names(state.cores) || '보스를 격파하면 최근 2개 장착') + '</div>' +
        '<div>합체　' + (names(state.links) || '두 무기 Lv.2 달성 시 발동') + '</div>' +
        '<div>근접 회피 ' + state.runStats.grazes + '회 · 탄환을 스치면 궁극기 +3</div>';
      ['music', 'sfx', 'opacity'].forEach(function (key) {
        dom[key].value = saveData[key];
        if (dom[key].nextElementSibling) dom[key].nextElementSibling.textContent = saveData[key] + '%';
      });
      dom.cinema.checked = saveData.cutIns;
      dom.reduceFx.checked = state.reducedEffects;
      dom.reduceFx.disabled = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      dom.pauseModal.firstElementChild.scrollTop = 0;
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

    var unbanked = state.runStats.credits - (state.runStats.bankedCredits || 0);
    if (unbanked > 0) {
      saveData.credits += unbanked;
      state.runStats.bankedCredits = state.runStats.credits;
    }
    var unlocked = Progress.bank(state, saveData);
    if (state.time > saveData.bestTime) saveData.bestTime = state.time;
    if (state.runStats.kills > saveData.bestKills) saveData.bestKills = state.runStats.kills;
    persistSaveData();
    updateLobbyStatsUI();

    if (isVictory) {
      Audio.playEvolution();
      dom.resultBadge.textContent = 'MISSION ACCOMPLISHED · ' + state.diff.name;
      dom.resultBadge.className = 'result-badge victory';
      dom.resultTitle.textContent = '차원 균열 봉쇄 완료!';
      dom.btnEndless.classList.remove('hidden');
    } else {
      Audio.playExplosion(true);
      dom.resultBadge.textContent = 'COMBAT TERMINATED · ' + state.diff.name;
      dom.resultBadge.className = 'result-badge defeat';
      dom.resultTitle.textContent = state.victoryAchieved ? '무한 서바이벌 종료' : '전투 불능 · 작전 종료';
      dom.btnEndless.classList.add('hidden');
    }

    dom.resTime.textContent = formatTime(state.time);
    dom.resKills.textContent = state.runStats.kills.toLocaleString();
    dom.resLevel.textContent = 'LV. ' + state.player.level;
    dom.resultCombo.textContent = state.suit.name + '  ·  최고 콤보 ×' + state.runStats.maxCombo;
    dom.resCredits.textContent = '⬢ ' + state.runStats.credits.toLocaleString();

    var run = state.runStats;
    var record = saveData.records[state.suit.id];
    var total = Object.values(run.weaponDamage).reduce(function (a, b) { return a + b; }, 0);
    dom.awards.innerHTML = unlocked.map(function (msg) { return '<span>★ ' + msg + '</span>'; }).join('');
    dom.extra.innerHTML = '<div class="score-strip"><strong>' + Progress.grade(state) + '</strong><div>평균 DPS <b>' +
      Math.round(total / Math.max(state.time, 1)).toLocaleString() + '</b>　받은 피해 <b>' + run.damageTaken +
      '</b><br>완벽 회피 <b>' + run.dodges + '</b>　부위 파괴 <b>' + run.parts + '</b></div></div>' +
      '<p>' + Data.MODES[state.modeKey].name + '　최고 DPS <b>' + run.peak.toLocaleString() +
      '</b><br>근접 회피 ' + run.grazes + '회　탄환 회피율 ' +
      (run.passed + run.hits ? Math.round(100 * run.passed / (run.passed + run.hits)) + '%' : '—') +
      '　합체 ' + state.links.length + '종</p>' +
      '<p>개인 최고　' + formatTime(record.time) + '　' + record.kills.toLocaleString() + ' 처치</p>' +
      (run.bossTimes.length ? '<details><summary>보스 격파 시간 · ' + run.bossTimes.length + '기</summary>' +
        run.bossTimes.map(function (b) { return '<p>' + Data.BOSSES[b.id].name + ' <b>' + b.seconds.toFixed(1) + '초</b></p>'; }).join('') + '</details>' : '');
    dom.resultModal.firstElementChild.scrollTop = 0;
    renderWeaponDamageChart();
    dom.resultModal.classList.remove('hidden');
  }

  function renderWeaponDamageChart() {
    var rows = [];
    var totalDmg = 0;
    var maxDmg = 1;

    for (var i = 0; i < state.weapons.length; i++) {
      var ws = state.weapons[i];
      var baseDef = Progress.weapon(state.suit.id, ws.id, ws.level, ws.evolved);
      var dmg = Math.round(state.runStats.weaponDamage[ws.id] || 0);
      totalDmg += dmg;
      if (dmg > maxDmg) maxDmg = dmg;
      rows.push({
        name: ws.path ? ws.path[0] : baseDef.name,
        evolved: ws.evolved,
        level: ws.level,
        color: baseDef.color,
        damage: dmg
      });
    }

    Object.keys(state.runStats.weaponDamage).forEach(function (key) {
      if (getWeaponSlot(key)) return;
      var dmg = Math.round(state.runStats.weaponDamage[key]);
      var def = Data.WEAPONS[key];
      var labels = { absorbed: '보스 흡수 무기', link: '합체 기술', talent: '숙련 기술', domain: '무량공처 · 허식 자', cell: '에너지 셀 유폭', bomb: '아크 폭탄',
        ultimate: state.suit.overdriveLabel, awakening: state.kit.awakening, counter: state.kit.counter, dash: state.suit.dashLabel };
      rows.push({
        name: def ? def.name : labels[key] || '지원 공격',
        label: key === 'domain' || key === 'ultimate' ? '궁극기' : key === 'counter' ? '반격' : '전술',
        color: def ? def.color : state.kit.color,
        damage: dmg
      });
      maxDmg = Math.max(maxDmg, dmg);
      totalDmg += dmg;
    });

    rows.sort(function (a, b) { return b.damage - a.damage; });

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
    dom.damageChart.innerHTML = html || '<p class="empty-chart">기록된 피해량이 없습니다.</p>';
  }

  function continueEndlessMode() {
    if (state.mode !== 'result' || !state.victoryAchieved || state.endless) return;
    Audio.playUiClick();
    dom.resultModal.classList.add('hidden');
    updateBattleMusic();
    Audio.startBgm();
    state.endless = true;
    state.encounter = Data.EVENTS.length;
    shiftRift();
    state.mode = 'playing';
    state.modeKey = 'endless';
    state.nextEndlessBossTime = state.time + 35;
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
    state.domainTimer = 0;
    previewSuit = saveData.selectedSuit;
    state.mode = 'lobby';
    dom.hudLayer.classList.add('hidden');
    dom.lobbyScreen.classList.remove('hidden');
    updateLobbyStatsUI();
  }

  var labTab = 'armor';

  function openShopModal() {
    labTab = 'armor';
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
    Array.from(dom.lab.children).forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.tab === labTab));
    });
    if (labTab === 'guide') {
      dom.shopList.innerHTML = window.IronGame.Cards.guide(previewSuit);
      Renderer.drawThumbnail(dom.shopList.querySelector('canvas'), previewSuit);
      return;
    }
    if (labTab === 'goals') {
      dom.shopList.innerHTML = Progress.goals.map(function (goal) {
        var done = saveData.achievements.indexOf(goal[0]) >= 0;
        return '<div class="shop-card goal' + (done ? ' unlocked' : '') + '"><span class="shop-icon">' +
          equipmentIcon(done ? 'startCredit' : 'ARM') + '</span><div class="shop-card-info"><strong>' + goal[1] +
          '</strong><p>' + goal[2] + '</p></div><b>' + (done ? '획득 완료' : '⬢ ' + goal[3]) + '</b></div>';
      }).join('');
      return;
    }
    if (labTab === 'talents') {
      var record = saveData.records[previewSuit];
      var level = Progress.mastery(record);
      var remaining = Progress.remaining(record);
      var kit = Progress.kits[previewSuit];
      var next = Progress.thresholds[level];
      dom.shopList.innerHTML = '<div class="pilot-record"><canvas width="180" height="180"></canvas><div><strong>' +
        Data.SUITS[previewSuit].name + '</strong><p>최고 ' + formatTime(record.time) + ' · ' + record.kills.toLocaleString() +
        ' 처치 · ' + record.wins + '승</p><p>각성　' + kit.awakening + '</p></div></div>' +
        '<div class="mastery-line"><b>숙련 ' + level + '　잔여 ' + remaining + 'P</b><span>누적 ' + record.total.toLocaleString() +
        (next ? ' / ' + next.toLocaleString() + ' 처치' : ' · MAX') + '</span></div>' +
        '<div class="mastery-bar"><i style="width:' + (next ? Math.min(100, record.total / next * 100) : 100) + '%"></i></div>' +
        Progress.talents.map(function (talent, index) {
          var n = record.points[index];
          return '<div class="shop-card talent">' + equipmentIcon(talent[3]) + '<div class="shop-card-info"><strong>' + talent[0] +
            '</strong><p>' + talent[1] + ' ' + talent[2] + '<br>2P · ' + Arsenal.perks[previewSuit][index][0] + '</p></div><button type="button" data-node="' + index + '" data-delta="-1" aria-label="' + talent[0] +
            ' 취소"' + (!n ? ' disabled' : '') + '>−</button><b>' + n + '</b><button type="button" data-node="' + index +
            '" data-delta="1" aria-label="' + talent[0] + ' 강화"' + (!remaining || n >= 2 ? ' disabled' : '') + '>+</button></div>';
        }).join('') +
        '<p class="lab-tip">출격한 캐릭터의 처치 수가 쌓이면 1P를 얻습니다. 각 능력은 2단계까지 강화할 수 있고 포인트는 자유롭게 회수할 수 있습니다. 다음 출격부터 적용됩니다.</p>';
      Renderer.drawThumbnail(dom.shopList.querySelector('canvas'), previewSuit);
      return;
    }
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
        '<div class="shop-card" title="' + up.desc + '">' +
          '<span class="shop-icon">' + equipmentIcon(up.id) + '</span>' +
          '<div class="shop-card-info">' +
            '<div class="shop-name">' + up.name + '</div>' +
            '<p class="shop-desc">' + up.statLabel + ' <span class="shop-unit">' + up.unitText + '</span></p>' +
            '<div class="shop-pips" role="img" aria-label="' + curLv + ' / ' + up.maxLevel + '단계">' + pips + '</div>' +
          '</div>' +
          '<button type="button" class="btn-shop-buy ' + (isMax ? 'maxed' : (canAfford ? 'ready' : 'locked')) + '" ' +
            'aria-label="' + up.name + (isMax ? ' 최대 단계' : ' 강화 ' + cost + ' 크레딧') + '" ' +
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
      if (Data.SHOP_UPGRADES[i].id === id) { def = Data.SHOP_UPGRADES[i]; break; }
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
   * 11. 로비 캐릭터·난이도 선택 & 다층 보스 HUD 업데이트
   * ========================================================================= */
  // 초상화 버튼은 최초 한 번만 구성해 선택 변경 시에도 키보드 포커스를 유지한다.
  function setupRoster() {
    suitIds.forEach(function (id, i) {
      var card = document.createElement('button');
      card.type = 'button';
      card.innerHTML = '<canvas width="180" height="180" aria-hidden="true"></canvas>';
      Renderer.drawThumbnail(card.firstChild, id);
      function selectCard() {
        if (id !== previewSuit) cycleSuit(i - suitIds.indexOf(previewSuit));
      }
      // 연속 스와이프 직후 브라우저가 합성 클릭을 생략해도 터치 선택은 처리한다.
      card.addEventListener('pointerup', function (ev) {
        if (!ev.isPrimary || ev.pointerType !== 'touch') return;
        if (card.contains(document.elementFromPoint(ev.clientX, ev.clientY))) selectCard();
      });
      card.addEventListener('click', selectCard);
      dom.suitIndex.appendChild(card);
    });

    var stage = dom.lobbyScreen.querySelector('.suit-nav');
    var startX, startY, pointerId;
    stage.addEventListener('pointerdown', function (ev) {
      if (!ev.isPrimary || ev.button !== 0 || ev.target.closest('button')) return;
      pointerId = ev.pointerId;
      startX = ev.clientX;
      startY = ev.clientY;
      stage.setPointerCapture(pointerId);
    });
    stage.addEventListener('pointerup', function (ev) {
      if (ev.pointerId !== pointerId) return;
      var dx = ev.clientX - startX;
      if (Math.abs(dx) > Math.max(36, stage.clientWidth * 0.12) && Math.abs(dx) > Math.abs(ev.clientY - startY)) {
        cycleSuit(dx < 0 ? 1 : -1);
      }
    });
    stage.addEventListener('lostpointercapture', function () { pointerId = null; });
  }

  function cycleSuit(step) {
    if (state.mode !== 'lobby' || !dom.shopModal.classList.contains('hidden')) return;
    Audio.unlock();
    Audio.playUiClick();
    previewSuit = suitIds[(suitIds.indexOf(previewSuit) + step + suitIds.length) % suitIds.length];
    saveData.selectedSuit = previewSuit;
    persistSaveData();
    updateLobbyStatsUI();
  }

  function cycleDifficulty() {
    if (state.mode !== 'lobby') return;
    Audio.unlock();
    Audio.playUiClick();
    var nextIdx = (diffIds.indexOf(saveData.difficulty) + 1) % diffIds.length;
    saveData.difficulty = diffIds[nextIdx];
    persistSaveData();
    updateLobbyStatsUI();
  }

  function launchSelectedSuit() {
    if (state.mode !== 'lobby') return;
    saveData.selectedSuit = previewSuit;
    persistSaveData();
    startNewGame();
  }

  function updateLobbyStatsUI() {
    var s = Data.SUITS[previewSuit];
    dom.suitName.textContent = s.name;
    dom.suitRole.textContent = s.role;
    dom.suitWeapon.textContent = Progress.weapon(s.id, s.weapon, 1, false).name;
    dom.suitStats.textContent = s.passiveDesc || '균형 잡힌 화력과 기동성';
    for (var i = 0; i < suitIds.length; i++) {
      var card = dom.suitIndex.children[i];
      var id = suitIds[i];
      card.setAttribute('aria-pressed', id === previewSuit ? 'true' : 'false');
      card.setAttribute('aria-label', Data.SUITS[id].name);
    }

    var diff = Data.DIFFICULTIES[saveData.difficulty] || Data.DIFFICULTIES[Data.DEFAULT_DIFFICULTY];
    dom.btnDifficulty.dataset.rank = diffIds.indexOf(diff.id) + 1;
    dom.btnDifficulty.style.setProperty('--tier', diff.badgeColor);
    dom.diffName.textContent = diff.koName;
    var payout = diff.creditMult * (saveData.modeKey === 'hardcore' ? 1.5 : 1);
    dom.diffReward.textContent = '×' + payout.toFixed(2).replace(/\.00$/, '.0');
    dom.btnDifficulty.setAttribute('aria-label', '난이도 변경, 현재 ' + diff.koName + ', 보상 ' + payout + '배');

    var mode = Data.MODES[saveData.modeKey];
    dom.modeName.textContent = mode.name;
    dom.modeHint.textContent = mode.hint;
    dom.gameMode.setAttribute('aria-label', '모드 변경, 현재 ' + mode.name);
    dom.startLabel.textContent = '출격하기';
    dom.statBestTime.textContent = formatTime(saveData.bestTime);
    dom.statBestKills.textContent = saveData.bestKills.toLocaleString();
    dom.statTotalCredits.textContent = saveData.credits.toLocaleString();
  }

  // 강화 카드와 같은 장비 도형을 사용하고, 아이콘 하단에 현재 레벨을 표시한다.
  function slotRow(items, catalog, capacity) {
    var html = '';
    for (var i = 0; i < capacity; i++) {
      var item = items[i];
      if (!item) {
        html += '<div class="hud-slot empty" aria-hidden="true"></div>';
        continue;
      }
      var def = catalog === Data.WEAPONS ? Progress.weapon(state.suit.id, item.id, item.level, item.evolved) : catalog[item.id];
      var label = (item.path ? item.path[0] : def.name) + (item.evolved ? ' 진화' : ' Lv.' + item.level);
      var ticks = '';
      if (!item.evolved) {
        for (var n = 0; n < catalog[item.id].levels.length; n++) {
          ticks += n < item.level ? '<i class="on"></i>' : '<i></i>';
        }
      }
      html += '<div class="hud-slot filled' + (item.evolved ? ' evolved' : '') +
        '" role="img" aria-label="' + label + '" style="--gear:' + def.color + '">' +
        equipmentIcon(item.path ? item.path[1] : def.shortCode) + '<span>' + ticks + '</span></div>';
    }
    return html;
  }

  function updateHudSlots() {
    dom.weaponSlots.innerHTML = slotRow(state.weapons, Data.WEAPONS, Data.CONFIG.maxWeaponSlots);
    dom.moduleSlots.innerHTML = slotRow(state.modules, Data.MODULES, Data.CONFIG.maxModuleSlots);
  }

  function setText(node, value) {
    if (node && node.textContent !== value) node.textContent = value;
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
    if (state.focusBoss) updateBossHud();
    var p = state.player;
    var xpPct = Math.min(100, Math.round((p.xp / Math.max(1, p.nextXp)) * 100));
    if (dom.xpBarFill.meter !== xpPct) {
      dom.xpBarFill.meter = xpPct;
      dom.xpBarFill.style.width = xpPct + '%';
      dom.xpBarFill.parentElement.setAttribute('aria-valuenow', String(xpPct));
    }
    setText(dom.hudLevel, 'LV. ' + pad2(p.level));
    setText(dom.hudTimer, formatTime(state.time));
    var hp = Math.max(0, Math.ceil(p.hp));
    setText(dom.hudHpText, 'HP ' + hp + ' / ' + p.maxHp);
    var health = dom.hudHpText.parentElement;
    var hpPct = Math.min(100, Math.ceil(hp / Math.max(1, p.maxHp) * 100));
    if (health.meter !== hpPct) {
      health.meter = hpPct;
      health.style.setProperty('--hp', hpPct + '%');
    }
    health.classList.toggle('critical', state.lowHpWarned);
    setText(dom.hudKills, state.runStats.kills.toLocaleString());
    setText(dom.hudRunCredits, state.runStats.credits.toLocaleString());

    var chapter = Data.CHAPTERS[state.chapter];
    var progress = state.endless ? '∞ ' : state.modeKey === 'rush' ? Math.max(1, state.encounter) + '/' + Data.EVENTS.length + ' ' :
      'CH.' + (state.chapter + 1) + ' ';
    setText(dom.chapter, progress + chapter.name);
    dom.chapter.style.color = chapter.color;
    setText(dom.coreInfo, state.graze > 0 ? 'GRAZE  +3' : state.cores.length || state.links.length ?
      '흡수 ' + state.cores.length + '　합체 ' + state.links.length : '');
    setText(dom.notice, state.flashTime > 0 ? state.flashMessage : '');
    var awake = state.awake;
    var ar = state.awakeCharge / Data.AWAKENING.max;
    skillMeter(dom.awaken, awake ? awake / state.awakeDuration : ar, !state.awakeUsed && ar >= 1,
      awake ? awake.toFixed(1) + 's' : state.awakeUsed ? '완료' : ar >= 1 ? 'READY' : Math.floor(ar * 100) + '%');
    dom.awaken.classList.toggle('active', awake > 0);
    dom.awaken.classList.toggle('spent', state.awakeUsed && !awake);
    var cd = p.dashCooldown;
    skillMeter(dom.dash, 1 - cd / p.dashMax, !cd, cd ? (Math.ceil(cd * 10) / 10).toFixed(1) + 's' : 'READY');

    var od = state.overdrive;
    var odMax = state.ultDuration || Data.OVERDRIVE.duration;
    var ratio = state.charge / Data.OVERDRIVE.maxCharge;
    skillMeter(dom.party, od ? od / odMax : ratio, !od && ratio >= 1,
      od ? od.toFixed(1) + 's' : (ratio >= 1 ? 'READY' : Math.floor(ratio * 100) + '%'));
    dom.party.classList.toggle('active', od > 0);

    dom.combo.classList.toggle('hidden', state.combo < 2);
    dom.combo.classList.toggle('fever', !!state.fever);
    setText(dom.combo.firstElementChild, state.fever ? 'FEVER COMBO' : 'COMBO');
    setText(dom.comboCount, '×' + state.combo);
    dom.combo.style.setProperty('--left', Math.max(0, (state.comboTime / Data.COMBO.windowSec) * 100) + '%');

    var buffMsg = '';
    if (state.awake) buffMsg = state.kit.awakening;
    else if (state.rails.length) buffMsg = '레일 포격 주의';
    else if (state.domainTimer > 0) buffMsg = '무량공처 전개  ' + state.domainTimer.toFixed(1) + 's';
    else if (state.buff > 0) buffMsg = '화력 증폭  ' + state.buff.toFixed(1) + 's';
    else if (p.kizaruHaste > 0) buffMsg = '광속 가속  ' + p.kizaruHaste.toFixed(1) + 's';
    setText(dom.buff, buffMsg);
  }

  /**
   * 다층(Multi-Layer) 보스 체력 게이지 HUD 업데이트
   * (남은 층수 ×N 배지 + 현재 장갑층 명칭 + 아래층 색상이 비치는 중첩 바 + 층별 파이프 표시)
   */
  function updateBossHud() {
    var mainBoss = null;
    var activeMajorCount = 0;
    for (var i = 0; i < state.bosses.length; i++) {
      var b = state.bosses[i];
      if (b.active && !b.isMiniBoss) {
        activeMajorCount++;
        if (!mainBoss || b.id === 'sentinel') mainBoss = b;
      }
    }
    state.focusBoss = mainBoss;
    if (!mainBoss) {
      dom.bossHud.classList.add('hidden');
      return;
    }
    dom.bossHud.classList.remove('hidden');

    var layersLeft = mainBoss.totalLayers - mainBoss.layerIndex;
    var colors = mainBoss.def.layerColors || ['#00E5FF', '#FFB800', '#FF1E56'];
    var curCol = colors[mainBoss.layerIndex % colors.length];
    var nextCol = layersLeft > 1 ? colors[(mainBoss.layerIndex + 1) % colors.length] : 'rgba(255,255,255,0.10)';

    var title = mainBoss.name + (activeMajorCount > 1 ? ' ×' + activeMajorCount : '');
    setText(dom.bossName, title);
    for (var pi = 0; pi < Tactics.parts.length; pi++) {
      var btn = dom.parts.children[pi];
      var focused = mainBoss.targetPart === pi;
      var value = Math.ceil(100 * mainBoss.parts[pi] / Math.round(mainBoss.maxHp * Tactics.parts[pi].portion));
      if (value !== btn.valuePct || focused !== btn.focused) {
        btn.disabled = value === 0;
        btn.valuePct = value;
        btn.focused = focused;
        btn.setAttribute('aria-pressed', String(focused));
        btn.style.setProperty('--part', value + '%');
      }
    }
    if (dom.bossLayerCount) setText(dom.bossLayerCount, '×' + layersLeft);
    if (dom.bossLayerName) {
      var lNames = mainBoss.def.layerNames;
      setText(dom.bossLayerName, lNames ? lNames[Math.min(mainBoss.layerIndex, lNames.length - 1)] : '');
    }

    var pct = Math.max(0, Math.min(100, (mainBoss.layerHp / Math.max(1, mainBoss.layerMaxHp)) * 100));
    dom.bossHpFill.style.width = pct + '%';
    dom.bossHpFill.style.background = curCol;
    if (dom.bossHpTrack) {
      dom.bossHpTrack.style.background = layersLeft > 1 ? nextCol + '55' : 'rgba(255,255,255,0.12)';
    }

    // 브라우저의 색상 직렬화 차이로 인해 피격 때마다 층 표시 DOM이 교체되지 않게 한다.
    var layerKey = mainBoss.id + '/' + layersLeft;
    if (dom.bossLayerPips && dom.bossLayerPips.layerKey !== layerKey) {
      dom.bossLayerPips.layerKey = layerKey;
      var pipsHtml = '';
      for (var p = 0; p < mainBoss.totalLayers; p++) {
        var activeLayer = p < layersLeft;
        var pCol = colors[(mainBoss.totalLayers - 1 - p) % colors.length];
        pipsHtml += '<i class="' + (activeLayer ? 'on' : 'off') + '" style="' + (activeLayer ? 'background:' + pCol : '') + '"></i>';
      }
      dom.bossLayerPips.innerHTML = pipsHtml;
    }
  }

  var equipmentIcon = window.IronGame.icon;

  function renderLevelUpCardsUI(cards) {
    dom.levelupCards.innerHTML = cards.map(window.IronGame.Cards.html).join('');
    dom.levelupModal.firstElementChild.scrollTop = 0;
    var nodes = dom.levelupCards.querySelectorAll('.upgrade-card');
    for (var n = 0; n < nodes.length; n++) {
      nodes[n].addEventListener('click', function (ev) {
        var idx = Number(ev.currentTarget.getAttribute('data-card-index'));
        selectLevelUpCard(idx);
      });
    }
  }

  var showedControls = false;
  function showJarvisToast(key) {
    var list = Data.JARVIS_LINES[key];
    if (!list || list.length === 0) return;
    var msg = list[Math.floor(Math.random() * list.length)];
    // 새로 연 페이지에서 첫 출격에만 기기별 조작법을 안내한다.
    if (!showedControls && key.indexOf('start') === 0) {
      showedControls = true;
      var touch = window.matchMedia('(pointer: coarse)').matches;
      msg = touch ? '드래그 이동 · 전방 자동 사격 · 붉은 탄 피하기' :
        'WASD 이동 · Space 대시 · Q 궁극기 · R 각성 · P 정지';
    }
    dom.toastMessage.textContent = msg.replace(/^J\.A\.R\.V\.I\.S\.:\s*/, '');
    dom.jarvisToast.classList.remove('hidden');
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () {
      dom.jarvisToast.classList.add('hidden');
    }, Data.SCENE.toastSec * 1000);
  }

  function showWarningBanner(text, id) {
    var def = Data.BOSSES[id];
    dom.warningBanner.classList.toggle('rush-banner', !def);
    dom.warningBanner.classList.toggle('cut-in', !!def);
    var layerTag = def && def.layers > 1 ? ' · ' + def.layers + '층 장갑' : '';
    dom.warningBanner.innerHTML =
      '<small>J.A.R.V.I.S. &nbsp; // &nbsp; ' + (def ? 'MULTI-LAYER BOSS' + layerTag : 'THREAT DETECTED') + '</small>' +
      '<strong>' + (def ? def.name : '스웜 러시') + '</strong>' +
      '<span>' + text + '</span>';
    dom.warningBanner.classList.remove('hidden');
    if (state.bannerTimer) window.clearTimeout(state.bannerTimer);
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
      state.joystick.originX = state.joystick.knobX = x;
      state.joystick.originY = state.joystick.knobY = y;
      state.joystick.dx = state.joystick.dy = 0;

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
        state.joystick.dx = state.joystick.dy = 0;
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

    canvasEl.addEventListener('touchmove', function (ev) {
      ev.preventDefault();
    }, { passive: false });

    window.addEventListener('contextmenu', function (ev) {
      if (ev.target === canvasEl) ev.preventDefault();
    });

    window.addEventListener('keydown', function (ev) {
      keys[ev.code] = true;
      Audio.unlock();

      if (ev.repeat) {
        if (state.mode === 'playing') ev.preventDefault();
        return;
      }
      if (state.mode === 'lobby' && dom.shopModal.classList.contains('hidden') && (ev.code === 'ArrowLeft' || ev.code === 'ArrowRight')) {
        cycleSuit(ev.code === 'ArrowRight' ? 1 : -1);
      }
      if (state.mode === 'playing') {
        if (ev.code === 'Space' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
          ev.preventDefault();
          dash();
        } else if (ev.code === 'KeyQ' || ev.code === 'KeyE') {
          ev.preventDefault();
          abilities.launch();
        } else if (ev.code === 'KeyR') {
          ev.preventDefault();
          abilities.awaken();
        } else if (ev.code === 'KeyT' && state.focusBoss) {
          selectPart(Tactics.nextPart(state.focusBoss, state.focusBoss.targetPart + 1));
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
      if (document.hidden && state.mode === 'playing') togglePause();
    });

    window.addEventListener('resize', function () {
      Renderer.resize();
      if (state.field) {
        var field = Tactics.field(Renderer.getViewport());
        state.player.y *= field.height / state.field.height;
        state.field = field;
        state.camera.y = field.height / 2;
        Tactics.contain(state.player, field);
      }
      lastMode = '';
    });

    dom.btnStartGame.addEventListener('click', launchSelectedSuit);
    dom.prevSuit.addEventListener('click', function () { cycleSuit(-1); });
    dom.nextSuit.addEventListener('click', function () { cycleSuit(1); });
    dom.gameMode.addEventListener('click', function () {
      if (state.mode !== 'lobby') return;
      Audio.unlock(); Audio.playUiClick();
      var keys = Object.keys(Data.MODES);
      saveData.modeKey = keys[(keys.indexOf(saveData.modeKey) + 1) % keys.length];
      persistSaveData();
      updateLobbyStatsUI();
    });
    ['music', 'sfx', 'opacity'].forEach(function (key) {
      dom[key].addEventListener('input', function () {
        saveData[key] = Number(dom[key].value);
        dom[key].nextElementSibling.textContent = saveData[key] + '%';
        Audio.levels(saveData.music, saveData.sfx);
        syncEffects();
        persistSaveData();
      });
    });
    if (dom.btnDifficulty) dom.btnDifficulty.addEventListener('click', cycleDifficulty);
    dom.reroll.addEventListener('click', rerollCards);
    bindSkill(dom.dash, dash);
    bindSkill(dom.party, abilities.launch);
    bindSkill(dom.awaken, abilities.awaken);
    dom.parts.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-part]');
      if (btn) selectPart(Number(btn.dataset.part));
    });
    dom.lab.addEventListener('click', function (ev) {
      var tab = ev.target.closest('[data-tab]');
      if (!tab) return;
      labTab = tab.dataset.tab;
      dom.shopList.scrollTop = 0;
      renderShopUI();
    });
    dom.shopList.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-node]');
      if (!btn || btn.disabled || labTab !== 'talents') return;
      var record = saveData.records[previewSuit];
      var index = Number(btn.dataset.node);
      var delta = Number(btn.dataset.delta);
      var value = record.points[index] + delta;
      if (value < 0 || value > 2 || (delta > 0 && !Progress.remaining(record))) return;
      record.points[index] = value;
      persistSaveData();
      Audio.playUiClick();
      renderShopUI();
    });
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

    dom.reduceFx.addEventListener('change', function () {
      saveData.reducedEffects = dom.reduceFx.checked;
      syncEffects();
      persistSaveData();
    });
    dom.cinema.addEventListener('change', function () {
      saveData.cutIns = dom.cinema.checked;
      syncEffects();
      if (!state.showCutIns) state.cutIn = 0;
      persistSaveData();
    });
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

  function mainLoop(nowMs) {
    if (!lastFrameTime) lastFrameTime = nowMs;
    var dt = Math.min(Math.max((nowMs - lastFrameTime) / 1000, 0), Data.CONFIG.maxDt);
    lastFrameTime = nowMs;

    if (state.mode === 'lobby') {
      Renderer.renderLobbyPreview(nowMs * 0.001, dt, previewSuit);
    } else {
      if (state.mode === 'playing') {
        var frozen = Math.min(state.hitStop, dt);
        state.hitStop -= frozen;
        dt -= frozen;
        if (state.execution > 0) {
          state.execution = Math.max(0, state.execution - dt);
          var elapsed = dt * (state.reducedEffects ? 1 : 0.37);
          updateVfxAndCamera(elapsed);
          Effects.update(state, elapsed);
          if (!state.execution && state.pendingChapter !== null) {
            enterChapter(state.pendingChapter);
            state.pendingChapter = null;
          }
          dt = 0;
        } else if (state.cutIn > 0) {
          state.cutIn = Math.max(0, state.cutIn - dt);
          dt = 0;
        } else if (state.warp > 0) {
          state.warp = Math.max(0, state.warp - dt);
          dt = 0;
        } else if (state.perfectTime > 0) {
          state.perfectTime = Math.max(0, state.perfectTime - dt);
          dt *= Data.PERFECT.slowRate;
        }
        if (dt > 0) updateGameplay(dt);
      } else {
        dt = 0;
      }
      if (state.mode === 'playing' || state.mode !== lastMode) {
        dom.hudLayer.classList.toggle('cinematic', (state.warp > 0 && !state.execution) ||
          (state.showCutIns && state.overdrive > 0 && state.ultDuration - state.overdrive < 0.46));
        Renderer.renderGame(state, dt);
      }
    }
    lastMode = state.mode;
    window.requestAnimationFrame(mainLoop);
  }

  function cacheDomElements() {
    var ids = {
      gameMode: 'btn-mode', modeName: 'mode-name', modeHint: 'mode-hint', coreInfo: 'hud-cores',
      opacity: 'fx-opacity', music: 'music-level', sfx: 'sfx-level',
      parts: 'boss-parts', chapter: 'hud-chapter', notice: 'combat-notice', awaken: 'btn-awaken',
      levelHeading: 'levelup-heading', loadout: 'pause-loadout', cinema: 'cinema-enabled', reduceFx: 'reduced-effects',
      awards: 'run-awards', extra: 'extra-stats', lab: 'lab-nav',
      prevSuit: 'suit-prev', nextSuit: 'suit-next', suitName: 'suit-name',
      suitRole: 'suit-role', suitWeapon: 'suit-weapon', suitStats: 'suit-stats',
      suitIndex: 'suit-index', startLabel: 'start-label', saveNotice: 'save-notice',
      diffName: 'diff-name', diffReward: 'diff-reward', btnDifficulty: 'btn-difficulty', hudDiffBadge: 'hud-diff-badge',
      dash: 'btn-dash', dashLabel: 'dash-label',
      party: 'btn-overdrive', overdriveLabel: 'overdrive-label',
      combo: 'hud-combo', comboCount: 'combo-count', buff: 'hud-buff',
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
      bossLayerCount: 'boss-layer-count',
      bossLayerName: 'boss-layer-name',
      bossLayerPips: 'boss-layer-pips',
      bossHpTrack: 'boss-hp-track',
      bossHpFill: 'boss-hp-fill',
      hudKills: 'hud-kills',
      btnPause: 'btn-pause',
      btnHudMute: 'btn-hud-mute',
      hudRunCredits: 'hud-run-credits',
      warningBanner: 'warning-banner',
      jarvisToast: 'jarvis-toast', toastMessage: 'toast-message',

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
    combat = { target: forwardTarget, heal: healPlayer, shot: spawnPlayerProjectile,
      line: hitLine, area: damageArea, clear: clearShots, charge: chargeArc };
    abilities = window.IronGame.createAbilities(state, {
      nearest: findNearestTarget, boss: nearestBoss, shot: spawnPlayerProjectile, clear: clearShots,
      beam: spawnLightningVfx, line: hitLine, wave: spawnShockwave, area: damageArea, purple: shootPurple,
      hud: updateHudNumbers, recompute: recomputePlayerStats, message: flashMessage, shake: triggerShake,
      charge: chargeArc, addAwake: addAwake
    });

    cacheDomElements();
    loadSaveData();
    Audio.setMuted(saveData.muted);
    syncMuteButtons();

    Renderer.init(dom.canvas);
    dom.parts.innerHTML = Tactics.parts.map(function (part, index) {
      return '<button type="button" data-part="' + index + '" aria-label="' + part.name + ' 조준 · ' +
        part.effect + '" title="' + part.effect + '">' + part.name + '</button>';
    }).join('');
    setupRoster();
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
