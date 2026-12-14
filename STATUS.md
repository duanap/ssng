# SSNG engineering status: 2026-12-14 / stage 2

This is a development branch, not a released replica. Public START still rejects gameplay; production startup is disabled. No visual rendering, invented original map, deployment, paid GitHub feature or GitHub Actions was added.

## Implemented and verified

- Prior foundation: 10-seat rooms, invite codes, private preference, host transfer, reconnect/expiration and authoritative HTTP commands.
- `src/room-stream.mjs`, `public/stream.js`, `public/app.js`: authenticated NDJSON lobby snapshots, heartbeat, bounded backpressure, replacement of duplicate streams, revision ordering, retry/poll fallback and page visibility lifecycle. This is a temporary lobby transport, not the final realtime 3D position protocol. Bearer tokens remain in request headers; private views are separate per session.
- `src/meeting.mjs`: sequential speech and voting deadlines, private ballots, abstention, configurable vote changes/self-vote/early close and caller-supplied result policy. No original voting policy is asserted by this module.
- `src/tasks.mjs`: server-issued task sessions, ownership and eligibility checks, expiry/cancellation, sequence validation, idempotent retries and counted/fake task separation; generic 3x3 pipe rotation and reciprocal connectivity with caller-supplied puzzle layouts. Client success claims never complete a task.
- `src/round.mjs`: isolated standard-mode engine with supplied roster, policy and geometry eligibility callbacks. It exercises action, elimination, report/meeting, vote/exile, task completion and terminal outcomes with explicit policy; meeting time is excluded from action time. It is not wired to START and does not include the complete historical skill set, bomb/smoke integration, spy/inspection or 3D geometry.
- `src/map-reference.mjs`: rejects geometry/production claims in the screenshot-reference data; eight room labels, seven observed route links and two unresolved interior branches. It is not a navigation graph or a collision map.
- `docs/research/2021-baseline.md`: archival version and event evidence; unresolved original-version questions remain unresolved.

## Actual local verification

Node.js 22.16.0. `npm run check`: 30/30 tests passed (13 existing tests, 17 additional tests). The original foundation test file has the unchanged remote Git blob hash. Includes actual two-client HTTP streaming and ten-client HTTP room integration, deterministic room isolation and reconnect tests, private votes and state, report-to-exile/task-to-win simulations, 1000 seeded pipe challenges, exact deadlines and reference-map validation. Syntax checks pass. These are engineering tests, not original client comparisons or real-device results. Browser interaction, smartphone performance and microphone/voice transmission are not verified.

## Remaining gates and work

- T01/T02: the original client version, topology and rule/task differences need additional evidence and confirmation. Screenshot anchors cannot become final geometry.
- T03: visual design remains paused by user request.
- T04/T07: actual Vue/Three.js/Rapier/Socket.IO dependencies and 3D movement/sync, LOS, collisions and real-device checks remain outstanding. The environment still cannot resolve GitHub/npm domains.
- T06/T08/T09/T10: isolated partial engines exist; finish verified policies, remaining task interactions, skills, complete round integration and extended modes after evidence. Do not substitute arbitrary rules.
- T11-T18: SFU/TURN and voice permissions, final assets, mobile acceptance and production release are not complete. No merge or deploy without authorization.
