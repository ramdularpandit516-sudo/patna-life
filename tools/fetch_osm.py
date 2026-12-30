#!/usr/bin/env python3
"""Fetch real OpenStreetMap data for central Patna.

Data (c) OpenStreetMap contributors, available under the ODbL 1.0.
This script only downloads public Overpass API responses into data/raw/.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
RAW.mkdir(parents=True, exist_ok=True)

# Central Patna: Gandhi Maidan, Patna Junction, Boring Road, Kankarbagh, Rajendra Nagar,
# Bailey Road, Fraser Road, Ashok Rajpath, Ganga riverfront, Marine Drive and Patna Sahib.
BBOX = (25.582, 85.088, 25.648, 85.237)  # south, west, north, east

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
HEADERS = {"User-Agent": "PatnaLifeGame/1.0 (open-source educational life-sim prototype)"}

QUERIES = {
    "roads": f"""
[out:json][timeout:180];
way["highway"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
out body; >; out skel qt;
""",
    "buildings": f"""
[out:json][timeout:180];
way["building"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
out body; >; out skel qt;
""",
    "land": f"""
[out:json][timeout:180];
(
  way["natural"~"^(water|wood|scrub|grassland)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["waterway"~"^(riverbank|river|canal|stream)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["leisure"~"^(park|garden|pitch|playground|stadium|zoo|recreation_ground|nature_reserve)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["landuse"~"^(grass|forest|recreation_ground|cemetery|farmland|meadow|orchard|village_green)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["railway"~"^(rail|station|halt)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body; >; out skel qt;
""",
    "pois": f"""
[out:json][timeout:180];
(
  nwr["amenity"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["shop"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["tourism"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["historic"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["office"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["leisure"~"^(park|garden|stadium|fitness_centre|swimming_pool)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["railway"~"^(station|halt)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["public_transport"="station"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["place"~"^(suburb|neighbourhood|quarter|village|town)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  nwr["tourism"~"^(hotel|attraction|museum)$"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out center tags;
""",
}


def fetch(name: str, query: str) -> None:
    out = RAW / f"{name}.json"
    if out.exists() and out.stat().st_size > 500:
        data = json.loads(out.read_text(encoding="utf-8"))
        print(f"[skip] {name}: cached ({len(data.get('elements', []))} elements)")
        return
    last_err = None
    for attempt in range(5):
        url = ENDPOINTS[attempt % len(ENDPOINTS)]
        try:
            print(f"[fetch] {name} via {url} (attempt {attempt + 1})", flush=True)
            t0 = time.time()
            r = requests.post(url, data={"data": query}, timeout=200, headers=HEADERS)
            if r.status_code != 200:
                raise RuntimeError(f"HTTP {r.status_code}: {r.text[:160]}")
            data = r.json()
            if not data.get("elements"):
                raise RuntimeError("empty response")
            out.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            print(f"[ok] {name}: {len(data['elements'])} elements, {len(r.content)/1024:.0f} KB in {time.time()-t0:.1f}s")
            return
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            print(f"[retry] {name}: {type(exc).__name__}: {exc}", flush=True)
            time.sleep(4 + attempt * 4)
    raise SystemExit(f"Failed to fetch {name}: {last_err}")


def main() -> None:
    wanted = sys.argv[1:] or list(QUERIES)
    for name in wanted:
        fetch(name, QUERIES[name])
    print("Done. Data (c) OpenStreetMap contributors, ODbL 1.0.")


if __name__ == "__main__":
    main()
