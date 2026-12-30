# Unreal Engine 5 Handoff (UNCOMPILED — plan & scaffold only)

> **Honest status:** Unreal Engine 5 is **not installed** on this machine (HP ProBook 445R G6, Ryzen 5 3500U,
> Radeon Vega 8, ~6.3 GB RAM; no Epic Games Launcher / UE install / MSVC / .NET SDK). Nothing in `ue5-handoff/` has
> been compiled, opened in the editor, or run. It is a documented **migration scaffold** for a future UE5 machine,
> not a working UE5 build. The playable deliverable today is the Three.js web game in this repository.

## Why not UE5 here

- UE5 editor + shaders typically need 16–32 GB RAM and a discrete GPU; this laptop has ~6.3 GB RAM and Vega 8.
- An install would consume most of the free C: space (~38.8 GB) and make the machine unusable for normal work.
- Agreed deliverable: a lightweight browser game on the **same Patna OSM geography** that runs on this laptop,
  plus this handoff folder for porting to UE5 later on a stronger machine.

## What to port (from this repository)

| Three.js module | What it contains | UE5 target |
| --- | --- | --- |
| `data/patna.json`, `data/raw/*.json` | OSM roads (polylines + class), buildings (footprints), water, parks, rail, POIs | Convert to UE5 `SplineComponent`s / procedural mesh / PCG or GIS import; keep ODbL attribution |
| `src/core/state.js` | Authoritative economy / jobs / justice / skills (`applyAction`) | Port rules to a UE5 `UGameInstanceSubsystem` (C++); keep pure-data profile JSON save |
| `src/core/lifecontent.js` | Public buildings, auto destinations & fare, trainings, interview, crime/jail rules, 5-chapter story | Data assets (`UDataAsset`) / DataTables |
| `src/gameplay/life.js` | Auto ride A* over OSM road graph, public interiors, crime/jail flow, combat, interview, story ending | C++ `AActor`/component systems; crowd/vehicle AI via Behavior Trees; pathfinding via custom road graph or NavMesh + road splines |
| `src/world/*` | City generation (roads, buildings, landmarks, street life, signs, shadows, sky, weather) | PCG / HISM / Nanite/Lumen equivalents; keep same layered road heights and hero landmarks |
| `src/gameplay/*` | Player, vehicles, NPCs, jobs, interiors, audio | UE5 Character / Chaos Vehicles / MetaSounds |
| `src/ui/*` | HUD, phone (9 tabs), modals, en/hi i18n | UMG widgets / Slate, same flows |

## Suggested UE5 project skeleton (`ue5-handoff/`)

`ue5-handoff/README.md` describes a minimal UE5.3 project layout (`Config/DefaultGame.ini`, source module stub,
data tables placeholders, data copy script). It is intentionally **not** a runnable `.uproject` with compiled
binaries; no `.uasset` files are included (they require the editor to create).

## Recommended porting order on a UE5-capable machine

1. Create a blank C++ Third Person template project (UE 5.3+), enable Enhanced Input.
2. Import OSM data: write an editor Python script to convert `data/patna.json` roads → road splines, buildings →
   procedural meshes or HISM instances; verify scale (metres → 100× cm).
3. Port `applyAction` rules from `src/core/state.js` into C++ and load/save the profile JSON unchanged.
4. Rebuild the city builder as PCG + road-aligned building placement; reuse hero-zone rules and height layers.
5. Port player/vehicle/phone/HUD flows; port public building interiors (station, police, hospital, college,
   court, company, dhaba, mall, jail) as level instances.
6. Port life systems (auto ride, interview, crime/jail, combat, story ending) and localize via String Tables.
7. Re-run the gameplay checklist in `docs/PHASE_STATUS.md` in PIE; only then claim UE5 parity.

## Not included / limitations

- No `.uproject`, no compiled binaries, no Blueprints, no UE assets.
- No Lumen/Nanite/World Partition configuration, no multiplayer replication for UE5.
- The web game remains the only tested, playable build.
