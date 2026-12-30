# Patna Life — The Real Bihar

A playable 3D open-world life-simulation set in **real Patna**, built on real OpenStreetMap geography
(Gandhi Maidan, Patna Junction, Fraser Road, Boring Road, Kankarbagh, Rajendra Nagar, Bailey Road, Ashok Rajpath,
Patna Sahib, Ganga riverfront / Marine Drive, Golghar, Kumhrar, Eco Park and more).

**Live game:** https://ramdularpandit516-sudo.github.io/patna-life/

**Promo video (63 s, Gemini TTS narration):** `media/patna-life-cinematic.mp4` — also online at
https://ramdularpandit516-sudo.github.io/patna-life/media/patna-life-cinematic.mp4
**Poster:** `media/patna-life-poster.jpg` — https://ramdularpandit516-sudo.github.io/patna-life/media/patna-life-poster.jpg

> **Important & honest note about UE5:** Unreal Engine 5 is **not installed** on this laptop and cannot run
> comfortably on a Ryzen 5 3500U / Vega 8 / ~6.3 GB RAM machine. The playable deliverable here is therefore a
> **lightweight Three.js (WebGL) open-world prototype** designed for this laptop (defaults to Low/Auto graphics),
> bundled into a single `game.js` with **zero runtime CDN dependencies**. A UE5 handoff folder
> (`docs/UNREAL_HANDOFF.md` + `ue5-handoff/`) is included as an **uncompiled scaffold / plan only** — it has not
> been built or tested in Unreal.

**Latest fixes (30 Dec 2026):** steering corrected (`A` left / `D` right), realistic vehicle speeds, the player
avatar is now visible seated while riding, collisions between player/vehicles/NPCs/structures, auto rickshaw stops
at the drop point, stalls redesigned with readable signs & goods, Bihar posters/signage, pole transformers, sagging
wires with flowing current pulses, running trains on real rail lines, road geometry & road-clear placement fixed,
and chunked world rendering for better FPS.

## Play

Open the live link above in Chrome/Edge (desktop). First load builds the city from bundled OSM data (~4.6 MB
single JS bundle, no network needed after load). Click **Play** (New Life or Continue).

- **Language:** English / हिंदी toggle on the menu and in Settings.
- **Graphics:** Low / Medium / High + Auto in Settings; Low/Auto is the default on integrated GPUs.
- **Save:** progress auto-saves to `localStorage`; Continue picks up where you left off.

### Controls (quick)

| Key | Action |
| --- | --- |
| `W A S D` | Walk / drive / steer |
| Mouse | Look (click canvas to capture mouse) |
| `Shift` | Sprint on foot |
| `Space` | Jump / handbrake |
| `E` | Interact: talk, shop, enter buildings, work task, sit, use laptops/counters |
| `F` | Enter / exit nearest vehicle |
| `H` / `L` | Horn / headlights |
| `R` | Punch / combat |
| `Tab` | Phone (Work, Story, Case, Ghar, Bank, Bag, Map, Co-op, Settings) |
| `M` | World map |
| `V` | Toggle first / third-person camera |
| `P` / `Esc` | Pause / close |

Full details: [`docs/CONTROLS.md`](docs/CONTROLS.md).

## What is in the game

**City & world**
- Real Patna road network (10,224 OSM ways), 5,288 rendered buildings (road-overlapping OSM footprints dropped,
  plus 1,550 infill street-front houses), water, parks, rail lines and ~910 POIs imported from Overpass
  (see `data/raw/`, timestamp `2026-12-29T13:10:33Z`).
- Hero landmarks (Gandhi Maidan, Patna Junction, Golghar, Patna Sahib, Ganga ghat & aarti lamps, Mahatma Gandhi
  Setu, Kumhrar, Marine Drive, etc.) plus a Bihar street-life layer:
  - **330 detailed bazaar stalls** — plank counters, cloth drapes, back-rack shelves, striped awnings, hanging bulbs,
    crates and type-specific goods (chai-samosa, litti chokha, pan, kirana, sweets, mobile recharge, sabzi, sarees,
    tyre puncture, stationery, lassi, chaat, bhojanalay, medical, eggs/chicken...), readable **Hindi + English
    signboards**, corrugated back sheets with pasted posters. Near hotspots stalls are full detail; distant ones use
    a lighter same-silhouette version.
  - **Bihar signage & poster art** — 18-sign atlas (Devanagari + English) and 8 vector-art posters (Bihar Dekho,
    Patna Metro, Chhath Puja, Litti Chokha, Sonepur Mela, Nalanda, Golghar, Patna Life) on hoardings & stall backs.
  - **Electricity** — 520 concrete/steel poles with double cross-arms, porcelain insulators and AE meter boxes,
    5,600+ sagging 3-phase + LT wire segments, 46 pole-mounted transformers (fins, bushings, danger plate) and
    animated "current" glow pulses running along the wires.
  - **Running trains** — 7 trains (WAP-4 style loco + 5 lit coaches) moving along the real OSM railway lines near
    Patna Junction, Rajendra Nagar and Kumhrar.
  - Parked vehicles (298), ambient traffic (78), crowds (332), cows & dogs, trees (2,732), streetlights (860),
    shadows, day/night cycle, weather (sunny / cloudy / rain / heavy / thunder / fog), sky + fog.
- **Clean roads & placement:** roads are continuous mitred ribbons with lanes, kerbs and footpaths; buildings,
  stalls, poles, transformers, hoardings, trees, lamps and infill houses are all checked against the road network so
  they never sit on a carriageway.
- **Real collisions:** on foot you are blocked and slide around buildings, trees, lamps, stalls, poles,
  transformers, hoarding posts, parked vehicles and NPCs. While driving, the vehicle collides with world geometry,
  other vehicles, traffic and NPCs (speed drops, damage rises); ambient traffic brakes for you.
- **Performance:** static city meshes are split into spatial chunks and trees/lamps are chunked instanced batches,
  so the renderer frustum-culls most of the city (≈150–170k triangles submitted per frame at spawn instead of
  ~1.17M). Graphics default to Low/Auto on integrated GPUs.

**Life systems (all playable in-game, not fake buttons)**
- **Public buildings with real interiors:** Patna Junction waiting hall (sit on benches, buy a ₹10 platform
  ticket, cutting chai at the stall, leave through the door), Patna Police Station (FIR / surrender / lock-up),
  PMCH hospital (₹150 treatment), Patna College (communication & tech classes), Patna Civil Court (hearing),
  Patna Techworks office on Boring Road (HR interview, office desk, laptop), Litti-Chokha Rasoi dhaba
  (₹120 thali), Bailey Road Mall (fashion & electronics stores).
- **Auto rides with driver & fare:** available at the rickshaw stand (and any parked auto). Pick a destination from
  8 real Patna spots, see distance + meter fare (night charge after 22:00), then **Pay** or **Refuse**. Paying
  starts a ride along the real road graph (A* over OSM roads); refusing makes Auto Bhai move on. Money is
  deducted through the same authoritative economy action (`payFare`). The auto accelerates along the route,
  **brakes to a stop at the destination** and holds; the player sits inside as a visible passenger and steps out at
  the drop point.
- **Crime, police, FIR, court, jail:** rob a shop counter (theft) or punch an NPC (`R`). Wanted level rises
  (★★★ max). Near a police officer you get warned and then arrested; you can also surrender at the thana.
  A case (FIR/CASE) is opened with bail (₹250 × wanted) and fine (₹300 × wanted) and sentence (30 s × wanted).
  Attend the hearing at Patna Civil Court (10:00–17:00) to cut the fine 25 %, pay bail/fine from Phone → Case,
  or wait out the sentence in the lock-up and walk out through the gate. Every outcome is recorded in your
  case history.
- **Skills & training:** communication, tech, combat, fitness with XP levels (Lv 2 at 100 XP, +100 per level).
  Communication adds interview bonus points; tech raises freelance pay; combat raises punch damage.
- **Career:** pass the 3-question HR interview at Patna Techworks (correct answers + bonus from communication
  level; score ≥ 2 of 3). Hired → Junior Associate (`office_associate`, ₹850/shift, 3 tasks, 09:00–19:00) with
  2 completed shifts for the story chapter. Laptop freelance tasks (₹40 + tech scaling, 12 s cooldown).
- **Combat:** `R` punches the nearest NPC in front of you; ambient NPCs stagger/flee, named NPCs count as assault
  and raise wanted level. Combat skill increases with each hit.
- **Story — 5 chapters:** Arrival → Roots → Career → Wheels & Respect → **Patna Ka Nawab**, tracked on Phone →
  Story with live checklists and progress. Completing all chapters triggers the **ending modal** with a chapter
  recap, your stats and credits; free roam continues afterwards.
- **Existing life-sim loop:** jobs/shifts (chai helper, waiter, shop assistant, delivery, taxi, mechanic, doctor,
  teacher, police patrol, student + office associate), shops with buy/sell, property rent/buy/decor/storage/sleep,
  bank deposit/withdraw, vehicles (auto, taxi auto, e-rickshaw, sedan, scooter, bike, cycle) with fuel,
  owned vehicles, NPCs with dialogue/lore, tutorials, minimap, landmark discovery, weather/time.
  (See `docs/PHASE_STATUS.md` for the exact verified list.)

**Co-op:** optional 2-player co-op over a public MQTT broker (host-authoritative clock/weather; personal wallets
validated locally). See [`docs/COOP.md`](docs/COOP.md). No dedicated server is included.

**Promo video:** [`media/patna-life-cinematic.mp4`](media/patna-life-cinematic.mp4) — cinematic tour of Patna Life
with Hinglish narration (Gemini TTS) — plus poster `media/patna-life-poster.jpg`.

## Tech stack & layout

- `three` (WebGL renderer), `mqtt` (co-op), `esbuild` (bundling) — all dev/build-time; the shipped game is
  `index.html` + `styles.css` + `game.js`.
- `src/core/` — data content, i18n (en/hi), authoritative state machine (`state.js` `applyAction`), life content
  (`lifecontent.js`), utilities.
- `src/world/` — city builder (roads, buildings, landmarks, street life, signs, shadows), textures.
- `src/gameplay/` — player, vehicles, NPCs, jobs, interior/property rooms, public rooms, life systems, audio.
- `src/ui/` — HUD, phone, modals, UI controller, shared labels.
- `src/net/` — co-op MQTT lite client.
- `data/` — raw OSM pulls and generated `patna.json`; `tools/` — build, serve, screenshots, automated tests.
- `shots/` — verification screenshots and test result JSON; `media/` — promo video/poster.

### Build & run locally

```bash
npm install          # once
node tools/build.mjs # bundles src/ → game.js (~4.6 MB)
node tools/serve.mjs # static server on http://localhost:5173/
```

Automated real-Chrome tests (software WebGL in headless Chromium via Playwright):

```bash
python tools/physics_test.py http://localhost:5173/  # physics, steering, collisions, auto stop, trains/transformers (23 checks)
python tools/life_test.py http://localhost:5173/     # life systems (65 checks)
python tools/core_test.py http://localhost:5173/     # core life-sim loop regression (23 checks)
python tools/shot_spots.py http://localhost:5173/    # eye-level screenshots of key Patna spots
python tools/capture_cine.py && python tools/make_cine.py  # promo video + poster (needs media/tts narration WAVs)
```

## Data attribution

Map data © OpenStreetMap contributors, available under the Open Database License (ODbL 1.0).
Full attribution and license notes: [`docs/OSM_ATTRIBUTION.md`](docs/OSM_ATTRIBUTION.md).

## Status & limitations

See [`docs/PHASE_STATUS.md`](docs/PHASE_STATUS.md) for what has been **verified by automated tests** vs. what is
**not implemented** (e.g., no UE5 runtime, no dedicated multiplayer server, no voice chat, public MQTT broker
limits, performance measured on integrated GPU). See [`docs/UNREAL_HANDOFF.md`](docs/UNREAL_HANDOFF.md) for the
uncompiled UE5 handoff plan.

## License

Game code: MIT (see `LICENSE`). OSM-derived data: ODbL 1.0 (see attribution above).
