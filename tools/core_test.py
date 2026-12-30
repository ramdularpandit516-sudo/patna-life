"""Core life-sim loop regression test in real Chrome (software WebGL via SwiftShader).

Covers: new game + tutorial, movement, pause/resume, phone with 9 tabs, bank deposit/withdraw UI,
settings (graphics preset + English/Hindi language toggle), shop buy via real shop modal, item use from Bag,
vehicle enter/drive/exit (fuel burn), property rent via UI, enter home via phone, sleep to next day,
weather change, save + reload + Continue persistence, zero page errors.
Usage: python tools/core_test.py [url]
"""
import sys, time, json, os
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
LOGS, RESULTS = [], []

def log(*a): print(*a, flush=True)

def check(name, cond, extra=""):
    RESULTS.append({"name": name, "ok": bool(cond), "extra": str(extra)[:300]})
    log(("PASS " if cond else "FAIL ") + name + ((" | " + str(extra)[:300]) if extra else ""))

def ev(page, js, arg=None): return page.evaluate(js, arg)
def shot(page, name): page.screenshot(path=os.path.join(OUT, name + ".png"))
def prof(page, expr): return ev(page, f"(() => {{ const p = window.__patna.game.profile; return {expr}; }})()")

def click(page, sel, timeout=7000):
    page.wait_for_selector(sel, timeout=timeout)
    page.click(sel)

def wait_playing(page, timeout=10000):
    page.wait_for_function("() => window.__patna && window.__patna.game && window.__patna.game.state === 'playing'", timeout=timeout)

def tp(page, x, z, h=0.0, wait=600, yaw=None):
    ev(page, """([x,z,h,yaw]) => { const P = window.__patna, pl = P.game.player;
        pl.frozen = false; pl.inside = false; pl.sitting = false;
        P.teleport(x, z, h); if (yaw != null) pl.camYaw = yaw; }""", [x, z, h, yaw])
    page.wait_for_timeout(wait)

def tp_in(page, x, z, wait=600):
    ev(page, """([x,z]) => { const pl = window.__patna.game.player; pl.x = x; pl.z = z; pl.frozen = false; pl.sitting = false; pl.y = 0; }""", [x, z])
    page.wait_for_timeout(wait)

def prompt(page): return ev(page, "() => { const g = window.__patna.game; return g.promptInfo ? (g.promptInfo.label + ' | ' + (g.promptInfo.sub||'')) : ''; }")

def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720",
            "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
        ])
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        page.on("console", lambda m: LOGS.append(f"[{m.type}] {m.text[:400]}") if m.type == "error" else None)
        page.on("pageerror", lambda e: LOGS.append(f"[pageerror] {str(e)[:900]}"))
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
        log("boot:", ev(page, "window.__patnaError || 'ready'"))
        ev(page, "localStorage.clear()")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
        page.wait_for_function("window.__patna && window.__patna.state === 'menu'", timeout=20000)
        page.wait_for_timeout(500)

        # ---------------------------------------------------------- A. new game + tutorial
        try:
            click(page, '[data-act="play-new"]')
            page.wait_for_selector("#creator-name", timeout=5000)
            page.fill("#creator-name", "CoreTester")
            click(page, '[data-act="creator-start"]')
            wait_playing(page)
            tut = False
            try:
                page.wait_for_selector('[data-act="tutorial-ok"]', timeout=6000)
                tut = True
                shot(page, "core_tutorial")
                click(page, '[data-act="tutorial-ok"]')
            except Exception:
                pass
            page.wait_for_timeout(800)
            check("new game starts & tutorial shown", tut and ev(page, "() => !window.__patna.game.ui.overlayOpen()"),
                  ev(page, "() => window.__patna.game.state"))
            st0 = prof(page, "({ name: p.profile.name, cash: p.cash, rented: p.properties.rented.slice() })")
            check("starting profile: name, cash 2500, Fraser room rented",
                  st0["name"] == "CoreTester" and st0["cash"] == 2500 and "fraser_room" in st0["rented"], st0)
        except Exception as e:
            check("new game block", False, repr(e))

        # ---------------------------------------------------------- B. movement
        try:
            p0 = ev(page, "() => ({ x: window.__patna.game.player.x, z: window.__patna.game.player.z })")
            page.keyboard.down("w"); page.wait_for_timeout(2600); page.keyboard.up("w"); page.wait_for_timeout(400)
            p1 = ev(page, "() => ({ x: window.__patna.game.player.x, z: window.__patna.game.player.z })")
            dist = ((p1["x"] - p0["x"]) ** 2 + (p1["z"] - p0["z"]) ** 2) ** 0.5
            check("W key moves the player on foot", dist > 0.4, f"moved {dist:.2f} m")
        except Exception as e:
            check("movement block", False, repr(e))

        # ---------------------------------------------------------- C. pause / resume
        try:
            page.keyboard.press("Escape"); page.wait_for_timeout(500)
            st_paused = ev(page, "() => window.__patna.game.state")
            check("Escape pauses the game", st_paused == "paused", st_paused)
            click(page, '[data-act="pause-resume"]'); page.wait_for_timeout(500)
            st_play = ev(page, "() => window.__patna.game.state")
            check("Resume button returns to playing", st_play == "playing", st_play)
        except Exception as e:
            check("pause block", False, repr(e))

        # ---------------------------------------------------------- D. phone tabs + bank UI
        try:
            page.keyboard.press("Tab"); page.wait_for_timeout(700)
            ov = ev(page, "() => ({ type: window.__patna.game.ui.overlay.type, tabs: [...document.querySelectorAll('[data-act=\"phone-tab\"]')].map(e => e.getAttribute('data-tab')) })")
            check("Tab opens phone with 9 tabs", ov["type"] == "phone" and len(ov["tabs"]) == 9 and ov["tabs"][:3] == ["work", "story", "case"], ov["tabs"])
            click(page, '[data-act="phone-tab"][data-tab="bank"]'); page.wait_for_timeout(350)
            c0, b0 = prof(page, "[p.cash, p.bank]")
            page.fill("#bank-amount", "1000")
            click(page, '[data-act="bank-deposit"]'); page.wait_for_timeout(450)
            c1, b1 = prof(page, "[p.cash, p.bank]")
            check("bank deposit via phone UI", c1 == c0 - 1000 and b1 == b0 + 1000, [c0, b0, c1, b1])
            page.fill("#bank-amount", "400")
            click(page, '[data-act="bank-withdraw"]'); page.wait_for_timeout(450)
            c2, b2 = prof(page, "[p.cash, p.bank]")
            check("bank withdraw via phone UI", c2 == c1 + 400 and b2 == b1 - 400, [c1, b1, c2, b2])
            shot(page, "core_phone_bank")
        except Exception as e:
            check("phone/bank block", False, repr(e))

        # ---------------------------------------------------------- E. settings: graphics + language
        try:
            click(page, '[data-act="phone-tab"][data-tab="settings"]'); page.wait_for_timeout(400)
            page.select_option('select[data-change="set-gfx"]', "low"); page.wait_for_timeout(500)
            gfx = ev(page, "() => ({ s: window.__patna.game.settings.graphics, q: window.__patna.game.renderQuality && window.__patna.game.renderQuality.graphics })")
            check("graphics preset switch to Low", gfx["s"] == "low", gfx)
            click(page, '[data-act="lang-hi"]'); page.wait_for_timeout(600)
            hi = ev(page, "() => ({ lang: window.__patna.game.lang, txt: (document.querySelector('#phone-page') || document.body).innerText.slice(0, 200) })")
            has_dev = any(0x0900 <= ord(ch) <= 0x097F for ch in hi["txt"])
            check("language toggle to Hindi updates UI", hi["lang"] == "hi" and has_dev, hi["txt"][:60].replace("\n", " / "))
            shot(page, "core_phone_settings_hi")
            click(page, '[data-act="lang-en"]'); page.wait_for_timeout(500)
            check("language toggle back to English", ev(page, "() => window.__patna.game.lang") == "en")
            page.keyboard.press("Escape"); page.wait_for_timeout(500)
            check("Escape closes phone", ev(page, "() => !window.__patna.game.ui.overlayOpen()"))
        except Exception as e:
            check("settings block", False, repr(e))

        # ---------------------------------------------------------- F. shop buy via real shop modal + item use
        try:
            ev(page, "() => window.__patna.game.ui.openModal({ kind: 'shop', shopId: 'chai' })")
            page.wait_for_selector('[data-act="shop-buy"][data-item="chai"]', timeout=5000)
            shot(page, "core_shop_chai")
            c0 = prof(page, "p.cash"); q0 = prof(page, "p.inventory.chai || 0")
            click(page, '[data-act="shop-buy"][data-item="chai"]'); page.wait_for_timeout(450)
            c1 = prof(page, "p.cash"); q1 = prof(page, "p.inventory.chai || 0")
            check("shop modal buys chai", q1 == q0 + 1 and c1 < c0, [c0, c1, q0, q1])
            page.keyboard.press("Escape"); page.wait_for_timeout(400)
            # use item from Bag tab
            ev(page, "() => { window.__patna.game.profile.energy = 50; }")
            page.keyboard.press("Tab"); page.wait_for_timeout(600)
            click(page, '[data-act="phone-tab"][data-tab="bag"]'); page.wait_for_timeout(400)
            e0 = prof(page, "p.energy")
            click(page, '[data-act="item-use"][data-item="chai"]'); page.wait_for_timeout(450)
            e1 = prof(page, "p.energy"); q2 = prof(page, "p.inventory.chai || 0")
            check("item use from Bag restores energy & consumes item", e1 > e0 and q2 == q1 - 1, [e0, e1, q1, q2])
            page.keyboard.press("Escape"); page.wait_for_timeout(400)
        except Exception as e:
            check("shop/item block", False, repr(e))

        # ---------------------------------------------------------- G. vehicle enter / drive / exit
        try:
            v = ev(page, "() => { const vs = window.__patna.game.vehicleSys; const v = vs.vehicles.find(v => v.kind === 'parked' && v.type === 'scooter') || vs.vehicles.find(v => v.kind === 'parked' && v.type !== 'taxi_auto'); return v ? { x: v.x, z: v.z, type: v.type, fuel: v.fuel } : null; }")
            log("vehicle:", v)
            tp(page, v["x"] + 0.9, v["z"] + 0.4, 0.0, wait=800)
            pr = prompt(page)
            page.keyboard.press("f"); page.wait_for_timeout(650)
            drv = ev(page, "() => { const vs = window.__patna.game.vehicleSys; return vs.driving ? { type: vs.driving.type, fuel: vs.driving.fuel } : null; }")
            check("F enters nearest parked vehicle", drv and drv["type"] == v["type"], [pr, drv])
            f0 = drv["fuel"]
            page.keyboard.down("w"); page.wait_for_timeout(2400); page.keyboard.up("w"); page.wait_for_timeout(300)
            st = ev(page, "() => { const vs = window.__patna.game.vehicleSys, v = vs.driving; return v ? { speed: v.speed, fuel: v.fuel, x: v.x, z: v.z } : null; }")
            check("holding W accelerates the vehicle & burns fuel", st and st["speed"] > 0.5 and st["fuel"] < f0, st)
            shot(page, "core_drive")
            page.keyboard.press("f"); page.wait_for_timeout(550)
            check("F exits the vehicle", ev(page, "() => !window.__patna.game.vehicleSys.driving"))
        except Exception as e:
            check("vehicle block", False, repr(e))

        # ---------------------------------------------------------- H. property rent via phone, enter home, sleep
        try:
            # move test funds to cash (legit receive + withdraw actions)
            ev(page, "() => window.__patna.applyAction({ type: 'receive', amount: 6000, from: 'Test' })")
            ev(page, "() => window.__patna.applyAction({ type: 'withdraw', amount: 3500 })")
            c0 = prof(page, "p.cash")
            page.keyboard.press("Tab"); page.wait_for_timeout(650)
            click(page, '[data-act="phone-tab"][data-tab="ghar"]'); page.wait_for_timeout(450)
            page.wait_for_selector('[data-act="prop-rent"][data-id="kankarbagh_niwas"]', timeout=5000)
            click(page, '[data-act="prop-rent"][data-id="kankarbagh_niwas"]'); page.wait_for_timeout(550)
            r = prof(page, "({ rented: p.properties.rented.slice(), cash: p.cash })")
            check("rent Kankarbagh Niwas via phone UI (deposit+first day charged)", "kankarbagh_niwas" in r["rented"] and r["cash"] == c0 - 2720, [r["rented"], c0, r["cash"]])
            shot(page, "core_phone_ghar")
            page.keyboard.press("Escape"); page.wait_for_timeout(400)
            # walk to the Fraser Road room and enter via phone Ghar tab
            tp(page, -900, -150, 0.6, wait=700)
            page.keyboard.press("Tab"); page.wait_for_timeout(600)
            ev(page, "() => { const b = document.querySelector('[data-act=\"phone-tab\"][data-tab=\"ghar\"]'); if (b && !b.classList.contains('on')) b.click(); }")
            page.wait_for_timeout(400)
            page.wait_for_selector('[data-act="prop-enter"][data-id="fraser_room"]', timeout=5000)
            click(page, '[data-act="prop-enter"][data-id="fraser_room"]'); page.wait_for_timeout(800)
            inside = ev(page, "() => ({ in: window.__patna.game.player.inside, prop: window.__patna.game.interior.propId })")
            check("enter rented room from phone Ghar tab", inside["in"] and inside["prop"] == "fraser_room", inside)
            shot(page, "core_room_inside")
            bed = ev(page, "() => ({ x: window.__patna.game.interior.room.bedX, z: window.__patna.game.interior.room.bedZ })")
            tp_in(page, bed["x"], bed["z"] + 0.55, 700)
            pr = prompt(page)
            day0 = prof(page, "p.clock.day"); en0 = prof(page, "p.energy")
            page.keyboard.press("e"); page.wait_for_timeout(900)
            day1 = prof(page, "p.clock.day"); en1 = prof(page, "p.energy"); hr = prof(page, "p.clock.minutes")
            check("sleep in bed advances to next day and restores energy", day1 == day0 + 1 and en1 >= 90 and abs(hr - 360) < 30, [day0, day1, en0, en1, hr])
            ev(page, "() => { if (window.__patna.game.player.inside) window.__patna.game.interior.exit(); }")
            page.wait_for_timeout(500)
        except Exception as e:
            check("property/sleep block", False, repr(e))

        # ---------------------------------------------------------- I. weather
        try:
            ev(page, "() => window.__patna.setWeather('rain')"); page.wait_for_timeout(900)
            w = ev(page, "() => { const w = window.__patna.game.weather; return { id: w.cur.id, rain: w.cur.rain, wet: +w.wetness.toFixed(3) }; }")
            check("weather switches to rain", w["id"] == "rain" and (w["rain"] or 0) > 0, w)
            shot(page, "core_weather_rain")
        except Exception as e:
            check("weather block", False, repr(e))

        # ---------------------------------------------------------- J. save + reload + Continue
        try:
            ev(page, "() => window.__patna.game.save()")
            before = prof(page, "({ cash: p.cash, bank: p.bank, rented: p.properties.rented.slice(), day: p.clock.day, lang: window.__patna.game.lang })")
            page.reload(wait_until="domcontentloaded")
            page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
            page.wait_for_function("window.__patna && window.__patna.state === 'menu'", timeout=20000)
            page.wait_for_timeout(400)
            click(page, '[data-act="play-continue"]')
            wait_playing(page)
            page.wait_for_timeout(700)
            after = prof(page, "({ cash: p.cash, bank: p.bank, rented: p.properties.rented.slice(), day: p.clock.day, name: p.profile.name })")
            check("save + reload + Continue restores money, home, day, name",
                  after["cash"] == before["cash"] and after["bank"] == before["bank"] and after["day"] == before["day"]
                  and "kankarbagh_niwas" in after["rented"] and after["name"] == "CoreTester", {"before": before, "after": after})
        except Exception as e:
            check("persistence block", False, repr(e))

        errs = ev(page, "() => ({ errs: window.__patna.errors, _errs: window.__patna._errs || [], loop: window.__patnaLoopError || null })")
        bad = [l for l in LOGS if l.startswith("[error]") or l.startswith("[pageerror]")]
        check("no page errors", not errs["errs"] and not errs["_errs"] and not errs["loop"] and not bad, {"errs": errs, "logs": bad[:5]})
        fps = ev(page, "() => +window.__patna.game.fps.toFixed(1)")
        log("fps (software swiftshader):", fps)
        browser.close()

    passed = sum(1 for r in RESULTS if r["ok"]); total = len(RESULTS)
    log(f"\n==== CORE TEST: {passed}/{total} passed ====")
    for r in RESULTS:
        if not r["ok"]: log("  FAILED:", r["name"], "|", r["extra"])
    with open(os.path.join(OUT, "core_test_result.json"), "w", encoding="utf-8") as f:
        json.dump({"passed": passed, "total": total, "results": RESULTS}, f, indent=1, ensure_ascii=False)
    return 0 if passed == total else 1

if __name__ == "__main__":
    sys.exit(main())
