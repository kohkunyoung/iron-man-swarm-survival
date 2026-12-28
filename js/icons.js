/* 강화·장비 슬롯·보급·상점이 공유하는 소형 벡터 그림. 전역 SVG ID 없이 여러 크기로 표시한다. */
window.IronGame.icon = (function () {
  'use strict';
  var white = '#f7ffff', gold = '#ffda63', cyan = '#6af6ff', ink = '#051328';
  function path(d, fill, stroke, width) {
    return '<path d="' + d + '" fill="' + (fill || 'none') + '"' +
      (stroke ? ' stroke="' + stroke + '" stroke-width="' + (width || 1.6) + '"' : '') + '/>';
  }
  function ring(x, y, r, fill, stroke, width) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || 'none') +
      '" stroke="' + (stroke || 'none') + '" stroke-width="' + (width || 1.7) + '"/>';
  }
  function turn(angle, shape) {
    return '<g transform="rotate(' + angle + ' 24 24)">' + shape + '</g>';
  }
  function glint(x, y, scale) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')">' +
      path('M0 -12L2 -2L11 0L2 2L0 12L-2 2L-11 0L-2 -2Z', white) + '</g>';
  }
  function core(x, y, r, dark, color) {
    return ring(x, y, r, dark, color) + ring(x - r * 0.08, y - r * 0.09, r * 0.72, color) +
      ring(x, y, r * 0.40, white) + glint(x - r * 0.48, y - r * 0.48, r * 0.048);
  }
  var missile = path('M20 27L15 32V22L21 16H27L33 22V32L28 27', '#fa5541', '#ffc288') +
    path('M19 26V14Q19 9 24 3Q29 9 29 14V26Z', '#b0cade', ink) +
    path('M21 23V12H24V23Z', white) + path('M19 13Q20 7 24 3Q28 7 29 13Z', '#ff5d38') +
    path('M20 28L24 45L28 28Z', '#ff8b24') + path('M22 28L24 39L26 28Z', '#fff5a5');
  var arms = '';
  for (var i = 0; i < 3; i++) arms += turn(120 * i,
    path('M6 32C-3 18 15 0 31 8C16 5 5 19 15 31L10 28Z', i ? '#229bff' : cyan, '#9beaff', 0.8));
  var icons = {
    BLUE: arms + core(24, 24, 10, '#1640d8', '#3ae7ff'),
    RED: path('M24 1L29 14L42 5L34 19L48 24L35 29L42 43L29 35L23 47L18 35L5 43L13 28L0 23L14 18L6 6L19 13Z', '#b11c49', '#ff5c8c') +
      core(24, 24, 13, '#eb1151', '#ff7977') + glint(24, 24, 1.2),
    DUAL: core(15, 28, 12, '#144ebb', cyan) + core(33, 19, 12, '#c00e53', '#ff5a83') + glint(24, 24, 0.9),
    PRP: path('M3 27C-1 8 19 -4 38 10C21 3 13 19 3 27Z', '#67d4ff') +
      path('M44 21C50 40 29 52 10 38C29 45 38 32 44 21Z', '#ff5d9b') +
      core(24, 24, 15, '#7930d9', '#d391ff') + path('M3 38Q29 33 45 10Q38 34 3 38Z', '#e8c5ff') + glint(33, 12, 0.6),
    INF: path('M24 24C5 -6 -8 44 14 34Q17 33 24 24C45 -6 56 44 34 34Q30 32 24 24Z', null, '#3683ef', 7) +
      path('M24 24C5 -6 -8 44 14 34Q17 33 24 24C45 -6 56 44 34 34Q30 32 24 24Z', null, cyan, 3) + glint(24, 24, 0.8),
    PIKA: ring(24, 24, 15, '#f78a233d', '#fe9233', 2) +
      path('M24 0L28 18L41 7L30 20L48 24L30 28L41 41L28 30L24 48L20 30L7 41L18 28L0 24L18 20L7 7L20 18Z', gold) + glint(24, 24, 1.72),
    SWD: path('M12 30L35 5L46 2L42 13L18 36Z', '#ffae24', '#fff59b') +
      path('M14 32L45 3L21 31Z', white) + path('M7 25L24 42L28 39L10 21Z', gold, '#fff89e') +
      path('M12 34L4 41L7 45L15 37Z', '#ffed8b') + glint(33, 14, 0.74),
    YSK: path('M3 41L16 13L13 32L38 8L16 38L34 32Z', '#ff8d1f') +
      core(16, 12, 6, '#f99017', gold) + core(36, 12, 9, '#ff870f', gold) + core(35, 32, 6, '#ff9826', gold),
    REP: path('M13 41L3 23L8 19L15 25L11 9L16 7L21 20L19 4L25 3L27 20L31 6L36 8L33 22L40 13L44 17L38 35L32 43Z',
      '#c83235', '#ffab52', 2) + path('M13 40H33L31 45H15Z', gold) + core(25, 29, 10, '#115595', cyan) + glint(25, 29, 1.24),
    MSL: turn(29, '<g transform="translate(-9 12) scale(.7)">' + missile + '</g><g transform="translate(23 12) scale(.7)">' + missile + '</g>' + missile),
    VLK: turn(45, missile) + path('M4 26L16 13M23 43L36 30M5 42L12 35', null, '#ffad3b', 2.6),
    ARC: path('M24 2L43 12V34L24 46L5 34V12Z', '#123467', cyan, 2.4) +
      path('M24 8L38 16V31L24 40L10 31V16Z', '#24689e', '#48cfff') +
      path('M24 2V46M5 12L43 34M5 34L43 12', null, cyan, 1.1) + core(24, 23, 6, '#2685cb', white),
    LZR: path('M3 40L17 15L27 30L42 6', null, '#d98325', 6) +
      path('M3 40L17 15L27 30L42 6', null, '#fff9b9', 2.7) + glint(17, 15, 0.8) + glint(29, 28, 0.7) + glint(41, 7, 0.73),
    EMP: [12, 20].map(function (r) {
      return '<circle cx="24" cy="24" r="' + r + '" fill="none" stroke="#42f7cd" stroke-width="3" stroke-dasharray="' + (r === 20 ? '23 8' : '14 5') + '"/>';
    }).join('') + path('M27 5L14 27H23L20 42L34 21H25Z', '#d6ff74', '#efffb1'),
    ARM: path('M24 3L43 10L40 30L24 45L8 30L5 10Z', '#2775ab', '#adf6ff', 2.3) +
      path('M24 8L38 13L35 28L24 38Z', '#0c3861') +
      path('M13 17L24 12L35 17M14 25L24 20L34 25', null, '#91f9ff', 3.4),
    BST: path('M5 24L24 4L43 24L24 16Z', '#2599ff', cyan, 2.8) +
      path('M6 37L24 22L42 37L24 31Z', cyan) + path('M19 35H29L24 46Z', '#fcad45'),
    JRV: path('M15 4V44M24 4V44M33 4V44M4 15H44M4 24H44M4 33H44', null, gold, 3) +
      path('M9 9H39V39H9Z', '#104361', cyan, 2.4) + path('M15 15H33V33H15Z', '#158799', white) +
      path('M19 19H29V29H19Z', '#95ffdc'),
    AMP: ring(24, 24, 20, '#382580', '#9f94ff', 2.6) + ring(24, 24, 15, '#7952e8', '#eac1ff') +
      path('M10 17H38L24 37Z', '#88edff', white, 2.5) + path('M18 20H30L24 29Z', white),
    RCY: path('M5 21A19 19 0 0 1 39 12L44 7V23L29 19L34 15Q19 2 5 21ZM43 27A19 19 0 0 1 9 36L4 41V25L19 29L14 33Q29 46 43 27Z', '#47ffbc', '#98ffdb') +
      path('M24 16L31 24L24 32L17 24Z', gold),
    UNI: path('M2 37L37 2L46 10L11 46Z', '#2db7ff') + path('M2 44L42 4M12 46L47 11M2 33L32 3', null, cyan, 2.4) +
      path('M4 43L44 3', null, white, 4) + glint(33, 14, 1.1),
    ORB: ring(24, 24, 15, '#166bb0', cyan, 2.4) + core(24, 24, 9, '#1e55c8', '#4efbff') +
      turn(-35, '<ellipse cx="24" cy="24" rx="25" ry="7" stroke="#ffe188" stroke-width="2.5" fill="none"/>'),
    HBK: path('M2 28L5 13L14 10L19 4H29L34 10L44 13L46 28L36 33L31 43H17L12 33Z', '#c24d30', gold, 2) +
      path('M14 11L21 16H27L34 11V28L24 36L14 28Z', gold) + core(24, 25, 7, '#018ddd', cyan),
    'HP+': path('M17 5H31V17H43V31H31V43H17V31H5V17H17Z', '#25d983', '#a3ffde', 2),
    damage: path('M28 2L6 28H22L17 46L42 17H26Z', '#ff9846', '#fff07a', 2.5),
    magnet: path('M10 6V26A14 14 0 0 0 38 26V6', null, '#f44b63', 10) +
      path('M10 7V13M38 7V13', null, '#cbecff', 10) + glint(24, 17, 0.7),
    startCredit: path('M24 3L42 14V34L24 45L6 34V14Z', '#bc681d', gold, 3) +
      path('M32 16H17V32H32', null, '#fff4ad', 4)
  };
  // 같은 색 계열에서도 궤적, 탄두 수, 조준경을 달리해 20px 슬롯에서 장비를 구별한다.
  function scaled(x, y, size, shape) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + size + ')">' + shape + '</g>';
  }
  function sight(color, inside) {
    return ring(24, 24, 16, ink, color, 2.5) +
      path('M24 1V12M24 36V47M1 24H12M36 24H47', null, white, 3) + inside;
  }
  function comet(color, center) {
    return path('M5 43L17 17L32 32Z', color) + path('M10 37L22 15L30 25Z', white) +
      core(30, 17, 12, center, color) + glint(35, 10, 0.68);
  }
  var blade = path('M4 40Q28 42 38 4Q52 25 26 39Q16 44 4 40Z', '#52deff', '#c0fbff') +
    path('M11 39Q34 36 39 9Q42 35 11 39Z', white);
  icons.CRES = blade + turn(180, blade) + core(24, 24, 5, ink, cyan);
  icons.BLADES = icons.CRES + turn(45, scaled(6, 6, 0.75, icons.CRES));
  icons.SLASH = blade + path('M5 39L39 5L28 24Z', white, cyan) + glint(25, 18, 0.75);
  icons.SHARD = path('M3 44L20 16L45 3L29 30Z', '#187bcb', cyan) +
    path('M4 43L44 4L24 28Z', white) + glint(36, 10, 0.8);
  icons.CHARGE = comet('#40ecff', '#175eff');
  icons.SMALL = comet('#c08aff', '#732bf2');
  icons.HOLE = ring(24, 24, 19, '#643fae', '#7aeaff', 2) +
    arms + ring(24, 24, 10, '#060620', '#a4ceff', 2) +
    path('M2 37Q12 23 39 16Q32 26 2 37Z', white);
  icons.FUSE = scaled(0, 8, 0.67, icons.DUAL) + scaled(16, 8, 0.67, icons.PRP) + glint(22, 22, 0.95);
  icons.RAY = path('M3 39L35 5L42 12L9 46Z', '#ff8a11', '#fff28b') +
    path('M6 43L39 10', null, white, 3) + glint(36, 12, 1);
  icons.FLASH = ring(24, 24, 20, '#995300', gold, 3) + scaled(7, 7, 0.71, icons.PIKA);
  icons.LIGHTS = turn(35, '<ellipse cx="24" cy="24" rx="13" ry="22" stroke="#ffd84a" stroke-width="3" fill="none"/>') +
    scaled(3, 3, 0.9, icons.SWD) + glint(11, 11, 0.6);
  icons.MINE = path('M6 7L42 41M41 7L7 42M24 0V48M0 24H48', null, '#f58e38', 4) +
    path('M8 14L24 4L40 14V34L24 44L8 34Z', '#343858', '#ffd695', 2) +
    core(24, 24, 10, '#ad2d22', '#ff851f');
  icons.TRACK = sight(gold, core(24, 24, 8, '#e83a26', '#ff6b2d'));
  icons.DRONE = path('M2 15L17 21L24 14L31 21L46 15L40 34L26 41H22L8 34Z', '#3375ad', '#8bedff', 2) +
    path('M8 6L15 19M40 6L33 19', null, cyan, 3) + core(24, 27, 9, '#1842ad', cyan);
  icons.GRID = sight(cyan, scaled(14, 14, 0.42, icons.LZR));
  icons.SHELL = turn(40, path('M17 39V17Q18 8 24 3Q30 8 31 17V39Z', '#cf752f', '#ffe1ac', 2) +
    path('M18 14L24 5L30 14M15 35H33V41H15Z', '#ffdf65') +
    path('M20 17V31', null, white, 2.6)) + glint(36, 11, 0.7);
  icons.CARPET = scaled(1, 1, 0.7, icons.MSL) + scaled(21, 18, 0.55, icons.RED);
  icons.HYP = icons.ARM + glint(32, 15, 1);
  icons.maxHp = icons['HP+'];
  icons.moveSpeed = icons.BST;
  icons.cooldown = icons.JRV;
  icons['⬢+'] = icons.startCredit;

  return function (code) {
    return '<svg class="equipment-icon" aria-hidden="true" viewBox="0 0 48 48" width="48" height="48" stroke="none" stroke-linecap="round" stroke-linejoin="round">' +
      (icons[code] || icons.AMP) + '</svg>';
  };
})();
