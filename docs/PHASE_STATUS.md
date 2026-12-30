# Phase Status — Verified vs. Unverified / Missing

This file is deliberately blunt: only things **actually exercised by an automated test in real Chrome** are listed
as verified. Anything else is listed as unverified or missing.

- Automated suites (all run on the final build):
  - `tools/physics_test.py` — **23/23 passed** (steering, speed, rider visibility, collisions, auto ride, trains/transformers/signs, off-road placement)
  - `tools/core_test.py` — **23/23 passed** (core life-sim loop regression)
  - `tools/life_test.py` — **65/65 passed** (life systems: interiors, auto rides, crime/justice, career, story, persistence)
- Browser used for tests: real Chrome (Playwright) with **software WebGL (SwiftShader)** on this laptop
  (Ryzen 5 3500U / Vega 8 / ~6.3 GB RAM). Software rendering is slow (single-digit fps while a full-screen sky + city
  scene is drawn in software); a real GPU should be much faster. See "Performance" below.
- Test output logs / screenshots: `shots/life_test_result.json`, `shots/core_test_result.json`,
  `shots/physics_test_result.json`, `shots/*.png`.

## Verified (automated, real Chrome)

### World, identity & performance
- Bundled OSM data loads and the 3D city builds: 10,224 road ways, 5,288 rendered buildings (119 road-overlapping OSM
  footprints skipped, 1,550 infill houses), 2,755 trees, 860 streetlights, 330 detailed stalls, 72 hoardings with
  poster art, 520 utility poles, 46 pole-mounted transformers, 7 running trains, 298 parked vehicles, 78 traffic
  vehicles, 332 crowd figures, 13 cows, 8 dogs — with zero console/page errors across the three suites.
- **Roads** are continuous mitred ribbons (no torn bends / overlap flaps), with long segments subdivided; marked
  lanes, kerbs and footpaths on busy roads near hotspots.
- **Off-road placement** (asserted by `physics_test.py`): no stall centre, utility pole or transformer inside a
  carriageway; no rendered building centred on a road; stalls/poles/transformers/trees/lamps/hoardings/infill
  houses all check road clearance; buildings are filtered when their footprint sits on a carriageway.
- **Stalls**: plank counters, cloth drapes, back-rack shelves of packets, striped awnings with valance, hanging
  bulbs (additive glow at night), crates/sacks, type-specific goods for all 18 stall types (chai & samosa,
  litti chokha, pan, kirana, sweets, mobile recharge, sabzi/fruit, sarees, tyre/puncture, stationery/xerox, lassi,
  chaat, bhojanalay, medical, eggs/chicken...), framed readable **Hindi + English signboards** on the front and a
  corrugated back sheet with a pasted Bihar poster on the rear. Stalls near busy hotspots keep full detail; distant
  ones use a lighter version with the same silhouette/sign/awning.
- **Bihar signage & posters**: a 1024×1296 sign atlas (Devanagari + English shop names) and a 1024×1024 poster atlas
  with 8 vector-art posters (Bihar Dekho, Patna Metro, Chhath Puja, Litti Chokha, Sonepur Mela, Nalanda, Golghar,
  Patna Life) on hoardings, stall backs; emissive at night.
- **Electricity identity**: 520 concrete/steel poles with double cross-arms, porcelain insulators, AE meter boxes;
  5,600+ catenary span segments carrying 3-phase + LT conductors; 46 pole-mounted transformers with plinths, fins,
  bushings and yellow danger plates; 150 animated "current" glow pulses travelling along wires with flicker.
- **Trains**: 7 trains placed on real OSM railway lines near busy areas (Patna Junction, Rajendra Nagar, Kumhrar...),
  each a WAP-4 style loco + 5 blue coaches with lit windows and bogies; `physics_test.py` asserts they exist on rail
  lines and actually move along the tracks while playing.
- **Night**: Ganga ghat (steps, chhatris, aarti diyas, string lights, additive glow halos), moonlit night palette,
  lamps/stall bulbs/windows glow.
- **Performance**: static city geometry is split into spatial chunks (frustum-culled) and trees/lamps are chunked
  instanced batches; at spawn this cuts triangles submitted per frame from ~1.17 M to ~150–170 k. See "Unverified".
- **Visual realism pass (30 Dec, second round):** spawn now faces the bazaar road (stalls, poles, wires, footpath)
  instead of the empty maidan centre; concrete-slab footpath/kerb texture; asphalt grain tiled finer across the
  carriageway with worn solid edge lines; ballast-textured rail beds; per-building hue jitter (brick/concrete/painted
  plaster) and a more varied infill colour palette; trees rebuilt with branching trunks and jittered 3-lobe canopies;
  denser Gandhi Maidan tree ring; stall signboards fixed (front quad was z-fighting its dark back plate, and the back
  now carries a readable sign too); hoarding backs carry a second poster instead of a black board; gateway signs are
  readable from behind; Patna Junction's track-side wall got window rows (some lit) and a sign; sky horizon blended
  into the fog colour (removes the white horizon band) and dusk colours desaturated; player/crowd avatars got tapered
  round torsos/legs/arms, shirt hem and shoulder seams, and a less helmet-like hair cap.
- **Leaf-card trees (30 Dec, third round):** canopies now also carry crossed alpha-tested leaf-cluster cards and a
  leaf texture on the jittered lobes, so trees read as leafy silhouettes instead of smooth green balls.
- **Patna Metro corridor (Fraser Road):** 16 median pier pillars with pier caps, 6 completed deck spans with
  parapets, rebar cages on bare piers, orange barricades, and a site board with the metro poster; ambient traffic
  routing skips the construction stretch. Street-crowd figures are now solid (registered colliders via `tryPerson`).
- **Train travel:** board at Patna Junction (platform prompt outside, or the Train spot inside the station waiting
  hall) for ₹60 — the nearest rake rolls into the station, the player rides at the coach doorway in first person,
  `E` alights trackside anywhere, and the ride auto-ends at the next-station distance. Verified by a live diagnostic
  (board → dist grows → alight, camera mode restored).
- **Patna–Gaya MEMU corridor (30 Dec, fourth round):** a dedicated, game-compressed (92 km → 27.6 km) rail line
  south from Patna Junction with the real station sequence — Parsa Bazar, Ramgovindsingh Mahuli, Punpun Ghat,
  Punpun, Jatdumri, Pothahi, Nadwan, Taregna, Nadaul, Karona, Jehanabad, Jehanabad Court, Tehta, Makhdumpur Gaya,
  Bela, Ore, Chakand, Gaya Junction (19 stops). Each station gets a platform, shelter with blue tin roof, benches,
  lamp posts, a station building and a double-sided printed name board; farmland patchwork, trees and village
  houses fill the line, and a stepped Mahabodhi-style temple stands at Gaya. The rake (loco + 4 coaches with
  window pillars, seats, luggage racks, ceiling fans) runs the corridor ping-pong style, dwelling 6 s at halts
  and 12 s at termini. Boarding is by `E` at the coach door whenever it is stopped (it holds at Patna Jn while the
  player waits on the platform); inside, you sit at a window seat in first person, buy the ₹60 ticket before the
  TTE checks you (~260 m in; no ticket = ₹200 fine), hear station announcements (Hindi TTS) and the two-tone horn
  on departure, hear rail-joint clickety-clack and a speed-tracking rumble (synth in `audio.js`), and alight with
  `E` at any station. Hold **Shift** inside for ×3 speed. Phone → Map shows the live 63245 time-table (next
  station, speed, per-station ETAs) — check it on mobile before heading to the platform. Patna Junction itself got
  glossy platform slabs (specular streaks in sun/moonlight), canopy light strips with real point lights at night,
  and a footbridge over the tracks. Purav Mode fly speed raised (27 / 92 m/s boost) and its range extended down
  the whole corridor; the flying contact-shadow disc is hidden while airborne.
- **Chasing police:** with wanted ★>0 outdoors, a uniformed constable spawns behind the player and pursues on foot
  (6.1 m/s, slides around obstacles); sustained contact ≥0.85 s triggers the existing arrest → case → jail flow;
  entering a building/vehicle/train or outrunning him (90 m) breaks the chase. The stationary thana check remains as
  a secondary arrest path. Verified live: cop spawned, moved, and arrested (CASE-01-1) in the diagnostic.
- **Family at home:** your rented/owned home now has Maa (kitchen corner) and Papa (by the TV) — talk prompts give
  Maa's home food (+45 energy, once/day) and Papa's ₹200 pocket money (once/day).
- **Character voice:** Gemini TTS clips recorded for Ramu, Litti Bhaiya and Mohan Kirana (`media/voice/*.wav`,
  played on talk); the remaining 14 named NPCs + Maa/Papa/station announcement/police warning lines were blocked by
  the Gemini TTS daily quota (HTTP 429 on 30 Dec) and instead speak via the browser's Hindi speech voice with the
  same Hinglish lines (`VOICE_LINES` in `main.js`). Run `python tools/tts_voices.py media/voice` after the quota
  resets and add the ids to `VOICE_CLIPS` to upgrade them to recorded clips.
- **Discoverability:** `I` opens the Bag (inventory) directly, `M` opens the map; map has always-visible quick pins
  (Junction, Gandhi Maidan, PMCH, Patna Sahib, Golghar) plus click-to-pin anywhere; NPC prompts now show
  "Talk (E) · Punch (R)" so combat is discoverable; every humanoid gained a contact-shadow disc.
- **🕊 Purav Mode (creative fly):** name-gated creative mode — press `X` (or Phone → Settings → Purav Mode) to fly
  freely over Patna (Space up, Ctrl/C down, Shift boost 44 m/s, no gravity/collision, max altitude 300 m, all
  landmarks marked seen). Access is restricted to the character named **"Purav"** (`isPuravName()` in `main.js`
  checks `profile.profile.name`); any other name is refused with a toast, enforced both in the toggle and in the
  per-frame fly sync. Landing is safe (drops to open ground). Verified live: Purav rises/forwards/descends/lands;
  "Ramesh" is blocked via both the API and the `X` key.
- **Train realism pass (30 Dec, fifth round):** corridor station structures are no longer built at Patna Junction
  itself (they sliced through the hero station in aerial view); Jn footbridge recoloured light concrete; every
  corridor station now has a second platform on the opposite side, a **ticket hut** with counter + TICKET sign at
  the platform end, and printed name boards facing both track and platform. Overhead-electrification (OHE) portals
  straddle the corridor track every 60 m (posts, portal beam, droppers). Decorative rakes now also halt at Patna
  Junction (9 s dwell at their nearest Jn point) and **every train is boardable**: Patna–Gaya MEMU at any of its
  19 stops (seated interior ride) and the Jn rakes at their door (standing ride). Inside the MEMU a chai/vendor
  hawker walks through periodically ("Chai garam!" — buy with E, restores energy). **Train accidents are real:**
  being hit by a moving rake (corridor or decorative) drops health and **breaks your leg** (hobble speed ×0.45,
  persisted in `profile.flags.legBroken`); Maa and Papa rush to you on the spot, and their prompt takes you to
  PMCH hospital where the plaster treatment is free and clears the fracture. Station announcements play (Hindi
  TTS + chime) when you are near a station, train arrivals/departures announce themselves within earshot, and
  passing trains blow their two-tone horn scaled by distance (`AudioSys.trainHorn(long, vol)`). Perf: camera far
  now follows the fog distance (was a fixed 3000 m, which drew ~1000 calls at spawn — now ~390), tree/lamp
  instance buckets widened to 480 m cells, corridor base ground restricted to z>6000, and the auto-rickshaw
  settles at its drop point without creeping. Purav Mode fly is faster (27 m/s, Shift 92 m/s) and ranges over the
  whole corridor (z to 32000); its contact-shadow disc hides while airborne.

### Physics, riding & collisions (`tools/physics_test.py`)
- `F` enters the nearest parked vehicle from open ground; the player avatar is **re-parented into the vehicle**,
  visible and seated while driving.
- Holding `W` accelerates to real road speed (scooter > 5 m/s in the test; top speeds 13.5–24 m/s by vehicle type).
- Steering: `D` / `ArrowRight` steers screen-right (heading **decreases**); `A` / `ArrowLeft` steers screen-left
  (heading **increases**).
- `F` exits: player avatar returns to the foot group, stepped out beside the vehicle.
- On-foot player is **blocked by a parked vehicle** and by an **NPC** (does not pass through).
- Driving into another stationary vehicle **collides and stops short** (damage increases).
- Ambient traffic **brakes and stops** for the player standing ahead.
- On foot, collisions use the same `GeoIndex` blockers (buildings, trees, lamps, stalls, poles, transformers,
  hoarding posts, parked vehicles, NPCs) with sliding.

### Auto ride (`tools/life_test.py`)
- Prompt at the stand, 8 real destinations with distance + metered fare (night charge), **Refuse** moves no money,
  **Pay** deducts the fare via `payFare` and starts a ride along the real OSM road graph (A* over roads).
- The taxi auto now **accelerates, follows the route, brakes to a stop at the destination and holds** with brake
  lights; the player is seated inside as a passenger; on arrival the player is placed out at the drop point and the
  auto stays there. (Previously the ride never stopped; fixed and covered by `ride arrived at destination`.)

### Core life-sim loop (`tools/core_test.py`)
- New game creation with name; tutorial modal; enter game.
- Player movement on foot (keyboard), camera modes.
- Phone opens with 9 tabs (Work, Story, Case, Ghar, Bank, Bag, Map, Co-op, Settings); Escape closes it.
- Bank deposit / withdraw via Phone → Bank; shop purchase via Ramu's shop modal; item use from Bag.
- Vehicle enter / drive (accelerates, burns fuel) / exit.
- Property office: rent a room, enter it from Phone → Ghar, sleep to next day (energy restored).
- Weather switch (rain), graphics preset switch (Low), language toggle (English ↔ हिंदी).
- Pause/resume via Escape; save + reload + Continue restores profile.

### Life systems (`tools/life_test.py`)
- **Public buildings with interiors:** station waiting hall, police station, hospital, college, civil court,
  Patna Techworks office, Litti-Chokha Rasoi dhaba, Bailey Road Mall — door prompt, enter, interior prompts,
  exit through the door; bench sitting and standing up.
- **Station actions:** platform ticket ₹10, cutting chai ₹15.
- **College training:** communication class ₹150 (+36 XP).
- **Career:** office job blocked before interview, HR interview 3-question flow, hired, office shift with 3 tasks
  → paid ₹850, laptop freelance task ₹40 + tech XP with cooldown.
- **Dhaba:** litti-chokha thali ₹120 restores energy; **Mall:** fashion store opens the real shop modal.
- **Theft → FIR/case → police station → lock-up → sentence → release**, **bail** via Phone → Case.
- **Court hearing** reduces fine 25 % (₹300 → ₹225); pay fine closes the case.
- **Combat:** `R` punch near an NPC gives combat XP + assault wanted.
- **Story:** 5 chapters with live checklists; ending modal "Patna Ka Nawab" triggers when all done; credits and
  Phone → Story tab (chapters + skill levels).
- **Persistence:** career, skills, justice record and story ending survive reload + Continue.

## Unverified (implemented, not yet proven by an automated test in this environment)
- **Two-browser co-op over MQTT** (`wss://broker.emqx.io:8084/mqtt`): code exists and is bundled, UI flow exists,
  but end-to-end two-client multiplayer has not been verified (public broker reachability varies).
- **Real Vega 8 GPU frame rate**: all tests ran on SwiftShader (software). Rendering in software is slow because the
  full-screen procedural sky and city fill-rate are CPU-rasterised here; real hardware acceleration was not measured
  in this environment. Graphics default to Low/Auto and static geometry is chunked for frustum culling.
- **Hindi UI strings**: keys exist for all new life UI; only a subset of screens was visually proofread in Hindi.
- **Hospital treatment, fitness drill, akhara sparring, mall electronics store, property buying** (owned home):
  same code paths as tested actions; story setup used `buyProperty`, but these were not each individually clicked
  through in a dedicated test.
- **Job list beyond `office_associate`** and **long-session stability** (multi-hour play, memory growth).
- **Audio** (WebAudio synth, horn, rain) — created on first click in the browser; not asserted by tests.
- **Train collision with player** — trains run on the OSM rail corridors for scenery; they are not solid to the
  player (walking on tracks is possible). You *can* ride them (₹60, doorway first-person), but the rake does not
  push you if you stand on the track.
- **Strangers' home interiors** — only your own rented/owned homes and the 8 public buildings are enterable;
  ordinary OSM houses have doors in the street layer but no interiors.
- **Recorded voice for every character** — only Ramu, Litti Bhaiya and Mohan Kirana have Gemini-recorded clips
  (TTS quota hit on 30 Dec); the rest speak with the browser Hindi voice until the quota resets and
  `tools/tts_voices.py` is re-run.

## Not implemented / out of scope for this prototype
- **Unreal Engine 5 build**: not installed on this laptop; `ue5-handoff/` + `docs/UNREAL_HANDOFF.md` are an
  **uncompiled plan/scaffold**, not a working UE5 project. No Blueprints, no `.uasset` content.
- **Dedicated multiplayer server, anti-cheat, voice chat, matchmaking** — co-op relies on a public MQTT broker.
- **Full GTA-scale content** — the map is real Patna, gameplay is a compact life-sim prototype.
- **Pedestrian/vehicle traffic collision damage, wanted police chases, weapons** beyond the punch interaction.
- **Mobile/touch controls** — desktop keyboard + mouse only.
- **Cloud saves** — saves live in browser `localStorage` only.
- **Real-money economy** — in-game rupees only.
