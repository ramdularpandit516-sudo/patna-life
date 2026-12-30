"""End-to-end gameplay test in real Chrome (software WebGL via SwiftShader).
Usage: python tools/play_test.py [url] [stage]
"""
import sys, time, json, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
STAGE = sys.argv[2] if len(sys.argv) > 2 else "all"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)

LOGS = []
def log(*a):
    print(*a, flush=True)

def ev(page, js, arg=None):
    return page.evaluate(js, arg)

def shot(page, name):
    page.screenshot(path=os.path.join(OUT, name + ".png"))

def click(page, act, extra=""):
    sel = f'[data-act="{act}"]{extra}'
    page.wait_for_selector(sel, timeout=8000)
    page.click(sel)

def state(page):
    return ev(page, """() => {
      const P = window.__patna, g = P.game, pl = g.player, p = g.profile;
      return {
        state: g.state, errs: P.errors, _errs: P._errs || null, loopErr: window.__patnaLoopError || null,
        overlay: g.ui ? g.ui.overlay.type : null, modal: g.ui && g.ui.modal ? g.ui.modal.kind : null, phoneTab: g.ui ? g.ui.phoneTab : null,
        player: pl ? { x: +pl.x.toFixed(2), z: +pl.z.toFixed(2), inside: !!pl.inside, mode: pl.mode, sitting: !!pl.sitting, dist: +(g.vehicleSys && g.vehicleSys.driving ? 0 : 0).toFixed(1) } : null,
        driving: !!(g.vehicleSys && g.vehicleSys.driving), vtype: g.vehicleSys && g.vehicleSys.driving ? g.vehicleSys.driving.type : null,
        prompt: g.promptInfo, hud: g.hud, clock: p ? { day: p.clock.day, min: +p.clock.minutes.toFixed(1) } : null,
        cash: p ? p.cash : null, bank: p ? p.bank : null, fps: g.fps ? +g.fps.toFixed(1) : null,
        job: p ? p.job.active : null, chips: g.jobs ? { hint: g.jobs.hint, progress: g.jobs.progress, active: g.jobs.active } : null,
        inside: g.interior ? { propId: g.interior.propId, lightOn: g.interior.state ? g.interior.state.lightOn : null } : null,
        seen: p ? p.seenLandmarks.length : null, coop: g.coop ? { status: g.coop.status, room: g.coop.room, isHost: g.coop.isHost, peers: g.coop.peers.size } : null,
        weather: g.weather ? { id: g.weather.cur.id, wet: +g.weather.wetness.toFixed(2), rain: g.weather.cur.rain } : null,
      };
    }""")

def boot(page):
    page.on("console", lambda m: LOGS.append(f"[{m.type}] {m.text[:500]}"))
    page.on("pageerror", lambda e: LOGS.append(f"[pageerror] {str(e)[:900]}"))
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
    page.wait_for_timeout(600)

def enter_game(page, name="Tester"):
    ev(page, "localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
    page.wait_for_timeout(500)
    click(page, "play-new")
    page.wait_for_selector("#creator-name", timeout=5000)
    page.fill("#creator-name", name)
    page.wait_for_timeout(200)
    shot(page, "02_creator")
    click(page, "creator-start")
    page.wait_for_function("window.__patna.game.state === 'playing'", timeout=8000)
    # close tutorial modal when it appears
    try:
        page.wait_for_selector('[data-act="tutorial-ok"]', timeout=6000)
        shot(page, "03_tutorial")
        page.click('[data-act="tutorial-ok"]')
        page.wait_for_timeout(500)
    except Exception as e:
        log("tutorial close err", e)
    page.wait_for_timeout(1500)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720",
        ])
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        boot(page)
        log("BOOT ok", ev(page, "window.__patnaError || 'ready'"))
        enter_game(page)
        st = state(page)
        log("ENTER", json.dumps(st))
        shot(page, "04_spawn")
        if st.get("_errs") or st.get("errs") or st.get("loopErr"):
            log("ERRORS AFTER SPAWN", st.get("errs"), st.get("_errs"), st.get("loopErr"))
        # look at logs
        bad = [l for l in LOGS if l.startswith("[error]") or l.startswith("[pageerror]")]
        for l in bad[:12]:
            log("LOG", l)
        page.wait_for_timeout(500)
        browser.close()

if __name__ == "__main__":
    main()
