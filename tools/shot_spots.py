"""Screenshot several real Patna spots at eye level for visual review."""
import sys, os, json, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
ONLY = sys.argv[2].split(",") if len(sys.argv) > 2 else None

SPOTS = [
    # name, x, z, heading, camYaw, pitch, hour, weather
    ("spawn", -610, -365, 0.45, 0.45, 0.18, 8.2, "sunny"),
    ("chai_stall", -595, -296, 2.4, 2.4, 0.12, 8.5, "sunny"),
    ("fraser_road", -900, -140, 1.57, 1.57, 0.12, 17.6, "sunny"),
    ("golghar", -1085, -790, 0.6, 0.6, 0.15, 10.0, "sunny"),
    ("junction", -1265, 1075, 0.3, 0.3, 0.12, 18.0, "cloudy"),
    ("sahib", 8005, 1765, 0.4, 0.4, 0.1, 9.5, "sunny"),
    ("marine", 760, -1100, 1.57, 1.57, 0.1, 17.5, "sunny"),
    ("bailey", -3450, -600, 1.4, 1.4, 0.1, 11.0, "sunny"),
    ("kankarbagh", 420, 1905, 0.4, 0.4, 0.1, 12.0, "sunny"),
    ("ganga_night", 3304, -756, 3.14, 3.14, 0.04, 19.6, "cloudy"),
    ("stall_front", -546, -307, 4.04, 4.04, 0.05, 9.0, "sunny"),
]

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720"])
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text[:300]}") if m.type in ("error",) else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {str(e)[:600]}"))
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=90000)
        page.wait_for_timeout(400)
        page.evaluate("""() => { localStorage.clear(); }""")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true", timeout=90000)
        page.wait_for_timeout(300)
        page.evaluate("""() => { const P = window.__patna, g = P.game; g.settings.tutorialSeen = true; g.startNew('Visual', {}); g.ui.closeOverlay(true); }""")
        page.wait_for_timeout(600)
        page.evaluate("""() => { const g = window.__patna.game; g.settings.tutorialSeen = true; g.ui.closeOverlay(true); g.ui.hideHud(); }""")
        for (name, x, z, h, yaw, pitch, hour, weather) in SPOTS:
            if ONLY and name not in ONLY: continue
            page.evaluate("""([x,z,h,yaw,pitch,hour,weather]) => {
                const P = window.__patna, g = P.game;
                g.player.frozen = false;
                g.player.teleport(x, z, h); g.player.camYaw = yaw; g.player.camPitch = pitch; g.player.mode = 'third';
                P.setTime(hour); P.setWeather(weather);
                if (g.profile.world) g.profile.world.weather = null;
            }""", [x, z, h, yaw, pitch, hour, weather])
            # wait for 2 rendered frames
            page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))))")
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(OUT, f"spot_{name}.png"))
            print("shot", name, flush=True)
        for l in logs[:10]: print(l)
        browser.close()

if __name__ == "__main__":
    main()
