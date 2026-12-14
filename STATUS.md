# SSNG engineering status: 2026-12-14 / stage 10

Development branch only. No substitute original map, generated visual reference, paid GitHub feature, GitHub Actions, merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Optional Socket.IO 4.8.4 realtime server/client runtime, explicit --socket-lab startup, WebSocket-only loopback path, existing token/generation authentication and per-seat projections. No new room/role rule implementation. Standard HTTP/NDJSON startup remains dependency-free.
- Server uses one authoritative room tick and both private transports; input/action event paths reuse existing Rooms.labInput and labCommand. Exact transactional receipt is shared with HTTP fallback. Same-token live subscription replacement, stale-generation fencing, bounded handshakes/messages, volatile snapshots and persistent backpressure termination.
- Browser adapter waits for first frame, disables queued automatic reconnect, uses existing HUD connection, falls back to HTTP for the same generation when socket fails; no stale command replays, no reconnect loop after explicit subscription replacement. Old callbacks cannot close new socket. Normal release gate unchanged.
- Optional native real-library integration verification script and startup documentation. No changes to original evidence or scene assets; Rapier remains pending.

## Verification

Stage 9 declared 149 cases. Stage 10 adds 13 root cases (10 adapter tests, 3 room/transport integration) and 2 optional native real Socket.IO cases: **162 root cases, 164 including optional cases**, not 164 executed.

- Native Node.js 22.16.0: **32/32 pass** in reconstructed subset: 10 new socket adapter tests using fake socket/room interfaces plus 22 prior real logic cases. New three exact Git blobs: src/socket-sessions.mjs ab9539b9e74205081d07c6384d02d90229b1efd2; network/client.mjs 796bc926caa05fa4cba232ed8a8167f079b04cd2; test/socket-sessions.test.mjs 8ef6b49b82547a6070b5990b73c79207c779b8f2. Prior stage-9 12 blobs preserved.
- Connector JS: 3 new mixed-transport tests with actual Rooms/MatchSession and fake socket/response, plus 13 old realtime/lab/full-room regression cases pass. Deterministic crypto/clone substitutes used in connector. Ten socket logic cases also passed there but not double counted. **48 distinct executed cases** this round.
- Actual native full repo, real Socket.IO worker/server/client handshake, optional dependency builds, browser/phone and actual WebGL/WebRTC remain unexecuted. Direct GitHub and npm DNS unavailable, npm cache empty. Two optional real-library cases are source only. No production throughput or latency claims.

## Remaining

Original same-version measured geometry, the three missing task interactions, original policy evidence and asset review still outstanding; rendering paused. Formal 3D map and actors, Rapier integration, complete native suite, real Socket.IO bundle and WebSocket tests, WebRTC/TURN, mobile performance/acceptance and deployment pending. See docs/SOCKET_LAB.md, docs/MOBILE_CLIENT.md and docs/VOICE_LAB.md.
