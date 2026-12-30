# Crucible modes: how a match goes

Reference for coding the server logic of each mode. Target: the final version of the game (Age of Triumph, 2.9.x). Written from videos of real matches, the game's own records and a few web pages.

**Marks.** [content] the game's own records, as exported in `ps4/fixtures/56578/activities/crucible.json`. [video] seen in a match. [web] read on a page. [unsure] inferred.

**How the videos were read.** Stills taken at chosen moments, closer together around starts, deaths, objectives and ends. No match was watched continuously. "Overview" in a sheet means about 18 stills spread over the match. Values between two stills carry "about".

## All modes

"Year" is the year of the matches that show the limits. Year 2 = before September 2016, year 3 = 2016-2017, "live" = final servers after 2017.

| Mode | Sides | Objective | Score limit | Time | Year of the evidence | Sure? |
|---|---|---|---|---|---|---|
| [Control](control.md) | 6v6 | zones raise kill value | 20,000 | 12:00 | 2017, live | good |
| [Zone Control](zone-control.md) | 6v6 | only zones score, every 5 s | 1,500 | 10:00 | 2017, live | good |
| [Clash](clash.md) | 6v6 | kills | 10,000 | 12:00 | 2015, 2017, live | very good |
| [Rift](rift.md) | 6v6 | carry the spark | 20,000 | 12:00 | 2016, 2017 | very good |
| [Supremacy](supremacy.md) | 6v6 | take crests | **120** (150 in 2016) | 10:00 | 2016, 2017 | good |
| [Combined Arms](combined-arms.md) | 6v6 | Control with vehicles | 15,000 | 12:00 | 2017; 2016 differs | one match |
| [Mayhem Clash](mayhem.md) | 6v6 | kills x10 | about 110,000 | 7:00 | 2017 | good, exact limit unsure |
| [Mayhem Rumble](mayhem.md) | 6 alone | kills x10 | 25,000 | 7:00 | 2016, live | good |
| [Rumble](rumble.md) | 6 alone | kills | 2,500 | 10:00 | 2016, 2017 | good |
| [Rumble Supremacy](rumble-supremacy.md) | 6 alone | take crests | above 49, maybe 50 | 10:00 | 2016 | limit unsure |
| [Skirmish](skirmish.md) | 3v3 | kills, revives | 5,000 | 12:00 | 2016, live | good |
| [Salvage](salvage.md) | 3v3 | relic and probe | 7,500 | 12:00 | 2016, and a year-2 console | no 2017 match |
| [Doubles](doubles.md), kills | 2v2 | kills, revives | 3,500 | 12:00 | live | good |
| [Doubles](doubles.md), Salvage | 2v2 | relic and probe | 5,000 | 12:00 | live | good |
| [Crimson Doubles](doubles.md) | 2v2 | rounds, wipe | 5 rounds | 2:00 a round | 2016, 2017 | good |
| [Elimination](elimination.md) | 3v3 | rounds, wipe | 5 rounds | 2:00 a round | 2016; one private match | one match |
| [Trials of Osiris](trials.md) | 3v3 | rounds, wipe | 5 rounds | 1:30 a round | 2017 | good |
| [Sparrow Racing](sparrow-racing.md) | 6 alone | 3 laps | first to finish, then 30 s | none seen | 2015 only | 2016 event unchecked |
| [Inferno](inferno.md) | as the mode | plain points only | own limits | own times | 2015, 2016 only | final version unchecked |
| [Iron Banner](iron-banner.md) | 6v6 | a normal mode with light levels | as the mode | as the mode | 2016, 2017 | good |

**Private matches.** Only two were used: one Elimination (7:00 rounds, not used for values) and one Sparrow Racing overview.

**Not covered.** Arsenal (cut mode, records only). Classic and Freelance playlists are Clash, Control or Skirmish with other matchmaking or older rules [content names; no video]. Mayhem Supremacy: playlist only, no video.

## Common rules

### Start
1. Title card with the map name, about 10 s
2. Line-up of the player's side with the ALPHA or BRAVO emblem, and the banner with the mode and its goal line. Modes without sides show everyone and no emblem.
3. Black for 1-3 s
4. Picture fades in with the player free to move; the clock already shows 2-4 s less than its full time. **No number countdown is drawn**, except in Sparrow Racing (3, 2, 1). [video, all modes]

### HUD
Clock (runs down; up in races), mode name, two bars with own and other score. A bar's length is score divided by limit. A side's score is the sum of its players' scores.

### Points shared by the kill modes
Kill +100, assist +50, headshot, melee or grenade +10, streak and some super kills +25, revive +50 (3v3 and 2v2). Mayhem multiplies by 10. Inferno keeps only the round values. Supremacy, Zone Control and round modes do not use them for the match score.

### Respawn
| Modes | What the screen says | [content] |
|---|---|---|
| 6v6 and Rumble | "Respawn in 3, 2, 1", then "Respawn, auto respawn in 10": press, or wait 10 s | 3.5 |
| 3v3, 2v2, Rift, Salvage | "Revive available in 7" (Rift: "Respawn in"), then the same 10 s | 7 |
| Mayhem | "auto respawn in 0" | 0 |
| Elimination, Trials, Crimson Doubles | "Revive available in 7", then "Waiting for ally to revive you" for ever | -1 |

### Ammo
- Special crates open about **1:00** after the start (30 s in round modes), then come back some time after being taken. Return time not measured.
- Heavy: "Heavy ammo inbound" 15 s before, crates open **5:00** after the start (clock 7:00 of 12:00, 5:00 of 10:00). Once per match in the final version [video, web]. Year 2 had more waves. Mayhem has more waves. Crimson Doubles: round 5.

### Feed lines
Lead gained, taken or lost; five minutes, one minute, thirty and ten seconds remaining; victory imminent; final blow (only when the limit is reached); Game Over.

### End
1. Score limit reached or clock at 0:00: "Your team won / lost" (Rumble: "You won / lost")
2. "Mission end", 6 s in which players still move
3. VS banner with both scores, 7-8 s. **Modes without sides skip it.**
4. Advancement, then Activity Rewards with "next game in" from about 30, and the Postgame Carnage tab

### Scoreboard columns read
| Mode | Columns |
|---|---|
| Clash, Rumble | kills, deaths, K/D ratio |
| Control | kills, deaths, K/D ratio, captures |
| Rift | kills, carries, captures, K/D ratio, score |
| Supremacy | crests, denies, kill credit, K/D ratio, score |
| Rumble Supremacy (reward screen) | crests, kills, deaths |
| Skirmish, Doubles | kills, deaths, revives |
| Round modes (round board) | kills, deaths, revives, K/D ratio |
| Sparrow Racing | position, time, gates hit |

### Overtime
- Round modes: 0:30 and one zone to capture ([trials.md](trials.md), [doubles.md](doubles.md))
- Salvage: about 45 s when a probe is running at 0:00 ([salvage.md](salvage.md))
- Others: none seen, but no match watched was level at 0:00

### Mercy
Seen once, in Salvage (November 2016): "Mercy Rule Active", the clock drops to 0:10, then "wins by Decision". Score 4,705 to 815 with about 7:57 left. [web] says it came with The Taken King for big leads.
It did **not** come in these matches: Rift 18,720 to 4,945 with 5:12 left (2017), Supremacy 118 to 48 with 2:56 left (2017). So the trigger depends on the mode, on the time, or on both [unsure].

## `crucible.json` against the videos

"File" is `crucible.json` on 30 December 2026, before #2454, which takes over most of the limits and times below. The file says itself that its limits and points are stand-ins. "Matches" counts the ones that support the video value: *ends* reached the limit, *starts* showed the full clock.

| Mode | Item | File | Videos | Matches |
|---|---|---|---|---|
| Control | limit | 15,000 | 20,000 | 2 ends (2017 Iron Banner, 2026); a third stood at 19,890 near 0:00 |
| Control | capture | 200 | 75 per capturing player | 1 |
| Control | kill with zones held | 100 | 150 with one zone, 200 with two | 2 |
| Zone Control | limit | 15,000 | 1,500 | 3 ends (2017, 2026) |
| Zone Control | time | 720 s | 600 s | 2 starts |
| Zone Control | capture | 200 | 0 | 2 |
| Zone Control | zone held | 10 | 10 every 5 s | 2, agrees |
| Clash | limit | 10,000 | 10,000 | 7 ends (2015, 2017, 2026), agrees |
| Clash | time | 600 s | 720 s | 5 starts (2015, 2017, 2026) |
| Mayhem Clash | limit | 20,000 | about 110,000 | 2 ends (2017); a third passed 84,000 without ending by score |
| Mayhem Clash | time | 720 s | 420 s | 3 (2017) |
| Mayhem Clash | kill | 100 | 1,000 | 3 |
| Mayhem Rumble (file: Rumble) | limit | 2,000 | 25,000 | 2 ends (2016, live) |
| Mayhem Rumble | time | 600 s | 420 s | 1 start (2016) |
| Rumble | limit | 2,000 | 2,500 | 2 ends (2016); a 2017 match passed 2,425 |
| Rumble | time | 600 s | 600 s | 3, agrees |
| Skirmish | limit | 5,000 | 5,000 | 3 ends (two 2016, one live), agrees |
| Skirmish | time | 600 s | 720 s | 3 (two 2016, one live) |
| Doubles, kills | limit | 3,000 | 3,500 | 1 end, 1 more passed 3,400 (2026) |
| Doubles, kills | time | 600 s | 720 s | 2 (2026) |
| Doubles, Salvage kind | all | not there | 5,000, 720 s | 2 ends (2026) |
| Crimson Doubles | rules | Doubles with a score | rounds of 2:00, first to 5 | 3 (two 2016, one 2017) |
| Salvage | limit | 5,000 | 7,500 | 2 ends (2016; 2026 on a console with year-2 rules) |
| Salvage | time | 600 s | 720 s | 2 (same) |
| Salvage | relic | 1,000 | 200 per player, plus 100 per deploying player | 3 |
| Rift | limit | 10,000 | 20,000 | 4 ends (two 2016, two 2017) |
| Rift | time | 720 s | 720 s | 4, agrees |
| Rift | spark | 1,000 | pick-up, 4 dots of 100, then the ignition | 2 |
| Supremacy | limit | 10,000 | 120; 150 in 2016 | 2 ends at 120 (both 2017), 2 at 150 (both 2016) |
| Supremacy | crest | 100 | 2 for the side | 4 |
| Supremacy | time | 600 s | 600 s | 5, agrees |
| Rumble Supremacy | crest | 100 | +1 crest, +1 kill credit | 2 (2016) |
| Rumble Supremacy | limit | 2,000 | above 49 | 2 (2016), limit never reached |
| Rumble Supremacy | time | 600 s | 600 s | 2, agrees |
| Combined Arms | limit, time | 15,000, 720 s | 15,000, 720 s | 1 (2017), agrees; a January 2016 match had 600 s and a limit above 17,495 |
| Elimination | rounds | 5 wins, 120 s | 5 wins, 120 s | 1 (December 2016), agrees |
| Trials | rounds | 5 wins, 120 s | 5 wins, **90 s** | 2 (2017); one was seen to its end |
| Elimination, Trials | tie at 0:00 | most alive | 30 s with a zone first, then most alive | Trials 2, Crimson Doubles 1, Elimination 0 |
| Sparrow Racing | end | 600 s | 30 s after the first racer | 2 (2015) |
| All | mercy | none | exists in Salvage at least | 1 (2016) |
| Inferno | limits | none of its own | Clash 7,500; Control 15,000; Rumble 1,500 | 2, 1, 1 (2015-2016) |

One web page read (destinyindepth.wordpress.com/game-modes) gives 150 for Supremacy and 5,000 for Salvage. For Supremacy that is the older value. For Salvage it disagrees with both matches.

## Open list

**Game rules**
1. Mercy: trigger per mode, and which modes have it
2. Exact Mayhem Clash limit (between 109,250 and 110,500) and the Rumble Supremacy limit
3. Salvage 3v3 in 2017
4. Whether capturing the overtime zone wins the round, and how long it takes
5. Equal numbers alive after overtime; a level score at 0:00 in all score modes
6. Split of the Rift ignition points
7. Control: capture time alone, kill bonus with three zones
8. Return time of special crates; heavy period in Mayhem; heavy rounds in Trials and Elimination
9. Crest lifetime
10. Inferno and Sparrow Racing in their last versions
11. Trials tickets (9 wins, 3 losses, boons): records only, not checked in video

**On the project's side** (videos cannot answer these)
1. How the client is told the limits: it reads only `score_to_win`, and no playlist sets it
2. Start: the length of the countdown state (lifetime 2). The videos only show control given 2-4 s after the clock starts
3. The break between two rounds: about 14 s from wipe to control in the videos
4. The delay from end to reward screens (6 s, then 7-8 s of VS banner) and to the next game (about 30 s, which fits the 30 s stand-in)
5. What fills the scoreboard columns
6. Who reports kills, crests and zone captures, and with which incidents
