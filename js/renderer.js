/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/renderer.js — HTML5 Canvas 2D 고성능 렌더러 (오프스크린 광원/스프라이트 캐시 기반)
 *
 * 매 프레임 ctx.shadowBlur 호출을 배제하고, 초기화 시 오프스크린 캔버스에
 * 광원·탄환·에너지 코어·적 기체(일반/화이트 플래시)·밤도시 타일을 미리 렌더링해
 * 모바일 세로 화면에서도 안정적인 60fps를 유지합니다.
 */
window.IronGame = window.IronGame || {};

(function () {
  'use strict';

  var canvas = null;
  var ctx = null;
  var viewW = 390;
  var viewH = 844;
  var dpr = 1;

  // 오프스크린 스프라이트 저장소
  var cache = {
    cityTile: null,
    glows: {},
    cores: {},
    pickups: {},
    projectiles: {},
    enemies: {}
  };

  // 화면 공간 빗줄기 파티클 (가벼운 고정 배열)
  var rainDrops = [];
  var RAIN_COUNT = 46;

  // 로비 프리뷰용 비행 궤적 버퍼
  var lobbyTrail = [];
  var lobbyScrollY = 0;

  function makeOffscreen(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function makeRadialGlow(size, innerColor, midColor, outerColor) {
    var c = makeOffscreen(size, size);
    var gctx = c.getContext('2d');
    var half = size * 0.5;
    var grad = gctx.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.42, midColor);
    grad.addColorStop(1, outerColor || 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  /**
   * 1. 밤도시 젖은 아스팔트 + 네온 반사 + 홀로그램 격자 타일 (512x512) 사전 베이킹
   */
  function buildCityTile() {
    var Data = window.IronGame.Data;
    var size = Data.CONFIG.tileSize || 512;
    var c = makeOffscreen(size, size);
    var g = c.getContext('2d');

    // 심야 아스팔트 베이스
    var baseGrad = g.createLinearGradient(0, 0, size, size);
    baseGrad.addColorStop(0, '#080B14');
    baseGrad.addColorStop(0.5, '#0C1220');
    baseGrad.addColorStop(1, '#080B14');
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, size, size);

    // 빌딩 그림자 블록 (옥상에서 내려다본 도시 협곡 실루엣 느낌)
    g.fillStyle = 'rgba(4, 7, 14, 0.55)';
    g.fillRect(16, 20, 128, 190);
    g.fillRect(368, 48, 124, 160);
    g.fillRect(28, 310, 110, 168);
    g.fillRect(352, 286, 138, 194);

    // 빌딩 옥상 테두리 미세 라인
    g.strokeStyle = 'rgba(0, 229, 255, 0.05)';
    g.lineWidth = 1;
    g.strokeRect(16.5, 20.5, 128, 190);
    g.strokeRect(368.5, 48.5, 124, 160);
    g.strokeRect(28.5, 310.5, 110, 168);
    g.strokeRect(352.5, 286.5, 138, 194);

    // 젖은 도로 위 네온사인 수면 반사광 (시안 / 크림슨 / 골드)
    var puddles = [
      { x: 245, y: 118, rx: 88, ry: 22, color: 'rgba(0, 229, 255, 0.085)' },
      { x: 270, y: 268, rx: 95, ry: 26, color: 'rgba(200, 30, 43, 0.085)' },
      { x: 220, y: 418, rx: 82, ry: 20, color: 'rgba(245, 197, 66, 0.065)' },
      { x: 160, y: 235, rx: 56, ry: 15, color: 'rgba(0, 229, 255, 0.06)' }
    ];
    for (var i = 0; i < puddles.length; i++) {
      var p = puddles[i];
      g.save();
      g.translate(p.x, p.y);
      g.scale(1, p.ry / p.rx);
      var pg = g.createRadialGradient(0, 0, 2, 0, 0, p.rx);
      pg.addColorStop(0, p.color);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = pg;
      g.beginPath();
      g.arc(0, 0, p.rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // 도로 차선 흔적 (은은한 수직 가이드)
    g.fillStyle = 'rgba(148, 163, 184, 0.045)';
    for (var dashY = 12; dashY < size; dashY += 64) {
      g.fillRect(254, dashY, 4, 30);
    }

    // 자비스 전술 홀로그램 격자 (64px 간격)
    var step = 64;
    g.strokeStyle = 'rgba(0, 229, 255, 0.042)';
    g.lineWidth = 1;
    g.beginPath();
    for (var x = 0; x < size; x += step) {
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, size);
    }
    for (var y = 0; y < size; y += step) {
      g.moveTo(0, y + 0.5);
      g.lineTo(size, y + 0.5);
    }
    g.stroke();

    // 교차점 미세 십자 마커
    g.fillStyle = 'rgba(0, 229, 255, 0.11)';
    for (var cx = 0; cx < size; cx += 128) {
      for (var cy = 0; cy < size; cy += 128) {
        g.fillRect(cx - 2, cy, 5, 1);
        g.fillRect(cx, cy - 2, 1, 5);
      }
    }

    // 미세 아스팔트 빗방울 스펙큘러 점
    g.fillStyle = 'rgba(180, 235, 255, 0.07)';
    for (var s = 0; s < 48; s++) {
      var sx = (s * 97 + 31) % size;
      var sy = (s * 151 + 19) % size;
      g.fillRect(sx, sy, 2, 2);
    }

    cache.cityTile = c;
  }

  /**
   * 2. 광원·투사체·드롭 아이템 오프스크린 스프라이트 캐싱
   */
  function buildItemAndProjectileSprites() {
    cache.glows.cyan = makeRadialGlow(64, 'rgba(255,255,255,0.9)', 'rgba(0,229,255,0.42)', 'rgba(0,229,255,0)');
    cache.glows.gold = makeRadialGlow(64, 'rgba(255,255,255,0.9)', 'rgba(255,230,0,0.45)', 'rgba(245,197,66,0)');
    cache.glows.red = makeRadialGlow(64, 'rgba(255,220,220,0.85)', 'rgba(255,59,48,0.45)', 'rgba(255,59,48,0)');
    cache.glows.green = makeRadialGlow(64, 'rgba(235,255,235,0.9)', 'rgba(57,255,20,0.42)', 'rgba(57,255,20,0)');
    cache.glows.magenta = makeRadialGlow(64, 'rgba(255,225,240,0.85)', 'rgba(255,42,133,0.45)', 'rgba(255,42,133,0)');

    // 에너지 코어 4등급 (small / medium / large / mega)
    cache.cores.small = buildCoreSprite(28, '#00E5FF', cache.glows.cyan, 6, false);
    cache.cores.medium = buildCoreSprite(34, '#39FF14', cache.glows.green, 8, true);
    cache.cores.large = buildCoreSprite(40, '#FFE600', cache.glows.gold, 10, true);
    cache.cores.mega = buildCoreSprite(46, '#00E5FF', cache.glows.gold, 12, true);

    // 스타크 크레딧 육각형 코인
    cache.pickups.credit = (function () {
      var sz = 36;
      var c = makeOffscreen(sz, sz);
      var g = c.getContext('2d');
      var mid = sz / 2;
      g.drawImage(cache.glows.gold, 0, 0, sz, sz);
      drawPolygon(g, mid, mid, 10, 6, -Math.PI / 2);
      g.fillStyle = '#FFE600';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#FFF7B2';
      g.stroke();

      drawPolygon(g, mid, mid, 5.5, 6, -Math.PI / 2);
      g.strokeStyle = '#B45309';
      g.lineWidth = 1.4;
      g.stroke();
      return c;
    })();

    // 리페어 키트
    cache.pickups.repair = (function () {
      var sz = 40;
      var c = makeOffscreen(sz, sz);
      var g = c.getContext('2d');
      var mid = sz / 2;
      g.drawImage(cache.glows.green, 0, 0, sz, sz);
      g.fillStyle = '#0F291E';
      g.strokeStyle = '#39FF14';
      g.lineWidth = 2;
      roundRectPath(g, mid - 10, mid - 10, 20, 20, 5);
      g.fill();
      g.stroke();
      g.fillStyle = '#39FF14';
      g.fillRect(mid - 2.5, mid - 6.5, 5, 13);
      g.fillRect(mid - 6.5, mid - 2.5, 13, 5);
      return c;
    })();

    // 마그넷 펄스
    cache.pickups.magnet = (function () {
      var sz = 40;
      var c = makeOffscreen(sz, sz);
      var g = c.getContext('2d');
      var mid = sz / 2;
      g.drawImage(cache.glows.cyan, 0, 0, sz, sz);
      g.lineWidth = 3.5;
      g.strokeStyle = '#00E5FF';
      g.beginPath();
      g.arc(mid, mid + 1, 8, Math.PI, 0, false);
      g.lineTo(mid + 8, mid + 8);
      g.moveTo(mid - 8, mid + 1);
      g.lineTo(mid - 8, mid + 8);
      g.stroke();
      g.fillStyle = '#FFE600';
      g.fillRect(mid - 10, mid + 5, 4, 4);
      g.fillRect(mid + 6, mid + 5, 4, 4);
      return c;
    })();

    // 아크 폭탄
    cache.pickups.bomb = (function () {
      var sz = 42;
      var c = makeOffscreen(sz, sz);
      var g = c.getContext('2d');
      var mid = sz / 2;
      g.drawImage(cache.glows.red, 0, 0, sz, sz);
      g.fillStyle = '#1E293B';
      g.strokeStyle = '#FF3B30';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(mid, mid, 10, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#00E5FF';
      g.beginPath();
      g.arc(mid, mid, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.arc(mid, mid, 2.2, 0, Math.PI * 2);
      g.fill();
      return c;
    })();

    // 스타크 보급 상자
    cache.pickups.crate = (function () {
      var sz = 54;
      var c = makeOffscreen(sz, sz);
      var g = c.getContext('2d');
      var mid = sz / 2;
      g.drawImage(cache.glows.gold, 0, 0, sz, sz);
      roundRectPath(g, mid - 15, mid - 12, 30, 24, 5);
      g.fillStyle = '#C81E2B';
      g.fill();
      g.lineWidth = 2.4;
      g.strokeStyle = '#F5C542';
      g.stroke();

      // 골드 보강 스트랩
      g.fillStyle = '#F5C542';
      g.fillRect(mid - 15, mid - 2, 30, 4);
      g.fillRect(mid - 9, mid - 12, 3, 24);
      g.fillRect(mid + 6, mid - 12, 3, 24);

      // 중앙 아크 코어 잠금장치
      g.beginPath();
      g.arc(mid, mid, 5.5, 0, Math.PI * 2);
      g.fillStyle = '#00E5FF';
      g.fill();
      g.beginPath();
      g.arc(mid, mid, 2.6, 0, Math.PI * 2);
      g.fillStyle = '#FFFFFF';
      g.fill();
      return c;
    })();

    // 리펄서 에너지 볼트 (오른쪽 0 라디안 기준)
    cache.projectiles.repulsor = (function () {
      var w = 40;
      var h = 22;
      var c = makeOffscreen(w, h);
      var g = c.getContext('2d');
      g.drawImage(cache.glows.cyan, 8, -5, 32, 32);
      var grad = g.createLinearGradient(2, h / 2, w - 4, h / 2);
      grad.addColorStop(0, 'rgba(0,229,255,0)');
      grad.addColorStop(0.5, '#00E5FF');
      grad.addColorStop(1, '#FFFFFF');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(3, h / 2);
      g.lineTo(w - 9, h / 2 - 4.5);
      g.arc(w - 9, h / 2, 4.5, -Math.PI / 2, Math.PI / 2);
      g.closePath();
      g.fill();
      return c;
    })();

    // 마이크로 미사일 & 스웜 발키리 미사일
    cache.projectiles.missile = buildMissileSprite('#C81E2B', '#F5C542', cache.glows.red);
    cache.projectiles.valkyrie = buildMissileSprite('#FFE600', '#00E5FF', cache.glows.gold);

    // 적 플라즈마 탄환
    cache.projectiles.enemy = (function () {
      var sz = 28;
      var c = makeOffscreen(sz, sz);
      var g = c.getContext('2d');
      var mid = sz / 2;
      g.drawImage(cache.glows.magenta, 0, 0, sz, sz);
      g.beginPath();
      g.arc(mid, mid, 5.8, 0, Math.PI * 2);
      g.fillStyle = '#FF2A85';
      g.fill();
      g.beginPath();
      g.arc(mid, mid, 2.8, 0, Math.PI * 2);
      g.fillStyle = '#FFE4EE';
      g.fill();
      return c;
    })();

    // 아크 배리어 오브 & 하이퍼 아크 실드 오브
    cache.projectiles.barrierOrb = buildOrbSprite(42, '#00E5FF', '#FFFFFF', cache.glows.cyan);
    cache.projectiles.hyperOrb = buildOrbSprite(52, '#FFE600', '#00E5FF', cache.glows.gold);
  }

  function buildCoreSprite(sz, color, glowCanvas, r, isHex) {
    var c = makeOffscreen(sz, sz);
    var g = c.getContext('2d');
    var mid = sz / 2;
    g.drawImage(glowCanvas, 0, 0, sz, sz);
    drawPolygon(g, mid, mid, r, isHex ? 6 : 4, -Math.PI / 2);
    g.fillStyle = color;
    g.fill();
    drawPolygon(g, mid, mid, r * 0.48, isHex ? 6 : 4, -Math.PI / 2);
    g.fillStyle = '#FFFFFF';
    g.fill();
    return c;
  }

  function buildMissileSprite(bodyColor, finColor, glowCanvas) {
    var w = 36;
    var h = 22;
    var c = makeOffscreen(w, h);
    var g = c.getContext('2d');
    var cy = h / 2;
    g.drawImage(glowCanvas, -2, cy - 11, 22, 22);
    // 후미 화염
    g.fillStyle = '#FFE600';
    g.beginPath();
    g.moveTo(3, cy);
    g.lineTo(12, cy - 3.5);
    g.lineTo(12, cy + 3.5);
    g.closePath();
    g.fill();
    // 날개 핀
    g.fillStyle = finColor;
    g.beginPath();
    g.moveTo(11, cy - 6);
    g.lineTo(18, cy - 2);
    g.lineTo(18, cy + 2);
    g.lineTo(11, cy + 6);
    g.closePath();
    g.fill();
    // 탄체
    g.fillStyle = bodyColor;
    g.beginPath();
    g.moveTo(11, cy - 3.5);
    g.lineTo(25, cy - 3.5);
    g.lineTo(32, cy);
    g.lineTo(25, cy + 3.5);
    g.lineTo(11, cy + 3.5);
    g.closePath();
    g.fill();
    // 탄두 하이라이트
    g.fillStyle = '#FFFFFF';
    g.fillRect(19, cy - 1.2, 6, 2.4);
    return c;
  }

  function buildOrbSprite(sz, ringColor, coreColor, glowCanvas) {
    var c = makeOffscreen(sz, sz);
    var g = c.getContext('2d');
    var mid = sz / 2;
    g.drawImage(glowCanvas, 0, 0, sz, sz);
    g.strokeStyle = ringColor;
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(mid, mid, sz * 0.28, 0, Math.PI * 2);
    g.stroke();

    drawPolygon(g, mid, mid, sz * 0.20, 3, 0);
    g.fillStyle = ringColor;
    g.fill();

    g.beginPath();
    g.arc(mid, mid, sz * 0.11, 0, Math.PI * 2);
    g.fillStyle = coreColor;
    g.fill();
    return c;
  }

  /**
   * 3. 울트론 일반 적 4종 + 화이트 피격 플래시 변형 사전 베이킹 (0 라디안 = 우측 정면)
   */
  function buildEnemySprites() {
    var types = ['drone', 'spider', 'heavy', 'turret'];
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      cache.enemies[t] = bakeEnemyVariant(t, false);
      cache.enemies[t + '_flash'] = bakeEnemyVariant(t, true);
    }
  }

  function bakeEnemyVariant(type, isFlash) {
    var sz = type === 'heavy' ? 68 : 48;
    var c = makeOffscreen(sz, sz);
    var g = c.getContext('2d');
    var mid = sz / 2;

    var metalDark = isFlash ? '#FFFFFF' : '#262D3A';
    var metalMid = isFlash ? '#FFFFFF' : '#4B5563';
    var metalLight = isFlash ? '#FFFFFF' : '#6B7280';
    var redCore = isFlash ? '#FFFFFF' : '#FF3B30';
    var magentaCore = isFlash ? '#FFFFFF' : '#FF2A85';

    g.save();
    g.translate(mid, mid);

    if (type === 'drone') {
      if (!isFlash) {
        g.drawImage(cache.glows.red, -18, -18, 36, 36);
      }
      // 어깨 장갑 + 드론 본체
      g.fillStyle = metalDark;
      g.beginPath();
      g.moveTo(14, 0);
      g.lineTo(3, -13);
      g.lineTo(-12, -10);
      g.lineTo(-9, 0);
      g.lineTo(-12, 10);
      g.lineTo(3, 13);
      g.closePath();
      g.fill();

      g.fillStyle = metalMid;
      g.beginPath();
      g.moveTo(12, 0);
      g.lineTo(2, -9);
      g.lineTo(-8, -7);
      g.lineTo(-8, 7);
      g.lineTo(2, 9);
      g.closePath();
      g.fill();

      // 울트론 바이저 & 코어
      g.fillStyle = redCore;
      g.fillRect(4, -5, 4, 10);
      g.beginPath();
      g.arc(-1, 0, 3.2, 0, Math.PI * 2);
      g.fill();
    } else if (type === 'spider') {
      // 다족 기계 스파이더봇
      g.strokeStyle = metalLight;
      g.lineWidth = 2.2;
      for (var leg = -1; leg <= 1; leg++) {
        var lx = leg * 5;
        g.beginPath();
        g.moveTo(lx, -4);
        g.lineTo(lx + 4, -13);
        g.moveTo(lx, 4);
        g.lineTo(lx + 4, 13);
        g.stroke();
      }
      g.fillStyle = metalDark;
      drawPolygon(g, 0, 0, 9, 6, 0);
      g.fill();
      g.strokeStyle = metalMid;
      g.lineWidth = 1.5;
      g.stroke();

      // 트윈 광학 센서
      g.fillStyle = redCore;
      g.beginPath();
      g.arc(5, -2.6, 2.0, 0, Math.PI * 2);
      g.arc(5, 2.6, 2.0, 0, Math.PI * 2);
      g.fill();
    } else if (type === 'heavy') {
      if (!isFlash) {
        g.drawImage(cache.glows.red, -28, -28, 56, 56);
      }
      // 중장갑 어깨 폴드론
      g.fillStyle = metalDark;
      roundRectPath(g, -18, -22, 34, 44, 9);
      g.fill();
      g.lineWidth = 2.2;
      g.strokeStyle = metalLight;
      g.stroke();

      // 내부 장갑판
      g.fillStyle = metalMid;
      roundRectPath(g, -12, -16, 26, 32, 6);
      g.fill();

      // 정면 바이저 슬릿 & 용광로 코어
      g.fillStyle = redCore;
      g.fillRect(8, -9, 5, 18);
      g.beginPath();
      g.arc(-1, 0, 6.5, 0, Math.PI * 2);
      g.fill();
      if (!isFlash) {
        g.fillStyle = '#FFE4E1';
        g.beginPath();
        g.arc(-1, 0, 2.8, 0, Math.PI * 2);
        g.fill();
      }
    } else if (type === 'turret') {
      if (!isFlash) {
        g.drawImage(cache.glows.magenta, -19, -19, 38, 38);
      }
      // 호버 안정익 육각 베이스
      drawPolygon(g, -1, 0, 14, 6, 0);
      g.fillStyle = metalDark;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = metalLight;
      g.stroke();

      // 연장 포신
      g.fillStyle = metalMid;
      g.fillRect(2, -3.5, 15, 7);
      g.fillStyle = magentaCore;
      g.fillRect(13, -2.2, 5, 4.4);

      // 중앙 조준 코어
      g.beginPath();
      g.arc(-1, 0, 5.2, 0, Math.PI * 2);
      g.fillStyle = magentaCore;
      g.fill();
    }

    g.restore();
    return c;
  }

  function drawPolygon(g, cx, cy, r, sides, startAngle) {
    g.beginPath();
    for (var i = 0; i < sides; i++) {
      var a = (startAngle || 0) + (i * Math.PI * 2) / sides;
      var px = cx + Math.cos(a) * r;
      var py = cy + Math.sin(a) * r;
      if (i === 0) {
        g.moveTo(px, py);
      } else {
        g.lineTo(px, py);
      }
    }
    g.closePath();
  }

  function roundRectPath(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function initRain() {
    rainDrops = [];
    for (var i = 0; i < RAIN_COUNT; i++) {
      rainDrops.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        len: 12 + Math.random() * 18,
        speed: 440 + Math.random() * 260,
        alpha: 0.08 + Math.random() * 0.14
      });
    }
  }

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d', { alpha: false });
    resize();
    buildCityTile();
    buildItemAndProjectileSprites();
    buildEnemySprites();
    initRain();
    return getViewport();
  }

  function resize() {
    if (!canvas) {
      return getViewport();
    }
    var parent = canvas.parentElement || document.body;
    var rect = parent.getBoundingClientRect();
    viewW = Math.max(320, Math.round(rect.width || window.innerWidth));
    viewH = Math.max(480, Math.round(rect.height || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (rainDrops.length > 0) {
      for (var i = 0; i < rainDrops.length; i++) {
        rainDrops[i].x = Math.random() * viewW;
        rainDrops[i].y = Math.random() * viewH;
      }
    }
    return getViewport();
  }

  function getViewport() {
    return { width: viewW, height: viewH, dpr: dpr };
  }

  /**
   * 밤도시 무한 스크롤 타일 배경 렌더링
   */
  function drawScrollingCity(camX, camY) {
    var tile = cache.cityTile;
    if (!tile) {
      ctx.fillStyle = '#080B14';
      ctx.fillRect(0, 0, viewW, viewH);
      return;
    }
    var size = tile.width;
    var startX = -(((camX % size) + size) % size);
    var startY = -(((camY % size) + size) % size);

    for (var x = startX; x < viewW; x += size) {
      for (var y = startY; y < viewH; y += size) {
        ctx.drawImage(tile, x, y);
      }
    }
  }

  /**
   * 사이버펑크 빗줄기 업데이트 & 렌더링
   */
  function drawRain(dt) {
    ctx.strokeStyle = 'rgba(145, 228, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var i = 0; i < rainDrops.length; i++) {
      var r = rainDrops[i];
      r.x -= r.speed * 0.22 * dt;
      r.y += r.speed * dt;
      if (r.y > viewH + 25 || r.x < -25) {
        r.x = Math.random() * (viewW + 120);
        r.y = -20 - Math.random() * 40;
      }
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.len * 0.22, r.y + r.len);
    }
    ctx.stroke();
  }

  /**
   * 비행하는 아이언맨 실루엣 직접 렌더링
   * (부스터 화염, 잔상, 헬멧·눈빛, 아크 리액터, 비행 각도 기울기, 헐크버스터 아우라)
   */
  function drawIronManBody(x, y, angle, thrustPower, bank, fireFlash, timeSec, isGhost, ghostAlpha) {
    ctx.save();
    ctx.translate(x, y);
    // angle은 이동 방향(0=우측, -PI/2=상단). 아머 머리 방향이 +X를 향하도록 그리므로 그대로 회전
    ctx.rotate(angle);
    // 선회 시 미세 뱅킹(기울기 압축) 연출
    var rollScale = 1 - Math.min(0.18, Math.abs(bank || 0) * 0.18);
    ctx.scale(1, rollScale);

    if (isGhost) {
      ctx.globalAlpha = ghostAlpha;
      // 잔상 홀로그램 실루엣
      ctx.fillStyle = '#00E5FF';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(4, -13);
      ctx.lineTo(-16, -8);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-16, 8);
      ctx.lineTo(4, 13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // 아크 리액터 하부 광원
    ctx.drawImage(cache.glows.cyan, -26, -26, 52, 52);

    // 1) 발바닥 & 등 부스터 트윈 화염 플룸
    var flicker = 0.85 + Math.sin(timeSec * 46) * 0.20;
    var flameLen = (14 + thrustPower * 17) * flicker;

    var nozzles = [-5.5, 5.5];
    for (var n = 0; n < nozzles.length; n++) {
      var ny = nozzles[n];
      ctx.drawImage(cache.glows.gold, -20 - flameLen * 0.55, ny - 10, 22 + flameLen * 0.4, 20);

      // 외곽 크림슨-골드 플라즈마 화염
      ctx.fillStyle = '#FF3B30';
      ctx.beginPath();
      ctx.moveTo(-14, ny - 3.6);
      ctx.lineTo(-14 - flameLen, ny);
      ctx.lineTo(-14, ny + 3.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFE600';
      ctx.beginPath();
      ctx.moveTo(-14, ny - 2.4);
      ctx.lineTo(-14 - flameLen * 0.72, ny);
      ctx.lineTo(-14, ny + 2.4);
      ctx.closePath();
      ctx.fill();

      // 내부 시안-화이트 고열 제트 코어
      ctx.fillStyle = '#00E5FF';
      ctx.beginPath();
      ctx.moveTo(-13, ny - 1.5);
      ctx.lineTo(-13 - flameLen * 0.45, ny);
      ctx.lineTo(-13, ny + 1.5);
      ctx.closePath();
      ctx.fill();
    }

    // 등 보조 스태빌라이저 제트
    ctx.fillStyle = 'rgba(0, 229, 255, 0.75)';
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.lineTo(-12 - thrustPower * 6, -12);
    ctx.lineTo(-6, -6);
    ctx.moveTo(-4, 9);
    ctx.lineTo(-12 - thrustPower * 6, 12);
    ctx.lineTo(-6, 6);
    ctx.fill();

    // 2) 뒤로 뻗은 비행 레그 아머 (크림슨 + 골드 허벅지 플레이트)
    ctx.fillStyle = '#991520';
    // 좌측 다리
    ctx.beginPath();
    ctx.moveTo(-3, -6.5);
    ctx.lineTo(-16, -7.8);
    ctx.lineTo(-16, -3.0);
    ctx.lineTo(-3, -1.8);
    ctx.closePath();
    ctx.fill();
    // 우측 다리
    ctx.beginPath();
    ctx.moveTo(-3, 6.5);
    ctx.lineTo(-16, 7.8);
    ctx.lineTo(-16, 3.0);
    ctx.lineTo(-3, 1.8);
    ctx.closePath();
    ctx.fill();

    // 골드 허벅지 장갑
    ctx.fillStyle = '#F5C542';
    ctx.fillRect(-11, -7.0, 5.5, 3.2);
    ctx.fillRect(-11, 3.8, 5.5, 3.2);

    // 3) 양팔 & 손바닥 리펄서 노드 (비행 안정 자세)
    ctx.fillStyle = '#C81E2B';
    ctx.beginPath();
    ctx.moveTo(4, -9);
    ctx.lineTo(-8, -14.5);
    ctx.lineTo(-11, -11.2);
    ctx.lineTo(0, -5.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, 9);
    ctx.lineTo(-8, 14.5);
    ctx.lineTo(-11, 11.2);
    ctx.lineTo(0, 5.5);
    ctx.closePath();
    ctx.fill();

    // 골드 상완 플레이트
    ctx.fillStyle = '#F5C542';
    ctx.fillRect(-4, -12.6, 4.5, 2.5);
    ctx.fillRect(-4, 10.1, 4.5, 2.5);

    // 손바닥 리펄서 광원 (발사 시 밝게 점등)
    var palmRadius = fireFlash > 0 ? 3.2 : 1.9;
    ctx.fillStyle = fireFlash > 0 ? '#FFFFFF' : '#00E5FF';
    ctx.beginPath();
    ctx.arc(-9.5, -12.8, palmRadius, 0, Math.PI * 2);
    ctx.arc(-9.5, 12.8, palmRadius, 0, Math.PI * 2);
    ctx.fill();

    // 4) 흉부 아머 & 어깨 폴드론
    ctx.fillStyle = '#C81E2B';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(5, -11.5);
    ctx.lineTo(-5, -9.5);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-5, 9.5);
    ctx.lineTo(5, 11.5);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#F5C542';
    ctx.stroke();

    // 흉부 골드 트림
    ctx.fillStyle = '#F5C542';
    ctx.beginPath();
    ctx.moveTo(4, -8.5);
    ctx.lineTo(0, -4.5);
    ctx.lineTo(-4, -6.5);
    ctx.moveTo(4, 8.5);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-4, 6.5);
    ctx.stroke();

    // 5) 가슴 중앙 아크 리액터
    ctx.beginPath();
    ctx.arc(2.5, 0, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#00E5FF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // 6) 아이언맨 헬멧 & 골드 페이스플레이트 & 발광 아이슬릿
    ctx.fillStyle = '#C81E2B';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(13.5, -6.2);
    ctx.lineTo(6.5, -5.6);
    ctx.lineTo(6.5, 5.6);
    ctx.lineTo(13.5, 6.2);
    ctx.closePath();
    ctx.fill();

    // 골드 마스크 전면부
    ctx.fillStyle = '#F5C542';
    ctx.beginPath();
    ctx.moveTo(17.2, 0);
    ctx.lineTo(13.2, -4.4);
    ctx.lineTo(9.2, -3.5);
    ctx.lineTo(10.2, 0);
    ctx.lineTo(9.2, 3.5);
    ctx.lineTo(13.2, 4.4);
    ctx.closePath();
    ctx.fill();

    // 시안-화이트 발광 눈빛
    ctx.fillStyle = '#00E5FF';
    ctx.fillRect(12.6, -3.4, 2.4, 1.7);
    ctx.fillRect(12.6, 1.7, 2.4, 1.7);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(13.2, -3.0, 1.5, 1.0);
    ctx.fillRect(13.2, 2.0, 1.5, 1.0);

    ctx.restore();
  }

  /**
   * 타이틀 로비 화면용 아이언맨 야간 비행 프리뷰
   */
  function renderLobbyPreview(timeSec, dt) {
    if (!ctx) {
      return;
    }
    lobbyScrollY -= 145 * dt;
    var bobX = Math.sin(timeSec * 1.4) * 34;
    var bobY = Math.cos(timeSec * 2.1) * 14;
    var px = viewW * 0.5 + bobX;
    var py = viewH * 0.40 + bobY;
    var vx = Math.cos(timeSec * 1.4) * 34 * 1.4;
    var angle = -Math.PI * 0.5 + vx * 0.0045;

    drawScrollingCity(bobX * 0.35, lobbyScrollY);

    // 홀로그램 레이더 링 장식
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 74, timeSec * 0.6, timeSec * 0.6 + Math.PI * 1.7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 비행 잔상 업데이트
    lobbyTrail.unshift({ x: px, y: py + 6, angle: angle });
    if (lobbyTrail.length > 6) {
      lobbyTrail.pop();
    }
    for (var i = lobbyTrail.length - 1; i >= 1; i--) {
      var tr = lobbyTrail[i];
      drawIronManBody(tr.x, tr.y + i * 7, tr.angle, 0.8, 0, 0, timeSec, true, (1 - i / lobbyTrail.length) * 0.18);
    }

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1.38, 1.38);
    ctx.translate(-px, -py);
    drawIronManBody(px, py, angle, 0.95, vx * 0.01, 0, timeSec, false, 1);
    ctx.restore();

    drawRain(dt);
  }

  /**
   * 보스 및 러시 엘리트 렌더링
   */
  function drawBoss(boss, ox, oy, timeSec) {
    var sx = boss.x - ox;
    var sy = boss.y - oy;
    var isFlash = boss.flashTimer > 0;

    // 예고선 렌더링 (돌진 경로 또는 센티널 고출력 레이저)
    if (boss.telegraphType === 'dash') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.72)';
      ctx.fillStyle = 'rgba(255, 42, 133, 0.12)';
      ctx.lineWidth = 2;
      ctx.translate(sx, sy);
      ctx.rotate(boss.telegraphAngle);
      ctx.fillRect(0, -boss.radius * 0.75, 380, boss.radius * 1.5);
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(0, -boss.radius * 0.75, 380, boss.radius * 1.5);
      ctx.setLineDash([]);
      ctx.restore();
    } else if (boss.telegraphType === 'laser' && boss.laserAngles) {
      for (var li = 0; li < boss.laserAngles.length; li++) {
        var la = boss.laserAngles[li];
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(la);
        var pulseAlpha = 0.35 + Math.sin(timeSec * 28) * 0.25;
        ctx.fillStyle = 'rgba(255, 42, 133, 0.14)';
        ctx.fillRect(0, -13, boss.laserLength || 680, 26);
        ctx.strokeStyle = 'rgba(255, 42, 133, ' + (0.55 + pulseAlpha) + ')';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(boss.laserLength || 680, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 실제 발사 중인 센티널 레이저 빔
    if (boss.laserActive && boss.laserAngles) {
      for (var fi = 0; fi < boss.laserAngles.length; fi++) {
        var fa = boss.laserAngles[fi];
        var len = boss.laserLength || 680;
        var bw = boss.laserWidth || 26;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(fa);
        ctx.fillStyle = 'rgba(255, 42, 133, 0.36)';
        ctx.fillRect(0, -bw * 0.8, len, bw * 1.6);
        ctx.fillStyle = '#FF3B30';
        ctx.fillRect(0, -bw * 0.45, len, bw * 0.9);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, -bw * 0.20, len, bw * 0.4);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(sx, sy);

    // 외곽 위험 오라
    var glowImg = boss.id === 'sentinel' ? cache.glows.magenta : cache.glows.red;
    ctx.drawImage(glowImg, -boss.radius * 1.8, -boss.radius * 1.8, boss.radius * 3.6, boss.radius * 3.6);

    // 최종 보스 센티널 회전 방호 링
    if (boss.id === 'sentinel') {
      ctx.strokeStyle = boss.phase === 2 ? '#FF2A85' : '#FF3B30';
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, boss.radius + 10, timeSec * 1.8, timeSec * 1.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(boss.angle || 0);

    var r = boss.radius;
    var hullDark = isFlash ? '#FFFFFF' : '#1F2430';
    var hullMid = isFlash ? '#FFFFFF' : '#4B5563';
    var trimRed = isFlash ? '#FFFFFF' : (boss.phase === 2 ? '#FF2A85' : '#FF3B30');

    // 중장갑 다각형 본체
    drawPolygon(ctx, 0, 0, r, boss.id === 'sentinel' ? 8 : 6, 0);
    ctx.fillStyle = hullDark;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = trimRed;
    ctx.stroke();

    // 어깨 돌격 블레이드 혼
    ctx.fillStyle = hullMid;
    ctx.beginPath();
    ctx.moveTo(r * 0.9, -r * 0.55);
    ctx.lineTo(r * 0.1, -r * 1.05);
    ctx.lineTo(-r * 0.7, -r * 0.75);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(r * 0.9, r * 0.55);
    ctx.lineTo(r * 0.1, r * 1.05);
    ctx.lineTo(-r * 0.7, r * 0.75);
    ctx.closePath();
    ctx.fill();

    // 코어 원자로 & 울트론 바이저
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = trimRed;
    ctx.fill();
    if (!isFlash) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.20, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    ctx.fillStyle = trimRed;
    ctx.fillRect(r * 0.48, -r * 0.35, r * 0.22, r * 0.70);

    ctx.restore();

    // 미니보스(어설트 캐리어)는 기체 위 소형 HP 바도 함께 표시
    if (boss.isMiniBoss) {
      var bw2 = 54;
      var ratio = Math.max(0, boss.hp / boss.maxHp);
      ctx.fillStyle = 'rgba(8, 11, 20, 0.8)';
      ctx.fillRect(sx - bw2 * 0.5, sy - boss.radius - 13, bw2, 5);
      ctx.fillStyle = '#FFE600';
      ctx.fillRect(sx - bw2 * 0.5, sy - boss.radius - 13, bw2 * ratio, 5);
    }
  }

  /**
   * 화면 밖 중요 오브젝트(스타크 보급 상자 / 보스) 가장자리 방향 마커
   */
  function drawOffscreenMarker(targetX, targetY, ox, oy, color, label) {
    var sx = targetX - ox;
    var sy = targetY - oy;
    var pad = 28;
    if (sx >= pad && sx <= viewW - pad && sy >= pad + 56 && sy <= viewH - pad - 36) {
      return;
    }
    var cx = viewW * 0.5;
    var cy = viewH * 0.5;
    var dx = sx - cx;
    var dy = sy - cy;
    var ang = Math.atan2(dy, dx);

    var maxX = cx - pad;
    var maxY = cy - 72;
    var scale = Math.min(
      Math.abs(dx) > 0.01 ? maxX / Math.abs(dx) : 999,
      Math.abs(dy) > 0.01 ? maxY / Math.abs(dy) : 999
    );
    var mx = cx + dx * scale;
    var my = Math.max(76, Math.min(viewH - 54, cy + dy * scale));

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(label, mx, my + 17);
  }

  /**
   * 메인 인게임 프레임 렌더링
   */
  function renderGame(state, dt) {
    if (!ctx || !state) {
      return;
    }

    var camX = state.camera.x + state.camera.shakeX;
    var camY = state.camera.y + state.camera.shakeY;
    var ox = camX - viewW * 0.5;
    var oy = camY - viewH * 0.5;
    var timeSec = state.time;

    // 1. 밤도시 배경 스크롤 타일
    drawScrollingCity(ox, oy);

    var player = state.player;
    var px = player.x - ox;
    var py = player.y - oy;

    // 2. 자석 범위 미세 홀로그램 가이드 & 헐크버스터 오버드라이브 아우라
    if (player.hasHulkbuster) {
      var ar = player.hulkbusterAuraRadius || 130;
      ctx.save();
      ctx.translate(px, py);
      var auraGrad = ctx.createRadialGradient(0, 0, ar * 0.2, 0, 0, ar);
      auraGrad.addColorStop(0, 'rgba(245, 197, 66, 0.03)');
      auraGrad.addColorStop(0.75, 'rgba(245, 197, 66, 0.12)');
      auraGrad.addColorStop(1, 'rgba(200, 30, 43, 0.22)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, ar, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(245, 197, 66, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, ar, -timeSec * 1.4, -timeSec * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. 바닥 에너지 코어(XP) 렌더링
    var cores = state.coresPool;
    for (var ci = 0; ci < cores.length; ci++) {
      var core = cores[ci];
      if (!core.active) {
        continue;
      }
      var csx = core.x - ox;
      var csy = core.y - oy;
      if (csx < -30 || csx > viewW + 30 || csy < -30 || csy > viewH + 30) {
        continue;
      }
      var coreImg = cache.cores[core.type] || cache.cores.small;
      var halfC = coreImg.width * 0.5;
      ctx.drawImage(coreImg, csx - halfC, csy - halfC);
    }

    // 4. 스타크 크레딧 & 특수 드롭 & 스타크 보급 상자 렌더링
    var pickups = state.pickupsPool;
    for (var pi = 0; pi < pickups.length; pi++) {
      var item = pickups[pi];
      if (!item.active) {
        continue;
      }
      if (item.kind === 'crate') {
        drawOffscreenMarker(item.x, item.y, ox, oy, '#FFE600', '보급 상자');
      }
      var isx = item.x - ox;
      var isy = item.y - oy + Math.sin(timeSec * 5 + (item.bobPhase || 0)) * 3;
      if (isx < -40 || isx > viewW + 40 || isy < -40 || isy > viewH + 40) {
        continue;
      }
      var pImg = cache.pickups[item.kind] || cache.pickups.credit;
      var halfP = pImg.width * 0.5;
      if (item.kind === 'crate') {
        // 보급 상자 위치 비콘 링
        ctx.strokeStyle = 'rgba(255, 230, 0, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(isx, isy, 22 + Math.sin(timeSec * 6) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.drawImage(pImg, isx - halfP, isy - halfP);
    }

    // 5. EMP / 헐크버스터 충격파 링 렌더링
    var waves = state.vfx.shockwaves;
    for (var wi = 0; wi < waves.length; wi++) {
      var sw = waves[wi];
      if (!sw.active) {
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color || '#00E5FF';
      ctx.lineWidth = sw.width || 3.5;
      ctx.beginPath();
      ctx.arc(sw.x - ox, sw.y - oy, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. 일반 적 & 터렛 예고선 렌더링
    var enemies = state.enemiesPool;
    for (var ei = 0; ei < enemies.length; ei++) {
      var en = enemies[ei];
      if (!en.active) {
        continue;
      }
      var esx = en.x - ox;
      var esy = en.y - oy;
      if (esx < -60 || esx > viewW + 60 || esy < -60 || esy > viewH + 60) {
        continue;
      }

      // 터렛 슈터 마젠타 조준 예고선
      if (en.aiming) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 42, 133, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(esx, esy);
        ctx.lineTo(esx + Math.cos(en.aimAngle) * 290, esy + Math.sin(en.aimAngle) * 290);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      var spriteKey = en.flashTimer > 0 ? en.type + '_flash' : en.type;
      var eImg = cache.enemies[spriteKey] || cache.enemies.drone;
      var halfE = eImg.width * 0.5;

      ctx.save();
      ctx.translate(esx, esy);
      ctx.rotate(en.angle || 0);
      ctx.drawImage(eImg, -halfE, -halfE);
      ctx.restore();

      // 헤비 센티널 상단 붉은 경고등 점멸
      if (en.type === 'heavy' && en.flashTimer <= 0 && Math.sin(timeSec * 14 + ei) > 0) {
        ctx.drawImage(cache.glows.red, esx - 14, esy - 14, 28, 28);
      }
    }

    // 7. 보스 & 러시 캐리어 렌더링
    var bosses = state.bosses;
    for (var bi = 0; bi < bosses.length; bi++) {
      var boss = bosses[bi];
      if (!boss.active) {
        continue;
      }
      drawOffscreenMarker(boss.x, boss.y, ox, oy, '#FF2A85', boss.isMiniBoss ? '지휘기' : 'BOSS');
      drawBoss(boss, ox, oy, timeSec);
    }

    // 8. 아크 배리어 / 하이퍼 아크 실드 회전 링 렌더링
    var barrier = state.barrierState;
    if (barrier && barrier.active) {
      if (barrier.evolved) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 230, 0, 0.32)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, barrier.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.18)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, barrier.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      var orbImg = barrier.evolved ? cache.projectiles.hyperOrb : cache.projectiles.barrierOrb;
      var orbDrawSize = (barrier.orbSize || 14) * 2.2;
      for (var oi = 0; oi < barrier.count; oi++) {
        var oa = barrier.angle + (oi * Math.PI * 2) / barrier.count;
        var orbx = px + Math.cos(oa) * barrier.orbitRadius;
        var orby = py + Math.sin(oa) * barrier.orbitRadius;
        ctx.save();
        ctx.translate(orbx, orby);
        ctx.rotate(oa + timeSec * 6);
        ctx.drawImage(orbImg, -orbDrawSize * 0.5, -orbDrawSize * 0.5, orbDrawSize, orbDrawSize);
        ctx.restore();
      }
    }

    // 9. 오버차지 유니빔 연속 광선 렌더링
    var uni = state.unibeamState;
    if (uni && uni.active) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(uni.angle);
      var uw = uni.width * (0.85 + Math.sin(timeSec * 50) * 0.15);
      ctx.fillStyle = 'rgba(0, 229, 255, 0.30)';
      ctx.fillRect(6, -uw * 0.85, uni.length, uw * 1.7);
      ctx.fillStyle = '#00E5FF';
      ctx.fillRect(6, -uw * 0.48, uni.length, uw * 0.96);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(6, -uw * 0.22, uni.length, uw * 0.44);
      ctx.drawImage(cache.glows.cyan, -18, -28, 56, 56);
      ctx.restore();
    }

    // 10. 아이언맨 비행 잔상 + 본체 + 근접 아크 체력 게이지
    var trail = player.trail || [];
    for (var ti = trail.length - 1; ti >= 0; ti--) {
      var pt = trail[ti];
      drawIronManBody(pt.x - ox, pt.y - oy, pt.angle, 0.7, 0, 0, timeSec, true, pt.alpha);
    }

    // 무적 점멸 처리
    var hideBlink = player.invincibleTimer > 0 && Math.floor(player.invincibleTimer * 26) % 2 === 0;
    if (!hideBlink) {
      var speedMag = Math.hypot(player.vx, player.vy);
      var thrustRatio = Math.min(1.2, 0.45 + speedMag / 220);
      drawIronManBody(
        px,
        py,
        player.facingAngle,
        thrustRatio,
        player.bankAmount,
        player.fireFlashTimer,
        timeSec,
        false,
        1
      );
    }

    // 아이언맨 발밑 소형 전술 HP 바 (시선 분산 방지)
    var hpRatio = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
    var hpW = 38;
    var hpY = py + 24;
    ctx.fillStyle = 'rgba(8, 11, 20, 0.82)';
    ctx.fillRect(px - hpW * 0.5 - 1, hpY - 1, hpW + 2, 5.5);
    ctx.fillStyle = hpRatio > 0.35 ? '#39FF14' : '#FF3B30';
    ctx.fillRect(px - hpW * 0.5, hpY, hpW * hpRatio, 3.5);

    // 11. 투사체(리펄서, 미사일, 적 탄환) 렌더링
    var projs = state.projectilesPool;
    for (var ji = 0; ji < projs.length; ji++) {
      var pr = projs[ji];
      if (!pr.active) {
        continue;
      }
      var psx = pr.x - ox;
      var psy = pr.y - oy;
      if (psx < -45 || psx > viewW + 45 || psy < -45 || psy > viewH + 45) {
        continue;
      }
      var projImg = cache.projectiles[pr.kind] || cache.projectiles.repulsor;
      ctx.save();
      ctx.translate(psx, psy);
      if (!pr.isEnemy) {
        ctx.rotate(pr.angle);
      }
      ctx.drawImage(projImg, -projImg.width * 0.5, -projImg.height * 0.5);
      ctx.restore();
    }

    // 12. 스마트 레이저 & 오비탈 스톰 지그재그 번개 렌더링
    var bolts = state.vfx.lightnings;
    for (var bli = 0; bli < bolts.length; bli++) {
      var bolt = bolts[bli];
      if (!bolt.active || !bolt.points || bolt.points.length < 2) {
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, bolt.alpha);

      // 오비탈 스톰 레이저의 수직 위성 낙하 광선
      if (bolt.isOrbital) {
        var stx = bolt.strikeX - ox;
        var sty = bolt.strikeY - oy;
        ctx.fillStyle = 'rgba(0, 229, 255, 0.28)';
        ctx.fillRect(stx - 12, sty - viewH, 24, viewH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(stx - 4, sty - viewH, 8, viewH);
        ctx.drawImage(cache.glows.cyan, stx - 28, sty - 28, 56, 56);
      }

      // 외곽 컬러 전류
      ctx.strokeStyle = bolt.color || '#00E5FF';
      ctx.lineWidth = bolt.width || 3.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (var bp = 0; bp < bolt.points.length; bp++) {
        var lpt = bolt.points[bp];
        if (bp === 0) {
          ctx.moveTo(lpt.x - ox, lpt.y - oy);
        } else {
          ctx.lineTo(lpt.x - ox, lpt.y - oy);
        }
      }
      ctx.stroke();

      // 중심 화이트 아크 코어
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // 13. 폭발·스파크 파티클 렌더링
    var parts = state.particlesPool;
    for (var k = 0; k < parts.length; k++) {
      var ptc = parts[k];
      if (!ptc.active) {
        continue;
      }
      var ksx = ptc.x - ox;
      var ksy = ptc.y - oy;
      if (ksx < -20 || ksx > viewW + 20 || ksy < -20 || ksy > viewH + 20) {
        continue;
      }
      ctx.globalAlpha = Math.max(0, ptc.alpha);
      ctx.fillStyle = ptc.color;
      ctx.fillRect(ksx - ptc.size * 0.5, ksy - ptc.size * 0.5, ptc.size, ptc.size);
    }
    ctx.globalAlpha = 1;

    // 14. 데미지 숫자 팝업 (치명타 골드 대형 CRIT 포함)
    var dmgList = state.damageTextsPool;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var di = 0; di < dmgList.length; di++) {
      var dtItem = dmgList[di];
      if (!dtItem.active) {
        continue;
      }
      var dsx = dtItem.x - ox;
      var dsy = dtItem.y - oy;
      if (dsx < -50 || dsx > viewW + 50 || dsy < -30 || dsy > viewH + 30) {
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, dtItem.alpha);
      if (dtItem.isCrit) {
        ctx.font = '900 15px system-ui, -apple-system, sans-serif';
        ctx.strokeStyle = 'rgba(8, 11, 20, 0.9)';
        ctx.lineWidth = 3;
        ctx.strokeText(dtItem.text, dsx, dsy);
        ctx.fillStyle = '#FFE600';
        ctx.fillText(dtItem.text, dsx, dsy);
      } else if (dtItem.isHeal) {
        ctx.font = '800 13px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#39FF14';
        ctx.fillText(dtItem.text, dsx, dsy);
      } else {
        ctx.font = '700 12px system-ui, -apple-system, sans-serif';
        ctx.strokeStyle = 'rgba(8, 11, 20, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.strokeText(dtItem.text, dsx, dsy);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(dtItem.text, dsx, dsy);
      }
      ctx.restore();
    }

    // 15. 사이버펑크 빗줄기 오버레이
    drawRain(dt);

    // 16. 화면 섬광 (아크 폭탄 / 피격 레드 비네트)
    if (state.vfx.screenFlash && state.vfx.screenFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = state.vfx.screenFlash.alpha;
      ctx.fillStyle = state.vfx.screenFlash.color || '#FFFFFF';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 17. 반투명 시안 홀로그램 플로팅 조이스틱 (터치 중일 때만 표시)
    var joy = state.joystick;
    if (joy && joy.active) {
      ctx.save();
      // 외곽 자비스 홀로그램 레티클 링
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
      ctx.fillStyle = 'rgba(0, 229, 255, 0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.originX, joy.originY, joy.maxRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 방향 눈금
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(joy.originX, joy.originY, joy.maxRadius * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 중심과 스틱 노브 연결선
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(joy.originX, joy.originY);
      ctx.lineTo(joy.knobX, joy.knobY);
      ctx.stroke();

      // 스틱 노브
      ctx.drawImage(cache.glows.cyan, joy.knobX - 24, joy.knobY - 24, 48, 48);
      ctx.fillStyle = 'rgba(0, 229, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(joy.knobX, joy.knobY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(joy.knobX, joy.knobY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  window.IronGame.Renderer = {
    init: init,
    resize: resize,
    getViewport: getViewport,
    renderLobbyPreview: renderLobbyPreview,
    renderGame: renderGame
  };
})();
