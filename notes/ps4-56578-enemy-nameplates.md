# The white bar without a name is the player's own, and what names an enemy (PS4 56578)

## The white bar

A lab picture of the Iron Tomb shows a white bar without a name at the top centre, which looks like a boss's. It is at the place of the
player's own health: `lab/tower-route/health.py` has that bar at x 752 to 1184 of a 1936 x 1119 window, with a white fill, and the picture
has it at about x 760 to 1181 and the same height. It stays full and in place in all eight pictures, with no boss in view in any of them.

Inferred: it is always drawn there because the lab makes its Guardian invulnerable. The game hides the bar at full health otherwise. To
check: switch that off, take a hit, and watch the bar. Pictures of the other fights (Winter's Run, The Wretched Eye, Blighted Chalice) were
not at hand.

## What names an enemy

From the program, not tried in a game:

- The client fills an enemy's nameplate itself (`0x3c7fa0`, called for each enemy from `0x65c5c0`, drawn by `0xa69880`).
- The name is the one in the enemy's own content (`+0x114`), or the one of its spawn record (`0x3c7200`), or that of its kind (`0x3c78a6`).
- A content nameplate can have variants with a name and kind of their own, chosen by name (`0x3c8dd0`) or by the part that was hit
  (`0x3c8f20`).
- Friend, foe or neither comes from the two teams (`0x1d9ce0`: 1 friend, 0 foe, 2 neither).
- The same component takes our marker command (`0x3c89f0`: shown, kind, faction, number).

No row names a boss. The only row with a nameplate in its name, in all worlds, is `oryx.ho_oryx_nameplate` in King's Fall, and the script
uses it.
