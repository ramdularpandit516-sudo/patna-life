#!/usr/bin/env python3
"""Turn raw Overpass responses into a compact, game-ready Patna world file.

Output: src/data/patna.json
Coordinates: local metres. +x = east, +z = south (Three.js convention).
Source: (c) OpenStreetMap contributors, ODbL 1.0.
"""
from __future__ import annotations

import hashlib
import json
import math
import random
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "src" / "data" / "patna.json"
OUT.parent.mkdir(parents=True, exist_ok=True)

BBOX = (25.582, 85.088, 25.648, 85.237)  # s, w, n, e
LAT0, LON0 = 25.6125, 85.150
M_LAT = 110850.0
M_LON = 100450.0  # metres per degree longitude at ~25.6N (cos(lat) * 111320)


def project(lat: float, lon: float) -> tuple[float, float]:
    return ((lon - LON0) * M_LON, -(lat - LAT0) * M_LAT)


def r1(v: float) -> float:
    return round(v, 1)


def simplify(points: list[tuple[float, float]], tol: float) -> list[tuple[float, float]]:
    """Iterative Douglas-Peucker."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    t2 = tol * tol
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        ax, az = points[a]
        bx, bz = points[b]
        dx, dz = bx - ax, bz - az
        den = dx * dx + dz * dz
        best, best_i = -1.0, -1
        for i in range(a + 1, b):
            px, pz = points[i]
            if den <= 1e-9:
                d2 = (px - ax) ** 2 + (pz - az) ** 2
            else:
                t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / den))
                qx, qz = ax + t * dx, az + t * dz
                d2 = (px - qx) ** 2 + (pz - qz) ** 2
            if d2 > best:
                best, best_i = d2, i
        if best > t2:
            keep[best_i] = True
            stack.append((a, best_i))
            stack.append((best_i, b))
    return [p for p, k in zip(points, keep) if k]


def ring_area(pts: list[tuple[float, float]]) -> float:
    a = 0.0
    for i in range(len(pts) - 1):
        a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]
    return abs(a) * 0.5


def closed_ring(pts: list[tuple[float, float]]) -> list[tuple[float, float]]:
    if len(pts) >= 2 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) > 0.3:
        pts = pts + [pts[0]]
    return pts


def parse_float(v, default=None):
    if v is None:
        return default
    try:
        return float(str(v).lower().replace("m", "").strip())
    except ValueError:
        return default


DEFAULT_HEIGHT = {
    "apartments": 15.0, "residential": 10.0, "dormitory": 14.0, "house": 5.5,
    "detached": 6.5, "semidetached_house": 7.0, "terrace": 8.5, "bungalow": 7.0,
    "commercial": 11.0, "retail": 8.0, "supermarket": 9.0, "kiosk": 3.5,
    "hotel": 17.0, "office": 14.0, "bank": 10.0, "hospital": 16.0, "clinic": 8.0,
    "school": 9.5, "college": 12.0, "university": 13.0, "kindergarten": 5.0,
    "industrial": 8.0, "warehouse": 7.0, "train_station": 9.0, "transportation": 8.0,
    "temple": 7.5, "mosque": 8.0, "church": 9.0, "gurdwara": 9.0, "place_of_worship": 8.0,
    "roof": 3.2, "garage": 3.4, "garages": 3.4, "shed": 3.0, "hut": 3.2,
    "pavilion": 5.0, "public": 9.0, "civic": 11.0, "government": 12.0,
}
BUILDING_PALETTE = [
    "#d9c7a7", "#e6d8bf", "#c9b391", "#d7b99a", "#e2c7ae", "#b9c4c0", "#e8e0d2",
    "#c7a98c", "#d5b6a0", "#b7c2b1", "#dfd2b8", "#cbb8a2", "#cfd6d8", "#e4cda7",
]


def building_height(tags: dict, bid: int, btype: str, area: float) -> tuple[float, str]:
    h = parse_float(tags.get("height"))
    lv = parse_float(tags.get("building:levels"))
    if h and 2.5 <= h <= 80:
        return round(h + 0.8, 1), "tagged"
    if lv and 1 <= lv <= 25:
        return round(lv * 3.15 + 0.9, 1), "levels"
    rnd = random.Random(bid * 7919)
    base = DEFAULT_HEIGHT.get(btype, 7.4)
    if btype in ("yes", "building", ""):
        if area > 900:
            base = rnd.uniform(10.5, 18.0)
        elif area > 320:
            base = rnd.uniform(7.0, 12.5)
        elif area > 120:
            base = rnd.uniform(5.0, 9.0)
        else:
            base = rnd.uniform(3.6, 6.8)
        return round(base, 1), "estimated"
    return round(base + rnd.uniform(-0.9, 1.6), 1), "type"


def main() -> None:
    t0 = time.time()
    roads_raw = json.loads((RAW / "roads.json").read_text(encoding="utf-8"))["elements"]
    bld_raw = json.loads((RAW / "buildings.json").read_text(encoding="utf-8"))["elements"]
    land_raw = json.loads((RAW / "land.json").read_text(encoding="utf-8"))["elements"]
    pois_raw = json.loads((RAW / "pois.json").read_text(encoding="utf-8"))["elements"]

    # ---------------- roads ----------------
    rnodes = {e["id"]: (e["lat"], e["lon"]) for e in roads_raw if e["type"] == "node"}
    road_ways = [e for e in roads_raw if e["type"] == "way"]
    KEEP_HW = {
        "motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified",
        "living_street", "service", "pedestrian", "footway", "path", "steps", "track",
        "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link",
    }
    roads = []
    road_stats: dict[str, int] = {}
    for w in road_ways:
        t = w.get("tags", {})
        hw = t.get("highway", "")
        if hw not in KEEP_HW:
            continue
        if t.get("area") == "yes":
            continue
        pts = [project(*rnodes[n]) for n in w["nodes"] if n in rnodes]
        if len(pts) < 2:
            continue
        tol = 1.6 if hw in ("motorway", "trunk", "primary", "secondary") else 1.0
        pts = simplify(pts, tol)
        if len(pts) < 2:
            continue
        # fuzzy = the road has no name/ref
        name = t.get("name") or t.get("ref") or ""
        roads.append({
            "i": w["id"], "n": name, "c": hw, "p": [r1(c) for p in pts for c in p],
            "ow": 1 if t.get("oneway") in ("yes", "1", "true") else 0,
            "br": 1 if t.get("bridge") and t.get("bridge") != "no" else 0,
        })
        road_stats[hw] = road_stats.get(hw, 0) + 1

    # ---------------- buildings ----------------
    bnodes = {e["id"]: (e["lat"], e["lon"]) for e in bld_raw if e["type"] == "node"}
    buildings = []
    bstats: dict[str, int] = {}
    heights_meta: dict[str, int] = {}
    random.seed(42)
    for w in bld_raw:
        if w["type"] != "way":
            continue
        t = w.get("tags", {})
        raw_pts = [project(*bnodes[n]) for n in w["nodes"] if n in bnodes]
        if len(raw_pts) < 4:
            continue
        raw_pts = closed_ring(raw_pts)
        area = ring_area(raw_pts)
        if area < 16.0:
            continue
        pts = simplify(raw_pts, 0.35)
        if len(pts) < 4:
            pts = raw_pts
        if math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) > 0.3:
            pts = pts + [pts[0]]
        btype = t.get("building", "yes")
        h, src = building_height(t, w["id"], btype, area)
        col = BUILDING_PALETTE[int(hashlib.md5(str(w["id"]).encode()).hexdigest(), 16) % len(BUILDING_PALETTE)]
        sw = (hashlib.md5(f"c{w['id']}".encode()).hexdigest()[:6])
        # small deterministic jitter in colour
        buildings.append({
            "i": w["id"], "p": [r1(c) for p in pts for c in p], "h": h,
            "t": btype if btype in ("apartments", "commercial", "hospital", "school", "college", "train_station", "temple", "hotel", "industrial") else "generic",
            "n": t.get("name", ""), "col": col, "area": int(area),
        })
        bstats[btype] = bstats.get(btype, 0) + 1
        heights_meta[src] = heights_meta.get(src, 0) + 1

    # ---------------- land / water / parks / rail ----------------
    lnodes = {e["id"]: (e["lat"], e["lon"]) for e in land_raw if e["type"] == "node"}
    land_ways = [e for e in land_raw if e["type"] == "way"]
    water, parks, rails = [], [], []
    GANGA_IDS = {44448876, 44448782, 44447632, 22825284}  # natural=water polygons of the Ganga/Gandak
    for w in land_ways:
        t = w.get("tags", {})
        pts = [project(*lnodes[n]) for n in w["nodes"] if n in lnodes]
        if len(pts) < 2:
            continue
        tags_type = t.get("natural") or t.get("waterway") or t.get("leisure") or t.get("landuse") or t.get("railway") or ""
        name = t.get("name", "")
        if t.get("railway") == "rail":
            # rail line (not closed ring)
            rs = simplify(pts, 0.8)
            rails.append({"n": name, "p": [r1(c) for p in rs for c in p], "br": 1 if t.get("bridge") and t.get("bridge") != "no" else 0})
            continue
        is_water = t.get("natural") == "water" or t.get("waterway") == "riverbank" or w["id"] in GANGA_IDS
        if is_water:
            if len(pts) < 4:
                continue
            ring = closed_ring(simplify(closed_ring(pts), 1.0))
            if len(ring) < 4 or ring_area(ring) < 30:
                continue
            water.append({"n": name, "p": [r1(c) for p in ring for c in p], "ganga": 1 if ("ganga" in name.lower() or "gandak" in name.lower() or w["id"] in GANGA_IDS) else 0})
            continue
        is_park = (
            t.get("leisure") in ("park", "garden", "pitch", "playground", "stadium", "zoo", "recreation_ground", "nature_reserve")
            or t.get("landuse") in ("grass", "forest", "recreation_ground", "cemetery", "farmland", "meadow", "orchard", "village_green")
            or t.get("natural") in ("wood", "scrub", "grassland")
        )
        if is_park:
            if len(pts) < 4:
                continue
            ring = closed_ring(pts)
            area = ring_area(ring)
            if area < 60:
                continue
            ring = simplify(closed_ring(ring), 1.2)
            if len(ring) < 4:
                continue
            kind = "pitch" if t.get("leisure") == "pitch" else ("forest" if (t.get("natural") in ("wood", "scrub") or t.get("landuse") == "forest") else "park")
            parks.append({"k": kind, "n": name, "p": [r1(c) for p in ring for c in p], "a": int(area)})

    # ---------------- POIs (lightweight named gazetteer) ----------------
    pois = []
    CATS = {"restaurant", "fast_food", "cafe", "hospital", "clinic", "pharmacy", "school", "college", "university",
            "station", "bus_station", "bank", "atm", "police", "fuel", "marketplace", "place_of_worship", "museum",
            "attraction", "hotel", "park", "supermarket", "convenience", "clothing", "electronics", "mobile_phone",
            "bakery", "confectionery", "greengrocer", "bicycle", "car", "motorcycle", "books", "stationery", "mall",
            "department_store", "food_court", "suburb", "neighbourhood", "quarter", "village", "town", "townhall", "courthouse"}
    for e in pois_raw:
        t = e.get("tags", {})
        name = t.get("name") or t.get("brand") or ""
        if not name:
            continue
        lat = e.get("lat") or e.get("center", {}).get("lat")
        lon = e.get("lon") or e.get("center", {}).get("lon")
        if lat is None:
            continue
        cat = (t.get("shop") or t.get("amenity") or t.get("tourism") or t.get("historic") or t.get("leisure")
               or t.get("railway") or t.get("place") or t.get("office") or "")
        if cat not in CATS:
            continue
        x, z = project(lat, lon)
        pois.append({"n": name, "c": cat, "x": r1(x), "z": r1(z), "tags": {k: v for k, v in t.items() if k in ("cuisine", "religion", "operator", "brand", "healthcare", "railway", "tourism", "historic", "amenity", "shop", "leisure", "place")}})

    data = {
        "meta": {
            "title": "Patna Life – The Real Bihar",
            "center": [LAT0, LON0],
            "bbox": list(BBOX),
            "projection": {"x": "east metres", "z": "south metres", "mLon": M_LON, "mLat": M_LAT},
            "attribution": "© OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright)",
            "osmBaseTimestamp": "2026-12-29T13:10:33Z",
            "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "counts": {"roads": len(roads), "buildings": len(buildings), "water": len(water), "parks": len(parks), "rails": len(rails), "pois": len(pois)},
        },
        "roads": roads, "buildings": buildings, "water": water, "parks": parks, "rails": rails, "pois": pois,
    }
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(raw, encoding="utf-8")
    meta = {
        "generated": data["meta"]["generated"], "fileKB": round(len(raw.encode()) / 1024),
        "counts": data["meta"]["counts"], "roadClasses": road_stats, "buildingTypes": bstats,
        "heightSources": heights_meta, "curatedServices": "see src/core/content.js",
    }
    (ROOT / "data" / "processed_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(json.dumps(meta, indent=2))
    print(f"Wrote {OUT} ({len(raw)/1024:.0f} KB) in {time.time()-t0:.1f}s")


if __name__ == "__main__":
    main()
