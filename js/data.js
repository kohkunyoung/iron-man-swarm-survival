/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/data.js — v3.0 MULTIVERSE OVERLORD 기획·밸런스·캐릭터·보스 순수 데이터 모듈
 *
 * [GPT / Codex / 기획자 협업 가이드]
 * 이 파일은 게임 로직(js/game.js)과 완전히 분리된 순수 데이터 테이블입니다.
 * 난이도 배율, 캐릭터(아이언맨 슈트·키자루·고죠 사토루), 전용 무기·진화,
 * 다층(Multi-Layer) 보스 패턴, 웨이브 스폰량, 상점 가격을 이 파일에서 바로 조정할 수 있습니다.
 */
window.IronGame = window.IronGame || {};

window.IronGame.Data = {
  // 기본 메타 정보
  META: {
    title: 'IRON MAN: SWARM SURVIVAL',
    koTitle: '아이언맨: 스웜 서바이벌',
    version: '3.0.0',
    edition: 'OVERLORD',
    targetSurvivalSec: 300 // 목표 생존 시간: 5분 (300초)
  },

  // 핵심 색상 팔레트 (아군과 적 공격 색상을 명확히 분리)
  PALETTE: {
    bgDark: '#080B14',         // 밤도시 심연 배경
    bgMid: '#0E1525',          // 젖은 아스팔트 미드톤
    armorRed: '#C81E2B',       // 아이언맨 크림슨 레드
    armorGold: '#F5C542',      // 아이언맨 티타늄 골드
    arcCyan: '#00E5FF',        // 아크 리액터 & 자비스 홀로그램 시안
    kizaruGold: '#FFE94D',     // 키자루 번쩍번쩍 광자 골드
    gojoBlue: '#38B6FF',       // 고죠 사토루 술식순전 창(蒼)
    gojoRed: '#FF2E63',        // 고죠 사토루 술식반전 혁(赫)
    gojoPurple: '#B54CFF',     // 고죠 사토루 허식 자(茈)
    ultronMetal: '#4B5563',    // 울트론 건메탈 바디
    ultronRed: '#FF3B30',      // 울트론 크림슨 광학 코어
    enemyDanger: '#FF1E56',    // 적 탄환 고대비 스칼렛 코어
    enemyWarn: '#FF6B00',      // 적 돌진/조준 고대비 오렌지-마젠타 경고
    warningMagenta: '#FF2A85', // 보스 위험 경고
    xpCyan: '#00E5FF',         // 소형 에너지 코어 (XP)
    healGreen: '#39FF14',      // 중형 코어 & 리페어 회복 애시드 그린
    electricGold: '#FFE600',   // 치명타 & 스타크 크레딧 & 대형 코어
    white: '#FFFFFF'           // 피격 플래시 및 코어 하이라이트
  },

  // 엔진 성능 상한 및 시스템 상수
  CONFIG: {
    saveKey: 'ironman_swarm_save_v1', // localStorage 저장 키 (v1/v2 완벽 호환)
    maxDt: 0.05,                      // 프레임 델타타임 상한 (초)
    hitFlashDuration: 0.07,           // 적 피격 시 화이트 플래시 지속시간 (초)
    maxBosses: 10,                    // 동시 보스 상한 (트윈 보스 & 무한 모드 포함)
    maxDecals: 24,                    // 바닥 그을음 수
    maxZones: 48,                     // 폭격 예고 원 수
    maxTrail: 14,                     // 캐릭터 이동/대시 잔상 수
    maxBolts: 28,                     // 연쇄 번개 & 광속 레이저 빔 효과 풀
    maxRings: 24,                     // 충격파 & 참격 링 풀
    maxSpecialOrbs: 16,               // 고죠 창(Blue)/혁(Red)/허식 자(Purple) & 키자루 거울 광선 풀
    pixelBudget: 1100000,             // 캔버스 해상도 상한 (모바일 60fps 보장)
    maxEnemies: 190,                  // 일반 적 동시 존재 최대 수
    maxProjectiles: 240,              // 플레이어 + 적 투사체 최대 수
    maxParticles: 170,                // 폭발·스파크 파티클 최대 수
    maxDamageTexts: 50,               // 플로팅 데미지 숫자 최대 수
    maxCores: 160,                    // 바닥 에너지 코어 상한 (초과 시 상위 코어로 무손실 병합)
    maxPickups: 60,                   // 크레딧·특수 아이템 드롭 최대 수
    maxWeaponSlots: 5,                // 무기 동시 보유 최대 슬롯
    maxModuleSlots: 5,                // 보조 모듈 동시 보유 최대 슬롯
    spawnMargin: 75,                  // 화면 바깥 스폰 여백 (px)
    despawnDistance: 980,             // 플레이어로부터 멀어진 일반 적 재배치 거리 (px)
    tileSize: 512                     // 밤도시 무한 스크롤 오프스크린 타일 크기 (px)
  },

  /**
   * 난이도 선택 시스템 (로비에서 즉시 전환 가능, 기본값: 상향된 STANDARD, 숙련자용 OVERLOAD / APOCALYPSE)
   */
  DEFAULT_DIFFICULTY: 'standard',
  DIFFICULTIES: {
    standard: {
      id: 'standard',
      name: 'STANDARD',
      koName: '작전 표준',
      badgeColor: '#00E5FF',
      enemyHpMult: 1.22,      // v2.0 대비 기본 적 체력 22% 상향
      enemyDmgMult: 1.15,     // 적 공격력 15% 상향
      enemySpeedMult: 1.06,   // 적 기동성 및 탄속 소폭 상향
      spawnRateMult: 1.15,    // 웨이브 물량 스폰 가속
      bossHpMult: 1.15,       // 다층 보스 체력 보정
      creditMult: 1.00,
      desc: '강화된 스웜 물량과 다층 보스가 등장하는 표준 전장'
    },
    overload: {
      id: 'overload',
      name: 'OVERLOAD',
      koName: '오버로드 (고난도)',
      badgeColor: '#FFB800',
      enemyHpMult: 1.68,
      enemyDmgMult: 1.38,
      enemySpeedMult: 1.15,
      spawnRateMult: 1.32,
      bossHpMult: 1.50,
      creditMult: 1.45,
      desc: '적 체력·탄속·물량 대폭 상승 · 크레딧 보상 +45%'
    },
    apocalypse: {
      id: 'apocalypse',
      name: 'APOCALYPSE',
      koName: '아포칼립스 (극한)',
      badgeColor: '#FF2A6D',
      enemyHpMult: 2.30,
      enemyDmgMult: 1.65,
      enemySpeedMult: 1.24,
      spawnRateMult: 1.50,
      bossHpMult: 2.00,
      creditMult: 2.00,
      desc: '극한의 탄막 지옥과 초고밀도 스웜 · 크레딧 보상 2배'
    }
  },

  /**
   * 출격 캐릭터 & 슈트 격납고 (아이언맨 3종 + 원피스 키자루 + 주술회전 고죠 사토루)
   * - 키자루와 고죠 사토루는 즉시 플레이 가능하도록 기본 해금(cost: 0) 제공
   */
  DEFAULT_SUIT: 'interceptor',
  SUITS: {
    // 1. 아이언맨 기본형
    interceptor: {
      id: 'interceptor',
      archetype: 'ironman',
      name: 'Mk-스웜 인터셉터',
      role: '스타크 표준 밸런스형',
      code: 'MK · SWARM',
      cost: 0,
      weapon: 'repulsor',
      dashLabel: 'DASH',
      overdriveLabel: 'OVERDRIVE',
      passiveDesc: '균형 잡힌 비행 기동과 하우스 파티 드론 지원',
      hp: 1.00, speed: 1.00, blast: 1.00, crit: 0.00, dash: 1.00,
      palette: { dark: '#50091a', body: '#ce1726', light: '#ff6450', trim: '#ffbb42', shine: '#fff3ad' }
    },

    // 2. 원피스 해군 대장 키자루 (보르살리노 · 번쩍번쩍 열매)
    kizaru: {
      id: 'kizaru',
      archetype: 'kizaru',
      name: '보르살리노 (키자루)',
      role: '번쩍번쩍 열매 · 광속 섬광형',
      code: 'ADM · KIZARU',
      cost: 0, // 즉시 선택 플레이 가능
      weapon: 'pika_laser',
      dashLabel: '팔척경',
      overdriveLabel: '천총운검',
      passiveDesc: '야타의 거울 굴절 광속 이동 · 대시 후 2.4초간 공속 +25%',
      hp: 1.04, speed: 1.20, blast: 1.15, crit: 0.12, dash: 0.72,
      palette: { dark: '#5c4304', body: '#eab308', light: '#fef08a', trim: '#f8fafc', shine: '#ffffff' }
    },

    // 3. 주술회전 고죠 사토루 (무하한 주술 & 육안)
    gojo: {
      id: 'gojo',
      archetype: 'gojo',
      name: '고죠 사토루',
      role: '무하한 주술 · 공간 지배형',
      code: 'JJK · SATORU',
      cost: 0, // 즉시 선택 플레이 가능
      weapon: 'limitless',
      dashLabel: '공간도약',
      overdriveLabel: '무량공처',
      passiveDesc: '무하한 역장(근접 적·탄환 58% 감속) · 영역전개 시 전장 시간 정지',
      hp: 1.08, speed: 1.14, blast: 1.28, crit: 0.15, dash: 0.80,
      infinityRadius: 74,     // 무하한 근접 감속 역장 반경 (px)
      infinitySlow: 0.42,     // 역장 내부 적 및 적 탄환 속도 배율 (58% 감속)
      palette: { dark: '#090d1a', body: '#161f38', light: '#3b82f6', trim: '#e2e8f0', shine: '#7dd3fc' }
    },

    // 4. 워머신 패트리어트 (중화기 폭격형)
    patriot: {
      id: 'patriot',
      archetype: 'ironman',
      name: '워머신 패트리어트',
      role: '중화기 탄막 폭격형',
      code: 'WM · PATRIOT',
      cost: 350,
      weapon: 'missile',
      dashLabel: 'DASH',
      overdriveLabel: 'OVERDRIVE',
      passiveDesc: '폭발 반경 +25% · 최대 HP +22%',
      hp: 1.22, speed: 0.95, blast: 1.25, crit: 0.00, dash: 1.00,
      palette: { dark: '#0b121e', body: '#414f63', light: '#9bb2ce', trim: '#9aacbf', shine: '#effaff' }
    },

    // 5. 실버 센츄리온 (초고속 블레이드형)
    centurion: {
      id: 'centurion',
      archetype: 'ironman',
      name: '실버 센츄리온',
      role: '초고속 아크 블레이드형',
      code: 'SC · SILVER',
      cost: 500,
      weapon: 'barrier',
      dashLabel: 'DASH',
      overdriveLabel: 'OVERDRIVE',
      passiveDesc: '이동속도 +15% · 치명타 +12% · 대시 쿨타임 -25%',
      hp: 1.00, speed: 1.15, blast: 1.00, crit: 0.12, dash: 0.75,
      palette: { dark: '#540c29', body: '#ba0b34', light: '#ff4d68', trim: '#bbcadd', shine: '#f9ffff' }
    }
  },

  // 부스터 대시 / 팔척경 광속 이동 / 무하한 공간 도약
  DASH: {
    aimRange: 490,
    cooldown: 3.1,
    duration: 0.16,
    distance: 136,
    invincible: 0.30,
    trailInterval: 0.016,
    trailLife: 0.24,
    ringRadius: 102,
    // 키자루 팔척경(야타의 거울): 굴절 광속 순간이동 + 경로 타격
    kizaruDistance: 178,
    kizaruSlashDamage: 62,
    kizaruHasteSec: 2.4,
    kizaruHasteMult: 1.25,
    // 고죠 무하한 공간 압축 워프: 즉시 도약 + 착지 인력 파동
    gojoDistance: 165,
    gojoPulseRadius: 105,
    gojoPulseDamage: 58
  },

  // 캐릭터별 궁극기 (하우스 파티 프로토콜 / 천총운검·곡옥 / 영역전개 무량공처)
  OVERDRIVE: {
    name: '하우스 파티 프로토콜',
    maxCharge: 100,
    killCharge: 1.15,
    bossCharge: 14,
    chargePerXp: 0.08,
    duration: 6.0,
    count: 3,
    orbit: 74,
    rotation: 2.8,
    deploySec: 0.35,
    range: 500,
    bolt: { cooldown: 0.24, speed: 660, damage: 26, pierce: 2, size: 6, knockback: 42 },
    missile: { cooldown: 0.92, speed: 425, damage: 46, turnRate: 9, splashRadius: 64, size: 8, knockback: 90 },
    // 키자루 궁극기: 천총운검 회전 광검 + 상공 광자 기둥 폭격
    kizaru: {
      name: '천총운검 & 팔척경 극대 폭격',
      swordRadius: 132,
      swordDamage: 74,
      swordInterval: 0.16,
      rainInterval: 0.14,
      rainDamage: 68,
      rainRadius: 64
    },
    // 고죠 사토루 궁극기: 영역전개 무량공처 (전장 시간 정지 + 공간 절단 폭격)
    gojo: {
      name: '영역전개 · 무량공처',
      duration: 5.5,
      freezeFactor: 0.08,     // 적·보스·적 탄환 속도 92% 정지
      slashInterval: 0.20,    // 공간 절단 타격 주기
      slashCount: 4,          // 1회 절단 표적 수
      slashDamage: 92         // 표적당 방어 무시급 공간 절단 피해
    }
  },

  // 연속 처치 피버
  COMBO: {
    windowSec: 2.2,
    tiers: [
      { kills: 50, speed: 1.08, credits: 1.10 },
      { kills: 100, speed: 1.16, credits: 1.22 }
    ]
  },

  // 타격 히트스톱 & 크레이터 유지 시간
  IMPACT: { stopSec: 0.036, burstGap: 0.40, craterSec: 4.8, dockSec: 0.65 },

  // 레벨업 전술 재추첨
  REROLL: { free: 2, cost: 15, cards: 3 },

  // 살아있는 전장 오브젝트
  FIELD: {
    beacon: {
      name: '스타크 해킹 비콘', capacity: 2, interval: 45, lifetime: 80,
      minDistance: 200, maxDistance: 275, radius: 68,
      holdSec: 3, credits: 60, buffSec: 8, damageMult: 1.35
    },
    cell: {
      name: '불안정 울트론 에너지 셀', capacity: 14,
      firstSec: 6, interval: 12, lifetime: 52, cluster: 2,
      minDistance: 145, maxDistance: 225, spacing: 84, radius: 14,
      hp: 22, blast: 130, damage: 190, knockback: 300, chainDelay: 0.12,
      autoAimRadius: 100
    }
  },

  SCENE: {
    pixelsPerMeter: 10, parallax: 1.25, cutInSec: 2.6, toastSec: 2.3,
    chargeInterval: 0.035, chargeLife: 0.32, chargeRadius: 98
  },

  AUDIO: { bpm: 120, lookAhead: 0.105, pollMs: 25, master: 0.80, music: 0.30, sfx: 0.82 },

  // 플레이어 기본 스탯
  PLAYER_BASE: {
    maxHp: 120,
    moveSpeed: 218,
    damageMult: 1.0,
    cooldownMult: 1.0,
    minCooldownMult: 0.35,
    magnetRadius: 96,
    critChance: 0.08,
    critMult: 1.85,
    armor: 0,
    damageReduction: 0,
    xpMult: 1.0,
    creditMult: 1.0,
    hitRadius: 13,           // 탄막 회피 손맛을 위해 정밀 피격 반경 적용
    pickupRadius: 23,
    invincibleDuration: 0.46
  },

  // 레벨업 필요 경험치 곡선
  XP_CURVE: {
    base: 20,
    linear: 15,
    quad: 2.5
  },

  /**
   * 무기 7종 (공용 무기 5종 + 키자루 전용 광속 레이저 + 고죠 전용 무하한 창·혁)
   */
  WEAPONS: {
    // 1. 리펄서 빔
    repulsor: {
      id: 'repulsor',
      name: '리펄서 빔',
      shortCode: 'REP',
      color: '#00E5FF',
      evolveModule: 'jarvis_overclock',
      evolveId: 'unibeam',
      summary: '가장 가까운 적에게 플라즈마 테일을 남기는 고속 관통 볼트를 발사합니다.',
      levels: [
        { level: 1, damage: 19, cooldown: 0.66, count: 1, pierce: 1, speed: 580, size: 7, knockback: 55, desc: '고속 관통 플라즈마 볼트 1발 발사' },
        { level: 2, damage: 24, cooldown: 0.62, count: 2, pierce: 2, speed: 610, size: 7, knockback: 60, desc: '발사 수 2발 · 관통력 +1 · 피해 증가' },
        { level: 3, damage: 30, cooldown: 0.57, count: 2, pierce: 3, speed: 640, size: 8, knockback: 65, desc: '관통력 +1 · 연사력 및 피해 강화' },
        { level: 4, damage: 37, cooldown: 0.52, count: 3, pierce: 4, speed: 670, size: 8, knockback: 72, desc: '발사 수 3발 · 관통력 +1 · 피해 증가' },
        { level: 5, damage: 46, cooldown: 0.46, count: 4, pierce: 5, speed: 710, size: 9, knockback: 80, desc: '발사 수 4발 · 최대 출력 달성 (진화 준비)' }
      ]
    },

    // 2. 마이크로 미사일
    missile: {
      id: 'missile',
      name: '마이크로 미사일',
      shortCode: 'MSL',
      color: '#38BDF8',
      evolveModule: 'energy_recycler',
      evolveId: 'valkyrie_missile',
      summary: '유도 연기 궤적을 남기며 적을 추적해 다단 화염 폭발을 일으킵니다.',
      levels: [
        { level: 1, damage: 27, cooldown: 1.50, count: 2, splashRadius: 52, speed: 350, turnRate: 6.8, knockback: 75, desc: '유도 폭발 미사일 2발 발사' },
        { level: 2, damage: 34, cooldown: 1.38, count: 3, splashRadius: 60, speed: 370, turnRate: 7.2, knockback: 82, desc: '미사일 3발 · 폭발 반경 증가' },
        { level: 3, damage: 41, cooldown: 1.25, count: 4, splashRadius: 68, speed: 390, turnRate: 7.8, knockback: 90, desc: '미사일 4발 · 재장전 단축 및 화력 상승' },
        { level: 4, damage: 50, cooldown: 1.13, count: 5, splashRadius: 76, speed: 410, turnRate: 8.4, knockback: 98, desc: '미사일 5발 · 광역 폭발 반경 확대' },
        { level: 5, damage: 62, cooldown: 0.98, count: 7, splashRadius: 88, speed: 440, turnRate: 9.2, knockback: 110, desc: '미사일 7발 일제 사격 (진화 준비)' }
      ]
    },

    // 3. 아크 배리어
    barrier: {
      id: 'barrier',
      name: '아크 배리어',
      shortCode: 'ARC',
      color: '#00E5FF',
      evolveModule: 'arc_amplifier',
      evolveId: 'hyper_shield',
      summary: '초승달 플라즈마 검기 궤적을 그리며 주변 적을 베고 밀어냅니다.',
      levels: [
        { level: 1, damage: 16, hitInterval: 0.40, count: 2, orbitRadius: 68, orbSize: 13, rotSpeed: 3.0, knockback: 95, desc: '회전 아크 블레이드 2개 전개' },
        { level: 2, damage: 22, hitInterval: 0.36, count: 3, orbitRadius: 74, orbSize: 14, rotSpeed: 3.4, knockback: 105, desc: '블레이드 3개 · 회전 속도 및 피해 증가' },
        { level: 3, damage: 28, hitInterval: 0.33, count: 4, orbitRadius: 80, orbSize: 15, rotSpeed: 3.8, knockback: 115, desc: '블레이드 4개 · 궤도 및 검기 확대' },
        { level: 4, damage: 36, hitInterval: 0.30, count: 5, orbitRadius: 86, orbSize: 17, rotSpeed: 4.3, knockback: 125, desc: '블레이드 5개 · 고속 회전 타격' },
        { level: 5, damage: 45, hitInterval: 0.26, count: 6, orbitRadius: 92, orbSize: 19, rotSpeed: 4.9, knockback: 140, desc: '블레이드 6개 완전 방호진 (진화 준비)' }
      ]
    },

    // 4. 스마트 레이저
    laser: {
      id: 'laser',
      name: '스마트 레이저',
      shortCode: 'LZR',
      color: '#FFE600',
      evolveModule: 'booster_core',
      evolveId: 'orbital_laser',
      summary: '가까운 적에서 주변 적들로 다중 분기 방전되는 고전압 레이저입니다.',
      levels: [
        { level: 1, damage: 23, cooldown: 1.26, beams: 1, chains: 3, range: 255, chainRange: 150, knockback: 35, desc: '3회 연쇄되는 고출력 스마트 레이저 1줄기' },
        { level: 2, damage: 30, cooldown: 1.16, beams: 1, chains: 4, range: 270, chainRange: 160, knockback: 40, desc: '연쇄 수 4회 · 피해량 및 사거리 증가' },
        { level: 3, damage: 36, cooldown: 1.08, beams: 2, chains: 4, range: 285, chainRange: 170, knockback: 45, desc: '동시 발사 2줄기 · 다중 표적 타격' },
        { level: 4, damage: 45, cooldown: 0.98, beams: 2, chains: 6, range: 300, chainRange: 185, knockback: 50, desc: '연쇄 수 6회 · 연사 속도 및 출력 강화' },
        { level: 5, damage: 56, cooldown: 0.88, beams: 3, chains: 7, range: 325, chainRange: 200, knockback: 58, desc: '3줄기 × 7연쇄 고전압 폭격 (진화 준비)' }
      ]
    },

    // 5. EMP 쇼크웨이브
    emp: {
      id: 'emp',
      name: 'EMP 쇼크웨이브',
      shortCode: 'EMP',
      color: '#39FF14',
      evolveModule: 'titanium_armor',
      evolveId: 'hulkbuster',
      summary: '다중 전자기 파동을 방출해 적을 밀쳐내고 적 탄환을 소거합니다.',
      levels: [
        { level: 1, damage: 26, cooldown: 2.45, radius: 120, knockback: 165, slowSec: 0.9, clearBullets: true, desc: '주변 충격파 방출 · 넉백 및 적 탄환 소거' },
        { level: 2, damage: 34, cooldown: 2.25, radius: 140, knockback: 185, slowSec: 1.1, clearBullets: true, desc: '충격파 반경 확대 · 피해 및 감속 증가' },
        { level: 3, damage: 44, cooldown: 2.05, radius: 164, knockback: 205, slowSec: 1.3, clearBullets: true, desc: '방출 주기 단축 · 강력한 전자기 넉백' },
        { level: 4, damage: 57, cooldown: 1.85, radius: 190, knockback: 225, slowSec: 1.5, clearBullets: true, desc: '대형 EMP 펄스 · 광역 탄막 완전 차단' },
        { level: 5, damage: 74, cooldown: 1.65, radius: 220, knockback: 255, slowSec: 1.8, clearBullets: true, desc: '최대 반경 중력장 충격파 (진화 준비)' }
      ]
    },

    // 6. [키자루 전용] 광속 레이저 (번쩍번쩍 열매)
    pika_laser: {
      id: 'pika_laser',
      exclusiveSuit: 'kizaru',
      name: '광속 손가락 레이저',
      shortCode: 'PIKA',
      color: '#FFE94D',
      evolveModule: 'jarvis_overclock',
      evolveId: 'yasakani',
      summary: '검지 끝에서 빛의 속도로 황금 레이저를 쏘아 착탄 지점에 십자 광자 폭발을 일으킵니다.',
      levels: [
        { level: 1, damage: 26, cooldown: 0.72, beams: 2, range: 430, blastRadius: 42, knockback: 60, desc: '광속 황금 레이저 2줄기 + 십자 광자 폭발' },
        { level: 2, damage: 33, cooldown: 0.67, beams: 3, range: 450, blastRadius: 48, knockback: 66, desc: '광속 레이저 3줄기 · 폭발 반경 증가' },
        { level: 3, damage: 41, cooldown: 0.61, beams: 4, range: 470, blastRadius: 54, knockback: 72, desc: '광속 레이저 4줄기 · 조사 속도 강화' },
        { level: 4, damage: 50, cooldown: 0.56, beams: 5, range: 495, blastRadius: 60, knockback: 78, desc: '광속 레이저 5줄기 · 고밀도 황금 섬광' },
        { level: 5, damage: 62, cooldown: 0.50, beams: 7, range: 520, blastRadius: 68, knockback: 88, desc: '광속 레이저 7줄기 집중 포화 (팔척경 곡옥 진화 준비)' }
      ]
    },

    // 7. [고죠 사토루 전용] 무하한 술식 창(蒼) & 혁(赫)
    limitless: {
      id: 'limitless',
      exclusiveSuit: 'gojo',
      name: '술식순전 창 · 반전 혁',
      shortCode: 'INF',
      color: '#38B6FF',
      evolveModule: 'arc_amplifier',
      evolveId: 'hollow_purple',
      summary: '적들을 끌어모으는 인력 구체 『창(蒼)』과 폭발적으로 튕겨내는 『혁(赫)』을 교차 발동합니다.',
      levels: [
        { level: 1, blueDamage: 16, redDamage: 44, cooldown: 1.32, pullRadius: 105, redRadius: 74, duration: 1.05, count: 1, desc: '인력 구체 『창』 흡입 & 척력 『혁』 폭발 교차 발사' },
        { level: 2, blueDamage: 21, cooldown: 1.22, redDamage: 56, pullRadius: 118, redRadius: 84, duration: 1.15, count: 1, desc: '창 흡입 범위 확대 · 혁 충격파 화력 증가' },
        { level: 3, blueDamage: 27, cooldown: 1.12, redDamage: 70, pullRadius: 130, redRadius: 94, duration: 1.20, count: 2, desc: '창·혁 동시 전개 수 증가 · 주력 출력 상승' },
        { level: 4, blueDamage: 34, cooldown: 1.02, redDamage: 86, pullRadius: 144, redRadius: 106, duration: 1.28, count: 2, desc: '강력한 공간 압축 흡입 및 광역 척력 파열' },
        { level: 5, blueDamage: 44, cooldown: 0.92, redDamage: 108, pullRadius: 160, redRadius: 120, duration: 1.35, count: 3, desc: '극대 출력 창·혁 연격 (허식 『자』 진화 준비)' }
      ]
    }
  },

  /**
   * 보조 모듈 5종 (캐릭터 전용 무기와도 진화 시너지 공유)
   */
  MODULES: {
    titanium_armor: {
      id: 'titanium_armor',
      name: '티타늄 아머',
      shortCode: 'ARM',
      color: '#F5C542',
      partnerWeapon: 'emp',
      evolveId: 'hulkbuster',
      summary: '최대 HP와 방어력을 높이고 획득 즉시 체력을 소량 수리합니다.',
      levels: [
        { level: 1, maxHpBonus: 25, instantHeal: 25, armorBonus: 1, desc: '최대 HP +25 · 방어력 +1 · 즉시 HP 25 회복' },
        { level: 2, maxHpBonus: 55, instantHeal: 28, armorBonus: 2, desc: '최대 HP +55 · 방어력 +2 · 즉시 HP 28 회복' },
        { level: 3, maxHpBonus: 90, instantHeal: 32, armorBonus: 3, desc: '최대 HP +90 · 방어력 +3 · 즉시 HP 32 회복' },
        { level: 4, maxHpBonus: 130, instantHeal: 36, armorBonus: 4, desc: '최대 HP +130 · 방어력 +4 · 즉시 HP 36 회복' },
        { level: 5, maxHpBonus: 180, instantHeal: 45, armorBonus: 6, desc: '최대 HP +180 · 방어력 +6 · 즉시 HP 45 회복' }
      ]
    },

    booster_core: {
      id: 'booster_core',
      name: '부스터 코어',
      shortCode: 'BST',
      color: '#00E5FF',
      partnerWeapon: 'laser',
      evolveId: 'orbital_laser',
      summary: '비행 이동속도와 에너지 코어 자석 흡수 범위를 동시에 확장합니다.',
      levels: [
        { level: 1, speedPct: 0.09, magnetPct: 0.25, desc: '이동 속도 +9% · 코어 자석 범위 +25%' },
        { level: 2, speedPct: 0.17, magnetPct: 0.50, desc: '이동 속도 +17% · 코어 자석 범위 +50%' },
        { level: 3, speedPct: 0.25, magnetPct: 0.78, desc: '이동 속도 +25% · 코어 자석 범위 +78%' },
        { level: 4, speedPct: 0.33, magnetPct: 1.05, desc: '이동 속도 +33% · 코어 자석 범위 +105%' },
        { level: 5, speedPct: 0.42, magnetPct: 1.40, desc: '이동 속도 +42% · 코어 자석 범위 +140%' }
      ]
    },

    jarvis_overclock: {
      id: 'jarvis_overclock',
      name: '자비스 오버클럭',
      shortCode: 'JRV',
      color: '#00E5FF',
      partnerWeapon: 'repulsor',
      altPartners: [{ weapon: 'pika_laser', evolveId: 'yasakani' }],
      evolveId: 'unibeam',
      summary: '전투 연산을 가속해 모든 무기 및 술식·능력의 쿨타임을 감소시킵니다.',
      levels: [
        { level: 1, cooldownReduction: 0.08, desc: '모든 공격 쿨타임 -8%' },
        { level: 2, cooldownReduction: 0.15, desc: '모든 공격 쿨타임 -15%' },
        { level: 3, cooldownReduction: 0.22, desc: '모든 공격 쿨타임 -22%' },
        { level: 4, cooldownReduction: 0.29, desc: '모든 공격 쿨타임 -29%' },
        { level: 5, cooldownReduction: 0.36, desc: '모든 공격 쿨타임 -36%' }
      ]
    },

    arc_amplifier: {
      id: 'arc_amplifier',
      name: '아크 증폭기',
      shortCode: 'AMP',
      color: '#38BDF8',
      partnerWeapon: 'barrier',
      altPartners: [{ weapon: 'limitless', evolveId: 'hollow_purple' }],
      evolveId: 'hyper_shield',
      summary: '코어 출력을 증폭하여 공격력과 치명타 확률을 높입니다.',
      levels: [
        { level: 1, damagePct: 0.12, critBonus: 0.05, desc: '공격력 +12% · 치명타 확률 +5%' },
        { level: 2, damagePct: 0.24, critBonus: 0.10, desc: '공격력 +24% · 치명타 확률 +10%' },
        { level: 3, damagePct: 0.37, critBonus: 0.15, desc: '공격력 +37% · 치명타 확률 +15%' },
        { level: 4, damagePct: 0.50, critBonus: 0.20, desc: '공격력 +50% · 치명타 확률 +20%' },
        { level: 5, damagePct: 0.65, critBonus: 0.26, desc: '공격력 +65% · 치명타 확률 +26%' }
      ]
    },

    energy_recycler: {
      id: 'energy_recycler',
      name: '에너지 리사이클러',
      shortCode: 'RCY',
      color: '#39FF14',
      partnerWeapon: 'missile',
      evolveId: 'valkyrie_missile',
      summary: '회수한 코어를 정제해 경험치와 스타크 크레딧 획득량을 늘립니다.',
      levels: [
        { level: 1, xpPct: 0.16, creditPct: 0.20, desc: '경험치 획득 +16% · 스타크 크레딧 +20%' },
        { level: 2, xpPct: 0.32, creditPct: 0.40, desc: '경험치 획득 +32% · 스타크 크레딧 +40%' },
        { level: 3, xpPct: 0.48, creditPct: 0.60, desc: '경험치 획득 +48% · 스타크 크레딧 +60%' },
        { level: 4, xpPct: 0.64, creditPct: 0.80, desc: '경험치 획득 +64% · 스타크 크레딧 +80%' },
        { level: 5, xpPct: 0.85, creditPct: 1.05, desc: '경험치 획득 +85% · 스타크 크레딧 +105%' }
      ]
    }
  },

  /**
   * 오버차지 / 각성 진화 무기 7종
   */
  EVOLUTIONS: {
    unibeam: {
      id: 'unibeam',
      baseWeapon: 'repulsor',
      requiredModule: 'jarvis_overclock',
      name: '오버차지 유니빔',
      shortCode: 'UNI',
      color: '#00E5FF',
      desc: '나선 플라즈마 파동이 흐르는 초대형 연속 관통 유니빔과 연쇄 아크 폭발을 일으킵니다.',
      stats: {
        cooldown: 1.32,
        beamDuration: 0.56,
        tickInterval: 0.10,
        tickDamage: 42,
        beamLength: 640,
        beamWidth: 32,
        burstDamage: 50,
        burstRadius: 62,
        subBolts: 3,
        subBoltDamage: 36
      }
    },

    valkyrie_missile: {
      id: 'valkyrie_missile',
      baseWeapon: 'missile',
      requiredModule: 'energy_recycler',
      name: '스웜 발키리 미사일',
      shortCode: 'VLK',
      color: '#FFE600',
      desc: '황금 리본 궤적을 남기는 초고속 유도 미사일 편대를 난사하여 전장을 초토화합니다.',
      stats: {
        cooldown: 0.76,
        count: 10,
        damage: 68,
        splashRadius: 96,
        speed: 500,
        turnRate: 11.2,
        knockback: 120
      }
    },

    hyper_shield: {
      id: 'hyper_shield',
      baseWeapon: 'barrier',
      requiredModule: 'arc_amplifier',
      name: '하이퍼 아크 실드',
      shortCode: 'HYP',
      color: '#FFE600',
      desc: '초대형 고속 회전 플라즈마 검기 링이 적을 갈아버리고 적 탄환을 소멸시킵니다.',
      stats: {
        damage: 62,
        hitInterval: 0.19,
        count: 8,
        orbitRadius: 106,
        orbSize: 22,
        rotSpeed: 6.4,
        knockback: 165,
        blockBullets: true
      }
    },

    orbital_laser: {
      id: 'orbital_laser',
      baseWeapon: 'laser',
      requiredModule: 'booster_core',
      name: '오비탈 스톰 레이저',
      shortCode: 'ORB',
      color: '#00E5FF',
      desc: '궤도 위성 포털에서 다중 낙뢰 레이저를 폭격하고 8연쇄 분기 방전을 일으킵니다.',
      stats: {
        cooldown: 0.75,
        strikes: 4,
        chains: 8,
        damage: 70,
        strikeRadius: 58,
        range: 400,
        chainRange: 220,
        knockback: 70
      }
    },

    hulkbuster: {
      id: 'hulkbuster',
      baseWeapon: 'emp',
      requiredModule: 'titanium_armor',
      name: '헐크버스터 오버드라이브',
      shortCode: 'HBK',
      color: '#F5C542',
      desc: '거대 헐크버스터 장갑을 도킹해 주변 적을 감속·소각하고 중력 충격파를 방출합니다.',
      stats: {
        cooldown: 1.42,
        shockDamage: 112,
        shockRadius: 248,
        knockback: 300,
        auraRadius: 132,
        auraDps: 46,
        auraSlowFactor: 0.58,
        damageReduction: 0.25,
        clearBullets: true
      }
    },

    // 6. 키자루 전용 진화: 팔척경 곡옥 (야사카니의 곡옥)
    yasakani: {
      id: 'yasakani',
      baseWeapon: 'pika_laser',
      requiredModule: 'jarvis_overclock',
      name: '팔척경 곡옥 (야사카니)',
      shortCode: 'YSK',
      color: '#FFE94D',
      desc: '공중에 황금 거울 진을 전개해 무수한 광속 광탄(곡옥)과 굴절 레이저를 비처럼 쏟아붓습니다.',
      stats: {
        cooldown: 0.44,
        volleys: 11,          // 1회 사출되는 황금 곡옥 광탄 수
        beamBursts: 3,        // 동시 히트스캔 굴절 광선 수
        damage: 54,
        beamDamage: 68,
        speed: 780,
        splashRadius: 62,
        range: 540,
        knockback: 82
      }
    },

    // 7. 고죠 사토루 전용 진화: 허식 『자(茈)』 (Hollow Purple)
    hollow_purple: {
      id: 'hollow_purple',
      baseWeapon: 'limitless',
      requiredModule: 'arc_amplifier',
      name: '허식 『자 (茈)』',
      shortCode: 'PRP',
      color: '#B54CFF',
      desc: '순전 『창』과 반전 『혁』을 충돌시켜 경로상의 모든 적과 탄막을 소멸시키는 허식 구체를 날립니다.',
      stats: {
        cooldown: 1.25,
        orbSpeed: 310,
        orbRadius: 46,        // 거대 공간 소멸 구체 반경
        tickInterval: 0.09,   // 구체 접촉 다단 소멸 틱
        tickDamage: 76,
        pullRadius: 145,      // 구체 주변 미세 공간 흡입 반경
        life: 2.1,
        eraseBullets: true,   // 경로상 적 탄환 완전 소멸
        knockback: 95
      }
    }
  },

  /**
   * 일반 및 위협 엘리트 적군 7종 (기존 4종 상향 + 신규 위협 3종 추가)
   */
  ENEMIES: {
    // 1. 울트론 드론
    drone: {
      id: 'drone',
      name: '울트론 드론',
      hp: 34,
      speed: 78,
      damage: 11,
      radius: 14,
      mass: 1.0,
      knockbackResist: 0.12,
      xpType: 'small',
      creditChance: 0.09,
      rareChance: 0.011
    },

    // 2. 정찰 스파이더봇
    spider: {
      id: 'spider',
      name: '정찰 스파이더봇',
      hp: 20,
      speed: 144,
      damage: 9,
      radius: 10,
      mass: 0.65,
      knockbackResist: 0.0,
      xpType: 'small',
      creditChance: 0.07,
      rareChance: 0.009
    },

    // 3. 울트론 헤비 센티널
    heavy: {
      id: 'heavy',
      name: '울트론 헤비 센티널',
      hp: 155,
      speed: 52,
      damage: 20,
      radius: 22,
      mass: 2.6,
      knockbackResist: 0.70,
      xpType: 'medium',
      creditChance: 0.28,
      rareChance: 0.032
    },

    // 4. 터렛 슈터 (고대비 조준선 + 발사 직전 락온 섬광)
    turret: {
      id: 'turret',
      name: '터렛 슈터',
      hp: 58,
      speed: 70,
      damage: 12,
      radius: 15,
      mass: 1.2,
      knockbackResist: 0.25,
      stopRange: 245,
      fireCooldown: 2.50,
      aimDuration: 0.85,
      bulletSpeed: 248,
      bulletDamage: 15,
      bulletKind: 'enemy',
      xpType: 'medium',
      creditChance: 0.18,
      rareChance: 0.020
    },

    // 5. [신규] 블리츠 자폭 돌격봇 — 짧은 돌진 레인 예고 후 초고속 돌진!
    rusher: {
      id: 'rusher',
      name: '블리츠 어설터',
      hp: 46,
      speed: 96,
      damage: 19,
      radius: 13,
      mass: 1.1,
      knockbackResist: 0.35,
      chargeRange: 210,      // 이 거리 내 진입 시 돌진 예고 시작
      chargeWarnSec: 0.62,   // 주황색 화살표 돌진 레인 예고 시간
      chargeSec: 0.44,       // 초고속 돌진 지속 시간
      chargeSpeed: 420,      // 돌진 속도
      chargeCooldown: 2.6,
      xpType: 'medium',
      creditChance: 0.16,
      rareChance: 0.018
    },

    // 6. [신규] 이지스 실드 가드 — 전면 에너지 실드로 원거리 피해를 경감하며 전진
    shielder: {
      id: 'shielder',
      name: '이지스 실드 가드',
      hp: 210,
      speed: 58,
      damage: 21,
      radius: 20,
      mass: 2.8,
      knockbackResist: 0.78,
      frontShieldReduction: 0.45, // 전면 피격 시 피해 45% 경감
      xpType: 'medium',
      creditChance: 0.32,
      rareChance: 0.035
    },

    // 7. [신규] 레일 스나이퍼 — 장거리 정밀 조준 후 초고속 대구경 스칼렛 탄환 저격
    sniper: {
      id: 'sniper',
      name: '레일 스나이퍼',
      hp: 68,
      speed: 66,
      damage: 13,
      radius: 16,
      mass: 1.3,
      knockbackResist: 0.30,
      stopRange: 315,
      fireCooldown: 3.10,
      aimDuration: 1.05,
      bulletSpeed: 375,
      bulletDamage: 22,
      bulletKind: 'enemyFast',
      xpType: 'medium',
      creditChance: 0.24,
      rareChance: 0.025
    }
  },

  /**
   * 다층(Multi-Layer) 보스 시스템 데이터
   * - layers: 총 체력 층 수 (각 층이 파괴될 때마다 장갑 파편 폭발 + 탄막 소거 충격파 + 다음 층 패턴 해금!)
   * - layerNames: 현재 활성 층의 전술 상태명 (보스 HUD에 표시)
   */
  BOSSES: {
    // 러시 이벤트 포위 지휘 기체
    rush_carrier: {
      id: 'rush_carrier',
      name: '울트론 어설트 캐리어',
      isMiniBoss: true,
      layers: 1,
      patternInterval: 2.4, fanCount: 5, spread: 0.24, bulletSpeed: 215, bulletDamage: 15,
      hp: 1350,
      speed: 68,
      damage: 19,
      radius: 27,
      knockbackResist: 0.82,
      dropsCrate: true,
      creditReward: 40,
      coreCount: 6
    },

    // 1:00 1차 선봉 다층 보스 — 울트론 뱅가드 (2층 장갑)
    vanguard: {
      id: 'vanguard',
      name: '울트론 뱅가드',
      subtitle: '선봉 보스 · 중장갑 돌격기',
      layers: 2,
      layerNames: ['외장 돌격 실드', '오버클럭 어설트 코어'],
      layerColors: ['#00E5FF', '#FF3B30'],
      patternsByLayer: [
        ['dash', 'fan'],             // 1층(외장) 패턴
        ['dash', 'ring', 'barrage']  // 2층(코어 노출) 패턴
      ],
      barrage: { count: 3, spread: 88, radius: 46, warnSec: 1.12, stagger: 0.08, damage: 22 },
      fanCount: 7, fanSpread: 0.20, fanSpeed: 235, fanDamage: 16,
      firstAttack: 1.0,
      hp: 4600,
      speed: 84,
      damage: 20,
      radius: 31,
      knockbackResist: 0.86,
      dashTelegraphSec: 0.82,
      dashDuration: 0.52,
      dashSpeed: 440,
      ringBulletCount: 12,
      ringBulletSpeed: 215,
      ringBulletDamage: 16,
      patternInterval: 2.7,
      recoveryFinal: 2.0,
      dropsCrate: true,
      creditReward: 65,
      coreCount: 8
    },

    // 2:30 2차 중간 다층 보스 — 울트론 커맨더 (3층 장갑)
    commander: {
      id: 'commander',
      name: '울트론 커맨더',
      subtitle: '중간 보스 · 강습 지휘관',
      layers: 3,
      layerNames: ['전술 지휘 배리어', '중장갑 강습 프레임', '커맨더 폭주 코어'],
      layerColors: ['#38BDF8', '#FFB800', '#FF2A6D'],
      patternsByLayer: [
        ['barrage', 'dash', 'fan'],
        ['dash', 'ring', 'barrage', 'laser'],
        ['barrage', 'dash', 'spiral', 'laser']
      ],
      barrage: { count: 5, spread: 106, radius: 50, warnSec: 1.12, stagger: 0.08, damage: 26 },
      fanCount: 9, fanSpread: 0.17, fanSpeed: 250, fanDamage: 18,
      firstAttack: 1.0,
      hp: 12600,
      speed: 86,
      damage: 24,
      radius: 35,
      knockbackResist: 0.90,
      dashTelegraphSec: 0.82,
      dashDuration: 0.56,
      dashSpeed: 465,
      ringBulletCount: 16,
      ringBulletSpeed: 225,
      ringBulletDamage: 18,
      spiralMove: 0.5,
      spiralSec: 1.5,
      spiralRotation: [2.5, 3.0, 3.5],
      spiralGap: [0.22, 0.19, 0.16],
      spiralArmsP1: 3,
      spiralArmsP2: 4,
      spiralBulletSpeed: 230,
      spiralBulletDamage: 18,
      laserTelegraphSec: 0.95,
      laserFireSec: 0.46,
      laserLength: 660,
      laserWidth: 24,
      laserTickDamage: 22,
      laserInterval: 0.25,
      laserSpread: 0.46,
      laserCountP1: 2,
      laserCountP2: 3,
      patternInterval: 2.8,
      recoveryFinal: 1.9,
      dropsCrate: true,
      creditReward: 105,
      coreCount: 12
    },

    // 3:45 3차 쌍둥이 다층 보스 — 울트론 인퀴지터 (2기 동시 협공, 각 2층)
    inquisitor: {
      id: 'inquisitor',
      name: '울트론 인퀴지터',
      subtitle: '쌍둥이 처형관 · 교차 포위기',
      layers: 2,
      layerNames: ['처형관 위상 실드', '크림슨 심판 코어'],
      layerColors: ['#FFB800', '#FF1E56'],
      patternsByLayer: [
        ['laser', 'fan', 'dash'],
        ['cross', 'barrage', 'dash', 'laser']
      ],
      barrage: { count: 4, spread: 98, radius: 48, warnSec: 1.08, stagger: 0.08, damage: 25 },
      cross: { arms: 3, warnSec: 1.15, fireSec: 1.85, rotation: 0.92, width: 18, length: 700, damage: 22 },
      fanCount: 7, fanSpread: 0.20, fanSpeed: 255, fanDamage: 19,
      firstAttack: 1.1,
      hp: 8400,
      speed: 92,
      damage: 24,
      radius: 30,
      knockbackResist: 0.88,
      dashTelegraphSec: 0.78,
      dashDuration: 0.50,
      dashSpeed: 480,
      laserTelegraphSec: 0.92,
      laserFireSec: 0.45,
      laserLength: 680,
      laserWidth: 22,
      laserTickDamage: 22,
      laserInterval: 0.25,
      laserSpread: 0.48,
      laserCountP1: 1,
      laserCountP2: 2,
      patternInterval: 2.7,
      recoveryFinal: 1.85,
      dropsCrate: true,
      creditReward: 85,
      coreCount: 9
    },

    // 5:00 최종 4층 보스 — 울트론 프라임 센티널 (외장 배리어 → 궤도 장갑 → 중력 코어 → 아포칼립스 폭주)
    sentinel: {
      id: 'sentinel',
      name: '울트론 프라임 센티널',
      subtitle: '최종 보스 · 4층 오버로드 코어',
      layers: 4,
      layerNames: [
        'L4 · 이지스 외장 배리어',
        'L3 · 궤도 심판 아머',
        'L2 · 중력 특이점 반응로',
        'L1 · 아포칼립스 프라임 코어'
      ],
      layerColors: ['#00E5FF', '#FFB800', '#FF3B30', '#D946EF'],
      patternsByLayer: [
        ['barrage', 'spiral', 'laser'],
        ['cross', 'barrage', 'ring', 'laser'],
        ['gravity_barrage', 'cross', 'spiral', 'laser'],
        ['cross', 'gravity_barrage', 'spiral', 'ring', 'laser']
      ],
      firstAttack: 1.0,
      phase2Speed: 1.10,
      barrage: { count: 7, spread: 125, radius: 56, warnSec: 1.10, stagger: 0.07, damage: 30 },
      cross: { arms: 4, warnSec: 1.18, fireSec: 2.35, rotation: 0.90, width: 22, length: 760, damage: 24 },
      gravityPullSpeed: 74,   // L2~L1 중력 폭격 패턴 시 플레이어를 끌어당기는 인력
      laserInterval: 0.24,
      laserSpread: 0.46,
      spiralMove: 0.48,
      spiralSec: 1.75,
      spiralRotation: [2.4, 2.8, 3.3, 3.9],
      spiralGap: [0.21, 0.18, 0.16, 0.13],
      recoveryP2: 1.55,
      recoveryFinal: 1.35,
      hp: 36000,              // 4층 합산 총 체력 (층당 9,000 × 난이도 배율)
      speed: 70,
      damage: 30,
      radius: 45,
      knockbackResist: 0.96,
      phase2Threshold: 0.50,
      spiralArmsP1: 4,
      spiralArmsP2: 6,
      spiralBulletSpeed: 235,
      spiralBulletDamage: 20,
      ringBulletCount: 20,
      ringBulletSpeed: 240,
      ringBulletDamage: 20,
      laserTelegraphSec: 0.98,
      laserFireSec: 0.52,
      laserLength: 720,
      laserWidth: 28,
      laserTickDamage: 24,
      laserCountP1: 2,
      laserCountP2: 4,
      patternInterval: 2.8,
      dropsCrate: true,
      triggersVictory: true,
      creditReward: 240,
      coreCount: 22
    }
  },

  /**
   * 5분(0:00 ~ 5:00) 전면 상향된 웨이브 밸런스 테이블 (신규 엘리트 3종 편입)
   */
  WAVES: [
    // 0:00 ~ 0:30 — 초반부터 기민한 드론 + 스파이더 압박
    { start: 0,   end: 30,  spawnInterval: 0.96, batchSize: 3, hpMult: 1.05, speedMult: 1.02, weights: { drone: 76, spider: 24, heavy: 0,  turret: 0,  rusher: 0,  shielder: 0,  sniper: 0  }, note: '초반 교전 개시' },
    // 0:30 ~ 1:00 — 블리츠 돌격봇 첫 투입
    { start: 30,  end: 60,  spawnInterval: 0.84, batchSize: 4, hpMult: 1.22, speedMult: 1.05, weights: { drone: 52, spider: 32, heavy: 0,  turret: 6,  rusher: 10, shielder: 0,  sniper: 0  }, note: '돌격봇 & 터렛 합류' },
    // 1:00 ~ 1:30 — 1차 선봉 보스(뱅가드) 등장 + 중장갑 투입
    { start: 60,  end: 90,  spawnInterval: 0.78, batchSize: 4, hpMult: 1.42, speedMult: 1.07, weights: { drone: 44, spider: 28, heavy: 8,  turret: 12, rusher: 8,  shielder: 0,  sniper: 0  }, note: '뱅가드 보스 교전' },
    // 1:30 ~ 2:00 — 1차 스웜 러시 + 이지스 실드 가드 등장
    { start: 90,  end: 120, spawnInterval: 0.68, batchSize: 5, hpMult: 1.68, speedMult: 1.10, weights: { drone: 34, spider: 28, heavy: 12, turret: 12, rusher: 8,  shielder: 6,  sniper: 0  }, note: '1차 러시 & 실드병 등장' },
    // 2:00 ~ 2:30 — 레일 스나이퍼 저격 개시
    { start: 120, end: 150, spawnInterval: 0.64, batchSize: 5, hpMult: 1.95, speedMult: 1.12, weights: { drone: 30, spider: 24, heavy: 12, turret: 12, rusher: 10, shielder: 6,  sniper: 6  }, note: '장거리 스나이퍼 투입' },
    // 2:30 ~ 3:00 — 3층 중간 보스(울트론 커맨더) 전면전
    { start: 150, end: 180, spawnInterval: 0.76, batchSize: 4, hpMult: 2.25, speedMult: 1.13, weights: { drone: 34, spider: 24, heavy: 10, turret: 12, rusher: 8,  shielder: 6,  sniper: 6  }, note: '커맨더 3층 보스전' },
    // 3:00 ~ 3:30 — 진화 화력 대결 & 고밀도 복합 스웜
    { start: 180, end: 210, spawnInterval: 0.56, batchSize: 6, hpMult: 2.65, speedMult: 1.16, weights: { drone: 24, spider: 24, heavy: 14, turret: 12, rusher: 10, shielder: 8,  sniper: 8  }, note: '고밀도 엘리트 혼합군' },
    // 3:30 ~ 4:00 — 2차 대규모 러시 + 3:45 쌍둥이 인퀴지터 협공
    { start: 210, end: 240, spawnInterval: 0.52, batchSize: 6, hpMult: 3.10, speedMult: 1.18, weights: { drone: 22, spider: 26, heavy: 14, turret: 12, rusher: 12, shielder: 7,  sniper: 7  }, note: '2차 러시 & 트윈 보스' },
    // 4:00 ~ 4:30 — 실드 방벽 + 스나이퍼 십자포화
    { start: 240, end: 270, spawnInterval: 0.47, batchSize: 7, hpMult: 3.65, speedMult: 1.21, weights: { drone: 18, spider: 22, heavy: 16, turret: 14, rusher: 12, shielder: 10, sniper: 8  }, note: '실드 방벽 & 십자 저격' },
    // 4:30 ~ 5:00 — 프라임 센티널 강림 직전 총공세
    { start: 270, end: 300, spawnInterval: 0.43, batchSize: 8, hpMult: 4.25, speedMult: 1.24, weights: { drone: 16, spider: 22, heavy: 18, turret: 14, rusher: 12, shielder: 10, sniper: 8  }, note: '최종 결전 총공세' }
  ],

  /**
   * 고정 시간 타임라인 이벤트 (다층 보스 4구간 + 스웜 러시 2구간)
   */
  EVENTS: [
    {
      id: 'vanguard_boss',
      time: 60, // 1:00 선봉 다층 보스
      type: 'boss',
      bossId: 'vanguard',
      count: 1,
      bannerText: 'ALERT: ULTRON VANGUARD',
      escortCount: 8,
      jarvisKey: 'vanguardBoss'
    },
    {
      id: 'rush_1',
      time: 90, // 1:30 1차 스웜 러시
      type: 'rush',
      duration: 15,
      bannerText: 'WARNING: SWARM DETECTED',
      ringCount: 26,
      ringEnemy: 'spider',
      spawnCarrier: true,
      jarvisKey: 'rush'
    },
    {
      id: 'mid_boss',
      time: 150, // 2:30 3층 중간 보스
      type: 'boss',
      bossId: 'commander',
      count: 1,
      bannerText: 'WARNING: ULTRON COMMANDER',
      escortCount: 12,
      jarvisKey: 'midBoss'
    },
    {
      id: 'rush_2',
      time: 210, // 3:30 2차 대규모 러시
      type: 'rush',
      duration: 15,
      bannerText: 'WARNING: APEX SWARM SURGE',
      ringCount: 34,
      ringEnemy: 'rusher',
      spawnCarrier: true,
      jarvisKey: 'rush'
    },
    {
      id: 'twin_boss',
      time: 225, // 3:45 쌍둥이 처형관 보스 2기 동시 협공
      type: 'boss',
      bossId: 'inquisitor',
      count: 2,
      bannerText: 'DANGER: TWIN INQUISITORS',
      escortCount: 10,
      jarvisKey: 'twinBoss'
    },
    {
      id: 'final_boss',
      time: 300, // 5:00 4층 최종 보스
      type: 'boss',
      bossId: 'sentinel',
      count: 1,
      bannerText: 'CRITICAL: PRIME SENTINEL',
      escortCount: 14,
      jarvisKey: 'finalBoss'
    }
  ],

  /**
   * 드롭 아이템 & 에너지 코어 설정
   */
  DROPS: {
    merge: [
      { from: 'small', to: 'medium', count: 4 },
      { from: 'medium', to: 'large', count: 4 },
      { from: 'large', to: 'mega', count: 3 }
    ],
    cores: {
      small:  { id: 'small',  name: '소형 에너지 코어', xp: 6,   color: '#00E5FF', radius: 6  },
      medium: { id: 'medium', name: '중형 에너지 코어', xp: 20,  color: '#39FF14', radius: 8  },
      large:  { id: 'large',  name: '대형 에너지 코어', xp: 70,  color: '#FFE600', radius: 10 },
      mega:   { id: 'mega',   name: '압축 아크 코어',   xp: 240, color: '#FFFFFF', radius: 12 }
    },
    credit: {
      baseValue: 6,
      heavyValue: 15
    },
    rareWeights: {
      repair: 52,
      magnet: 30,
      bomb: 18
    },
    repairHealRatio: 0.32,
    repairMinHeal: 36,
    bombBossDamage: 920
  },

  /**
   * 스타크 아머 강화 상점 (localStorage 영구 저장, 모든 캐릭터 공통 적용)
   */
  SHOP_UPGRADES: [
    {
      id: 'damage',
      name: '아크 출력 강화',
      statLabel: '기본 공격력',
      icon: '⚡',
      maxLevel: 5,
      perLevel: 0.08,
      unitText: '+8% / 단계',
      costs: [50, 110, 210, 350, 540],
      desc: '코어 및 술식 출력을 높여 모든 캐릭터의 기본 피해량을 영구 증가시킵니다.'
    },
    {
      id: 'maxHp',
      name: '나노 티타늄 장갑',
      statLabel: '최대 HP',
      icon: '🛡️',
      maxLevel: 5,
      perLevel: 20,
      unitText: '+20 HP / 단계',
      costs: [45, 95, 180, 300, 460],
      desc: '방호력을 강화하여 출격 시 최대 체력을 영구 상승시킵니다.'
    },
    {
      id: 'moveSpeed',
      name: '플라즈마 스러스터',
      statLabel: '비행 이동속도',
      icon: '🔥',
      maxLevel: 5,
      perLevel: 0.06,
      unitText: '+6% / 단계',
      costs: [45, 95, 180, 300, 460],
      desc: '기동 효율을 개선하여 이동 속도 및 탄막 회피력을 높입니다.'
    },
    {
      id: 'magnet',
      name: '전자기 수집 코일',
      statLabel: '코어 자석 범위',
      icon: '🧲',
      maxLevel: 5,
      perLevel: 0.18,
      unitText: '+18% / 단계',
      costs: [40, 85, 160, 270, 420],
      desc: '수집 자기장을 확장해 더 먼 거리의 에너지 코어와 크레딧을 끌어당깁니다.'
    },
    {
      id: 'cooldown',
      name: '자비스 코어 연산기',
      statLabel: '무기 쿨타임 감소',
      icon: '💠',
      maxLevel: 5,
      perLevel: 0.04,
      unitText: '-4% / 단계',
      costs: [65, 140, 260, 430, 660],
      desc: '전투 연산을 가속해 모든 무기와 고유 기술의 재사용 대기시간을 단축합니다.'
    },
    {
      id: 'startCredit',
      name: '스타크 방위 기금',
      statLabel: '출격 보너스 크레딧',
      icon: '⬢',
      maxLevel: 5,
      perLevel: 15,
      unitText: '+15 ⬢ / 단계',
      costs: [35, 80, 150, 250, 390],
      desc: '매 출격 시작 시 지원 크레딧을 즉시 지급받습니다.'
    }
  ],

  /**
   * 자비스 및 캐릭터 전용 전술 알림 토스트 대사
   */
  JARVIS_LINES: {
    start: [
      'J.A.R.V.I.S.: 아크 리액터 출력 정상. 강화된 다층 스웜 방어전을 개시합니다.',
      'J.A.R.V.I.S.: 적 공격 시인성 필터 활성화. 붉은 탄막과 경고선을 회피하십시오.'
    ],
    startKizaru: [
      '키자루: 오오~ 무섭네 무서워~ 빛의 속도로 정리해 볼까~',
      'J.A.R.V.I.S.: 번쩍번쩍 광자 파장 동기화 완료. 팔척경 광속 기동 준비.'
    ],
    startGojo: [
      '고죠 사토루: 괜찮아, 내가 최강이니까.',
      'J.A.R.V.I.S.: 무하한 공간 감속 역장 전개 확인. 특급 주술 전투를 기록합니다.'
    ],
    overdriveReady: [
      'J.A.R.V.I.S.: 궁극기 게이지 100% 충전 완료! (우측 버튼 또는 Q · E)'
    ],
    overdrive: [
      'J.A.R.V.I.S.: 하우스 파티 프로토콜 가동 — 자율 전투 편대가 합류합니다!'
    ],
    overdriveKizaru: [
      '키자루: 천총운검… 팔척경 곡옥!! 빛의 비를 피할 수 있을까~?'
    ],
    overdriveGojo: [
      '고죠 사토루: 영역전개 — 『무량공처 (無量空處)』.'
    ],
    beacon: [
      'J.A.R.V.I.S.: 스타크 해킹 비콘 투하. 반경 내부를 3초간 사수하십시오.'
    ],
    hacked: [
      'J.A.R.V.I.S.: 비콘 해킹 성공 — 8초간 모든 공격 화력이 35% 증폭됩니다!'
    ],
    layerBreak: [
      'J.A.R.V.I.S.: 보스 외장 장갑층 격파! 내부 코어 패턴이 강화됩니다!',
      'J.A.R.V.I.S.: 장갑 파괴 확인! 다음 방어층이 노출되었습니다!'
    ],
    vanguardBoss: [
      'J.A.R.V.I.S.: 2층 장갑 선봉 보스 [울트론 뱅가드] 접근! 돌진 레인을 주의하십시오.'
    ],
    twinBoss: [
      'J.A.R.V.I.S.: 경고! 쌍둥이 처형관 [울트론 인퀴지터] 2기가 동시 포위 중입니다!'
    ],
    cross: [
      'J.A.R.V.I.S.: 회전 십자 레이저 충전 감지! 안전 각도로 기동하십시오!'
    ],
    rush: [
      'J.A.R.V.I.S.: 고밀도 울트론 스웜 포위망 감지! 대시로 돌파구를 확보하십시오.'
    ],
    midBoss: [
      'J.A.R.V.I.S.: 3층 장갑 지휘기 [울트론 커맨더] 진입! 시차 폭격을 회피하십시오!'
    ],
    finalBoss: [
      'J.A.R.V.I.S.: 4층 오버로드 코어 [울트론 프라임 센티널] 강림! 최종 결전입니다!'
    ],
    bossPhase2: [
      'J.A.R.V.I.S.: 센티널 최종 코어 폭주! 중력 흡입과 회전 레이저를 회피하십시오!'
    ],
    evolution: [
      'J.A.R.V.I.S.: 한계 돌파 진화 완료! 최상위 필살 무장이 최대 출력으로 가동됩니다!'
    ],
    crate: [
      'J.A.R.V.I.S.: 스타크 전술 보급 상자 회수. 무장 각성 매칭을 시작합니다.'
    ],
    lowHp: [
      'J.A.R.V.I.S.: 체력 위험 수위! 적의 붉은 예고선 이탈 및 리페어 키트 확보를 권장합니다.'
    ],
    magnet: [
      'J.A.R.V.I.S.: 전자기 펄스 최대 출력 — 전 구역 에너지 코어를 흡수합니다.'
    ],
    bomb: [
      'J.A.R.V.I.S.: 아크 과부하 폭탄 기폭! 주변 스웜을 일소했습니다.'
    ],
    endless: [
      'J.A.R.V.I.S.: 무한 오버로드 서바이벌 진입. 다층 보스 증원이 계속 강화됩니다.'
    ]
  }
};
