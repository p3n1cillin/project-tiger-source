# Players' PCs take over when Our servers are down

Part of normal play on Our servers: nothing to choose, no code, no second start. The game only ever talks to ports of its own PC, which
`d1-relay client` holds open. When Our servers are gone, the clients agree on the strongest PC, that one starts the game servers, and every
client connects there instead. The game sees a lost connection and signs in again. It is never started again, and everybody keeps their
player number, name, account ids and Guardian.

Not seen with the real game yet. Until then the switch is on our side (`D1R_TAKEOVER_FILE`, `ps4/hosting/README.md`): without that file
clients are told of nobody, and nobody takes over. A player's own switch is the one for direct connections (`D1_LAUNCHER_DIRECT=0`).

## How it works (`ps4/d1-server/crates/d1-relay/src/takeover.rs`)

- **Ready all the time.** While Our servers are up, the relay server tells the clients of the shared set who plays there (player number, key
  of their client, name, account ids, score), and gives each client a copy of its own player's Guardian, at most once a minute and only when it
  changed. Every player keeps an encrypted connection (iroh) to the two strongest PCs, and those two to everybody. Where no direct path
  exists, iroh's relays carry it, so nobody falls out. While nobody else plays, nothing is opened.
- **The score.** Free memory in GB (32 at most) times ten, plus what the PC hashes in 50 ms on all its cores (100 at most). A quarter of it on
  battery. 0, never a host: under 6 GB free, no game servers in the install, or a Mac. Measured once, when the client starts. The key breaks ties.
  The server passes the scores on, so everybody has the same order before an outage. Upload and round trip are not in it.
- **Gone** means four failed tries in a row over at least 8 seconds, and not before the time an announced update is over. Who still
  reaches Our servers says so to the others, and then nobody takes over.
- **One host.** Each PC votes for the best it sees; one hosts only with the votes of all it sees, after they stayed the same for 6 seconds
  (18 when it sees nobody). Two groups that can't see each other can each have a host; when they meet, the lesser one ends, unless somebody
  else plays on it. When the host goes, the same vote picks the next.
- **In again by itself.** The game shows its error box and then the title. d1native makes the two presses itself (`native/src/d1again.c`), only
  after a lost connection and only once the relay client has somewhere to go (its file `moved`). In the emulator the player presses.
- **Back.** Three good tries in a row, then each client connects to Our servers first and leaves the host only after they said yes, and only
  in orbit or the Tower. The host goes last.

## What is kept, and what is not

An outage ends the activity that runs: where enemies stand and what a match scored is in the memory of the servers that are gone. A raid
begins again at the encounter it had reached (the activity host's own checkpoints go along). A mission begins from its start, see Open. What is
earned on a player's PC is not brought back to Our servers now.

Bringing it back, designed and not built: a client sends its own player's record with the revision of the copy it came from. Only for
the key that signs in, only when our record still has that revision, only through the responder's own reader, after a backup, and only with a
switch on our side. It can't be made honest: the record comes from a PC its owner controls, so a cheater could give themselves any item, level or
currency the reader takes. Limits would be needed first (what can be earned in the time the outage took), or only experience and quest steps.

The game shows one line while it plays on a player's PC, which says so; the launchers hand it on within a minute.

## Who could do what

- The tester key and the install id never go to another player's PC; the connection's own key says who it is. None of our keys are on players' PCs:
  a host makes a certificate for the day, as This PC does.
- A host lets in only the players Our servers named, and only to the ports of the relay's list, on its own loopback. A joiner's Guardian must be
  JSON of 16 MB at most with their own account id, and never replaces one they played on already.
- Hosts can cheat with what happens on their servers, and the games of the others talk to those servers. They can't name new players, and the
  item manager is not taken from them.
- Players who are connected directly can see each other's internet address.

## Proven

`ps4/d1-server/crates/d1-relay/take-over-test.py`, real `d1-relay` programs over the internet: three players with a running game; Our servers are
killed; the strongest hosts and the others arrive with their numbers, ids and Guardians; that PC is killed, the next one takes over; Our servers
come back and everybody returns. No game and no client is started again. In the lab the real game (native) signed in to servers that were killed and
started again under it: two presses, 25 seconds, the same Guardian.

## Open

**Back into a mission at its step.** The activity host can start one at a later phase (`D1_AH_SCRIPTS_START_PHASE`, a lab switch), but the region to
join in is known only for activities with `regions=` in `ps4/fixtures/56578/scripts/activities.txt`, and no row there has it. Nor can the server send a
Guardian from orbit into a mission: `handoff` only writes down the next one, and the game goes there by itself only when the one before is complete.

The whole thing with the real game; how long a host's servers take the first time; the memory limit is a guess; the Windows firewall
with `d1-relay.exe`.
