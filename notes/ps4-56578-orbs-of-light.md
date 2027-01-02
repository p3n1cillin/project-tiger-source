# Orbs of Light are the players' games' own (PS4 56578)

Read from the 56578 program, not seen in a game with two players. For #1169.

- `0x5e9660` makes the Orbs of one kill. In the creator's own game it sends simulation event 5 (`c_simulation_spawn_orbs_event_definition`,
  `0xbba2d0`) to the other players' games.
- Each game then puts out Orbs for its own player (`0x5e9ac0`) when that player is on the creator's team (`0x1d9ce0` = 1) and has a body.
  It skips the creator, unless a flag is set. The Super and kill paths (`0x5ea26e`, `0x69d532`) and the receiving side (`0x5ebbde`) leave
  the flag at 0; only the path at `0x5c11fd` sets it.
- The creator's game reports `player_created_orb` (`0x27224791`), one report per Super blow. How many Orbs it made, 1 to 7, is the 31-bit
  number behind a set bit behind the player's record (body bit 304). Read from 497 reports on our servers, 1 and 2 January 2027: each of the seven values
  comes with an incident of its own.

So a player alone sees no Orbs from their own Super, and a teammate sees their own set. The activity host has no part in it and nothing to
send. What it takes is that the players' games are connected and on one team.

It fits what was seen: Orbs for friendly bots in the Crucible (16 December), none for testers who most likely played alone. Three Orbs in a
Cosmodrome patrol on our servers (21 December) fit if another player made them, or through the path that sets the flag; which is not known.

To check: two players in one fireteam in any strike. One kills with the Super, the other looks at the ground there.
