# OpenStreetMap attribution & licensing

Patna Life is built on real map data extracted from **OpenStreetMap** through the Overpass API.

- **Data source:** OpenStreetMap (openstreetmap.org) via Overpass API.
- **Extraction timestamp (OSM data timestamp):** `2026-12-29T13:10:33Z`.
- **Raw pulls:** `data/raw/*.json` (roads, buildings, water, parks, rail, POIs).
- **Processed game data:** `data/patna.json` → bundled into `game.js` at build time.
- **Contains:** ~10,224 road ways, ~5,408 building footprints, 90 water features, 267 parks/green areas,
  101 rail segments and 910 points of interest, converted from WGS84 to a local metre grid
  (`origin 25.6125°N, 85.15°E`; `x = (lon − 85.15) × 100450`, `z = −(lat − 25.6125) × 110850`).

**Attribution:**
> © OpenStreetMap contributors — map data available under the Open Database License (ODbL) 1.0
> https://www.openstreetmap.org/copyright

**License:** The OSM-derived data is distributed under the **Open Database License (ODbL) 1.0**
(https://opendatacommons.org/licenses/odbl/1-0/). Any public use or redistribution of the map data (including
derived databases such as `data/patna.json` and `game.js` containing it) must keep this attribution and remain
compatible with ODbL. The original game source code is separate and licensed MIT (see `LICENSE`).

This attribution is also displayed in-game in the UI footer/settings credits and in the repository README.
