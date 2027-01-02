# Sparrow Racing League

Marks: [content] game's own records, [video] seen in a match, [web] read on a page, [unsure] inferred.
"Clock" is the match or round clock, which counts down. Rules shared by all modes are in [README.md](README.md).

## Players and version
- 6 racers, no sides. Respawn 1 s, scoreboard `checkpoint_racing` [content]
- Two events: December 2015 and December 2016, then private matches [web]. Videos A and B: December 2015. Private races with up to 12 racers were possible later [video C title and lobby].
- Courses: Campus Martius, Infinite Descent, then Haakon Precipice and Shining Sands [web]. Both races watched are Campus Martius.

## Start [video A]
| Video | Event |
|---|---|
| 1:40-1:50 | title card with a drawing of the course |
| 1:52-2:04 | presentation of the riders on the grid, SRL logo |
| 2:06-2:11 | black |
| 2:12 | on the grid, sparrow held still, race clock 0:00.00 |
| 2:13-2:16 | **big countdown in the scene: 3 (not caught), 2 at 2:14, 1 at 2:16** |
| about 2:16.5 | start; the race clock runs **upwards** |

This is the only mode with a drawn countdown.

## Race
- **3 laps** ("lap 1/3" top right), place "pos 1/6" bottom right, race clock with hundredths on the left, a vertical bar with the riders' positions along the course [video A, B]
- Gates: passing one raises the top speed and refills the dodge meter, missing one lowers it (help text at the start) [video A 2:18]
- Lap 1 took about 1:35, a full race 4:46 to 5:02 [video A]
- Riders can die ("is down" in the feed) and come back; the delay was not measured [video B 5:52]; content says 1 s

## End
- Each racer who crosses the line gets "You placed first/..." and rides on. A board fills as racers arrive: **position, time, gates hit** [video A 7:10-7:28]
- **"Race ends in" countdown of 30 s after the first racer finishes** [video A: line at 7:02.6, 13 s left at 7:20; video B: line at 5:35, 0 at 6:06]. It ran to 0 although all six had finished after 16 s [video A].
- Racers not home in time: not seen [unsure]
- Then "Game over", about 15 s more, blur, Advancement (7:50), Activity Rewards with the same columns, "next game in 24" at 8:02 [video A]
- A second event version may differ: not checked.

## Timeline, video A (first, 4:46.140)
| Video | Race clock | Event |
|---|---|---|
| 2:16.5 | 0:00 | start |
| 2:30 | 0:14 | in first place |
| about 3:52 | about 1:35 | lap 2 |
| about 5:27 | about 3:10 | lap 3 |
| 7:02.6 | 4:46.140 | finish |
| 7:06.8 | 4:50.851 | second |
| 7:18.6 | 5:02.070 | sixth |
| 7:33 | - | "Race ends" reaches 0 |
| 7:50 | - | Advancement |

## Videos
- A: https://www.youtube.com/watch?v=dt5mIUGgREk "Sparrow Racing League 1st Place Whole Race" (complete)
- B: https://www.youtube.com/watch?v=xRAa-ayDuu8 "My First Race!" (complete)
- C: https://www.youtube.com/watch?v=T8bolrQohEA "Full Event (All Maps, 12+ Players)" (2026, private, overview only)

## Differences with the project
The race is one object of the map, `checkpoint_racing.race_track` (kind 25, value `0x80803218`): the time it starts, the time it ends
and the laps. The client counts down, lets the Sparrows go and counts gates and laps itself; until 2 January 2027 this project never sent
it, so the Sparrows stood on the grid for ever. A lap comes as incident 3643 `racing_lap_complete`. Ours: 15 s from play to the start
(the original shows the riders meanwhile), and a 600 s limit; no time limit was seen in the videos. The layout of the value is read from
the client and is the same in [Project Golden Age](../../CREDITS.md).
