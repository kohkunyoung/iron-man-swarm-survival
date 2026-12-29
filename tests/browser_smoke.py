"""실제 HTML과 전투 루프를 테스트한다. Python Playwright가 필요하다."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# 전투 프레임만 수동으로 넘긴다. 페이지 소스는 수정하지 않는다.
INIT = """
const raf = requestAnimationFrame.bind(window);
const drawImage = CanvasRenderingContext2D.prototype.drawImage;
window.flightFrames = new Set();
CanvasRenderingContext2D.prototype.drawImage = function (source, ...rect) {
  drawImage.call(this, source, ...rect);
  if (!(source instanceof HTMLImageElement) || !source.src.endsWith('-flight.webp') || rect.length !== 8) return;
  const alpha = this.getImageData(this.canvas.width / 2, this.canvas.height / 2, 1, 1).data[3];
  if (!source.complete || !alpha) throw Error('후면 비행 프레임 캐시가 비었습니다. ' + source.src);
  window.flightFrames.add(source.src + '#' + rect[0]);
};
window.requestAnimationFrame = fn => {
  if (fn.name === 'mainLoop') window.frame = fn;
  else return raf(fn);
};
let nowMs = 100;
window.tick = (count = 1, ms = 40) => {
  for (let i = 0; i < count; i++) frame(nowMs += ms);
};
window.readSave = () => JSON.parse(localStorage.getItem('ironman_swarm_save_v1'));
if (!readSave()) localStorage.setItem('ironman_swarm_save_v1', JSON.stringify({
  credits: 1000, bestTime: 92, bestKills: 81, muted: true, selectedSuit: 'gojo',
  unlockedSuits: {patriot: true}, upgrades: {damage: 2},
  records: {gojo: {total: 430, points: [1, 0, 0]}}
}));
"""


def check_ui(page, url):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(INIT)
    page.goto(url)
    run = page.evaluate
    page.wait_for_function("""Object.keys(IronGame.Data.BOSSES).concat(IronGame.Data.CHAPTERS.map(c => c.art))
        .every(id => IronGame.Stages.hull(id))""")
    page.wait_for_function("flightFrames.size === 2 * Object.keys(IronGame.Data.SUITS).length")
    # 혼합 영역 밖을 투명하게 만들면 WebP가 열려도 배경 대부분이 단색으로 남는다.
    run("""() => {
      const canvas = document.createElement('canvas');
      canvas.width = 390; canvas.height = 844;
      const g = canvas.getContext('2d', {willReadFrequently: true});
      for (let chapter = 0; chapter < IronGame.Data.CHAPTERS.length; chapter++) {
        for (const scroll of [0, 455, 1077]) {
          IronGame.Stages.draw(g, 390, 844, -195, 0, {chapter, scroll}, true);
          for (let y = 0; y < 844; y += 72) {
            const row = g.getImageData(0, y, 390, 1).data;
            if (new Set(new Uint32Array(row.buffer)).size < 8) throw Error('전장 공백 ' + chapter);
          }
        }
      }
    }""")
    for removed in ("patriot", "centurion"):
        run('''id => {
          const old = readSave();
          old.selectedSuit = id;
          old.unlockedSuits = id === 'patriot' ? {patriot:true} : ['interceptor','centurion','gojo'];
          localStorage.setItem('ironman_swarm_save_v1', JSON.stringify(old));
        }''', removed)
        page.reload()
        assert run("readSave().selectedSuit === 'interceptor' && readSave().credits === 1000")
        assert run("readSave().records.gojo.total === 430 && readSave().bestKills === 81")
        assert run("readSave().unlockedSuits.join() === 'interceptor,kizaru,gojo'")
        assert page.locator("#suit-index button").count() == 3
        page.tap("#btn-start-game")
        assert run("IronGame.Game.getState().suit.id === 'interceptor'")
        page.reload()
    run("() => {window.s = IronGame.Game.getState(); tick()}")
    page.locator("#suit-index button").nth(2).tap()
    assert run("readSave().bestTime === 92 && readSave().upgrades.damage === 2")
    page.tap("#btn-open-shop")
    page.tap('[data-tab="guide"]')
    assert "무량공처" in page.locator(".guide-skills").inner_text()
    assert page.locator(".guide-group").count() == 5
    page.locator(".guide-group summary").nth(4).tap()
    assert "추적형 혁" in page.locator(".guide-group").nth(4).inner_text()
    page.tap('[data-tab="talents"]')
    page.tap('[data-node="2"][data-delta="1"]')
    assert run("readSave().records.gojo.points.join() === '1,0,1'")
    page.tap('[data-node="0"][data-delta="-1"]')
    page.tap('[data-node="1"][data-delta="1"]')
    page.tap('[data-tab="goals"]')
    assert page.locator(".goal").count() == 8
    page.tap("#btn-close-shop")
    page.tap("#btn-start-game")
    assert run("s.suit.id === 'gojo' && s.awakeDuration === 14 && s.talents[1] === 1")
    canvas = page.locator("#game-canvas")
    touch = {"pointerType": "touch", "pointerId": 7, "clientY": 400}
    canvas.dispatch_event("pointerdown", {**touch, "clientX": 170})
    canvas.dispatch_event("pointermove", {**touch, "clientX": 250})
    run("tick(3)")
    assert run("s.player.x > 0 && s.joystick.active && s.scroll > 0")
    canvas.dispatch_event("pointerup", touch)
    page.keyboard.down("ArrowLeft")
    run("tick(7)")
    page.keyboard.up("ArrowLeft")
    assert run("s.player.x < 0 && !s.joystick.active")
    run("() => {s.charge = 100; tick()}")
    page.tap("#btn-overdrive")
    assert run("s.cutIn > 0 && s.overdrive === 6")
    page.tap("#btn-pause")
    stamp = run("s.time")
    run("tick(3)")
    assert run("s.time") == stamp
    page.tap('.mix-options summary')
    for selector, value in [('#fx-opacity', '55'), ('#music-level', '40'), ('#sfx-level', '73')]:
        page.locator(selector).fill(value)
    page.tap('.mix-options summary')
    assert run("s.opacity===0.55 && readSave().music===40 && readSave().sfx===73")
    page.uncheck("#cinema-enabled")
    page.check("#reduced-effects")
    assert run("s.reducedEffects && readSave().reducedEffects")
    page.tap("#btn-resume")
    run("""() => {
      tick(10);
      s.weapons[0].timer = 100;
      s.time = IronGame.Data.EVENTS[0].time - 0.02;
      tick();
      const enemy = s.enemiesPool.find(e => e.active);
      const shot = s.projectilesPool[0];
      Object.assign(shot, {active:true, isEnemy:true, life:1.5, x:80, y:80, vx:120, vy:0, radius:6});
      const boss = s.focusBoss;
      const x = enemy.x, y = enemy.y, before = boss.flightTime, scroll = s.scroll;
      tick(5);
      if (s.scroll !== scroll || enemy.x !== x || enemy.y !== y || shot.life !== 1.5 || shot.x !== 80)
        throw Error('무량공처 정지 오류');
      const elapsed = boss.flightTime - before;
      if (Math.abs(elapsed - 0.2 * 0.1) > 0.01) throw Error('보스 감속 오류');
    }""")
    assert run("s.focusBoss.maxHp === 6670 && s.focusBoss.layerMaxHp === 3335")
    assert page.locator("#boss-name").is_visible()
    assert page.locator("#boss-hp-track, #boss-hp-fill, #boss-layer-count, #boss-layer-pips").count() == 0
    assert page.locator('#boss-parts [style*="--part"]').count() == 0
    page.tap('[data-part="4"]')
    assert run("s.focusBoss.targetPart === 4")
    page.keyboard.press("t")
    assert run("s.focusBoss.targetPart === 0")
    page.keyboard.press("Escape")
    page.tap("#btn-pause-restart")
    assert run("!s.domainTimer && !s.showCutIns && s.chapter === 0")
    # 20fps에서 프레임 두 끝점이 모두 표적 밖이어도 경로 중간에서 맞아야 한다.
    run("""() => {
      const e = s.enemiesPool[0];
      Object.assign(e, {active: true, x: 80, y: 190, hp: 1200, radius: 8, speed: 0, age: 0, sway: 0, phase: 0, type: 'drone'});
      Object.assign(s.projectilesPool[0], {active:true, isEnemy:false, x:60, y:190,
        vx:800, vy:0, life:1, angle:0, damage:25, radius:5, turnRate:0,
        splashRadius:0, kind:'repulsor', weaponKey:'repulsor', pierce:1});
      tick(1, 50);
      if (!(e.hp < 1200)) throw Error('고속 투사체 관통 오류');
      e.active=false;
    }""")
    # 전용 무기 강화, 강제 특화 선택, 터치와 키보드 양쪽의 입력
    run("""() => {
      window.level = () => {
        Object.assign(s.coresPool[0], {active: true, x: s.player.x, y: s.player.y, age: 0, xp: s.player.nextXp});
        tick();
      };
      level();
    }""")
    assert page.locator(".upgrade-card").count() == 3
    assert page.locator(".uc-icon svg").count() == 3
    assert "→" in page.locator(".uc-stats").first.inner_text()
    page.keyboard.press("1")
    run("level()")
    # 홀수 플레이어 레벨에는 무작위 카드가 나온다.
    index = run("s.currentCards.findIndex(c => c.id !== 'limitless')")
    page.locator(".upgrade-card").nth(index).tap()
    run("level()")
    page.tap('[data-card-index="0"]')
    assert run("s.branchPending && s.mode === 'levelup'")
    assert not page.locator("#btn-reroll").is_visible()
    page.keyboard.press("3")
    assert run("s.branch === 'void' && s.mode === 'playing'")
    page.keyboard.press("p")
    page.tap("#btn-pause-lobby")
    page.locator("#suit-index button").nth(1).tap()
    page.tap("#btn-start-game")
    assert run("s.suit.id === 'kizaru' && s.branch === '' && !s.awakeUsed")
    run("""() => {
      s.charge=100;
      s.awakeCharge=100;
      s.player.invincibleTimer=0;
      Object.assign(s.projectilesPool[0], {active:true, isEnemy:true, x:s.player.x-39, y:s.player.y,
        vx:230, vy:0, life:1.2, damage:12, radius:6});
    }""")
    page.tap("#btn-dash")
    assert run("s.runStats.dodges === 1 && s.perfectTime > 0")
    page.keyboard.press("r")
    page.keyboard.press("e")
    assert run("s.awakeUsed && s.overdrive === 5 && !s.cutIn")
    run("tick(22)")
    assert run("s.cloneCount === 2 && s.ultimateShots > 0")
    page.reload()
    assert run("readSave().cutIns === false && readSave().records.gojo.points.join() === '0,1,1'")
    assert run("readSave().opacity === 55 && readSave().sfx === 73")
    # 모드를 바꿔 출격하고 재시작 시 직전 모드의 예약과 탄창이 남지 않는지 확인한다.
    for mode in ["rush", "endless", "hardcore", "campaign"]:
        page.tap("#btn-mode")
        assert run("readSave().modeKey") == mode
        page.reload()
        run("() => {window.s = IronGame.Game.getState(); tick()}")
        page.tap("#btn-start-game")
        assert run("s.modeKey") == mode
        assert run("!s.encounter && !s.links.length && !s.cores.length && !s.evoQueue.length")
        if mode == "rush":
            run("tick(32)")
            assert run("s.focusBoss.id==='talon' && !s.enemiesPool.some(e=>e.active)")
            assert run("s.focusBoss.layerMaxHp === Math.round(Math.round(5800 * (0.55 * s.diff.bossHpMult)) / 2)")
        elif mode == "endless":
            run("() => { s.time=s.nextEndlessBossTime-0.01; tick() }")
            assert run("s.endless && s.focusBoss.id==='talon' && !s.focusBoss.triggersVictory")
            assert run("s.focusBoss.maxHp === 6670")
        else:
            # 스치는 탄은 한 번만 인정하고 피격 탄을 회피로 계산하지 않는다.
            run("""() => {
              const p = s.player;
              Object.assign(s.projectilesPool[0], {active:true, isEnemy:true, x:p.x-8, y:p.y-23,
                vx:150, vy:0, life:1, damage:20, radius:6});
              tick(4);
              if (s.runStats.grazes!==1 || s.charge!==3) throw Error('근접 회피 중복 또는 누락');
              Object.assign(s.projectilesPool[1], {active:true, isEnemy:true, x:p.x-4, y:p.y,
                vx:150, vy:0, life:1, damage:20, radius:6});
              tick();
              if (s.runStats.grazes!==1 || s.runStats.hits!==1) throw Error('피격 판정 오류');
            }""")
            if mode == "hardcore":
                hard_damage = run("s.runStats.damageTaken")
            else:
                assert run("s.runStats.damageTaken") < hard_damage
        page.tap("#btn-pause")
        page.tap("#btn-pause-lobby")
    assert not errors, errors


def main():
    parser = ArgumentParser()
    parser.add_argument("--engine", choices=["firefox", "webkit", "chromium"], default="chromium")
    parser.add_argument("--executable")
    parser.add_argument("--campaign", action="store_true")
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as playwright:
            browser = getattr(playwright, args.engine).launch(executable_path=args.executable)
            page = browser.new_page(viewport={"width": 360, "height": 640}, has_touch=True)
            check_ui(page, url)
            print(args.engine, "UI·기존 세이브·정지·특화·부위·회피·궁극기 통과", flush=True)
            if args.campaign:
                test = (ROOT / "tests/campaign.js").read_text()
                for suit in page.evaluate("Object.keys(IronGame.Data.SUITS)"):
                    for branch in range(3):
                        page.reload()
                        print(page.evaluate(test, [suit, branch]), flush=True)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
