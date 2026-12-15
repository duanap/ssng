# SSNG engineering status: 2026-12-14 / stages 31–32 (partial acceptance)

Development branch only. Formal START and production startup remain blocked. No original-map substitutes, generated visual references, paid GitHub features, Actions, main merge or deployment.

## Stage 31: realtime lease correction and native validation

- Room frame renewal now checks the target room's exact seat grace and idle deadlines, detects expiration of any member and rechecks the current match generation before renewing the caller's lease. Expired server-push connections and old generation frames cannot resurrect seats or retain an obsolete match. Healthy high-frequency frames avoid unnecessary connection sync; actual connection changes still update. A projection fault immediately revokes the affected room's media policy.
- Added eight tests including actual Node TCP/HTTP NDJSON adapter test with a deterministic clock and match double, not the complete createApp integration. The real TCP test verifies expired session and generation error termination, no additional private projection, and unrelated stream continuity.

## Stage 32: attributable acceptance results

- Local verify:delivery adds independent replica-readiness step and records package version, actual Git HEAD and clean worktree before/after checks, Node version/platform/arch. A missing, dirty, or changed checkout cannot count as complete selected acceptance. Failed/blocked steps (including requested browser checks) remain explicitly notCovered. Production remains false even if all selected checks pass.
- Five additional runner tests; real filesystem/Git repository checks and npm subprocess success/failure against a temporary fixture package, not real SSNG build results. Direct pinned package checks do not certify transitive lockfile reproducibility.

## Verification evidence

- Native Node 22.16.0: 18/18 (stream-leases 8, delivery-runner 10). Actual Node crypto, HTTP, Git and npm subprocesses as applicable, with deliberate match/clock/transport test doubles. All ten repository source/test files in this reconstructed native subset match the candidate Git blobs:
  - 836af45de0b6a1494fbd04f9c2a5e52285972436 src/clock.mjs
  - 5963dcbf08fb1ccf72f66275d868de6c0ffbddf0 src/lab-stream.mjs
  - 196f1b0463fe79320688251e5131ff793fb07ad1 src/match-errors.mjs
  - 1e20e97ddd61381610e27e700f347595060dbf16 src/rooms.mjs
  - b57e32151c64a52a8218545c8b11e0b10811d131 src/rules.mjs
  - 41a5065689c0d4592b2161da255c364acf9bb541 src/socket-sessions.mjs
  - 09ac7b672ff09430c1d2517a1e234cacef164d63 public/exile-mode.js
  - 0faad1317b4e480e68bd81dc8577dda42d80fb63 test/stream-leases.test.mjs
  - a0421908063dca0d94338a22f9e5aba098703cbe tools/verify-delivery.mjs
  - eded596a7e0be2bd09e60a1fb970bf49fdf22e63 test/delivery-runner.test.mjs
- Connector JavaScript: 33 additional distinct existing cases passed (fault-containment 7, mixed socket-room 3, ten-seat matrix 18, lab-realtime 5), actual domain/adapter modules with deterministic crypto/clock/clone/assertion and transport substitutes. Seven new lease cases were also executed here before native verification; not counted twice.
- 51 distinct passed cases across these limited environments, 13 added root tests; stage 30 declared 303 root / 306 total becomes 316 root / 319 total. Declared count is not a full test run.
- Actual Chromium/Playwright headless preflight opened a local blank page at 844x390 and read a heading. This proves the browser executable can launch, not application/HUD acceptance.
- Git ls-remote fails DNS (Could not resolve host: github.com); codeload and raw source access not available through retrieval. Full checkout, full npm run check, optional dependency builds (Vue, Three, esbuild, Socket.IO, mediasoup, Rapier), actual SSNG browser/phone/WebRTC and full native integration remain unverified. Do not present the reconstructed subset or temporary package runner as an entire clean Git checkout.
- Original map measurements, MEDICINE/LAB_RESTART verified mechanics, licensed final models/audio, all G1–G5 gates remain unresolved. T31–T32 advance reliability and acceptance tooling, not formal original-game release. No additional speculative features or rendering.

## Previous stage

# SSNG engineering status: 2026-12-14 / stages 27–30 (partial original-content progress)

Development branch only. Formal START and production startup remain blocked. No original-map substitutes, generated visual references, paid GitHub features, Actions, main merge or deployment.

## Stage 27: evidence and map readiness

- Rechecked 2021-04-14 official release, 2021-04-16 overview and contemporaneous guides. Exact-name task searches yielded task lists rather than verified medicine configuration or experiment restart operation sequences. No original-client or frame-by-frame recording inspection and no metric measurements.
- `npm run replica:readiness` derives coverage from the actual FULL engineering profile and browser task catalog and validates the screenshot-only map reference. Reports 8 rooms, 7 observed connections (not navigable geometry), 2 interior branches pending, 14 unknown measurement categories, 9 named tasks, 7 engineering adapters, 0 fully verified original tasks. No new evidence gate closed.

## Stage 28: task interaction

- All nine names recognized; unsupported MEDICINE/LAB_RESTART cannot open a challenge. Six ordinary + one emergency engineering adapters remain, with explicit labels instead of implying all original tasks are implemented.
- Emergency meter uses the displayed interval estimate to request UPDATE only when continuous dwell could meet the configured threshold. Server still owns success/clock and sequence. No periodic blind 250ms UPDATE traffic. Legacy motor and meter buttons bind session and inner sequence; Vue task callbacks capture displayed generation. Added target-slot indicator and password/motor attempt counts. No change to original-game assumptions or engineering task rules.

## Stages 29–30: scene integration and HUD

- SceneLease and optional trusted-host sceneSource in mountMobileHud: require fresh current seat/generation and exact four asset/manifest digests before calling the asynchronous load/prepare pipeline. Recheck after each async boundary, cancel pending loads, dispose late/obsolete handles, explicitly retry failures; no downgrade from bundled binding to map-only. No default asset source, approved record, sceneBinding or real model is provided by the engineering lab.
- Stale HUD projects no old identity, tasks, investigation, settlement, coordinates or monitoring; communication closes on disconnect or meeting/result transition. Scene load errors are reported and retry is reachable outside pointer overlays. Actual Vue/Three/browser/device builds and interactions not verified.

## Validation

- Connector JavaScript final execution: 43 distinct cases passed (17 task/readiness including 4 new; 18 scene lease/HUD/touch/voice including 5 new; 8 page lifecycle including 1 new). Uses actual repository source with substituted Node crypto/fs/assertion/clone, AbortController, and DOM/fetch/timers as applicable. First scene run lacked AbortController; rerun with explicit substitute passed 18/18. No native browser/WebRTC/model loader proof.
- Native Node 22.16.0: 3/3 task-controls test cases extracted unchanged from replica-readiness.test.mjs (not whole test file), re-executed against actual task-controls.js reconstructed in container and verified Git blob SHA 1386621a9c607912c488a34e46b847ec4b05101a. These overlap the 43 connector cases; do not count twice. Native node --check of that source passed. 10 JS modules/tests also passed connector syntax parsing after static ESM declarations were stripped (not native module builds).
- Added 10 root tests; previous declared 293 root / 296 total becomes 303 root / 306 total. Declared count is not a full pass count.
- Git clone/ls-remote still blocked by DNS; full npm run check, native full suite, optional builds, browser/phone and audio validation not performed.
- T27–T30 implemented the readiness inventory, task UX, gated loading and HUD integration foundations, NOT the missing measured map, original medicine/restart mechanics, final assets, production gameplay or formal acceptance. G1–G5 remain closed.

## Previous stage

# SSNG engineering status: 2026-12-14 / stages 25–26

Development branch only. Formal START and production startup remain blocked. No original-map substitutes, generated visual references, paid GitHub features, Actions, main merge or deployment.

## Stage 25: server hot-path optimization

- Authentication now checks the target room at its exact expiration/transfer deadlines, not every room. Explicit sweep, server periodic sweep, create and join retain global cleanup. Notify media on changed authentication-room state; command/tick notification paths remain. A 30-room fixture with 100 authenticated lobby reads measured 100 target-room sync calls and zero unrelated sync calls, instead of the previous code path's 3,000 calls. This is operation-count evidence, not CPU/throughput/production capacity.
- Round.presence and Meeting.speaker provide lightweight internal liveness/speaker state without roles, private tasks or ballots. MatchSession sync reuses presence, skips identical connection-set updates, and preserves actual connection/phase epoch changes. TaskBook indexes tasks by owner and increments counted progress once, including retry/cancel/non-counted paths.
- Repaired an existing communication integration test which omitted mandatory LAB_START generation; did not relax protocol fences.

## Stage 26: release validation tooling

- Dependency-free source syntax discovery checks JS/MJS/CJS under eight maintained directories, including tests; excludes generated bundles, dist, node_modules, coverage/cache and refuses unexpected symlinks. Root npm check invokes this and node --test.
- Optional browser-hud smoke script starts local lab with two authenticated contexts and exercises mobile viewport, unapproved scene gate, private note, pointer movement/stop, meeting/vote/reset. Runner requires successful HUD build before the new browser step; otherwise BLOCKED while independent steps continue. Script has not been executed in a real browser.
- Verification: connector JavaScript 28/28 final cases (5 new performance, 18 ten-seat, 5 communication), using actual candidate modules with deterministic crypto, clock, clone and assertion substitutes. Initial run was 27/28 before stale test call was corrected; all 28 rerun. Native Node 22.16.0 9/9 (4 source discovery/syntax, 5 delivery runner; actual fs and syntax child processes, injected acceptance-step runner). Four local files verified byte-for-byte by Git blob SHA:
  - fa6beb5d5d41e18e31a0ca20772caf9c8261a0f8 tools/check-source.mjs
  - 39ba60f8ec5065b39d376cd9cde59d776d3c65d6 test/source-check.test.mjs
  - faa28144db145ea0ceed6fa7adeab2cd2baad4a5 tools/verify-delivery.mjs
  - cd589da6e4af8cec439703a26a1da6b87e351b60 test/delivery-runner.test.mjs
- 37 distinct executed cases across these environments. 10 added root tests; previous declared 283 root / 286 total becomes 293 root / 296 total (declared count, not full pass count). Native tests ran on a reconstructed four-file subset, not complete checkout. git ls-remote failed DNS: Could not resolve host: github.com. Full npm run check, delivery builds, browser/device, actual network audio and load benchmark remain unverified.
- Stage 26 completes automation tooling changes, not formal release acceptance. Original map/task/visual evidence gates remain closed. No change to gameplay parameters or asset licensing policy.

## Previous stage

# SSNG engineering status: 2026-12-14 / stages 22–24

Development branch only. Formal START and production startup remain blocked. No original-map substitutes, generated visual references, paid GitHub features, Actions, main merge or deployment.

## Stages 22–23: mobile HUD and communication

- Independent captured movement/look pointer ownership, responsive joystick radius, fresh-state input checks and release on permission change, visibility, blur, resize and unmount. A reliable action stops local movement intent. Compact landscape CSS uses safe areas, independent side-panel scroll and dynamic viewport height. No rotation permission request.
- In-HUD communication overlay with text, private notes, optional voice and explicit microphone consent. Generation/epoch-fenced text, clear stale speaking-window drafts, current seat projection, stale-state disable, inert background and focus restoration. Existing engineering page/transport remain the host.
- Register pending audio consumers before RESUME, dispose local sinks/tracks/transports immediately on epoch revocation, and ignore late acknowledgements. Explicit audio playback retry. Microphone is never started automatically. Actual browser audio and permissions not verified.

## Stage 24: resource intake, partial performance preparation

- Shared GLB structure validation bounds hierarchy, depth, resource counts and aggregate accessor elements; rejects cyclic/multi-parent graphs and invalid embedded references. Audit reports include structure counts for map and actor. JSON-only fixtures are structural examples, not drawable assets. Render pixel/dimension budget defaults are provisional engineering limits.
- No measured original map, final licensed asset, completed original task specification or production authorization has been obtained. Real scene loading remains gated. No final asset budget acceptance or device benchmark.

## Verification

- Connector JavaScript: 41/41 distinct cases: new mobile touch/communication/voice 5, existing mobile HUD 8, existing voice client 4, new asset budget 5, existing scene package 4, existing lab page lifecycle 7, existing scene/camera 8. Existing page lifecycle uses actual page script with DOM/fetch stubs; other cases use actual modules with assertion/host substitutes. This is not native Node or browser integration acceptance.
- Syntax parsing of 13 changed/new JS modules/tests passed after stripping static ESM declarations; this is not full npm run check or a bundle build.
- 10 new root tests; 283 root / 286 total declared based on stage 21 accounting. Count is not total passing tests.
- Container Node 22.16.0 available; git ls-remote failed DNS (Could not resolve host: github.com). Full checkout, npm run check, Vue/Three/mediasoup/Socket.IO/Rapier builds, native browser/device and network voice acceptance not performed. No paid features.

## Previous stage

# SSNG engineering status: 2026-12-14 / stage 21

Development branch only. Formal START and production startup remain blocked. No original-map substitutes, generated visual references, paid GitHub features, Actions, main merge or deployment.

## Stage 21

- Ten-seat fixture matrix adds 18 tests: seeded full task victories (48 counted tasks; 42 counted plus one private non-counted spy task); 12 combinations of QUICK/FULL/EXTENDED, spy on/off, OPEN/HIDDEN, through successive votes and re-opening; action/bomb timeout; nested receipt conflict; two-point defuse; disconnect, challenge recovery, host transfer, expiry and new generation. These are scripted engineering matches, not original-map or human gameplay acceptance.
- TaskBook and Sabotage require identical JSON action for same inner sequence; conflicting action returns TASK_SEQUENCE_CONFLICT and leaves outer transaction sequence unchanged. Failed emergency task creation does not discard the retained completion receipt. Updated existing tests which previously explicitly accepted conflicting retry payloads.
- Connector JS executed 18/18 new matrix cases and 24/24 existing cases (full-lab 3, command-fences 4, round 12, sabotage 5). Actual repository modules, deterministic crypto/clock and JSON clone/assertion/filesystem stand-ins. Map reference loaded from the actual repository JSON. No real Node HTTP, browser, or media in these results. The 1000 seeded pipe challenges are one existing test, not 1000 complete matches.
- Stage 20 declared 255 root / 258 total; added 18, now 273 root / 276 total declared. Native Node v22.16.0 available but full checkout still blocked by GitHub DNS; archive retrieval also unavailable. Full npm run check not executed. Do not interpret declared tests as passing count. Production gate and original rule/map evidence unchanged.

## Previous stage

# SSNG engineering status: 2026-12-14 / stage 20

Development branch only. Formal START and production startup remain blocked. No original-map substitutes, generated visual references, paid GitHub features, Actions, main merge or deployment.

## Stage 20

- Mark internal MatchSession tick/final synchronization failures; unexpected command exceptions and invalid acknowledgements abort only the affected generation. Ordinary uppercase domain errors retain existing semantics. Validate projection before committing receipt.
- Validate and allowlist media policies against the room roster; omit faulty rooms from media sync, leaving other rooms and gameplay active. Voice context comes from the same policy snapshot sent to the observer. Room/generation cannot be overridden by policy fields.
- Contain synchronous NDJSON and Socket.IO write, close, replacement and acknowledgement failures; use monotonic defaults for transport timing.
- Seven added fault-injection tests passed in connector JavaScript with deterministic crypto, clock, assertion and clone stand-ins and fake transports. Not a native Node test result. 255 root / 258 total tests declared based on stage 19 count. Full npm run check and optional dependencies not verified: container GitHub DNS still fails. No real browser, WebRTC, Socket.IO network or original map verification this stage.
- Remaining limitations: unmarked uppercase domain exceptions are still interpreted as ordinary rule rejections; transport cleanup is best effort. Release gates unchanged.

## Previous stage

# SSNG engineering status: 2026-12-14 / stage 19

Development branch only. No substitute original map, generated reference images, paid GitHub features, Actions, main merge or deployment. Formal START and production startup remain blocked.

## Continuous development batch

1. Independent host-selected spyMode boolean in LAB_START. Omitted mode preserves previous presets (EXTENDED true, other suites false); explicit true or false is independent of task/auxiliary profile. Three-player minimum is an engineering constraint, not historical proof. The spy receives a private non-counted wire challenge in any suite; existing promotion and hidden identity rules retained. UI and Vue HUD show mode, not living role assignments. No new original map/task assumptions.
2. Neutral lastEnd record for host reset, leave, grace expiry, idle cleanup and runtime fault. Public record contains only previous generation and reason; clears on next start. Both lobby and lab show feedback and readiness reset; no player identifier or hidden outcome disclosed. ROOM_IDLE usually deletes the whole room, so no surviving member is promised a notice.
3. Process-local monotonic clock in Rooms and createApp defaults; injected clocks remain supported for deterministic tests. Post-start private projections check both self IDs. A failed projection, tick or connection synchronization safely resets the affected match with RUNTIME_FAILURE. Other rooms remain live. Existing command fences and formal release lock retained. This is targeted runtime containment, not blanket handling of every possible fault.

## Actual verification

- Re-ran the stage 18 reconstructed native subset (27/27); added seven native tests, final **34/34** passing under Node.js 22.16.0. Actual HTTP, room server, crypto, clocks and injected match failures; the unused fixture import is still a local stub. The actual full gameplay engine is not executed in these native tests. 21 exact local Git blobs verified.
- Connector JavaScript: **41/41** distinct cases: five new spy-mode/room tests, 15 existing lab/full/extended room tests, six command-fence and prediction-room cases, seven actual lab-page script cases with DOM/fetch stubs and eight HUD tests. Domain execution uses actual repository modules and deterministic crypto/clone stand-ins. An oversized batch hit the call limit; remaining two groups were rerun successfully in a separate call.
- **75 distinct executed cases** in this batch, 12 new root tests (5 domain + 7 native). Stage 18 declared 236 root + 3 optional: now **248 root / 251 total declared**. Full npm run check and actual delivery runner end-to-end not executed. GitHub clone and npm ping failed DNS again; no third-party builds, real browser, Socket.IO network, audio or Rapier WASM acceptance.
- Original April 2021 announcement confirms an independent room spy mode. No new exact medicine/restart-experiment steps or measured original geometry obtained. Original evidence and release gates remain closed.

See docs/ROOM_RUNTIME.md for test manifest and constraints.


# SSNG engineering status: 2026-12-14 / stages 33–36

## Stage 33: bounded HTTP rate-limit state

- Added `RateLimitBuckets`: default capacity 4096 remote-address keys, 10-second windows, one previous window retained. At capacity, new keys are rejected without evicting active buckets. Stale buckets are scanned at most once per time window, avoiding repeated O(capacity) scans for every new key. Server exposes a validated capacity override for tests.
- Added security response/body integration tests; the actual body parser is separately tested over native HTTP in stage 35.

## Stage 34: immutable voice policy snapshots

- VoiceHub validates room/generation/epoch, up to ten unique seats, connected/publish flags, and subscribe routes to connected publishers. It deep-copies and freezes all policy members and subscribe arrays before storing; later mutation of caller-owned objects cannot add a publisher or seat.
- SFU in-flight consume is tested against an epoch change; the late consumer is closed and not registered. Tests use mock router/transports, not mediasoup workers or real RTP.

## Stage 35: bounded JSON request parser

- Extracted `readJson` and `RequestBodyError` into a dependency-free module. Limits are validated (1 byte–1 MiB); regular APIs retain 4 KiB, voice requests 64 KiB. Unsupported content types and oversized declared lengths drain the body. Chunked input stops buffering at the first oversized chunk, switches to stream drain and returns 413. Only JSON objects are accepted.
- Native Node 22.16.0 ran 9/9 tests, including real HTTP keep-alive socket reuse after chunked overflow and after unsupported media type rejection. Exact source/test Git blob hashes verified.

## Stage 36: dependency reproducibility gate

- Delivery preflight now requires package-lock v2/v3 for packages with dependencies; validates lock root name/version, dependency/devDependency/optionalDependency pins, direct package records and installed direct versions. Missing lockfiles block optional builds. No fabricated lockfiles were added.
- The current repository tree has no package-lock.json/npm-shrinkwrap.json in root or optional subpackages. Client3D, Socket.IO, mediasoup and Rapier builds will remain BLOCKED until authentic lockfiles are generated from the intended dependency graph in an environment with package registry access. This is intentional, not a passed build.

## Verification for stages 33–36

- Native Node.js 22.16.0: 25/25 across exact candidate modules/tests:
  - RateLimitBuckets 5/5
  - JSON request parser 9/9 (includes actual TCP/HTTP keep-alive)
  - delivery-runner 11/11 (actual temporary Git repositories and npm subprocesses; no actual SSNG optional build).
- Connector JavaScript: VoiceHub/VoiceSfu 10/10 using actual candidate source and mock router/transports. No real mediasoup, browser microphone, network RTP or mobile device claim.
- Syntax parse: 11/11 changed JS files after static ESM imports/exports and import.meta were adapted for the connector parser. Not a full Node `--check` of the checkout.
- Added 22 root tests. Prior declared 316 root / 319 total becomes 338 root / 341 total. Declared test count is not full-suite pass count.
- `git ls-remote https://github.com/duanap/ssng.git` still fails DNS resolution (`Could not resolve host: github.com`). Full checkout, `npm run check`, complete `test:server-hardening`, complete native integration suite and actual optional builds remain unverified. Server createApp integration tests are present but were not counted as executed in this constrained environment.
- Original map geometry, verified MEDICINE/LAB_RESTART mechanics, final licensed assets, actual mobile browser/gameplay, real voice, G1–G5 release gates remain unresolved. No main merge, deployment, GitHub Actions, paid GitHub feature, Docker or database introduced.


# SSNG engineering status: 2026-12-14 / stage 37 (root dependency lock)

- Root package version advanced to 0.37.0-dev. npm 10.9.2 generated package-lock v3 offline from the dependency-free root manifest; root has no third-party dependencies. Verified `npm ci --ignore-scripts --offline --no-audit --no-fund` in a clean fixture using the same manifest/lock structure. No registry fetch required.
- Delivery plan adds root-lock (offline npm ci) before root-check. Root package now also requires a valid lockfile, even when dependency-free. Optional packages require lockfile root identity, exact dependency declarations, every node_modules entry version, HTTPS resolved URL and SRI integrity, plus installed direct package versions.
- Root lock committed in this stage; optional package lockfiles intentionally not invented. npm Registry DNS EAI_AGAIN and GitHub DNS resolution failure remain external blockers.


# SSNG engineering status: 2026-12-14 / stage 38 (HTTP integration regression)

- Added a createApp-level native HTTP test using real Rooms and Node Agent keep-alive. It sequences chunked oversized create (413), health (200), wrong media type (415), health (200) on one socket and asserts the client source port remains the same. Test is part of existing `test:server-hardening` command.
- The parser unit tests were previously native-tested; the new complete createApp test has not yet run in this constrained environment because the full checkout is unavailable. It must not be counted as passed until the user runs it in a complete checkout.


# SSNG engineering status: 2026-12-14 / stage 40 (asset provenance intake)

- Map candidate and role-neutral actor manifests now both require a bounded, non-empty, control-character-free `licenseRecord` alongside the independent/licensed enum and REVIEW evidence reference.
- Updated scene bundle/map test fixtures and added negative checks for missing map attribution and blank actor attribution. These are structural intake checks only; they do not authenticate a license, create assets, approve a scene or close G4/G5.
- No map/actor GLB or visual reference was created. Original-map geometry and all replica evidence gates remain unchanged.


# SSNG engineering status: 2026-12-14 / stages 39–40

## Stage 39: complete optional-package lockfile preflight

- Dependency validation now inspects every `node_modules/*` package entry in npm lock v2/v3, not just direct dependencies: semver version, HTTPS resolved URL, SRI integrity, and matching installed package.json version. Rejects unsafe package paths and unsupported workspace/link entries. Direct manifest dependency pins must also match the root lock declarations and direct package records.
- Extracted `dependencyProblems` was exercised against six in-memory filesystem scenarios: authentic root lock, missing root lock, missing transitive installation, valid transitive installation, invalid transitive SRI, and workspace link rejection. All six produced the expected result. This is function-level connector execution with a filesystem stand-in, not the complete Node test file.
- Root npm lock blob `9d9c0b5394289f0f47abf9331b95ec9ed9bb34eb` matches the file generated by npm 10.9.2 in the local offline fixture. `npm ci --ignore-scripts --offline --no-audit --no-fund` passed there. Optional package lockfiles still do not exist and remain BLOCKED.

## Stage 40: asset license provenance

- `MEASURED_MAP_CANDIDATE.asset` and `ROLE_NEUTRAL_ACTOR_CANDIDATE.asset` both require `licenseRecord`, 1–1024 non-whitespace characters, no Unicode control characters, plus the existing `INDEPENDENT_OR_LICENSED` enum and REVIEW evidence reference. This is an auditable reference field, not automated proof that a license is genuine.
- Updated map/actor synthetic JSON fixtures and negative checks for missing, blank and control-character license records. Actual scene candidate and actor validators were executed with six fixture checks; valid manifests pass and invalid provenance fails closed. No GLB assets were generated or approved.

## Verification and remaining limits

- New top-level tests since stage 36: two delivery-runner lockfile tests and one createApp keep-alive integration test. Declared totals: 341 root / 344 including optional packages. This is a declared test count, not a passing count.
- Changed JavaScript modules and tests passed connector syntax parsing after import/export adaptation. Extracted dependency and scene validator checks passed as described above. The new createApp keep-alive test has not been executed because a complete checkout is unavailable.
- GitHub and npm Registry DNS are still unavailable from the native container. Full `npm run check`, full `npm run test:delivery-tools`, full `npm run test:server-hardening`, optional subpackage builds, Playwright app run, real GLTFLoader/WebGL, real voice and phone acceptance remain unverified.
- G1 map, G2 rules, G3 original task mechanics, G4 visual authorization and G5 production release remain closed. No map or model has been fabricated to bypass missing evidence.


# SSNG engineering status: 2026-12-14 / stage 41 (generic collision adapter hardening)

- Shared flat collision geometry now rejects more than 2048 walls and walls extending outside declared bounds, matching the existing candidate schema cap. It continues copying walls and returning isolated descriptors.
- Shared movementDelta checks computed output coordinates, rejecting finite input values whose multiplication/rotation overflows to NaN/Infinity.
- Added two pure Node tests (spatial bounds/copy isolation; movement overflow). These are generic adapter hardening only; no original geometry was inferred or changed. Not executed in full native suite in this constrained checkout.


# SSNG engineering status: 2026-12-14 / stage 42 (machine-readable replica evidence)

- Added `src/replica-evidence.mjs` as the structured R01–R21/G0–G5 ledger and `tools/verify-replica-evidence.mjs` CLI. Root `replica:readiness` now runs both map/task inventory and evidence ledger.
- Runtime `releaseGate()` derives G1–G5 blockers from the same ledger, avoiding a separate hard-coded gate list. G0 is scoped to the selected 2021-04 baseline; R20 is engineering-only and R21 is selected-scope, neither is misreported as original gameplay verification.
- R rules can only be marked VERIFIED with reviewer, observation time, SHA-256 evidence artifact, source refs and test refs. Gates can only be PASSED with equivalent verification. Added five tests for ledger completeness, duplicate IDs, evidence-required transitions, source integrity and non-blocking scope rows.
- This is an evidence bookkeeping tool, not new historical evidence. Current R01–R19 and G1–G5 remain blocked; no original game rule, map coordinate, or asset was invented.


## Consolidated native/connector checks for stages 40–42

- Stage 40 map/actor candidate validators: 6/6 focused connector checks (valid license record, blank/control-character rejection). Not a native asset-package CLI run.
- Stage 41 shared collision-core: 6/6 focused connector checks against actual `public/collision-core.js` (existing wall slide, descriptor copy isolation, 2048-wall limit, out-of-bounds wall rejection, movement overflow rejection and zero-speed edge). Not a full spatial/prediction test-suite run.
- Stage 42 replica evidence ledger: 5/5 focused connector tests against actual `src/replica-evidence.mjs` and `src/rules.mjs`. Confirms R01–R21/G0–G5 completeness, required evidence on VERIFIED/PASSED transitions, source ID validation, and agreement with runtime release blockers.
- Root package advanced to 0.38.0-dev. npm 10.9.2 generated the new dependency-free root lock offline; `npm ci --ignore-scripts --offline --no-audit --no-fund` passed in the isolated fixture. Git blob hash for the committed package-lock is `78839e7a670878a91ac91745ea189216f737b32b`.
- New top-level tests since stage 39: two generic collision tests and five replica-evidence tests. Declared totals are now 348 root / 351 including optional packages. This remains a count, not a full-suite pass result.


# SSNG engineering status: 2026-12-14 / stages 43 and 45

## Stage 43: offline evidence package intake

- Added `src/evidence-package.mjs`, `tools/verify-evidence-package.mjs` and `docs/EVIDENCE_PACKAGE.md`. A package has a fixed manifest and flat artifacts directory. The verifier hashes actual file bytes in 1 MiB chunks, checks declared byte count, extension/media mapping and basic media signatures, validates source/rule/gate references and baseline relation, and rejects symlink files/directories, unsafe paths, duplicate hashes, unlisted files and concurrent file changes.
- Limits: 512 artifacts, 8 GB total, 2 GB per video, 100 MB per image/PDF, 20 MB per text file. No user evidence was supplied or added to the repository. The tool does not review media content or authorize a release.

## Stage 45: nine-task evidence coverage

- Added `src/task-evidence.mjs` with nine categories (eight ordinary plus BOMB_DEFUSE) and six evidence behaviors (START, CORRECT_ACTION, INCORRECT_ACTION, COMPLETE, INTERRUPT, TIMEOUT).
- Video observation offsets are checked against duration; screenshots use offset zero. Coverage labels are MISSING, CROSS_VERSION_REFERENCE_ONLY, UNKNOWN_VERSION_ONLY, INDEXED_PENDING_HUMAN_REVIEW or PARTIAL_PENDING_HUMAN_REVIEW. The tool never returns a verified task count; reviewedTasks remains zero.
- Added tests for tampering, version mismatch, path traversal, symlink, unlisted files, observation timestamp bounds and pending-review semantics. Native suite execution remains pending a complete checkout.


# SSNG engineering status: 2026-12-14 / stages 44 and 46

## Stage 44: map topology audit

- Added `src/scene-topology.mjs` and `tools/audit-map-topology.mjs`. The CLI reads a local map.json with a no-follow file handle and stable-file check, then reuses `validateSceneCandidate`.
- Reports room route adjacency, task distribution by room, spawn and meeting-seat distribution, wall count and weak passage graph components. Room connectivity now uses breadth-first search from HALL rather than eight fixed passes over route edges.
- Added valid-topology and disconnected-route tests. No real map coordinates or original door assumptions were added.

## Stage 46: native HTTP room contract

- Added `test/http-room-contract.test.mjs` to exercise the actual createApp/Rooms HTTP path for room create/join, unique bearer credentials, unauthenticated state rejection, Origin rejection, non-host START rejection, and the explicit REPLICA_NOT_VERIFIED host start gate.
- Included in `test:native-http`. The new native tests are committed but have not run in a complete checkout in this session.


# SSNG engineering status: 2026-12-14 / stages 47–48

## Stage 47: mobile landscape browser acceptance

- Extended `tools/verify-hud-browser.py` to assert both target viewports are landscape, no horizontal overflow, HUD root height matches viewport, safe-area top padding is present, joystick and knob retain minimum dimensions, touch-action is none, and every visible HUD button is at least 44 CSS px high.
- This strengthens the existing two-device-viewport browser smoke; it does not count as executed. The complete app, built HUD bundle, Playwright and Chromium remain unavailable in this session, so T47 is implemented but BLOCKED pending local execution.

## Stage 48: ten-seat private task projection

- Strengthened the existing real HTTP ten-seat stream test: each soldier receives six engineering task projections, impostors receive none in the FULL fixture, each task object exposes only id/type/completed, and task IDs never cross between players. Existing checks continue covering per-seat roles, no roles in spatial others, no session tokens in frames, stream takeover, generation reset and stale input rejection.
- This is an engineering privacy invariant for the current fixture. It does not establish the original game's task allocation counts or official role ratios.


## Consolidated focused validation for stages 43–48

- JavaScript syntax parsing: 12/12 changed modules, tools and test files passed in the connector runtime after stripping ESM imports/exports for parsing. This is not a full Node module loader run.
- Evidence manifest pure validator: 5/5 focused scenarios (valid package metadata, mismatched baseline relation, path traversal, unknown gate ID and observation timestamp beyond video duration).
- Task evidence coverage: 1/1 focused scenario (nine categories, partial behavior indexing remains pending review).
- Map topology: 2/2 focused scenarios using the actual candidate validator and synthetic map fixture (valid eight-room connected graph; disconnected route rejected).
- Actual filesystem SHA-256 streaming, media signature reads, symlink handling and CLI exit behavior remain unexecuted in native Node because the full checkout is unavailable. The new native HTTP contract and strengthened ten-seat HTTP assertions are committed but not run.
- The optional Playwright HUD smoke was strengthened but not run; it still requires a locally built HUD, Playwright and Chromium. No real phone/browser acceptance is claimed.
- New root tests: evidence-package 9, task-evidence 3, scene-bundle 2 and HTTP room contract 2 = 16. Declared totals now 364 root / 367 including optional packages; these are counts, not pass totals.
- Root package and lock are both 0.41.0-dev. Optional third-party packages remain blocked by absent authentic lockfiles and registry access. No user evidence, original map, licensed model or visual reference was fabricated.


## Stage 49: bounded evidence manifest I/O

- Replaced unbounded manifest `readFile` with a no-follow file handle, pre-allocation 2 MB size check and bounded positional reads; file identity/size/timestamps are rechecked after reading. Missing evidence directories and artifact directories now return stable error codes.
- Added native tests for manifest symlink rejection and oversized manifest rejection. These tests are committed but not executed without the complete Node checkout.


## Final stage 49 validation note

- The final changed JavaScript syntax set was rechecked: 11/11 modules, CLIs and test files parse successfully in the connector runtime. Focused evidence manifest, task coverage and topology checks from the preceding validation remain 8/8.
- Stage 49 adds one native test covering symlinked manifest and oversized manifest rejection. Declared new tests since the 0.38.0-dev baseline are now 17; estimated total 365 root / 368 including optional packages. Counts are not full-suite pass totals.
- No native Node test, filesystem hash run, HTTP integration, Playwright browser run or real device run is claimed in this session.


# SSNG engineering status: 2026-12-14 / stages 50–54

## Stage 50: strict UTF-8 JSON request parsing

- `readJson` now decodes with `TextDecoder('utf-8', {fatal:true, ignoreBOM:true})` before JSON.parse. Malformed continuation bytes, truncated multibyte sequences and a leading UTF-8 BOM are rejected as INVALID_JSON instead of being silently replaced/accepted.
- Added unit cases and a native HTTP keep-alive regression: malformed UTF-8 returns 400 and the next health request reuses the same socket. Existing byte limits and drain-on-rejection behavior are unchanged.

## Stage 51: exclusive room SFU router ownership

- VoiceHub now tracks router object ownership with a WeakMap. One mediasoup-compatible router instance can belong to only one room entry; a duplicate factory result is rejected as ROUTER_ALREADY_OWNED.
- Rejection of a duplicate router does not close the router already owned by a healthy room. Room drop and failed initialization release the ownership record and close only the router acquired by that entry.
- Added a cross-room duplicate-router regression and retry path for the room whose factory initially returned the shared object.

## Stage 52: seat-level SFU initialization races

- Added VoiceHub tests for a seat leaving while a shared router is being created. Its old lease is rejected after initialization, but the router stays available to peers; the same seat may explicitly JOIN again with a new lease.
- Added a concurrent peer test proving one seat's LEAVE does not revoke another seat's in-flight JOIN.

## Stage 53: meeting boundary matrix

- Added a deterministic 2–10 voter matrix for copied policy/roster inputs, private ballots, vote changes, early-close disabled behavior, and exact deadline completion. It is a module contract test, not an assertion that the historical game's disputed voting rule has been confirmed.

## Stage 54: room host and lease boundaries

- Added exact-boundary tests for host transfer after the configured hold period, player grace expiry, and idle room cleanup. Tests use injected monotonic time and verify room/session counts after cleanup.

## Verification status

- New tests added in stages 50–54: 8 (2 request-body, 3 VoiceHub, 1 meeting, 2 room-runtime). Existing package scripts already include the affected suites.
- Root package and lock advanced together to 0.42.0-dev. The dependency-free root lock remains v3; optional third-party packages remain unchanged and blocked pending authentic lockfiles.
- These tests and source changes are committed. No complete native Node suite, live mediasoup router, HTTP integration run, Playwright browser run or real mobile device run was executed in this connector-only session.


## Consolidated validation note for stages 50–54

- Six changed JavaScript source/test modules passed connector-runtime syntax parsing after ESM import/export adaptation. This is not Node's native ESM loader or test execution.
- Added 8 tests across request-body (2), VoiceHub (3), Meeting (1) and room-runtime (2). Root declared test count is now 373; including optional packages 376. These are declared counts only.
- New request-body tests cover invalid UTF-8, truncated multibyte sequences, BOM rejection and native keep-alive reuse after 400. Not executed natively in this session.
- VoiceHub tests cover router object reuse across rooms and two pending-join/leave races. Not executed against a real mediasoup installation.
- Meeting and room lease tests are deterministic and use injected time; not executed in native Node.
- Package and lock versions both read 0.42.0-dev. No third-party dependency was added and no optional package lock was fabricated.


## Focused runtime checks after stage 54

- Node.js 22.16.0 strict TextDecoder behavior: 3/3 malformed UTF-8/truncated sequence/BOM cases rejected as expected. This validates the runtime decoder semantics, not the complete readJson HTTP suite.
- Actual Meeting module executed in the connector runtime across the new 2–10 voter matrix: 9/9 passed, including private vote views, vote changes, no early close and exact deadline.
- Actual VoiceHub module executed with a lightweight VoiceSfu test double: 2/2 lifecycle scenarios passed (cross-room router object reuse rejected without closing the active router; one seat leaving during shared initialization does not revoke its peer and can rejoin).
- Full Node test runner, real mediasoup SFU and HTTP keep-alive integration remain unexecuted; do not count these focused checks as native suite passes.


# SSNG engineering status: 2026-12-14 / stages 55–60

## Stage 55: VoiceClient permission-denial degradation

- A rejected microphone permission request now reports a microphone-specific status without aborting the already-established listen-only session. The user can retry the microphone request; successful capture still follows the normal send transport flow.
- Errors after a MediaStream has been acquired still stop local tracks and abort the media session, since a send-side transport/producer may already exist and the server has no per-resource close request.
- Added a regression proving listener audio remains active after permission denial and can subsequently publish. Added a stale connectionstatechange=failed event test proving an old transport cannot abort a replacement epoch.
- Actual VoiceClient module and its six focused tests were executed in the connector runtime: 6/6 passed.

## Stage 56: PASSWORD clue information leak

- The FULL engineering suite previously returned clues of the form “第 N 位：digit”, exposing every digit of the answer. Replaced them with two non-revealing constraints: the middle digit and whether the first digit is smaller/larger than the last digit.
- For three distinct digits these constraints determine exactly one permutation without exposing the full answer. Updated the task solver in the FULL suite test and ten-seat matrix.
- Actual password definition was exercised against 1,000 deterministic seeded challenges: every challenge had exactly one solution and the answer was not present as a full string in the clues (1,000/1,000).

## Stage 57: TaskBook projection isolation

- Task definition view now receives a structured copy of server-owned task data. A faulty or mutating renderer can no longer alter the authoritative puzzle state.
- Added a test adapter that deliberately mutates its input during view; begin, active and step projections must remain correct.

## Stage 58: ten-seat task and ballot privacy

- Added a ten-seat FULL-suite contract test proving task IDs do not cross player projections, active task session IDs are visible only to the owner, meeting start cancels the active task, and each voter sees only their own vote state.
- Updated the test helper to solve PASSWORD from the new clues instead of reading answer digits.

## Stage 59: mobile HUD password interaction acceptance

- Extended the optional Playwright browser smoke from QUICK to FULL and added a real PASSWORD interaction on the selected soldier seat: open task overlay, check both clue types, assert three keypad buttons are at least 44 CSS px, verify the server challenge has no answer field, submit one digit, confirm sequence/state update, and close the task.
- This is committed browser automation only. Playwright, Chromium and a built HUD bundle were not available for execution here.

## Stage 60: release-gate / evidence-ledger consistency

- Runtime releaseGate now includes all five blocked G1–G5 gates and all nineteen blocking R01–R19 rules (24 blockers total), rather than only listing the five gates. R20 engineering-only and R21 selected scope remain non-blocking.
- Evidence audit fixes each rule/gate blocking semantics: R01–R19 are blocking until VERIFIED; R20/R21 retain their non-blocking statuses; G0 remains SCOPED/non-blocking; G1–G5 are blocking exactly while BLOCKED. The source registry must be exactly S01–S15.
- Rule counts now distinguish VERIFIED, PARTIAL, OPEN, unverified and non-blocking. Added tests for silent blocker removal, source registry drift, valid gate clearance and runtime/ledger blocker equality.
- Added test:release-gate for evidence-ledger and foundation contracts.

## Consolidated changes and verification

- Added 7 Node test cases across VoiceClient (2), task suite (1), TaskBook (1), ten-seat privacy (1), and evidence gate audit (2). Declared root tests: 380; including optional packages: 383. These are counts, not full-suite pass totals.
- Focused connector-runtime execution: VoiceClient 6/6; PASSWORD challenge uniqueness 1,000/1,000; TaskBook view isolation PASS; evidence-ledger consistency and 24-blocker calculation PASS.
- Complete native npm run check, HTTP integration, real mediasoup, Playwright HUD and physical-device tests remain unexecuted. No original map or task evidence has been fabricated.
- Root package and lock are both 0.43.0-dev. No third-party dependencies added.


# SSNG engineering status: 2026-12-14 / stages 61–62

## Stage 61: seven-task challenge generation matrix

- Added a 1,000-seed FULL-profile property test covering all seven engineering task adapters. Each seed checks WIRE terminal uniqueness/set equality, PASSWORD clue uniqueness and answer non-disclosure, BUG_SEARCH target privacy, MOTOR numeric bounds, ARCHIVE value bounds, PIPE initial non-completion, and BOMB_DEFUSE meter parameters.
- The actual generator implementations were exercised in the connector runtime across 1,000 seeded FULL profiles (7,000 generated task challenge instances): PASS 1,000/1,000.

## Stage 62: exact TaskBook TTL and expired-session fencing

- Added a deterministic session boundary test: active at TTL-1, inactive at exact TTL, step rejected with TASK_EXPIRED at the deadline, a new session may start at that same timestamp, and the old session ID cannot be reused against the new session.
- The test uses the existing TaskBook server authority and does not change timeout policy.

## Updated totals

- Two additional Node test cases since 0.43.0-dev: FULL challenge generation matrix and exact task TTL/session fencing. Declared root tests: 382; including optional packages: 385.
- Root package and lock advanced together to 0.44.0-dev. No dependency changes.

# V1.0 frozen closeout / 2026-12-15

Only F01–F14 remain; T63 onward is cancelled. No new version was created (0.44.0-dev). F01 removed 19 redundant test script aliases, four redundant/experimental test files, duplicate test cases, and reduced 1,000-seed matrices to representative samples. Critical room, match, privacy, authority, task, reconnect and HTTP regressions remain. Rapier remains an optional experiment. Fixed stale password solvers, optional-platform dependency preflight, and HUD browser acceptance so it opens the real task at the station rather than injecting an out-of-band command after movement. Current README, development plan and test plan supersede historical commands.

Actual Node.js 22.16.0 native task regression: 14/14 passed on the reconstructed six-file source subset from candidate 80af1a8; Git blob hashes verified against the repository. This is not a full checkout or a full npm run check. Clone and npm registry DNS failures prevent complete native root checkout and optional dependency installation/build. No fake lockfiles. F02 remains blocked.

F03/F06/F07/F08: publicly available historical material reviewed; the 2021-04-16 video page is an unverified lead, not a viewed recording. Original map dimensions and two missing task interactions are not confirmed. F04/F05/F09/F10 cannot be finalized without the verified original reference and visual permission; no fabricated assets or gameplay. Existing experimental HUD smoke has been corrected but is not executed without a built bundle. F11/F12 actual voice and ten-person complete game/device acceptance remain blocked; F13 is limited to discovered real defects; F14 not performed. Do not bypass production gate or add peripheral engineering.

Follow-up execution in this closeout: exact root package.json and package-lock.json (blobs 6bf643ef and c158d2f5) installed offline successfully in the reconstructed native task subset; npm test again passed 14/14. The actual Rooms/MatchSession ten-seat matrix ran 19/19 in the connector runtime using stand-ins for crypto, clock, clone and assertions; this establishes only fixture-level game logic, not native networking or a ten-person game. Initial harness failure from invalid mock token formatting was corrected without changing game code. The complete root tree and real dependency builds remain unavailable. Candidate tree contains 62 root test files, down from 66; no new testing framework. Optional package omission only accepts ENOENT, not corrupt installed metadata. No release authorization or original gates were changed.

## F10 local feedback implementation

Original procedural Web Audio cues are now wired into the existing mobile HUD: own authoritative movement, own newly completed task, acknowledged own skill, meeting and result transitions. Explicit user enable, default off, low gain, no extra packages or copied game assets. Does not use other-player positions, hidden roles or vote information. Generation change, stale state and backgrounding suppress replay; unmount closes the audio context. This is not a reproduction of original recordings, nor a new gameplay rule. Node 22.16.0 focused tests: 2/2 on the audio module with a fake AudioContext; native browser/audio device and complete HUD build are not verified. F10 implementation is present, actual hearing/voice coexistence still pending. No change to production gate or frozen scope.

## F09 desktop HUD input correction

The existing lab deliberately skips keyboard listeners while its mobile HUD is mounted, but the HUD previously supplied only pointer controls. Added WASD/arrows, Q/E and shared joystick feedback through the existing host, with diagonal normalization, editable-field exclusion, touch ownership, permission/generation/blur/visibility cancellation and listener cleanup. No new game rules or assets. Node 22.16.0 focused module regressions: 3/3 (one keyboard case and the two existing game-audio cases). Chromium 144 launched, but local HTTP navigation was denied by an administrator policy (ERR_BLOCKED_BY_ADMINISTRATOR), so no real HUD or Web Audio browser pass is claimed. Direct GitHub clone and npm registry access still fail DNS. Historical April 2021 source review continues to confirm only the eight-room/nine-task scope, not measured geometry or the two missing task interactions. Full builds, real ten-person game, physical devices, WebRTC SFU, and release remain blocked. No new phase or version.

Follow-up actual browser component validation: Chromium 144.0.7559.96 ran the exact locally hash-verified GameAudio and KeyboardControls classes in a standalone in-memory document (ESM export declarations removed only for inline loading; no navigation or server). Real keyboard events, normalized diagonal movement, permission-loss stop, editable-field input and disabled audio passed. User-click Web Audio context entered running state, and an AnalyserNode measured nonzero waveform peaks for each of step (0.02161), task (0.02865), skill (0.02872), meeting (0.02843) and result (0.02868). No page errors. This is actual browser component and audio signal validation, not full Vue HUD integration, physical speaker/microphone hearing, network voice, or game acceptance. Local HTTP navigation remains prohibited by environment policy. F09/F10 still require integrated/device acceptance. The current media runtime deliberately binds loopback only and formal production startup remains gated; no public listener or release gate has been changed. Original April 14/16 sources were rechecked; available text confirms scope but does not establish the missing two task sequences or metric map geometry. No original gate is newly passed.

## F11/F13: microphone termination during negotiation

Verified actual prior source and test Git blobs 827f82baf66d7b3d46123dd15e5f813e86c9156f and 39ac4e828b033bbf0499d36ab1b19ff5b860ddce in a reconstructed native Node 22.16.0 subset. Original six voice-client tests passed; two focused new regressions reproduced failure when a microphone track ended during pending PRODUCE or arrived already ended (6/8). Fixed by observing ended immediately after capture, rejecting ended tracks before transport/produce and after producer completion, immediately releasing the affected session and issuing LEAVE, and reporting microphone enabled only with a live track and established producer. Old-generation completions remain fenced. Fixed eight voice-client tests and existing three keyboard/audio tests passed (11/11). Native Node tests use fake Device/SFU and native EventTarget; not actual WebRTC worker/network or physical audio. Candidate file hashes: c3c9b742d71e0690a99eaeff59055c69d01f848c and 933e187cb3d733863e9dff34b7ae40f41df7ab78. Full clone and npm registry remain inaccessible due to DNS; archive download also unavailable. Historical 2021 sources reconfirm the eight-room/nine-task scope, but not the missing task sequences or measured map. F02/F03-F08/F11-F14 release blockers remain; no phase, dependency, version or production gate changes.

## F02/F12/F13: native ten-seat and HTTP closeout

On 2026-12-15, Node 22.16.0 and npm 10.9.2: reconstructed the actual dependency closure of the ten-seat, HTTP, voice-client, keyboard and audio tests from commit 0e24c87; local Git blob hashes matched the remote source. Root npm ci --ignore-scripts --offline --no-audit --no-fund succeeded with the exact root package and lockfile. No third-party dependency installation or complete checkout was possible. Native ten-seat matrix: 19/19 passed using actual Rooms/MatchSession, Node crypto and structuredClone with deterministic clock and RNG. Native HTTP regression and room contract: 6/6 passed over real loopback TCP/HTTP, including ten independent NDJSON streams, takeover, generation fencing, six-task match settlement and access control. Combined reconstructed subset npm test: 36/36 (19 ten-seat + 6 HTTP + 8 voice-client + 3 audio/keyboard); not the complete repository suite.

Additionally executed one local, noncommitted end-to-end acceptance scenario with actual createApp and ten independently authenticated HTTP clients, FULL engineering suite, OPEN exile and spy mode, deterministic clock/RNG. 116 HTTP requests including 11 stream opens (10 current streams and one replacement), one ordinary WIRE task completed after stream replacement with the same task session, three full meetings/votes, spy promotion after two impostors were exiled, all ten HTTP state responses and all ten current streams agreed on SOLDIER / ALL_IMPOSTORS_OUT settlement. Simulated game clock 81300 ms. No server or gameplay modifications were needed for these passes. This is native automated engineering-fixture/network acceptance, not a human match or the original nine-task/eight-room game. F12 is advanced, not closed; real devices and actual WebRTC SFU remain unverified. DNS failure still blocks full clone/third-party package installation; original map dimensions and the two missing task sequences remain unverified. No new phase, production gate change, main merge or deployment.

## F09/F13: interaction reach correction

Reproduced with the actual ten-seat Rooms/MatchSession and mobileHud: the client offered elimination for distant visible players even though the authoritative interaction range rejects it. The same projection issue affected body reports. Server now projects role-neutral in-range elimination candidates and nearby visible report targets using existing geometry/LOS and interaction policy; mobile HUD and legacy lab consume the same auxiliaryControls lists. Elimination targets are not filtered by the target's hidden role; server command validation remains authoritative, and legacy reporting during an active task is preserved. No game rule, range value, new phase or release gate changed. Existing HUD room test extended by one regression (baseline 3/4, fixed 4/4); existing HUD model fixture adjusted and 8/8 passed. Node 22.16.0 reconstructed subset npm test 48/48, including the prior 36 cases. Legacy lab rendering was changed and syntax-checked, not browser integrated. Complete checkout, third-party build, original map/task evidence, real SFU and physical-device/human acceptance remain blocked. GitHub clone and npm registry DNS still fail; no fake locks or substitute content.

## F11/F13: voice retry after pending leave

Reproduced an existing same-epoch retry race in VoiceClient: after a transport failed, a new JOIN could start before the previous LEAVE settled; that old request could retire the newly enabled seat. Native Node 22.16.0 baseline voice-client tests 8/9, failing the new reproduction. Fixed by waiting for the pending LEAVE request, fencing a retry canceled by explicit disable, and reusing the disabled client in lab.js rather than replacing its in-flight teardown. Local media still closes immediately. This does not claim protection against a request processed by the server after a client-side HTTP timeout; that network case and actual SFU remain unverified. Voice-client 9/9 and previously existing voice-room, voice-http and voice-lifecycle tests 11/11 passed with actual native Node and real loopback HTTP where specified, simulated media resources. The reconstructed root subset npm test passed 60/60 (previous 48, one regression and eleven existing cases). Matched the six restored voice source/test file hashes against parent 4561928. The lab.js change was syntax-checked, not browser integrated. No new test files or scripts; no full checkout or dependency builds. GitHub clone still fails DNS, npm registry unresolved and npm offline cache empty. Same-version medicine/restart interaction and measured map evidence still unavailable; visual restriction and production gate unchanged. No merge or deployment.
