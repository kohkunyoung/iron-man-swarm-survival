/* 표기 값은 다음 레벨의 실제 데이터에서 읽는다. 등급은 획득 단계의 표시로, 추첨 확률과 무관하다. */
window.IronGame.Cards = (function (game) {
  'use strict';
  var progress = game.Progression;
  var data = game.Data;
  var icon = game.icon;
  var grades = ['일반', '희귀', '영웅', '전설', '각성'];
  var colors = ['#c8dfed', '#6abaFF', '#ceb0ff', '#ffcf69', '#ff7793'];
  var metrics = {
    repulsor: ['피해', 'damage', '발사', 'count'],
    missile: ['피해', 'damage', '탄두', 'count'],
    laser: ['피해', 'damage', '광선', 'beams'],
    emp: ['피해', 'damage', '반경', 'radius'],
    barrier: ['피해', 'damage', '궤도', 'count'],
    pika_laser: ['피해', 'damage', '광선', 'beams'],
    limitless: ['창', 'blueDamage', '감속', 'infinity'],
    titanium_armor: ['HP', 'maxHpBonus', '방어', 'armorBonus'],
    booster_core: ['속도', 'speedPct', '자석', 'magnetPct'],
    jarvis_overclock: ['쿨타임 감소', 'cooldownReduction'],
    arc_amplifier: ['공격', 'damagePct', '치명타', 'critBonus'],
    energy_recycler: ['경험치', 'xpPct', '보상', 'creditPct']
  };
  function statText(id, key, lv, suit) {
    if (lv === 0) return '0';
    if (key === 'infinity') return (58 + 8 * (lv - 1)) + '%';
    var item = data.WEAPONS[id] || data.MODULES[id];
    var n = item.levels[lv - 1][key];
    if (suit === 'interceptor' && ((id === 'barrier' && key === 'count') || (id === 'laser' && key === 'beams'))) n++;
    if (suit === 'gojo' && id === 'laser' && key === 'damage') n = Math.round(n * 0.75);
    if (/Pct$|cooldownReduction|critBonus/.test(key)) return Math.round(n * 100) + '%';
    return String(Math.round(n));
  }
  function stats(suit, id, lv) {
    var values = metrics[id], list = [];
    for (var k = 0; k < values.length; k += 2) {
      var key = values[k + 1];
      var old = statText(id, key, lv - 1, suit);
      var next = statText(id, key, lv, suit);
      if (old !== next) list.push(values[k] + ' ' + (lv > 1 ? old + ' → ' : '') + next);
    }
    return list.join('　');
  }

  function weapon(suit, def, current, level, desc, hasPartner) {
    var item = progress.weapon(suit, def.id, level, false);
    var evo = progress.weapon(suit, def.id, 5, true);
    var partner = data.MODULES[def.evolveModule];
    var signature = data.SUITS[suit].weapon === def.id;
    if (signature) {
      if (suit === 'interceptor') desc = ['양손에서 2발 연사', '두 표적을 따로 조준', '관통력 증가 · 전투 특화 선택', '명중 시 주변 적에 연쇄 방전', '네 표적을 동시 조준'][level - 1];
    } else desc = item.desc;
    return {
      category: 'weapon', id: def.id, name: item.name, shortCode: item.shortCode, color: item.color,
      badge: current ? 'Lv.' + current + ' → ' + level : '신규', isNew: !current, level: level,
      desc: desc, stats: stats(suit, def.id, level), signature: signature, partner: partner, evo: evo,
      synergyText: partner.name, synergyReady: hasPartner
    };
  }
  function moduleCard(suit, def, current, level, desc, owned) {
    var id = def.partnerWeapon;
    (def.altPartners || []).forEach(function (alt) { if (owned(alt.weapon)) id = alt.weapon; });
    var partner = progress.weapon(suit, id, 5, false);
    return {
      category: 'module', id: def.id, name: def.name, shortCode: def.shortCode, color: def.color,
      badge: current ? 'Lv.' + current + ' → ' + level : '신규', isNew: !current, level: level,
      desc: desc, stats: stats(suit, def.id, level), partner: partner, evo: progress.weapon(suit, id, 5, true),
      synergyText: partner.name + ' Lv.5', synergyReady: !!owned(id)
    };
  }
  function cardHtml(c, i) {
    var branch = c.category === 'branch';
    var cat = c.category === 'path' ? '최종 진화' : branch ? '전투 특화' : c.signature ? '전용 무기' : c.category === 'weapon' ? '무기' : c.category === 'module' ? '보조 모듈' : '긴급 보급';
    var rank = c.category === 'path' ? 4 : branch ? 2 : c.level === 5 ? 3 : c.level === 4 ? 2 : c.level >= 2 ? 1 : 0;
    var combo = c.partner ? icon(c.partner.shortCode) + '<span>' + c.synergyText + '</span><b>→</b>' + icon(c.evo.shortCode) + '<span>' + c.evo.name + '</span>' : c.synergyText;
    return '<button type="button" class="upgrade-card" data-card-index="' + i + '" style="--item:' + c.color + ';--rank:' + colors[rank] + '">' +
      '<div class="uc-icon">' + icon(c.shortCode) + '<small>' + grades[rank] + '</small></div>' +
      '<div class="uc-body"><div class="uc-top"><span class="uc-cat"><span class="key-hint">[' + (i + 1) + '] </span>' +
      cat + (c.level === 3 && c.signature ? ' · 특화 개방' : '') + '</span>' +
      '<span class="uc-badge ' + (c.isNew ? 'new' : '') + '">' + c.badge + '</span></div>' +
      '<div class="uc-name">' + c.name + '</div>' +
      (c.stats ? '<div class="uc-stats">' + c.stats + '</div>' : '') +
      (c.category === 'module' && c.id !== 'titanium_armor' ? '' : '<div class="uc-desc">' + c.desc + '</div>') +
      '<div class="uc-synergy ' + (c.synergyReady ? 'ready' : '') + '">' + combo + '</div></div></button>';
  }
  function guide(id) {
    var suit = data.SUITS[id], kit = progress.kits[id];
    var ultimate = data.OVERDRIVE[id] || data.OVERDRIVE;
    var main = data.WEAPONS[suit.weapon];
    var final = progress.weapon(id, main.id, 5, true);

    function entry(code, label, description) {
      return '<div class="guide-row">' + icon(code) + '<div><strong>' + label +
        '</strong><p>' + description + '</p></div></div>';
    }
    function group(label, content) {
      return '<details class="guide-group"><summary>' +
        label + '</summary>' + content + '</details>';
    }
    var stages = main.levels.map(function (lv, i) {
      var card = weapon(id, main, i, i + 1, lv.desc, false);
      return entry(card.shortCode, 'Lv.' + (i + 1) + '　' + card.name, card.desc + '<br><b>' + card.stats + '</b>');
    }).join('');
    var branches = kit.branches.map(function (b) { return entry(b[2], b[1], b[3]); }).join('');
    var combinations = game.Arsenal.combos.map(function (pair) {
      var a = progress.weapon(id, pair[0] === 'main' ? main.id : pair[0], 2, false);
      var b = progress.weapon(id, pair[1], 2, false);
      return entry(b.shortCode, pair[2], a.name + ' + ' + b.name);
    }).join('');
    function evolutionList(key) {
      return game.Arsenal.variants(id, key).map(function (path) {
        return entry(path[1], path[0], path[2] + ' · ' + path[4] + '초');
      }).join('');
    }
    var secondary = Object.keys(progress.forms[id]).map(function (key) {
      var item = progress.weapon(id, key, 1, false);
      var evolution = progress.weapon(id, key, 5, true);
      var partner = data.MODULES[data.WEAPONS[key].evolveModule];
      return entry(item.shortCode, item.name, item.desc + '<br><b>+ ' + partner.name + ' → ' + evolution.name + '</b>') + evolutionList(key);
    }).join('');
    return '<div class="pilot-record"><canvas width="180" height="180"></canvas><div><strong>' +
      suit.name + '</strong><p>' + suit.passiveDesc + '</p></div></div>' +
      '<div class="guide-skills" style="--pilot:' + kit.color + '">' +
      entry(kit.ultimateIcon, ultimate.name + ' · ' + ultimate.duration + '초', kit.ultimate) +
      entry('BST', suit.dashLabel + ' · 완벽 회피 시 ' + kit.counter, kit.dash) +
      entry(kit.icon, kit.awakening + ' · 출격당 1회', kit.effect +
        '<br>처치와 완벽 회피로 각성 게이지를 채우세요.') + '</div>' +
      group('전용 무기　' + progress.weapon(id, main.id, 1, false).name, stages +
        entry(final.shortCode, final.name, 'Lv.5 + ' + data.MODULES[main.evolveModule].name + ' + 보급 상자')) +
      group('Lv.3 전투 특화 · 3개 중 1개 선택', branches) +
      group('최종 진화 · 궁극기 연동', '<p>진화 시 1개 선택 · 궁극기 중 발동 빈도 3배, 위력 +30%</p>' + evolutionList(main.id)) +
      group('합체 기술 · 두 무기 모두 Lv.2', combinations) +
      group('보조 무기와 진화 조합', '<p>무기 Lv.5와 해당 모듈을 갖춘 뒤 보급 상자를 회수하세요.</p>' + secondary);
  }

  return { weapon: weapon, moduleCard: moduleCard, html: cardHtml, guide: guide };
})(window.IronGame);
