# UE5 Handoff Scaffold (UNCOMPILED)

> This folder is a **plan/scaffold only**. It has not been compiled or opened in Unreal Engine 5 — UE5 is not
> installed on this machine (see `docs/UNREAL_HANDOFF.md`). The only tested, playable build is the Three.js web
> game in the repository root.

## Intent

Help a future port of Patna Life to UE5 on a machine that can run the editor (16 GB+ RAM, discrete GPU,
UE 5.3+, Visual Studio 2022 with C++ game-dev workload).

## Files here

- `Config/DefaultGame.ini` — minimal project metadata / OSM attribution setting.
- `Source/PatnaLife/PatnaLife.Build.cs` — module stub (not compiled).
- `Source/PatnaLife/PatnaLifeModule.cpp` — module stub (not compiled).
- `Content/Data/README.md` — where to copy `data/patna.json` and the OSM attribution.

## Not present (requires UE5 editor)

- `.uproject`, binaries, `.uasset` maps/materials/data tables, Blueprints, cooked content.
- Editor Python import scripts for roads/buildings are described in `docs/UNREAL_HANDOFF.md` step 2.

## Suggested source of truth

Port rules from `src/core/state.js` (`applyAction`), story/career/crime content from `src/core/lifecontent.js`,
and the verified feature checklist from `docs/PHASE_STATUS.md`.
