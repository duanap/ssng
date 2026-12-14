# SSNG engineering status: 2026-12-14 / stage 17

Development branch only. No substitute original map, generated visual reference, paid GitHub feature, Actions, main merge or deployment. Formal START and production startup remain blocked.

## Implemented

- LabPageFence prevents obsolete lobby, state, command and movement failure callbacks from updating the page after a reset, pagehide/background transition or explicit transport takeover. Takeover is terminal for the old lab page until manual reload, including later room generations. Old page stops lobby polling, reconnect and controls; active game UI is hidden after replacement and inert when stale. The original bearer token is not revoked server-side; accepted in-flight operations may still finish on the server.
- Every accepted lab frame must match the current active lobby generation and both self identity projections. Game actions, HUD entry and host reset require fresh matching state. Start/reset waits for the new lobby projection instead of accepting a response into the old generation. Clear keyed rendering cache on reset.
- Old vote controls bind generation plus voting deadline; same roster in a newer meeting cannot reuse an earlier callback. Stale or invalid targets rejected locally. Server remains authoritative.
- Text draft is retained after a failed command or obsolete acknowledgement; successful acknowledgement clears only the unchanged draft. Existing HTTP exact-receipt retry remains for a current page and generation.
- Rechecked 2021-04 original release/explanation and walkthrough leads. No new precise medicine/restart-experiment interaction or measured geometry verified. Seven engineering task types; scene/release gates unchanged.

## Actual verification

- Node.js 22.16.0: **18/18 pass** in reconstructed subset, comprising 6 new lifecycle helper tests, 8 scene bundle and 4 exile display regressions. Nine exact source/test blobs match the candidate Git tree (docs/LAB_PAGE_LIFECYCLE.md).
- Connector JS: **5/5** new tests execute the actual dependency-free lab.js with real pure helper modules and injected DOM, fetch, timer and AbortController stubs. No actual browser/network, no claim of running these five cases in native Node.
- **23 distinct executed cases** this round. Stage 16 declared 210 root + 3 optional. Stage 17 adds 11 root cases: **221 root / 224 total declared**, not all executed. Full npm run check not re-executed. npm ping returned EAI_AGAIN; no optional dependencies installed. No actual Vue/Three.js, Socket.IO, audio, Rapier or phone acceptance.

## Remaining

Original measured geometry and two task interactions, independent/licensed assets, dependency installation/build and real client/media acceptance. Stage 14's complete root baseline was 190/190, not a current full-suite pass. See docs/LAB_PAGE_LIFECYCLE.md.
