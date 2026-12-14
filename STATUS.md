# SSNG engineering status: 2026-12-14 / stage 14

Development branch only. No replacement original map, generated assets, paid GitHub features, Actions, merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Lobby NDJSON subscription takeover now emits a final TRANSPORT_REPLACED error to the old stream before ending it. New stream keeps the existing authenticated seat, readiness and preferences.
- Lobby client treats takeover as terminal for that page: stops reconnect/poll loops, freezes controls, hides lab entry, cancels queued commands and ignores stale results. Displays a manual refresh instruction. This is cooperative client behavior, not server-side revocation of the shared token; an already accepted request may still finish.
- Added three red/green regressions: one actual HTTP takeover test, two tests executing the real dependency-free app module in Node VM with DOM/fetch/timer stubs. Updated existing stream regression.
- Added optional tools/verify-lobby-browser.py covering mobile landscape viewport, create/join/ready/reload and takeover. Browser execution remains blocked by environment policy.

## Verification

- Reconstructed all 39 root test files and required modules from exact Git blobs in a local Node.js 22.16.0 workspace. Replaced the previous derived nine-case prediction subset with the complete original test file. Re-ran all tests with actual Node ESM and TCP/HTTP.
- **Complete root suite: 190 tests, 190 pass, 0 fail, 0 skipped, 0 cancelled.** Previous 78 passing + 109 additional existing cases + 3 new cases. All 83 reconstructed files match candidate Git hashes. This is full root test coverage, not a complete checkout or full npm run check.
- Three new regressions reproduced failures before the fix and passed afterward. All pre-existing root tests are now executed, including map validation, client motion, role policies, task challenges, room/HTTP/stream, voice controller and physics adapter tests.
- Actual Chromium 144.0.7559.96 launched with installed Python Playwright, but initial loopback navigation was denied by ERR_BLOCKED_BY_ADMINISTRATOR. No browser/phone pass claimed. GitHub/npm direct DNS remains unavailable. No optional dependencies were installed.
- 190 root cases + 3 optional native acceptance cases = 193 declared automated cases. The optional Socket.IO (2) and Rapier WASM (1) acceptance cases remain unexecuted. Actual audio, Vue/Three.js build, WebGL, touch device and browser behavior remain unverified.

## Remaining

The dependency-free engineering lab is covered by the complete root suite; genuine 3D map measurements, two missing original task interactions, approved assets, optional runtime builds, real browser and voice acceptance remain release blockers. See docs/NATIVE_VALIDATION_STAGE14.md.
