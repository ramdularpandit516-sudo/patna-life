"""Capture cinematic stills from the in-game CINE_SHOTS for the promo video.
Usage: python tools/capture_cine.py [url] [frames_per_shot]
Outputs shots/cine/<index>_<name>_<k>.png
"""
import os, sys, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots", "cine")
os.makedirs(OUT, exist_ok=True)
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/?cinematic=1"
FRAMES = int(sys.argv[2]) if len(sys.argv) > 2 else 3


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless=True, args=[
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720",
            "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
        ])
        ctx = b.new_context(viewport={"width": 1280, "height": 720})
        page = ctx.new_page()
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text[:200]}") if m.type == "error" else None)
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {str(e)[:400]}"))
        page.goto(URL, wait_until="domcontentloaded")
        page.wait_for_function("window.__patnaReady === true || window.__patnaError", timeout=120000)
        page.wait_for_timeout(600)
        shots = page.evaluate("() => window.__patna.cine.shots.map(s => s.name)")
        print("shots:", shots, flush=True)
        for i, name in enumerate(shots):
            page.evaluate("(i) => window.__patna.cine.set(i)", i)
            page.wait_for_timeout(1200)
            for k in range(FRAMES):
                # wait for a couple of real frames so the orbit camera advances
                page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 80))))")
                page.wait_for_timeout(700)
                page.screenshot(path=os.path.join(OUT, f"{i:02d}_{name}_{k}.png"))
            print("captured", i, name, flush=True)
        for l in logs[:6]:
            print(l, flush=True)
        b.close()


if __name__ == "__main__":
    main()
