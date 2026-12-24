"""Floor 1 boss fight in a real browser: start panel, body collision, framing, attack marks, reach, retry.

  python docs/demos/floor-001/tests/browser_boss.py                    # working tree
  python docs/demos/floor-001/tests/browser_boss.py --ref origin/main  # game.js and boss.html of another commit

The fight runs on virtual time: the page's own update methods are stepped at 60 Hz. The hero is kept alive
while positions are checked, so this does not say anything about balance.
"""
import argparse
import functools
import http.server
import pathlib
import subprocess
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[4]
SCREENS = {
    "laptop": dict(viewport=dict(width=1440, height=810)),
    "portrait": dict(viewport=dict(width=540, height=1090), has_touch=True, is_mobile=True),
    "landscape": dict(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True),
}
STEP = """() => {
  const G = window.game001; G._loop = () => {}; G.still = true;
  window.steps = (n, each) => { for (let i = 0; i < n; i++) { const dt = 1/60; G.elapsedFight += dt; G.hitstopTimer = 0;
    G._updatePlayer(dt); G._updateAlly(dt); G._updateBoss(dt); G._updateVfx(dt, G.elapsedFight); G._updateCamera(dt, G.elapsedFight); each && each(); } };
  window.apart = () => Math.hypot(G.boss.x - G.player.x, G.boss.z - G.player.z);
  window.framed = () => { G.camera.updateMatrixWorld(); const h = G.player, b = G.boss;
    const top = 1 - 2 * document.querySelector('.boss-hud').getBoundingClientRect().bottom / innerHeight;  // below the boss HP bar
    const lift = G.bossRig.pose ? G.bossRig.pose.position.y : 0;
    return [[h.x,.1,h.z],[h.x,1.8,h.z],[b.x,.2,b.z],[b.x,4.55+lift,b.z]].every(p => { const v = G._projVec.set(...p).project(G.camera);
      return v.z < 1 && Math.abs(v.x) <= 1 && v.y >= -1 && v.y <= top; }); };
  window.calm = () => Object.assign(G.boss, {state:'stalk', rest:1e9, timer:1e9});
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        pass  # the page drops downloads when it closes


def old_file(ref, name):
    return subprocess.run(["git", "show", f"{ref}:docs/demos/floor-001/{name}"], cwd=ROOT, check=True,
                          capture_output=True).stdout.decode("utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ref")
    ref = parser.parse_args().ref
    failures = []

    def check(ok, label):
        print("ok  " if ok else "FAIL", label)
        if not ok:
            failures.append(label)

    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"])
        for name, screen in SCREENS.items():
            context = browser.new_context(**screen)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            html = old_file(ref, "boss.html") if ref else (ROOT / "docs/demos/floor-001/boss.html").read_text(encoding="utf-8")
            page.route("**/floor-001/boss.html*", lambda r: r.fulfill(
                body=html.replace("const game = new", "const game = window.game001 = new"), content_type="text/html; charset=utf-8"))
            if ref:
                js = old_file(ref, "game.js")
                page.route("**/floor-001/game.js*", lambda r: r.fulfill(body=js, content_type="text/javascript"))
            page.goto(f"http://127.0.0.1:{server.server_port}/demos/floor-001/boss.html", wait_until="domcontentloaded")
            page.wait_for_function("window.game001 && game001._sentinelsLoaded && game001.allyGlbRig", timeout=90000)

            page.wait_for_timeout(2500)
            check(page.evaluate("game001.state === 'menu' && game001.player.hp === 1000 && game001.elapsedFight === 0"),
                  f"{name}: nothing happens behind the start panel")
            start = page.locator("#btn-start")
            start.scroll_into_view_if_needed()
            box, view = start.bounding_box(), screen["viewport"]
            check(box["y"] >= 0 and box["y"] + box["height"] <= view["height"], f"{name}: the start button can be reached")
            start.click()
            check(page.evaluate("game001.state") == "playing", f"{name}: the start button starts the fight")
            page.evaluate(STEP)

            page.evaluate("calm(); steps(60)")
            near = page.evaluate("""() => { const G = game001; let least = 99, seen = true;
              for (const act of ['dodge', 'skill', 'attack', 'dodge', 'skill']) { G.player.invuln = 9; G._queueAction(act);
                steps(60, () => { least = Math.min(least, apart()); seen = seen && framed(); }); }
              return [least, seen]; }""")
            check(near[0] >= 1.79, f"{name}: dodges and lunges stop at the boss's body (nearest {near[0]:.2f} m)")
            check(near[1], f"{name}: hero and boss both stay in view up close")
            charge = page.evaluate("""() => { const G = game001; let least = 99, moved = 0, last = G.camera.position.clone();
              for (const phase of [1, 2]) { Object.assign(G.player, {x:0, z:4, invuln:99, action:'idle'});
                Object.assign(G.boss, {x:0, z:0, yaw:0, phase, state:'windup', attackType:'charge', timer:.5, hitApplied:false}); steps(1);
                last.copy(G.camera.position); steps(70, () => { least = Math.min(least, apart()); moved = Math.max(moved, last.distanceTo(G.camera.position)); last.copy(G.camera.position); }); calm(); }
              return [least, moved]; }""")
            check(charge[0] >= 1.79, f"{name}: a charge stops at the hero (nearest {charge[0]:.2f} m)")
            check(charge[1] < 1, f"{name}: the camera does not jump during a charge ({charge[1]:.2f} m a frame)")

            if name == "laptop":
                minion = page.evaluate("""() => { const G = game001; calm(); G.boss.x = 8; G.boss.z = 8; Object.assign(G.player, {x:-6.8, z:-9, action:'idle'}); let least = 99;
                  for (let i = 0; i < 240; i++) { G.player.z -= .1; steps(1); least = Math.min(least, Math.hypot(G.player.x+6.8, G.player.z+13)); } return least; }""")
                check(minion >= 1.2, f"the sentinels are solid (nearest {minion:.2f} m)")

                marks = page.evaluate("""() => { const G = game001; const out = [];
                  for (const kind of ['cleave', 'charge', 'slam']) { Object.assign(G.player, {x:0, z:4, invuln:99, action:'idle'});
                    Object.assign(G.boss, {x:0, z:0, yaw:0, phase:1, state:'windup', attackType:kind, timer:.7, hitApplied:false}); steps(6);
                    const m = G.telegraph; const dark = m && !G.parryGlint.visible; const pose = G.bossRig.rightArm.rotation.toArray().slice(0, 3).map(v => v.toFixed(1)).join();
                    const shown = m ? (m.visible && ['cleave', 'charge', 'slam'][m.material.uniforms.kind.value]) : 'ring';
                    steps(27); out.push([kind, shown, pose, !!(dark && G.parryGlint.visible)]); steps(60); calm(); }
                  return out; }""")
                check(all(k == shown for k, shown, _, _ in marks), f"each attack shows its own ground mark {[m[1] for m in marks]}")
                check(len({m[2] for m in marks}) == 3, "each attack holds the weapon differently")
                check(all(m[3] for m in marks), "the flash appears only when a parry will work")

                hits = page.evaluate("""() => { const G = game001; const out = {};
                  for (const w of ['sword', 'rapier', 'curved']) for (const act of ['attack', 'skill']) { G.weaponKey = w; calm();
                    Object.assign(G.boss, {x:0, z:0, phase:1, hp:4000}); Object.assign(G.player, {x:0, z:1.8, action:'idle'}); G.ally.attackCd = 99;
                    G._queueAction(act); steps(50); out[w+' '+act] = G.boss.hp < 4000; }
                  G.boss.hp = 4000; G.ally.attackCd = 0; G._triggerSwitch(); steps(120); out.ally = G.boss.hp < 4000; return out; }""")
                check(all(hits.values()), f"all weapons and the ally hit from the nearest distance {hits}")

                parry = page.evaluate("""() => { const G = game001; const out = [];
                  for (const phase of [1, 2]) for (const kind of ['cleave', 'charge', 'slam']) { G.shockwaves.length = 0; G.ally.aggroTimer = 0;
                    Object.assign(G.player, {x:0, z:4, hp:1000, invuln:0, parryWindow:0, action:'idle'});
                    Object.assign(G.boss, {x:0, z:0, yaw:0, phase, state:'windup', attackType:kind, timer:.7, hitApplied:false, target:'player'});
                    let pressed = false; const n = G.parryCount;
                    steps(75, () => { if (!pressed && G.parryGlint?.visible) { pressed = true; G._queueAction('parry'); } });
                    out.push(pressed && G.parryCount === n + 1 && G.player.hp === 1000); calm(); }
                  return out; }""")
                check(all(parry), f"parrying on the flash works for every attack {parry}")

            page.evaluate("""() => { const G = game001; G.press('Tab'); G._spawnShockwave(0, 0, 0xffffff, 10.5);
              Object.assign(G.player, {hp:1, invuln:0, parryWindow:0}); G._damagePlayer(5); }""")
            hp = page.evaluate("(() => { G = game001; G.player.hp = 1; const h = G.boss.hp; G._damagePlayer(5); return [G.state, G.player.hp, h === G.boss.hp]; })()")
            check(hp == ["defeat", 1, True], f"{name}: nothing hits while the defeat panel is open")
            page.locator("#btn-replay-lose").click()
            again = page.evaluate("[game001.lockOn, document.querySelector('#hud-lock').textContent, game001.shockwaves.length, game001.player.hp]")
            check(again == [True, "LOCK ON", 0, 1000], f"{name}: a retry starts locked on and clean {again}")
            check(not errors, f"{name}: no page errors {errors[:2]}")
            context.close()
        browser.close()
    server.shutdown()
    print(f"{len(failures)} failed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
