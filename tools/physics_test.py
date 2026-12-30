"""Physics, riding, collision, train/utility/sign-world checks in real Chrome (software WebGL)."""
import sys, os, json, time, math
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
RESULTS, LOGS = [], []

def log(*a): print(*a, flush=True)
def check(name, cond, extra=""):
    RESULTS.append({"name": name, "ok": bool(cond), "extra": str(extra)[:400]})
    log(("PASS " if cond else "FAIL ") + name + ((" | " + str(extra)[:400]) if extra else ""))
def ev(page, js, arg=None): return page.evaluate(js, arg)
def w(page, ms=0, n=2):
    """Wait ms wall time, then n rendered frames (software WebGL is slow, so timeouts are generous)."""
    if ms: page.wait_for_timeout(ms)
    try:
        page.evaluate("""(n) => new Promise(res => { let k = n; const to = setTimeout(() => res(), 3000 + n * 6000);
            const f = () => { if (--k <= 0) { clearTimeout(to); res(); } else requestAnimationFrame(f); }; requestAnimationFrame(f); })""", n)
    except Exception:
        pass

def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=800,450",
            "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
        ])
        page = browser.new_context(viewport={"width": 800, "height": 450}).new_page()
        page.on("pageerror", lambda e: LOGS.append("pageerror: " + str(e)[:300]))
        page.on("console", lambda m: LOGS.append(m.text[:300]) if m.type == "error" else None)
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
        ev(page, "localStorage.clear()")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true", timeout=90000)
        ev(page, "() => { const P = window.__patna, g = P.game; g.settings.tutorialSeen = true; g.startNew('PhysTester', {}); g.ui.closeOverlay(true); }")
        w(page, 700)

        # ---------------- world identity: transformers, trains, readable sign/poster atlases, off-road placement
        info = ev(page, """() => {
            const g = window.__patna.game, w = g.world, s = w.street, geo = g.geo;
            let stallBad = 0, poleBad = 0, trBad = 0;
            for (const [x, z] of s.stallSpots) if (geo.nearRoad(x, z, 1.2)) stallBad++;
            for (const [x, z] of s.poleSpots) if (geo.nearRoad(x, z, 0.05)) poleBad++;
            for (const [x, z] of s.transformerSpots) if (geo.nearRoad(x, z, 0.6)) trBad++;
            let bCenterOnRoad = 0;
            for (const b of geo.buildings) {
                if (b.ref && b.ref.__onRoad) continue; // footprint skipped by the world (sits on a carriageway)
                if (geo.nearRoad(b.bb.cx, b.bb.cz, -0.35)) bCenterOnRoad++;
            }
            const maps = [];
            s.group.traverse((o) => { const m = o.material; if (m && m.map && m.map.image) maps.push([m.map.image.width, m.map.image.height]); });
            const st = w.stats;
            return { st, stallBad, poleBad, trBad, bCenterOnRoad, maps,
                train0: s.trains[0] ? { s: s.trains[0].s, len: s.trains[0].len, dir: s.trains[0].dir, cars: s.trains[0].cars } : null,
                wireSegs: s.wireSpans.length, pulses: s.currentPulses ? s.currentPulses.length : 0,
                targeted: !!(s.trains[0] && s.trains[0].way) };
        }""")
        log("world:", json.dumps(info["st"]))
        check("world has detailed stalls (>=250)", info["st"]["stalls"] >= 250, info["st"]["stalls"])
        check("world has pole transformers (>=20)", info["st"]["transformers"] >= 20, info["st"]["transformers"])
        check("world has utility poles + catenary wires", info["st"]["utilityPoles"] >= 200 and info["wireSegs"] >= 1000, [info["st"]["utilityPoles"], info["wireSegs"]])
        check("wires carry animated current pulses", info["pulses"] >= 50, info["pulses"])
        check("trains exist on real rail lines (>=5)", info["st"]["trains"] >= 5 and info["targeted"], info["train0"])
        check("no stall centre inside a carriageway", info["stallBad"] == 0, info["stallBad"])
        check("no utility pole inside a carriageway", info["poleBad"] == 0, info["poleBad"])
        check("no transformer inside a carriageway", info["trBad"] == 0, info["trBad"])
        check("no rendered building centred on a road", info["bCenterOnRoad"] == 0, info["bCenterOnRoad"])
        check("sign + poster atlases are high-res (>=1024 px)", any(a >= 1024 and b >= 1024 for a, b in info["maps"]), info["maps"])

        # train actually moves
        t0 = ev(page, "() => { const s = window.__patna.game.world.street; return s.trains.map(t => t.s); }")
        w(page, 1100)
        t1 = ev(page, "() => { const s = window.__patna.game.world.street; return s.trains.map(t => t.s); }")
        moved = sum(1 for a, b in zip(t0, t1) if abs(a - b) > 0.5)
        check("trains are moving along the tracks", moved >= max(1, len(t0) // 2), [t0[:3], t1[:3]])

        # ---------------- find a clear driving corridor in open ground
        corridor = ev(page, """() => {
            const g = window.__patna.game, geo = g.geo, vs = g.vehicleSys, np = g.npcs;
            for (let i = 0; i < 9000; i++) {
                const x = -900 + (Math.random() * 800 - 400), z = -650 + Math.random() * 700;
                let ok = true;
                for (let dz = -12; dz <= 62 && ok; dz += 2) for (const dx of [-11, -5, 0, 5, 11]) {
                    if (geo.blocked(x + dx, z + dz, 1.4, true)) { ok = false; break; }
                }
                if (!ok) continue;
                for (const v of vs.vehicles) if (Math.abs(v.x - x) < 13 && v.z > z - 14 && v.z < z + 64) { ok = false; break; }
                if (!ok) continue;
                for (const t of vs.traffic) if (Math.abs(t.x - x) < 13 && t.z > z - 14 && t.z < z + 64) { ok = false; break; }
                if (!ok) continue;
                for (const a of np.ambient) if (a.visible && Math.abs(a.x - x) < 13 && a.z > z - 14 && a.z < z + 64) { ok = false; break; }
                if (!ok) continue;
                for (const n of np.named) if (n.visible && Math.abs(n.x - x) < 13 && n.z > z - 14 && n.z < z + 64) { ok = false; break; }
                if (ok) return { x, z };
            }
            return null;
        }""")
        check("found an open driving corridor", corridor is not None, corridor)

        if corridor:
            cx, cz = corridor["x"], corridor["z"]
            # put scooter in the corridor, seat player next to it nearby, enter with real F key
            ev(page, """([cx, cz]) => {
                const P = window.__patna, g = P.game, vs = g.vehicleSys, pl = g.player;
                const v = vs.vehicles.find(v => v.kind === 'parked' && v.type === 'scooter') || vs.vehicles.find(v => v.type === 'scooter');
                window.__testV = v;
                v.x = cx; v.z = cz; v.heading = 0; v.speed = 0; v.fuel = 100;
                v.group.position.set(v.x, 0.015, v.z); v.group.rotation.set(0, 0, 0);
                pl.inside = false; pl.frozen = false; pl.sitting = false;
                P.teleport(cx, cz - 2.0, 0);
            }""", [cx, cz])
            w(page, 500)
            page.keyboard.press("f"); w(page, 550)
            drv = ev(page, "() => { const vs = window.__patna.game.vehicleSys; return vs.driving ? vs.driving.type : null; }")
            check("F enters the scooter from open ground", drv == "scooter", drv)

            # rider visible on the vehicle
            seat = ev(page, """() => {
                const g = window.__patna.game, vs = g.vehicleSys, v = vs.driving, pl = g.player;
                const ag = pl.avatar && pl.avatar.group;
                if (!v || !ag) return null;
                return { parentIsVehicle: ag.parent === v.group, visible: !!ag.visible, local: [ag.position.x, ag.position.y, ag.position.z], inVehicle: v.group.children.includes(ag), ridingOn: pl._ridingOn === v };
            }""")
            check("rider avatar is parented to the vehicle, visible & seated", seat and seat["parentIsVehicle"] and seat["visible"] and seat["inVehicle"] and seat["local"][1] > 0.05, seat)

            # accelerate + steer right (D) -> heading must DECREASE
            h0 = ev(page, "() => window.__patna.game.vehicleSys.driving.heading")
            page.keyboard.down("w"); page.keyboard.down("d"); w(page, 100, 14)
            page.keyboard.up("d")
            st1 = ev(page, "() => { const v = window.__patna.game.vehicleSys.driving; return { h: v.heading, speed: v.speed, x: v.x, z: v.z, damage: v.damage }; }")
            check("holding W reaches real road speed (scooter > 5 m/s)", st1["speed"] > 5.0, st1)
            check("D / ArrowRight steers screen-right (heading decreases)", st1["h"] < h0 - 0.04, [h0, st1["h"]])
            page.keyboard.up("w"); w(page, 250, 0)

            # steer left (A) from a clean reset: heading must INCREASE
            ev(page, """([cx, cz]) => { const v = window.__testV; v.x = cx; v.z = cz; v.heading = 0; v.speed = 3.5; v.steer = 0; v.group.position.set(cx, 0.015, cz); v.group.rotation.set(0, 0, 0); }""", [cx, cz])
            hA0 = ev(page, "() => window.__patna.game.vehicleSys.driving.heading")
            page.keyboard.down("w"); page.keyboard.down("a"); w(page, 100, 12)
            page.keyboard.up("a"); page.keyboard.up("w")
            st2 = ev(page, "() => { const v = window.__patna.game.vehicleSys.driving; return { h: v.heading, speed: v.speed, x: v.x, z: v.z, damage: v.damage }; }")
            check("A / ArrowLeft steers screen-left (heading increases)", st2["h"] > hA0 + 0.04, [hA0, st2["h"], st2["speed"]])
            w(page, 200, 0)

            # exit and check collision with vehicle on foot
            page.keyboard.press("f"); w(page, 500)
            exitv = ev(page, "() => { const g = window.__patna.game, vs = g.vehicleSys, pl = g.player; return { driving: !!vs.driving, plParent: pl.avatar.group.parent === pl.group, v: window.__testV ? { x: window.__testV.x, z: window.__testV.z, h: window.__testV.heading, hw: window.__testV.halfW, hl: window.__testV.halfL } : null }; }")
            check("F exits and player avatar returns to foot group", (not exitv["driving"]) and exitv["plParent"], exitv)

            # walk south (+z, heading 0) into the scooter from 4 m north
            vx, vz = exitv["v"]["x"], exitv["v"]["z"]
            ev(page, """([x, z]) => { const P = window.__patna, pl = P.game.player; pl.frozen = false; pl.inside = false; pl.sitting = false; P.teleport(x, z - 4.2, 0); }""", [vx, vz])
            w(page, 450)
            page.keyboard.down("w"); w(page, 100, 10); page.keyboard.up("w"); w(page, 120, 0)
            pl1 = ev(page, "() => { const pl = window.__patna.game.player; return { x: pl.x, z: pl.z }; }")
            vNow = ev(page, "() => { const v = window.__testV; return { x: v.x, z: v.z }; }")
            distToVeh = math.hypot(pl1["x"] - vNow["x"], pl1["z"] - vNow["z"])
            check("on-foot player is blocked by a parked vehicle (never passes through)", distToVeh > 0.6 and pl1["z"] < vNow["z"] - 0.35 and pl1["z"] > vz - 4.2 + 0.4, [pl1, vNow, round(distToVeh, 2)])

            # walk into a frozen ambient NPC
            npc = ev(page, """() => {
                const g = window.__patna.game, np = g.npcs, geo = g.geo;
                for (const a of np.ambient) {
                    if (!a.visible) continue;
                    a.state = 'idle'; a.timer = 999; a.speed = 0;
                    if (!geo.blocked(a.x, a.z - 3.4, 0.4, true) && !geo.blocked(a.x, a.z - 1.6, 0.4, true)) return { x: a.x, z: a.z };
                }
                for (const a of np.ambient) { if (a.visible) { a.state = 'idle'; a.timer = 999; a.speed = 0; return { x: a.x, z: a.z }; } }
                return null;
            }""")
            if npc:
                ev(page, """([x, z]) => { const P = window.__patna, pl = P.game.player; pl.frozen = false; P.teleport(x, z - 3.2, 0); }""", [npc["x"], npc["z"]])
                w(page, 450)
                page.keyboard.down("w"); w(page, 100, 8); page.keyboard.up("w"); w(page, 120, 0)
                pl2 = ev(page, "() => { const pl = window.__patna.game.player; return { x: pl.x, z: pl.z }; }")
                d2 = math.hypot(pl2["x"] - npc["x"], pl2["z"] - npc["z"])
                check("on-foot player is blocked by an NPC (never passes through)", d2 > 0.55 and pl2["z"] < npc["z"], [pl2, npc, round(d2, 2)])
            else:
                check("found an ambient NPC to test collision", False, "no visible ambient npc")

            # vehicle-vs-vehicle crash: scooter drives into a stationary auto placed 11 m ahead
            ev(page, """([cx, cz]) => {
                const P = window.__patna, g = P.game, vs = g.vehicleSys, v = window.__testV;
                const auto = vs.vehicles.find(o => o !== v && o.type === 'auto' && o.kind !== 'work' && o.kind !== 'owned') || vs.vehicles.find(o => o !== v && o.type !== 'taxi_auto');
                window.__testBlock = auto;
                auto.x = cx; auto.z = cz + 12; auto.heading = 0; auto.speed = 0; auto.driver = null;
                auto.group.position.set(auto.x, 0.015, auto.z); auto.group.rotation.set(0, 0, 0);
                v.x = cx; v.z = cz; v.heading = 0; v.speed = 0; v.steer = 0; v.fuel = 100; v.damage = 0;
                v.group.position.set(cx, 0.015, cz); v.group.rotation.set(0, 0, 0);
                g.player.inside = false; g.player.frozen = false; g.player.sitting = false;
                vs.enter(v);
            }""", [cx, cz])
            w(page, 300)
            page.keyboard.down("w"); w(page, 100, 28); page.keyboard.up("w"); w(page, 120, 0)
            crash = ev(page, "() => { const v = window.__testV, a = window.__testBlock; return { vz: v.z, speed: v.speed, damage: v.damage, az: a.z, ax: a.x }; }")
            check("driving vehicle collides with another vehicle and stops short", crash["vz"] < crash["az"] - 0.9 and crash["damage"] > 0.4, crash)
            page.keyboard.press("f"); w(page, 400)

        # ---------------- traffic brakes for the player standing ahead
        tr = ev(page, """() => {
            const g = window.__patna.game, vs = g.vehicleSys, pl = g.player;
            const t = vs.traffic.find(o => o.way && o.way.len > 90 && isFinite(o.x) && isFinite(o.z));
            if (!t) return null;
            t.speed = t.cruise;
            const fx = Math.sin(t.heading), fz = Math.cos(t.heading);
            const px = t.x + fx * 6, pz = t.z + fz * 6;
            pl.inside = false; pl.frozen = false; pl.sitting = false; pl.x = px; pl.z = pz;
            window.__testTraffic = t;
            for (let i = 0; i < 18; i++) vs.update(0.1, g.env);
            return { speed: t.speed, cruise: t.cruise };
        }""")
        check("ambient traffic brakes and stops for the player ahead", tr and tr["speed"] < 0.6, tr)

        # ---------------- errors
        errs = ev(page, "() => ({ page: window.__patna._errs || [], loop: window.__patnaLoopError || null })")
        check("no page errors", len(LOGS) == 0 and not errs["page"] and not errs["loop"], {"logs": LOGS[:4], "errs": errs})
        try:
            page.screenshot(path=os.path.join(OUT, "physics_final.png"))
        except Exception:
            pass
        browser.close()

    passed = sum(1 for r in RESULTS if r["ok"])
    log(f"\n==== PHYSICS TEST: {passed}/{len(RESULTS)} passed ====")
    for r in RESULTS:
        if not r["ok"]: log("  FAILED:", r["name"], "|", r["extra"])
    with open(os.path.join(OUT, "physics_test_result.json"), "w", encoding="utf-8") as f:
        json.dump(RESULTS, f, indent=1, ensure_ascii=False)
    sys.exit(0 if passed == len(RESULTS) else 1)

if __name__ == "__main__":
    main()
