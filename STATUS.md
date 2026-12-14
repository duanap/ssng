# SSNG engineering status: 2026-12-14 / stage 11

Development branch only. No substitute original map, generated visual references, paid GitHub features, GitHub Actions, merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Shared dependency-free flat collision and movement transform in public/collision-core.js; authoritative SpatialState retains the same collision semantics. Per-seat fixture-only prediction descriptor/epoch, bounded local extrapolation and collision-safe reconciliation, no predicted position transmitted. Motion invalidated on relocation, phase/task or connection restrictions.
- SnapshotBuffer retains 32 frames/800ms, continuous visibility tracks, 100ms interpolation, no remote extrapolation, resets across visibility gaps, teleports and phase changes. Optional HUD shows server and local display coordinates.
- Offline measured map candidate compiler / CLI validates existing evidence schema and outputs structural collision candidate; refuses screenshot-only geometry and never authorizes release.
- Rapier 0.21.0 optional offline static shape-cast comparison, result audit and resource lifecycle; NOT an authoritative gameplay engine or installed WASM run. Current AABB remains authoritative.
- Newly located April 28, 2021 archive tutorial describes four switches aligned to center. ARCHIVE server adapter and both clients now support four slider inputs. FULL/EXTENDED include six ordinary task types; separate emergency gives 7/9 engineering interactions. QUICK unchanged. Archive numeric values/tolerance and all locations/distribution remain synthetic; medicine and lab restart unresolved.

## Verification

Stage 10 declared 162 root tests + 2 optional Socket.IO cases. Stage 11 adds 15 root cases (10 prediction/archive/compiler, 2 room projection, 1 positive compiler, 2 Rapier mock) and 1 optional real Rapier case: **177 root, 180 including optional**, not 180 passes.

- Native Node.js 22.16.0 reconstructed subset: **41/41 pass** (32 previous cases including updated all-seven TaskBook test, plus nine prediction/archive cases copied from the ten-case prediction suite; offline candidate compiler case excluded from the native subset). 19 exact repo source/test blobs hash-verified, including new collision-core ca9ba2fc3e18723366c4bc655e92b1f7c215c319; prediction e2aa4a56f777bf93e6f59a1c791e6b2d760a8a7c; spatial 83dcdcda64c99daf598c43bb38691162e5d82c49; lab-client b6045a686adacda75d25a81719be1def840c80ec; updated task-mechanics 49056752e1af58bc8d833f8b6b1be4691e677ca5; lab-task-suite 954d1d546a7d50ecbbf0b170e94b51d77323ac6c; task-controls 1629573f2f4e6a1c022097375642c7df1000c83c; updated lab-task-suite test 4ffe31363cc29e5055fee3fc2b87085232bf2070. Local test subset differs from full repo suite by omitting one offline compiler case.
- Connector JS: 10 new prediction/archive/compiler cases and 9 prior spatial/client tests passed; 10 full/extended room regressions and 2 prediction room cases passed; 8 scene/camera/compiler cases and 2 mock Rapier probe cases passed. Nine cases overlap native execution and are not counted twice. **73 distinct executed cases** across environments. Connector room tests use deterministic crypto/clone stand-ins. One oversized regression batch exceeded connector call limit; unexecuted groups not counted.
- Direct GitHub/npm DNS still unavailable; full native npm run check, HTTP tests, installed Rapier WASM, optional dependency builds, actual Socket.IO/WebRTC/WebGL/mobile tests remain unexecuted. No real latency/FPS or complete production claim.

## Remaining

Original map geometry, medicine/restart experiment tasks, original policies and asset review remain outstanding. Real Rapier parity and integration (offline adapter only), formal 3D assets and bindings, actual browser and network/media builds, native complete suite, mobile performance and deployment pending. See docs/MOVEMENT_PHYSICS.md, docs/ENGINEERING_LAB.md, docs/research/2021-baseline.md.
