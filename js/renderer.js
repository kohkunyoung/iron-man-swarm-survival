/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/renderer.js — HTML5 Canvas 2D 고성능 렌더러 (오프스크린 광원/스프라이트 캐시 기반)
 *
 * 화면 갱신 중 블러 연산을 배제하고, 초기화 시 오프스크린 캔버스에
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

  // 격납고와 야간 도시. 금속 판재, 차광 홈과 반사광까지 초기화 때 그린다.
  var Data = window.IronGame.Data;
  var tau = Math.PI * 2;
  var quietMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  // 불빛 분포를 고정해 격납고 재방문과 게임 난수 흐름을 분리한다.
  function skyline(c, mobile) {
    var w = c.width, h = c.height;
    var g = c.getContext('2d');
    var seed = mobile ? 781 : 823;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    g.fillStyle = gradient(g, 0, 0, 0, h,
      mobile ? ['#020717','#0a2947','#086786','#102844','#03081a'] : ['#020712','#0b1a33','#0e4060','#072137','#010815']);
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
    for (var layer = 0; layer < 4; layer++) {
      var x = -15;
      while (x < w) {
        var bw = Math.floor((18 + layer * 14) * (0.6 + random() * 1.65));
        var edge = Math.abs((x + bw / 2) / w - 0.5) * 2;
        var y = Math.floor((0.53 + layer * 0.1 - random() * 0.24 - edge * (mobile ? 0.27 : 0.17)) * h);
        if (mobile && edge < 0.42) y += 210;
        var top = ['#155373','#0c3451','#0b2239','#04101e'][layer];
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
          var warm = random() < 0.14;
          for (var wx = x + 4; wx < x + bw - 4; wx += 6 + layer) {
            if (random() < 0.41) continue;
            g.fillStyle = warm ? '#ffac5677' : (random() < 0.15 ? '#6edcffa0' : '#36aaff38');
            g.fillRect(wx, wy, 2 + layer, 2 + random() * 2);
          }
        }
        x += bw + 2 + random() * 8;
      }
    }
    for (var j = 0; j < 240; j++) {
      g.strokeStyle = j % 5 ? '#7be7ff0a' : '#c5f8ff18';
      var rx = random() * w, ry = random() * h;
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx - 9, ry + 38);
      g.stroke();
    }
    var dark = g.createRadialGradient(w / 2, h * 0.45, 55, w / 2, h * 0.45, Math.max(w, h) * 0.56);
    dark.addColorStop(0, 'rgba(1,6,15,0)');
    dark.addColorStop(1, mobile ? '#010817cd' : '#010610e8');
    g.fillStyle = dark;
    g.fillRect(0, 0, w, h);
    if (!mobile) {
      g.fillStyle = gradient(g, 0, 0, 0, h, ['#010714aa','#03122640','#010413b0']);
      g.fillRect(0, 0, w, h);
    }
  }

  function buildPortrait(suit) {
    var c = suit.palette;
    return bake(440, 330, function (g) {
      g.translate(0, -158);
      g.lineJoin = 'round';
      var edge = '#060c19';
      var brass = suit.id === 'interceptor';
      var bronze = brass ? '#783413' : '#38485f';
      var line = brass ? '#fff3b7' : '#eefcff';
      function plate(path, fill, border, weight) { shape(g, path, fill, border, weight); }
      function shade(x, y, u, v, stops) { return gradient(g, x, y, u, v, stops); }
      function lacquer(x, y, u, v) { return shade(x,y,u,v,[c.light,c.body,c.body,c.dark,edge]); }
      function seam(path, col, width) { plate(path, null, col, width); }

      // 목 피스톤과 이중 어깨, 흉갑의 외곽
      plate('M-48 92H48L58 126L140 168L192 320H-192L-140 168L-58 126Z', '#08101e');
      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(side, 1);
        var rim = side > 0 ? '#78f3ff' : '#ff9a6c';
        var steel = shade(35,108,55,126,['#101825','#708298','#0f1726','#465771']);
        plate('M12 129L43 95L50 102L48 129L86 143L31 177L6 168Z', steel, edge, 2);
        for (var k = 0; k < 4; k++) {
          g.save();
          g.translate(k * 5, -k * 3);
          seam('M17 145L24 148L32 124', '#040819', 3);
          g.restore();
        }
        plate('M38 140L55 109L64 115L69 128L123 142L146 173L75 170Z', lacquer(64,112,54,154), edge, 2);
        plate('M52 134L59 116L70 132L105 143L77 145Z', c.body);
        seam('M50 131L56 111L63 116L70 128L118 141', rim, 1.5);
        // 어깨 회전 관절과 긴 장갑판
        plate('M88 163L116 138L155 142L187 178L211 235L198 332H113Z', edge, '#339cca', 2);
        plate('M145 182L188 185L209 227L187 253L146 243Z', steel, edge, 3);
        plate('M117 204L167 189L180 213L155 255L161 327H99Z', lacquer(127,201,161,255), edge, 3);
        plate('M173 233L201 209L213 234L221 290L177 316L157 262Z', lacquer(198,228,162,260), edge, 3);
        plate('M97 157L116 130Q151 119 172 145L195 183L162 174L132 188Z',
          shade(110,123,143,194,[rim,c.light,c.body,c.dark,edge]), edge, 2);
        plate('M105 151L120 132L151 132L167 145L129 145Z', '#ffffff29');
        seam('M110 138L118 130Q156 119 173 145L194 182', rim, 2);
        seam('M128 182L158 166L189 175', edge, 3);
        plate('M129 182L157 168L187 177L162 175L132 189Z', shade(148,168,158,189,[line,c.trim,bronze]), edge);
        plate('M142 200L155 188L179 181L175 188L156 195L145 213Z', '#111c29', '#566673');
        seam('M154 190L173 184','#8dd4f3', 2);
        if (suit.id === 'patriot' && side === -1) {
          plate('M83 156L82 87L101 68L147 80L157 133L130 170Z', steel, edge, 4);
          plate('M87 90L103 74L141 84L149 126L105 129Z', '#0c1420', c.trim, 2);
          for (var m = 0; m < 6; m++) {
            var u = 102 + m % 3 * 16;
            var v = 97 + Math.floor(m / 3) * 16;
            disc(g, u, v, 7, '#4a5460');
            disc(g, u, v, 5, '#0a101b');
            disc(g, u, v, 2, '#ff3e2f');
          }
        }

        // 흉갑은 빛이 닿는 가장자리와 홈을 별도 도형으로 겹친다.
        plate('M-1 172L36 153L70 137L115 146L144 178L124 237L56 276L0 294Z',
          shade(69,139,94,264,[c.light,c.body,c.dark,'#110c1a']), edge, 3);
        plate('M0 175L31 162L61 141L108 146L119 155L85 159L32 182L0 185Z',
          shade(42,145,45,187,[c.light,c.body,c.dark]), edge, 2);
        plate('M0 175L15 167L37 152L56 139L65 140L37 164L0 181Z', steel, edge);
        plate('M18 188L64 165L119 155L137 176L113 210L44 231Z',
          shade(65,163,89,228,[c.light,c.body,c.body,c.dark]), edge, 1.5);
        plate('M19 188L65 165L119 155L127 165L71 173Z', '#ffffff22');
        plate('M20 184L64 163L118 154L63 168Z', '#ffedca99');
        plate('M116 165L133 177L113 207L88 216Z', '#24092555');
        seam('M50 230L116 209L138 180', '#fae4cc66', 1.5);
        plate('M37 239L107 222L79 250L24 265Z', edge, '#ffffff36');
        plate('M53 241L102 226L86 241L44 252Z', shade(55,229,92,248,[bronze,c.trim,line,bronze]));
        plate('M20 271L99 245L125 219L105 277L51 306H8Z', lacquer(73,252,91,287), edge, 2);
        seam('M28 274L99 249L118 229', '#ffdfbd70', 2);
        plate('M0 190L28 183L46 199L42 236L19 257L0 260Z', lacquer(20,184,45,254), edge, 2);
        seam('M19 199L61 181L85 177', '#3008179e', 2);
        seam('M18 200L60 183L86 178', '#fff2de80');
        if (suit.id === 'centurion') {
          plate('M66 142L113 145L143 176L121 224L85 246L120 192L121 163Z', shade(95,142,129,225,[line,c.trim,'#5f6d80',line]),edge,2);
        }
        g.restore();
      }
      // 아크 리액터의 다중 티타늄 링
      disc(g, 0, 218, 35, edge);
      disc(g, 0, 218, 33, shade(0,183,0,251,['#eff8ff','#41576b','#111627','#b2dfef']));
      disc(g, 0, 218, 30, '#01192a');
      for (var n = 0; n < 24; n++) {
        g.save();
        g.translate(0,218);
        g.rotate(n * tau / 24);
        g.fillStyle = n % 3 ? '#85eaff' : '#f8feff';
        g.fillRect(-2,-28,4,5);
        g.restore();
      }
      disc(g, 0,218,22,'#09dfff');
      disc(g, 0,218,19,'#efffff');
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.cyan,-67,151,134,134);
      g.globalCompositeOperation = 'source-over';

      // 헬멧 외장과 금속 마스크
      var mask = shade(-50,10,54,104,[bronze,c.trim,line,c.trim,bronze]);
      var chin = shade(0,77,0,141,[c.trim,line,c.trim,bronze]);
      plate('M-52 78L-56 40Q-51 0 0 0Q51 0 56 40L52 78L42 115L24 140L0 144L-24 140L-42 115Z',
        shade(-50,24,58,36,[c.dark,c.body,c.light,c.body,c.dark]),edge,2);
      plate('M-48 39L-33 17L-14 23L-10 47H10L14 23L33 17L48 39L42 74L33 94L29 115L17 130H-17L-29 115L-33 94L-42 74Z', mask,edge,1.7);
      plate('M-35 86L-11 78H11L35 86L29 115L19 129H-19L-29 115Z', chin);
      plate('M-25 114L-18 125H18L25 114L18 132H-18Z', '#181624');
      plate('M-16 123H16L23 117L19 130H-19L-23 117Z', shade(0,121,0,131,[line,c.trim,bronze]));
      for (var h = -1; h <= 1; h += 2) {
        g.save();
        g.scale(h,1);
        var glint = h > 0 ? '#71eaff' : '#ffd3a7';
        plate('M46 57L56 46L61 54L59 85L48 96L43 75Z', steel,edge,1.4);
        plate('M49 67L57 55L57 80L50 88Z', c.body,edge);
        plate('M41 53L50 39L54 53L49 85L41 111L23 137L29 115L36 96Z',
          shade(38,49,53,97,[c.light,c.dark,c.body,edge]), edge,1.2);
        plate('M0 7L16 9L23 15L18 37L14 42L12 33L10 47H0Z',shade(0,6,0,47,[c.light,c.body,c.dark]));
        plate('M0 5L16 7L27 13L33 17L16 21L13 40L11 20Z', '#160e2644');
        seam('M0 1Q46 1 55 37L57 49L61 55L59 83L50 95L42 115',glint,1.5);
        seam('M0 5L15 7L22 12L32 16L46 33', '#ffede483',1.2);
        plate('M14 23L32 18L45 39L38 64L33 39L16 32L10 47Z',shade(18,23,48,56,[line,c.trim,bronze]));
        plate('M0 48L10 48L16 25L14 51L39 60L39 64L0 67Z', '#fffbdd28');
        seam('M0 48L11 48L15 23L32 18L43 35',line,1.2);
        plate('M0 65L24 60L41 62L45 71L23 77L6 75L0 80Z', '#411c1638');
        plate('M42 68L41 83L34 93L29 114L24 105L27 93L13 79Z',
          shade(19,79,37,110,[bronze,c.trim,bronze,edge]));
        plate('M15 80L24 88L20 100L24 109L19 106L10 83Z','#30120f42');
        plate('M11 80L17 87L15 101L22 109L9 104L0 104V87Z','#fffbda33');
        plate('M17 137L28 116L30 97L43 82L46 99L39 115L25 135Z',lacquer(28,94,44,118), edge,1);
        plate('M31 100L43 85L33 108L26 121Z', c.light);
        seam('M0 111L18 111L24 116L28 114', '#251929',3.4);
        seam('M0 109L19 109L24 114', line,1);
        seam('M0 115L16 115L21 118', bronze,1.5);
        seam('M0 134L19 134L29 125', '#ffe49e80',1.5);
        // 눈의 바이저 아래는 어둡게 밀어내고 눈가에만 시안 반사
        plate('M4 73L41 61L41 71L34 79L13 81Z', '#061323');
        plate('M8 73L39 65L37 71L32 75L14 78Z', '#11cfff');
        g.globalCompositeOperation = 'lighter';
        g.drawImage(cache.glows.cyan, -3,53,59,38);
        g.globalCompositeOperation = 'source-over';
        plate('M9 73L38 66L36 71L30 74L15 77Z', '#faffff');
        seam('M8 72L39 63L41 61', '#251d22',1.4);
        seam('M16 82L34 80L39 76', '#fffac9aa',1);
        g.restore();
      }
    }, 3);
  }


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

    // 젖은 차선과 빗물에 끊어져 비치는 네온
    for (var lane = 0; lane < 2; lane++) {
      var ax = lane ? 340 : 172;
      var glow = lane ? '255,95,44' : '0,181,255';
      g.fillStyle = gradient(g,ax-56,0,ax+56,0,[
        'rgba('+glow+',0)', 'rgba('+glow+',0.11)', 'rgba('+glow+',0)'
      ]);
      g.fillRect(ax-56,0,112,size);
      g.fillStyle = 'rgba('+glow+',0.21)';
      g.fillRect(ax,0,1.5,size);
      for (var band = 0; band < 90; band++) {
        g.fillStyle = 'rgba('+glow+','+(0.03 + (band%7)*0.012)+')';
        g.fillRect(ax-27+band*19%36,band*111%size,6+band*7%36,0.5+band%2);
      }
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

    var metalDark = isFlash ? '#FFFFFF' : '#0c1428';
    var metalMid = isFlash ? '#FFFFFF' : gradient(g,mid-8,mid-8,mid+8,mid+8,['#8da4bf','#3f516e','#1d2439','#5b7993']);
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

      shape(g,'M-11 -10L1 -12L12 -3L1 -8L-9 -6ZM-11 10L1 12L12 3L1 8L-9 6Z',metalLight);
      shape(g,'M-13 -9L-9 -8L-6 -3L-10 -4ZM-13 9L-9 8L-6 3L-10 4Z',redCore);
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

    if (!isFlash) {
      g.drawImage(type === 'turret' ? cache.glows.magenta : cache.glows.red,-6,-10,22,20);
      disc(g,type === 'spider' ? 5 : -1,0,1.4,'#ffe3d7');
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
    buildHangar();
    cacheArmor();
    cacheBattlefield();
    initRain();
    return getViewport();
  }

  function resize() {
    if (!canvas) {
      return getViewport();
    }
    var parent = canvas.parentElement || document.body;
    var rect = parent.getBoundingClientRect();
    viewW = Math.max(1, Math.round(rect.width || window.innerWidth));
    viewH = Math.max(1, Math.round(rect.height || window.innerHeight));
    var limit = Math.sqrt(Data.CONFIG.pixelBudget / (viewW * viewH));
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, limit));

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
  function drawScrollingCity(camX, camY, layer) {
    var tile = layer || cache.cityTile;
    if (!tile) {
      ctx.fillStyle = '#080B14';
      ctx.fillRect(0, 0, viewW, viewH);
      return;
    }
    var size = tile.width;
    var startX = -(((Math.round(camX) % size) + size) % size);
    var startY = -(((Math.round(camY) % size) + size) % size);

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

  // 전투용 슈트. 머리가 화면 위를 향하는 자세를 기준으로 구워 놓는다.
  function flightArmor(c, ghost) {
    return bake(48, 52, function (g) {
      g.lineJoin = 'round';
      var ink = '#060d1e';
      var red = gradient(g, -15,-10,14,10,[c.light,c.body,c.dark,c.body,c.light]);
      var gold = gradient(g,-6,-4,6,4,[c.trim,c.shine,c.trim]);
      for (var i = -1; i <= 1; i += 2) {
        g.save();
        g.scale(i,1);
        shape(g,'M1 3L8 4L9 19L4 19Z',red,ink,1.5);
        shape(g,'M2 7L7 6L8 12L4 11Z',gold);
        shape(g,'M3 13L9 12L8 18L4 18Z',c.body,ink,0.7);
        shape(g,'M6 -9L13 -8L16 1L21 9L15 13L8 6Z',red,ink,1.4);
        shape(g,'M11 -3L14 -2L16 2L13 4Z',gold);
        shape(g,'M9 -9L14 -8L16 -2L10 -3Z',c.light,ink,0.7);
        shape(g,'M13 6L17 2L21 10L16 12Z',c.body,c.trim,0.85);
        disc(g,18,10,2.2,'#27eaff');
        disc(g,18,10,1.25,'#fff');
        g.fillStyle = '#a6ffff';
        g.fillRect(4,18,4,1.8);
        g.restore();
      }
      shape(g,'M-11 -7L-4 -11H4L11 -7L7 5L0 9L-7 5Z',red,ink,1.4);
      shape(g,'M-10 -6L0 -3L10 -6L6 1L0 4L-6 1Z',c.body,c.trim,1);
      shape(g,'M-7 -17L-4 -21H4L7 -17L6 -9L3 -6H-3L-6 -9Z',c.body,ink,1.2);
      shape(g,'M-5 -17L-2 -18L-1 -15H1L2 -18L5 -17L4 -11L2 -8H-2L-4 -11Z',gold);
      shape(g,'M-5 -14L0 -13L5 -14L4 -11H-4Z',ink);
      shape(g,'M-4 -13L-1 -12M1 -12L4 -13',null,'#a6ffff',1.4);
      disc(g,0,0,4.2,ink);
      disc(g,0,0,3.5,'#00eaff');
      disc(g,0,0,2.2,'white');
      if (ghost) {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#45ecff';
        g.fillRect(-24,-26,48,52);
      }
    },3);
  }

  // 보스의 장갑과 코어는 단계별로 사전 합성한다.
  function bossHull(id, phase) {
    return bake(132,132,function (g) {
      var tip = phase === 2 ? '#ff277c' : '#ff4039';
      var dark = '#070b1a';
      var steel = gradient(g,-32,-29,30,32,['#b1d1eb','#3c4b65','#11172a','#5b748a','#1d2133']);
      g.lineJoin = 'round';
      drawPolygon(g,0,0,43,id === 'sentinel' ? 8 : 6,0);
      g.fillStyle = steel;
      g.fill();
      g.strokeStyle = dark;
      g.lineWidth = 3;
      g.stroke();
      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(1,side);
        if (id === 'sentinel') {
          shape(g,'M-36 -8L-50 -30L-39 -52L17 -45L43 -33L16 -21Z',steel,dark,2);
          shape(g,'M-42 -38L-37 -47L8 -42L37 -34L-13 -37Z',tip);
          shape(g,'M-38 -38L-32 -32L25 -32L7 -28L-32 -28Z',dark);
        } else if (id === 'commander') {
          shape(g,'M-18 -20L-26 -41L4 -46L54 -26L16 -23L5 -17Z',steel,dark,2);
          shape(g,'M-6 -33L5 -43L52 -27L16 -29Z',tip);
        } else {
          shape(g,'M-32 -32L19 -36L37 -25L37 -18H-33Z',steel,dark,2);
          shape(g,'M12 -32L35 -28V-21H12Z',tip);
        }
        shape(g,'M-30 -6L-24 -24L-8 -33L22 -27L31 -18L18 -6Z',steel,dark,2);
        shape(g,'M-22 -22L-9 -31L15 -26L-11 -25Z','#b3c8db');
        shape(g,'M-28 -12L-18 -23L5 -26L-9 -18Z',dark);
        shape(g,'M-35 -9L-40 -17L-23 -15L-15 -7Z',tip,dark,1.6);
        shape(g,'M9 -19L20 -27L37 -19L46 -5L38 0L16 1Z',steel,dark,2);
        shape(g,'M20 -18L35 -13L40 -2L20 0Z',dark);
        shape(g,'M22 -16L32 -12L37 -3L30 -4Z',tip);
        shape(g,'M30 -12L35 -5L32 -6Z','#fffee0');
        g.restore();
      }
      disc(g,-3,0,21,dark);
      for (var k=0;k<12;k++) {
        g.save();
        g.translate(-3,0);
        g.rotate(k*tau/12);
        g.fillStyle = k%3 ? '#85aec4' : tip;
        g.fillRect(-3,-20,6,4);
        g.restore();
      }
      disc(g,-3,0,14,tip);
      disc(g,-3,0,11,'#421329');
      g.drawImage(phase===2?cache.glows.magenta:cache.glows.red,-24,-21,42,42);
      disc(g,-3,0,7,tip);
      disc(g,-3,0,4.6,'white');
    },2);
  }

  function cacheArmor() {
    cache.bosses = {};
    Object.keys(Data.BOSSES).forEach(function (id) {
      cache.bosses[id] = [bossHull(id,1),id === 'sentinel' ? bossHull(id,2) : null];
    });
    cache.armor = {};
    Object.keys(Data.SUITS).forEach(function (id) {
      cache.armor[id] = flightArmor(Data.SUITS[id].palette);
    });
    cache.ghost = flightArmor(Data.SUITS[Data.DEFAULT_SUIT].palette, true);
    cache.plume = bake(15,42,function (g) {
      g.drawImage(cache.glows.cyan,-7,-20,14,36);
      shape(g,'M-4 -21H4L0 21Z',gradient(g,0,-20,0,21,['#fff','#19faff','#038dff00']));
      shape(g,'M-2 -21H2L0 3Z','#fff');
    },2);
    cache.shell = bake(70,70,function (g) {
      for (var i = -1; i <= 1; i+=2) {
        g.save();
        g.scale(i,1);
        shape(g,'M7 -12L14 -20L26 -14L29 -4L26 7L30 14L22 24L12 20L7 28L1 25L3 -6Z',
          gradient(g,4,-22,29,14,['#ff865a','#da1c26','#4e071c','#c52b20']),'#180b10',2);
        shape(g,'M9 -12L16 -18L25 -12L26 -6L18 -2Z','#aa1221','#ffd05a',2);
        shape(g,'M15 5L25 2L29 13L24 20L15 19Z','#ffb331','#480e1a',2);
        shape(g,'M3 11L11 12L10 22L4 24Z','#e8462f','#fdbc51');
        disc(g,22,13,4,'#38f3ff');
        disc(g,22,13,2.2,'white');
        g.restore();
      }
    },2);
    cache.pods = [null];
    cache.satellites = [null];
    for (var rank = 1; rank <= 2; rank++) {
      var trim = rank === 2 ? '#ffcf52' : '#9eb5d0';
      cache.pods.push(bake(18,22,function (g) {
        shape(g,'M-7 -6L-4 -9H5L7 -6V8L-6 7Z','#1d2d45',trim,1.6);
        for (var j = 0; j < 6; j++) {
          disc(g,j%2*6-3,Math.floor(j/2)*5-5,1.8,rank === 2 ? '#ffea61' : '#ff4a38');
        }
      },3));
      cache.satellites.push(bake(34,28,function (g) {
        g.drawImage(cache.glows.cyan,-14,-14,28,28);
        shape(g,'M-15 -4H15L12 5H-12Z','#1b5384',trim);
        shape(g,'M0 -10L6 -4L4 7L0 11L-5 7L-6 -4Z','#274364',trim,2);
        disc(g,0,0,3.5,'#ceffff');
      },2));
    }
    cache.aura = bake(300,300,function (g) {
      var a = g.createRadialGradient(0,0,30,0,0,150);
      a.addColorStop(0,'#ffbd3c04');
      a.addColorStop(0.78,'#ffbd3c1c');
      a.addColorStop(1,'#e8403045');
      disc(g,0,0,150,a);
    });
  }

  function drawSuit(x, y, angle, scale, id, p, time) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle + Math.PI * 0.5);
    ctx.scale(scale * (1 - (p ? Math.abs(p.bankAmount) * 0.14 : 0)),scale);
    var boost = p && p.dashTime > 0;
    var length = (boost ? 63 : p && (p.vx || p.vy) ? 36 : 21) + Math.sin(time * 45) * 4;
    ctx.drawImage(cache.glows.cyan,-27,-27,54,54);
    ctx.drawImage(cache.plume,-13,18,15,length);
    ctx.drawImage(cache.plume,-2,18,15,length);
    if (p && p.hasHulkbuster) {
      var w = 70 + 68 * p.docking / Data.IMPACT.dockSec;
      ctx.drawImage(cache.shell,-w/2,-w/2,w,w);
    }
    ctx.drawImage(cache.armor[id],-24,-26,48,52);
    if (p && p.pods) {
      ctx.drawImage(cache.pods[p.pods],-23,-17,15,18);
      ctx.drawImage(cache.pods[p.pods],8,-17,15,18);
    }
    if (p && p.fireFlashTimer > 0) {
      ctx.drawImage(cache.glows.cyan,-28,0,20,20);
      ctx.drawImage(cache.glows.cyan,8,0,20,20);
    }
    ctx.restore();
    if (p && p.satellite) {
      var orbit = time * 2.4;
      ctx.save();
      ctx.translate(x + Math.cos(orbit) * 47, y + Math.sin(orbit) * 37);
      ctx.rotate(orbit);
      ctx.drawImage(cache.satellites[p.satellite],-14,-11,28,22);
      ctx.restore();
    }
  }

  function cacheBattlefield() {
    var size = Data.CONFIG.tileSize;
    cache.roofs = makeOffscreen(size,size);
    var g = cache.roofs.getContext('2d');
    function roof(x, y, w, h, warm) {
      var c = warm ? '#ffbc59' : '#46defb';
      g.save();
      g.translate(x,y);
      g.globalAlpha = 0.55;
      shape(g,'M0 0H' + w + 'V' + h + 'L' + (w-22) + ' ' + (h+28) + 'H-14V23Z','#020918');
      for (var j = 1; j < 6; j++) {
        g.fillStyle = '#112941';
        g.fillRect(-j * 3,h + j * 4,w,3);
        g.fillStyle = warm ? '#ce74336c' : '#26c1eb61';
        for (var k = 2; k < w - 6; k += 9) {
          if ((k + j) % 4) g.fillRect(k-j*3,h+4*j,5,1.5);
        }
      }
      g.fillStyle = gradient(g,0,0,w,h,['#152943','#081226','#152036']);
      g.fillRect(0,0,w,h);
      g.strokeStyle = '#2d4761';
      g.strokeRect(3,3,w-6,h-6);
      g.fillStyle = '#060f20';
      g.fillRect(10,14,w-20,20);
      g.fillRect(w-32,h-48,20,35);
      g.strokeStyle = '#40516a';
      for (var m = 0; m < 7; m++) {
        g.beginPath();
        g.moveTo(w-30,h-46+m*5);
        g.lineTo(w-14,h-46+m*5);
        g.stroke();
      }
      g.strokeStyle = c;
      g.globalAlpha = 0.32;
      g.strokeRect(10,14,w-20,20);
      g.fillStyle = c;
      for (var v = 0; v < w-32; v+=8) g.fillRect(v+15,18,4,5+v%8);
      g.fillRect(0,2,2,h*0.46);
      g.fillRect(0,0,w*0.52,2);
      g.drawImage(warm ? cache.glows.gold : cache.glows.cyan,-32,-16,w+64,70);
      g.globalAlpha = 0.54;
      g.drawImage(cache.glows.red,w-9,h-9,16,16);
      g.strokeStyle = '#4a769760';
      g.strokeRect(9,h-42,34,32);
      if (warm) {
        disc(g,26,h-26,12,'#050b1c');
        g.stroke();
        g.translate(0,h-33);
        shape(g,'M21 0V14M31 0V14M21 7H31',null,'#8bafce',2);
      } else {
        for (var line = 0; line < 6; line++) {
          g.fillStyle = '#355374';
          g.fillRect(13,h-38 + line * 4,26,2);
        }
      }
      g.restore();
    }
    roof(30,32,108,146,false);
    roof(375,72,103,118,true);
    roof(50,334,85,127,true);
    roof(372,319,115,140,false);

    cache.cone = bake(235,780,function (g) {
      shape(g,'M0 380L-116 -390H116Z',gradient(g,0,380,0,-380,['#a5f5ff52','#44bfff23','#78bbff00']));
      g.drawImage(cache.glows.cyan,-10,370,20,20);
    });
    cache.crater = bake(150,150,function (g) {
      var grad = g.createRadialGradient(0,0,1,0,0,73);
      grad.addColorStop(0,'#010208f0');
      grad.addColorStop(0.54,'#000103d0');
      grad.addColorStop(1,'#02050900');
      disc(g,0,0,74,grad);
      for (var i = 0; i < 45; i++) {
        g.rotate(2.4);
        g.fillStyle = '#01030aaf';
        g.fillRect(12,-2,16+i*43%41,1+i%4);
        if (i % 4 === 0) {
          g.fillStyle = '#fd7f314a';
          g.fillRect(18+i%29,-1,1+i%7,1.3);
        }
      }
    });
    cache.cell = bake(60,66,function (g) {
      g.drawImage(cache.glows.red,-30,-30,60,60);
      shape(g,'M-13 -14L-8 -18H8L13 -14V14L8 18H-8L-13 14Z','#440f1b','#fa6e54',1.5);
      g.fillStyle = gradient(g,-11,0,11,0,['#840a11','#ff3323','#ff9365','#c40518']);
      g.fillRect(-11,-12,22,23);
      g.fillStyle = '#160f19';
      g.fillRect(-14,-13,28,4);
      g.fillRect(-14,9,28,4);
      shape(g,'M0 -7L8 6H-8Z','#30010a','#fff69c',1.4);
      g.fillStyle = '#fffad6';
      g.fillRect(-1,-3,2,4);
      g.fillRect(-1,2,2,2);
    },2);
    cache.beacon = bake(74,96,function (g) {
      g.drawImage(cache.glows.cyan,-37,-27,74,74);
      shape(g,'M-19 6L0 -6L19 6V12L0 22L-19 12Z','#05233b','#76f5ff',2);
      shape(g,'M-20 -46H20L7 9H-7Z',gradient(g,0,-46,0,10,['#15dfff00','#47f8ffa6']));
      shape(g,'M0 -35L11 -28V-15L0 -8L-11 -15V-28Z','#002b43','#4defff',2);
      shape(g,'M-6 -25H6L0 -15Z','#fff');
    },2);
    cache.warning = bake(128,128,function (g) {
      disc(g,0,0,60,'#ff126225');
      g.strokeStyle = '#ff568e';
      g.lineWidth = 2;
      g.setLineDash([10,5]);
      g.stroke();
      shape(g,'M-14 0H14M0 -14V14',null,'#ffa5c5',2);
    });
  }

  function drawField(state, ox, oy) {
    var i, x, y;
    for (i = 0; i < state.decals.length; i++) {
      var m = state.decals[i];
      if (!m.active) continue;
      ctx.save();
      ctx.translate(m.x - ox,m.y - oy);
      ctx.rotate(m.angle);
      ctx.globalAlpha = Math.min(1, m.life / Data.IMPACT.craterSec * 1.6);
      ctx.drawImage(cache.crater,-m.radius,-m.radius,m.radius*2,m.radius*2);
      ctx.restore();
    }
    drawScrollingCity(ox * Data.SCENE.parallax, oy * Data.SCENE.parallax, cache.roofs);
    var cfg = Data.FIELD.beacon;
    for (i = 0; i < state.beacons.length; i++) {
      var b = state.beacons[i];
      if (!b.active) continue;
      x = b.x - ox;
      y = b.y - oy;
      var progress = Math.min(1,b.progress / cfg.holdSec);
      ctx.save();
      disc(ctx,x,y,cfg.radius,'#00faff12');
      ctx.strokeStyle = '#38f5ff88';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.drawImage(cache.beacon,x-37,y-48,74,96);
      ctx.strokeStyle = '#9effff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x,y,cfg.radius,-Math.PI/2,progress*tau-Math.PI/2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui';
      ctx.fillStyle = '#052139e6';
      ctx.fillRect(x-42,y+cfg.radius-27,84,19);
      ctx.fillStyle = '#8efbff';
      ctx.fillText(progress ? '해킹 ' + Math.floor(progress*100) + '%' : '해킹 비콘', x,y+cfg.radius-14);
      ctx.restore();
    }
    for (i = 0; i < state.cells.length; i++) {
      var c = state.cells[i];
      if (!c.active) continue;
      x = c.x-ox;
      y = c.y-oy;
      ctx.drawImage(cache.cell,x-30,y-33,60,66);
      if (c.fuse > 0) ctx.drawImage(cache.glows.gold,x-24,y-24,48,48);
    }
    for (i = 0; i < state.zones.length; i++) {
      var z = state.zones[i];
      if (!z.active) continue;
      x = z.x-ox;
      y = z.y-oy;
      var radius = z.radius * 64 / 60;
      ctx.drawImage(cache.warning,x-radius,y-radius,radius*2,radius*2);
      var fill = 1 - z.remaining / z.duration;
      disc(ctx,x,y,z.radius*fill,'#ff13645c');
      ctx.strokeStyle = '#ff77a6';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function searchlights(time) {
    for (var i = -1; i <= 1; i += 2) {
      ctx.save();
      ctx.translate(viewW * (0.5 + 0.54 * i),viewH * (0.76 + i * 0.18));
      ctx.rotate(-i * (0.43 + Math.sin(time*0.47+i) * 0.32));
      ctx.globalAlpha = 0.48;
      ctx.drawImage(cache.cone,-117,-765,235,780);
      ctx.restore();
    }
  }

  function buildHangar() {
    var panorama = document.getElementById('panorama');
    skyline(panorama, false);
    cache.sky = makeOffscreen(780, 1520);
    skyline(cache.sky, true);
    cache.portraits = {};
    Object.keys(Data.SUITS).forEach(function (id) {
      cache.portraits[id] = buildPortrait(Data.SUITS[id]);
    });
    cache.halo = bake(390, 390, function (g) {
      g.strokeStyle = '#45caff70';
      for (var i = 0; i < 120; i++) {
        g.rotate(tau / 120);
        g.fillStyle = i % 5 ? '#69dcff80' : '#8bfaff';
        g.fillRect(154, -0.7, i % 5 ? 5 : 11, 1.4);
        if (i % 15 === 0) {
          g.beginPath();
          g.arc(0,0,171,0.05,0.69);
          g.stroke();
          g.beginPath();
          g.arc(0,0,145,0.27,0.7);
          g.lineWidth = 2;
          g.stroke();
          g.lineWidth = 0.8;
        }
      }
      g.beginPath();
      g.arc(0,0,130,0,tau);
      g.stroke();
    },2);
  }

  function renderLobbyPreview(timeSec, dt, suitId) {
    if (!ctx) return;
    var t = quietMotion ? 0 : timeSec;
    var w = viewW, h = viewH;
    var scale = Math.min(h * 0.00137, w / 310);
    var x = w * 0.5;
    var y = h * 0.261 + Math.sin(t * 1.7) * 2.5;
    var coreY = y + 218 * scale;
    ctx.drawImage(cache.sky, 0, 0, w, h);
    ctx.save();
    ctx.translate(x, y + 118 * scale);
    ctx.rotate(t * 0.07);
    var diameter = Math.min(w * 0.94, h * 0.414);
    ctx.drawImage(cache.halo,-diameter/2,-diameter/2,diameter,diameter);
    ctx.restore();
    drawRain(quietMotion ? 0 : dt * 0.42);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale,scale);
    ctx.drawImage(cache.portraits[suitId || Data.DEFAULT_SUIT], -220, -7, 440, 330);
    ctx.restore();

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + Math.sin(t * 3) * 0.14;
    ctx.drawImage(cache.glows.cyan, x - w * 0.38, coreY - 4, w * 0.76, 8);
    ctx.drawImage(cache.glows.cyan, x - 54, coreY - 54, 108, 108);
    for (var k = 0; k < 44; k++) {
      var prog = (k / 44 + t * (0.08 + k % 4 * 0.025)) % 1;
      var ex = x + (k % 2 ? 1 : -1) * (w * (0.16 + k * 0.213 % 0.37) + Math.sin(k + t) * 9);
      var ey = (0.715 - prog * 0.42) * h;
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.88;
      ctx.drawImage(k % 5 ? cache.glows.gold : cache.glows.cyan, ex, ey, 2 + k % 3, 4 + k % 8);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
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
      ctx.fillRect(0, -boss.radius, boss.def.dashSpeed * boss.def.dashDuration, boss.radius * 2);
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(0, -boss.radius, boss.def.dashSpeed * boss.def.dashDuration, boss.radius * 2);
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
        ctx.fillRect(0, -boss.laserWidth / 2, boss.laserLength, boss.laserWidth);
        ctx.strokeStyle = 'rgba(255, 42, 133, ' + (0.55 + pulseAlpha) + ')';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(boss.laserLength, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 실제 발사 중인 센티널 레이저 빔
    if (boss.laserActive && boss.laserAngles) {
      for (var fi = 0; fi < boss.laserAngles.length; fi++) {
        var fa = boss.laserAngles[fi];
        var len = boss.laserLength;
        var bw = boss.laserWidth;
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
    ctx.drawImage(cache.bosses[boss.id][boss.phase - 1], -r*1.5, -r*1.5, r*3, r*3);
    if (isFlash || boss.telegraphType === 'laser') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = isFlash ? 0.82 : 0.58 + Math.sin(timeSec * 24) * 0.28;
      ctx.drawImage(cache.glows.magenta, -r, -r, r * 2, r * 2);
    }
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

  // 화면 가장자리의 마커가 버튼, HUD, 다른 거리 표시를 가리지 않도록 보정한다.
  var markerCount = 0;
  var markerX = [], markerY = [];

  function marker(obj, p, ox, oy, color, label) {
    var sx = obj.x - ox, sy = obj.y - oy;
    if (sx >= 0 && sx <= viewW && sy >= 0 && sy <= viewH) return;
    var dx = obj.x - p.x, dy = obj.y - p.y;
    var angle = Math.atan2(dy,dx);
    var cx = p.x-ox, cy = p.y-oy;
    var minY = Math.min(viewH * 0.29, 159);
    var maxY = viewH - Math.max(viewW * 0.30, 88);
    var factor = Math.min(
      dx ? (dx > 0 ? viewW-35-cx : 35-cx) / dx : Infinity,
      dy ? (dy > 0 ? maxY-cy : minY-cy) / dy : Infinity
    );
    var x = cx + dx * factor;
    var y = cy + dy * factor;
    for (var i = 0; i < markerCount; i++) {
      if (Math.abs(markerX[i]-x) < 64 && Math.abs(markerY[i]-y) < 40) {
        y = Math.max(minY, Math.min(maxY, markerY[i] + (y > viewH / 2 ? -42 : 42)));
      }
    }
    markerX[markerCount] = x;
    markerY[markerCount++] = y;
    var meters = Math.round(Math.sqrt(dx*dx+dy*dy) / Data.SCENE.pixelsPerMeter);
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle = '#020b16df';
    ctx.fillRect(-30,9,60,16);
    ctx.font = 'bold 10px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label + ' ' + meters + 'm',0,17,59);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(10,0);
    ctx.lineTo(-6,-6);
    ctx.lineTo(-3,0);
    ctx.lineTo(-6,6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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
    drawField(state, ox, oy);
    searchlights(timeSec);

    var player = state.player;
    var px = player.x - ox;
    var py = player.y - oy;

    // 2. 자석 범위 미세 홀로그램 가이드 & 헐크버스터 오버드라이브 아우라
    if (player.hasHulkbuster) {
      var ar = player.hulkbusterAuraRadius || 130;
      ctx.save();
      ctx.translate(px, py);
      ctx.drawImage(cache.aura, -ar, -ar, ar * 2, ar * 2);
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
      if (!pt.active) continue;
      ctx.save();
      ctx.translate(pt.x - ox, pt.y - oy);
      ctx.rotate(pt.angle + Math.PI / 2);
      ctx.globalAlpha = pt.alpha;
      ctx.drawImage(cache.ghost, -24, -26, 48, 52);
      ctx.restore();
    }

    // 대시 후에는 본체를 유지하고 일반 피격 때만 점멸
    var hideBlink = player.dashTime <= 0 && player.invincibleTimer > 0 && Math.floor(player.invincibleTimer * 26) % 2 === 0;
    if (hideBlink) ctx.globalAlpha = 0.52;
    drawSuit(px, py, player.facingAngle, 1, state.suit.id, player, timeSec);
    ctx.globalAlpha = 1;
    for (var dii = 0; dii < state.drones.length; dii++) {
      var drone = state.drones[dii];
      if (drone.active) drawSuit(drone.x - ox, drone.y - oy, drone.angle, 0.68, Data.DEFAULT_SUIT, null, timeSec);
    }

    // 아이언맨 발밑 소형 전술 HP 바 (시선 분산 방지)
    var hpRatio = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
    var hpW = 38;
    var hpY = py + (player.hasHulkbuster ? 37 : 29);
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
      if (!bolt.active || bolt.pointCount < 2) {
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
      ctx.moveTo(bolt.points[0] - ox, bolt.points[1] - oy);
      for (var bp = 2; bp < bolt.pointCount * 2; bp += 2) {
        ctx.lineTo(bolt.points[bp] - ox, bolt.points[bp + 1] - oy);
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
      if (ptc.spark) {
        ctx.strokeStyle = ptc.color;
        ctx.lineWidth = Math.max(1, ptc.size * 0.52);
        ctx.beginPath();
        ctx.moveTo(ksx, ksy);
        ctx.lineTo(ksx - ptc.vx * 0.072, ksy - ptc.vy * 0.072);
        ctx.stroke();
      } else {
        ctx.fillStyle = ptc.color;
        ctx.fillRect(ksx - ptc.size * 0.5, ksy - ptc.size * 0.5, ptc.size, ptc.size);
      }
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
    if (!quietMotion) drawRain(dt);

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
      if (obj.active) marker(obj, player, ox, oy, '#ff649c', obj.isMiniBoss ? '지휘기' : '보스');
    }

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
