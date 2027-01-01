# Doubles / Crimson Doubles

Marks: [content] game's own records, [video] seen in a match, [web] read on a page, [unsure] inferred.
Times written "clock 7:00" are the match clock, which counts down. "at 0:35" is the video time.

## Players and version
- 2 sides, 2 players each (4) [content: playlist max 4; Crimson Doubles is party 2-2]
- **Crimson Doubles is another game: rounds, like Elimination.** See the last part of this sheet.
- Mode record: respawn 7 s, spawn policy `player_pvp_3v3`, scoreboard `pvp_3v3` (it has a revive column) [content]
- Videos A to C are from 2026 on the live servers, so they show the final version.

**The Doubles playlist holds two different games, both called "Doubles" on screen** [video A, B, C]:
1. *Kill Doubles*: intro line "kill enemy players, revive teammates".
2. *Salvage Doubles*: relics and probes as in [salvage.md](salvage.md), limit 5,000.

## Start
- Map title card, team line-up with the ALPHA/BRAVO emblem and the mode banner, black screen, then play. No number countdown is drawn. [video A 0:00-0:06]
- The HUD first shows clock 11:59 while the picture is still fading in. The match clock starts at 12:00. [video A 0:06]

## Score (kill Doubles)
- Kill +100, kill-streak bonus +25, revive +50 [video A 1:45, 6:40]. Other small bonuses (headshot +10) also go in, so team scores are not round.
- Team score = sum of the players' scores [video A, scoreboards].
- **Score limit 3,500** [video A: 3,425 did not end the match, 3,575 did; video B: 3,410 did not end it, and the length of the score bar projects to about 3,500]
- **Time limit 12:00** [video A start; video B played to 0:00]
- "Victory imminent" was in the kill feed at 3,250 [video B 7:50]. The exact trigger is [unsure].

## Respawn and revive
- On death: "Revive available in 7", counted down once a second. At 0 it becomes "Respawn, auto respawn in 10": the player can press to respawn now, or is respawned after 10 more seconds. [video A 1:58-2:06]
- 7 s matches the content's respawn value [content]. A team-mate may revive the body.

## Ammo
- Special crates open about 1:00 after the start: markers count down to clock 10:59 [video A 1:00]. Later ones were seen due at 9:48 and 8:01, so a crate comes back some time after it is taken [video A 2:15, 4:00].
- Heavy: "Heavy ammo inbound" at clock 7:15, markers count to about 7:00, then available [video A 4:50-5:05]. One wave only was seen in this match.

## End
- By score: "Game Over!", the clock jumps to a few seconds (0:05 seen) and players keep moving; then the VS banner. [video A 10:52-11:00]
- By time: the match ended at 0:00 with 3,410 to 3,295 [video B 8:55]. No sudden death: the scores were not level.
- A bonus can still land at the buzzer: 3,270 became 3,295 as the match ended [video B 8:53-8:56].
- Post-game columns: kills, deaths, revives [video B 9:17].

## Timeline, video A (kill Doubles, lost 2,580 to 3,575)
| Video | Clock | Event |
|---|---|---|
| 0:00 | - | mode banner, team line-up |
| 0:06 | 11:59 | control given |
| 0:30 | 11:35 | first kill already scored (150) |
| 1:00 | 11:05 | special crate marker, 6 s left |
| 1:58 | 10:06 | death, "revive available in 7" |
| 2:05 | 9:59 | "respawn, auto respawn in 10" |
| 4:50 | 7:15 | "Heavy ammo inbound" |
| 5:05 | 7:00 | heavy available |
| 7:05 | 5:00 | "Five minutes remaining" |
| 10:44 | 1:21 | 3,425 to 2,580, play goes on |
| 10:52 | end | 3,575, "Game Over!" |
| 11:00 | - | VS banner |

## Videos
- A: https://www.youtube.com/watch?v=NoXax0ziLOo "Destiny 1 crucible 2026 getting destroyed" (full match)
- B: https://www.youtube.com/watch?v=4vyNp_4b0Hw "Destiny 1 Crucible Gameplay (No Commentary)" (joined at clock 8:39, to the end)
- C: https://www.youtube.com/watch?v=05ZxznI2_w0 "Destiny 1's Most Forgotten Crucible Mode" (cut: two kill rounds in part, two Salvage Doubles matches)

## Differences with the project
- `crucible.json` has 3,000 and 600 s. The videos show 3,500 and 720 s.
- Crimson Doubles must not use the Doubles limits: it needs Elimination's round rules (three matches).
- The "lifetime 7" stand-in of 30 s fits the "Next game in" count seen after the match, see README.

## Open
- A tie at 0:00 in kill Doubles.

## Crimson Doubles (event, February 2016 and February 2017)
Same rules in both years [video D, E 2016; F 2017]:
- 2 against 2, **rounds of 2:00, first to 5** [D 5 to 3, E 5 to 4, F 5 to 4 after 1 to 4]
- No self respawn: "Revive available in N", then "Waiting for ally to revive you" [D 2:21-2:24]
- Wipe: "All enemies down / All allies down" with a 0:03 count, clock stopped, then the round board with kills, deaths, revives, K/D ratio [D 2:34-2:43, E 8:08-8:18]. The board's title can say "Round tied" when the match score is level [E 8:18].
- **Overtime** at 0:00 with players alive on both sides: "Overtime!", "Capture the Zone!", clock back to **0:30**, "Capturing" in the ring [D 2:08-2:15]. That round ended by a wipe, not by the zone.
- Heavy: purple markers in **round 5** [D 5:34, E 4:10, F 5:21]
- End: "Your team won", 6 s, VS banner with the rounds [D 9:21-9:27]

| Video D | Round clock | Event |
|---|---|---|
| 0:04 | - | banner, line-up of two |
| 0:12 | 1:58 | round 1 |
| 2:10 | 0:30 | overtime with zone |
| 2:34 | 0:07 | all allies down |
| 2:40 | - | round board, 0 to 1 |
| 3:42 | 1:41 | round 3, 1 to 1 |
| 9:15 | 1:24 | last round, final wipe |
| 9:27 | - | VS banner 5 to 3 |

- D: https://www.youtube.com/watch?v=dzmxBAMEC5M "Destiny Crimson Doubles Solo Win 1 - Full Match"
- E: https://www.youtube.com/watch?v=9jLId3baw00 (same title, another match)
- F: https://www.youtube.com/watch?v=_n04M0Oriag "Crimson Doubles 4-1 Comeback" (overview)
