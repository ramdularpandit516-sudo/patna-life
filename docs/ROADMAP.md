# Roadmap

Patna Life ships as a **lightweight Three.js open-world life-sim prototype** on real Patna OSM data, built to run on
an integrated-GPU laptop (Ryzen 5 3500U / Vega 8 / ~6.3 GB RAM). Phases below separate what is done and verified from
what is planned.

## Phase 0 — Data & city foundation (done)
- Overpass pulls for Patna roads/buildings/water/parks/rail/POIs (`data/raw/`).
- Local metre projection + `GeoIndex` collision/sliding; hero landmarks; road-aligned infill; street life layer
  (stalls, parked vehicles, trees, wires, signs, crowds, traffic, shadows); day/night, weather, sky/fog.
- Visual passes: dark road palette, layered heights, correctly shaped stalls/awnings, sign atlas, building facade
  texture.

## Phase 1 — Core life-sim loop (done)
- Player controller (third/first person), vehicles (enter/drive/horn/lights/fuel), NPCs (named + ambient crowd).
- Authoritative state machine (`src/core/state.js` `applyAction`) with save/load; shops; jobs & work shifts;
  properties (rent/buy/decor/fridge/cupboard/sleep); bank; items; skills hooks; i18n (English/हिंदी); phone & HUD;
  minimap + world map; tutorial; pause/settings; localStorage persistence.
- Co-op transport behind optional MQTT (see `docs/COOP.md`).

## Phase 2 — Life systems & story (done, verified in `tools/life_test.py`)
- 9 public-building interiors with doors, collision, sittable furniture, and real action spots.
- Auto-rickshaw ride-hailing with driver dialogue, metered fare, pay/refuse, real road-graph routing.
- Crime → wanted → police arrest/FIR → case → bail / court hearing / fine / jail sentence → record history.
- Skills & training (communication, tech, combat, fitness); combat (`R`) with NPC reactions.
- Career interview at Patna Techworks + office associate job + laptop freelance tasks.
- 5-chapter story arc with checklists, ending modal and credits.

## Phase 3 — Polish & production hardening (in progress / ongoing)
- Performance profile on real Vega 8 hardware (default Low/Auto preset).
- More street density and landmark set-dressing; facade/ground material polish.
- Verify co-op end-to-end on real networks; reconnect/error hardening.
- Additional public interiors (e.g., more dhabas/markets) and richer NPC schedules.
- Save migration/versioning for long-lived profiles.

## Phase 4 — UE5 port (planned, NOT started)
- Unreal Engine 5 handoff scaffold in `ue5-handoff/` and plan in `docs/UNREAL_HANDOFF.md` (uncompiled — UE5 is not
  installed on the current laptop).
- Requires a UE5-capable machine; port order documented in the handoff file.

## Explicit non-goals for this prototype
- No dedicated multiplayer server, no voice chat, no real-money economy, no anti-cheat.
- No claim of full-city GTA-scale content; Patna's geography is real, gameplay systems are a compact life-sim.
