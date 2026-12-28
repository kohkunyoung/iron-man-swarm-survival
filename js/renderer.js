/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/renderer.js — v5.0 HTML5 Canvas 2D 고성능 렌더러
 *
 * [v5.0 주요 렌더링 업그레이드]
 * 1. 캐릭터 아키타입 분리: 아이언맨 + 원피스 키자루(정의 코트·선글라스·팔척경·천총운검)
 *    + 주술회전 고죠 사토루(은백발·육안·무하한 왜곡 링·창/혁/허식 자·영역전개 무량공처)
 * 2. 적 공격 시인성 완벽 분리: 적 탄환(검은 대비 외곽선 + 가시 마름모 코어), 폭격 장판 타이머 링,
 *    돌진 화살표 레인(>>>), 발사 임박(!) 섬광을 모든 아군 이펙트·데미지 숫자 위의 최상단 위험 레이어에 렌더링
 * 3. 공격 애니메이션 고도화: 리본 트레일 투사체, 나선 플라즈마 파동 유니빔, 초승달 검기 배리어,
 *    분기 번개 & 궤도 포털, 다층 보스 외장 실드 링 시각화 (오프스크린 캐시 사용)
 */
window.IronGame = window.IronGame || {};

(function () {
  'use strict';

  var canvas = null;
  var ctx = null;
  var viewW = 390;
  var viewH = 844;
  var dpr = 1;

  var cache = {
    glows: {},
    cores: {},
    pickups: {},
    projectiles: {},
    enemies: {},
    stars: {}
  };

  var rainDrops = [];
  var RAIN_COUNT = 46;

  var Data = window.IronGame.Data;
  var Stages = window.IronGame.Stages;
  var tau = Math.PI * 2;
  var quietMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  function gradient(g, x, y, u, v, colors) {
    var grad = g.createLinearGradient(x, y, u, v);
    for (var i = 0; i < colors.length; i++) grad.addColorStop(i / (colors.length - 1), colors[i]);
    return grad;
  }

  function shape(g, path, color, stroke, width) {
    var poly = new Path2D(path);
    if (color) {
      g.fillStyle = color;
      g.fill(poly);
    }
    if (stroke) {
      g.lineWidth = width || 1;
      g.strokeStyle = stroke;
      g.stroke(poly);
    }
  }

  function disc(g, x, y, radius, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, tau);
    g.fill();
  }

  function bake(width, height, draw, density) {
    var scale = density || 1;
    var c = makeOffscreen(width * scale, height * scale);
    var g = c.getContext('2d');
    g.scale(scale, scale);
    g.translate(width / 2, height / 2);
    draw(g);
    return c;
  }

  function drawStarburst(g, cx, cy, outerR, innerR, points, fill) {
    g.beginPath();
    var total = points * 2;
    for (var i = 0; i < total; i++) {
      var r = i % 2 === 0 ? outerR : innerR;
      var a = (i * Math.PI) / points - Math.PI * 0.5;
      var px = cx + Math.cos(a) * r;
      var py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  }

  // 격납고 야간 도시 스카이라인
  function skyline(c, mobile) {
    var w = c.width, h = c.height;
    var g = c.getContext('2d');
    var seed = mobile ? 781 : 823;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    g.fillStyle = gradient(g, 0, 0, 0, h,
      mobile ? ['#020717', '#0a2947', '#086786', '#102844', '#03081a'] : ['#020712', '#0b1a33', '#0e4060', '#072137', '#010815']);
    g.fillRect(0, 0, w, h);
    var glow = makeRadialGlow(350, '#38cdff8c', '#007aff3a', '#02569900');
    for (var k = 0; k < 30; k++) {
      g.globalAlpha = 0.14 + random() * 0.25;
      g.drawImage(glow, random() * w - 360, (0.13 + random() * 0.4) * h, 720, random() * 290);
    }
    g.globalAlpha = 1;
    for (var s = 0; s < 620; s++) {
      g.fillStyle = s % 2 ? '#b4efff55' : '#8afaff24';
      g.fillRect(random() * w, random() * h * 0.7, random() * 2, 1);
    }
    // 고층 건물 사이로 비치는 노을과 청색 대기광
    var ember = makeRadialGlow(300, '#ffe4a5', '#ff582c96', '#e7131800');
    var haze = makeRadialGlow(300, '#f8fdff', '#00b8ff80', '#0a48ee00');
    var horizon = mobile ? 0.396 : 0.54;
    g.drawImage(ember, -0.38 * w, (horizon - .24) * h, w, .49 * h);
    g.drawImage(haze, 0.37 * w, (horizon - .24) * h, w, .49 * h);
    for (var layer = 0; layer < 4; layer++) {
      var x = -15;
      while (x < w) {
        var bw = Math.floor((18 + layer * 14) * (0.6 + random() * 1.65));
        var edge = Math.abs((x + bw / 2) / w - 0.5) * 2;
        var y = Math.floor((0.53 + layer * 0.1 - random() * 0.24 - edge * (mobile ? 0.16 : 0.17)) * h);
        if (mobile && edge < 0.42) y += 210;
        var top = ['#155373', '#0c3451', '#0b2239', '#04101e'][layer];
        g.fillStyle = gradient(g, x, y, x, h, [top, '#030919']);
        g.fillRect(x, y, bw, h - y);
        g.fillRect(x + bw * 0.18, y - 6, bw * 0.45, 7);
        var mast = 10 + random() * 38;
        g.fillRect(x + bw * 0.26, y - mast, 2, mast);
        if (random() < 0.5) {
          g.drawImage(cache.glows.red, x + bw * 0.26 - 8, y - mast - 8, 18, 18);
          g.fillStyle = '#ff736f';
          g.fillRect(x + bw * 0.26, y - mast, 2, 2);
        }
        g.fillStyle = '#02081a70';
        g.fillRect(x, y, bw * 0.3, h - y);
        g.fillStyle = random() < 0.2 ? '#ff744980' : '#43ceff70';
        g.fillRect(x + bw - 2, y, 2, random() * 130);
        if (random() < 0.45) g.fillRect(x + 2, y + 3, bw - 3, 3);
        for (var wy = y + 10; wy < h; wy += 6 + layer * 2) {
          if (random() < 0.24) continue;
          var warm = random() < (x < w * .35 ? .56 : .10);
          for (var wx = x + 4; wx < x + bw - 4; wx += 6 + layer) {
            if (random() < 0.41) continue;
            g.fillStyle = warm ? '#ffac5677' : (random() < 0.15 ? '#6edcffa0' : '#36aaff38');
            g.fillRect(wx, wy, 2 + layer, 2 + random() * 2);
          }
        }
        x += bw + 2 + random() * 8;
      }
    }
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = .6;
    g.drawImage(ember, -w * .21, (horizon - .13) * h, w * .78, .35 * h);
    g.drawImage(haze, w * .54, (horizon - .13) * h, w * .65, .33 * h);
    for (var j = 0; j < 80; j++) {
      var fx = random() * w, fy = h * (horizon - .09 + random() * .29);
      var b = random() * 28;
      g.drawImage(fx < w / 2 ? ember : haze, fx, fy, b, b);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    var dark = g.createRadialGradient(w / 2, h * 0.45, 55, w / 2, h * 0.45, Math.max(w, h) * 0.56);
    dark.addColorStop(0, 'rgba(1,6,15,0)');
    dark.addColorStop(1, mobile ? '#010817cd' : '#010610e8');
    g.fillStyle = dark;
    g.fillRect(0, 0, w, h);
    if (!mobile) {
      g.fillStyle = gradient(g, 0, 0, 0, h, ['#010714aa', '#03122640', '#010413b0']);
      g.fillRect(0, 0, w, h);
    }
  }

  /**
   * 1-A. 아이언맨 계열 격납고 포트레이트
   */
  function buildIronManPortrait(suit, headOnly) {
    var c = suit.palette;
    return bake(headOnly ? 180 : 440, headOnly ? 180 : 330, function (g) {
      g.translate(0, headOnly ? -83 : -158);
      g.lineJoin = 'round';
      var ink = '#060915', cold = '#80efff', hot = '#fff3b7';
      var low = '#63210b';
      var mid = '#c47318';
      var pale = '#fff9c8';
      var trim = c.trim, red = c.body, dark = c.dark, hi = c.light;
      var rim = '#ffad69';
      function paint(d, fill, stroke, w) { shape(g, d, fill, stroke, w); }
      function line(d, color, w) { paint(d, null, color, w || 1); }
      function grad(x, y, u, v, stops) { return gradient(g, x, y, u, v, stops); }
      function coat(x, y, u, v) { return grad(x, y, u, v, [rim, hi, red, red, dark, ink]); }
      function alloy(x, y, u, v) { return grad(x, y, u, v, ['#050814', '#34354b', '#9cb6c9', '#253448', '#080917']); }
      function gild(x, y, u, v) { return grad(x, y, u, v, [low, mid, trim, pale, trim, mid, low]); }

      function drawHead() {
        // 마크 III 금속 면갑. 정면에 가까운 각도에서 눈과 턱의 각을 드러낸다.
        g.save();
        g.translate(4, 1);
        var steel = grad(-70, 0, 68, 112, ['#fff2c0', '#e1a34e', '#fff5d2', '#c38a31', '#68311a']);
        paint('M-65 47Q-58 11 -33 3Q0 -8 36 4Q61 13 69 46L64 89L45 130L23 147H-24L-47 130L-62 92Z',
          grad(-64, 8, 56, 145, ['#ff9865', '#b3272a', '#63111e', '#de4730', '#451325']), ink, 2.5);
        paint('M-64 60L-70 67L-67 95L-57 108L-52 88L-54 62ZM65 59L72 66L68 96L57 108L52 86L55 62Z',
          alloy(-65, 62, 72, 93), '#270c19', 2.2);
        line('M-66 72L-64 92L-59 100M67 72L65 89L59 99', '#fc885b', 2);
        paint('M-60 48L-51 23L-33 11L-12 10L-18 28L-26 44L-49 55Z', coat(-54, 10, -28, 48));
        paint('M61 48L52 25L34 12L14 11L18 28L25 43L48 54Z', coat(28, 18, 62, 50));
        line('M-61 42Q-51 9 -28 5Q-3 -1 15 3', '#ffce9f', 1.8);
        line('M35 7Q57 15 64 46L59 75', '#9bebff', 1.7);
        paint('M-56 48L-41 25L-22 18L-12 34H12L24 18L43 26L57 48L56 77L43 107L35 130L16 139H-17L-36 129L-43 105L-55 78Z',
          steel, '#321619', 2.7);
        paint('M-56 49L-42 27L-23 19L-13 35H13L24 19L42 28L51 45L23 52L0 50L-26 51Z',
          grad(0, 19, 3, 55, ['#ffeac2', '#b2752e', '#edbd6c', '#fff4c6']));
        paint('M-54 65L-39 74L-12 76L-26 92L-22 110L-38 108L-50 86Z',
          grad(-49, 81, -21, 108, ['#8b4d24', '#f5c783', '#713619']));
        paint('M54 64L38 74L12 76L26 92L22 109L38 106L50 85Z',
          grad(24, 78, 56, 99, ['#ffe6a5', '#b97a32', '#60301b']));
        paint('M-25 108L-12 105H14L25 108L33 116L29 130L16 138H-16L-30 130L-33 117Z',
          grad(0, 108, 0, 140, ['#694224', '#eed197', '#a26428', '#fce4a8']), '#542a19', 1.5);
        line('M-40 105L-29 116H29L40 104', '#291922', 3.1);
        line('M-31 122L-21 125H21L30 122M-16 136H14', '#ffdd91', 1.4);
        paint('M-53 56L-10 62L-5 68L-15 75L-40 72L-50 67ZM53 56L10 62L5 68L15 75L40 72L50 67Z', '#071421');
        paint('M-49 60L-12 65L-15 70L-40 69L-46 66ZM49 60L12 65L15 70L40 69L46 66Z', '#efffff', '#4af5ff', 1.4);
        g.globalCompositeOperation = 'lighter';
        g.drawImage(cache.glows.cyan, -56, 55, 50, 23);
        g.drawImage(cache.glows.cyan, 6, 55, 50, 23);
        g.restore();
      }
      if (headOnly) return drawHead();

      // 시선에 맞춰 오른쪽으로 틀어진 어깨와 목의 적층 프레임
      paint('M-182 306L-151 165L-96 134L-64 128L-37 86L48 94L67 132L141 159L185 247L177 330H-179Z', ink);
      for (var i = 0; i < 5; i++) {
        g.save();
        g.translate(0, i * 9);
        paint('M-52 89L18 124L50 97L49 115L19 137L-55 107Z', alloy(4, 112, 7, 138), ink, 2);
        line('M-52 92L3 119M32 116L50 101', '#91b7ce', .8);
        g.restore();
      }
      paint('M-74 134L-59 100L-51 98L-23 149L19 173L17 185Z', coat(-70, 115, -43, 154), ink, 2);
      line('M-75 134L-59 100L-52 99L-36 130', rim, 2);
      paint('M45 155L58 117L66 122L76 135L118 149L76 150Z', coat(63, 121, 61, 150), ink, 2);
      line('M57 119L66 122L76 135L116 147', cold, 2);

      // 3/4 원근에 따라 먼 쪽 견갑은 작게, 앞쪽 견갑은 화면 밖까지 연장한다.
      paint('M82 165L110 138Q147 134 164 159L189 212L204 330H116Z', coat(162, 141, 128, 206), ink, 3);
      paint('M110 140Q151 134 166 163L180 193L151 174Z', grad(143, 142, 150, 178, [cold, '#4c709735', '#010e24b3']));
      line('M105 144L118 138Q148 136 164 160L187 207', cold, 2.4);
      line('M151 204L177 196L187 217L162 238M163 255L190 230L197 239', ink, 3);
      paint('M148 219L157 205L178 200L158 223Z', gild(162, 196, 167, 221));
      paint('M-105 142L-131 126Q-171 116 -197 155L-220 211V330H-91L-67 191Z', coat(-166, 123, -121, 223), ink, 3);
      paint('M-215 190L-198 154Q-168 113 -132 127L-102 142L-135 138L-174 151Z', grad(-181, 127, -151, 157, [hot, rim, red, dark]));
      paint('M-220 219L-194 188L-134 164L-115 171L-147 228L-178 240L-220 278Z', alloy(-207, 201, -171, 258), ink, 2.5);
      paint('M-220 210L-193 180L-153 162L-115 166L-177 188Z', gild(-180, 164, -170, 198), ink, 2);
      line('M-218 195L-194 152Q-167 116 -131 127L-105 141', hot, 2.3);
      line('M-188 154L-174 143L-140 134M-193 181L-166 170', rim, 1.4);
      paint('M-219 240L-178 205L-142 193L-122 260L-181 310L-220 317Z', coat(-198, 211, -151, 271), ink, 3);
      // 흉갑의 모서리, 금속 재질 경계, 통풍구
      paint('M-146 179L-104 133L-56 128L21 175L64 151L114 148L158 190L133 240L101 324H-71L-124 263Z',
        grad(-121, 144, 117, 255, [red, dark, ink, dark, red, dark]), ink, 3);
      paint('M-147 178L-107 132L-63 128L12 174L-18 185L-88 156Z', coat(-90, 128, -92, 184), ink, 2);
      paint('M-141 170L-106 133L-66 130L-34 150L-85 141L-106 142Z', grad(-133, 152, -63, 150, [red, rim, hi, red]));
      paint('M-144 185L-92 155L-9 184L10 199L-4 245L-102 216Z',
        grad(-51, 159, -72, 228, [hi, red, red, dark, ink]), ink, 2);
      paint('M-122 177L-92 156L-9 185L7 197L-20 192L-84 168Z', grad(-99, 160, -11, 197, [hi, red, hi, '#fff1c9']));
      paint('M-130 193L-81 209L-1 218L0 243L-86 221Z', grad(-73, 202, -84, 224, [dark,'#190c23']));
      line('M-144 179L-105 133L-63 128L12 174L-10 184L-91 155L-139 181', rim, 1.4);
      line('M-101 207L-84 215L-14 235M-93 155L-109 136M-49 144L-54 158L-34 166', '#250e22', 1.2);
      paint('M-119 215L-85 228L-12 249L4 266L-75 249Z', gild(-87, 219, -94, 250), ink, 2);
      paint('M-110 232L-77 253L-5 272L29 261L90 249L74 292L1 325L-73 301Z', coat(-48, 242, -60, 304), ink, 2);
      paint('M47 174L73 150L112 146L151 188L123 213L65 234Z',
        grad(65, 173, 107, 223, [hi, red, dark, ink]), ink, 2);
      paint('M58 176L85 158L114 153L139 183L99 164Z', coat(102, 149, 94, 173));
      line('M51 175L74 149L114 146L149 185', cold, 1.7);
      line('M61 198L98 164L140 171M76 225L119 206L140 184', ink, 1.5);
      paint('M75 244L120 218L141 198L121 231L79 253Z', gild(100, 220, 118, 248), ink);
      for (var l = 0; l < 5; l++) {
        line('M' + (-109+l*5) + ' 186l4 8', dark, 2.6);
        line('M' + (-108+l*5) + ' 186l4 8', '#ffe7c466', .7);
      }

      // 아크 리액터. 냉각 핀과 코일을 서로 다른 각도로 배치한다.
      g.save();
      g.translate(30, 217);
      g.transform(.96, -.04, -.08, 1, 0, 0);
      paint('M-46 -11L-31 -40L5 -48L34 -37L46 1L35 34L6 48L-36 34Z', coat(-51, -29, 41, 42), ink, 2);
      disc(g, 0, 0, 39, ink);
      disc(g, 0, 0, 36, alloy(-20, -35, 13, 38));
      disc(g, 0, 0, 32, '#041425');
      for (var n = 0; n < 36; n++) {
        g.rotate(tau / 36);
        g.fillStyle = n % 3 ? '#29c7ff' : '#e1fdff';
        g.fillRect(-1.6, -31, 3.2, n % 3 ? 4 : 7);
        if (n % 6 === 0) disc(g, 0, -34, 1.2, ink);
      }
      disc(g, 0, 0, 24, '#44e2ff');
      disc(g, 0, 0, 22, '#0758ad');
      disc(g, 0, 0, 20, '#fff');
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.cyan, -86, -86, 172, 172);
      g.drawImage(cache.glows.cyan, -152, -3, 304, 6);
      g.restore();

      drawHead();

      g.save();
      g.translate(-125, 224);
      g.rotate(-.27);
      paint('M-40 84L-32 27L-31 1L-16 -29L20 -31L35 -11L41 29L31 109L-24 113Z',
        coat(-39, 12, 35, 80), ink, 3);
      paint('M-32 42L-16 55L21 55L39 40L32 78L14 92L-18 88L-37 68Z',
        gild(-33, 50, 31, 77), ink, 2);
      paint('M-34 -2L-26 -28L-19 -33L-14 -17L-18 -1L-8 -12L-9 -40L-2 -45L5 -42L8 -10L12 -37L20 -41L26 -37L25 -9L32 -28L40 -27L43 -21L39 4L37 22L24 43L-11 46L-31 28Z',
        coat(-37, -36, 26, 32), ink, 2.4);
      line('M-24 -19L-21 -15M-8 -27L4 -28M11 -25L25 -26M31 -14L40 -15M-30 26L-15 36L21 34', '#ffc38a', 1.8);
      disc(g, 3, 15, 19, alloy(-13, 0, 17, 22));
      disc(g, 3, 15, 13, '#26c6f5');
      g.drawImage(cache.glows.cyan, -34, -22, 74, 74);
      disc(g, 3, 15, 8.5, '#f0ffff');
      g.restore();
    }, headOnly ? 1 : 3);
  }

  /**
   * 1-B. 원피스 키자루(보르살리노) 전용 격납고 포트레이트
   * (해군 대장 정의 코트 + 금색 견장 + 노란 줄무늬 정장 + 주황 틴트 선글라스 + 검지 광자 성운)
   */
  function buildKizaruPortrait(headOnly) {
    return bake(headOnly ? 180 : 440, headOnly ? 180 : 330, function (g) {
      g.translate(0, headOnly ? -80 : -155);
      g.lineJoin = 'round';
      var ink = '#090d16';

      function drawHead() {
        // 굵은 음영과 가는 주름을 겹친 얼굴, 곱슬머리, 금색 선글라스
        g.save();
        g.translate(-11, -4);
        g.rotate(.105);
        g.scale(1.08, 1.13);
        var skin = gradient(g, -38, 49, 32, 98, ['#ffe4b1','#d7a16b','#885840']);
        shape(g, 'M-43 51Q-51 13 -6 11Q36 6 43 36L39 79L34 102L20 123L5 133H-9L-27 120L-40 91Z', skin, ink, 2);
        shape(g, 'M-39 44L-31 26L4 19L28 31L18 48L-10 51L-17 56L-31 54Z', '#ffe298');
        shape(g, 'M26 27L39 39L37 79L27 88L14 116L4 123L-9 123L-24 107L-12 114L5 111L17 95L10 87L14 72L3 67L18 44Z', '#8b392b');
        shape(g, 'M-34 76L-21 70L-6 76L-19 101L-28 96Z', '#fbbc7b');
        shape(g, 'M-40 72L-34 92L-19 113L-4 124L13 118L33 80L39 74L32 106L18 125L4 134H-10L-30 119L-40 96Z', '#562c2c', ink, 1.3);
        shape(g, 'M-4 66L-11 89L-4 93L10 88L4 85L1 69Z', '#94432d');
        shape(g, 'M-4 63L-10 86L-5 90L0 87L-2 75Z', '#ffe0a4');
        shape(g, 'M-12 88L-6 93L0 92M5 90L9 89M-14 87L-22 99M12 85L21 100M-16 45Q-3 43 9 44', null, '#67231f', 1.25);
        shape(g, 'M-20 101Q-7 94 2 99Q13 93 19 99Q6 109 -20 101Z', '#47191c');
        shape(g, 'M-14 100Q-7 97 3 101L13 98Q7 104 -14 100Z', '#fff9d4');
        shape(g, 'M-11 111Q0 111 8 108L-2 115Z', '#65231c');
        shape(g, 'M-2 119L-13 108L-7 122L-15 117L-9 126L-4 124L-1 130L9 119L4 120L8 111Z', ink);
        shape(g, 'M-43 69Q-57 59 -51 48Q-60 42 -53 32Q-56 21 -42 18Q-40 6 -29 8Q-23 -2 -12 2Q-1 -7 10 1Q25 -5 32 6Q45 4 47 16Q60 21 54 32Q61 38 53 49Q55 66 40 75L33 52L37 36L26 26L16 28L9 23L-8 26L-14 23L-28 30L-34 45L-31 59Z',
          gradient(g, -36, 1, -6, 46, ['#56332f','#241b28',ink]), ink, 1.8);
        for (var d = -1; d <= 1; d += 2) {
          g.save();
          g.scale(d, 1);
          shape(g, 'M3 6Q21 -2 25 12L20 8Q34 6 36 19L32 15Q55 16 48 37L44 25L37 24L27 16L13 14Z', d > 0 ? '#784726' : '#59403d');
          shape(g, 'M18 3Q25 2 31 9Q44 6 46 19Q57 21 51 29', null, d > 0 ? '#fff28f' : '#ffae5c', 1.6);
          shape(g, 'M37 66Q55 51 48 73L39 86L34 83Z', skin, ink, 1.5);
          shape(g, 'M40 77L45 67L39 71M33 81L22 85M31 86L24 88M24 105L19 113M27 105L22 114M30 105L25 115', null, '#451f20', 1);
          shape(g, 'M2 56L6 50L24 44L32 45L18 49Z', ink);
          shape(g, 'M5 55Q18 49 39 54L41 62Q39 76 26 80Q11 83 6 70Z',
            gradient(g, 12, 51, 28, 78, ['#643830', '#a34d39', '#cf9251']), '#f5d98d', 1.9);
          shape(g, 'M8 63Q18 60 32 62L26 66L17 66Z', '#54251f');
          shape(g, 'M9 56L30 53L18 77L12 73Z', '#ffe5ad37');
          shape(g, 'M5 56L38 53L45 56', null, '#ffedb1', 1.3);
          shape(g, 'M8 36Q17 37 23 33M4 41Q17 43 29 37M16 87L26 92M12 88L20 99', null, '#714330', 1);
          for (var whisker = 0; whisker < 8; whisker++) {
            var sx = 6 + 3 * whisker;
            var sy = 121 - 1.02 * whisker;
            shape(g, 'M' + sx + ' ' + sy + 'l2 -4', null, '#32202c', 1);
          }
          g.restore();
        }
        shape(g, 'M-5 61Q0 58 6 61', null, '#ffdd76', 2.5);
        g.globalCompositeOperation = 'lighter';
        drawStarburst(g, 30, 54, 6, 1, 4, '#fae5a5');
        g.restore();
      }
      if (headOnly) return drawHead();

      // 등 뒤 황금 광자 후광
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.gold, -112, 57, 224, 204);
      g.globalCompositeOperation = 'source-over';

      // 1) 양 어깨에 걸친 해군 대장 흰색 정의 코트 & 금색 견장(Epaulets)
      for (var s = -1; s <= 1; s += 2) {
        g.save();
        g.scale(s, 1);
        // 코트 외곽 망토
        shape(g, 'M45 128L142 146L196 196L215 325H92L74 190Z',
          gradient(g, 60, 130, 195, 310, ['#ffffff', '#e2e8f0', '#94a3b8', '#475569']), ink, 2.5);
        // 코트 높은 칼라
        shape(g, 'M36 105L74 114L85 168L42 156Z',
          gradient(g, 36, 105, 80, 165, ['#ffffff', '#cbd5e1']), ink, 2);
        // 해군 대장 황금 견장
        shape(g, 'M74 128L154 143L148 164L70 147Z',
          gradient(g, 74, 128, 154, 160, ['#fef08a', '#eab308', '#a16207']), ink, 2);
        // 견장 금술 장식
        g.fillStyle = '#fde047';
        for (var f = 0; f < 6; f++) {
          g.fillRect(136 + f * 3.2, 156, 2.2, 12);
        }
        g.restore();
      }

      // 2) 노란 줄무늬 슈트 상의 & 짙은 녹색 셔츠/넥타이
      shape(g, 'M-96 154L-44 132H44L96 154L116 325H-116Z',
        gradient(g, -95, 140, 95, 310, ['#facc15', '#eab308', '#ca8a04', '#854d0e']), ink, 2.4);

      // 수트 세로 핀스트라이프 줄무늬
      g.save();
      g.strokeStyle = 'rgba(113, 63, 18, 0.55)';
      g.lineWidth = 2.2;
      for (var sx = -96; sx <= 96; sx += 14) {
        g.beginPath();
        g.moveTo(sx, 145);
        g.lineTo(sx * 1.08, 322);
        g.stroke();
      }
      g.restore();

      // 다크 그린 셔츠 V존 & 라벤더/퍼플 타이
      shape(g, 'M-34 134L0 232L34 134Z', '#143326', ink, 2);
      shape(g, 'M-38 132L-12 162L0 150L-24 122Z', '#1d4734', ink, 1.8);
      shape(g, 'M38 132L12 162L0 150L24 122Z', '#1d4734', ink, 1.8);
      shape(g, 'M-10 152H10L14 224L0 242L-14 224Z',
        gradient(g, -10, 152, 10, 238, ['#c084fc', '#7e22ce', '#4c1d95']), ink, 1.6);

      // 수트 라펠(깃)
      shape(g, 'M-44 132L-68 176L-16 236L-32 142Z', '#fde047', ink, 1.8);
      shape(g, 'M44 132L68 176L16 236L32 142Z', '#eab308', ink, 1.8);

      // 견장과 수트의 그림자, 녹색 셔츠 아래 넥타이 매듭
      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(side, 1);
        shape(g, 'M39 108L67 119L55 142L86 157L112 253L119 190L146 165L89 135Z', '#595475');
        shape(g, 'M69 112L76 117L69 134L113 202L66 170L102 260L55 182Z', '#fffbe9', ink, 1.4);
        shape(g, 'M72 128L142 131L162 143L147 158L86 147Z',
          gradient(g, 104, 129, 102, 155, ['#fff6ae', '#ffbe20', '#8a390e']), ink, 2);
        for (var j = 0; j < 11; j++) {
          var tassel = 94 + j * 5.5;
          shape(g, 'M' + tassel + ' ' + (144 + j * .87) + 'l5 1l5 22l-5 -3Z', j % 2 ? '#fabc28' : '#ffc445', '#9c5510');
        }
        shape(g, 'M40 127L79 157L62 159L74 172L15 251L39 176L32 139Z',
          gradient(g, 35, 135, 59, 189, ['#fff5a2', '#ffc91a', '#ad5511']), '#37191d', 1.6);
        shape(g, 'M40 134L50 160L25 224L45 164Z', '#fff297');
        shape(g, 'M81 189L60 228L92 201L101 183L94 263L49 253Z', '#77331966');
        g.restore();
      }
      shape(g, 'M-12 159L0 150L12 159L4 175L11 223L-3 235L-1 176Z', '#4d255b', ink, 1.5);
      shape(g, 'M-9 158L0 153L10 158L-4 165Z', '#e69afa');
      shape(g, 'M-27 99H26L29 136L0 152L-30 134Z', '#74352c', ink, 2);
      shape(g, 'M24 112L26 135L0 151L11 135Z', '#b86943');

      drawHead();

      // 검지 끝의 광자와 빛을 받는 장갑
      shape(g, 'M54 294L55 235L71 219L105 224L128 296Z', '#f9c43c', ink, 2);
      shape(g, 'M62 245L57 201L65 179L83 173L86 135Q88 124 95 133L99 178L114 200L104 229L98 245Z',
        gradient(g, 58, 190, 102, 222, ['#fff6ac','#f3b163','#853528']), ink, 2);
      shape(g, 'M83 174L96 193L88 213L83 196L63 193L61 207L78 213L66 215L75 235L96 239L108 216L109 190L97 177L92 139Z', '#8a372b');
      shape(g, 'M99 219Q91 210 93 203L103 193L96 179L82 176L79 184L85 197L75 203L66 194L67 184L58 190L56 210L64 217L71 218',
        '#ef9a54', ink, 1.5);
      shape(g, 'M85 197L75 179L66 181L67 191L77 204L85 200M68 199L76 209L70 214L62 200M99 190L90 189L79 193L72 190L76 184L96 178', '#ffc079', ink, 1.4);
      shape(g, 'M87 169L91 133L93 175M78 188L95 181L84 188Z', '#fffbc3');
      var fx = 91, fy = 128;
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.gold, fx - 52, fy - 52, 104, 104);
      drawStarburst(g, fx, fy, 39, 4, 4, '#fde047');
      drawStarburst(g, fx, fy, 28, 5, 8, '#ffffff');
      disc(g, fx, fy, 9, '#ffffff');
      g.globalCompositeOperation = 'source-over';
    }, headOnly ? 1 : 3);
  }

  /**
   * 1-C. 주술회전 고죠 사토루 전용 격납고 포트레이트
   * (은백발, 검은 안대, 짙은 하이넥 제복과 시전 손)
   */
  function buildGojoPortrait(headOnly) {
    return bake(headOnly ? 180 : 440, headOnly ? 180 : 330, function (g) {
      g.translate(0, headOnly ? -80 : -155);
      g.lineJoin = 'round';
      var ink = '#050811';

      function drawHead() {
        g.save();
        g.translate(3, 17);
        g.rotate(.065);
        var peach = gradient(g,-32,70,22,125,['#fdf3ee','#ffd5bf','#de999e']);
        shape(g, 'M-40 51Q-35 11 0 30Q42 24 40 61L35 94L28 106L8 122L-2 126L-13 122L-34 103Z', peach, ink, 2);
        shape(g, 'M-35 74L-16 82L-8 90L10 74L29 73L16 90L33 85L26 104L4 120L-8 117L-21 109L-33 99Z', '#fff0df');
        shape(g, 'M-37 71L-3 81L-25 85L-30 98L-15 116L-33 104ZM32 65L36 70L29 98L12 111L29 86L13 88Z', '#944964');
        shape(g, 'M-11 92L-4 80L-4 91L1 94L-7 95Z', '#d3908c');
        shape(g, 'M-10 93L-6 96M-16 102Q-5 108 14 99Q1 110 -16 102M-3 111L3 110', null, '#522336', 1.3);
        shape(g, 'M-11 104Q2 105 10 102Q1 107 -11 104Z', '#fff');
        for (var e = -1; e <= 1; e += 2) {
          g.save();
          g.scale(e,1);
          shape(g, 'M35 68Q54 58 43 83L36 91L33 87Z', peach, ink, 1.4);
          shape(g, 'M36 81L42 73L37 76L39 82', null, '#894261', 1.5);
          g.restore();
        }

        // 낮은 이마선을 감싸는 안대와 뒤로 뻗은 은백색 머리.
        shape(g, 'M-45 56Q-9 60 39 51L41 73L34 82L17 88L-18 89L-40 78Z',
          gradient(g, 0, 52, 7, 88, ['#242542','#171927','#050812']), '#080916', 2.2);
        shape(g, 'M-42 58Q-5 63 37 54M-39 72Q-15 81 9 78L35 70', null, '#6c6b8e', 1.35);
        shape(g, 'M-40 69Q-10 77 38 60L32 71L17 77L-22 81Z', '#252941');
        var hair = gradient(g, -7, 0, 19, 62, ['#fffdf8','#e0ebff','#8a9dcd','#525378']);
        shape(g, 'M-43 62Q-53 52 -64 53L-51 48L-63 36Q-51 38 -44 40L-56 20Q-39 27 -32 31L-42 1Q-28 10 -23 22Q-28 2 -16 -13L-9 18Q-3 -8 9 -20L8 13Q23 -15 38 -18Q29 -6 25 16Q44 -5 55 -7L41 22Q54 14 68 13L49 34L64 34L48 46L58 50L34 59L12 53L-1 62L-18 55L-31 63Z',
          hair, '#4b587d', 1.6);
        shape(g, 'M-54 39L-33 46L-50 23Q-31 32 -20 49L-32 11Q-13 22 -6 45L-15 -5Q-6 6 -3 32Q1 3 10 -10L6 35Q20 4 32 -11L20 39L48 -1L34 42L61 17L41 45L49 44L28 53L15 43L0 54L-18 46L-31 53Z',
          gradient(g, 0, -6, 5, 53, ['#fffdf8','#f3faff','#a5b8ed']));
        shape(g, 'M-42 56L-58 49L-43 49L-50 38L-23 55M-20 20L-7 49L-12 47M22 24L9 51L27 41L31 50L46 44', null, '#7f91bf', 1.3);
        shape(g, 'M-35 15L-27 29M9 -16L3 10M33 -13L26 4M55 -6L43 12', null, '#f9ffff', 1.7);
        g.restore();
      }
      if (headOnly) return drawHead();

      // 배후 무하한 우주 후광
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.cyan, -145, 35, 290, 240);
      g.drawImage(cache.glows.purple, -110, 75, 220, 220);
      g.globalCompositeOperation = 'source-over';

      // 1) 도쿄 주술고전 다크 네이비 하이넥 제복 상의
      shape(g, 'M-148 215L-98 164L-46 146H46L98 164L148 215L168 326H-168Z',
        gradient(g, -130, 150, 130, 320, ['#1e293b', '#0f172a', '#070b16', '#030610']), ink, 2.6);

      // 의복 입체 주름 하이라이트 & 무하한 림라이트
      shape(g, 'M-98 164L-46 146L-68 232L-124 275Z', 'rgba(56, 189, 248, 0.14)');
      shape(g, 'M98 164L46 146L68 232L124 275Z', 'rgba(244, 63, 94, 0.14)');
      shape(g, 'M-98 164L-148 215', null, '#38bdf8', 1.8);
      shape(g, 'M98 164L148 215', null, '#fb7185', 1.8);

      // 높은 옷깃을 따라 들어오는 두 술식의 반사광
      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(side, 1);
        var light = side > 0 ? '#ff627e' : '#36deff';
        shape(g, 'M10 170L88 160L136 194L101 182L72 192L87 173L26 183L5 218Z', '#090b1b');
        shape(g, 'M61 152L112 171L92 173L113 193L73 169L48 173L30 183Z',
          gradient(g, 85, 155, 57, 182, [light, '#444171', '#0e1227']));
        shape(g, 'M82 194L76 217L117 248L130 231L148 278L91 245L56 198L68 216Z', '#10122a');
        shape(g, 'M0 173L60 161L53 109L34 115L22 135L0 141Z',
          gradient(g, 56, 126, 3, 136, [light, '#2d3456', '#141529', '#070916']), ink, 2.5);
        shape(g, 'M55 148L40 141L50 148L20 168L51 160Z', '#070b1b');
        shape(g, 'M58 159L5 175L22 168L49 160Z', light);
        g.restore();
      }
      shape(g, 'M-5 175L-6 219M-38 170L-26 185L-26 198L-11 218', null, '#49567a', 1.2);
      disc(g, -16, 186, 7.5, ink);
      disc(g, -16, 186, 6.2, gradient(g, -15, 179, -17, 192, ['#ffffed','#ffc138','#a14421']));
      shape(g, 'M-16 186C-16 181 -10 186 -15 189C-21 190 -21 181 -14 181', null, '#812d21', 1.3);

      drawHead();

      // 소매 위로 드러나는 시전 손. 작은 술식 광원은 손끝에만 배치한다.
      g.save();
      g.translate(66, 203);
      g.rotate(-.24);
      shape(g, 'M-25 96L-25 48L-19 17L15 14L28 39L41 103Z',
        gradient(g, -28, 35, 32, 74, ['#5e648e', '#242745', '#111527']), ink, 2.6);
      shape(g, 'M-21 38L-8 51L25 44M-23 46L-10 55L25 50', null, '#7683ad', 1.3);
      shape(g, 'M-13 36L-20 10L-19 -7L-10 -22L-4 -19L-8 4L-2 4L-3 -23L6 -56Q14 -63 16 -54L9 -21L11 -13L27 -46Q33 -50 35 -44L30 -28L17 -3L22 6L20 22L12 37Z',
        gradient(g, -17, 10, 22, 25, ['#ffe7d2','#e5b4a8','#814a6e']), ink, 2);
      shape(g, 'M-17 0L-10 8L-2 9L-4 17M12 -12L3 3L11 15L9 26M23 -19L18 -11', null, '#995d6a', 1.3);
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.purple, -30, -85, 88, 68);
      drawStarburst(g, 15, -55, 16, 2.2, 4, '#edcfff');
      g.restore();
    }, headOnly ? 1 : 3);
  }

function buildPortrait(suit, headOnly) {
    if (suit.archetype === 'kizaru') return buildKizaruPortrait(headOnly);
    if (suit.archetype === 'gojo') return buildGojoPortrait(headOnly);
    return buildIronManPortrait(suit, headOnly);
  }

  // 지면 파편의 난수는 전투 난수와 분리한다.
  function cityNoise(seed) {
    return function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  /**
   * 3. 광원·투사체(아군 vs 고대비 적 탄환)·드롭 아이템 오프스크린 캐싱
   */
  function buildItemAndProjectileSprites() {
    cache.glows.cyan = makeRadialGlow(64, 'rgba(255,255,255,0.92)', 'rgba(0,229,255,0.44)', 'rgba(0,229,255,0)');
    cache.glows.gold = makeRadialGlow(64, 'rgba(255,255,255,0.94)', 'rgba(255,230,0,0.48)', 'rgba(245,197,66,0)');
    cache.glows.red = makeRadialGlow(64, 'rgba(255,220,220,0.88)', 'rgba(255,46,99,0.48)', 'rgba(255,46,99,0)');
    cache.glows.green = makeRadialGlow(64, 'rgba(235,255,235,0.9)', 'rgba(57,255,20,0.42)', 'rgba(57,255,20,0)');
    cache.glows.magenta = makeRadialGlow(64, 'rgba(255,225,240,0.85)', 'rgba(255,42,133,0.45)', 'rgba(255,42,133,0)');
    cache.glows.purple = makeRadialGlow(64, 'rgba(245,230,255,0.94)', 'rgba(181,76,255,0.52)', 'rgba(126,34,206,0)');
    cache.glows.orange = makeRadialGlow(64, 'rgba(255,245,220,0.92)', 'rgba(255,107,0,0.48)', 'rgba(255,60,0,0)');

    // 스타버스트 섬광 스프라이트 (키자루 광자 & 적 발사 임박 경고)
    cache.stars.gold = bake(48, 48, function (g) {
      g.drawImage(cache.glows.gold, -24, -24, 48, 48);
      drawStarburst(g, 0, 0, 21, 3.5, 4, '#FFE94D');
      drawStarburst(g, 0, 0, 12, 2.2, 8, '#FFFFFF');
    }, 2);

    cache.stars.danger = bake(44, 44, function (g) {
      disc(g, 0, 0, 15, 'rgba(7, 2, 10, 0.85)');
      drawStarburst(g, 0, 0, 20, 4.2, 4, '#FF1E56');
      drawStarburst(g, 0, 0, 12, 2.5, 4, '#FFF200');
      disc(g, 0, 0, 3.5, '#FFFFFF');
    }, 2);

    // 에너지 코어 4등급
    cache.cores.small = buildCoreSprite(28, '#00E5FF', cache.glows.cyan, 6, false);
    cache.cores.medium = buildCoreSprite(34, '#39FF14', cache.glows.green, 8, true);
    cache.cores.large = buildCoreSprite(40, '#FFE600', cache.glows.gold, 10, true);
    cache.cores.mega = buildCoreSprite(46, '#00E5FF', cache.glows.gold, 12, true);

    // 스타크 크레딧 & 특수 드롭
    cache.pickups.credit = (function () {
      var sz = 36, c = makeOffscreen(sz, sz), g = c.getContext('2d'), mid = sz / 2;
      g.drawImage(cache.glows.gold, 0, 0, sz, sz);
      drawPolygon(g, mid, mid, 10, 6, -Math.PI / 2);
      g.fillStyle = '#FFE600'; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#FFF7B2'; g.stroke();
      drawPolygon(g, mid, mid, 5.5, 6, -Math.PI / 2);
      g.strokeStyle = '#B45309'; g.lineWidth = 1.4; g.stroke();
      return c;
    })();

    cache.pickups.repair = (function () {
      var sz = 40, c = makeOffscreen(sz, sz), g = c.getContext('2d'), mid = sz / 2;
      g.drawImage(cache.glows.green, 0, 0, sz, sz);
      g.fillStyle = '#0F291E'; g.strokeStyle = '#39FF14'; g.lineWidth = 2;
      roundRectPath(g, mid - 10, mid - 10, 20, 20, 5); g.fill(); g.stroke();
      g.fillStyle = '#39FF14';
      g.fillRect(mid - 2.5, mid - 6.5, 5, 13);
      g.fillRect(mid - 6.5, mid - 2.5, 13, 5);
      return c;
    })();

    cache.pickups.magnet = (function () {
      var sz = 40, c = makeOffscreen(sz, sz), g = c.getContext('2d'), mid = sz / 2;
      g.drawImage(cache.glows.cyan, 0, 0, sz, sz);
      g.lineWidth = 3.5; g.strokeStyle = '#00E5FF';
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

    cache.pickups.bomb = (function () {
      var sz = 42, c = makeOffscreen(sz, sz), g = c.getContext('2d'), mid = sz / 2;
      g.drawImage(cache.glows.cyan, 0, 0, sz, sz);
      g.fillStyle = '#1E293B'; g.strokeStyle = '#00E5FF'; g.lineWidth = 2.2;
      g.beginPath(); g.arc(mid, mid, 10, 0, Math.PI * 2); g.fill(); g.stroke();
      disc(g, mid, mid, 5.2, '#FFE600');
      disc(g, mid, mid, 2.4, '#FFFFFF');
      return c;
    })();

    cache.pickups.crate = (function () {
      var sz = 54, c = makeOffscreen(sz, sz), g = c.getContext('2d'), mid = sz / 2;
      g.drawImage(cache.glows.gold, 0, 0, sz, sz);
      roundRectPath(g, mid - 15, mid - 12, 30, 24, 5);
      g.fillStyle = '#C81E2B'; g.fill();
      g.lineWidth = 2.4; g.strokeStyle = '#F5C542'; g.stroke();
      g.fillStyle = '#F5C542';
      g.fillRect(mid - 15, mid - 2, 30, 4);
      g.fillRect(mid - 9, mid - 12, 3, 24);
      g.fillRect(mid + 6, mid - 12, 3, 24);
      disc(g, mid, mid, 5.5, '#00E5FF');
      disc(g, mid, mid, 2.6, '#FFFFFF');
      return c;
    })();

    // 리펄서 중심부와 양쪽 이온 궤적
    cache.projectiles.repulsor = bake(54, 26, function (g) {
      g.drawImage(cache.glows.cyan, -11, -13, 32, 26);
      var streak = gradient(g, -26, 0, 14, 0, ['#0284ff00', '#009cff', '#67ffff', '#ffffff']);
      shape(g, 'M-26 0L8 -4L16 -2L19 0L16 2L8 4Z', streak);
      shape(g, 'M-25 -6L7 -4L-19 -4ZM-25 6L7 4L-19 4Z', streak);
      shape(g, 'M-12 0L9 -1.9L17 0L9 1.9Z', '#fff');
    }, 2);

    // 아군 미사일 (시안-블루 & 발키리 골드 — 적의 적색 탄환과 절대 겹치지 않도록 시인성 분리!)
    cache.projectiles.missile = buildMissileSprite('#0284C7', '#E0F2FE', '#38BDF8', cache.glows.cyan);
    cache.projectiles.valkyrie = buildMissileSprite('#EAB308', '#00E5FF', '#FEF08A', cache.glows.gold);

    // 키자루 팔척경공옥 광탄
    cache.projectiles.yasakani = bake(44, 26, function (g) {
      g.drawImage(cache.glows.gold, -8, -13, 30, 26);
      shape(g, 'M-20 0L4 -5L18 0L4 5Z', gradient(g, -20, 0, 18, 0, ['rgba(255,233,77,0)', '#FFE94D', '#FFFFFF']));
      drawStarburst(g, 10, 0, 11, 2.6, 4, '#FFFFFF');
    }, 2);

    /**
     * [핵심 요구사항 #5] 적 탄환 전용 고대비 디자인
     * 어두운 칠흑색 외곽 대비 링(#07010A) + 회전 가시 마름모 + 형광 스칼렛/오렌지 테두리 + 순백색 코어
     * 어떤 화려한 아군 이펙트 위에서도 적 총알이 100% 또렷하게 분리되어 보입니다!
     */
    cache.projectiles.enemy = bake(34, 34, function (g) {
      // 1) 검은색 고대비 실루엣 백플레이트
      disc(g, 0, 0, 10.2, '#07010A');
      drawStarburst(g, 0, 0, 13.5, 6.2, 4, '#07010A');
      // 2) 형광 스칼렛-오렌지 가시 코어
      drawStarburst(g, 0, 0, 11.2, 5.0, 4, '#FF1E56');
      disc(g, 0, 0, 6.4, '#FF5E00');
      // 3) 중심 순백-옐로우 핵
      disc(g, 0, 0, 3.4, '#FFF7CC');
    }, 2);

    // 스나이퍼/고속 적 저격탄 (길쭉한 고대비 스칼렛 창 형태)
    cache.projectiles.enemyFast = bake(44, 26, function (g) {
      shape(g, 'M-18 0L-2 -9L19 0L-2 9Z', '#07010A');
      shape(g, 'M-14 0L-1 -6.4L16 0L-1 6.4Z', '#FF1E56');
      shape(g, 'M-6 0L1 -3.2L12 0L1 3.2Z', '#FFE600');
      disc(g, 3, 0, 2.4, '#FFFFFF');
    }, 2);

    // 아크 배리어 오브 & 하이퍼 아크 실드 오브
    cache.projectiles.redOrb = buildOrbSprite(26, '#ff74a0', '#fff0d4', cache.glows.red);
    cache.projectiles.lightBlade = bake(48, 48, function (g) {
      g.drawImage(cache.glows.gold, -24, -24, 48, 48);
      shape(g, 'M-4 8L0 -23L4 8H9V11H2V20H-2V11H-9V8Z', '#fff', '#ffbd21', 1.5);
    }, 2);
    cache.projectiles.barrierOrb = buildOrbSprite(44, '#00E5FF', '#FFFFFF', cache.glows.cyan);
    cache.projectiles.hyperOrb = buildOrbSprite(54, '#FFE600', '#00E5FF', cache.glows.gold);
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

  function buildMissileSprite(bodyColor, finColor, tipColor, glowCanvas) {
    var w = 38, h = 22;
    var c = makeOffscreen(w, h);
    var g = c.getContext('2d');
    var cy = h / 2;
    g.drawImage(glowCanvas, -2, cy - 11, 22, 22);
    g.fillStyle = '#FFE600';
    g.beginPath();
    g.moveTo(2, cy);
    g.lineTo(12, cy - 3.8);
    g.lineTo(12, cy + 3.8);
    g.closePath();
    g.fill();
    g.fillStyle = finColor;
    g.beginPath();
    g.moveTo(11, cy - 6.5);
    g.lineTo(19, cy - 2);
    g.lineTo(19, cy + 2);
    g.lineTo(11, cy + 6.5);
    g.closePath();
    g.fill();
    g.fillStyle = bodyColor;
    g.beginPath();
    g.moveTo(11, cy - 3.8);
    g.lineTo(26, cy - 3.8);
    g.lineTo(34, cy);
    g.lineTo(26, cy + 3.8);
    g.lineTo(11, cy + 3.8);
    g.closePath();
    g.fill();
    g.fillStyle = tipColor || '#FFFFFF';
    g.fillRect(20, cy - 1.4, 7, 2.8);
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
    drawPolygon(g, mid, mid, sz * 0.22, 3, 0);
    g.fillStyle = ringColor;
    g.fill();
    disc(g, mid, mid, sz * 0.11, coreColor);
    return c;
  }

  /**
   * 4. 일반 및 신규 엘리트 적군 7종 오프스크린 베이킹 (일반 + 화이트 피격 플래시)
   */
  function buildEnemySprites() {
    var types = ['drone', 'spider', 'heavy', 'turret', 'rusher', 'shielder', 'sniper'];
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      cache.enemies[t] = bakeEnemyVariant(t, false);
      cache.enemies[t + '_flash'] = bakeEnemyVariant(t, true);
    }
  }

  function bakeEnemyVariant(type, isFlash) {
    var sz = (type === 'heavy' || type === 'shielder') ? 68 : 50;
    var c = makeOffscreen(sz * 2, sz * 2);
    var g = c.getContext('2d');
    g.scale(2, 2);
    g.lineJoin = 'round';
    var mid = sz / 2;

    var metalDark = isFlash ? '#FFFFFF' : '#0c1428';
    var metalMid = isFlash ? '#FFFFFF' : gradient(g, mid - 8, mid - 8, mid + 8, mid + 8, ['#8da4bf', '#3f516e', '#1d2439', '#5b7993']);
    var metalLight = isFlash ? '#FFFFFF' : '#9bb6cf';
    var redCore = isFlash ? '#FFFFFF' : '#FF3B30';
    var magentaCore = isFlash ? '#FFFFFF' : '#FF2A85';
    var orangeCore = isFlash ? '#FFFFFF' : '#FF6B00';

    g.save();
    g.translate(mid, mid);

    if (type === 'drone') {
      if (!isFlash) g.drawImage(cache.glows.red, -21, -21, 42, 42);
      shape(g, 'M14 0L6 -9L-3 -10L-12 -4L-9 0L-12 4L-3 10L6 9Z', metalMid, metalDark, 1.6);
      for (var wing = -1; wing <= 1; wing += 2) {
        g.save();
        g.scale(1, wing);
        shape(g, 'M-14 -13L3 -11L12 -4L0 -7L-6 -5Z', metalLight, metalDark, 1.4);
        shape(g, 'M-10 -11L1 -10L5 -8L-5 -9Z', metalMid);
        shape(g, 'M-10 -5L-5 -4L-6 -2L-11 -3Z', redCore);
        g.restore();
      }
      shape(g, 'M-3 -4L6 -6L12 0L6 6L-3 4Z', metalDark);
      shape(g, 'M1 -4L6 -3L9 0L6 3L1 4L3 0Z', redCore);
      if (!isFlash) g.drawImage(cache.glows.red, -5, -10, 20, 20);
      disc(g, 5, 0, 1.8, 'white');
    } else if (type === 'spider') {
      g.strokeStyle = metalLight;
      g.lineWidth = 2.2;
      for (var leg = -1; leg <= 1; leg++) {
        var lx = leg * 5;
        g.beginPath();
        g.moveTo(lx, -4); g.lineTo(lx - 2, -10); g.lineTo(lx + 3, -12);
        g.moveTo(lx, 4);  g.lineTo(lx - 2, 10); g.lineTo(lx + 3, 12);
        g.stroke();
      }
      drawPolygon(g, 0, 0, 9, 6, 0);
      g.fillStyle = metalDark; g.fill();
      g.strokeStyle = metalMid; g.lineWidth = 1.5; g.stroke();
      disc(g, 5, -2.6, 2.0, redCore);
      disc(g, 5, 2.6, 2.0, redCore);
    } else if (type === 'heavy') {
      if (!isFlash) g.drawImage(cache.glows.red, -28, -28, 56, 56);
      roundRectPath(g, -18, -22, 34, 44, 9);
      g.fillStyle = metalDark; g.fill();
      g.lineWidth = 2.2; g.strokeStyle = metalLight; g.stroke();
      roundRectPath(g, -12, -16, 26, 32, 6);
      g.fillStyle = metalMid; g.fill();
      g.fillStyle = redCore;
      g.fillRect(8, -9, 5, 18);
      disc(g, -1, 0, 6.5, redCore);
      if (!isFlash) disc(g, -1, 0, 2.8, '#FFE4E1');
    } else if (type === 'turret') {
      if (!isFlash) g.drawImage(cache.glows.magenta, -19, -19, 38, 38);
      drawPolygon(g, -1, 0, 14, 6, 0);
      g.fillStyle = metalDark; g.fill();
      g.lineWidth = 2; g.strokeStyle = metalLight; g.stroke();
      g.fillStyle = metalMid;
      g.fillRect(2, -3.5, 15, 7);
      g.fillStyle = magentaCore;
      g.fillRect(13, -2.2, 5, 4.4);
      disc(g, -1, 0, 5.2, magentaCore);
    } else if (type === 'rusher') {
      // 블리츠 자폭 돌격봇: 날렵한 화살촉 탄두 + 주황 과열 코어
      if (!isFlash) g.drawImage(cache.glows.orange, -20, -20, 40, 40);
      shape(g, 'M17 0L-6 -13L-14 -8L-9 0L-14 8L-6 13Z', metalDark, orangeCore, 1.6);
      shape(g, 'M12 0L-4 -8L-7 0L-4 8Z', orangeCore);
      disc(g, 1, 0, 3.5, isFlash ? '#FFFFFF' : '#FFF3B0');
    } else if (type === 'shielder') {
      // 이지스 실드 가드: 중장갑 동체 + 전면 아치형 주황-적색 에너지 방패
      if (!isFlash) g.drawImage(cache.glows.orange, -26, -26, 52, 52);
      roundRectPath(g, -16, -16, 26, 32, 7);
      g.fillStyle = metalDark; g.fill();
      g.strokeStyle = metalLight; g.lineWidth = 2; g.stroke();
      disc(g, -3, 0, 5.5, redCore);
      // 전면 반원 에너지 실드
      g.strokeStyle = isFlash ? '#FFFFFF' : '#FF8800';
      g.lineWidth = 4.5;
      g.beginPath();
      g.arc(2, 0, 21, -Math.PI * 0.44, Math.PI * 0.44);
      g.stroke();
      g.strokeStyle = '#FFF3B0';
      g.lineWidth = 1.6;
      g.stroke();
    } else if (type === 'sniper') {
      // 레일 스나이퍼: 장포신 트윈 레일건 플랫폼
      if (!isFlash) g.drawImage(cache.glows.red, -20, -20, 40, 40);
      shape(g, 'M4 0L-4 -14L-14 -10L-10 0L-14 10L-4 14Z', metalDark, metalLight, 1.8);
      g.fillStyle = metalMid;
      g.fillRect(0, -5, 21, 3.2);
      g.fillRect(0, 1.8, 21, 3.2);
      g.fillStyle = redCore;
      g.fillRect(4, -1.5, 16, 3);
      disc(g, -4, 0, 4.5, redCore);
    }

    if (!isFlash && (type === 'heavy' || type === 'shielder')) {
      for (var i = -1; i <= 1; i += 2) {
        g.save();
        g.scale(1, i);
        if (type === 'heavy') g.translate(0, -5);
        shape(g, 'M-18 -9L-16 -16L9 -16L15 -10L5 -6L-8 -7Z', metalMid, metalDark, 1.7);
        shape(g, 'M-15 -15L7 -15L12 -11L-10 -12Z', metalLight);
        shape(g, 'M-12 -10L-3 -10M5 -11L10 -10', null, redCore, 2);
        g.restore();
      }
      disc(g, -2, 0, 7.5, metalDark);
      disc(g, -2, 0, 5, redCore);
      disc(g, -2, 0, 2.6, '#fffadc');
      g.drawImage(cache.glows.red, -14, -12, 24, 24);
    } else if (!isFlash && type === 'spider') {
      shape(g, 'M-7 0L-1 -6L2 0L-1 6Z', metalMid);
      disc(g, -2, 0, 1.7, redCore);
    } else if (!isFlash && type === 'turret') {
      shape(g, 'M-11 -4L-6 -10H6L9 -6H-5ZM-11 4L-6 10H6L9 6H-5Z', metalMid);
      disc(g, -1, 0, 2.5, '#fff5fb');
      g.drawImage(cache.glows.magenta, -14, -14, 26, 26);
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
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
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

  // 로비에서 쓰던 머리와 기존 전투 스프라이트를 재구성한다. 관절마다 따로
  // 캐시하므로 이동·공격 중에는 벡터 경로를 다시 그릴 필요가 없다.
  // 기존 초상화의 얼굴과 팔레트를 사용하고, 전투 거리에서는 재질과 실루엣으로 구분한다.
  function bakeFlight(suit) {
    var c = suit.palette, light = suit.id === 'kizaru', space = suit.id === 'gojo';
    var metal = !light && !space, ink = '#050b1a', parts = {};
    function material(g, half) {
      var colors = metal ? ['#75394b', c.dark, c.body, '#ff9c68', '#9d1927', '#330d21']
        : light ? ['#78532e', '#e29c26', '#f8d969', '#d29b25', '#795022']
        : ['#a1b2e4', '#3d4875', '#242b49', '#14172d', '#5b517b'];
      return gradient(g, -half, -1, half, 1, colors);
    }

    parts.head = bake(22, 22, function (g) {
      var head = buildPortrait(suit, true);
      var w = metal ? 22 : light ? 21 : 22;
      g.imageSmoothingQuality = 'high';
      g.drawImage(head, -w / 2, -w / 2, w, w);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = gradient(g, -5, -6, 4, 6, ['#c9f9ff45', '#12082a00', '#0a173b37']);
      g.fillRect(-11, -11, 22, 22);
    }, 4);

    parts.torso = bake(32, 36, function (g) {
      g.lineJoin = 'round';
      var shell = material(g, 11);
      shape(g, 'M-12 -9L-5 -14H5L12 -9L7 2L8 10L0 12L-8 10L-7 2Z', shell, ink, 1.2);
      if (metal) {
        shape(g, 'M-9 -6L-6 2L-1 5L-5 8L-9 4ZM9 -6L6 2L1 5L5 8L9 4Z',
          gradient(g, -7, -6, 8, 5, [c.trim, '#672e19', c.shine, '#995c24']), ink, 0.7);
        shape(g, 'M-12 -10L-6 -13L0 -11L6 -13L12 -10L9 -4L0 0L-9 -4Z', shell, ink, 1);
        shape(g, 'M-11 -10L-6 -12L-1 -9L-7 -10L-10 -7ZM4 -11L10 -10L11 -8Z', '#ffb988');
        shape(g, 'M-8 -2L0 2L8 -2M-7 2L0 6L7 2M-7 6L0 9L7 6', null, ink, 1.4);
        shape(g, 'M-6 3L0 6M-6 7L0 9', null, '#ff8664', 0.65);
        disc(g, 0, -5, 4.2, '#241b2a');
        disc(g, 0, -5, 3.2, '#12bceb');
        g.drawImage(cache.glows.cyan, -10, -15, 20, 20);
        disc(g, 0, -5, 2.45, '#eaffff');
        shape(g, 'M-11 -6L-6 -2L-5 1M11 -6L6 -2L5 1', null, '#84faff', 0.6);
        shape(g, 'M-7 8L0 11L7 8L6 10L0 13L-6 10Z', '#deb061', '#592e2b', 0.6);
      } else if (light) {
        shape(g, 'M-7 -10L-5 10M-4 -9L-2 10M4 -8L2 10M7 -9L5 10', null, '#885221', 0.75);
        shape(g, 'M-6 -12H6L0 3Z', '#063b35', '#fbeab0', 0.85);
        shape(g, 'M-2 -10H2L1 -8L2 -4L0 1L-2 -4L-1 -8Z', '#cc92c7', ink, 0.5);
        shape(g, 'M-7 -12L-9 -8L-6 -7L-8 -6L0 4L8 -6L6 -7L9 -8L7 -12L0 2Z', shell, '#875a13', 0.65);
        shape(g, 'M-8 -10L-1 2L-3 5L-10 -6ZM8 -10L2 3L1 2Z', '#ffe38f', '#b4771f', 0.42);
        for (var row = 4; row < 10; row += 3) {
          disc(g, 2.4, row, 0.86, '#713b21'); disc(g, -2.4, row, 0.86, '#713b21');
        }
      } else {
        shape(g, 'M-11 -14L-4 -11L11 -15L9 -7L-3 -4L-10 -7Z', material(g, 9), '#5b6f9b', 0.78);
        shape(g, 'M-9 -3L-2 1L6 -2L-2 4L-7 1ZM-6 6L7 3L1 7Z', '#080e20');
        shape(g, 'M-10 -13L-5 -11M-4 -5L-3 1L-1 10M-7 4L-3 7', null, '#485782', 0.6);
        shape(g, 'M-10 -16Q0 -12 10 -16L9 -8L3 -5H-5L-10 -10Z', '#161729', '#8e97bc', 0.9);
        shape(g, 'M0 -7L1 10M-9 -5L-5 5M9 -5L6 6', null, '#626d96', 0.75);
        shape(g, 'M-11 -7L-7 -10M11 -7L7 -10M-8 8L-5 11', null, '#bad4ff', 0.9);
        disc(g, -5, -6, 1.05, '#ebc888');
      }
    }, 3);

    parts.leg = bake(18, 34, function (g) {
      g.translate(0, -12);
      var cloth = material(g, 4);
      shape(g, 'M-4 -3L4 -2L5 6L4 11L6 21L1 23L-2 17L-2 11L-4 6Z', cloth, ink, 1);
      if (metal) {
        shape(g, 'M-3 0L4 -1L4 5L0 9L-2 7Z', gradient(g, -2, 0, 4, 0, ['#76421e', c.shine, '#ae621e']), ink, 0.7);
        shape(g, 'M-2 9L2 7L5 10L3 14L0 14Z', cloth, ink, 0.8);
        shape(g, 'M-1 13L4 14L6 21L1 23Z', cloth, '#fc664b', 0.5);
        shape(g, 'M0 21L6 20L8 24L1 25Z', '#501832', ink, 0.8);
        shape(g, 'M1 24L7 23', null, '#aeffff', 1.6);
      } else {
        shape(g, 'M-1 0L1 9L3 21M2 0L3 10L5 20', null, light ? '#855326' : '#363858', 0.65);
        shape(g, 'M-1 11L4 8L1 12L4 15Z', '#0c112a72');
        shape(g, 'M0 21L6 20L8 24L7 26L2 25Z', '#091121', '#64718b', 0.7);
      }
    }, 3);

    parts.arm = bake(16, 32, function (g) {
      g.translate(0, -9);
      var cloth = material(g, 4);
      shape(g, 'M-3 -2L3 -2L4 6L3 9L4 12L2 18L-2 18L-3 12L-2 8Z', cloth, ink, 1);
      if (metal) {
        shape(g, 'M-3 2L3 3L3 7L-2 9Z', c.trim, ink, 0.9);
        shape(g, 'M-4 9L2 7L4 11L2 17L-2 17Z', cloth, ink, 0.7);
        shape(g, 'M-5 3L-5 -2L-2 -5L4 -4L5 2L1 4Z', cloth, ink, 1);
        shape(g, 'M-4 1L-3 -3L3 -3M-2 10L0 16', null, '#ffb280', 0.8);
        disc(g, 0, 18, 3, '#8f2136');
        disc(g, 0, 18, 1.8, '#d4ffff');
      } else {
        shape(g, 'M-2 2L-1 10L-1 17M1 1L2 10L1 16', null, light ? '#905920' : '#45587c', 0.6);
        shape(g, 'M-3 10L2 7L0 10L3 12ZM-3 15L3 14L2 18L-2 18Z', light ? '#f7f0c8' : '#0b1126');
        shape(g, 'M-2 18H2L3 21L0 20L-1 23L-2 22Z', '#eebb97', ink, 0.6);
      }
    }, 3);

    if (metal) parts.shoulder = bake(21, 26, function (g) {
      shape(g, 'M-10 -5L-3 -10L7 -8L10 -3L9 7L3 10L-6 7Z',
        gradient(g, -7, -8, 8, 8, ['#ffc7a1','#d44631','#9a1926','#3d1329']), ink, 1.2);
      shape(g, 'M-7 -3L-2 -8L7 -6L8 -3L-2 -4Z', '#ff9462');
      shape(g, 'M-6 3L3 7L9 3L7 8L3 10L-4 7Z', '#5e1831');
      shape(g, 'M-7 3L-7 6L1 9M1 -8L7 -6', null, '#ffe9b2', 0.85);
    }, 3);
    if (!metal) parts.back = bake(66, 76, function (g) {
      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(side, 1);
        if (light) {
          shape(g, 'M2 -13Q16 -22 21 -12Q20 5 31 32L24 30L16 36L6 29Z',
            gradient(g, 8, -13, 30, 34, ['#fffdf4', '#dee7f6', '#818eab', '#eaf1ff']), ink, 1.3);
          shape(g, 'M12 -11Q14 12 26 31L18 28L16 35L10 25L8 10Z', '#606d8d');
          shape(g, 'M20 -9Q19 11 30 30L24 23L17 8Z', '#fffbed');
          shape(g, 'M8 -13L15 -18L23 -14L21 -9L10 -9Z', '#da9f38', '#ffed96', 1);
          shape(g, 'M13 -10L15 -5M16 -11L18 -6M19 -12L21 -7M22 -13L24 -8', null, '#ffcd56', 1.35);
        } else {
          shape(g, 'M0 -3L11 -5L15 17Q11 23 1 22Z', material(g, 13), '#16182c', 1);
          shape(g, 'M12 -1L13 15L8 19M1 20L7 20', null, '#8186a8', 0.75);
        }
        g.restore();
      }
    }, 3);

    parts.still = bake(88, 88, function (g) { drawFlight(g, parts, suit, null, 0, 0, false); }, 2);
    parts.ghost = bakeFlightGhost(parts.still, suit.id);
    return parts;
  }

  function bakeFlightGhost(frame, id) {
    return bake(88, 88, function (g) {
      g.drawImage(frame, -44, -44, 88, 88);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = window.IronGame.Progression.kits[id].color;
      g.fillRect(-44, -44, 88, 88);
    }, 2);
  }

  // 등 뒤의 시점으로 그린 두 비행 자세가 같은 몸통 좌표를 쓴다.
  function loadFlightArt(id, parts) {
    Stages.onArtReady(id + 'Flight', function (sheet) {
      var size = sheet.naturalHeight;
      if (sheet.naturalWidth !== size * 2) return;
      function frame(index) {
        return bake(88, 88, function (g) {
          g.imageSmoothingQuality = 'high';
          g.drawImage(sheet, size * index, 0, size, size, -44, -44, 88, 88);
        }, 3);
      }
      parts.still = frame(0);
      parts.attack = frame(1);
      parts.ghost = bakeFlightGhost(parts.still, id);
    });
  }

  function drawFlight(g, parts, suit, p, time, lean, ultimate) {
    var light = suit.id === 'kizaru', space = suit.id === 'gojo';
    var hover = quietMotion ? 0 : Math.sin(time * 4.8);
    var stride = quietMotion ? 0 : Math.sin(time * 7.5);
    var boost = p && (p.dashTime > 0 || p.warpPose > 0);
    var firing = p && p.fireFlashTimer > 0;
    g.save();
    g.scale(light ? 1.12 : space ? 1.13 : 1.17, 1.12);
    if (parts.back) {
      g.save();
      g.transform(1, 0, 0.1 * stride - lean * 0.4, boost ? 1.16 : 1, 0, 0);
      g.drawImage(parts.back, -33, -38, 66, 76);
      g.restore();
    }
    for (var side = -1; side <= 1; side += 2) {
      g.save();
      g.scale(side, 1);
      g.translate(light ? 6 : 5, 8);
      g.rotate((boost ? 0.12 : space ? side * 0.17 : -0.03) + side * (lean * 0.65 + stride * 0.055));
      if (!space && !light) {
        var length = (boost ? 54 : p && (p.vx || p.vy) ? 32 : 19) + hover * 3;
        g.drawImage(cache.plume, -2, 23, 12, length);
      }
      g.drawImage(parts.leg, -9, -5, 18, 34);
      g.restore();

      g.save();
      g.scale(side, 1);
      g.translate(11, -9 + hover * 0.4);
      var casting = (!light && !space) || side > 0;
      var aim = suit.arm.aim;
      var lift = casting ? aim - (firing ? 0 : 0.38 + hover * 0.12) : 0.32 + hover * 0.09;
      if (space && casting) lift = ultimate ? 2.65 : firing ? 2.35 : 0.7;
      if (light && casting && ultimate) lift = 2.44 + 0.12 * stride;
      if (!light && !space && ultimate && !firing) lift = 2.2 + 0.3 * stride;
      g.rotate(boost ? -0.22 : -lift + side * lean * 0.25);
      g.drawImage(parts.arm, -8, -7, 16, 32);
      if ((light || space) && casting && (firing || ultimate)) {
        shape(g, space ? 'M-2 17L-3 21L-1 24L0 21L2 25L3 23L2 18Z' :
          'M-3 17L-3 21L-1 22L1 20L1 25L3 25L3 17Z', '#ffd9ad', '#652e39', 0.65);
      }
      if (casting || ultimate) {
        var glow = space ? (ultimate ? cache.glows.purple : cache.glows.cyan) :
          light ? cache.stars.gold : cache.glows.cyan;
        var r = firing || ultimate ? (light ? 17 : 11) : space ? 8 : 5;
        var hand = suit.arm.length;
        g.drawImage(glow, -r, hand - r, r * 2, r * 2);
        disc(g, 0, hand, space ? 2.4 : 1.3, space ? (ultimate ? '#be82ff' : '#00cfff') : '#fff');
        if (space) disc(g, 0, hand, 1.3, '#fff');
      }
      g.restore();
      if (parts.shoulder) {
        g.save();
        g.translate(13.3 * side, -9 + hover * 0.4);
        g.scale(side, 1);
        g.rotate(side * lean * 0.18 + (firing ? -0.14 : 0.12));
        g.drawImage(parts.shoulder, -10.5, -13, 21, 26);
        g.restore();
      }
    }
    g.drawImage(parts.torso, -16, -18, 32, 36);
    g.save();
    g.translate(0, -17 + hover * 0.45 - (ultimate ? 0.7 : 0));
    g.rotate(-lean * 0.25);
    if (lean < -0.09) g.scale(-1, 1);
    g.drawImage(parts.head, -11, -11, 22, 22);
    g.restore();
    g.restore();
  }

  // 다층 보스 본체 베이킹 (뱅가드 / 커맨더 / 인퀴지터 / 프라임 센티널 / 어설트 캐리어)
  function bossHull(id, alertPhase) {
    return bake(136, 136, function (g) {
      var tip = alertPhase ? '#ff166a' : (id === 'inquisitor' ? '#ed51ff' : '#ff4039');
      var armorEdge = gradient(g, -18, -40, 0, -15, ['#effbff', '#7a8aaf', '#374b6c', '#99b7d8']);
      var dark = '#070b1a';
      var steel = gradient(g, -34, -30, 32, 34, ['#b1d1eb', '#3c4b65', '#11172a', '#5b748a', '#1d2133']);
      g.lineJoin = 'round';
      var sides = id === 'sentinel' ? 8 : (id === 'inquisitor' ? 4 : 6);
      drawPolygon(g, 0, 0, id === 'sentinel' ? 44 : 39, sides, id === 'inquisitor' ? Math.PI / 4 : 0);
      g.fillStyle = steel;
      g.fill();
      g.strokeStyle = dark;
      g.lineWidth = 3;
      g.stroke();

      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(1, side);
        if (id === 'sentinel') {
          shape(g, 'M-36 -8L-50 -30L-39 -52L17 -45L43 -33L16 -21Z', steel, dark, 2);
          shape(g, 'M-42 -38L-37 -47L8 -42L37 -34L-13 -37Z', tip);
        } else if (id === 'commander') {
          shape(g, 'M-18 -20L-26 -41L4 -46L54 -26L16 -23L5 -17Z', steel, dark, 2);
          shape(g, 'M-6 -33L5 -43L52 -27L16 -29Z', tip);
        } else if (id === 'inquisitor') {
          shape(g, 'M-14 -16L-32 -44L14 -36L52 -12L18 -10Z', steel, tip, 1.8);
        } else if (id === 'vanguard') {
          shape(g, 'M-22 -26L22 -38L44 -18L26 -8L-20 -12Z', steel, dark, 2);
          shape(g, 'M10 -32L38 -18L22 -12Z', tip);
        } else {
          shape(g, 'M-32 -32L19 -36L37 -25L37 -18H-33Z', steel, dark, 2);
          shape(g, 'M12 -32L35 -28V-21H12Z', tip);
        }
        // 기체별로 후미 추진 노즐과 전방 장갑의 실루엣을 다르게 그린다.
        if (id === 'sentinel') {
          shape(g, 'M-49 -30L-36 -46L-8 -43L4 -30L-20 -18L-47 -14Z', armorEdge, dark, 2);
          shape(g, 'M-42 -31L-33 -41L-10 -39L-21 -31Z', dark);
          for (var vent = 0; vent < 3; vent++) {
            g.fillStyle = tip;
            g.fillRect(-34 + vent * 5, -38, 2.4, 5);
          }
          shape(g, 'M-39 -17L-31 -27L-21 -22L-25 -10Z', steel, dark, 2);
        } else if (id === 'commander') {
          shape(g, 'M-25 -37L-2 -43L-12 -30L-20 -24Z', armorEdge, dark, 2);
          shape(g, 'M-11 -27L-2 -36L27 -28L17 -26Z', '#fff0de');
        } else if (id === 'inquisitor') {
          shape(g, 'M-27 -41L11 -35L39 -19L-5 -29Z', armorEdge);
          shape(g, 'M-28 -42L-20 -26L13 -21L-10 -32Z', tip);
        } else {
          shape(g, 'M-21 -25L1 -31L18 -20L-12 -15Z', armorEdge, dark, 1.6);
          shape(g, 'M-10 -24L2 -26L6 -22L-11 -20Z', tip);
        }
        shape(g, 'M-44 -12L-32 -20L-18 -15L-24 -4L-43 -4Z', steel, dark, 2);
        shape(g, 'M-42 -13L-38 -15L-38 -5L-42 -6Z', tip);
        shape(g, 'M9 -19L20 -27L37 -19L46 -5L38 0L16 1Z', steel, dark, 2);
        shape(g, 'M17 -22L21 -25L36 -18L42 -8L33 -15Z', '#c0d4ea');
        shape(g, 'M11 -23L20 -14L24 -3L15 0L1 -17Z', armorEdge, dark, 1.6);
        shape(g, 'M22 -16L32 -12L37 -3L30 -4Z', tip);
        g.restore();
      }

      shape(g, 'M31 -4L47 0L31 4L20 0Z', tip, dark, 1.5);
      disc(g, -3, 0, 24, dark);
      disc(g, -3, 0, 23, gradient(g,-19,-18,10,21,['#b5d3eb','#516284','#171e3a','#8894b8']));
      disc(g, -3, 0, 21, dark);
      for (var k = 0; k < 12; k++) {
        g.save();
        g.translate(-3, 0);
        g.rotate(k * tau / 12);
        g.fillStyle = k % 3 ? '#85aec4' : tip;
        g.fillRect(-3, -20, 6, 4);
        g.restore();
      }
      disc(g, -3, 0, 14, tip);
      disc(g, -3, 0, 10, '#360b20');
      g.drawImage(alertPhase ? cache.glows.magenta : cache.glows.red, -24, -21, 42, 42);
      disc(g, -3, 0, 6.5, tip);
      disc(g, -3, 0, 4.2, 'white');
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.red, -8, -35, 10, 70);
    }, 2);
  }

  function cacheArmor() {
    cache.bosses = {};
    ['vanguard', 'commander', 'inquisitor', 'sentinel', 'rush_carrier'].forEach(function (id) {
      cache.bosses[id] = [bossHull(id, false), bossHull(id, true)];
    });

    cache.plume = bake(15, 42, function (g) {
      g.drawImage(cache.glows.cyan, -7, -20, 14, 36);
      shape(g, 'M-4 -21H4L0 21Z', gradient(g, 0, -20, 0, 21, ['#fff', '#19faff', '#038dff00']));
      shape(g, 'M-2 -21H2L0 3Z', '#fff');
    }, 2);

    cache.plumeGold = bake(18, 44, function (g) {
      g.drawImage(cache.glows.gold, -9, -20, 18, 38);
      shape(g, 'M-5 -21H5L0 22Z', gradient(g, 0, -20, 0, 22, ['#fff', '#ffe94d', '#eab30800']));
      shape(g, 'M-2 -21H2L0 6Z', '#fff');
    }, 2);

    cache.armor = {};
    Object.keys(Data.SUITS).forEach(function (id) {
      cache.armor[id] = bakeFlight(Data.SUITS[id]);
      loadFlightArt(id, cache.armor[id]);
    });

    cache.shell = bake(70, 70, function (g) {
      for (var i = -1; i <= 1; i += 2) {
        g.save();
        g.scale(i, 1);
        shape(g, 'M7 -12L14 -20L26 -14L29 -4L26 7L30 14L22 24L12 20L7 28L1 25L3 -6Z',
          gradient(g, 4, -22, 29, 14, ['#ff865a', '#da1c26', '#4e071c', '#c52b20']), '#180b10', 2);
        shape(g, 'M15 5L25 2L29 13L24 20L15 19Z', '#ffb331', '#480e1a', 2);
        disc(g, 22, 13, 4, '#38f3ff');
        disc(g, 22, 13, 2.2, 'white');
        g.restore();
      }
    }, 2);

    cache.pods = [null];
    cache.satellites = [null];
    for (var rank = 1; rank <= 2; rank++) {
      var trim = rank === 2 ? '#ffcf52' : '#9eb5d0';
      cache.pods.push(bake(18, 22, function (g) {
        shape(g, 'M-7 -6L-4 -9H5L7 -6V8L-6 7Z', '#1d2d45', trim, 1.6);
        for (var j = 0; j < 6; j++) {
          disc(g, (j % 2) * 6 - 3, Math.floor(j / 2) * 5 - 5, 1.8, rank === 2 ? '#ffea61' : '#38bdf8');
        }
      }, 3));
      cache.satellites.push(bake(34, 28, function (g) {
        g.drawImage(cache.glows.cyan, -14, -14, 28, 28);
        shape(g, 'M-15 -4H15L12 5H-12Z', '#1b5384', trim);
        shape(g, 'M0 -10L6 -4L4 7L0 11L-5 7L-6 -4Z', '#274364', trim, 2);
        disc(g, 0, 0, 3.5, '#ceffff');
      }, 2));
    }

    cache.aura = bake(300, 300, function (g) {
      var a = g.createRadialGradient(0, 0, 30, 0, 0, 150);
      a.addColorStop(0, '#ffbd3c04');
      a.addColorStop(0.78, '#ffbd3c1c');
      a.addColorStop(1, '#f59e0b40');
      disc(g, 0, 0, 150, a);
    });
  }

  // 허식 자의 코어와 방전 무늬는 한 번만 그린 뒤 투사체의 방향과 속도에 맞춰 회전한다.
  function bakePurple() {
    var rand = cityNoise(774);
    return bake(166, 166, function (g) {
      var core = g.createRadialGradient(0, 0, 2, 0, 0, 68);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.20, '#ffd8ff');
      core.addColorStop(0.37, '#c780ff');
      core.addColorStop(0.63, '#6513c2');
      core.addColorStop(0.86, '#240334');
      core.addColorStop(0.97, '#ac38ff');
      core.addColorStop(1, '#f6ceff');
      disc(g, 0, 0, 68, core);
      g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 23; i++) {
        var angle = i * tau / 23;
        g.strokeStyle = i % 2 ? '#8f30ff' : '#e8adff';
        g.lineWidth = 0.65 + rand() * 1.6;
        g.beginPath();
        g.moveTo(0, 0);
        for (var n = 1; n <= 8; n++) {
          var r = n * 8 + rand() * 6;
          var a = angle + n * 0.12 + rand() * 0.30;
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.stroke();
      }
      drawStarburst(g, 0, 0, 56, 5, 4, '#efc4ff');
    }, 2);
  }

  function cacheBattlefield() {
    cache.purple = bakePurple();
    var random = cityNoise(920);
    cache.crater = bake(150, 150, function (cg) {
      var grad = cg.createRadialGradient(0, 0, 1, 0, 0, 73);
      grad.addColorStop(0, '#010208e0');
      grad.addColorStop(0.54, '#000103b8');
      grad.addColorStop(1, '#02050900');
      disc(cg, 0, 0, 74, grad);
      // 그을음 가장자리를 따라 번진 파편과 작은 잔불
      for (var i = 0; i < 66; i++) {
        cg.rotate(tau / 66);
        var r = 20 + random() * 28;
        var len = random() * 20;
        cg.fillStyle = '#01051095';
        cg.fillRect(r, -1, len, 2 + random() * 3);
        if (i % 5 === 0) {
          cg.fillStyle = '#e170316e';
          cg.fillRect(r, -1, len / 2, 1);
        }
      }
    });

    cache.cell = bake(60, 66, function (cg) {
      cg.drawImage(cache.glows.orange, -30, -30, 60, 60);
      shape(cg, 'M-13 -14L-8 -18H8L13 -14V14L8 18H-8L-13 14Z',
        '#391310', '#ff9f42', 1.6);
      cg.fillStyle = gradient(cg, -11, 0, 11, 0, ['#be1d13', '#ffd260', '#f96428', '#981e09']);
      cg.fillRect(-11, -12, 22, 23);
      cg.fillStyle = gradient(cg, -14, 0, 14, 0, ['#0a0e1a', '#454455', '#16172a', '#050c19']);
      cg.fillRect(-14, -14, 28, 5);
      cg.fillRect(-14, 9, 28, 5);
      shape(cg, 'M-10 -14H10M-10 10H10', null, '#eece99');
      shape(cg, 'M0 -8L8 6H-8Z', '#370110', '#fff5ac', 1.4);
      shape(cg, 'M-1 -3H1L0.6 1H-0.6ZM-1 2H1V4H-1Z', '#ffdf5e');
    }, 2);

    var radius = Data.FIELD.beacon.radius;
    cache.hackRing = bake(radius * 2, radius * 2, function (cg) {
      var illumination = cg.createRadialGradient(0, 0, 0, 0, 0, radius);
      illumination.addColorStop(0, '#00ffee00');
      illumination.addColorStop(0.85, '#05d4ff12');
      illumination.addColorStop(1, '#38f5ff41');
      disc(cg, 0, 0, radius - 1, illumination);
      cg.strokeStyle = '#38f5ff96';
      cg.lineWidth = 1.4;
      cg.stroke();
      cg.fillStyle = '#65e9ffb8';
      for (var i = 0; i < 60; i++) {
        cg.rotate(tau / 60);
        cg.fillRect(radius - 4, -0.6, i % 5 ? -2 : -6, 1.2);
      }
    }, 2);

    cache.beacon = bake(74, 96, function (cg) {
      cg.drawImage(cache.glows.cyan, -37, -27, 74, 74);
      shape(cg, 'M-19 6L0 -6L19 6V12L0 22L-19 12Z', '#05233b', '#76f5ff', 2);
      shape(cg, 'M-20 -46H20L7 9H-7Z', gradient(cg, 0, -46, 0, 10, ['#15dfff00', '#47f8ffa6']));
      shape(cg, 'M0 -35L11 -28V-15L0 -8L-11 -15V-28Z', '#002b43', '#4defff', 2);
      shape(cg, 'M-6 -25H6L0 -15Z', '#fff');
    }, 2);
  }

  // DOM 배치가 바뀔 때만 초상화 영역과 화면 안전 여백을 읽는다.
  var stageTop = 0, stageHeight = 0, insetTop = 0, insetBottom = 0;
  var lastPortrait = null, portraitStart = 0, stageDirty = true;
  function measureStage() {
    stageDirty = true;
    var stage = document.querySelector('.suit-nav');
    if (stage && stage.offsetHeight) {
      stageTop = stage.offsetTop;
      stageHeight = stage.offsetHeight;
    }
    var styles = getComputedStyle(document.documentElement);
    insetTop = parseFloat(styles.getPropertyValue('--safe-top')) || 0;
    insetBottom = parseFloat(styles.getPropertyValue('--safe-bottom')) || 0;
  }

  function buildHangar() {
    if (window.ResizeObserver) {
      var observer = new ResizeObserver(measureStage);
      observer.observe(document.querySelector('.suit-nav'));
    }
    var panorama = document.getElementById('panorama');
    if (panorama) skyline(panorama, false);
    cache.sky = makeOffscreen(780, 1520);
    skyline(cache.sky, true);
    cache.portraits = {};
    Object.keys(Data.SUITS).forEach(function (id) {
      var face = buildPortrait(Data.SUITS[id]);
      // 넓고 짧은 화면에서도 캐시 가장자리가 수직으로 잘리지 않게 한다.
      var g = face.getContext('2d');
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-in';
      var fade = g.createLinearGradient(0, 0, face.width, 0);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(.09, '#000');
      fade.addColorStop(.91, '#000');
      fade.addColorStop(1, 'transparent');
      g.fillStyle = fade;
      g.fillRect(0, 0, face.width, face.height);
      g.restore();
      cache.portraits[id] = face;
      Stages.onArtReady(id + 'Portrait', function (portrait) {
        cache.portraits[id] = portrait;
        stageDirty = true;
      });
    });
    cache.ember = bake(20, 32, function (g) {
      g.rotate(.6);
      g.drawImage(cache.glows.orange, -6, -12, 12, 24);
      shape(g, 'M0 -8L1 0L0 8L-1 0Z', '#fffabd');
    }, 2);
    cache.halo = bake(390, 390, function (g) {
      for (var n = 0; n < 12; n++) {
        g.rotate(tau / 12);
        g.strokeStyle = n % 3 ? '#7eeaff5a' : '#cefaffaa';
        g.lineWidth = n % 3 ? 1.5 : 4;
        g.beginPath(); g.arc(0, 0, 180, .006, .43); g.stroke();
        g.lineWidth = 1;
        shape(g, 'M165 0L176 -5V5Z', '#d2fdff9c');
      }
      g.strokeStyle = '#45caff70';
      for (var i = 0; i < 120; i++) {
        g.rotate(tau / 120);
        g.fillStyle = i % 5 ? '#69dcff80' : '#8bfaff';
        g.fillRect(154, -0.7, i % 5 ? 5 : 11, 1.4);
        if (i % 15 === 0) {
          g.beginPath(); g.arc(0, 0, 171, 0.05, 0.69); g.stroke();
          g.beginPath(); g.arc(0, 0, 145, 0.27, 0.7); g.lineWidth = 2; g.stroke(); g.lineWidth = 0.8;
        }
      }
      g.beginPath();
      g.arc(0, 0, 130, 0, tau);
      g.stroke();
    }, 2);
  }

  // 디코딩 전에 만들어진 버튼에도 원화가 준비되면 실제 얼굴 썸네일을 넣는다.
  function drawThumbnail(target, id) {
    var g = target.getContext('2d');
    function paint(face, isIllustration) {
      var size = isIllustration ? 172 : id === 'kizaru' ? 144 : 158;
      var unit = (face.naturalWidth || face.width) / 440;
      var x = (440 - size) / 2 * unit;
      g.clearRect(0, 0, target.width, target.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(face, x, 0, size * unit, size * unit, 0, 0, target.width, target.height);
    }
    var portrait = Stages.hull(id + 'Portrait');
    if (portrait) paint(portrait, true);
    else {
      paint(cache.portraits[id], false);
      Stages.onArtReady(id + 'Portrait', function (image) { paint(image, true); });
    }
  }

  function initRain() {
    rainDrops = [];
    for (var i = 0; i < RAIN_COUNT; i++) {
      rainDrops.push({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        len: 12 + Math.random() * 18,
        speed: 440 + Math.random() * 260
      });
    }
  }

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d', { alpha: false });
    resize();
    buildItemAndProjectileSprites();
    buildEnemySprites();
    buildHangar();
    cacheArmor();
    cacheBattlefield();
    initRain();
    return getViewport();
  }

  function resize() {
    if (!canvas) return getViewport();
    measureStage();
    var parent = canvas.parentElement || document.body;
    var rect = parent.getBoundingClientRect();
    viewW = Math.max(1, Math.round(rect.width || window.innerWidth));
    viewH = Math.max(1, Math.round(rect.height || window.innerHeight));
    var limit = Math.sqrt(Data.CONFIG.pixelBudget / (viewW * viewH));
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, limit));

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (var i = 0; i < rainDrops.length; i++) {
      rainDrops[i].x = Math.random() * viewW;
      rainDrops[i].y = Math.random() * viewH;
    }
    return getViewport();
  }

  function getViewport() {
    return { width: viewW, height: viewH, dpr: dpr };
  }

  function drawRain(dt) {
    ctx.strokeStyle = 'rgba(145, 228, 255, 0.14)';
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
   * 로비 프리뷰 (선택된 캐릭터에 맞춰 오라·입자 테마 자동 전환)
   */
  function renderLobbyPreview(timeSec, dt, suitId) {
    if (!ctx) return;
    var suit = Data.SUITS[suitId] || Data.SUITS[Data.DEFAULT_SUIT];
    if (quietMotion && !stageDirty && lastPortrait === suit.id) return;
    if (lastPortrait !== suit.id) {
      portraitStart = lastPortrait ? timeSec : timeSec - 1;
      lastPortrait = suit.id;
    }
    stageDirty = false;
    var t = quietMotion ? 0 : timeSec;
    var enter = quietMotion ? 0 : Math.pow(Math.max(0, 1 - (timeSec - portraitStart) / .24), 3);
    var w = viewW, h = viewH, x = w * .5;
    var stage = stageHeight || h * .43;
    var scale = Math.min(stage / 284, w / 256);
    var y = stageTop + (stage - 266 * scale) * .55 + Math.sin(t * 1.7) * 2;
    var glow = suit.archetype === 'gojo' ? cache.glows.purple :
      (suit.archetype === 'kizaru' ? cache.glows.gold : cache.glows.cyan);
    ctx.drawImage(cache.sky, 0, 0, w, h);
    ctx.save();
    ctx.translate(x, y + 110 * scale);
    ctx.rotate(t * .045);
    var diameter = Math.min(w * .98, scale * 253);
    ctx.drawImage(glow, -diameter * .55, -diameter * .55, diameter * 1.1, diameter * 1.1);
    ctx.globalAlpha = 0.65;
    ctx.drawImage(cache.halo, -diameter / 2, -diameter / 2, diameter, diameter);
    var fx = window.IronGame.Effects;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.29;
    if (suit.id === 'gojo') {
      for (var band = 0; band < 7; band++) {
        var phase = t * 0.38 + band * 0.95;
        fx.ring(ctx, diameter * (0.42 + 0.016 * band), band % 2 ? '#fc466b' : '#51c9ff', 1.1 + band % 3, phase, 1.28);
        ctx.drawImage(band % 2 ? cache.glows.red : cache.glows.cyan,
          Math.cos(phase) * diameter * 0.49 - 27, Math.sin(phase) * diameter * 0.49 - 27, 54, 54);
      }
    } else if (suit.id === 'kizaru') {
      fx.rays(ctx, 28, diameter * 0.65, 2.2, '#ffb632', 0.5);
      fx.ring(ctx, diameter * 0.43, '#ffcb67', 3);
    } else {
      fx.rays(ctx, 16, diameter * 0.52, 5, '#41f3ff', 0.86);
    }
    ctx.restore();
    drawRain(quietMotion ? 0 : dt * .42);

    ctx.save();
    ctx.translate(x, y - enter * scale * 9);
    ctx.scale(scale * (1 + enter * .075), scale * (1 + enter * .075));
    ctx.globalAlpha = 1 - enter * .28;
    ctx.drawImage(cache.portraits[suit.id], -220, 0, 440, 330);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < 28; k++) {
      var prog = (k / 28 + t * (.08 + (k % 4) * .025)) % 1;
      var ex = x + (k % 2 ? 1 : -1) * (w * (.18 + ((k * .213) % .37)) + Math.sin(k + t) * 12);
      var ey = stageTop + (1.15 - prog * 1.22) * stage;
      ctx.globalAlpha = Math.sin(prog * Math.PI) * .92;
      var spark = ex < x || k % 3 === 0;
      ctx.drawImage(spark ? cache.ember : glow, ex, ey, spark ? 6 + k % 12 : 6, 7 + k % 15);
    }
    ctx.restore();
  }

  /**
   * 인게임 캐릭터 본체 및 아키타입별 특수 파츠·무하한·천총운검 렌더링
   */
  function drawAwakening(x, y, s) {
    var orbit = quietMotion ? 0 : s.time * 1.8;
    var n = s.suit.id === 'interceptor' ? 6 : 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = s.kit.color;
    ctx.fillStyle = s.kit.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha *= Math.min(0.85, s.awake * 2);
    ctx.beginPath();
    ctx.arc(0, 0, 42, -Math.PI / 2, -Math.PI / 2 + tau * s.awake / s.awakeDuration);
    ctx.stroke();
    ctx.rotate(orbit);
    for (var i = 0; i < n; i++) {
      ctx.rotate(tau / n);
      ctx.beginPath();
      ctx.moveTo(35, -7); ctx.lineTo(39, 0); ctx.lineTo(35, 7);
      ctx.lineTo(36, 0); ctx.fill();
      ctx.fillRect(44, -1, 4, 2);
    }
    ctx.restore();
  }

  function drawSuit(x, y, angle, scale, suit, p, state, time) {
    var id = suit.id;
    var arch = suit.archetype || 'ironman';

    // 1) 고죠 사토루 상시 패시브: 무하한(Infinity) 공간 왜곡 역장 링
    if (p && arch === 'gojo') {
      var infR = p.infinityRadius;
      ctx.save();
      ctx.translate(x, y);
      var pulse = Math.sin(time * 4.2) * 3;
      ctx.strokeStyle = state.overdrive > 0 ? 'rgba(181, 76, 255, 0.55)' : 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, infR + pulse, 0, tau);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, infR * 0.72, -time * 1.6, -time * 1.6 + tau);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 천총운검은 전용 무기 진화 후 상시 유지된다.
    if (p && arch === 'kizaru' && state.weapons[0].evolved) {
      var swR = Data.EVOLUTIONS.light_sword.stats.radius;
      var swAng = time * 11.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalCompositeOperation = 'lighter';
      // 3중 그라데이션 초승달 검기 호
      var widths = [24, 13, 5];
      var alphas = [0.22, 0.48, 0.90];
      var cols = ['#EAB308', '#FFE94D', '#FFFFFF'];
      for (var si = 0; si < 3; si++) {
        ctx.globalAlpha = alphas[si] * state.opacity;
        ctx.strokeStyle = cols[si];
        ctx.lineWidth = widths[si];
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, swR * 0.82, swAng - 1.55, swAng);
        ctx.stroke();
      }
      // 천총운검 광검 블레이드
      ctx.rotate(swAng);
      ctx.globalAlpha = 0.95 * state.opacity;
      shape(ctx, 'M14 -4L' + swR + ' 0L14 4Z', '#FFFFFF', '#FFE94D', 3);
      ctx.drawImage(cache.stars.gold, swR * 0.7 - 18, -18, 36, 36);
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }

    if (p && state.awake > 0) drawAwakening(x, y, state);
    var boost = p && (p.dashTime > 0 || p.warpPose > 0);
    var moving = p && (p.vx || p.vy);
    var lean = p ? p.lean : Math.cos(angle) * 0.28;
    var hover = quietMotion ? 0 : Math.sin(time * 3.7) * 1.6;
    var length = (boost ? 57 : moving ? 33 : 17) + Math.sin(time * 45) * 3;
    var ultimate = p && state.overdrive > 0;
    var parts = cache.armor[id];

    ctx.save();
    ctx.translate(x, y);
    if (ultimate && arch === 'kizaru') {
      var lift = Math.min(1, (state.ultDuration - state.overdrive) * 4, state.overdrive * 4);
      ctx.save();
      ctx.scale(1, 0.32);
      disc(ctx, 0, 83, 21, '#0910229c');
      ctx.drawImage(cache.glows.gold, -51, 40, 102, 94);
      ctx.restore();
      hover -= lift * 8;
    }
    ctx.translate(0, hover);
    ctx.rotate(lean);
    ctx.scale(scale * (1 - Math.abs(lean) * 0.15), scale);
    if (arch === 'kizaru') {
      ctx.drawImage(cache.glows.gold, -32, -32, 64, 64);
      ctx.drawImage(cache.plumeGold, -9, 26, 18, length);
      if (p && (p.kizaruHaste > 0 || ultimate)) {
        ctx.drawImage(cache.stars.gold, -36, -36, 72, 72);
      }
    } else if (arch === 'gojo') {
      ctx.drawImage(ultimate ? cache.glows.purple : cache.glows.cyan, -35, -35, 70, 70);
    } else {
      ctx.drawImage(cache.glows.cyan, -27, -27, 54, 54);
    }

    if (p && p.hasHulkbuster && arch === 'ironman') {
      var w = 70 + 68 * (p.docking / Data.IMPACT.dockSec);
      ctx.drawImage(cache.shell, -w / 2, -w / 2, w, w);
    }
    if (parts.attack) {
      if (arch === 'ironman') {
        ctx.drawImage(cache.plume, -8, 28, 9, length);
        ctx.drawImage(cache.plume, -1, 28, 9, length * 0.86);
      }
      var frame = p && !boost && (p.fireFlashTimer > 0 || ultimate) ? parts.attack : parts.still;
      ctx.drawImage(frame, -44, -44, 88, 88);
      if (arch === 'ironman') {
        var nozzleGlow = boost ? 17 : moving ? 12 : 8;
        var nozzleY = -5;
        for (var side = -1; side <= 1; side += 2) {
          ctx.drawImage(cache.glows.cyan, side * 4.6 - nozzleGlow / 2, nozzleY - nozzleGlow / 2, nozzleGlow, nozzleGlow);
        }
      }
    } else if (p) {
      drawFlight(ctx, parts, suit, p, time, lean, ultimate);
    } else {
      ctx.drawImage(parts.still, -44, -44, 88, 88);
    }

    if (p && arch === 'ironman' && p.pods) {
      ctx.drawImage(cache.pods[p.pods], -26, -15, 15, 18);
      ctx.drawImage(cache.pods[p.pods], 11, -15, 15, 18);
    }
    ctx.restore();

    if (p && p.satellite && arch === 'ironman') {
      var orbit = time * 2.4;
      ctx.save();
      ctx.translate(x + Math.cos(orbit) * 48, y + Math.sin(orbit) * 38);
      ctx.rotate(orbit);
      ctx.drawImage(cache.satellites[p.satellite], -14, -11, 28, 22);
      ctx.restore();
    }
  }

  function drawField(state, ox, oy) {
    var i, x, y;
    for (i = 0; i < state.decals.length; i++) {
      var m = state.decals[i];
      if (!m.active) continue;
      ctx.save();
      ctx.translate(m.x - ox, m.y - oy);
      ctx.rotate(m.angle);
      ctx.globalAlpha = Math.min(1, (m.life / Data.IMPACT.craterSec) * 1.5);
      ctx.drawImage(cache.crater, -m.radius, -m.radius, m.radius * 2, m.radius * 2);
      ctx.restore();
    }

    // 바닥 폭격 예고 장판의 은은한 하부 채움 (선명한 상단 경계선과 타이머는 최상단 위험 레이어에서 추가 렌더링!)
    for (i = 0; i < state.zones.length; i++) {
      var z = state.zones[i];
      if (!z.active) continue;
      x = z.x - ox;
      y = z.y - oy;
      var fillProg = Math.max(0, 1 - z.remaining / z.duration);
      disc(ctx, x, y, z.radius, 'rgba(255, 20, 80, 0.12)');
      disc(ctx, x, y, z.radius * fillProg, 'rgba(255, 30, 86, 0.24)');
    }

    var cfg = Data.FIELD.beacon;
    for (i = 0; i < state.beacons.length; i++) {
      var b = state.beacons[i];
      if (!b.active) continue;
      x = b.x - ox;
      y = b.y - oy;
      var progress = Math.min(1, b.progress / cfg.holdSec);
      ctx.save();
      ctx.drawImage(cache.hackRing, x - cfg.radius, y - cfg.radius, cfg.radius * 2, cfg.radius * 2);
      ctx.drawImage(cache.beacon, x - 37, y - 48, 74, 96);
      ctx.strokeStyle = '#9effff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, cfg.radius, -Math.PI / 2, progress * tau - Math.PI / 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui';
      ctx.fillStyle = '#052139e6';
      ctx.fillRect(x - 33, y + cfg.radius - 28, 66, 19);
      ctx.fillStyle = '#8efbff';
      ctx.fillText(progress ? '해킹 ' + Math.floor(progress * 100) + '%' : '해킹 비콘', x, y + cfg.radius - 14);
      ctx.restore();
    }

    for (i = 0; i < state.cells.length; i++) {
      var c = state.cells[i];
      if (!c.active) continue;
      x = c.x - ox;
      y = c.y - oy;
      ctx.drawImage(cache.cell, x - 30, y - 33, 60, 66);
      if (c.fuse > 0) ctx.drawImage(cache.glows.gold, x - 24, y - 24, 48, 48);
    }
  }

  function drawUnlimitedVoidBackdrop(state, px, py, timeSec) {
    if (state.domainTimer <= 0) return;
    var dur = Data.OVERDRIVE.gojo.duration;
    var fade = Math.min(1, state.domainTimer * 2.2, (dur - state.domainTimer + 0.15) * 3.5);

    ctx.save();
    ctx.globalAlpha = 0.78 * fade;
    ctx.fillStyle = '#03010A';
    ctx.fillRect(0, 0, viewW, viewH);

    // 사건의 지평선(Event Horizon) 일식 블랙홀 링
    var cx = viewW * 0.5;
    var cy = viewH * 0.42;
    var bhR = Math.min(viewW, viewH) * 0.28;

    ctx.globalCompositeOperation = 'lighter';
    // 방사형 정보 스트림 광선
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < 28; i++) {
      var a = (i * tau) / 28 + timeSec * 0.12;
      ctx.moveTo(cx + Math.cos(a) * (bhR * 1.05), cy + Math.sin(a) * (bhR * 1.05));
      ctx.lineTo(cx + Math.cos(a) * viewH * 0.8, cy + Math.sin(a) * viewH * 0.8);
    }
    ctx.stroke();

    ctx.drawImage(cache.glows.purple, cx - bhR * 1.9, cy - bhR * 1.9, bhR * 3.8, bhR * 3.8);
    ctx.drawImage(cache.glows.cyan, cx - bhR * 1.5, cy - bhR * 1.5, bhR * 3.0, bhR * 3.0);
    ctx.globalCompositeOperation = 'source-over';

    // 중심 칠흑의 공허 구체 & 백색 코로나 링
    disc(ctx, cx, cy, bhR, '#020005');
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, bhR + Math.sin(timeSec * 18) * 2, 0, tau);
    ctx.stroke();

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, bhR + 7, 0, tau);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 다층 보스 본체 및 현재 남은 외장 실드 레이어 링 렌더링 (보스 레이저·돌진 예고선은 최상단 위험 레이어에서 별도 처리!)
   */
  function drawBossBody(boss, ox, oy, timeSec, reduced) {
    var sx = boss.x - ox;
    var sy = boss.y - oy;
    var isFlash = !reduced && boss.flashTimer > 0;
    var r = boss.radius;

    ctx.save();
    ctx.translate(sx, sy);

    var glowImg = boss.layerIndex >= boss.totalLayers - 1 ? cache.glows.magenta : cache.glows.red;
    ctx.drawImage(glowImg, -r * 1.8, -r * 1.8, r * 3.6, r * 3.6);

    // 남은 장갑 층(layersRemaining)을 시각적으로 보여주는 다층 분할 아머 실드 링!
    var layersLeft = (boss.totalLayers || 1) - (boss.layerIndex || 0);
    if (!boss.isMiniBoss && layersLeft > 1) {
      var lColors = boss.def.layerColors || ['#00E5FF', '#FFB800', '#FF3B30', '#D946EF'];
      for (var l = 0; l < layersLeft - 1; l++) {
        var ringR = r + 9 + l * 6;
        var col = lColors[(boss.layerIndex + l) % lColors.length];
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.0;
        ctx.setLineDash([18, 9]);
        ctx.beginPath();
        var dir = l % 2 === 0 ? 1 : -1;
        ctx.arc(0, 0, ringR, timeSec * 1.9 * dir, timeSec * 1.9 * dir + tau);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 중력 흡입 패턴 발동 중일 때 보스 주변 중력 파동 표시
    if (boss.gravityActive) {
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.55)';
      ctx.lineWidth = 2.2;
      var gr = 60 + ((1 - ((timeSec * 1.6) % 1)) * 160);
      ctx.beginPath();
      ctx.arc(0, 0, gr, 0, tau);
      ctx.stroke();
    }

    var phaseColor = boss.def.layerColors[boss.layerIndex];
    var art = window.IronGame.Stages.hull(boss.id);
    if (boss.layerIndex) {
      ctx.save();
      ctx.rotate(reduced ? 0 : timeSec * (boss.phase * 0.22));
      ctx.globalAlpha = 0.6;
      var radius = r * (1.95 + boss.layerIndex * 0.12);
      window.IronGame.Effects.rays(ctx, 6 + 2 * boss.layerIndex, radius * 1.24, 7, phaseColor, 0.6);
      for (var seg = 0; seg < 6; seg++) window.IronGame.Effects.ring(ctx, radius, phaseColor, 2, seg * tau / 6, 0.52);
      ctx.restore();
    }
    if (art) {
      var width = boss.id === 'commander' ? 150 : boss.id === 'sentinel' ? 279 :
        boss.id === 'vanguard' ? 252 : boss.wing ? 138 : boss.id === 'nexus' ? 226 : 191 + boss.layerIndex * 5;
      var height = width * art.naturalHeight / art.naturalWidth;
      // 좌표 원점은 장갑판이 아닌 실제 발광 코어와 맞춘다.
      var anchor = boss.id === 'vanguard' ? 0.68 : boss.id === 'rush_carrier' || boss.wing ? 0.4 : 0.5;
      if (boss.layerIndex && !boss.wing) {
        // 장갑이 분리되면서 좌우 포대가 전개된다.
        var gap = 2 + boss.layerIndex * 1.7;
        var cut = art.naturalWidth * 0.3;
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = gradient(ctx, 0, -height * anchor, 0, height * (1 - anchor),
          [phaseColor + '00', phaseColor, phaseColor + '00']);
        ctx.fillRect(-width * 0.2 - gap, -height * anchor, gap + 0.3, height);
        ctx.fillRect(width * 0.2, -height * anchor, gap + 0.3, height);
        ctx.restore();
        ctx.drawImage(art, 0, 0, cut, art.naturalHeight, -width / 2 - gap, -height * anchor, width * 0.3, height);
        ctx.drawImage(art, cut, 0, art.naturalWidth - 2 * cut, art.naturalHeight, -width * 0.2, -height * anchor, width * 0.4, height);
        ctx.drawImage(art, art.naturalWidth - cut, 0, cut, art.naturalHeight, width * 0.2 + gap, -height * anchor, width * 0.3, height);
      } else ctx.drawImage(art, -width / 2, -height * anchor, width, height);
      if (boss.layerIndex) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        window.IronGame.Effects.ring(ctx, boss.radius * 0.46, phaseColor, 2.6);
        ctx.restore();
      }
      if (boss.id === 'commander') {
        for (var side = -1; side <= 1; side += 2) {
          ctx.drawImage(cache.glows.orange, side * 31 - 21, -36, 42, 42);
        }
      } else {
        var flare = 18 + Math.sin(timeSec * 5) * 5;
        ctx.drawImage(boss.id === 'vanguard' ? cache.glows.red : cache.glows.purple, -flare, -flare, 2 * flare, 2 * flare);
      }
    } else {
      ctx.rotate(boss.angle || 0);
      var alertVariant = boss.layerIndex > 0 && boss.layerIndex === boss.totalLayers - 1 ? 1 : 0;
      var hullSet = cache.bosses[boss.id] || cache.bosses.commander;
      ctx.drawImage(hullSet[alertVariant], -r * 1.5, -r * 1.5, r * 3, r * 3);
    }

    if (isFlash || boss.telegraphType === 'laser') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = isFlash ? 0.52 : reduced ? 0.4 : 0.55 + Math.sin(timeSec * 24) * 0.28;
      ctx.drawImage(cache.glows.magenta, -r, -r, r * 2, r * 2);
    }
    ctx.restore();

    if (!boss.isMiniBoss) {
      var tactics = window.IronGame.Tactics;
      for (var i = 0; i < boss.parts.length; i++) {
        if (boss.parts[i] > 0) continue;
        var point = tactics.partPosition(boss, i);
        var x = point.x - ox, y = point.y - oy;
        var size = r * 0.43;
        ctx.drawImage(cache.crater, x - size, y - size, size * 2, size * 2);
        disc(ctx, x, y, 4.5, '#130f19');
        disc(ctx, x, y, 2 + Math.sin(timeSec * 8 + i), '#f2853a');
      }
    }
    if (!boss.isMiniBoss && boss.targetPart >= 0) {
      var target = tactics.partPosition(boss, boss.targetPart);
      ctx.save();
      ctx.translate(target.x - ox, target.y - oy);
      ctx.rotate(timeSec * 1.5);
      ctx.strokeStyle = '#ffe686'; ctx.lineWidth = 2;
      ctx.setLineDash([13, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, tau); ctx.stroke();
      disc(ctx, 0, 0, 2, '#fff3a2');
      ctx.restore();
    }
    if (boss.isMiniBoss) {
      var bw2 = 56;
      var ratio = Math.max(0, boss.hp / boss.maxHp);
      ctx.fillStyle = 'rgba(8, 11, 20, 0.85)';
      ctx.fillRect(sx - bw2 * 0.5, sy - r - 14, bw2, 5.5);
      ctx.fillStyle = '#FFE600';
      ctx.fillRect(sx - bw2 * 0.5, sy - r - 14, bw2 * ratio, 5.5);
    }
  }

  /**
   * 고죠 창/혁/허식 자 & 키자루 팔척경 거울 광선 등 특수 오브젝트 렌더링
   */
  function drawSpecialOrbs(state, ox, oy, timeSec) {
    var list = state.specialOrbs;
    if (!list) return;

    for (var i = 0; i < list.length; i++) {
      var orb = list[i];
      if (!orb.active) continue;

      // 1) 키자루 팔척경(야타의 거울) 지그재그 황금 반사 광선
      if (orb.kind === 'yata_mirror') {
        var alpha = Math.max(0, orb.life / orb.maxLife);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = 'rgba(234, 179, 8, 0.55)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        for (var p = 0; p < orb.nodeCount; p++) {
          var nx = orb.nodes[p * 2] - ox;
          var ny = orb.nodes[p * 2 + 1] - oy;
          if (p === 0) ctx.moveTo(nx, ny);
          else ctx.lineTo(nx, ny);
        }
        ctx.stroke();

        ctx.strokeStyle = '#FFE94D';
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        for (var m = 0; m < orb.nodeCount; m++) {
          var mx = orb.nodes[m * 2] - ox;
          var my = orb.nodes[m * 2 + 1] - oy;
          ctx.drawImage(cache.stars.gold, mx - 22, my - 22, 44, 44);
        }
        ctx.restore();
        continue;
      }

      var sx = orb.x - ox;
      var sy = orb.y - oy;
      if (sx < -180 || sx > viewW + 180 || sy < -180 || sy > viewH + 180) continue;

      // 2) 고죠 사토루 술식순전 『창(蒼 · Blue)』 중력 흡입 소용돌이 구체
      if (orb.kind === 'gojo_blue') {
        ctx.save();
        ctx.translate(sx, sy);
        // 안쪽으로 빨려 들어가는 나선 흡입 아크
        ctx.strokeStyle = '#71d9ffb8';
        ctx.lineWidth = 1.5;
        for (var s = 0; s < 4; s++) {
          var sa = timeSec * 7 + (s * tau) / 4;
          var pullR = orb.pullRadius * (0.35 + (((1 - timeSec * 2.4 + s * 0.25) % 1 + 1) % 1) * 0.6);
          ctx.beginPath();
          ctx.moveTo(pullR * Math.cos(sa), pullR * Math.sin(sa));
          ctx.quadraticCurveTo(-pullR * Math.sin(sa), pullR * Math.cos(sa),
            -13 * Math.cos(sa), -13 * Math.sin(sa));
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(cache.glows.cyan, -46, -46, 92, 92);
        ctx.globalCompositeOperation = 'source-over';
        disc(ctx, 0, 0, 16, '#0bbcff');
        disc(ctx, 0, 0, 13, '#001942');
        ctx.rotate(-timeSec * 6);
        ctx.strokeStyle = '#bafdff';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(0, 0, 24, 6, 0, 0, tau);
        ctx.stroke();
        disc(ctx, 0, 0, 7, '#001539');
        disc(ctx, -3, -3, 3, '#daffff');
        ctx.restore();
      }

      // 3) 고죠 사토루 술식반전 『혁(赫 · Red)』 고밀도 척력 탄
      else if (orb.kind === 'gojo_red') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalCompositeOperation = 'lighter';
        ctx.rotate(Math.atan2(orb.vy, orb.vx));
        ctx.fillStyle = gradient(ctx, -65, 0, 2, 0, ['#fc004400', '#f5005e7d', '#ff9ab7']);
        ctx.beginPath();
        ctx.moveTo(-65, 0); ctx.lineTo(0, -7); ctx.lineTo(0, 7); ctx.fill();
        ctx.drawImage(cache.glows.red, -40, -40, 80, 80);
        drawStarburst(ctx, 0, 0, 22 + Math.sin(timeSec * 36) * 4, 4, 4, '#FF2E63');
        disc(ctx, 0, 0, 10, '#FF4D6D');
        disc(ctx, 0, 0, 4.8, '#FFFFFF');
        ctx.restore();
      }

      // 4) 고죠 사토루 진화 필살기 — 허식 『자(茈 · Hollow Purple)』 초대형 공간 소멸 구체!
      else if (orb.kind === 'hollow_purple') {
        var pr = orb.radius || 46;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = state.opacity * (state.reducedEffects ? 0.36 : 0.77);

        // 초반 0.18초 창(청) + 혁(적) 교차 융합 연출
        if (orb.age < 0.18) {
          var sep = (1 - orb.age / 0.18) * 26;
          var ca = orb.age * 28;
          disc(ctx, Math.cos(ca) * sep, Math.sin(ca) * sep, 14, '#38B6FF');
          disc(ctx, -Math.cos(ca) * sep, -Math.sin(ca) * sep, 14, '#FF2E63');
        }

        ctx.globalCompositeOperation = 'lighter';
        ctx.save();
        ctx.rotate(Math.atan2(orb.vy, orb.vx));
        var tail = Math.min(pr * 4.5, orb.age * 470);
        ctx.fillStyle = gradient(ctx, -tail, 0, 1, 0, ['#3b008500', '#7428dd60', '#ea84ffcf']);
        ctx.beginPath();
        ctx.moveTo(-tail, 0);
        ctx.lineTo(0, -pr * 0.73);
        ctx.lineTo(0, pr * 0.73);
        ctx.fill();
        ctx.fillRect(-tail, -pr, tail, 2);
        ctx.fillRect(-tail, pr, tail, 2);
        ctx.restore();
        ctx.drawImage(cache.glows.purple, -pr * 1.6, -pr * 1.6, pr * 3.2, pr * 3.2);

        // 이중 역회전 공간 왜곡 고리
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, pr * 1.08, timeSec * 8, timeSec * 8 + 2.7);
        ctx.stroke();

        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, pr * 0.92, -timeSec * 10, -timeSec * 10 + 3.6);
        ctx.stroke();
        ctx.setLineDash([]);

        // 주변으로 튀는 보라-검은 주력 스파크
        ctx.strokeStyle = '#F0ABFC';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (var sp = 0; sp < 6; sp++) {
          var la = timeSec * 13 + (sp * tau) / 6;
          var r1 = pr * 0.7;
          var r2 = pr * 1.32;
          ctx.moveTo(Math.cos(la) * r1, Math.sin(la) * r1);
          ctx.lineTo(Math.cos(la + 0.16) * ((r1 + r2) * 0.5), Math.sin(la + 0.16) * ((r1 + r2) * 0.5));
          ctx.lineTo(Math.cos(la - 0.08) * r2, Math.sin(la - 0.08) * r2);
        }
        ctx.stroke();

        ctx.globalCompositeOperation = 'source-over';
        // 중심 사건의 지평선 코어
        ctx.rotate(-timeSec * 2.2);
        ctx.globalAlpha = state.reducedEffects ? 0.42 : 0.87;
        for (var bi = 0; bi < state.bosses.length; bi++) {
          var boss = state.bosses[bi];
          if (boss.active && Math.hypot(boss.x - orb.x, boss.y - orb.y) < boss.radius + pr) {
            ctx.globalAlpha *= 0.55;
            break;
          }
        }
        ctx.drawImage(cache.purple, -pr, -pr, pr * 2, pr * 2);
        ctx.strokeStyle = '#f7d8ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.48, pr * 0.28, 0, -0.5, 3.4);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * [핵심 요구사항 #5] 적 공격 전용 최상단 고대비 위험 레이어 (DANGER FOREGROUND)
   * 모든 아군 폭발·번개·데미지 숫자보다 위에 렌더링하여 난전 중에도 100% 명확하게 회피 가능!
   */
  function drawEnemyDangerForeground(state, ox, oy, timeSec) {
    var i, sx, sy;
    window.IronGame.Stages.drawRails(ctx, state.rails, ox, viewH);

    // 1) 폭격 예고 장판(zones) 고대비 상단 외곽선 & 수축 타이머 링 & 폭발 직전 '!' 경고
    for (i = 0; i < state.zones.length; i++) {
      var z = state.zones[i];
      if (!z.active) continue;
      sx = z.x - ox;
      sy = z.y - oy;
      if (sx < -90 || sx > viewW + 90 || sy < -90 || sy > viewH + 90) continue;

      var prog = Math.max(0, Math.min(1, 1 - z.remaining / z.duration));
      var imminent = z.remaining < 0.26;
      ctx.save();
      // 검은 대비 백링 (적 기체 위에서도 장판 테두리가 선명히 분리됨)
      ctx.strokeStyle = 'rgba(7, 1, 10, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, z.radius, 0, tau);
      ctx.stroke();

      // 고대비 스칼렛-옐로우 외곽선
      ctx.strokeStyle = imminent && !state.reducedEffects && Math.floor(timeSec * 30) % 2 === 0 ? '#FFF200' : '#FF1E56';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([10, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 바깥에서 안쪽(또는 중앙에서 외곽)으로 차오르는 명확한 타이머 링
      ctx.strokeStyle = imminent ? '#FFFFFF' : '#FF7A00';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(4, z.radius * (1 - prog)), 0, tau);
      ctx.stroke();

      if (imminent) {
        ctx.drawImage(cache.stars.danger, sx - 16, sy - 16, 32, 32);
      }
      ctx.restore();
    }

    // 2) 일반 적 조준선(터렛/스나이퍼) & 블리츠 돌격봇 화살표 돌진 레인(>>>)
    var enemies = state.enemiesPool;
    for (i = 0; i < enemies.length; i++) {
      var en = enemies[i];
      if (!en.active) continue;
      sx = en.x - ox;
      sy = en.y - oy;
      if (sx < -120 || sx > viewW + 120 || sy < -120 || sy > viewH + 120) continue;

      if (en.aiming) {
        var aimDur = en.aimMax || 0.85;
        var lockRatio = Math.max(0, Math.min(1, 1 - en.aimTimer / aimDur));
        var isSniper = en.type === 'sniper';
        var lineLen = isSniper ? 410 : 290;
        var fireSoon = en.aimTimer < 0.22;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(en.aimAngle);

        // 조준이 진행될수록 좁아지는 락온 가이드
        var spreadW = (1 - lockRatio) * (isSniper ? 18 : 12);
        if (spreadW > 1) {
          ctx.strokeStyle = 'rgba(255, 107, 0, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, -spreadW); ctx.lineTo(lineLen, -spreadW * 0.4);
          ctx.moveTo(0, spreadW);  ctx.lineTo(lineLen, spreadW * 0.4);
          ctx.stroke();
        }

        // 중심 고대비 조준선 (검은 밑선 + 형광 스칼렛/옐로우 점선)
        ctx.strokeStyle = 'rgba(7, 1, 10, 0.85)';
        ctx.lineWidth = isSniper ? 4.4 : 3.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(lineLen, 0);
        ctx.stroke();

        ctx.strokeStyle = fireSoon ? '#FFF200' : '#FF1E56';
        ctx.lineWidth = isSniper ? 2.4 : 1.8;
        if (!fireSoon) ctx.setLineDash([9, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 발사 직전 포구 고대비 '!' 십자 섬광
        if (fireSoon) {
          ctx.drawImage(cache.stars.danger, 4, -15, 30, 30);
        }
        ctx.restore();
      }

      // 블리츠 어설터 돌진 예고 레인 (흐르는 >>> 화살표)
      if (en.chargeWarn > 0) {
        var cLen = 185;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(en.chargeAngle);
        ctx.fillStyle = 'rgba(255, 94, 0, 0.18)';
        ctx.fillRect(0, -en.radius, cLen, en.radius * 2);
        ctx.strokeStyle = '#FF5E00';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -en.radius, cLen, en.radius * 2);

        // 흐르는 방향 셰브론(>>>)
        var flow = (timeSec * 140) % 28;
        ctx.strokeStyle = '#FFF200';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (var cx = flow; cx < cLen - 12; cx += 28) {
          ctx.moveTo(cx, -7);
          ctx.lineTo(cx + 9, 0);
          ctx.lineTo(cx, 7);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3) 보스 돌진 레인 & 고출력 레이저 예고선 / 발사 광선 (최상단 보장!)
    var bosses = state.bosses;
    for (i = 0; i < bosses.length; i++) {
      var boss = bosses[i];
      if (!boss.active) continue;
      sx = boss.x - ox;
      sy = boss.y - oy;

      if (boss.telegraphType === 'dash') {
        var dLen = boss.def.dashSpeed * boss.def.dashDuration;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(boss.telegraphAngle);
        ctx.fillStyle = 'rgba(255, 30, 86, 0.18)';
        ctx.fillRect(0, -boss.radius, dLen, boss.radius * 2);
        ctx.strokeStyle = '#07010A';
        ctx.lineWidth = 4.5;
        ctx.strokeRect(0, -boss.radius, dLen, boss.radius * 2);
        ctx.strokeStyle = '#FF1E56';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 6]);
        ctx.strokeRect(0, -boss.radius, dLen, boss.radius * 2);
        ctx.setLineDash([]);

        var bFlow = (timeSec * 220) % 42;
        ctx.strokeStyle = '#FFF200';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (var bx = bFlow; bx < dLen - 18; bx += 42) {
          ctx.moveTo(bx, -boss.radius * 0.55);
          ctx.lineTo(bx + 15, 0);
          ctx.lineTo(bx, boss.radius * 0.55);
        }
        ctx.stroke();
        ctx.restore();
      } else if (boss.telegraphType === 'laser' && boss.laserAngles) {
        var laserSoon = boss.actionTimer < 0.25;
        for (var li = 0; li < boss.laserAngles.length; li++) {
          var la = boss.laserAngles[li];
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(la);
          ctx.fillStyle = laserSoon ? 'rgba(255, 242, 0, 0.22)' : 'rgba(255, 30, 86, 0.16)';
          ctx.fillRect(0, -boss.laserWidth / 2, boss.laserLength, boss.laserWidth);

          ctx.strokeStyle = '#07010A';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, -boss.laserWidth / 2); ctx.lineTo(boss.laserLength, -boss.laserWidth / 2);
          ctx.moveTo(0, boss.laserWidth / 2);  ctx.lineTo(boss.laserLength, boss.laserWidth / 2);
          ctx.stroke();

          ctx.strokeStyle = laserSoon ? '#FFF200' : '#FF1E56';
          ctx.lineWidth = 2.2;
          if (!laserSoon) ctx.setLineDash([12, 7]);
          ctx.stroke();
          ctx.setLineDash([]);

          if (laserSoon) {
            ctx.drawImage(cache.stars.danger, boss.radius - 6, -18, 36, 36);
          }
          ctx.restore();
        }
      }

      if (boss.laserActive && boss.laserAngles) {
        for (var fi = 0; fi < boss.laserAngles.length; fi++) {
          var fa = boss.laserAngles[fi];
          var len = boss.laserLength;
          var bw = boss.laserWidth;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(fa);
          // 검은 외곽 대비 띠 + 스칼렛-오렌지 위험 광선 + 백색 코어 (아군 시안 유니빔과 완벽 구분)
          ctx.fillStyle = 'rgba(7, 1, 10, 0.85)';
          ctx.fillRect(0, -bw * 0.72, len, bw * 1.44);
          ctx.fillStyle = '#FF1E56';
          ctx.fillRect(0, -bw * 0.56, len, bw * 1.12);
          ctx.fillStyle = '#FF7A00';
          ctx.fillRect(0, -bw * 0.34, len, bw * 0.68);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, -bw * 0.16, len, bw * 0.32);
          ctx.restore();
        }
      }
    }

    // 4) 최상단 고대비 적 탄환 렌더링!
    var projs = state.projectilesPool;
    for (i = 0; i < projs.length; i++) {
      var pr = projs[i];
      if (!pr.active || !pr.isEnemy) continue;
      var psx = pr.x - ox;
      var psy = pr.y - oy;
      if (psx < -45 || psx > viewW + 45 || psy < -45 || psy > viewH + 45) continue;

      var eSprite = cache.projectiles[pr.kind] || cache.projectiles.enemy;
      ctx.save();
      ctx.translate(psx, psy);
      if (state.domainTimer > 0) {
        if (pr.frozenHit) ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#b3caff';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius + 5, 0, tau);
        ctx.stroke();
      }
      if (pr.kind === 'torpedo') {
        ctx.rotate(pr.angle);
        shape(ctx, 'M-33 0L-6 -5L0 0L-6 5Z', '#ff562f', '#460215', 2);
        shape(ctx, 'M-24 0L-7 -2L-4 0L-7 2Z', '#fff7ba');
        if (pr.tracking > 0) window.IronGame.Effects.ring(ctx, pr.radius + 4, '#ffd349', 1.6);
      } else if (pr.kind === 'enemyFast') {
        ctx.rotate(pr.angle);
        // 고속 저격탄 뒤 붉은 경계 꼬리선
        ctx.strokeStyle = '#FF1E56';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(-8, 0);
        ctx.stroke();
      } else {
        ctx.rotate(pr.angle);
      }
      ctx.drawImage(eSprite, -eSprite.width * 0.25, -eSprite.height * 0.25, eSprite.width * 0.5, eSprite.height * 0.5);
      ctx.restore();
    }
  }

  var markerCount = 0;
  var markerX = [], markerY = [];

  function marker(obj, p, ox, oy, color, label) {
    var sx = obj.x - ox, sy = obj.y - oy;
    if (sx >= 0 && sx <= viewW && sy >= 0 && sy <= viewH) return;
    var dx = obj.x - p.x, dy = obj.y - p.y;
    var angle = Math.atan2(dy, dx);
    var cx = p.x - ox, cy = p.y - oy;
    var minY = Math.min(cy - 20, insetTop + viewW * .38 + 18);
    var maxY = Math.max(cy + 20, viewH * .97 - insetBottom - viewW * .26 - 30);
    var factor = Math.min(
      dx ? (dx > 0 ? viewW - 35 - cx : 35 - cx) / dx : Infinity,
      dy ? (dy > 0 ? maxY - cy : minY - cy) / dy : Infinity
    );
    var x = cx + dx * factor;
    var y = cy + dy * factor;
    for (var i = 0; i < markerCount; i++) {
      if (Math.abs(markerX[i] - x) < 64 && Math.abs(markerY[i] - y) < 40) {
        y = Math.max(minY, Math.min(maxY, markerY[i] + (y > viewH / 2 ? -42 : 42)));
      }
    }
    markerX[markerCount] = x;
    markerY[markerCount++] = y;
    var meters = Math.round(Math.sqrt(dx * dx + dy * dy) / Data.SCENE.pixelsPerMeter);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#020b16df';
    ctx.fillRect(-30, 9, 60, 16);
    ctx.font = 'bold 10px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label + ' ' + meters + 'm', 0, 17, 59);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * 메인 인게임 프레임 렌더링
   */
  function chapterCard(s) {
    var w = viewW, h = viewH, progress = 1 - s.warp / 1.5;
    var ch = Data.CHAPTERS[s.chapter];
    ctx.save();
    ctx.globalAlpha = Math.min(1, progress * 6, (1 - progress) * 5);
    ctx.fillStyle = '#02061290';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w * 0.5, h * 0.46);
    if (!s.reducedEffects) {
      for (var i = 0; i < 64; i++) {
        ctx.rotate(tau / 64);
        var r = w * (0.24 + ((i * 0.392 + progress * 1.9) % 1) * 1.3);
        ctx.fillStyle = ch.color + (i % 3 ? '4d' : '8a');
        ctx.fillRect(r, 0, r * 0.74, i % 4 ? 1.1 : 2.5);
      }
    }
    ctx.fillStyle = gradient(ctx, -w / 2, 0, w / 2, 0, ['#04081933', '#040b19f5', '#04081933']);
    ctx.fillRect(-w / 2, -68, w, 142);
    ctx.textAlign = 'center';
    ctx.fillStyle = ch.color;
    ctx.font = '900 italic 14px Arial';
    ctx.fillText(s.endless ? '∞   DIMENSION RIFT' : 'C H A P T E R    0' + (s.chapter + 1), 0, -30);
    ctx.font = '900 ' + Math.round(w * 0.081) + 'px system-ui';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ch.name, 0, 13);
    ctx.font = 'bold ' + Math.round(w * 0.033) + 'px system-ui';
    ctx.fillStyle = '#d8e9fa';
    ctx.fillText(ch.hint, 0, 47);
    ctx.restore();
  }

  function ultimateCard(s) {
    var age = s.ultDuration - s.overdrive;
    var w = viewW, h = Math.min(viewH * 0.29, w * 0.58);
    var x = s.cutIn ? Math.max(0, (s.cutIn - 0.18) / 0.12) : 0;
    var fade = Math.min(1, (0.46 - age) / 0.27);
    var color = s.kit.color;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(-x * w, viewH * (0.40 - Math.min(1, age / 0.45) * 0.10));
    ctx.transform(1, -0.085, 0, 1, 0, 0);
    var bar = gradient(ctx, 0, 0, w, h, [color + 'db', '#0c2038', '#030916']);
    ctx.fillStyle = bar; ctx.fillRect(0, -h * 0.5, w, h);
    ctx.fillStyle = color; ctx.fillRect(0, -h * 0.5, w, 3); ctx.fillRect(0, h * 0.5, w, 2);
    ctx.beginPath(); ctx.rect(0, -h * 0.5 + 3, w, h - 5); ctx.clip();
    for (var i = 0; i < 24; i++) {
      ctx.fillStyle = color + '44';
      ctx.fillRect(w * (0.7 * Math.sin(i * 4) - age), (i / 24 - 0.5) * h, w * 0.55, i % 2 ? 1 : 3);
    }
    ctx.save(); ctx.translate(w * 0.26, 0);
    ctx.rotate(age * 1.7); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.54;
    window.IronGame.Effects.rays(ctx, s.suit.id === 'kizaru' ? 30 : 14, h, 4, color, 0.3);
    window.IronGame.Effects.ring(ctx, h * 0.46, color, 5);
    ctx.restore();
    var face = cache.portraits[s.suit.id];
    ctx.drawImage(face, w * (0.23 + age * 0.09) - h * 1.24, -h * 0.5, h * 2.48, h * 1.86);
    ctx.fillStyle = gradient(ctx, 0, 0, w, 0, ['#050b1b00', '#050b1b30', '#050b1bf7', '#050b1bef']);
    ctx.fillRect(0, -h / 2, w, h);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = '900 italic ' + w * 0.031 + 'px Arial';
    ctx.fillText('O V E R D R I V E    //    0' + (Object.keys(Data.SUITS).indexOf(s.suit.id) + 1), w * 0.95, -h * 0.12);
    ctx.font = '950 ' + w * 0.077 + 'px system-ui';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s.ultTitle, w * 0.95, h * 0.084, w * 0.56);
    ctx.font = 'bold ' + w * 0.033 + 'px system-ui';
    ctx.fillStyle = '#bfd8ef';
    var evolved = s.weapons[0].path;
    ctx.fillText(evolved ? evolved[0] : s.suit.name, w * 0.95, h * 0.23, w * 0.5);
    if (evolved) {
      ctx.fillStyle = color;
      ctx.font = '800 ' + w * 0.028 + 'px system-ui';
      ctx.fillText('연동 발동  ×3', w * 0.95, h * 0.35);
    }
    ctx.restore();
  }

  function renderGame(state, dt) {
    stageDirty = true;
    if (!ctx || !state) return;

    var physicalW = viewW, physicalH = viewH;
    viewW = state.field.width;
    viewH = state.field.height;
    ctx.save();
    ctx.scale(physicalW / viewW, physicalH / viewH);
    drawFlightScene(state, dt);
    ctx.restore();
    viewW = physicalW;
    viewH = physicalH;
    drawJoystick(state.joystick);
  }

  function drawFlightScene(state, dt) {
    var camX = state.camera.x + state.camera.shakeX;
    var camY = state.camera.y + state.camera.shakeY;
    var ox = camX - viewW * 0.5;
    var oy = camY - viewH * 0.5;
    var timeSec = state.time;
    var player = state.player;
    var px = player.x - ox;
    var py = player.y - oy;

    ctx.save();
    if (state.warp && !state.reducedEffects) {
      var zoom = 1 + Math.sin(Math.PI * state.warp / 1.5) * 0.22;
      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-viewW / 2, -viewH / 2);
    }
    window.IronGame.Stages.draw(ctx, viewW, viewH, ox, oy, state, state.reducedEffects);
    drawField(state, ox, oy);

    // 고죠 영역전개 『무량공처』 활성화 시 우주 사건의 지평선 배경 전환
    if (state.domainTimer > 0) {
      ctx.save();
      ctx.globalAlpha = state.opacity;
      drawUnlimitedVoidBackdrop(state, px, py, timeSec);
      ctx.restore();
    }

    // 2. 헐크버스터 오버드라이브 아우라
    if (player.hasHulkbuster) {
      var ar = player.hulkbusterAuraRadius || 132;
      ctx.save();
      ctx.translate(px, py);
      ctx.globalAlpha = state.opacity;
      ctx.drawImage(cache.aura, -ar, -ar, ar * 2, ar * 2);
      ctx.strokeStyle = 'rgba(245, 197, 66, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([14, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, ar, -timeSec * 1.4, -timeSec * 1.4 + tau);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. 바닥 에너지 코어(XP) & 픽업 아이템
    var cores = state.coresPool;
    for (var ci = 0; ci < cores.length; ci++) {
      var core = cores[ci];
      if (!core.active) continue;
      var csx = core.x - ox;
      var csy = core.y - oy;
      if (csx < -30 || csx > viewW + 30 || csy < -30 || csy > viewH + 30) continue;
      var coreImg = cache.cores[core.type] || cache.cores.small;
      ctx.drawImage(coreImg, csx - coreImg.width * 0.5, csy - coreImg.height * 0.5);
    }

    var pickups = state.pickupsPool;
    for (var pi = 0; pi < pickups.length; pi++) {
      var item = pickups[pi];
      if (!item.active) continue;
      var isx = item.x - ox;
      var isy = item.y - oy + Math.sin(timeSec * 5 + (item.bobPhase || 0)) * 3;
      if (isx < -40 || isx > viewW + 40 || isy < -40 || isy > viewH + 40) continue;
      var pImg = cache.pickups[item.kind] || cache.pickups.credit;
      if (item.kind === 'crate') {
        ctx.strokeStyle = 'rgba(255, 230, 0, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(isx, isy, 22 + Math.sin(timeSec * 6) * 4, 0, tau);
        ctx.stroke();
      }
      ctx.drawImage(pImg, isx - pImg.width * 0.5, isy - pImg.height * 0.5);
    }

    // 4. 아군 다단 충격파 링 (내부 섬광 블룸 + 이중 파동 링)
    var waves = state.vfx.shockwaves;
    for (var wi = 0; wi < waves.length; wi++) {
      var sw = waves[wi];
      if (!sw.active) continue;
      var sxw = sw.x - ox;
      var syw = sw.y - oy;
      ctx.save();
      var intensity = state.reducedEffects ? 0.36 : state.overdrive && state.suit.id === 'kizaru' ? 0.48 : 1;
      ctx.globalAlpha = Math.max(0, state.opacity * sw.alpha * intensity);
      if (!state.reducedEffects && sw.fillBloom && sw.life > sw.maxLife * 0.55) {
        disc(ctx, sxw, syw, sw.radius * 0.55, 'rgba(255,255,255,0.35)');
      }
      ctx.strokeStyle = sw.color || '#00E5FF';
      ctx.lineWidth = sw.width || 3.5;
      ctx.beginPath();
      ctx.arc(sxw, syw, sw.radius, 0, tau);
      ctx.stroke();
      if (sw.radius > 28) {
        ctx.globalAlpha = Math.max(0, state.opacity * sw.alpha * intensity * 0.35);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sxw, syw, sw.radius * 0.72, 0, tau);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. 일반 적 및 보스 본체 렌더링
    var enemies = state.enemiesPool;
    for (var ei = 0; ei < enemies.length; ei++) {
      var en = enemies[ei];
      if (!en.active) continue;
      var esx = en.x - ox;
      var esy = en.y - oy;
      if (esx < -60 || esx > viewW + 60 || esy < -60 || esy > viewH + 60) continue;

      var spriteKey = !state.reducedEffects && en.flashTimer > 0 ? en.type + '_flash' : en.type;
      var eImg = cache.enemies[spriteKey] || cache.enemies.drone;
      ctx.save();
      ctx.translate(esx, esy);
      ctx.rotate(en.angle || 0);
      ctx.drawImage(eImg, -eImg.width * .25, -eImg.height * .25, eImg.width * .5, eImg.height * .5);
      ctx.restore();

      if (en.elite) window.IronGame.Effects.elite(ctx, en, esx, esy, ox, timeSec);
      if (en.type === 'heavy' && en.flashTimer <= 0 && Math.sin(timeSec * 14 + ei) > 0) {
        ctx.drawImage(cache.glows.red, esx - 14, esy - 14, 28, 28);
      }
    }

    var bosses = state.bosses;
    for (var bi = 0; bi < bosses.length; bi++) {
      if (bosses[bi].active) drawBossBody(bosses[bi], ox, oy, timeSec, state.reducedEffects);
    }

    // 6. 고죠 창·혁·허식 자 & 키자루 팔척경 특수 이펙트 렌더링
    window.IronGame.Effects.draw(ctx, state, ox, oy);
    ctx.save();
    ctx.globalAlpha = state.opacity;
    drawSpecialOrbs(state, ox, oy, timeSec);

    // 7. 아크 배리어 / 하이퍼 아크 실드 (초승달 플라즈마 슬래시 검기 궤적 포함!)
    var barrier = state.barrierState;
    if (barrier && barrier.active) {
      var id = state.suit.id;
      var orbImg = id === 'kizaru' ? cache.projectiles.lightBlade :
        barrier.evolved && id !== 'gojo' ? cache.projectiles.hyperOrb : cache.projectiles.barrierOrb;
      var slashColor = state.kit.color;
      var orbDrawSize = (barrier.orbSize || 14) * 2.2;

      ctx.save();
      ctx.strokeStyle = barrier.evolved ? 'rgba(255, 230, 0, 0.25)' : 'rgba(0, 229, 255, 0.16)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, barrier.orbitRadius, 0, tau);
      ctx.stroke();

      for (var oi = 0; oi < barrier.count; oi++) {
        var oa = barrier.angle + (oi * tau) / barrier.count;
        // 회전하는 블레이드 뒤를 따르는 초승달 검기 아크!
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = slashColor;
        ctx.lineCap = 'round';
        ctx.globalAlpha = state.opacity * 0.28;
        ctx.lineWidth = barrier.orbSize * 0.95;
        ctx.beginPath();
        ctx.arc(px, py, barrier.orbitRadius, oa - 0.62, oa);
        ctx.stroke();

        ctx.globalAlpha = state.opacity * 0.72;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(px, py, barrier.orbitRadius, oa - 0.35, oa);
        ctx.stroke();
        ctx.globalAlpha = state.opacity * 1;
        ctx.globalCompositeOperation = 'source-over';

        var orbx = px + Math.cos(oa) * barrier.orbitRadius;
        var orby = py + Math.sin(oa) * barrier.orbitRadius;
        ctx.save();
        ctx.translate(orbx, orby);
        ctx.rotate(oa + (id === 'kizaru' ? Math.PI : timeSec * 7));
        ctx.drawImage(orbImg, -orbDrawSize * 0.5, -orbDrawSize * 0.5, orbDrawSize, orbDrawSize);
        ctx.restore();
      }
      ctx.restore();
    }

    // 8. 오버차지 유니빔 (코어 차지 플레어 + 라운드 캡 광선 + 나선형 사인파 플라즈마 파동!)
    var uni = state.unibeamState;
    if (uni && uni.active) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(uni.angle);
      ctx.globalCompositeOperation = 'lighter';
      var uw = uni.width * (0.88 + Math.sin(timeSec * 52) * 0.12);

      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.34)';
      ctx.lineWidth = uw * 1.65;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(uni.length, 0); ctx.stroke();

      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = uw * 0.92;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(uni.length, 0); ctx.stroke();

      // 빔을 타고 흐르는 이중 나선 플라즈마 파동
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2.6;
      for (var strand = -1; strand <= 1; strand += 2) {
        ctx.beginPath();
        for (var bx = 10; bx <= uni.length; bx += 18) {
          var by = Math.sin(bx * 0.045 - timeSec * 42) * (uw * 0.48) * strand;
          if (bx === 10) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        }
        ctx.stroke();
      }

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = uw * 0.38;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(uni.length, 0); ctx.stroke();

      ctx.drawImage(cache.glows.cyan, -24, -36, 72, 72);
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }

    // 9. 분신, 이동 잔상과 지원 드론 편대
    var sprites = cache.armor[state.suit.id];
    var ghostImg = sprites.ghost;
    for (var ci = 0; ci < state.cloneCount; ci++) {
      var clone = state.clones[ci];
      ctx.save();
      ctx.translate(clone.x - ox, clone.y - oy);
      ctx.rotate(player.lean);
      ctx.drawImage(cache.glows.gold, -32, -32, 64, 64);
      ctx.globalAlpha = state.opacity * 0.68;
      ctx.drawImage(sprites.still, -32, -32, 64, 64);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = state.opacity * 0.42;
      ctx.drawImage(ghostImg, -32, -32, 64, 64);
      ctx.restore();
    }
    var trail = player.trail || [];
    for (var ti = trail.length - 1; ti >= 0; ti--) {
      var pt = trail[ti];
      if (!pt.active) continue;
      ctx.save();
      ctx.translate(pt.x - ox, pt.y - oy);
      ctx.rotate(pt.angle);
      ctx.globalAlpha = state.opacity * pt.alpha;
      ctx.drawImage(ghostImg, -44, -44, 88, 88);
      ctx.restore();
    }

    for (var dii = 0; dii < state.drones.length; dii++) {
      var drone = state.drones[dii];
      if (drone.active) {
        drawSuit(drone.x - ox, drone.y - oy, drone.angle, 0.68, Data.SUITS[Data.DEFAULT_SUIT], null, state, timeSec);
      }
    }

    // 10. 아군 투사체 + 부드러운 리본 트레일(Ribbon Wake) 렌더링
    var projs = state.projectilesPool;
    for (var ji = 0; ji < projs.length; ji++) {
      var pr = projs[ji];
      if (!pr.active || pr.isEnemy) continue;
      var psx = pr.x - ox;
      var psy = pr.y - oy;
      if (psx < -60 || psx > viewW + 60 || psy < -60 || psy > viewH + 60) continue;

      // 리본 꼬리 렌더링
      if (typeof pr.tailX === 'number') {
        var tx = pr.tailX - ox;
        var ty = pr.tailY - oy;
        var mx = (pr.prevX || pr.x) - ox;
        var my = (pr.prevY || pr.y) - oy;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = pr.kind === 'valkyrie' || pr.kind === 'yasakani'
          ? 'rgba(255, 233, 77, 0.46)'
          : 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = pr.kind === 'yasakani' ? 2.4 : pr.splashRadius > 0 ? 4.2 : 1.75;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(mx, my, psx, psy);
        ctx.stroke();
        ctx.restore();
      }

      if (pr.energy) {
        ctx.save();
        ctx.translate(psx, psy); ctx.rotate(pr.angle);
        var size = Math.max(4, pr.radius);
        ctx.strokeStyle = pr.energy;
        ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(-size * 3.8, 0); ctx.lineTo(-size * 0.8, -size * 0.58);
        ctx.lineTo(size * 0.88, 0); ctx.lineTo(-size * 0.8, size * 0.58); ctx.closePath();
        ctx.fillStyle = pr.energy + '88'; ctx.fill(); ctx.stroke();
        ctx.drawImage(pr.energy === '#bc75ff' ? cache.glows.purple : pr.kind === 'yasakani' ?
          cache.glows.gold : cache.glows.cyan, -size * 2, -size * 2, size * 4, size * 4);
        if (size > 10) {
          window.IronGame.Effects.ring(ctx, size, pr.energy, 2);
          ctx.rotate(timeSec * 6);
          window.IronGame.Effects.rays(ctx, 6, size * 1.2, 2, pr.energy, 0.3);
        }
        disc(ctx, 0, 0, size * 0.48, '#fff');
        ctx.restore();
        continue;
      }
      var projImg = cache.projectiles[pr.kind] || cache.projectiles.repulsor;
      var drawScale = (pr.kind === 'repulsor' || pr.kind === 'yasakani') ? 0.5 : 1;
      ctx.save();
      ctx.translate(psx, psy);
      ctx.rotate(pr.angle);
      ctx.drawImage(
        projImg,
        -projImg.width * 0.5 * drawScale,
        -projImg.height * 0.5 * drawScale,
        projImg.width * drawScale,
        projImg.height * drawScale
      );
      ctx.restore();
    }

    // 11. 광속 레이저(키자루) / 스마트 분기 번개 / 오비탈 포털 낙뢰 / 무량공처 공간 절단선 렌더링
    var bolts = state.vfx.lightnings;
    for (var bli = 0; bli < bolts.length; bli++) {
      var bolt = bolts[bli];
      if (!bolt.active || bolt.pointCount < 2) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, state.opacity * bolt.alpha * (state.reducedEffects ? 0.42 : bolt.style === 'photon' ? 0.72 : 0.9));
      ctx.globalCompositeOperation = 'lighter';

      if (bolt.isOrbital) {
        var stx = bolt.strikeX - ox;
        var sty = bolt.strikeY - oy;
        // 상공 타원형 궤도 게이트 링 + 테이퍼링 위성 광선
        var beamGrad = ctx.createLinearGradient(stx - 16, 0, stx + 16, 0);
        beamGrad.addColorStop(0, 'rgba(0,229,255,0)');
        beamGrad.addColorStop(0.5, bolt.color || '#00E5FF');
        beamGrad.addColorStop(1, 'rgba(0,229,255,0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(stx - 16, sty - viewH, 32, viewH);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(stx - 3.5, sty - viewH, 7, viewH);

        // 착탄 십자 플레어 & 상단 포털 링
        ctx.strokeStyle = bolt.color || '#00E5FF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(stx, Math.max(48, sty - viewH * 0.62), 34, 10, 0, 0, tau);
        ctx.stroke();
        ctx.drawImage(bolt.style === 'photon' ? cache.stars.gold : cache.glows.cyan, stx - 30, sty - 30, 60, 60);
      }

      if (bolt.style === 'pull') {
        var dx = bolt.points[2] - bolt.points[0], dy = bolt.points[3] - bolt.points[1];
        ctx.translate(bolt.points[0] - ox, bolt.points[1] - oy);
        ctx.rotate(Math.atan2(dy, dx));
        var distance = Math.hypot(dx, dy);
        ctx.strokeStyle = '#65cfff';
        ctx.lineWidth = 1.4;
        for (var dir = -1; dir <= 1; dir += 2) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(distance * 0.4, dir * 20, distance * 0.8, dir * -35, distance, 0);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      ctx.strokeStyle = bolt.color || '#00E5FF';
      ctx.lineWidth = (bolt.width || 3.4) * (bolt.style === 'photon' ? 1.45 : 1.1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bolt.points[0] - ox, bolt.points[1] - oy);
      for (var bp = 2; bp < bolt.pointCount * 2; bp += 2) {
        ctx.lineTo(bolt.points[bp] - ox, bolt.points[bp + 1] - oy);
      }
      ctx.stroke();

      if (bolt.style === 'photon') {
        ctx.strokeStyle = '#ffaf203d';
        ctx.lineWidth = 11;
        ctx.stroke();
        ctx.drawImage(cache.stars.gold, bolt.points[0] - ox - 23, bolt.points[1] - oy - 23, 46, 46);
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 키자루 광속 레이저는 시작점과 끝점에 황금 스타버스트 표시!
      if (bolt.style === 'photon') {
        var ex = bolt.points[(bolt.pointCount - 1) * 2] - ox;
        var ey = bolt.points[(bolt.pointCount - 1) * 2 + 1] - oy;
        ctx.drawImage(cache.stars.gold, ex - 20, ey - 20, 40, 40);
      }
      ctx.restore();
    }

    // 12. 아군 폭발·스파크 파티클 렌더링
    var parts = state.particlesPool;
    for (var k = 0; k < parts.length; k++) {
      var ptc = parts[k];
      if (!ptc.active) continue;
      var ksx = ptc.x - ox;
      var ksy = ptc.y - oy;
      if (ksx < -20 || ksx > viewW + 20 || ksy < -20 || ksy > viewH + 20) continue;
      ctx.globalAlpha = Math.max(0, state.opacity * ptc.alpha * (state.reducedEffects ? 0.35 : state.overdrive ? 0.72 : 1));
      if (ptc.spark) {
        ctx.strokeStyle = ptc.color;
        ctx.lineWidth = Math.max(1, ptc.size * 0.54);
        ctx.beginPath();
        ctx.moveTo(ksx, ksy);
        ctx.lineTo(ksx - ptc.vx * 0.075, ksy - ptc.vy * 0.075);
        ctx.stroke();
      } else {
        ctx.fillStyle = ptc.color;
        ctx.fillRect(ksx - ptc.size * 0.5, ksy - ptc.size * 0.5, ptc.size, ptc.size);
      }
    }
    ctx.globalAlpha = state.opacity * 1;

    ctx.restore();
    // 13. 플로팅 데미지 숫자 (적 공격 레이어보다 한 단계 아래에 그려 적 탄환 시야를 절대 가리지 않음!)
    var dmgList = state.damageTextsPool;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var di = 0; di < dmgList.length; di++) {
      var dtItem = dmgList[di];
      if (!dtItem.active) continue;
      var dsx = dtItem.x - ox;
      var dsy = dtItem.y - oy;
      if (dsx < -50 || dsx > viewW + 50 || dsy < -30 || dsy > viewH + 30) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, dtItem.alpha * 0.85);
      if (dtItem.isCrit) {
        ctx.font = '900 14px system-ui, -apple-system, sans-serif';
        ctx.strokeStyle = 'rgba(8, 11, 20, 0.9)';
        ctx.lineWidth = 2.8;
        ctx.strokeText(dtItem.text, dsx, dsy);
        ctx.fillStyle = '#FFE600';
        ctx.fillText(dtItem.text, dsx, dsy);
      } else if (dtItem.isHeal) {
        ctx.font = '800 13px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#39FF14';
        ctx.fillText(dtItem.text, dsx, dsy);
      } else {
        ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
        ctx.strokeStyle = 'rgba(8, 11, 20, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.strokeText(dtItem.text, dsx, dsy);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(dtItem.text, dsx, dsy);
      }
      ctx.restore();
    }

    // 공격이 몰려도 플레이어는 아군 광선·피해 수치보다 위, 적의 공격 예고보다 아래다.
    var hideBlink = !state.reducedEffects && player.dashTime <= 0 && player.invincibleTimer > 0 &&
      !state.overdrive && Math.floor(player.invincibleTimer * 16) % 2 === 0;
    if (hideBlink) ctx.globalAlpha = 0.7;
    drawSuit(px, py, player.facingAngle, 1, state.suit, player, state, timeSec);
    ctx.globalAlpha = 1;

    // 바깥 점선은 실제 판정 반경, 내부 빛점은 피격 중심이다.
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = player.invincibleTimer > 0 ? '#ffe586' : '#bffaffb5';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (var arc = 0; arc < 4; arc++) {
      var start = arc * tau / 4 + 0.46;
      ctx.moveTo(Math.cos(start) * Data.PLAYER_BASE.hitRadius, Math.sin(start) * Data.PLAYER_BASE.hitRadius);
      ctx.arc(0, 0, Data.PLAYER_BASE.hitRadius, start, start + 0.64);
    }
    ctx.stroke();
    disc(ctx, 0, 0, 4.2, '#061428');
    disc(ctx, 0, 0, 3, state.kit.color);
    disc(ctx, 0, 0, 1.8, 'white');
    ctx.restore();

    // 발밑 체력 게이지
    var hpRatio = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
    var hpW = 38;
    var hpY = py + 42;
    ctx.fillStyle = 'rgba(8, 11, 20, 0.85)';
    ctx.fillRect(px - hpW * 0.5 - 1, hpY - 1, hpW + 2, 5.5);
    ctx.fillStyle = hpRatio > 0.35 ? '#5fffd1' : '#FF3B30';
    ctx.fillRect(px - hpW * 0.5, hpY, hpW * hpRatio, 3.5);

    // 14. [최상단 위험 레이어] 적 폭격 경계·적 조준선/돌진 레인·보스 레이저·고대비 적 탄환!
    drawEnemyDangerForeground(state, ox, oy, timeSec);

    // 15. 사이버펑크 빗줄기 & 화면 밖 나침반 마커
    if (!state.reducedEffects && !state.chapter && !state.domainTimer) drawRain(dt);

    markerCount = 0;
    for (var mk = 0; mk < pickups.length; mk++) {
      var obj = pickups[mk];
      if (obj.active && obj.kind === 'crate') marker(obj, player, ox, oy, '#ffe482', '보급');
    }
    for (mk = 0; mk < state.beacons.length; mk++) {
      obj = state.beacons[mk];
      if (obj.active) marker(obj, player, ox, oy, '#6effff', '비콘');
    }
    for (mk = 0; mk < bosses.length; mk++) {
      obj = bosses[mk];
      if (obj.active) marker(obj, player, ox, oy, '#ff4d79', obj.isMiniBoss ? '지휘기' : '보스');
    }

    ctx.restore();
    // 16. 화면 섬광
    if (state.vfx.screenFlash && state.vfx.screenFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = state.reducedEffects ? Math.min(0.035, state.vfx.screenFlash.alpha) : Math.min(0.38, state.vfx.screenFlash.alpha);
      ctx.fillStyle = state.vfx.screenFlash.color || '#FFFFFF';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    if (state.perfectTime > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.64, state.perfectTime * 1.3);
      ctx.strokeStyle = state.kit.color;
      ctx.lineWidth = 5;
      ctx.strokeRect(0, 0, viewW, viewH);
      ctx.restore();
    }
    if (state.warp > 0 && state.execution <= 0) chapterCard(state);
    else if (state.showCutIns && state.overdrive > 0 && state.ultDuration - state.overdrive < 0.46) ultimateCard(state);
  }

  // 포인터 좌표는 논리 전장 크기가 아닌 실제 CSS 픽셀 단위다.
  function drawJoystick(joy) {
    if (joy && joy.active) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
      ctx.fillStyle = 'rgba(0, 229, 255, 0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joy.originX, joy.originY, joy.maxRadius, 0, tau);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(joy.originX, joy.originY, joy.maxRadius * 0.68, 0, tau);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = 'rgba(0, 229, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(joy.originX, joy.originY);
      ctx.lineTo(joy.knobX, joy.knobY);
      ctx.stroke();

      ctx.drawImage(cache.glows.cyan, joy.knobX - 24, joy.knobY - 24, 48, 48);
      disc(ctx, joy.knobX, joy.knobY, 15, 'rgba(0, 229, 255, 0.78)');
      disc(ctx, joy.knobX, joy.knobY, 5, '#FFFFFF');
      ctx.restore();
    }
  }

  window.IronGame.Renderer = {
    init: init,
    resize: resize,
    getViewport: getViewport,
    drawThumbnail: drawThumbnail,
    renderLobbyPreview: renderLobbyPreview,
    renderGame: renderGame
  };
})();
