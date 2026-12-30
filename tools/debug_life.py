import sys, time, json, os
try: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception: pass
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
URL = "http://localhost:5173/"

with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--window-size=1280,720"])
    ctx = b.new_context(viewport={"width":1280,"height":720})
    page = ctx.new_page()
    logs = []
    page.on("console", lambda m: logs.append(f"[{m.type}] {m.text[:300]}") if m.type == "error" else None)
    page.on("pageerror", lambda e: logs.append(f"[pageerror] {str(e)[:600]}"))
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
    ev = page.evaluate
    page.wait_for_function("window.__patna && window.__patna.state === 'menu'", timeout=15000)
    page.wait_for_timeout(400)
    page.click('[data-act="play-new"]'); page.wait_for_selector("#creator-name"); page.fill("#creator-name", "Debug")
    page.click('[data-act="creator-start"]')
    page.wait_for_function("window.__patna.game.state === 'playing'", timeout=10000)
    try:
        page.wait_for_selector('[data-act="tutorial-ok"]', timeout=5000); page.click('[data-act="tutorial-ok"]')
    except Exception: pass
    page.wait_for_timeout(800)
    ev("window.__patna.applyAction({type:'receive', amount: 42000, from:'Test'})")
    print("receive result/cash:", ev("() => ({cash: window.__patna.profile.cash, bank: window.__patna.profile.bank})"))

    # --- 1. auto ride timing
    ev("window.__patna.setTime(11.5)")
    taxi = ev("() => { const t = window.__patna.game.life._taxi(); return [t.x, t.z, t.kind, t.type]; }")
    print("taxi:", taxi)
    ev("([x,z]) => { const pl = window.__patna.game.player; pl.frozen=false; pl.inside=false; window.__patna.teleport(x+2.0, z+1.0, 0.5); pl.camYaw = 0.5; }", [taxi[0], taxi[1]])
    page.wait_for_timeout(700)
    print("prompt at stand:", ev("() => window.__patna.game.promptInfo && window.__patna.game.promptInfo.label"))
    page.keyboard.press("e"); page.wait_for_timeout(600)
    print("modal:", ev("() => window.__patna.game.ui.modal && window.__patna.game.ui.modal.kind"))
    # pick junction
    ev("() => { const s = window.__patna.game.life.autoState; window.__patna.game.life.chooseAutoDest(s.dests.findIndex(d=>d.id==='junction')); }")
    page.wait_for_timeout(200)
    print("auto state:", ev("() => { const s = window.__patna.game.life.autoState; return s && {confirm:s.confirm, dest:s.dests[s.confirm]}; }"))
    ev("() => window.__patna.game.life.confirmAuto(true)")
    t0 = time.time()
    for i in range(8):
        print(f"t+{time.time()-t0:.2f}s", ev("() => { const l = window.__patna.game.life, pl = window.__patna.game.player, t = l._taxi(); return { ride: l.ride ? {seg:l.ride.seg, t:l.ride.t, n:l.ride.pts.length, total:l.ride.total, dst:l.ride.dest.id} : null, pl:[+pl.x.toFixed(1),+pl.z.toFixed(1)], taxi:[+t.x.toFixed(1),+t.z.toFixed(1)], frozen: pl.frozen }; }"))
        page.wait_for_timeout(250)
    # wait till done
    t0 = time.time()
    while time.time() - t0 < 40:
        if ev("() => !window.__patna.game.life.ride"): break
        page.wait_for_timeout(500)
    print("ride finished after", round(time.time()-t0, 2), "pos:", ev("() => { const pl=window.__patna.game.player, t=window.__patna.game.life._taxi(); return {pl:[+pl.x.toFixed(1),+pl.z.toFixed(1)], taxi:[+t.x.toFixed(1),+t.z.toFixed(1)]}; }"))

    # --- 2. company / jobs
    ev("window.__patna.setTime(11.5)")
    d = ev("() => window.__patna.game.life.doors.company")
    ev("([x,z]) => { const pl = window.__patna.game.player; pl.frozen=false; pl.inside=false; window.__patna.teleport(x+0.8, z+0.8, 0.3); pl.camYaw=0.3; }", d)
    page.wait_for_timeout(700)
    print("company prompt:", ev("() => window.__patna.game.promptInfo && window.__patna.game.promptInfo.label"))
    page.keyboard.press("e"); page.wait_for_timeout(700)
    print("inside:", ev("() => ({pub: window.__patna.game.interior.publicId, in: window.__patna.game.player.inside})"))
    # set HR passed via interview api? do interview via life
    ev("() => window.__patna.game.life.openInterview()"); page.wait_for_timeout(500)
    for ans in [1, 2, 1]:
        page.click(f'[data-act="iv-ans"][data-i="{ans}"]'); page.wait_for_timeout(350)
    print("interview result:", ev("() => ({r: window.__patna.game.life.interview.result, passed: window.__patna.profile.career.interviewPassed})"))
    page.click('[data-act="iv-start"]'); page.wait_for_timeout(1000)
    print("after iv-start:", ev("""() => { const g = window.__patna.game, pl = g.player, j = g.jobs; return {
      inside: pl.inside, pl: [+pl.x.toFixed(1), +pl.z.toFixed(1)], active: !!j.active, target: j.target, hint: j.hint,
      progress: j.progress, total: j.progressTotal, jobPos: g.jobs.job && g.jobs.job.pos, radius: j.target && j.target.radius,
      state: g.state, overlay: g.ui.overlayOpen() }; }"""))
    ev("() => window.__patna.game.jobs.beginTask()")
    for i in range(4):
        page.wait_for_timeout(900)
        print(f"  job +{(i+1)*0.9:.1f}s:", ev("() => { const g = window.__patna.game, j = g.jobs; return {p: j.progress, total: j.progressTotal, hint: j.hint, step: g.profile.job.active && g.profile.job.active.step, act: !!g.profile.job.active, active: !!j.active}; }"))

    # --- 3. arrest
    ev("() => { const j = window.__patna.game.profile.justice; j.wanted = 1; j.status='wanted'; j.crimes=[{type:'theft', shopId:'chai', at: 100, loot: 150}]; j.inJail=false; }")
    ev("() => { const pl = window.__patna.game.player; pl.inside=false; pl.frozen=false; window.__patna.teleport(-179, -345, 0); }")
    for i in range(6):
        page.wait_for_timeout(600)
        print("arrest check:", ev("""() => { const g = window.__patna.game, pl=g.player, p=g.profile, l=g.life, np=g.npcs.named.find(n=>n.id==='thana_incharge');
          return { pl:[+pl.x.toFixed(1),+pl.z.toFixed(1)], npc: np ? [np.x, np.z] : null, pp: l._policePos(), ar: l._arresting, j: {w:p.justice.wanted, inJ:p.justice.inJail, oc:p.justice.openCase}, pub:g.interior.publicId, inside:pl.inside, frozen:pl.frozen, ov:g.ui.overlayOpen(), st:g.state }; }"""))
    print("errors:", ev("() => window.__patna.errors"))
    print("logs:", logs[:6])
    b.close()
