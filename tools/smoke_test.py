import sys, time, json, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "shots")
os.makedirs(OUT, exist_ok=True)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
            "--window-size=1280,720",
        ])
        ctx = browser.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text[:400]}"))
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {str(e)[:800]}"))
        page.goto(URL, wait_until="domcontentloaded")
        t0 = time.time()
        try:
            page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=60000)
        except Exception as e:
            print("BOOT TIMEOUT", e)
        print("boot seconds:", round(time.time() - t0, 2))
        err = page.evaluate("window.__patnaError || null")
        print("boot error:", err)
        page.wait_for_timeout(1500)
        page.screenshot(path=os.path.join(OUT, "01_menu.png"))
        info = page.evaluate("""() => {
          const P = window.__patna; if (!P || !P.game.renderer) return null;
          const g = P.game;
          return { state: g.state, fps: g.fps, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles,
                   geoms: g.renderer.info.memory.geometries, tex: g.renderer.info.memory.textures,
                   rq: g.renderQuality, worldStats: g.world.stats, errs: P.errors, _errs: P._errs || null };
        }""")
        print("info:", json.dumps(info, indent=1)[:1500])
        print("--- console (last 30) ---")
        for l in logs[-30:]:
            print(l)
        browser.close()

if __name__ == "__main__":
    main()
