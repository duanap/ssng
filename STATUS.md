# SSNG engineering status: 2026-12-14 / stage 13

Development branch only. No substitute map, generated visual references, paid GitHub features, GitHub Actions, merge or deployment. Formal START and production startup remain blocked.

## Implemented

- Added fail-closed voice permission projection for the browser. Current game generation, authenticated seat, fresh snapshot (age less than 1200ms), connection, page visibility, disposal and explicit replacement are checked. Lab closes local voice on transport loss/replacement, and does not refresh media using stale permissions. Pending voice imports are cancelled by the existing attempt counter. This is a client lifecycle safeguard, not a server-side defense against a modified client retaining a token.
- Fixed VoiceHub shared router initialization race: leaving during pending router creation previously dropped the whole room's pending router, cancelling peers' joins. Per-seat version checks now revoke that seat's pending operation before/after dispatch without cancelling other players' shared initialization. Also fences a queued JOIN after the router is ready. Existing epoch/generation checks and SFU resource cleanup remain.
- Added six regression cases, including the native HTTP asset access boundary. Added test:voice-control script for the complete voice controller suite; two existing files (voice-sfu.test and voice-client.test) in this command were not executed in the reconstructed subset.

## Actual verification

- Native Node.js 22.16.0 baseline 59/59. Two new router race tests failed before fix and passed after it. Restored 13 existing cases (communication 5, voice hub 3, voice room 3, voice HTTP 2) and added 6 new cases. Final reconstructed subset **78/78 pass**, no failures or skips.
- Real Node HTTP tests include authenticated voice signaling context and asset gating; actual Rooms/MatchSession/VoiceHub/VoiceSfu controller code executed with fake media router/resources. No actual microphone, DTLS, RTP, mediasoup worker, browser or real SFU media traffic was tested.
- 42 exact source/test blobs verified against the candidate Git tree; one derived local 9-case prediction subset remains as in stage 12. Full repository test execution is not complete. Stage 12 declared 181 root + 3 optional; stage 13 adds 6 root: **187 root / 190 including optional**, not 190 passes.
- GitHub/npm DNS resolution still unavailable in the local runtime. No third-party dependency builds. Remaining original task mechanics and measured map still unverified. No change to rules, assets or release gates.

See docs/NATIVE_VALIDATION_STAGE13.md for manifest and limitations.
