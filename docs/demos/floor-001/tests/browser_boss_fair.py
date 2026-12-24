"""Floor 1 boss fight: hits only where drawn, parry at any step size, marks and hero stay readable, nothing leaks.

  python docs/demos/floor-001/tests/browser_boss_fair.py                  # working tree
  python docs/demos/floor-001/tests/browser_boss_fair.py --ref HEAD~1     # the game files of another commit
  add --shots DIR to save the platform and circling pictures

The page's own update methods are stepped with a chosen step size, so frame rate does not depend on this computer.
"""
import argparse
import base64
import functools
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

from browser_boss import ROOT, SCREENS, Quiet, Server, old_file

FILES = ("game.js", "boss-fight.js")
RATES = [20, 24, 24.1, 30, 60, 144]
SETUP = """() => {
  const G = window.game001; G._loop = () => {}; G.still = true; G.budget.sample = () => {};
  Object.assign(G.ally, {aggroTimer:0, attackCd:1e9});
  window.go = (dt, n, each) => { for (let i = 0; i < n; i++) { G.elapsedFight += dt; G.hitstopTimer = 0;
    G._updatePlayer(dt); G._updateBoss(dt); G._updateVfx(dt, G.elapsedFight); G._updateCamera(dt, G.elapsedFight); if (each && each(i) === false) break; } };
  window.set = (hero, boss) => { G.state = 'playing'; G.boss.target = 'player'; G.inputBuffer = null;
    for (const s of G.shockwaves) G.scene.remove(s.mesh); G.shockwaves.length = 0;
    Object.assign(G.player, {hp:1000, invuln:0, parryWindow:0, action:'idle', timer:0}, hero);
    Object.assign(G.boss, {hp:4000, phase:1, yaw:0, state:'stalk', rest:1e9, timer:1e9, hitApplied:false}, boss); };
  window.pixels = () => { const gl = G.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(w*h*4);
    G.composer.render(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  window.differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]) > 24) n++; return n; };
  window.shows = (object) => { const was = object.visible, a = pixels(); object.visible = false; const b = pixels(); object.visible = was; return differ(a, b); };
}"""

GUARD = """rates => rates.map(rate => { const G = game001, out = [];
  // Same distances twice: with a sentinel in the lane, and on open floor.
  for (const [x, z] of [[-6.8, -9.9], [6, 4]]) { set({x, z:z-4.36}, {x, z, yaw:Math.PI, state:'windup', attackType:'charge', timer:.2});
    go(1/rate, Math.ceil(.9*rate)); out.push(G.player.hp); }
  return out; })"""

PARRY = """rates => rates.map(rate => { const G = game001, dt = 1/rate, bad = [];
  for (const phase of [1, 2]) for (const kind of ['cleave', 'charge', 'slam']) for (const d of [1.8, 3, 4.4]) for (let j = 0; j < 8; j++) {
    set({x:0, z:d}, {x:0, z:0, phase, state:'windup', attackType:kind, timer:.7 + j*dt/8});
    let pressed = false; const before = G.parryCount;
    go(dt, Math.ceil(1.5*rate), () => { if (!pressed && G.parryGlint.visible) { pressed = true; G._queueAction('parry'); } });
    if (G.parryCount !== before + 1 || G.player.hp !== 1000) bad.push([kind, phase, d, j].join(' ')); }
  return bad; })"""

WAVE = """rates => rates.map(rate => [3, 9, 10.4, 10.6, 11.6].map(d => { const G = game001; set({x:d-6, z:0}, {x:-6, z:0});
  G._spawnShockwave(-6, 0, 0xe13d52, 10.5); for (let i = 0; i < 1.2*rate; i++) { G.player.invuln = 0; G._updateVfx(1/rate, 0); }
  return G.player.hp < 1000; }))"""

PLATFORM = """() => { const G = game001;
  // The boss stands on the north platform and sweeps towards the hall, or on open floor as a yardstick.
  const at = z => { set({x:0, z:z+4.4, invuln:99}, {x:0, z}); go(1/60, 120); Object.assign(G.boss, {state:'windup', attackType:'cleave', timer:.6}); go(1/60, 6); return shows(G.telegraph); };
  const floor = at(-2), platform = at(-15); return [platform, floor]; }"""

CIRCLE = """() => { const G = game001; set({x:0, z:1.9, invuln:99}, {x:0, z:0}); G.lockOn = true; go(1/60, 90);
  // Run round him as fast as the hero can, and keep the moment he is most directly in the way.
  let least = 99, keep = null, a = 0;
  for (let i = 0; i < 240; i++) { a += 7.4/1.9/60; Object.assign(G.player, {x:Math.sin(a)*1.9, z:Math.cos(a)*1.9}); go(1/60, 1);
    const c = G.camera.position, p = G.player, l = Math.hypot(p.x-c.x, p.z-c.z), t = -(c.x*(p.x-c.x) + c.z*(p.z-c.z))/l/l;
    const off = Math.hypot(c.x+(p.x-c.x)*t, c.z+(p.z-c.z)*t);
    if (t > 0 && t < 1 && off < least) { least = off; keep = i; } }
  a = 0; set({x:0, z:1.9, invuln:99}, {x:0, z:0}); G.duelCam.reset(); go(1/60, 90);
  for (let i = 0; i <= keep; i++) { a += 7.4/1.9/60; Object.assign(G.player, {x:Math.sin(a)*1.9, z:Math.cos(a)*1.9}); go(1/60, 1); }
  const seen = shows(G.playerRig.root); const pose = G.bossRig.root; pose.visible = false; const whole = shows(G.playerRig.root); pose.visible = true; pixels();
  return [seen, whole, least]; }"""

MEMORY = """() => { const G = game001, counts = [];
  for (let fight = 0; fight < 6; fight++) { G.startFight(); for (let k = 0; k < 4; k++) { Object.assign(G.boss, {x:0, z:0, state:'windup', attackType:'slam', timer:.05, hitApplied:false}); G.player.hp = 1000;
      go(1/30, 45, () => { G.renderer.render(G.scene, G.camera); }); }
    // Leave while a wave is still on the floor.
    G._spawnShockwave(0, 0, 0xe13d52, 10.5); G._spawnPolygonShatter(0, 0); G.renderer.render(G.scene, G.camera);
    G.startFight(); G.state = 'menu'; go(1/30, 130, () => { G._updateVfx(1/30, 0); }); G.renderer.render(G.scene, G.camera); counts.push([G.renderer.info.memory.geometries, G.renderer.info.memory.textures, G.scene.children.length]); }
  return counts; }"""


def serve(body, route):
    route.fulfill(body=body, content_type="text/javascript")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ref")
    parser.add_argument("--shots")
    args = parser.parse_args()
    failures = []

    def check(ok, label):
        print("ok  " if ok else "FAIL", label)
        if not ok:
            failures.append(label)

    def shot(page, name):
        if args.shots:
            data = page.evaluate("(() => { game001.composer.render(); return game001.canvas.toDataURL('image/jpeg', .9); })()")
            (pathlib.Path(args.shots) / f"{name}.jpg").write_bytes(base64.b64decode(data.split(",")[1]))

    server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"])
        for name in ("laptop", "portrait"):
            context = browser.new_context(**SCREENS[name])
            page = context.new_page()
            html = (ROOT / "docs/demos/floor-001/boss.html").read_text(encoding="utf-8")
            page.route("**/floor-001/boss.html*", lambda r: r.fulfill(
                body=html.replace("const game = new", "const game = window.game001 = new"), content_type="text/html; charset=utf-8"))
            if args.ref:
                for file in FILES:
                    page.route(f"**/floor-001/{file}*", functools.partial(serve, old_file(args.ref, file)))
            page.goto(f"http://127.0.0.1:{server.server_port}/demos/floor-001/boss.html", wait_until="domcontentloaded", timeout=120000)
            page.wait_for_function("window.game001 && game001._sentinelsLoaded && game001.allyGlbRig", timeout=180000)
            page.locator("#btn-start").click()
            page.evaluate(SETUP)
            if name == "laptop":
                for rate, (guarded, open_floor) in zip(RATES, page.evaluate(GUARD, RATES)):
                    check(guarded == 1000 and open_floor < 1000, f"{rate}/s: a charge stopped by a sentinel misses the far hero ({guarded}), a free one hits ({open_floor})")
                for rate, bad in zip(RATES, page.evaluate(PARRY, RATES)):
                    check(not bad, f"{rate}/s: parry on the gold edge always holds, {len(bad)} of 144 lost {bad[:2]}")
                for rate, hits in zip(RATES, page.evaluate(WAVE, RATES)):
                    check(hits == [True, True, True, False, False], f"{rate}/s: the shock wave hurts inside its outer ring only {hits}")
            platform, floor = page.evaluate(PLATFORM)
            shot(page, f"platform_{name}")
            check(platform > floor * 0.7, f"{name}: the sweep's mark shows on the north platform ({platform} px, open floor {floor} px)")
            seen, whole, off = page.evaluate(CIRCLE)
            shot(page, f"circle_{name}")
            check(off < 0.6 and seen > whole * 0.4, f"{name}: the hero shows through the boss while circling ({seen} of {whole} px, line passes {off:.2f} m from his centre)")
            if name == "laptop":
                counts = page.evaluate(MEMORY)
                check(counts[1] == counts[-1], f"geometry, texture and object counts stay level over fights {counts}")
            context.close()
        browser.close()
    server.shutdown()
    print(f"{len(failures)} failed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
