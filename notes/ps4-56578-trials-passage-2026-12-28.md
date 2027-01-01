# PS4 56578: the Trials Passage (28 December 2026)

Read from the content, offline; [`investment/trials.rs`](../ps4/d1-server/crates/d1-responder/src/investment/trials.rs) keeps the card.

- **To be let in** a player needs what both playlists (104, 350) ask for: `flag 2815 and value 57 < 3`, beside flags the default list has. Neither is
  the server's to send: the **Trials Passage** (item 4867, hash 491180618, tag `0x80A63BEB`) sets the flag while it is held and brings six
  counters, which the client reads as values 58, 59, 57, 54, 55, 56. A fireteam of three is the playlist's own rule.
- **The counters** stand in the element where a bounty has its objectives. Brother Vance (vendor 35, tag `0x80A66200`) says which is which. His sales of
  cards are in three hidden categories that only a greeting opens (list at `+0x38`): category 18 with `value 59 >= 9`, 17 with `value 57 >= 3`, 16 with
  no card. So the second counts wins and the third losses. The other four are open.
- **He sells one** for 500 Glimmer (sale 31, category 16; 32 and 33 take the finished card as well). The sale asks for flag 6831, the greeting for 397 too.
  Nothing but his own lists reads the two. 397 is the weekend in the calendar until 27 September 2016, 6831 is in no calendar: the original's
  servers must have sent them. Ours send both on the weekend, with the map's flag (`D1_TRIALS_WEEKENDS`).
- **The perks** are the card's talent grid (4037879877), paid in Passage Coins, "only before your first match": Mercy forgives the first loss,
  Favor starts with a win, Boldness counts a won first match twice.
- **The Lighthouse** (162, 551, 554) asks for flag 3914, which a card with nine wins and no loss now sets. A forgiven loss counts as none; that this is
  so for the Lighthouse too is our reading of the perk's text. Its year-one entry (40) asks for 2601 and 2969.
- **A finished card stays item 4867.** Vance's sales 32 and 33 take 4867 itself, by its counters. "Completed Trials Passage" (item 3215, hash 1041543519) is
  the first year's: only sale 29, for the first year's card 3214, takes it.
- **The game's own messages** (`0x80A5FFF1`; an expression each): "Trial Complete" with `value 57 >= 3`; the same with `value 59 >= 9` and `value 57 > 0`; "Flawless
  Victory" with `value 59 >= 9` and flag 3914. They read the counters as wins (59) and losses (57) too.
- **Not done**: the rewards at five, seven and nine wins; that Vance refuses what his conditions refuse (#2055; an unfinished card he does refuse, `trials::sell`); a card's end with the week; the cards of the
  first year (3214, 3215).

## Weekends, card sales and rewards (31 December 2026)

Ported from contributor **T**'s patch. Offline here: unit tests only, no native run of this port.

- Off on Our servers: `D1_TRIALS_WEEKENDS` and the `D1_TRIALS_*` and chest settings are set for This PC only (`tools/launcher/session-base.env`).
- Every rate, amount and pool of the match bonus, the chest and the Trials bounties' gear is a guess or T's choice; the original's are not known.
- A match that had server bots in it goes on no card (#2497 fills a hosted match after 60 s).
- Not taken: counting bounties while the match runs (a player who leaves keeps only their own kills), a revive with two teammates alive, and the weekly
  end of the Lighthouse's flag (3914 stays for good, as before).

