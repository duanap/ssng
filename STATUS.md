# SSNG engineering status: 2026-12-14 / stage 16

Development branch only. No original-map substitute, generated visuals, paid GitHub feature, Actions, main merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Dependency-free read-only scene package CLI: map.json, actor.json and two local GLBs; validates exact byte length and SHA-256, path constraints, measured-candidate structure, default-scene mesh reachability and declared actor skin/animation references. Report is STRUCTURAL_ONLY, renderAllowed=false, productionAllowed=false. No approval generated.
- Separate trusted review binds all four files. New prepareReviewedScene calls existing actor factory only after intake, optional explicit MobileGame host integration, host-owned disposal. New combined bundle requires matching actor manifest/asset hashes in server scene binding as well as prior map/generation checks. Existing lab has no sceneBinding and still loads no scene. No authorized real assets supplied.
- Shared GLB document reader, preserve inspectGlb API, fix readReviewedMap Buffer slice/shared backing allocation issue. No claim of complete glTF conformance or actual rendering.
- Rechecked historical April sources. No verified new operation sequence for medicine or experiment restart; no measured geometry. Seven engineering task interactions remain. G1–G5 unchanged.

## Actual verification

- Native Node.js 22.16.0: **12/12 pass** (8 new scene bundle cases, 4 stage-15 display regressions); real SHA-256 and local CLI process/file checks. The GLBs are structural JSON-only synthetic unit fixtures, not drawable assets. Seven exact local blobs matched candidate tree, listed in docs/SCENE_INTAKE.md.
- Connector JS: **8/8 HUD cases pass** (1 new actor-binding case, 7 existing); actual pure modules, no browser. 20 distinct executed cases this round. No actual Three.js model load or WebGL rendering.
- Stage 15 declared 201 root + 3 optional. Stage 16 adds 9 root (8 bundle + 1 HUD): **210 root / 213 total declared**, not all executed. Full npm run check remains pending; reconstructed subset only. GitHub/npm DNS unavailable and no optional dependency installation/build. Actual voice/socket/physics/browser/phone acceptance pending.

## Remaining

Original measured map and the two task mechanics require same-version footage/measurements; independent/licensed assets after review. Real dependency builds and runtime acceptance remain blocked. See docs/SCENE_INTAKE.md for concrete inputs and limitations.
