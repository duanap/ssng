# Baseline evidence update (2026-12-14)

The chosen reference remains the eight-room release of April 14, 2021. The June 23 update is a separate extension. This update does not authorize rendering, world geometry or production gameplay.

- S16: [Version history archive, 1.13.12](https://m.3839.com/gamehistorylog/92547.htm), listing the April 14, 2021 update. It corroborates the client version, 10-player maximum, eight rooms, nine task kinds and the announced spy mode. It is a third-party archive, not a client recording.
- S17: [April 28 Crazy Impostor event announcement](https://www.gaoshouyou.com/zhuanqu/335296.html), published April 28, 2021 and attributed to the official website. It documents a promotional configuration with eight streamers, six soldiers and two impostors. This is a specific event, not evidence of the full private-room role allocation table.
- S01 and S02 remain conflicting on whether spies and impostors recognize each other. S06, dated April 13 before release, still cannot establish the final private-room thresholds, majority voting, five-minute timer or bomb timer. No new assumption is promoted to a production rule.
- S04 describes a later/different five-area version; its three-ring motor, password and wire interactions remain cross-version leads. S15 supports the visible 3x3 pipe layout. Stage 2 tests implement a generic 3x3 connectivity algorithm with an explicitly supplied test layout and completion policy, not an exact reproduction of the original puzzle generator.

G1-G5 remain closed. Still needed: same-version complete walkthrough, actual door/collision geometry and coordinates, full task recordings and decisive original-game evidence for R02-R19. No original client or mobile-device test has been performed.

## Stage 3 evidence recheck

- S18: [April 16, 2021 contemporaneous gameplay guide, Part 3–5](https://m.ali213.net/news/gl2104/602999_3.html), [soldier victory/pistol](https://m.ali213.net/news/gl2104/602999_4.html), [impostor skills](https://m.ali213.net/news/gl2104/602999_5.html). Corroborates eight rooms, eight-minute action clock, meeting pause, 60-second elimination cooldown, two 60-second emergency points, smoke effects, shared 90-second sabotage cooldown, and pistol at an unspecified task-progress threshold. It does not settle geometry or disputed thresholds.
- S19: [June 23 official update](https://www.taptap.cn/moment/156535828758136570) confirms private inspection after discovering a body; June-specific changes to pistol, initial meeting wait and notebook/speech assistant. [July 3 guide](https://www.biubiu001.com/hpjy/36014.html) describes inspection without immediately reporting; [July 26 guide](https://www.18183.com/hpjy/202107/3559367.html) describes unlocking after a meeting and also speaks prospectively of the feature. These secondary sources conflict; timing and access policy are not frozen.
- Stage 3 code uses test-only explicit policies and generic spatial geometry. It does not close R02–R19 or G1–G5, and does not infer official spawn/door/passage coordinates from screenshot pixels.

## Stage 4 evidence recheck

- S20: [April 26 contemporaneous pistol guide](https://www.18183.com/hpjy/202104/3359247.html) and [April 27 guide](https://www.18183.com/hpjy/202104/3361132.html) describe a task-unlocked pickup that appears on the map. The April 16 overview states only an unspecified progress threshold. The secondary articles mention five tasks without settling team/personal progress, total assignment, holder death or placement policy. Implemented pickup/consumption rules remain explicit fixture conventions; exact thresholds and station selection are not frozen.
- S03/S02: monitor reports region occupancy, and the June update adds inspection. The code can gate the inspection credit on discovery or report, expose it only to its owner and expire it according to policy; this does not establish the original grant timing or who may be inspected. Passage graph/placement and the three missing task interactions remain unverified. No screenshot anchors were converted into metric geometry.

## Stage 6 evidence leads (not frame-reviewed)

- S21: [April 16, 2021 Xiaomi video listing: new underground base](https://game.xiaomi.com/viewpoint/1182132099_1618506241565_3), publication date April 16, 2021. Video page metadata only.
- S22: [April 24 Bilibili gameplay listing](https://www.bilibili.com/video/BV1T54y1j7gB/), publication date April 24, 2021. Video page metadata only.
- S23: [April 28 YouTube gameplay recording listing](https://www.youtube.com/watch?v=sDtOtwSilH8), publication date April 28, 2021. Video page metadata only.

The actual footage could not be viewed frame-by-frame in this environment. These are research leads, not measurements or verified paths. The contemporaneous release notice confirms the room/task names but not the remaining medicine/archive/lab interactions. The map reference remains unchanged; no coordinates or task mechanics were fabricated. A measured-candidate validator and a review-gated renderer are now available to ingest future actual evidence, but no G/R evidence gate has been closed.

## Stage 7 task evidence check

Rechecked the April 14 update notice (S01), April 16 contemporary descriptions (S02/S05), and April 12 pre-release task guide (https://www.biubiu001.com/hpjy/30238.html). The first two confirm names and room count but not the three remaining task interactions; the pre-release guide cannot establish the final eight-room geometry or exact mechanics. No original medicine/archive/lab task rules or map measurements are promoted. Stage 7 adds an explicitly synthetic interaction profile for the six previously developed task adapters; G1–G5 and unresolved R items remain unchanged.

## Stage 11: archive interaction evidence

- S24: [2021-04-28 player guide: archive unlock](https://jingyan.baidu.com/article/5bbb5a1b2caa0552eaa1792c.html). Text identifies four switches moved to the middle and mentions a cabinet in the power room. This is a contemporaneous single-source interaction lead, not measured geometry; exact client build, tolerances, lock reset behavior and visual presentation remain unconfirmed. Implemented an explicitly synthetic numeric-slider adapter in the engineering lab only. Medicine and lab restart remain name-only. G1–G5 unchanged.

## Stage 15: open/hidden exile disclosure

- S01 (official 2021-04-14 release notice) confirms both open and hidden modes; S02 (2021-04-16 overview) explicitly describes displaying the exiled player's identity. S25: [2021-07-26 3DM guide](https://shouyou.3dmgame.com/gl/303368.html) explicitly distinguishes disclosure of a voted-out impostor in open mode and concealment in hidden mode. S25 is a later secondary source, not a measured April client session.
- The engineering lab now supports an immutable host-selected OPEN/HIDDEN mode with the existing Round.revealExile policy. Only lastExile is affected; living identities, ballots, role counts, winner, skills and task progress are not changed. OPEN projects the exact exiled role in the fixture, including SOLDIER/SPY; the original exact role text/spy disclosure and remaining-player counts still need same-version evidence. R03 is partially supported, not closed.
- Searches for medicine configuration and experiment restart found only the original names or generic advice; no operation sequence or completion rule was verified. The April 16 Xiaomi video listing remains a lead, not frame-reviewed. Geometry and asset gates unchanged.

## Stage 16 evidence recheck

Rechecked the April 14 official release (S01) and April 16 explanation (S02), April 16 guide https://m.ali213.net/news/gl2104/602999_3.html, April 15 guide https://www.downkr.com/news/41115_1.html and May 27 five-area guide (S04). They establish the room/task list but no exact medicine or experiment restart interactions, and no metric geometry. May material lists six other tasks; it cannot fill the two missing April mechanics. No new evidence gate promoted. The new offline package verification is structural only.

## Stage 17 evidence recheck

Rechecked S01, S02, the April 16 Ali213 overview (602999_3), April 15 Downkr guide (41115_1) and the April 16 Xiaomi gameplay video listing (https://game.xiaomi.com/viewpoint/1182132099_1618506241565_3). Written sources repeat the task/room names but do not establish the missing interaction sequences or metric geometry. The video listing remains a lead; no frame-level video examination occurred. No original evidence gate changed.

## Stage 19 room spy option

S01 confirms a room-created spy mode independent of matching. The development fixture now accepts a separate spyMode boolean rather than tying the role to the auxiliary test suite. This is a supported capability, not proof of exact count/weights/timing or hidden identity UI. April sources again confirm the missing task names without exact interactions; no map measurement or evidence gate was promoted.

## Stage 27–28 evidence recheck

Rechecked the April 14 release notice https://www.taptap.cn/moment/131040674349845397, April 16 overview https://www.taptap.cn/moment/132154768314336606 and contemporaneous guide https://m.ali213.net/news/gl2104/602999_3.html. Exact-name searches for medicine configuration and experiment restart yielded room/task lists, not verified operation sequences. No footage was frame-reviewed, no original coordinates were measured. The 4/14 and 4/16 spy-recognition wording still conflicts. The new `npm run replica:readiness` reports eight observed rooms, seven observed corridor connections, unknown dimensions and seven engineering task adapters out of nine named tasks. It is an inventory, not evidence approval. No original task rules or geometry are promoted.
