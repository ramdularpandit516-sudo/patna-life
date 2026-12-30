# Data for the UE5 port

Copy from the web game repository:

- `data/patna.json` — processed Patna OSM geometry (roads, buildings, water, parks, rail, POIs) in local metre
  coordinates (x east, z south; origin lat 25.6125, lon 85.15).
- `data/raw/*.json` — raw Overpass pulls (timestamp `2026-12-29T13:10:33Z`).
- `docs/OSM_ATTRIBUTION.md` — required attribution text:
  "© OpenStreetMap contributors, ODbL 1.0".

These files are data only; no Unreal assets are generated here. See `docs/UNREAL_HANDOFF.md` for the suggested
import order.
