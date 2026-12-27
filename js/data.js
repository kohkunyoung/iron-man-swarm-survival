/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/data.js — 게임 기획·밸런스·텍스트 순수 데이터 모듈
 *
 * [GPT / 기획자 협업 가이드]
 * 이 파일은 게임 로직(js/game.js)과 완전히 분리된 순수 데이터 테이블입니다.
 * 무기 피해량, 쿨타임, 웨이브 스폰량, 보스 HP, 상점 가격 등을 수정할 때
 * 다른 파일을 건드리지 않고 이 파일의 수치만 조정하면 즉시 게임에 반영됩니다.
 */
window.IronGame = window.IronGame || {};

window.IronGame.Data = {
  // 기본 메타 정보
  META: {
    title: 'IRON MAN: SWARM SURVIVAL',
    koTitle: '아이언맨: 스웜 서바이벌',
    version: '2.0.0',
    edition: 'OVERDRIVE',
    targetSurvivalSec: 300 // 목표 생존 시간: 5분 (300초)
  },

  // 핵심 색상 팔레트 (렌더러 및 UI 차트 공통 참조)
  PALETTE: {
    bgDark: '#080B14',         // 밤도시 심연 배경
    bgMid: '#0E1525',          // 젖은 아스팔트 미드톤
    armorRed: '#C81E2B',       // 아이언맨 크림슨 레드
    armorGold: '#F5C542',      // 아이언맨 티타늄 골드
    arcCyan: '#00E5FF',        // 아크 리액터 & 자비스 홀로그램 시안
    ultronMetal: '#4B5563',    // 울트론 건메탈 바디
    ultronRed: '#FF3B30',      // 울트론 크림슨 광학 코어
    warningMagenta: '#FF2A85', // 조준 예고선 & 러시 마젠타 경고
    xpCyan: '#00E5FF',         // 소형 에너지 코어 (XP)
    healGreen: '#39FF14',      // 중형 코어 & 리페어 회복 애시드 그린
    electricGold: '#FFE600',   // 치명타 & 스타크 크레딧 & 대형 코어
    white: '#FFFFFF'           // 피격 플래시 및 코어 하이라이트
  },

  // 엔진 성능 상한 및 시스템 상수
  CONFIG: {
    saveKey: 'ironman_swarm_save_v1', // localStorage 저장 키
    maxDt: 0.05,                      // 프레임 델타타임 상한 (초) — 탭 전환 복귀 시 폭주 방지
    hitFlashDuration: 0.07,           // 적 피격 시 화이트 플래시 지속시간 (초)
    maxBosses: 8,                     // 동시 보스 상한 (무한 모드 포함)
    maxDecals: 24,                    // 바닥 그을음 수
    maxZones: 40,                     // 폭격 예고 원 수
    maxTrail: 12,                     // 슈트 잔상 수
    maxBolts: 24,                     // 연쇄 번개 효과 풀
    maxRings: 16,                     // 충격파 링 풀
    pixelBudget: 1100000,             // 캔버스 해상도 상한 (실제 픽셀 수)
    maxEnemies: 180,                  // 일반 적 동시 존재 최대 수 (오브젝트 풀 크기)
    maxProjectiles: 200,              // 플레이어 + 적 투사체 최대 수
    maxParticles: 150,                // 폭발·스파크 파티클 최대 수
    maxDamageTexts: 50,               // 플로팅 데미지 숫자 최대 수
    maxCores: 160,                    // 바닥 에너지 코어 상한 (초과 시 상위 코어로 자동 병합)
    maxPickups: 60,                   // 크레딧·특수 아이템 드롭 최대 수
    maxWeaponSlots: 5,                // 무기 동시 보유 최대 슬롯
    maxModuleSlots: 5,                // 보조 모듈 동시 보유 최대 슬롯
    spawnMargin: 75,                  // 화면 바깥 스폰 여백 (px)
    despawnDistance: 980,             // 플레이어로부터 너무 멀어진 일반 적 재배치 거리 (px)
    tileSize: 512                     // 밤도시 무한 스크롤 오프스크린 타일 크기 (px)
  },

  // 격납고. 각 슈트의 배율은 영구 강화와 모듈 합산 후 곱하고, 치명타는 확률에 더함.
  DEFAULT_SUIT: 'interceptor',
  SUITS: {
    // 기본 제공. 표준 기동력과 관통 화력
    interceptor: {
      id: 'interceptor', name: 'Mk-스웜 인터셉터', role: '밸런스형', code: 'MK · SWARM',
      cost: 0, weapon: 'repulsor',
      hp: 1, speed: 1, blast: 1, crit: 0, dash: 1,
      palette: { dark: '#50091a', body: '#ce1726', light: '#ff6450', trim: '#ffbb42', shine: '#fff3ad' }
    },
    // 중화기형. 폭발 반경 +25%, 최대 체력 +20%, 이동 속도 -6%
    patriot: {
      id: 'patriot', name: '워머신 패트리어트', role: '중화기 폭격형', code: 'WM · PATRIOT',
      cost: 350, weapon: 'missile',
      hp: 1.20, speed: 0.94, blast: 1.25, crit: 0, dash: 1,
      palette: { dark: '#0b121e', body: '#414f63', light: '#9bb2ce', trim: '#9aacbf', shine: '#effaff' }
    },
    // 블레이드형. 속도 +14%, 치명타 +10%p, 대시 대기 시간 -25%
    centurion: {
      id: 'centurion', name: '실버 센츄리온', role: '초고속 블레이드형', code: 'SC · SILVER',
      cost: 500, weapon: 'barrier',
      hp: 1, speed: 1.14, blast: 1, crit: 0.10, dash: 0.75,
      palette: { dark: '#540c29', body: '#ba0b34', light: '#ff4d68', trim: '#bbcadd', shine: '#f9ffff' }
    }
  },

  // 부스터 대시. 이동은 고정 거리, 무적은 돌진 직후까지 유지 (초, px)
  DASH: {
    aimRange: 490, // 정지 상태의 자동 조준 거리
    cooldown: 3.2, duration: 0.16, distance: 128, invincible: 0.28,
    trailInterval: 0.017, trailLife: 0.21, ringRadius: 98
  },

  // 하우스 파티 프로토콜. 코어 충전은 경험치 배율 적용 전의 원래 XP에 비례
  OVERDRIVE: {
    name: '하우스 파티 프로토콜',
    maxCharge: 100, killCharge: 1.3, bossCharge: 12, chargePerXp: 0.09,
    duration: 6, count: 3, // 편대 유지 시간과 기체 수
    orbit: 72, rotation: 2.7, deploySec: 0.35, range: 490, // 편대 반경, 각속도, 전개 시간, 사거리
    // 기체별 발사 간격, 탄속, 피해, 충돌 크기와 넉백
    bolt: { cooldown: 0.24, speed: 650, damage: 24, pierce: 2, size: 6, knockback: 42 },
    missile: { cooldown: 0.95, speed: 415, damage: 44, turnRate: 9, splashRadius: 62, size: 8, knockback: 90 }
  },

  // 연속 처치 피버. 두 구간 중 가장 높은 한 단계만 적용
  COMBO: {
    windowSec: 2.2,
    tiers: [
      { kills: 50, speed: 1.08, credits: 1.10 },
      { kills: 100, speed: 1.16, credits: 1.20 }
    ]
  },

  // 강한 타격에만 적용. 같은 일제 사격의 연속 폭발은 한 번으로 합침
  IMPACT: { stopSec: 0.035, burstGap: 0.42, craterSec: 5, dockSec: 0.65 },

  // 전술 재추첨. 매 출격마다 무료 횟수 초기화, 유료분은 미정산 수입부터 사용
  REROLL: { free: 2, cost: 15, cards: 3 },

  FIELD: {
    // 스타크 해킹 비콘. 이탈하면 진행도 초기화, 성공 시 크레딧과 한시적 피해 증폭
    beacon: {
      name: '스타크 해킹 비콘', capacity: 2, interval: 45, lifetime: 80,
      minDistance: 200, maxDistance: 275, radius: 68,
      holdSec: 3, credits: 55, buffSec: 8, damageMult: 1.35
    },
    // 불안정 셀. 가까운 셀끼리 시차를 두고 연쇄 폭발하며 플레이어는 피해를 입지 않음
    cell: {
      name: '불안정 울트론 에너지 셀', capacity: 14,
      firstSec: 5, interval: 11, lifetime: 52, cluster: 2,
      minDistance: 145, maxDistance: 220, spacing: 84, radius: 14,
      hp: 18, blast: 128, damage: 175, knockback: 300, chainDelay: 0.12,
      autoAimRadius: 100 // 적이 반경 안에 있을 때만 자동 사격 표적으로 선택
    }
  },

  // 표시와 사운드. 나침반 환산 거리, 옥상 시차, 경보 유지, 레이저 흡입 입자
  SCENE: {
    pixelsPerMeter: 10, parallax: 1.25, cutInSec: 2.6, toastSec: 2.3,
    chargeInterval: 0.035, chargeLife: 0.32, chargeRadius: 98
  },
  // 사운드 합성 시퀀서. 게임 시간과 독립적으로 오디오 시계 사용
  AUDIO: { bpm: 118, lookAhead: 0.105, pollMs: 25, master: 0.80, music: 0.30, sfx: 0.82 },

  // 플레이어(아이언맨 Mk-Swarm 슈트) 기본 스탯
  PLAYER_BASE: {
    maxHp: 120,              // 기본 최대 체력
    moveSpeed: 215,          // 기본 비행 이동속도 (px/sec)
    damageMult: 1.0,         // 기본 공격력 배율
    cooldownMult: 1.0,       // 기본 쿨타임 배율 (낮을수록 공격 주기 단축)
    minCooldownMult: 0.35,   // 쿨타임 감소 최대 한계치 (최대 65% 단축)
    magnetRadius: 95,        // 에너지 코어 기본 자석 흡수 반경 (px)
    critChance: 0.08,        // 기본 치명타 확률 (8%)
    critMult: 1.85,          // 기본 치명타 피해 배율 (185%)
    armor: 0,                // 기본 방어력 (고정 피해 감소)
    damageReduction: 0,      // 비율 피해 감소 (헐크버스터 진화 시 추가)
    xpMult: 1.0,             // 경험치 획득 배율
    creditMult: 1.0,         // 스타크 크레딧 획득 배율
    hitRadius: 14,           // 플레이어 피격 판정 반경 (px)
    pickupRadius: 22,        // 코어·아이템 최종 획득 반경 (px)
    invincibleDuration: 0.45 // 피격 후 무적 및 점멸 지속시간 (초)
  },

  // 레벨업 필요 경험치 공식 파라미터: base + (level - 1) * linear + (level - 1)^2 * quad
  XP_CURVE: {
    base: 20,   // Lv.1 → Lv.2 필요 경험치
    linear: 14, // 레벨당 선형 증가량
    quad: 2.4   // 후반 레벨 가속 계수
  },

  /**
   * 무기 5종 정의 (최대 Lv.5, 조건 충족 후 스타크 보급 상자 획득 시 오버차지 진화)
   */
  WEAPONS: {
    // 1. 기본 무기: 리펄서 빔
    repulsor: {
      id: 'repulsor',
      name: '리펄서 빔',
      shortCode: 'REP',
      color: '#00E5FF',
      evolveModule: 'jarvis_overclock', // 진화 조합 보조 모듈
      evolveId: 'unibeam',              // 오버차지 진화 결과 ID
      summary: '가장 가까운 적에게 고속 관통 아크 볼트를 발사합니다.',
      levels: [
        { level: 1, damage: 18, cooldown: 0.68, count: 1, pierce: 1, speed: 560, size: 7, knockback: 55, desc: '고속 관통 에너지 볼트 1발 발사' },
        { level: 2, damage: 23, cooldown: 0.64, count: 2, pierce: 2, speed: 590, size: 7, knockback: 60, desc: '발사 수 2발 · 관통력 +1 · 피해 증가' },
        { level: 3, damage: 29, cooldown: 0.58, count: 2, pierce: 3, speed: 620, size: 8, knockback: 65, desc: '관통력 +1 · 연사력 및 피해 강화' },
        { level: 4, damage: 35, cooldown: 0.54, count: 3, pierce: 4, speed: 650, size: 8, knockback: 72, desc: '발사 수 3발 · 관통력 +1 · 피해 증가' },
        { level: 5, damage: 44, cooldown: 0.48, count: 4, pierce: 5, speed: 690, size: 9, knockback: 80, desc: '발사 수 4발 · 최대 출력 달성 (진화 준비)' }
      ]
    },

    // 2. 유도 폭발 무기: 마이크로 미사일
    missile: {
      id: 'missile',
      name: '마이크로 미사일',
      shortCode: 'MSL',
      color: '#FF3B30',
      evolveModule: 'energy_recycler',
      evolveId: 'valkyrie_missile',
      summary: '주변 적을 자동 추적하여 범위 폭발을 일으키는 유도 미사일입니다.',
      levels: [
        { level: 1, damage: 26, cooldown: 1.55, count: 2, splashRadius: 50, speed: 340, turnRate: 6.5, knockback: 75, desc: '유도 폭발 미사일 2발 발사' },
        { level: 2, damage: 32, cooldown: 1.42, count: 3, splashRadius: 58, speed: 360, turnRate: 7.0, knockback: 82, desc: '미사일 3발 · 폭발 반경 증가' },
        { level: 3, damage: 39, cooldown: 1.28, count: 4, splashRadius: 66, speed: 380, turnRate: 7.5, knockback: 90, desc: '미사일 4발 · 재장전 단축 및 화력 상승' },
        { level: 4, damage: 47, cooldown: 1.16, count: 5, splashRadius: 74, speed: 400, turnRate: 8.2, knockback: 98, desc: '미사일 5발 · 광역 폭발 반경 확대' },
        { level: 5, damage: 58, cooldown: 1.02, count: 7, splashRadius: 86, speed: 430, turnRate: 9.0, knockback: 110, desc: '미사일 7발 일제 사격 (진화 준비)' }
      ]
    },

    // 3. 근접 회전 방어 무기: 아크 배리어
    barrier: {
      id: 'barrier',
      name: '아크 배리어',
      shortCode: 'ARC',
      color: '#00E5FF',
      evolveModule: 'arc_amplifier',
      evolveId: 'hyper_shield',
      summary: '아이언맨 주변을 회전하며 접근하는 적을 베고 밀어내는 시안 에너지 링입니다.',
      levels: [
        { level: 1, damage: 15, hitInterval: 0.42, count: 2, orbitRadius: 66, orbSize: 12, rotSpeed: 2.8, knockback: 95, desc: '회전 아크 에너지 블레이드 2개 전개' },
        { level: 2, damage: 20, hitInterval: 0.38, count: 3, orbitRadius: 72, orbSize: 13, rotSpeed: 3.2, knockback: 105, desc: '블레이드 3개 · 회전 속도 및 피해 증가' },
        { level: 3, damage: 26, hitInterval: 0.35, count: 4, orbitRadius: 78, orbSize: 15, rotSpeed: 3.6, knockback: 115, desc: '블레이드 4개 · 궤도 및 크기 확대' },
        { level: 4, damage: 33, hitInterval: 0.32, count: 5, orbitRadius: 84, orbSize: 16, rotSpeed: 4.1, knockback: 125, desc: '블레이드 5개 · 고속 회전 타격' },
        { level: 5, damage: 42, hitInterval: 0.28, count: 6, orbitRadius: 90, orbSize: 18, rotSpeed: 4.7, knockback: 140, desc: '블레이드 6개 완전 방호진 (진화 준비)' }
      ]
    },

    // 4. 연쇄 번개 레이저: 스마트 레이저
    laser: {
      id: 'laser',
      name: '스마트 레이저',
      shortCode: 'LZR',
      color: '#FFE600',
      evolveModule: 'booster_core',
      evolveId: 'orbital_laser',
      summary: '가까운 적에서 주변 적들로 연쇄 방전되는 고출력 지그재그 레이저입니다.',
      levels: [
        { level: 1, damage: 22, cooldown: 1.30, beams: 1, chains: 3, range: 250, chainRange: 145, knockback: 35, desc: '3회 연쇄되는 고출력 스마트 레이저 1줄기' },
        { level: 2, damage: 28, cooldown: 1.20, beams: 1, chains: 4, range: 265, chainRange: 155, knockback: 40, desc: '연쇄 수 4회 · 피해량 및 사거리 증가' },
        { level: 3, damage: 34, cooldown: 1.12, beams: 2, chains: 4, range: 280, chainRange: 165, knockback: 45, desc: '동시 발사 2줄기 · 다중 표적 타격' },
        { level: 4, damage: 42, cooldown: 1.02, beams: 2, chains: 6, range: 295, chainRange: 180, knockback: 50, desc: '연쇄 수 6회 · 연사 속도 및 출력 강화' },
        { level: 5, damage: 52, cooldown: 0.92, beams: 3, chains: 7, range: 320, chainRange: 195, knockback: 58, desc: '3줄기 × 7연쇄 고전압 폭격 (진화 준비)' }
      ]
    },

    // 5. 광역 방어 펄스: EMP 쇼크웨이브
    emp: {
      id: 'emp',
      name: 'EMP 쇼크웨이브',
      shortCode: 'EMP',
      color: '#39FF14',
      evolveModule: 'titanium_armor',
      evolveId: 'hulkbuster',
      summary: '아크 리액터에서 충격파를 방출해 적을 밀쳐내고 적 탄환을 소거합니다.',
      levels: [
        { level: 1, damage: 24, cooldown: 2.50, radius: 118, knockback: 165, slowSec: 0.9, clearBullets: true, desc: '주변 충격파 방출 · 넉백 및 적 탄환 소거' },
        { level: 2, damage: 32, cooldown: 2.30, radius: 138, knockback: 185, slowSec: 1.1, clearBullets: true, desc: '충격파 반경 확대 · 피해 및 감속 증가' },
        { level: 3, damage: 42, cooldown: 2.10, radius: 160, knockback: 205, slowSec: 1.3, clearBullets: true, desc: '방출 주기 단축 · 강력한 전자기 넉백' },
        { level: 4, damage: 54, cooldown: 1.90, radius: 186, knockback: 225, slowSec: 1.5, clearBullets: true, desc: '대형 EMP 펄스 · 광역 탄막 완전 차단' },
        { level: 5, damage: 70, cooldown: 1.70, radius: 215, knockback: 255, slowSec: 1.8, clearBullets: true, desc: '최대 반경 중력장 충격파 (진화 준비)' }
      ]
    }
  },

  /**
   * 보조 모듈 5종 정의 (최대 Lv.5, 대응 무기 Lv.5 진화 열쇠 역할 겸임)
   */
  MODULES: {
    // 1. 티타늄 아머 (EMP 쇼크웨이브 진화 파트너)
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

    // 2. 부스터 코어 (스마트 레이저 진화 파트너)
    booster_core: {
      id: 'booster_core',
      name: '부스터 코어',
      shortCode: 'BST',
      color: '#00E5FF',
      partnerWeapon: 'laser',
      evolveId: 'orbital_laser',
      summary: '비행 이동속도와 에너지 코어 자석 흡수 범위를 동시에 확장합니다.',
      levels: [
        { level: 1, speedPct: 0.09, magnetPct: 0.25, desc: '비행 속도 +9% · 코어 자석 범위 +25%' },
        { level: 2, speedPct: 0.17, magnetPct: 0.50, desc: '비행 속도 +17% · 코어 자석 범위 +50%' },
        { level: 3, speedPct: 0.25, magnetPct: 0.78, desc: '비행 속도 +25% · 코어 자석 범위 +78%' },
        { level: 4, speedPct: 0.33, magnetPct: 1.05, desc: '비행 속도 +33% · 코어 자석 범위 +105%' },
        { level: 5, speedPct: 0.42, magnetPct: 1.40, desc: '비행 속도 +42% · 코어 자석 범위 +140%' }
      ]
    },

    // 3. 자비스 오버클럭 (리펄서 빔 진화 파트너)
    jarvis_overclock: {
      id: 'jarvis_overclock',
      name: '자비스 오버클럭',
      shortCode: 'JRV',
      color: '#00E5FF',
      partnerWeapon: 'repulsor',
      evolveId: 'unibeam',
      summary: '사격 통제 연산을 가속해 모든 무기의 공격 쿨타임을 감소시킵니다.',
      levels: [
        { level: 1, cooldownReduction: 0.08, desc: '모든 무기 쿨타임 -8%' },
        { level: 2, cooldownReduction: 0.15, desc: '모든 무기 쿨타임 -15%' },
        { level: 3, cooldownReduction: 0.22, desc: '모든 무기 쿨타임 -22%' },
        { level: 4, cooldownReduction: 0.29, desc: '모든 무기 쿨타임 -29%' },
        { level: 5, cooldownReduction: 0.36, desc: '모든 무기 쿨타임 -36%' }
      ]
    },

    // 4. 아크 증폭기 (아크 배리어 진화 파트너)
    arc_amplifier: {
      id: 'arc_amplifier',
      name: '아크 증폭기',
      shortCode: 'AMP',
      color: '#FF3B30',
      partnerWeapon: 'barrier',
      evolveId: 'hyper_shield',
      summary: '아크 리액터 출력을 증폭하여 공격력과 치명타 확률을 높입니다.',
      levels: [
        { level: 1, damagePct: 0.12, critBonus: 0.05, desc: '공격력 +12% · 치명타 확률 +5%' },
        { level: 2, damagePct: 0.24, critBonus: 0.10, desc: '공격력 +24% · 치명타 확률 +10%' },
        { level: 3, damagePct: 0.37, critBonus: 0.15, desc: '공격력 +37% · 치명타 확률 +15%' },
        { level: 4, damagePct: 0.50, critBonus: 0.20, desc: '공격력 +50% · 치명타 확률 +20%' },
        { level: 5, damagePct: 0.65, critBonus: 0.26, desc: '공격력 +65% · 치명타 확률 +26%' }
      ]
    },

    // 5. 에너지 리사이클러 (마이크로 미사일 진화 파트너)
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
   * 오버차지 진화 무기 5종 (무기 Lv.5 + 대응 모듈 Lv.1 이상 + 스타크 보급 상자 획득)
   */
  EVOLUTIONS: {
    // 1. 리펄서 빔 + 자비스 오버클럭 → 오버차지 유니빔
    unibeam: {
      id: 'unibeam',
      baseWeapon: 'repulsor',
      requiredModule: 'jarvis_overclock',
      name: '오버차지 유니빔',
      shortCode: 'UNI',
      color: '#00E5FF',
      desc: '가슴 아크 리액터에서 초대형 연속 관통 유니빔을 발사하고 피격 적에게 연쇄 폭발을 일으킵니다.',
      stats: {
        cooldown: 1.35,       // 유니빔 발사 주기 (초)
        beamDuration: 0.52,   // 빔 유지 시간 (초)
        tickInterval: 0.10,   // 빔 유지 중 다단 히트 간격 (초)
        tickDamage: 38,       // 틱당 관통 피해량
        beamLength: 620,      // 빔 사거리 (px)
        beamWidth: 30,        // 빔 두께 (px)
        burstDamage: 46,      // 피격 시 연쇄 아크 폭발 피해
        burstRadius: 58,      // 연쇄 폭발 반경 (px)
        subBolts: 3,          // 보조 고속 리펄서 동시 사격 수
        subBoltDamage: 34     // 보조 볼트 피해량
      }
    },

    // 2. 마이크로 미사일 + 에너지 리사이클러 → 스웜 발키리 미사일
    valkyrie_missile: {
      id: 'valkyrie_missile',
      baseWeapon: 'missile',
      requiredModule: 'energy_recycler',
      name: '스웜 발키리 미사일',
      shortCode: 'VLK',
      color: '#FFE600',
      desc: '초고속 유도 마이크로 미사일 편대를 연속 난사하여 전장을 초토화합니다.',
      stats: {
        cooldown: 0.78,       // 포드 사출 주기 (초)
        count: 10,            // 1회 발사 미사일 수
        damage: 64,           // 발당 폭발 피해량
        splashRadius: 94,     // 광역 폭발 반경 (px)
        speed: 490,           // 비행 속도 (px/sec)
        turnRate: 11.0,       // 초고속 유도 선회율
        knockback: 120
      }
    },

    // 3. 아크 배리어 + 아크 증폭기 → 하이퍼 아크 실드
    hyper_shield: {
      id: 'hyper_shield',
      baseWeapon: 'barrier',
      requiredModule: 'arc_amplifier',
      name: '하이퍼 아크 실드',
      shortCode: 'HYP',
      color: '#FFE600',
      desc: '초대형 고속 회전 플라즈마 링이 적을 갈아버리고 접근하는 적 탄환을 소멸시킵니다.',
      stats: {
        damage: 58,
        hitInterval: 0.20,    // 초고속 다단 타격 간격
        count: 8,             // 대형 플라즈마 블레이드 8개
        orbitRadius: 104,     // 방어 궤도 반경 (px)
        orbSize: 22,          // 블레이드 크기 (px)
        rotSpeed: 6.2,        // 회전 속도 (rad/s)
        knockback: 165,
        blockBullets: true    // 궤도 내 적 투사체 자동 소거
      }
    },

    // 4. 스마트 레이저 + 부스터 코어 → 오비탈 스톰 레이저
    orbital_laser: {
      id: 'orbital_laser',
      baseWeapon: 'laser',
      requiredModule: 'booster_core',
      name: '오비탈 스톰 레이저',
      shortCode: 'ORB',
      color: '#00E5FF',
      desc: '스타크 궤도 위성에서 전 화면 다중 낙뢰 레이저를 폭격하고 주변 적에게 연쇄 방전합니다.',
      stats: {
        cooldown: 0.76,
        strikes: 4,           // 동시 위성 수직 타격 수
        chains: 8,            // 각 타격당 연쇄 방전 수
        damage: 66,           // 기본 타격 피해
        strikeRadius: 56,     // 위성 착탄 충격 반경
        range: 390,           // 전 화면 탐색 반경
        chainRange: 215,
        knockback: 70
      }
    },

    // 5. EMP 쇼크웨이브 + 티타늄 아머 → 헐크버스터 오버드라이브
    hulkbuster: {
      id: 'hulkbuster',
      baseWeapon: 'emp',
      requiredModule: 'titanium_armor',
      name: '헐크버스터 오버드라이브',
      shortCode: 'HBK',
      color: '#F5C542',
      desc: '거대 헐크버스터 홀로그램 아우라로 주변 적을 감속·소각하고 받는 피해를 줄이며 중력 충격파를 방출합니다.',
      stats: {
        cooldown: 1.45,        // 강화 충격파 주기
        shockDamage: 105,      // 충격파 피해량
        shockRadius: 245,      // 충격파 반경 (px)
        knockback: 295,        // 초대형 넉백
        auraRadius: 130,       // 상시 헐크버스터 아우라 반경 (px)
        auraDps: 42,           // 아우라 초당 지속 피해
        auraSlowFactor: 0.58,  // 아우라 내 적 이동속도 배율 (42% 감속)
        damageReduction: 0.25, // 플레이어 받는 피해 25% 감소
        clearBullets: true
      }
    }
  },

  /**
   * 일반 적 4종 스탯 데이터
   */
  ENEMIES: {
    // 1. 울트론 드론: 표준 근접 양산기
    drone: {
      id: 'drone',
      name: '울트론 드론',
      hp: 28,
      speed: 74,
      damage: 10,
      radius: 14,
      mass: 1.0,
      knockbackResist: 0.1,
      xpType: 'small',
      creditChance: 0.09,
      rareChance: 0.012
    },

    // 2. 정찰 스파이더봇: 고속 소형 침투기
    spider: {
      id: 'spider',
      name: '정찰 스파이더봇',
      hp: 16,
      speed: 134,
      damage: 8,
      radius: 10,
      mass: 0.65,
      knockbackResist: 0.0,
      xpType: 'small',
      creditChance: 0.07,
      rareChance: 0.009
    },

    // 3. 울트론 헤비 센티널: 고체력 중장갑 돌격기 (상단 붉은 경고등)
    heavy: {
      id: 'heavy',
      name: '울트론 헤비 센티널',
      hp: 125,
      speed: 48,
      damage: 18,
      radius: 22,
      mass: 2.6,
      knockbackResist: 0.68,
      xpType: 'medium',
      creditChance: 0.28,
      rareChance: 0.035
    },

    // 4. 터렛 슈터: 원거리 정지 후 붉은 예고선 조준 사격기
    turret: {
      id: 'turret',
      name: '터렛 슈터',
      hp: 48,
      speed: 68,
      damage: 11,
      radius: 15,
      mass: 1.2,
      knockbackResist: 0.25,
      stopRange: 235,       // 플레이어와 이 거리 이내 진입 시 정지하여 사격 준비
      fireCooldown: 2.75,   // 사격 주기 (초)
      aimDuration: 0.85,    // 마젠타/레드 조준 예고선 표시 시간 (초)
      bulletSpeed: 235,     // 발사 탄환 속도 (px/sec)
      bulletDamage: 14,     // 발사 탄환 피해량
      xpType: 'medium',
      creditChance: 0.18,
      rareChance: 0.022
    }
  },

  /**
   * 보스 및 러시 지휘 기체 데이터
   */
  BOSSES: {
    // 러시 이벤트(1:30, 3:30) 포위 부대 지휘 기체 — 처치 시 스타크 보급 상자 드롭
    rush_carrier: {
      id: 'rush_carrier',
      name: '울트론 어설트 캐리어',
      isMiniBoss: true,
      patternInterval: 2.8, fanCount: 5, spread: 0.24, bulletSpeed: 195, bulletDamage: 13, // 부채꼴 포격
      hp: 950,
      speed: 64,
      damage: 18,
      radius: 27,
      knockbackResist: 0.82,
      dropsCrate: true,
      creditReward: 35,
      coreCount: 5
    },

    // 2:30 중간 보스 — 울트론 커맨더 (원형 폭격 + 돌진 + 탄막 + 보급 상자)
    commander: {
      id: 'commander',
      name: '울트론 커맨더',
      subtitle: '중간 보스 · 강습 지휘관',
      // 원형 폭격 → 돌진 → 방사 탄막. 폭격 위치는 예고 시작 때 고정
      patterns: ['barrage', 'dash', 'ring'],
      barrage: { count: 4, spread: 100, radius: 48, warnSec: 1.18, stagger: 0.09, damage: 24 },
      firstAttack: 1.2, // 첫 패턴 대기 시간
      hp: 7600, // 편대 화력을 고려한 중간 보스 체력
      speed: 82,
      damage: 22,
      radius: 34,
      knockbackResist: 0.90,
      dashTelegraphSec: 0.90, // 돌진 전 경로 예고 시간 (초)
      dashDuration: 0.58,     // 고속 돌진 시간 (초)
      dashSpeed: 430,         // 돌진 속도 (px/sec)
      ringBulletCount: 14,    // 원형 탄막 발사 수
      ringBulletSpeed: 205,   // 원형 탄막 속도
      ringBulletDamage: 16,   // 원형 탄막 피해
      patternInterval: 3.1,   // 패턴 전환 주기 (초)
      dropsCrate: true,       // 처치 시 스타크 보급 상자 확정 드롭
      creditReward: 80,
      coreCount: 10
    },

    // 5:00 최종 보스 — 울트론 센티널 (페이즈별 회전 탄막 + 예고선 고출력 레이저)
    sentinel: {
      id: 'sentinel',
      name: '울트론 센티널',
      subtitle: '최종 보스 · 프라임 코어',
      // 1페이즈 폭격과 레이저, 2페이즈 진입 즉시 십자 스윕 예고
      patterns: ['barrage', 'spiral', 'laser'],
      patternsP2: ['cross', 'barrage', 'spiral', 'laser'],
      firstAttack: 1.1, phase2Speed: 1.18, // 첫 패턴 대기 시간과 폭주 이동 배율
      barrage: { count: 6, spread: 120, radius: 55, warnSec: 1.15, stagger: 0.08, damage: 28 },
      // 십자선 수, 예고·조사 시간, 각속도(rad/s), 폭, 길이, 접촉 피해
      cross: { arms: 4, warnSec: 1.25, fireSec: 2.25, rotation: 0.82, width: 20, length: 740, damage: 21 },
      laserInterval: 0.25, laserSpread: 0.52, // 레이저 재타격 간격과 조준 각도 차이
      spiralMove: 0.45, // 회전 탄막 중 이동 배율
      spiralSec: 1.65, spiralRotation: [2.3, 3.2], spiralGap: [0.22, 0.16], // 단계별 회전 탄막
      recoveryP2: 1.65, // 폭주 중 다음 패턴까지의 시간
      hp: 24000, // 진화 무기 교전에서도 2페이즈를 경험할 수 있도록 보정
      speed: 66,
      damage: 28,
      radius: 44,
      knockbackResist: 0.95,
      phase2Threshold: 0.50,  // HP 50% 이하 시 2페이즈 돌입
      spiralArmsP1: 3,        // 1페이즈 회전 탄막 갈래 수
      spiralArmsP2: 5,        // 2페이즈 회전 탄막 갈래 수
      spiralBulletSpeed: 215,
      spiralBulletDamage: 17,
      laserTelegraphSec: 1.05, // 레이저 조준 예고선 표시 시간 (초)
      laserFireSec: 0.48,      // 고출력 레이저 조사 시간 (초)
      laserLength: 680,
      laserWidth: 26,
      laserTickDamage: 20,     // 레이저 접촉 피해
      laserCountP1: 2,         // 1페이즈 동시 레이저 줄기
      laserCountP2: 3,         // 2페이즈 동시 레이저 줄기
      patternInterval: 3.4,
      dropsCrate: true,
      triggersVictory: true,   // 처치 시 승리 모달 호출
      creditReward: 180,
      coreCount: 18
    }
  },

  /**
   * 5분(0:00 ~ 5:00) 30초 단위 웨이브 밸런스 테이블
   * - spawnInterval: 스폰 주기(초)
   * - batchSize: 1회 스폰 시 등장 마릿수
   * - hpMult / speedMult: 시간 경과에 따른 적 체력·속도 보정 배율
   * - weights: 적 종류별 등장 가중치 (합계 비율로 추첨)
   */
  WAVES: [
    // 0:00 ~ 0:30 — 워밍업: 울트론 드론 위주 탐색전
    { start: 0,   end: 30,  spawnInterval: 1.15, batchSize: 2, hpMult: 1.00, speedMult: 1.00, weights: { drone: 88, spider: 12, heavy: 0,  turret: 0  }, note: '초반 적응 구간' },
    // 0:30 ~ 1:00 — 정찰 스파이더봇 합류
    { start: 30,  end: 60,  spawnInterval: 0.98, batchSize: 3, hpMult: 1.12, speedMult: 1.02, weights: { drone: 65, spider: 35, heavy: 0,  turret: 0  }, note: '고속 스파이더봇 접근' },
    // 1:00 ~ 1:30 — 터렛 슈터 첫 등장 (예고선 회피 유도)
    { start: 60,  end: 90,  spawnInterval: 0.88, batchSize: 3, hpMult: 1.25, speedMult: 1.04, weights: { drone: 54, spider: 30, heavy: 4,  turret: 12 }, note: '원거리 터렛 등장' },
    // 1:30 ~ 2:00 — 1차 스웜 러시 직후 압박 + 헤비 센티널 본격 합류
    { start: 90,  end: 120, spawnInterval: 0.78, batchSize: 4, hpMult: 1.42, speedMult: 1.06, weights: { drone: 44, spider: 32, heavy: 12, turret: 12 }, note: '1차 러시 및 중장갑 투입' },
    // 2:00 ~ 2:30 — 중간 보스 전초전 (복합 편제)
    { start: 120, end: 150, spawnInterval: 0.74, batchSize: 4, hpMult: 1.62, speedMult: 1.08, weights: { drone: 40, spider: 28, heavy: 16, turret: 16 }, note: '커맨더 출현 직전 압박' },
    // 2:30 ~ 3:00 — 중간 보스(울트론 커맨더) 교전 구간 (일반 스폰 약간 완화해 보스전 집중)
    { start: 150, end: 180, spawnInterval: 0.92, batchSize: 3, hpMult: 1.80, speedMult: 1.08, weights: { drone: 46, spider: 30, heavy: 10, turret: 14 }, note: '중간 보스전 구간' },
    // 3:00 ~ 3:30 — 중후반 화력 시험 구간 (오버차지 진화 체감)
    { start: 180, end: 210, spawnInterval: 0.68, batchSize: 5, hpMult: 2.05, speedMult: 1.11, weights: { drone: 36, spider: 30, heavy: 18, turret: 16 }, note: '진화 화력 검증 구간' },
    // 3:30 ~ 4:00 — 2차 대규모 스웜 러시 + 고밀도 물량전
    { start: 210, end: 240, spawnInterval: 0.60, batchSize: 5, hpMult: 2.35, speedMult: 1.14, weights: { drone: 32, spider: 34, heavy: 18, turret: 16 }, note: '2차 대규모 포위 러시' },
    // 4:00 ~ 4:30 — 헤비 센티널 방벽 + 터렛 십자포화
    { start: 240, end: 270, spawnInterval: 0.56, batchSize: 6, hpMult: 2.70, speedMult: 1.16, weights: { drone: 28, spider: 28, heavy: 24, turret: 20 }, note: '중장갑 + 터렛 십자포화' },
    // 4:30 ~ 5:00 — 최종 결전 직전 총공세
    { start: 270, end: 300, spawnInterval: 0.52, batchSize: 6, hpMult: 3.10, speedMult: 1.18, weights: { drone: 25, spider: 30, heavy: 25, turret: 20 }, note: '센티널 강림 전 최종 공세' }
  ],

  /**
   * 고정 시간 타임라인 이벤트 (러시 경보 & 보스 출현)
   */
  EVENTS: [
    {
      id: 'rush_1',
      time: 90, // 1:30
      type: 'rush',
      duration: 15, // 포위 러시 테마 최소 유지 시간
      bannerText: 'WARNING: SWARM DETECTED',
      ringCount: 22,          // 원형 포위 스폰 마릿수
      ringEnemy: 'spider',    // 포위 주력 기체
      spawnCarrier: true,     // 스타크 상자 드롭 지휘 기체 동반 등장
      jarvisKey: 'rush'
    },
    {
      id: 'mid_boss',
      time: 150, // 2:30
      type: 'boss',
      bossId: 'commander',
      bannerText: 'WARNING: ULTRON COMMANDER',
      escortCount: 10,
      jarvisKey: 'midBoss'
    },
    {
      id: 'rush_2',
      time: 210, // 3:30
      type: 'rush',
      duration: 15, // 포위 러시 테마 최소 유지 시간
      bannerText: 'WARNING: SWARM DETECTED',
      ringCount: 30,
      ringEnemy: 'drone',
      spawnCarrier: true,
      jarvisKey: 'rush'
    },
    {
      id: 'final_boss',
      time: 300, // 5:00
      type: 'boss',
      bossId: 'sentinel',
      bannerText: 'CRITICAL: ULTRON SENTINEL',
      escortCount: 12,
      jarvisKey: 'finalBoss'
    }
  ],

  /**
   * 드롭 아이템 & 에너지 코어 설정
   */
  DROPS: {
    // 등급별 병합 조건. 실제 경험치는 합산하여 그대로 전달
    merge: [
      { from: 'small', to: 'medium', count: 4 },
      { from: 'medium', to: 'large', count: 4 },
      { from: 'large', to: 'mega', count: 3 }
    ],
    // 에너지 코어(XP 칩) 등급 정의 — 160개 초과 시 하위 코어들이 상위 코어로 자동 병합됨
    cores: {
      small:  { id: 'small',  name: '소형 에너지 코어', xp: 6,   color: '#00E5FF', radius: 6  },
      medium: { id: 'medium', name: '중형 에너지 코어', xp: 20,  color: '#39FF14', radius: 8  },
      large:  { id: 'large',  name: '대형 에너지 코어', xp: 70,  color: '#FFE600', radius: 10 },
      mega:   { id: 'mega',   name: '압축 아크 코어',   xp: 240, color: '#FFFFFF', radius: 12 }
    },
    // 스타크 크레딧 (노란 육각형 코인)
    credit: {
      baseValue: 6,
      heavyValue: 14
    },
    // 희귀 전술 드롭 가중치 (rareChance 당첨 시 추첨)
    rareWeights: {
      repair: 52, // 리페어 키트 (HP 32% 회복, 최소 36)
      magnet: 30, // 마그넷 펄스 (맵 전체 에너지 코어 & 크레딧 즉시 흡수)
      bomb: 18    // 아크 폭탄 (화면 일반 적 전멸 + 보스 강타 + 섬광)
    },
    repairHealRatio: 0.32,
    repairMinHeal: 36,
    bombBossDamage: 480
  },

  /**
   * 스타크 아머 강화 상점 (localStorage 영구 저장, 각 5단계)
   */
  SHOP_UPGRADES: [
    {
      id: 'damage',
      name: '아크 출력 강화',
      statLabel: '기본 공격력',
      icon: '⚡',
      maxLevel: 5,
      perLevel: 0.08, // 단계당 공격력 +8% (최대 +40%)
      unitText: '+8% / 단계',
      costs: [50, 110, 210, 350, 540],
      desc: '아크 리액터 코어 전압을 높여 모든 무기의 기본 피해량을 영구 증가시킵니다.'
    },
    {
      id: 'maxHp',
      name: '나노 티타늄 장갑',
      statLabel: '최대 HP',
      icon: '🛡️',
      maxLevel: 5,
      perLevel: 20, // 단계당 최대 HP +20 (최대 +100)
      unitText: '+20 HP / 단계',
      costs: [45, 95, 180, 300, 460],
      desc: '고밀도 나노 합금 플레이트를 증설하여 출격 시 최대 체력을 영구 상승시킵니다.'
    },
    {
      id: 'moveSpeed',
      name: '플라즈마 스러스터',
      statLabel: '비행 이동속도',
      icon: '🔥',
      maxLevel: 5,
      perLevel: 0.06, // 단계당 비행 속도 +6% (최대 +30%)
      unitText: '+6% / 단계',
      costs: [45, 95, 180, 300, 460],
      desc: '부스터 노즐 분사 효율을 개선하여 비행 속도 및 탄막 회피 기동성을 높입니다.'
    },
    {
      id: 'magnet',
      name: '전자기 수집 코일',
      statLabel: '코어 자석 범위',
      icon: '🧲',
      maxLevel: 5,
      perLevel: 0.18, // 단계당 자석 흡수 범위 +18% (최대 +90%)
      unitText: '+18% / 단계',
      costs: [40, 85, 160, 270, 420],
      desc: '슈트 외피 자기장을 확장해 더 먼 거리의 에너지 코어와 크레딧을 끌어당깁니다.'
    },
    {
      id: 'cooldown',
      name: '자비스 코어 연산기',
      statLabel: '무기 쿨타임 감소',
      icon: '💠',
      maxLevel: 5,
      perLevel: 0.04, // 단계당 쿨타임 -4% (최대 -20%)
      unitText: '-4% / 단계',
      costs: [65, 140, 260, 430, 660],
      desc: '전술 보조 프로세서를 증설해 모든 무기의 재사용 대기시간을 영구 단축합니다.'
    },
    {
      id: 'startCredit',
      name: '스타크 방위 기금',
      statLabel: '출격 보너스 크레딧',
      icon: '⬢',
      maxLevel: 5,
      perLevel: 15, // 단계당 시작 크레딧 +15 (최대 +75)
      unitText: '+15 ⬢ / 단계',
      costs: [35, 80, 150, 250, 390],
      desc: '매 출격 시작 시 스타크 인더스트리 지원 크레딧을 즉시 지급받습니다.'
    }
  ],

  /**
   * 자비스(J.A.R.V.I.S.) 전술 한 줄 알림 토스트 문구
   */
  JARVIS_LINES: {
    overdriveReady: ['J.A.R.V.I.S.  아크 충전 완료. 오버드라이브를 가동할 수 있습니다.'],
    overdrive: ['J.A.R.V.I.S.  하우스 파티 프로토콜 가동! 지원 편대 출격.'],
    beacon: ['J.A.R.V.I.S.  비콘 투하 완료. 원 안에 머물러 해킹하십시오.'],
    hacked: ['J.A.R.V.I.S.  해킹 성공. 크레딧 회수 및 화력 오버클럭 가동!'],
    cross: ['J.A.R.V.I.S.  센티널 코어 폭주! 회전하는 십자 레이저에 주의하십시오.'],
    start: [
      'J.A.R.V.I.S.: 아크 리액터 출력 정상. 야간 방어 프로토콜을 개시합니다.',
      'J.A.R.V.I.S.: 비행 제어 및 자동 화기 시스템 온라인. 행운을 빕니다, Sir.'
    ],
    rush: [
      'J.A.R.V.I.S.: 다수의 울트론 스웜 신호 포착! 포위망 돌파에 집중하십시오.',
      'J.A.R.V.I.S.: 전방위 접근 경보! 기동 공간을 확보하십시오.'
    ],
    midBoss: [
      'J.A.R.V.I.S.: 고출력 반응 감지 — 울트론 커맨더가 전장에 진입했습니다!',
      'J.A.R.V.I.S.: 커맨더 돌진 궤적을 주의하십시오. 처치 시 스타크 보급품이 확보됩니다.'
    ],
    finalBoss: [
      'J.A.R.V.I.S.: 프라임 코어 출현! 최종 표적 [울트론 센티널]과의 교전을 시작합니다!',
      'J.A.R.V.I.S.: 센티널 고출력 레이저 충전 감지! 예고선을 즉시 이탈하십시오!'
    ],
    bossPhase2: [
      'J.A.R.V.I.S.: 경고! 울트론 센티널 코어 폭주 — 2페이즈 탄막 패턴으로 전환됩니다!'
    ],
    evolution: [
      'J.A.R.V.I.S.: 아크 리액터 오버차지 완료! 진화 무기가 최대 출력으로 가동됩니다!'
    ],
    crate: [
      'J.A.R.V.I.S.: 스타크 전술 보급 상자 회수. 아머 모듈 재구성을 시작합니다.'
    ],
    lowHp: [
      'J.A.R.V.I.S.: 아머 손상률 위험 수위! 리페어 키트 확보 및 회피 기동을 권장합니다.'
    ],
    magnet: [
      'J.A.R.V.I.S.: 전자기 펄스 최대 출력 — 구역 내 모든 에너지 코어를 회수합니다.'
    ],
    bomb: [
      'J.A.R.V.I.S.: 아크 과부하 폭탄 기폭! 주변 스웜 개체를 일소했습니다.'
    ],
    endless: [
      'J.A.R.V.I.S.: 한계 돌파 무한 서바이벌 모드 진입. 스웜 증원 강도가 계속 상승합니다.'
    ]
  }
};
