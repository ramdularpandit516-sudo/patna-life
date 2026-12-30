"""End-to-end test of the life systems in real Chrome (software WebGL): public interiors + sitting,
auto ride with real roads, theft/FIR/jail/bail, court hearing/fine, combat, skills, interview, office shift,
laptop work, story ending and save/reload persistence."""
import sys, time, json, os, math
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
def click(page, sel, timeout=6000):
    page.wait_for_selector(sel, timeout=timeout)
    page.click(sel)

def enter_game(page, name="LifeTester"):
    ev(page, "localStorage.clear()")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
    page.wait_for_function("window.__patna && window.__patna.state === 'menu'", timeout=20000)
    w(page, 400)
    click(page, '[data-act="play-new"]')
    page.wait_for_selector("#creator-name", timeout=5000)
    page.fill("#creator-name", name)
    click(page, '[data-act="creator-start"]')
    page.wait_for_function("window.__patna.game.state === 'playing'", timeout=10000)
    try:
        page.wait_for_selector('[data-act="tutorial-ok"]', timeout=6000)
        page.click('[data-act="tutorial-ok"]')
    except Exception:
        pass
    w(page, 900)

def tp(page, x, z, h=0.0, wait=550, yaw=None):
    ev(page, """([x,z,h,yaw]) => { const P = window.__patna, pl = P.game.player;
        pl.frozen = false; pl.inside = false; pl.sitting = false;
        P.teleport(x, z, h); if (yaw != null) pl.camYaw = yaw; }""", [x, z, h, yaw])
    w(page, wait)

def tp_in(page, x, z, wait=600):
    ev(page, """([x,z]) => { const pl = window.__patna.game.player; pl.x = x; pl.z = z; pl.frozen = false; pl.sitting = false; pl.y = 0; }""", [x, z])
    w(page, wait)

def prompt(page): return ev(page, "() => { const g = window.__patna.game; return g.promptInfo ? (g.promptInfo.label + ' | ' + (g.promptInfo.sub||'')) : ''; }")
def prof(page, expr): return ev(page, f"(() => {{ const p = window.__patna.game.profile; return {expr}; }})()")

def press_e(page, wait=700):
    page.keyboard.press("e"); w(page, wait)

def wait_prompt(page, needle, timeout=8):
    t0 = time.time(); p = ""
    while time.time() - t0 < timeout:
        p = prompt(page)
        if needle in p: return p
        w(page, 250)
    return p

def w(page, ms=0, n=2):
    """Wait `ms` wall time, then for `n` rendered frames (software WebGL frames can take >1s in dense areas)."""
    if ms:
        page.wait_for_timeout(ms)
    try:
        page.evaluate("""(n) => new Promise(res => {
            let k = n; const to = setTimeout(() => res(), 15000);
            const f = () => { if (--k <= 0) { clearTimeout(to); res(); } else requestAnimationFrame(f); };
            requestAnimationFrame(f);
        })""", n)
    except Exception:
        pass


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720",
            "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
        ])
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        page.on("console", lambda m: LOGS.append(f"[{m.type}] {m.text[:400]}") if m.type in ("error",) else None)
        page.on("pageerror", lambda e: LOGS.append(f"[pageerror] {str(e)[:900]}"))
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
        log("boot:", ev(page, "window.__patnaError || 'ready'"))
        enter_game(page)
        ev(page, "window.__patna.applyAction({type:'receive', amount: 42000, from:'Test'})")
        ev(page, "window.__patna.setTime(10.5)")
        ev(page, "window.__patna.game.profile.energy = 100")
        doors = ev(page, "() => window.__patna.game.life.doors")
        log("doors:", json.dumps(doors))

        # ---------------------------------------------------------- A. station waiting hall
        try:
            st = doors["station"]
            tp(page, st[0] + 1.2, st[1] + 0.6, 0.5, wait=700)
            pr = wait_prompt(page, "Patna Junction"); check("station door prompt", "Patna Junction" in pr, pr)
            press_e(page)
            inside = ev(page, "() => ({ in: window.__patna.game.player.inside, pub: window.__patna.game.interior.publicId })")
            check("enter station waiting hall", inside["in"] and inside["pub"] == "station", inside)
            shot(page, "life_station_inside")
            # sit on a bench
            sp = ev(page, "() => window.__patna.game.interior.sitSpots[0]")
            tp_in(page, sp["x"], sp["z"] + 0.25); pr = prompt(page)
            check("bench sit prompt", "Sit" in pr or "बैठ" in pr, pr)
            press_e(page); check("sat on station bench", ev(page, "() => window.__patna.game.player.sitting") is True)
            page.keyboard.down("w"); w(page, 450); page.keyboard.up("w"); w(page, 400)
            check("stand up by moving", ev(page, "() => window.__patna.game.player.sitting") is False)
            # ticket counter
            cash0 = prof(page, "p.cash")
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'ticket')")
            tp_in(page, sp["x"] + 1.3, sp["z"] + 0.2, 700); pr = prompt(page)
            check("ticket counter prompt", "Ticket counter" in pr, pr)
            press_e(page)
            check("bought platform ticket", prof(page, "p.inventory.platform_ticket") == 1 and prof(page, "p.cash") == cash0 - 10, prof(page, "[p.cash, p.inventory.platform_ticket]"))
            # tea stall
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'tea')")
            tp_in(page, sp["x"], sp["z"] + 0.2, 700); pr = prompt(page)
            if "Tea stall" in pr: press_e(page)
            check("station tea stall", prof(page, "p.inventory.chai || 0") >= 1, prompt(page))
            # exit via the door interactable
            ex = ev(page, "() => ({ x: 0, z: window.__patna.game.interior.hz - 0.95 })")
            tp_in(page, ex["x"], ex["z"], 650); pr = prompt(page)
            press_e(page, wait=900)
            check("exit station via door", ev(page, "() => window.__patna.game.player.inside") is False, pr)
        except Exception as e:
            check("station block", False, repr(e))

        # ---------------------------------------------------------- B. auto ride
        try:
            ev(page, "window.__patna.setTime(11.5)")
            taxi = ev(page, "() => { const t = window.__patna.game.life._taxi(); return t ? [t.x, t.z] : null; }")
            check("taxi_auto present", taxi is not None, taxi)
            tp(page, taxi[0] + 2.2, taxi[1] + 1.0, 0.6, wait=800)
            pr = prompt(page); check("auto ride prompt", "Auto ride" in pr, pr)
            press_e(page, wait=600)
            check("auto modal opens", ev(page, "() => window.__patna.game.ui.modal && window.__patna.game.ui.modal.kind === 'auto'"))
            st = ev(page, "() => { const s = window.__patna.game.life.autoState; const i = s.dests.findIndex(d => d.id === 'junction'); return { i, n: s.dests.length, fare: s.dests[i].fare, dist: s.dests[i].dist }; }")
            log("auto state", st)
            click(page, f'[data-act="auto-dest"][data-i="{st["i"]}"]'); w(page, 250)
            click(page, '[data-act="auto-deny"]'); w(page, 500)
            check("deny keeps player at stand", ev(page, "() => !window.__patna.game.life.ride && !window.__patna.game.ui.overlayOpen()"))
            cash0 = prof(page, "p.cash")
            tp(page, taxi[0] + 2.2, taxi[1] + 1.0, 0.6, wait=700)
            press_e(page, wait=600)
            click(page, f'[data-act="auto-dest"][data-i="{st["i"]}"]'); w(page, 250)
            shot(page, "life_auto_confirm")
            click(page, '[data-act="auto-pay"]'); w(page, 250)
            rid = ev(page, "() => { const r = window.__patna.game.life.ride; return r ? { n: r.pts.length, total: r.total, paused: window.__patna.game.player.frozen, speed: r.speed } : null; }")
            check("ride started on road path", rid and rid["n"] >= 3 and rid["total"] > 60 and rid["paused"], rid)
            # speed up the ride for the software-rendered test so timing stays reasonable
            ev(page, "() => { if (window.__patna.game.life.ride) window.__patna.game.life.ride.speed = 38; }")
            check("fare deducted", prof(page, "p.cash") == cash0 - st["fare"], f'{prof(page,"p.cash")} vs {cash0 - st["fare"]}')
            t0 = time.time(); arrived = False
            while time.time() - t0 < 150:
                w(page, 1000)
                if ev(page, "() => !window.__patna.game.life.ride"): arrived = True; break
            pos = ev(page, "() => { const pl = window.__patna.game.player; return [+pl.x.toFixed(1), +pl.z.toFixed(1), !!pl.frozen, pl.avatar ? pl.avatar.group.visible : null]; }")
            check("ride arrived at destination", arrived and abs(pos[0] + 1262) < 6 and abs(pos[1] - 1072) < 6 and not pos[2], pos)
            shot(page, "life_auto_arrived")
        except Exception as e:
            check("auto block", False, repr(e))

        # ---------------------------------------------------------- C. college training
        try:
            ev(page, "window.__patna.setTime(11.0)")
            d = doors["college"]
            tp(page, d[0] + 1.0, d[1] + 0.8, 0.4, wait=700); pr = prompt(page)
            check("college door prompt", "Patna College" in pr, pr)
            press_e(page); check("entered college", ev(page, "() => window.__patna.game.interior.publicId") == "college", prompt(page))
            shot(page, "life_college")
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'comms')")
            tp_in(page, sp["x"], sp["z"] + 0.35, 700); pr = prompt(page)
            check("comms class prompt", "Communication" in pr, pr)
            c0 = prof(page, "p.cash"); press_e(page)
            check("communication class trained", prof(page, "p.skills.comms") == 36 and prof(page, "p.cash") == c0 - 150, prof(page, "[p.skills.comms, p.cash]"))
            press_e(page, wait=800)  # exit via door? player not near door -> ignore
        except Exception as e:
            check("college block", False, repr(e))
        # leave building via API-safe exit if still inside
        if ev(page, "() => window.__patna.game.player.inside"):
            ev(page, "() => window.__patna.game.life.exitPublic()"); w(page, 500)

        # ---------------------------------------------------------- D. interview + office shift
        try:
            ev(page, "window.__patna.setTime(11.5)")
            d = doors["company"]
            tp(page, d[0] + 0.8, d[1] + 0.8, 0.3, wait=700); pr = prompt(page)
            check("company door prompt", "Patna Techworks" in pr, pr)
            press_e(page)
            check("entered company office", ev(page, "() => window.__patna.game.interior.publicId") == "company", prompt(page))
            shot(page, "life_company")
            # office shift should refuse before interview
            r0 = ev(page, "() => window.__patna.applyAction({type:'startShift', jobId:'office_associate'})")
            check("office job gated by interview", (not r0.get("ok")) and r0.get("key") == "needInterview", r0)
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'hr')")
            tp_in(page, sp["x"], sp["z"] + 1.1, 700); pr = prompt(page)
            check("HR interview prompt", "HR interview" in pr, pr)
            press_e(page, wait=650)
            check("interview modal opens", ev(page, "() => window.__patna.game.ui.modal && window.__patna.game.ui.modal.kind === 'interview'"), prompt(page))
            shot(page, "life_interview")
            for ans in [1, 2, 1]:
                click(page, f'[data-act="iv-ans"][data-i="{ans}"]'); w(page, 350)
            res = ev(page, "() => ({ n: window.__patna.game.life.interview && window.__patna.game.life.interview.result, passed: window.__patna.game.profile.career.interviewPassed, score: window.__patna.game.profile.career.lastScore })")
            check("interview passed and hired", res["n"] == "hired" and res["passed"] is True, res)
            shot(page, "life_interview_result")
            click(page, '[data-act="iv-start"]'); w(page, 900)
            act = prof(page, "p.job.active")
            check("office shift started from interview", act and act.get("jobId") == "office_associate" and ev(page, "() => !window.__patna.game.player.inside"), act)
            cash0 = prof(page, "p.cash"); sh0 = prof(page, "p.stats.shifts || 0")
            for i in range(3):
                w(page, 1500)
                ev(page, "() => { const g = window.__patna.game; g.jobs.beginTask(); g.jobs.update(2.5, { x: g.player.x, z: g.player.z }); }")
                w(page, 450)
            check("office shift completed & paid", prof(page, "p.job.active") is None and prof(page, "p.cash") >= cash0 + 850 - 20 and prof(page, "p.stats.shifts || 0") == sh0 + 1,
                  prof(page, "[p.cash, p.job.active, p.stats.shifts, p.career.officeShifts]"))
            check("career officeShifts tracked", prof(page, "p.career.officeShifts") == 1, prof(page, "p.career"))
            # laptop freelance work
            c0 = prof(page, "p.cash"); u0 = prof(page, "p.stats.laptopUses || 0")
            ev(page, "() => window.__patna.game.life.laptopWork()"); w(page, 200)
            ev(page, "() => window.__patna.game.life.laptopWork()"); w(page, 200)
            check("laptop freelance task + cooldown", prof(page, "p.stats.laptopUses || 0") == u0 + 1 and prof(page, "p.cash") == c0 + 40, prof(page, "[p.stats.laptopUses, p.cash, p.skills.tech]"))
        except Exception as e:
            check("company block", False, repr(e))
        if ev(page, "() => window.__patna.game.player.inside"):
            ev(page, "() => window.__patna.game.life.exitPublic()"); w(page, 500)

        # ---------------------------------------------------------- E. dhaba & mall
        try:
            ev(page, "window.__patna.setTime(13.0)")
            d = doors["dhaba"]
            tp(page, d[0] + 0.8, d[1] + 0.8, 0.3, wait=700); pr = prompt(page)
            check("dhaba door prompt", "Litti" in pr or "Rasoi" in pr, pr)
            press_e(page); check("entered dhaba", ev(page, "() => window.__patna.game.interior.publicId") == "dhaba")
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'meal')")
            tp_in(page, sp["x"], sp["z"] + 1.2, 700); pr = prompt(page); check("dhaba kitchen prompt", "thali" in pr.lower(), pr)
            ev(page, "() => { window.__patna.game.profile.energy = 40; }")
            e0 = prof(page, "p.energy"); press_e(page)
            check("meal served (+energy)", prof(page, "p.energy") > e0, prof(page, "p.energy"))
            shot(page, "life_dhaba")
            ev(page, "() => window.__patna.game.life.exitPublic()"); w(page, 500)
            d = doors["mall"]
            tp(page, d[0] + 0.8, d[1] + 0.8, 0.3, wait=700); pr = prompt(page)
            check("mall door prompt", "Mall" in pr, pr)
            press_e(page); check("entered mall", ev(page, "() => window.__patna.game.interior.publicId") == "mall")
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'clothing')")
            tp_in(page, sp["x"] + 0.9, sp["z"], 700); pr = prompt(page); check("mall fashion counter prompt", "Fashion" in pr or "कपड़" in pr, pr)
            press_e(page, wait=600)
            check("mall store opens real shop modal", ev(page, "() => window.__patna.game.ui.modal && window.__patna.game.ui.modal.kind === 'shop' && window.__patna.game.ui.modal.shopId === 'clothing'"), prompt(page))
            page.keyboard.press("Escape"); w(page, 400)
            if ev(page, "() => window.__patna.game.player.inside"):
                ev(page, "() => window.__patna.game.life.exitPublic()"); w(page, 500)
        except Exception as e:
            check("dhaba/mall block", False, repr(e))

        # ---------------------------------------------------------- F. theft -> arrest -> jail -> bail -> court -> fine
        try:
            ev(page, "window.__patna.setTime(11.0)")
            tp(page, -588.5, -297.4, 0.0, wait=800); pr = prompt(page)
            check("shopkeeper dialogue prompt", "Ramu" in pr or "Talk" in pr, pr)
            press_e(page, wait=600)
            opts = ev(page, "() => [...document.querySelectorAll('[data-act=\"dlg-choice\"]')].map(e => e.textContent)")
            log("ramu options:", opts)
            idx = next((i for i, t0 in enumerate(opts) if "Grab cash" in t0 or "चोरी" in t0), -1)
            check("theft option present", idx >= 0, opts)
            c0 = prof(page, "p.cash")
            if idx >= 0:
                click(page, f'[data-act="dlg-choice"][data-i="{idx}"]'); w(page, 500)
            check("theft: loot + wanted 1", prof(page, "p.justice.wanted") == 1 and prof(page, "p.cash") == c0 + 150, prof(page, "[p.justice.wanted, p.cash]"))
            page.keyboard.press("Escape"); w(page, 400)
            # walk near the thana in-charge -> arrest
            tp(page, -179, -345, 0.0, wait=600)
            jailed = False
            for _ in range(10):
                if ev(page, "() => window.__patna.game.profile.justice.inJail && window.__patna.game.interior.publicKind === 'jail'"):
                    jailed = True; break
                ev(page, "() => window.__patna.game.life._checkArrest(0.35)")
                w(page, 160)
            check("arrested near police -> jail interior", jailed, ev(page, "() => ({ j: window.__patna.game.profile.justice, pub: window.__patna.game.interior.publicId, in: window.__patna.game.player.inside })"))
            shot(page, "life_jail")
            case = prof(page, "p.justice.openCase")
            check("case/FIR created with bail & sentence", case and case.get("bail") == 250 and case.get("fine") == 300, case)
            # locked gate
            gp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'jail_gate')")
            tp_in(page, gp["x"], gp["z"], 700); pr = prompt(page)
            check("jail gate locked prompt", ("locked" in pr.lower()) or ("बंद" in pr), pr)
            press_e(page, wait=500)
            st = ev(page, "() => ({ in: window.__patna.game.player.inside, pub: window.__patna.game.interior.publicId, j: window.__patna.game.profile.justice.inJail })")
            check("cannot walk out before sentence/bail", st["in"] and st["pub"] == "jail" and st["j"], st)
            # pay bail from phone case tab
            page.keyboard.press("Tab"); w(page, 700)
            click(page, '[data-act="phone-tab"][data-tab="case"]'); w(page, 400)
            shot(page, "life_phone_case")
            c0 = prof(page, "p.cash")
            click(page, '[data-act="life-bail"]'); w(page, 700)
            jj = prof(page, "p.justice")
            check("bail paid from phone -> released", jj["wanted"] == 0 and jj["inJail"] is False and ev(page, "() => !window.__patna.game.player.inside") and prof(page, "p.cash") == c0 - 250, jj)
            check("bail recorded in history", len(jj["record"]) == 1 and jj["record"][0]["outcome"] == "bailed", jj["record"])
            # surrender at police station -> FIR -> court hearing -> fine
            ev(page, "window.__patna.applyAction({type:'assault', nowMs: performance.now()})"); w(page, 200)
            check("assault via action sets wanted", prof(page, "p.justice.wanted") == 1)
            d = doors["police"]
            tp(page, d[0] + 0.8, d[1] + 0.8, 0.3, wait=650); pr = prompt(page)
            check("police station door prompt", "Police" in pr or "थान" in pr, pr)
            press_e(page)
            check("entered police station", ev(page, "() => window.__patna.game.interior.publicId") == "police", prompt(page))
            shot(page, "life_police")
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'fir')")
            tp_in(page, sp["x"], sp["z"] + 1.1, 700); pr = prompt(page)
            check("FIR/surrender prompt", "FIR" in pr, pr)
            press_e(page, wait=900)
            check("FIR filed -> lock-up", ev(page, "() => window.__patna.game.interior.publicKind === 'jail' && window.__patna.game.profile.justice.openCase") , prompt(page))
            # once decided can serve sentence instantly (simulate court decision then gate)
            ev(page, "() => { window.__patna.game.profile.justice.openCase.decided = true; }")
            gp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'jail_gate')")
            tp_in(page, gp["x"], gp["z"], 650); pr = prompt(page)
            check("sentence served gate prompt", "release" in pr.lower() or "रिहाई" in pr, pr)
            press_e(page, wait=900)
            jj = prof(page, "p.justice")
            check("served sentence -> released & clean", jj["wanted"] == 0 and jj["inJail"] is False and not ev(page, "() => window.__patna.game.player.inside") and any(r["outcome"] == "served" for r in jj["record"]), jj.get("record"))
        except Exception as e:
            check("justice block", False, repr(e))
        # clear any leftover case for next block
        ev(page, "() => { const j = window.__patna.game.profile.justice; j.wanted = 0; j.inJail = false; j.jailLeft = 0; if (j.openCase && j.openCase.stage !== 'closed') { j.openCase.stage = 'closed'; j.openCase.outcome = 'fined'; } }")
        if ev(page, "() => window.__patna.game.player.inside"):
            ev(page, "() => window.__patna.game.interior.exit()"); w(page, 500)

        # ---------------------------------------------------------- G. court hearing + fine
        try:
            ev(page, "window.__patna.setTime(11.5)")
            ev(page, "() => window.__patna.applyAction({type:'assault', nowMs: performance.now() + 40000})")
            r = ev(page, "() => window.__patna.applyAction({type:'surrender', nowMs: performance.now() + 60000})")
            log("surrender for court", r.get("key"), r.get("data"))
            d = doors["court"]
            tp(page, d[0] + 0.8, d[1] + 0.8, 0.3, wait=700); pr = prompt(page)
            check("court door prompt", "Court" in pr or "कोर्ट" in pr, pr)
            press_e(page); check("entered civil court", ev(page, "() => window.__patna.game.interior.publicId") == "court", prompt(page))
            shot(page, "life_court")
            sp = ev(page, "() => window.__patna.game.interior.publicSpots.find(s => s.key === 'hearing')")
            tp_in(page, sp["x"], sp["z"] + 1.2, 700); pr = prompt(page)
            check("court hearing prompt", "Hearing" in pr or "सुनवाई" in pr, pr)
            press_e(page, wait=650)
            oc = prof(page, "p.justice.openCase")
            check("hearing done, fine reduced 25%", oc and oc.get("decided") is True and oc.get("fine") == 225, oc)
            page.keyboard.press("Tab"); w(page, 650)
            click(page, '[data-act="phone-tab"][data-tab="case"]'); w(page, 400)
            c0 = prof(page, "p.cash")
            click(page, '[data-act="life-fine"]'); w(page, 700)
            jj = prof(page, "p.justice")
            check("fine paid via phone -> case closed", jj["wanted"] == 0 and jj["inJail"] is False and prof(page, "p.cash") == c0 - 225 and any(r["outcome"] == "fined" for r in jj["record"]), jj.get("record"))
            page.keyboard.press("Escape"); w(page, 350)
            ev(page, "() => { const g = window.__patna.game; g.ui.closeOverlay(); if (g.player.inside) g.life.exitPublic(); }")
            w(page, 400)
        except Exception as e:
            check("court block", False, repr(e))
        if ev(page, "() => window.__patna.game.player.inside"):
            ev(page, "() => window.__patna.game.interior.exit()"); w(page, 500)

        # ---------------------------------------------------------- H. combat (R key)
        try:
            ev(page, "window.__patna.setTime(11.0)")
            ev(page, "() => { const g = window.__patna.game, j = g.profile.justice; j.crimes = []; j.wanted = 0; g.profile.stats.lastAssaultAt = 0; g.ui.closeOverlay(); if (g.player.inside) g.life.exitPublic(); }")
            w(page, 500)
            tp(page, -588.5, -297.2, math.pi, wait=750, yaw=math.pi)
            w0 = prof(page, "p.justice.wanted"); cb0 = prof(page, "p.skills.combat || 0")
            page.keyboard.press("r"); w(page, 650)
            check("punch near NPC: combat XP + assault wanted", prof(page, "p.justice.wanted") > w0 and prof(page, "p.skills.combat || 0") >= cb0 + 4, prof(page, "[p.justice.wanted, p.skills.combat]"))
            shot(page, "life_punch")
            ev(page, "() => { const j = window.__patna.game.profile.justice; j.wanted = 0; j.status = 'clean'; }")
        except Exception as e:
            check("combat block", False, repr(e))

        # ---------------------------------------------------------- I. story ending + phone story tab
        try:
            ev(page, """() => { const P = window.__patna, p = P.game.profile, g = P.game;
                g.ui.closeOverlay(); if (g.player.inside) g.life.exitPublic();
                p.cash = 42000; p.bank = 8000;
                p.stats.chats = Math.max(1, p.stats.chats || 0); p.stats.shifts = Math.max(1, p.stats.shifts || 0);
                p.properties.owned = Array.from(new Set([...(p.properties.owned || []), 'kankarbagh_house']));
                p.properties.rented = Array.from(new Set([...(p.properties.rented || []), 'fraser_room']));
                p.career.officeShifts = 2; p.career.interviewPassed = true;
                p.ownedVehicles = [{ uid: 'vtest1', type: 'scooter', fuel: 100, damage: 0 }];
                p.seenLandmarks = ['gandhi_maidan','patna_junction','golghar','patna_sahib','ganga_riverfront','marine_drive','kumhrar','eco_park'];
                p.justice.wanted = 0; p.justice.inJail = false; p.justice.openCase = null; p.justice.status = 'clean';
            }""")
            md = None; t0 = time.time()
            while time.time() - t0 < 18:
                md = ev(page, "() => window.__patna.game.ui.modal && window.__patna.game.ui.modal.kind")
                if md == "ending": break
                w(page, 500)
            check("story ending modal triggers when all chapters complete", md == "ending", md)
            shot(page, "life_ending")
            if md == "ending":
                click(page, '[data-act="ending-credits"]'); w(page, 500)
                check("credits reachable from ending", ev(page, "() => window.__patna.game.ui.modal && window.__patna.game.ui.modal.kind === 'credits'"))
                click(page, '[data-act="close-modal"]'); w(page, 400)
            page.keyboard.press("Tab"); w(page, 650)
            click(page, '[data-act="phone-tab"][data-tab="story"]'); w(page, 450)
            txt = ev(page, "() => document.querySelector('#phone-page') ? document.querySelector('#phone-page').innerText : ''")
            check("phone story tab shows chapters & skills", ("Chapter" in txt or "अध्याय" in txt) and ("Skills" in txt or "कौशल" in txt), txt[:120].replace("\n", " / "))
            shot(page, "life_phone_story")
            page.keyboard.press("Escape"); w(page, 400)
        except Exception as e:
            check("story block", False, repr(e))

        # ---------------------------------------------------------- J. persistence
        try:
            ev(page, "() => window.__patna.game.save()")
            page.reload(wait_until="domcontentloaded")
            page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
            page.wait_for_function("window.__patna && window.__patna.state === 'menu'", timeout=15000)
            w(page, 500)
            click(page, '[data-act="play-continue"]')
            page.wait_for_function("window.__patna.game.state === 'playing'", timeout=8000)
            w(page, 700)
            r = prof(page, "({ hired: p.career.interviewPassed, comms: p.skills.comms, tech: p.skills.tech, combat: p.skills.combat, rec: p.justice.record.length, ending: p.story.endingSeen, name: p.profile.name })")
            check("save/reload keeps career, skills, justice & ending", r["hired"] and r["comms"] >= 36 and r["tech"] >= 14 and r["combat"] >= 4 and r["rec"] >= 2 and r["ending"] is True, r)
        except Exception as e:
            check("persistence block", False, repr(e))

        errs = ev(page, "() => ({ errs: window.__patna.errors, _errs: window.__patna._errs || [], loop: window.__patnaLoopError || null })")
        bad = [l for l in LOGS if l.startswith("[error]") or l.startswith("[pageerror]")]
        check("no page errors", not errs["errs"] and not errs["_errs"] and not errs["loop"] and not bad, {"errs": errs, "logs": bad[:5]})
        fps = ev(page, "() => +window.__patna.game.fps.toFixed(1)")
        log("fps (software swiftshader):", fps)
        browser.close()
    passed = sum(1 for r in RESULTS if r["ok"]); total = len(RESULTS)
    log(f"\n==== LIFE TEST: {passed}/{total} passed ====")
    for r in RESULTS:
        if not r["ok"]: log("  FAILED:", r["name"], "|", r["extra"])
    with open(os.path.join(OUT, "life_test_result.json"), "w", encoding="utf-8") as f:
        json.dump({"passed": passed, "total": total, "results": RESULTS}, f, indent=1, ensure_ascii=False)
    return 0 if passed == total else 1

if __name__ == "__main__":
    sys.exit(main())
