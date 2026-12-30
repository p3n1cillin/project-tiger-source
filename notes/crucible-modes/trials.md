# Trials of Osiris

Marks: [content] game's own records, [video] seen in a match, [web] read on a page, [unsure] inferred.
"Clock" is the match or round clock, which counts down. Rules shared by all modes are in [README.md](README.md).

## Players and version
- 2 sides, 3 each, party of 3 [content]. Same record as Elimination: respawn -1 (none), a second value of 4, scoreboard `pvp_3v3_osiris` with revives, and a team count named after a zone capture [content]
- Videos A and B: both 2017 footage, final version.

## Start of the match
Title card, line-up of both teams with the Trials emblem, **the player's ticket shown as filled dots ("Game History")**, banner "wipe out the enemy team", black, play. [video B 0:04-0:29]

## Round
1. **Clock starts at 1:30**: first readings 1:28-1:29 in every round [video A, B]. This differs from Elimination, which starts at 2:00.
2. Special crates open about 30 s into the round, about clock 1:00 [video A 9:52-9:56]
3. **Wipe**: when the last player of a side falls, a banner "All enemies down" or "All allies down" counts 0:03, 0:02, 0:01. The clock stops there. [video A 0:36, B 1:08]
4. "Round won / Round lost" board for about 7-8 s: kills, deaths, revives, K/D ratio for both sides, with the round score [video A 0:42-0:49]
5. New round. From wipe to new control: **about 14 s** [video A 0:36 to 0:50]
- The spawn place was the same in every round of video A: **no side swap seen** [video A]. One match only.

## Death and revive
- "Guardian down", then "Revive available in N" counting down, seen at 5 two seconds after the death, 1 at six seconds: about **7 s** in all [video B 1:40-1:47]
- Then "Waiting for ally to revive you". There is no self respawn. [video B 1:50-2:26]
- The HUD shows a skull for each dead player of each side, and a revive marker on the body. The last one alive gets "Last Guardian standing" [video A 1:39]
- Revive works in overtime too [video A 6:31, marker]

## Overtime (tie-break)
When the round clock reaches 0:00 with players alive on both sides:
- feed "Overtime!" and "Capture the Zone!"; the clock goes back to **0:30**; one zone appears with a star marker, a ring, and "Capturing" when a player stands in it [video A 6:19-6:29 and 9:04-9:16; video B 7:32-7:34]
- The round then ends by one of:
  - wipe [video A, both times]
  - **clock at 0:00 again: "Alpha wins by Decision"**. That side had 2 alive against 1. [video B 8:03-8:05]
  - capture of the zone: not seen to the end; it would win the round [unsure]. The content has a team counter for it [content].
- Equal numbers alive at the end of overtime: not seen [unsure]

## Match
- **First to 5 rounds** [video A: 5 to 4]
- Heavy ammo: purple markers seen in round 6 of video B (7:10-7:34). Which rounds have heavy was not established [unsure].

## End
"Your team won", clock 0:06 to 0:00, VS banner with the emblem and the round score, and one more dot on the ticket. Then the reward screens and "Next game in". [video A 10:20-10:50]

## Timeline, video A (won 5 to 4 after being 1 to 4 down)
| Video | Round clock | Event |
|---|---|---|
| 0:02 | 1:29 | round 1 |
| 0:36 | 0:55 | all enemies down |
| 0:42-0:49 | - | round board, 1 to 0 |
| 0:50 | 1:29 | round 2 |
| 2:11 | - | round 3 |
| 3:00-4:50 | - | rounds 4 and 5, 1 to 4 |
| 4:51 | about 1:29 | round 6 |
| 6:20 | 0:00 | overtime, clock back to 0:30 |
| 6:28 | 0:22 | wipe, 2 to 4 |
| 9:07 | 0:00 | second overtime (round 8) |
| 9:14 | 0:24 | wipe in the zone, 4 to 4 |
| 9:28 | 1:29 | round 9 |
| 10:19 | about 0:38 | wipe, 5 to 4 |
| 10:30 | - | VS banner |

## Videos
- A: https://www.youtube.com/watch?v=wpGeQPARvgs "Trials of Osiris Comeback King(1-4)" (May 2017, complete match)
- B: https://www.youtube.com/watch?v=DUnMOYPKc00 "Trials of Osiris ... (2017 footage)" (start to 4 to 2, then cut)

## Differences with the project
- `crucible.json`: 120 s rounds. Videos: 90 s, then 30 s of overtime with a zone.
- `most_alive` as tie rule is right, but only after the overtime.
- 5 wins agrees. Ticket rules (9 wins, 3 losses, boons) were not checked in video.

## Open
Capture time of the overtime zone, and whether taking it wins the round (not settled by the Crimson Doubles matches either); equal numbers alive at the end; heavy rounds; the unused value 4 in the record.
