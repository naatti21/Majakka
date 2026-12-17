# PROJECT_STATE: Majakka

Updated: 2026-12-17 · Rules: `AGENTS.md` · Vision and decision log: `PROJECT-HANDOFF.md` (updated 2026-11-09), `docs/MAJAKKA_MASTER_DEVELOPMENT_BLUEPRINT_v1.0.md`

## What it is

GPS / real-map game ("The Living World"): the player walks real places, finds Nodes and lights beacons (majakat), meets Kaiku creatures. Dark but readable Nocturne style; the world comes from Nodes, Kaikut, light and networks, not modelled buildings.

## Current code

- The current game is `world/` (GPS World): `app.mjs`, `map.mjs`, `player.mjs`, `beacons.mjs`, `catalog.mjs`, and `world/game/` (`world3d.mjs`, `creatures.mjs`, `species.mjs`, `ecology.mjs`, `encounter.mjs`, `terrain.mjs`, `water-mask.mjs`, `progress.mjs`, `config.mjs`, `landmarks.json`).
- Root `*.js`/`*.css` files (atlas, lumen, living, rift, live-field…) and the many `*-visual-smoke.yml` workflows are earlier prototypes (v0.4–v0.11).
- `backend/worker.mjs`: small shared-Kaiku API worker.
- Tests: `node --test tests/*.test.mjs`, `node --check backend/worker.mjs`. Browser QA: serve the repo root with `python3 -m http.server 4187` (the port `world/browser-qa.mjs` and `gps-world.yml` expect, or set `WORLD_URL`), then `node world/browser-qa.mjs` with `CHROMIUM_PATH`.

## Done on main

World Loop v1.0 (playable Nodes, shared Kaiku encounters, RPG progression); World 3D (#22: Kaiku creatures, 3D beacons, light beams, areas); terrain-aware Kaikut (#29): water mask from a pinned OpenFreeMap build (`tools/world/water-mask.mjs` → `world/game/water-mask.mjs`, covers Tampere+Nokia and Ruovesi only), `species.habitat` land/air/water, no land species on lakes, shores emphasised. Shared ecology stays deterministic.

## Open PRs (all Codex, based on main)

#23 First Light → #24 Blue Hour → #25 fullscreen map + dock menus (#25 contains all three), #26 GPS player marker and ranges, #27 zoom-scaled 3D models. Plan: merge #25 only after Teemu's phone play test, close #23/#24. Claude's review of #25: P2 OSM attribution hidden by the dock at 360 px, P3 Kaiku under the HUD.

## Known issues

- `gps-world.yml` `pilot` job is intermittently red (reload `.gnode` wait in browser-qa) and has a 10-minute timeout that slow npm/Playwright installs can hit.
- New pilot regions need an `AREAS` update and a rerun of the water-mask tool.
- Codex commits and comments appear under Teemu's GitHub account.

## Decisions

- Teemu 2026-12-14: no merging of the Codex chain before his phone feedback.
- Kaikut follow terrain: no wolves in lakes; winged and water species may live on water.

## Next

Teemu's phone play test of #25 → merge or fix; then #26/#27.
