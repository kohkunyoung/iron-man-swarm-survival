/**
 * IRON MAN: SWARM SURVIVAL (아이언맨: 스웜 서바이벌)
 * js/renderer.js — v3.0 HTML5 Canvas 2D 고성능 렌더러
 *
 * [v3.0 주요 렌더링 업그레이드]
 * 1. 캐릭터 아키타입 분리: 아이언맨 슈트 3종 + 원피스 키자루(정의 코트·선글라스·팔척경·천총운검)
 *    + 주술회전 고죠 사토루(은백발·육안·무하한 왜곡 링·창/혁/허식 자·영역전개 무량공처)
 * 2. 적 공격 시인성 완벽 분리: 적 탄환(검은 대비 외곽선 + 가시 마름모 코어), 폭격 장판 타이머 링,
 *    돌진 화살표 레인(>>>), 발사 임박(!) 섬광을 모든 아군 이펙트·데미지 숫자 위의 최상단 위험 레이어에 렌더링
 * 3. 공격 애니메이션 고도화: 리본 트레일 투사체, 나선 플라즈마 파동 유니빔, 초승달 검기 배리어,
 *    분기 번개 & 궤도 포털, 다층 보스 외장 실드 링 시각화 (오프스크린 캐시 기반 모바일 60fps 유지)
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
    cityTile: null,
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
    for (var layer = 0; layer < 4; layer++) {
      var x = -15;
      while (x < w) {
        var bw = Math.floor((18 + layer * 14) * (0.6 + random() * 1.65));
        var edge = Math.abs((x + bw / 2) / w - 0.5) * 2;
        var y = Math.floor((0.53 + layer * 0.1 - random() * 0.24 - edge * (mobile ? 0.27 : 0.17)) * h);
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
  function buildIronManPortrait(suit) {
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
      function lacquer(x, y, u, v) { return shade(x, y, u, v, [c.light, c.body, c.body, c.dark, edge]); }
      function seam(path, col, width) { plate(path, null, col, width); }

      plate('M-48 92H48L58 126L140 168L192 320H-192L-140 168L-58 126Z', '#08101e');
      for (var side = -1; side <= 1; side += 2) {
        g.save();
        g.scale(side, 1);
        var rim = side > 0 ? '#78f3ff' : '#ff9a6c';
        var steel = shade(35, 108, 55, 126, ['#101825', '#708298', '#0f1726', '#465771']);
        plate('M12 129L43 95L50 102L48 129L86 143L31 177L6 168Z', steel, edge, 2);
        plate('M38 140L55 109L64 115L69 128L123 142L146 173L75 170Z', lacquer(64, 112, 54, 154), edge, 2);
        seam('M50 131L56 111L63 116L70 128L118 141', rim, 1.5);
        plate('M88 163L116 138L155 142L187 178L211 235L198 332H113Z', edge, '#339cca', 2);
        plate('M145 182L188 185L209 227L187 253L146 243Z', steel, edge, 3);
        plate('M117 204L167 189L180 213L155 255L161 327H99Z', lacquer(127, 201, 161, 255), edge, 3);
        plate('M173 233L201 209L213 234L221 290L177 316L157 262Z', lacquer(198, 228, 162, 260), edge, 3);
        plate('M97 157L116 130Q151 119 172 145L195 183L162 174L132 188Z',
          shade(110, 123, 143, 194, [rim, c.light, c.body, c.dark, edge]), edge, 2);
        seam('M110 138L118 130Q156 119 173 145L194 182', rim, 2);
        plate('M129 182L157 168L187 177L162 175L132 189Z', shade(148, 168, 158, 189, [line, c.trim, bronze]), edge);
        if (suit.id === 'patriot' && side === -1) {
          plate('M83 156L82 87L101 68L147 80L157 133L130 170Z', steel, edge, 4);
          plate('M87 90L103 74L141 84L149 126L105 129Z', '#0c1420', c.trim, 2);
          for (var m = 0; m < 6; m++) {
            var u = 102 + (m % 3) * 16;
            var v = 97 + Math.floor(m / 3) * 16;
            disc(g, u, v, 7, '#4a5460');
            disc(g, u, v, 5, '#0a101b');
            disc(g, u, v, 2, '#ff3e2f');
          }
        }
        plate('M-1 172L36 153L70 137L115 146L144 178L124 237L56 276L0 294Z',
          shade(69, 139, 94, 264, [c.light, c.body, c.dark, '#110c1a']), edge, 3);
        plate('M18 188L64 165L119 155L137 176L113 210L44 231Z',
          shade(65, 163, 89, 228, [c.light, c.body, c.body, c.dark]), edge, 1.5);
        plate('M53 241L102 226L86 241L44 252Z', shade(55, 229, 92, 248, [bronze, c.trim, line, bronze]));
        plate('M20 271L99 245L125 219L105 277L51 306H8Z', lacquer(73, 252, 91, 287), edge, 2);
        plate('M0 190L28 183L46 199L42 236L19 257L0 260Z', lacquer(20, 184, 45, 254), edge, 2);
        if (suit.id === 'centurion') {
          plate('M66 142L113 145L143 176L121 224L85 246L120 192L121 163Z', shade(95, 142, 129, 225, [line, c.trim, '#5f6d80', line]), edge, 2);
        }
        g.restore();
      }
      disc(g, 0, 218, 35, edge);
      disc(g, 0, 218, 33, shade(0, 183, 0, 251, ['#eff8ff', '#41576b', '#111627', '#b2dfef']));
      disc(g, 0, 218, 30, '#01192a');
      for (var n = 0; n < 24; n++) {
        g.save();
        g.translate(0, 218);
        g.rotate(n * tau / 24);
        g.fillStyle = n % 3 ? '#85eaff' : '#f8feff';
        g.fillRect(-2, -28, 4, 5);
        g.restore();
      }
      disc(g, 0, 218, 22, '#09dfff');
      disc(g, 0, 218, 19, '#efffff');
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.cyan, -67, 151, 134, 134);
      g.globalCompositeOperation = 'source-over';

      var mask = shade(-50, 10, 54, 104, [bronze, c.trim, line, c.trim, bronze]);
      var chin = shade(0, 77, 0, 141, [c.trim, line, c.trim, bronze]);
      plate('M-52 78L-56 40Q-51 0 0 0Q51 0 56 40L52 78L42 115L24 140L0 144L-24 140L-42 115Z',
        shade(-50, 24, 58, 36, [c.dark, c.body, c.light, c.body, c.dark]), edge, 2);
      plate('M-48 39L-33 17L-14 23L-10 47H10L14 23L33 17L48 39L42 74L33 94L29 115L17 130H-17L-29 115L-33 94L-42 74Z', mask, edge, 1.7);
      plate('M-35 86L-11 78H11L35 86L29 115L19 129H-19L-29 115Z', chin);
      for (var h = -1; h <= 1; h += 2) {
        g.save();
        g.scale(h, 1);
        plate('M4 73L41 61L41 71L34 79L13 81Z', '#061323');
        plate('M8 73L39 65L37 71L32 75L14 78Z', '#11cfff');
        g.globalCompositeOperation = 'lighter';
        g.drawImage(cache.glows.cyan, -3, 53, 59, 38);
        g.globalCompositeOperation = 'source-over';
        plate('M9 73L38 66L36 71L30 74L15 77Z', '#faffff');
        g.restore();
      }
    }, 3);
  }

  /**
   * 1-B. 원피스 키자루(보르살리노) 전용 격납고 포트레이트
   * (해군 대장 정의 코트 + 금색 견장 + 노란 줄무늬 정장 + 주황 틴트 선글라스 + 검지 광자 성운)
   */
  function buildKizaruPortrait() {
    return bake(440, 330, function (g) {
      g.translate(0, -155);
      g.lineJoin = 'round';
      var ink = '#090d16';

      // 등 뒤 황금 광자 후광
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.gold, -160, 40, 320, 260);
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

      // 3) 목과 얼굴 (여유로운 베테랑의 턱선 & 표정)
      shape(g, 'M-22 104H22L26 146L0 156L-26 146Z',
        gradient(g, -22, 104, 24, 150, ['#e8b490', '#c98e68']), ink, 2);
      shape(g, 'M-42 42Q-44 8 0 8Q44 8 42 42L40 94L26 124L0 132L-26 124L-40 94Z',
        gradient(g, -40, 20, 42, 126, ['#f5cba7', '#dca07c', '#b97a56']), ink, 2.2);

      // 여유로운 미소 & 구레나룻/수염 라인
      shape(g, 'M-18 104Q0 111 20 103', null, '#6b3e26', 2.4);
      shape(g, 'M-9 114Q0 117 9 114', null, '#8c5538', 1.6);

      // 4) 곱슬기 있는 검은 단발 헤어
      shape(g, 'M-46 58L-52 34Q-45 -4 0 -4Q45 -4 52 34L46 58L38 42L26 28L10 24L-10 24L-26 28L-38 42Z',
        gradient(g, -45, 0, 45, 58, ['#1e293b', '#090d16', '#020617']), ink, 2);

      // 5) 시그니처 골드 프레임 & 주황-앰버 반투명 틴트 선글라스
      for (var eye = -1; eye <= 1; eye += 2) {
        g.save();
        g.scale(eye, 1);
        shape(g, 'M6 56H37L34 76H9Z',
          gradient(g, 6, 56, 36, 76, ['rgba(255, 168, 38, 0.88)', 'rgba(217, 70, 15, 0.86)']), '#fde047', 2.0);
        // 렌즈 너머 날카로운 눈빛과 하이라이트
        shape(g, 'M13 65H28', null, '#291205', 2.2);
        shape(g, 'M10 59L22 59L15 73H9Z', 'rgba(255, 255, 255, 0.34)');
        g.restore();
      }
      // 선글라스 브릿지
      g.strokeStyle = '#fde047';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(-6, 62);
      g.lineTo(6, 62);
      g.stroke();

      // 6) 들어 올린 오른손 검지 & 찬란한 번쩍번쩍 광자 코어
      shape(g, 'M102 225L124 185L136 190L122 238Z', '#eab308', ink, 2);
      shape(g, 'M116 192L122 156L131 157L129 194Z', '#eab308', ink, 1.8);

      var fx = 126, fy = 145;
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.gold, fx - 75, fy - 75, 150, 150);
      drawStarburst(g, fx, fy, 52, 7, 4, '#fde047');
      drawStarburst(g, fx, fy, 28, 5, 8, '#ffffff');
      disc(g, fx, fy, 9, '#ffffff');
      g.globalCompositeOperation = 'source-over';
    }, 3);
  }

  /**
   * 1-C. 주술회전 고죠 사토루 전용 격납고 포트레이트
   * (은백발 + 다크 주술고전 하이넥 + 반쯤 내린 안대 너머 푸른 『육안』 + 양손 창(蒼)·혁(赫) & 보라빛 허식 스파크)
   */
  function buildGojoPortrait() {
    return bake(440, 330, function (g) {
      g.translate(0, -155);
      g.lineJoin = 'round';
      var ink = '#050811';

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

      // 하이넥 칼라 (턱 아래까지 올라오는 특유의 높은 깃)
      shape(g, 'M-48 106L-54 156L0 170L54 156L48 106L0 118Z',
        gradient(g, -50, 106, 50, 168, ['#1e293b', '#0b1120', '#050811']), ink, 2.5);
      shape(g, 'M0 118V170', null, '#334155', 1.8);

      // 주술고전 금색 소용돌이 단추
      disc(g, -16, 186, 6.5, '#eab308');
      disc(g, -16, 186, 3.2, '#fef08a');

      // 2) 얼굴 & 날렵한 턱선
      shape(g, 'M-39 46Q-40 14 0 14Q40 14 39 46L35 94L20 120L0 126L-20 120L-35 94Z',
        gradient(g, -36, 28, 38, 124, ['#fff5ee', '#f3d9c8', '#d4b29c']), ink, 2);

      // 자신감 넘치는 미소
      shape(g, 'M-13 103Q2 110 16 101', null, '#7c5846', 2.0);

      // 3) 반쯤 내린 검은 안대 & 형형하게 빛나는 하늘색 『육안(Six Eyes)』!
      // 비스듬히 걸친 검은 안대 (왼쪽 눈은 가리고 오른쪽 육안이 완전히 개방된 구도 + 양쪽 푸른 안광 투과)
      shape(g, 'M-41 52L41 42L40 66L-39 78Z', '#090d16', '#1e293b', 1.6);
      // 개방된 육안 슬릿
      shape(g, 'M7 54L33 49L30 61L10 63Z', '#031528');
      shape(g, 'M10 55L31 51L28 59L12 61Z', '#38f3ff');
      disc(g, 21, 55.5, 3.4, '#ffffff');
      // 안대 너머 왼쪽 눈에서도 새어 나오는 푸른 육안 광채
      g.globalCompositeOperation = 'lighter';
      g.drawImage(cache.glows.cyan, -8, 32, 62, 46);
      g.drawImage(cache.glows.cyan, -44, 44, 42, 34);
      shape(g, 'M20 55L56 44', null, '#a5f3fc', 2.2);
      g.globalCompositeOperation = 'source-over';

      // 속눈썹까지 하얀 은백발 디테일
      shape(g, 'M7 52L34 46', null, '#f8fafc', 2.0);

      // 4) 역동적으로 솟은 은백발(Silver-White Spiky Hair)
      shape(g,
        'M-41 56L-56 36L-44 24L-58 4L-34 8L-38 -18L-16 -2L-6 -26L8 -4L26 -24L26 2L50 -10L39 16L58 18L43 38L41 54' +
        'L28 36L14 46L2 32L-12 48L-26 38Z',
        gradient(g, -50, -24, 50, 54, ['#ffffff', '#e2e8f0', '#cbd5e1', '#94a3b8']),
        '#475569', 1.8);

      // 5) 양옆에 떠오른 술식순전 『창(蒼)』 & 술식반전 『혁(赫)』 & 중앙 『허식 · 자』 전류!
      var bx = -132, by = 182;
      var rx = 132, ry = 182;
      g.globalCompositeOperation = 'lighter';
      // 좌측: 창(Blue) 인력 소용돌이
      g.drawImage(cache.glows.cyan, bx - 58, by - 58, 116, 116);
      disc(g, bx, by, 18, '#0284c7');
      disc(g, bx, by, 11, '#38f3ff');
      disc(g, bx, by, 5, '#ffffff');
      g.strokeStyle = '#7dd3fc';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(bx, by, 27, 0.3, 4.8);
      g.stroke();

      // 우측: 혁(Red) 척력 특이점
      g.drawImage(cache.glows.red, rx - 58, ry - 58, 116, 116);
      disc(g, rx, ry, 18, '#e11d48');
      disc(g, rx, ry, 11, '#ff4d6d');
      disc(g, rx, ry, 5, '#ffffff');
      drawStarburst(g, rx, ry, 30, 4, 4, '#fda4af');

      // 가슴 앞에서 교차하는 보라빛 허식 스파크
      g.strokeStyle = '#d8b4fe';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(bx + 22, by + 10);
      g.lineTo(-42, 214);
      g.lineTo(0, 198);
      g.lineTo(44, 218);
      g.lineTo(rx - 22, ry + 10);
      g.stroke();
      g.globalCompositeOperation = 'source-over';
    }, 3);
  }

  function buildPortrait(suit) {
    if (suit.archetype === 'kizaru') return buildKizaruPortrait();
    if (suit.archetype === 'gojo') return buildGojoPortrait();
    return buildIronManPortrait(suit);
  }

  /**
   * 2. 밤도시 젖은 아스팔트 + 네온 반사 + 홀로그램 격자 타일 (512x512)
   */
  function buildCityTile() {
    var size = Data.CONFIG.tileSize || 512;
    var c = makeOffscreen(size, size);
    var g = c.getContext('2d');

    var baseGrad = g.createLinearGradient(0, 0, size, size);
    baseGrad.addColorStop(0, '#080B14');
    baseGrad.addColorStop(0.5, '#0C1220');
    baseGrad.addColorStop(1, '#080B14');
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, size, size);

    g.fillStyle = 'rgba(4, 7, 14, 0.55)';
    g.fillRect(16, 20, 128, 190);
    g.fillRect(368, 48, 124, 160);
    g.fillRect(28, 310, 110, 168);
    g.fillRect(352, 286, 138, 194);

    g.strokeStyle = 'rgba(0, 229, 255, 0.05)';
    g.lineWidth = 1;
    g.strokeRect(16.5, 20.5, 128, 190);
    g.strokeRect(368.5, 48.5, 124, 160);
    g.strokeRect(28.5, 310.5, 110, 168);
    g.strokeRect(352.5, 286.5, 138, 194);

    var puddles = [
      { x: 245, y: 118, rx: 88, ry: 22, color: 'rgba(0, 229, 255, 0.085)' },
      { x: 270, y: 268, rx: 95, ry: 26, color: 'rgba(200, 30, 43, 0.075)' },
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

    g.fillStyle = 'rgba(148, 163, 184, 0.045)';
    for (var dashY = 12; dashY < size; dashY += 64) {
      g.fillRect(254, dashY, 4, 30);
    }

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

    g.fillStyle = 'rgba(0, 229, 255, 0.11)';
    for (var cx = 0; cx < size; cx += 128) {
      for (var cy = 0; cy < size; cy += 128) {
        g.fillRect(cx - 2, cy, 5, 1);
        g.fillRect(cx, cy - 2, 1, 5);
      }
    }

    for (var lane = 0; lane < 2; lane++) {
      var ax = lane ? 340 : 172;
      var glow = lane ? '255,95,44' : '0,181,255';
      g.fillStyle = gradient(g, ax - 56, 0, ax + 56, 0, [
        'rgba(' + glow + ',0)', 'rgba(' + glow + ',0.09)', 'rgba(' + glow + ',0)'
      ]);
      g.fillRect(ax - 56, 0, 112, size);
      g.fillStyle = 'rgba(' + glow + ',0.18)';
      g.fillRect(ax, 0, 1.5, size);
    }
    cache.cityTile = c;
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

    // 아군 투사체: 리펄서 스피어 볼트
    cache.projectiles.repulsor = bake(46, 24, function (g) {
      g.drawImage(cache.glows.cyan, -6, -12, 30, 24);
      var grad = g.createLinearGradient(-20, 0, 18, 0);
      grad.addColorStop(0, 'rgba(0,229,255,0)');
      grad.addColorStop(0.45, '#00E5FF');
      grad.addColorStop(1, '#FFFFFF');
      shape(g, 'M-20 0L6 -5.5L19 0L6 5.5Z', grad);
      shape(g, 'M-4 0L8 -2.5L17 0L8 2.5Z', '#FFFFFF');
    }, 2);

    // 아군 미사일 (시안-블루 & 발키리 골드 — 적의 적색 탄환과 절대 겹치지 않도록 시인성 분리!)
    cache.projectiles.missile = buildMissileSprite('#0284C7', '#E0F2FE', '#38BDF8', cache.glows.cyan);
    cache.projectiles.valkyrie = buildMissileSprite('#EAB308', '#00E5FF', '#FEF08A', cache.glows.gold);

    // 키자루 팔척경 곡옥(야사카니) 광탄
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
    var c = makeOffscreen(sz, sz);
    var g = c.getContext('2d');
    var mid = sz / 2;

    var metalDark = isFlash ? '#FFFFFF' : '#0c1428';
    var metalMid = isFlash ? '#FFFFFF' : gradient(g, mid - 8, mid - 8, mid + 8, mid + 8, ['#8da4bf', '#3f516e', '#1d2439', '#5b7993']);
    var metalLight = isFlash ? '#FFFFFF' : '#6B7280';
    var redCore = isFlash ? '#FFFFFF' : '#FF3B30';
    var magentaCore = isFlash ? '#FFFFFF' : '#FF2A85';
    var orangeCore = isFlash ? '#FFFFFF' : '#FF6B00';

    g.save();
    g.translate(mid, mid);

    if (type === 'drone') {
      if (!isFlash) g.drawImage(cache.glows.red, -18, -18, 36, 36);
      shape(g, 'M14 0L3 -13L-12 -10L-9 0L-12 10L3 13Z', metalDark);
      shape(g, 'M12 0L2 -9L-8 -7V7L2 9Z', metalMid);
      shape(g, 'M-11 -10L1 -12L12 -3L1 -8L-9 -6ZM-11 10L1 12L12 3L1 8L-9 6Z', metalLight);
      g.fillStyle = redCore;
      g.fillRect(4, -5, 4, 10);
      disc(g, -1, 0, 3.2, redCore);
    } else if (type === 'spider') {
      g.strokeStyle = metalLight;
      g.lineWidth = 2.2;
      for (var leg = -1; leg <= 1; leg++) {
        var lx = leg * 5;
        g.beginPath();
        g.moveTo(lx, -4); g.lineTo(lx + 4, -13);
        g.moveTo(lx, 4);  g.lineTo(lx + 4, 13);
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

  /**
   * 5. 인게임 전투 캐릭터 스프라이트 베이킹 (아이언맨 / 키자루 / 고죠 사토루 + 각 잔상)
   */
  function bakeIronManFlight(c, ghost) {
    return bake(48, 52, function (g) {
      g.lineJoin = 'round';
      var ink = '#060d1e';
      var red = gradient(g, -15, -10, 14, 10, [c.light, c.body, c.dark, c.body, c.light]);
      var gold = gradient(g, -6, -4, 6, 4, [c.trim, c.shine, c.trim]);
      for (var i = -1; i <= 1; i += 2) {
        g.save();
        g.scale(i, 1);
        shape(g, 'M1 3L8 4L9 19L4 19Z', red, ink, 1.5);
        shape(g, 'M2 7L7 6L8 12L4 11Z', gold);
        shape(g, 'M6 -9L13 -8L16 1L21 9L15 13L8 6Z', red, ink, 1.4);
        shape(g, 'M11 -3L14 -2L16 2L13 4Z', gold);
        disc(g, 18, 10, 2.2, '#27eaff');
        disc(g, 18, 10, 1.25, '#fff');
        g.restore();
      }
      shape(g, 'M-11 -7L-4 -11H4L11 -7L7 5L0 9L-7 5Z', red, ink, 1.4);
      shape(g, 'M-10 -6L0 -3L10 -6L6 1L0 4L-6 1Z', c.body, c.trim, 1);
      shape(g, 'M-7 -17L-4 -21H4L7 -17L6 -9L3 -6H-3L-6 -9Z', c.body, ink, 1.2);
      shape(g, 'M-5 -17L-2 -18L-1 -15H1L2 -18L5 -17L4 -11L2 -8H-2L-4 -11Z', gold);
      shape(g, 'M-4 -13L-1 -12M1 -12L4 -13', null, '#a6ffff', 1.4);
      disc(g, 0, 0, 4.2, ink);
      disc(g, 0, 0, 3.5, '#00eaff');
      disc(g, 0, 0, 2.2, 'white');
      if (ghost) {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#45ecff';
        g.fillRect(-24, -26, 48, 52);
      }
    }, 3);
  }

  // 인게임 키자루 비행 실루엣 (휘날리는 흰 해군 정의 코트 + 금색 견장 + 노란 줄무늬 수트 + 황금 광자 코어)
  function bakeKizaruFlight(ghost) {
    return bake(56, 58, function (g) {
      g.lineJoin = 'round';
      var ink = '#090d16';
      // 펄럭이는 흰 대장 코트 망토
      shape(g, 'M-15 -8L15 -8L24 19L12 24L0 20L-12 24L-24 19Z',
        gradient(g, 0, -10, 0, 24, ['#ffffff', '#e2e8f0', '#94a3b8']), ink, 1.5);
      // 노란 줄무늬 수트 다리 & 몸통
      shape(g, 'M-8 4L-3 4L-2 20L-7 20Z', '#ca8a04', ink, 1.2);
      shape(g, 'M8 4L3 4L2 20L7 20Z', '#ca8a04', ink, 1.2);
      shape(g, 'M-11 -9L11 -9L8 7L-8 7Z', '#facc15', ink, 1.4);
      // 황금 견장
      shape(g, 'M-17 -9L-8 -11L-7 -5L-16 -4Z', '#fde047', ink, 1.1);
      shape(g, 'M17 -9L8 -11L7 -5L16 -4Z', '#fde047', ink, 1.1);
      // 전방으로 뻗은 레이저 조준 팔
      shape(g, 'M7 -8L14 -20L10 -22L4 -9Z', '#facc15', ink, 1.2);
      disc(g, 12, -22, 2.8, '#fef08a');
      // 머리 (흑발 + 주황 선글라스)
      disc(g, 0, -15, 6.4, '#111827');
      shape(g, 'M-5 -16H5V-13H-5Z', '#fb923c');
      if (ghost) {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#FFE94D';
        g.fillRect(-28, -29, 56, 58);
      }
    }, 3);
  }

  // 인게임 고죠 사토루 비행 실루엣 (은백발 + 검은 주술고전 하이넥 코트 + 푸른 육안 & 주력 광채)
  function bakeGojoFlight(ghost) {
    return bake(54, 56, function (g) {
      g.lineJoin = 'round';
      var ink = '#030712';
      // 다크 네이비 코트 자락
      shape(g, 'M-14 -7L14 -7L19 19L7 22L0 17L-7 22L-19 19Z',
        gradient(g, -14, -8, 14, 22, ['#1e293b', '#0f172a', '#020617']), '#38bdf8', 1.1);
      // 양팔 (창·혁 주력 응축)
      shape(g, 'M-10 -7L-19 3L-15 7L-7 -2Z', '#0f172a', ink, 1.2);
      shape(g, 'M10 -7L19 3L15 7L7 -2Z', '#0f172a', ink, 1.2);
      disc(g, -17, 5, 2.8, '#38bdf8');
      disc(g, 17, 5, 2.8, '#fb7185');
      // 하이넥 칼라
      shape(g, 'M-8 -12H8L7 -5H-7Z', '#0f172a', '#475569', 1.1);
      // 삐죽한 은백발 크라운
      shape(g, 'M-7 -13L-10 -19L-5 -18L-6 -24L-1 -20L2 -25L4 -19L9 -22L7 -16L10 -13Z', '#f8fafc', '#94a3b8', 1.0);
      disc(g, 0, -14, 5.2, '#e2e8f0');
      // 안대 & 푸른 육안 안광
      shape(g, 'M-5 -16H5V-13.5H-5Z', '#090d16');
      disc(g, -2.2, -14.8, 1.3, '#38f3ff');
      disc(g, 2.2, -14.8, 1.3, '#38f3ff');
      if (ghost) {
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#818cf8';
        g.fillRect(-27, -28, 54, 56);
      }
    }, 3);
  }

  // 다층 보스 본체 베이킹 (뱅가드 / 커맨더 / 인퀴지터 / 프라임 센티널 / 어설트 캐리어)
  function bossHull(id, alertPhase) {
    return bake(136, 136, function (g) {
      var tip = alertPhase ? '#ff1e56' : '#ff4039';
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
        shape(g, 'M9 -19L20 -27L37 -19L46 -5L38 0L16 1Z', steel, dark, 2);
        shape(g, 'M22 -16L32 -12L37 -3L30 -4Z', tip);
        g.restore();
      }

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
    }, 2);
  }

  function cacheArmor() {
    cache.bosses = {};
    Object.keys(Data.BOSSES).forEach(function (id) {
      cache.bosses[id] = [bossHull(id, false), bossHull(id, true)];
    });

    cache.armor = {};
    cache.ghosts = {};
    Object.keys(Data.SUITS).forEach(function (id) {
      var s = Data.SUITS[id];
      if (s.archetype === 'kizaru') {
        cache.armor[id] = bakeKizaruFlight(false);
        cache.ghosts[id] = bakeKizaruFlight(true);
      } else if (s.archetype === 'gojo') {
        cache.armor[id] = bakeGojoFlight(false);
        cache.ghosts[id] = bakeGojoFlight(true);
      } else {
        cache.armor[id] = bakeIronManFlight(s.palette, false);
        cache.ghosts[id] = bakeIronManFlight(s.palette, true);
      }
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

  function cacheBattlefield() {
    var size = Data.CONFIG.tileSize;
    cache.roofs = makeOffscreen(size, size);
    var g = cache.roofs.getContext('2d');
    function roof(x, y, w, h, warm) {
      var c = warm ? '#ffbc59' : '#46defb';
      g.save();
      g.translate(x, y);
      g.globalAlpha = 0.52;
      shape(g, 'M0 0H' + w + 'V' + h + 'L' + (w - 22) + ' ' + (h + 28) + 'H-14V23Z', '#020918');
      g.fillStyle = gradient(g, 0, 0, w, h, ['#152943', '#081226', '#152036']);
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#2d4761';
      g.strokeRect(3, 3, w - 6, h - 6);
      g.strokeStyle = c;
      g.globalAlpha = 0.28;
      g.strokeRect(10, 14, w - 20, 20);
      g.drawImage(warm ? cache.glows.gold : cache.glows.cyan, -32, -16, w + 64, 70);
      g.restore();
    }
    roof(30, 32, 108, 146, false);
    roof(375, 72, 103, 118, true);
    roof(50, 334, 85, 127, true);
    roof(372, 319, 115, 140, false);

    cache.cone = bake(235, 780, function (cg) {
      shape(cg, 'M0 380L-116 -390H116Z', gradient(cg, 0, 380, 0, -380, ['#a5f5ff44', '#44bfff1e', '#78bbff00']));
      cg.drawImage(cache.glows.cyan, -10, 370, 20, 20);
    });

    cache.crater = bake(150, 150, function (cg) {
      var grad = cg.createRadialGradient(0, 0, 1, 0, 0, 73);
      grad.addColorStop(0, '#010208e0');
      grad.addColorStop(0.54, '#000103b8');
      grad.addColorStop(1, '#02050900');
      disc(cg, 0, 0, 74, grad);
    });

    cache.cell = bake(60, 66, function (cg) {
      cg.drawImage(cache.glows.orange, -30, -30, 60, 60);
      shape(cg, 'M-13 -14L-8 -18H8L13 -14V14L8 18H-8L-13 14Z', '#3b1508', '#fb923c', 1.6);
      cg.fillStyle = gradient(cg, -11, 0, 11, 0, ['#7c2d12', '#f97316', '#fde047', '#9a3412']);
      cg.fillRect(-11, -12, 22, 23);
      cg.fillStyle = '#160f19';
      cg.fillRect(-14, -13, 28, 4);
      cg.fillRect(-14, 9, 28, 4);
      shape(cg, 'M0 -7L8 6H-8Z', '#30010a', '#fff69c', 1.4);
    }, 2);

    cache.beacon = bake(74, 96, function (cg) {
      cg.drawImage(cache.glows.cyan, -37, -27, 74, 74);
      shape(cg, 'M-19 6L0 -6L19 6V12L0 22L-19 12Z', '#05233b', '#76f5ff', 2);
      shape(cg, 'M-20 -46H20L7 9H-7Z', gradient(cg, 0, -46, 0, 10, ['#15dfff00', '#47f8ffa6']));
      shape(cg, 'M0 -35L11 -28V-15L0 -8L-11 -15V-28Z', '#002b43', '#4defff', 2);
      shape(cg, 'M-6 -25H6L0 -15Z', '#fff');
    }, 2);
  }

  function buildHangar() {
    var panorama = document.getElementById('panorama');
    if (panorama) skyline(panorama, false);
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
          g.beginPath(); g.arc(0, 0, 171, 0.05, 0.69); g.stroke();
          g.beginPath(); g.arc(0, 0, 145, 0.27, 0.7); g.lineWidth = 2; g.stroke(); g.lineWidth = 0.8;
        }
      }
      g.beginPath();
      g.arc(0, 0, 130, 0, tau);
      g.stroke();
    }, 2);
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
    if (!canvas) return getViewport();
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
    var id = suitId || Data.DEFAULT_SUIT;
    var suit = Data.SUITS[id] || Data.SUITS[Data.DEFAULT_SUIT];
    var t = quietMotion ? 0 : timeSec;
    var w = viewW, h = viewH;
    var scale = Math.min(h * 0.00137, w / 310);
    var x = w * 0.5;
    var y = h * 0.258 + Math.sin(t * 1.7) * 2.5;
    var coreY = y + 210 * scale;

    ctx.drawImage(cache.sky, 0, 0, w, h);
    ctx.save();
    ctx.translate(x, y + 118 * scale);
    ctx.rotate(t * 0.07);
    var diameter = Math.min(w * 0.94, h * 0.414);
    ctx.drawImage(cache.halo, -diameter / 2, -diameter / 2, diameter, diameter);
    ctx.restore();
    drawRain(quietMotion ? 0 : dt * 0.42);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.drawImage(cache.portraits[id], -220, -7, 440, 330);
    ctx.restore();

    var mainGlow = suit.archetype === 'kizaru' ? cache.glows.gold : (suit.archetype === 'gojo' ? cache.glows.purple : cache.glows.cyan);
    var subGlow = suit.archetype === 'kizaru' ? cache.stars.gold : cache.glows.cyan;

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.46 + Math.sin(t * 3) * 0.14;
    ctx.drawImage(mainGlow, x - w * 0.36, coreY - 5, w * 0.72, 10);
    for (var k = 0; k < 38; k++) {
      var prog = (k / 38 + t * (0.08 + (k % 4) * 0.025)) % 1;
      var ex = x + (k % 2 ? 1 : -1) * (w * (0.15 + ((k * 0.213) % 0.37)) + Math.sin(k + t) * 9);
      var ey = (0.71 - prog * 0.42) * h;
      ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.85;
      ctx.drawImage(k % 3 ? mainGlow : subGlow, ex, ey, 4 + (k % 4), 5 + (k % 7));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * 인게임 캐릭터 본체 및 아키타입별 특수 파츠·무하한·천총운검 렌더링
   */
  function drawSuit(x, y, angle, scale, suit, p, state, time) {
    var id = suit.id;
    var arch = suit.archetype || 'ironman';

    // 1) 고죠 사토루 상시 패시브: 무하한(Infinity) 공간 왜곡 역장 링
    if (p && arch === 'gojo') {
      var infR = suit.infinityRadius || 74;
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

    // 2) 키자루 궁극기(천총운검) 회전 황금 빛의 대검 & 초승달 참격파!
    if (p && arch === 'kizaru' && state.overdrive > 0) {
      var swR = Data.OVERDRIVE.kizaru.swordRadius;
      var swAng = time * 11.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalCompositeOperation = 'lighter';
      // 3중 그라데이션 초승달 검기 호
      var widths = [24, 13, 5];
      var alphas = [0.22, 0.48, 0.90];
      var cols = ['#EAB308', '#FFE94D', '#FFFFFF'];
      for (var si = 0; si < 3; si++) {
        ctx.globalAlpha = alphas[si];
        ctx.strokeStyle = cols[si];
        ctx.lineWidth = widths[si];
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, swR * 0.82, swAng - 1.55, swAng);
        ctx.stroke();
      }
      // 천총운검 광검 블레이드
      ctx.rotate(swAng);
      ctx.globalAlpha = 0.95;
      shape(ctx, 'M14 -4L' + swR + ' 0L14 4Z', '#FFFFFF', '#FFE94D', 3);
      ctx.drawImage(cache.stars.gold, swR * 0.7 - 18, -18, 36, 36);
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI * 0.5);
    ctx.scale(scale * (1 - (p ? Math.abs(p.bankAmount) * 0.14 : 0)), scale);

    var boost = p && p.dashTime > 0;
    var length = (boost ? 62 : p && (p.vx || p.vy) ? 35 : 20) + Math.sin(time * 45) * 4;

    if (arch === 'kizaru') {
      ctx.drawImage(cache.glows.gold, -28, -28, 56, 56);
      ctx.drawImage(cache.plumeGold, -9, 16, 18, length);
      if (p && p.kizaruHaste > 0) {
        ctx.drawImage(cache.stars.gold, -22, -22, 44, 44);
      }
    } else if (arch === 'gojo') {
      ctx.drawImage(state && state.overdrive > 0 ? cache.glows.purple : cache.glows.cyan, -28, -28, 56, 56);
    } else {
      ctx.drawImage(cache.glows.cyan, -27, -27, 54, 54);
      ctx.drawImage(cache.plume, -13, 18, 15, length);
      ctx.drawImage(cache.plume, -2, 18, 15, length);
    }

    if (p && p.hasHulkbuster) {
      var w = 70 + 68 * (p.docking / Data.IMPACT.dockSec);
      ctx.drawImage(cache.shell, -w / 2, -w / 2, w, w);
    }

    var sprite = cache.armor[id] || cache.armor[Data.DEFAULT_SUIT];
    var sw = arch === 'ironman' ? 48 : 54;
    var sh = arch === 'ironman' ? 52 : 56;
    ctx.drawImage(sprite, -sw * 0.5, -sh * 0.5, sw, sh);

    if (p && arch === 'ironman' && p.pods) {
      ctx.drawImage(cache.pods[p.pods], -23, -17, 15, 18);
      ctx.drawImage(cache.pods[p.pods], 8, -17, 15, 18);
    }

    // 발사 포구 플래시
    if (p && p.fireFlashTimer > 0) {
      if (arch === 'kizaru') {
        ctx.drawImage(cache.stars.gold, -2, -38, 28, 28);
      } else if (arch === 'gojo') {
        ctx.drawImage(cache.glows.purple, -16, -34, 32, 32);
      } else {
        ctx.drawImage(cache.glows.cyan, -28, 0, 20, 20);
        ctx.drawImage(cache.glows.cyan, 8, 0, 20, 20);
      }
    }
    ctx.restore();

    if (p && p.satellite) {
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

    drawScrollingCity(ox * Data.SCENE.parallax, oy * Data.SCENE.parallax, cache.roofs);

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
      disc(ctx, x, y, cfg.radius, '#00faff12');
      ctx.strokeStyle = '#38f5ff88';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.drawImage(cache.beacon, x - 37, y - 48, 74, 96);
      ctx.strokeStyle = '#9effff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, cfg.radius, -Math.PI / 2, progress * tau - Math.PI / 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui';
      ctx.fillStyle = '#052139e6';
      ctx.fillRect(x - 42, y + cfg.radius - 27, 84, 19);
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

  function searchlights(time) {
    for (var i = -1; i <= 1; i += 2) {
      ctx.save();
      ctx.translate(viewW * (0.5 + 0.54 * i), viewH * (0.76 + i * 0.18));
      ctx.rotate(-i * (0.43 + Math.sin(time * 0.47 + i) * 0.32));
      ctx.globalAlpha = 0.42;
      ctx.drawImage(cache.cone, -117, -765, 235, 780);
      ctx.restore();
    }
  }

  /**
   * 고죠 사토루 궁극기 — 영역전개 『무량공처(Unlimited Void)』 우주 심연·블랙홀 연출
   */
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
  function drawBossBody(boss, ox, oy, timeSec) {
    var sx = boss.x - ox;
    var sy = boss.y - oy;
    var isFlash = boss.flashTimer > 0;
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

    ctx.rotate(boss.angle || 0);
    var alertVariant = (boss.layerIndex > 0 && boss.layerIndex >= boss.totalLayers - 1) ? 1 : 0;
    var hullSet = cache.bosses[boss.id] || cache.bosses.commander;
    ctx.drawImage(hullSet[alertVariant], -r * 1.5, -r * 1.5, r * 3, r * 3);

    if (isFlash || boss.telegraphType === 'laser') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = isFlash ? 0.85 : 0.55 + Math.sin(timeSec * 24) * 0.28;
      ctx.drawImage(cache.glows.magenta, -r, -r, r * 2, r * 2);
    }
    ctx.restore();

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
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 2;
        for (var s = 0; s < 4; s++) {
          var sa = timeSec * 7 + (s * tau) / 4;
          var pullR = orb.pullRadius * (0.35 + (((1 - timeSec * 2.4 + s * 0.25) % 1 + 1) % 1) * 0.6);
          ctx.beginPath();
          ctx.arc(0, 0, pullR, sa, sa + 1.15);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(cache.glows.cyan, -46, -46, 92, 92);
        disc(ctx, 0, 0, 17, '#0284C7');
        disc(ctx, 0, 0, 10, '#38F3FF');
        disc(ctx, 0, 0, 4.5, '#FFFFFF');
        ctx.restore();
      }

      // 3) 고죠 사토루 술식반전 『혁(赫 · Red)』 고밀도 척력 탄
      else if (orb.kind === 'gojo_red') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalCompositeOperation = 'lighter';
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

        // 초반 0.16초 창(청) + 혁(적) 교차 융합 연출
        if (orb.age < 0.18) {
          var sep = (1 - orb.age / 0.18) * 26;
          var ca = orb.age * 28;
          disc(ctx, Math.cos(ca) * sep, Math.sin(ca) * sep, 14, '#38B6FF');
          disc(ctx, -Math.cos(ca) * sep, -Math.sin(ca) * sep, 14, '#FF2E63');
        }

        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(cache.glows.purple, -pr * 2.1, -pr * 2.1, pr * 4.2, pr * 4.2);

        // 이중 역회전 공간 왜곡 고리
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([16, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, pr * 1.12, timeSec * 8, timeSec * 8 + tau);
        ctx.stroke();

        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, pr * 0.92, -timeSec * 10, -timeSec * 10 + tau);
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
        disc(ctx, 0, 0, pr * 0.74, '#3B0764');
        disc(ctx, 0, 0, pr * 0.54, '#A855F7');
        disc(ctx, 0, 0, pr * 0.28, '#FFFFFF');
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
      ctx.strokeStyle = imminent && Math.floor(timeSec * 30) % 2 === 0 ? '#FFF200' : '#FF1E56';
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
      if (pr.kind === 'enemyFast') {
        ctx.rotate(pr.angle);
        // 고속 저격탄 뒤 붉은 경계 꼬리선
        ctx.strokeStyle = '#FF1E56';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(-8, 0);
        ctx.stroke();
      } else {
        ctx.rotate(timeSec * 5.5 + i);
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
    var minY = Math.min(viewH * 0.29, 159);
    var maxY = viewH - Math.max(viewW * 0.30, 88);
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
  function renderGame(state, dt) {
    if (!ctx || !state) return;

    var camX = state.camera.x + state.camera.shakeX;
    var camY = state.camera.y + state.camera.shakeY;
    var ox = camX - viewW * 0.5;
    var oy = camY - viewH * 0.5;
    var timeSec = state.time;
    var player = state.player;
    var px = player.x - ox;
    var py = player.y - oy;

    // 1. 밤도시 배경 & 필드 구조물
    drawScrollingCity(ox, oy);
    drawField(state, ox, oy);
    searchlights(timeSec);

    // 고죠 영역전개 『무량공처』 활성화 시 우주 사건의 지평선 배경 전환
    if (state.domainTimer > 0) {
      drawUnlimitedVoidBackdrop(state, px, py, timeSec);
    }

    // 2. 헐크버스터 오버드라이브 아우라
    if (player.hasHulkbuster) {
      var ar = player.hulkbusterAuraRadius || 132;
      ctx.save();
      ctx.translate(px, py);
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
      ctx.globalAlpha = Math.max(0, sw.alpha);
      if (sw.fillBloom && sw.life > sw.maxLife * 0.55) {
        disc(ctx, sxw, syw, sw.radius * 0.55, 'rgba(255,255,255,0.35)');
      }
      ctx.strokeStyle = sw.color || '#00E5FF';
      ctx.lineWidth = sw.width || 3.5;
      ctx.beginPath();
      ctx.arc(sxw, syw, sw.radius, 0, tau);
      ctx.stroke();
      if (sw.radius > 28) {
        ctx.globalAlpha = Math.max(0, sw.alpha * 0.45);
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

      var spriteKey = en.flashTimer > 0 ? en.type + '_flash' : en.type;
      var eImg = cache.enemies[spriteKey] || cache.enemies.drone;
      ctx.save();
      ctx.translate(esx, esy);
      ctx.rotate(en.angle || 0);
      ctx.drawImage(eImg, -eImg.width * 0.5, -eImg.height * 0.5);
      ctx.restore();

      if (en.type === 'heavy' && en.flashTimer <= 0 && Math.sin(timeSec * 14 + ei) > 0) {
        ctx.drawImage(cache.glows.red, esx - 14, esy - 14, 28, 28);
      }
    }

    var bosses = state.bosses;
    for (var bi = 0; bi < bosses.length; bi++) {
      if (bosses[bi].active) drawBossBody(bosses[bi], ox, oy, timeSec);
    }

    // 6. 고죠 창·혁·허식 자 & 키자루 팔척경 특수 이펙트 렌더링
    drawSpecialOrbs(state, ox, oy, timeSec);

    // 7. 아크 배리어 / 하이퍼 아크 실드 (초승달 플라즈마 슬래시 검기 궤적 포함!)
    var barrier = state.barrierState;
    if (barrier && barrier.active) {
      var orbImg = barrier.evolved ? cache.projectiles.hyperOrb : cache.projectiles.barrierOrb;
      var slashColor = barrier.evolved ? '#FFE600' : '#00E5FF';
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
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = barrier.orbSize * 0.95;
        ctx.beginPath();
        ctx.arc(px, py, barrier.orbitRadius, oa - 0.62, oa);
        ctx.stroke();

        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(px, py, barrier.orbitRadius, oa - 0.35, oa);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';

        var orbx = px + Math.cos(oa) * barrier.orbitRadius;
        var orby = py + Math.sin(oa) * barrier.orbitRadius;
        ctx.save();
        ctx.translate(orbx, orby);
        ctx.rotate(oa + timeSec * 7);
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

    // 9. 플레이어 캐릭터 잔상 + 본체 + 지원 드론 편대
    var ghostImg = cache.ghosts[state.suit.id] || cache.ghosts[Data.DEFAULT_SUIT];
    var trail = player.trail || [];
    for (var ti = trail.length - 1; ti >= 0; ti--) {
      var pt = trail[ti];
      if (!pt.active) continue;
      ctx.save();
      ctx.translate(pt.x - ox, pt.y - oy);
      ctx.rotate(pt.angle + Math.PI / 2);
      ctx.globalAlpha = pt.alpha;
      ctx.drawImage(ghostImg, -25, -27, 50, 54);
      ctx.restore();
    }

    var hideBlink = player.dashTime <= 0 && player.invincibleTimer > 0 && Math.floor(player.invincibleTimer * 26) % 2 === 0;
    if (hideBlink) ctx.globalAlpha = 0.52;
    drawSuit(px, py, player.facingAngle, 1, state.suit, player, state, timeSec);
    ctx.globalAlpha = 1;

    for (var dii = 0; dii < state.drones.length; dii++) {
      var drone = state.drones[dii];
      if (drone.active) {
        drawSuit(drone.x - ox, drone.y - oy, drone.angle, 0.68, Data.SUITS[Data.DEFAULT_SUIT], null, state, timeSec);
      }
    }

    // 발밑 체력 게이지
    var hpRatio = Math.max(0, Math.min(1, player.hp / Math.max(1, player.maxHp)));
    var hpW = 38;
    var hpY = py + (player.hasHulkbuster ? 37 : 29);
    ctx.fillStyle = 'rgba(8, 11, 20, 0.85)';
    ctx.fillRect(px - hpW * 0.5 - 1, hpY - 1, hpW + 2, 5.5);
    ctx.fillStyle = hpRatio > 0.35 ? '#39FF14' : '#FF3B30';
    ctx.fillRect(px - hpW * 0.5, hpY, hpW * hpRatio, 3.5);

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
        ctx.lineWidth = pr.splashRadius > 0 ? 5.2 : 3.6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(mx, my, psx, psy);
        ctx.stroke();
        ctx.restore();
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
      ctx.globalAlpha = Math.max(0, bolt.alpha * 0.92);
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

      ctx.strokeStyle = bolt.color || '#00E5FF';
      ctx.lineWidth = (bolt.width || 3.4) * (bolt.style === 'photon' ? 1.6 : 1.1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bolt.points[0] - ox, bolt.points[1] - oy);
      for (var bp = 2; bp < bolt.pointCount * 2; bp += 2) {
        ctx.lineTo(bolt.points[bp] - ox, bolt.points[bp + 1] - oy);
      }
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = bolt.style === 'photon' ? 2.2 : 1.5;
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
      ctx.globalAlpha = Math.max(0, ptc.alpha);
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
    ctx.globalAlpha = 1;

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
      ctx.globalAlpha = Math.max(0, dtItem.alpha * 0.90);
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

    // 14. [최상단 위험 레이어] 적 폭격 경계·적 조준선/돌진 레인·보스 레이저·고대비 적 탄환!
    drawEnemyDangerForeground(state, ox, oy, timeSec);

    // 15. 사이버펑크 빗줄기 & 화면 밖 나침반 마커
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
      if (obj.active) marker(obj, player, ox, oy, '#ff4d79', obj.isMiniBoss ? '지휘기' : '보스');
    }

    // 16. 화면 섬광
    if (state.vfx.screenFlash && state.vfx.screenFlash.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = state.vfx.screenFlash.alpha;
      ctx.fillStyle = state.vfx.screenFlash.color || '#FFFFFF';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 17. 반투명 시안 홀로그램 플로팅 조이스틱
    var joy = state.joystick;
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
    renderLobbyPreview: renderLobbyPreview,
    renderGame: renderGame
  };
})();
