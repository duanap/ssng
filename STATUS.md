# SSNG engineering status: 2026-12-14 / stage 15

Development branch only. No invented original map/remaining tasks, generated visual references, paid GitHub features, GitHub Actions, main merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Explicit host-only OPEN/HIDDEN exile disclosure option for the engineering lab. Room stores mode per generation, resets it on teardown, validates before creating a match, keeps older API callers on HIDDEN. UI defaults OPEN.
- Existing authoritative Round.revealExile policy now wired to selected mode. Public/private state retains current rules, role allocation, voting, promotion and outcome. OPEN reveals the exiled role only; HIDDEN reveals only id. Both legacy lab and Vue HUD show the authorized announcement and mode; no roster-based inference.
- Evidence: April 14 official mode announcement, April 16 exile disclosure overview, July 26 secondary explicit mode distinction. Later evidence is not the same client build. Exact role display (especially spy), remaining counts and original UI remain unverified; R03 partially supported, not closed. No progress on the two name-only tasks or measured geometry.

## Actual verification

- Native Node.js 22.16.0: **4/4** new pure display cases pass. Both exact local Git blobs match committed files (docs/EXILE_MODE.md).
- Connector JS: **5/5** new mode integration tests, **15/15** existing lab/full/extended tests pass. Actual domain modules with deterministic crypto/clone substitutes; not native network or browser execution.
- 24 distinct cases executed this round. 11 new root cases (5 room, 4 display, 2 native HTTP). Prior stage 14 documented 190 root + 3 optional: now 201 root / 204 total declared, not all passed. Two new HTTP cases are source only. Full npm run check not re-executed because current local filesystem retains only partial checkout; npm ping returned EAI_AGAIN. No optional dependencies installed and no real browser/media/physics pass.
- Syntax of changed JS checked by connector JS parser; the native helper also passed node --check. See docs/EXILE_MODE.md.

## Remaining

Complete original map and remaining two original task interactions; resolve evidence for exact modes; build real Vue/Three.js/Socket.IO/mediasoup/Rapier runtime, run actual device and media acceptance. Need usable repository/package access and same-version recordings/measurements. Do not equate engineering lab with a finished original replica.
