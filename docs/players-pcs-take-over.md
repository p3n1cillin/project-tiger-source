# Players' PCs take over when our servers are down

Off unless `D1_LAUNCHER_TAKEOVER=1`, until it was seen with the game. The switch "Connect straight to other players" (`D1_LAUNCHER_DIRECT=0`) also turns it off.

**What happens.** Every launcher runs `d1-link peers` in the background: a node with a lasting key of its own (`node.txt`). Each minute it gives the website its public key and gets those of the player's friends and of their clan (only a clan by invitation: an open one is anybody); it keeps them on disk, so it also works with the website down. While our servers answer, it connects to nobody. Every quarter of an hour it fetches a copy of the player's own Guardian.

**Down** means: four tries in a row without an answer, 20 seconds apart, and not within 10 minutes of an announced update. If one of the friends still reaches our servers, it is this PC's own connection, and nothing happens. Otherwise the PCs of those playing ask each other every 5 seconds. Each votes for the best host it sees of its own version (memory, and ready to run the servers; then the lower key), and one hosts only with the vote of all it sees. Two PCs that see each other order alike, so never both begin. Two groups that can't see each other may each have a host; when they meet, one that nobody joined gives way. A host that is gone is replaced the same way after about 25 seconds.

The winner starts its bundled servers as "Play with friends" does, and hands the others the join code over the encrypted connection between friends; nobody types one. It ends with the hosting. Back: four answers in a row, then each PC returns at its next orbit, and the host last.

**Facts from the code**
- The game can't move while it runs: its player number (`D1_NET_SELF`) and name are given to it at its start, and another host numbers the players anew. So the launcher closes and starts it, without a question: one line of status text says what is going on.
- A host's relay server reaches nothing but the game servers' ports on that PC (`d1-relay/src/ports.rs`), and `d1-link` nothing but that relay server. Nobody gets in without a friend's node asking first and this hosting's secret.
- A Guardian's copy is the responder's own record (`POST /relay/v1`, `{"copy":"ours"}`, with the player's own key). The host takes at most 16 MB of JSON, chooses folder and file name itself, files it under the connected PC's key, and its servers start that player from it (`D1_STORE_IMPORT`). Each take-over starts from the copies anew.
- **What is earned on a player's PC is not written back to our servers**: a player controls that PC. The copy keeps the record's `revision` and account, so a later version could compare and decide.

**Proven**: `take-over-test.py` in the crate, with real `d1-link` processes over the internet: servers and website killed, one of three hosts and the others arrive with their Guardians; host killed, the next one takes over; servers back, all return.

**Open**
- Never seen with the game: signing in on the host, how long a host's first start takes, whether everybody's Guardian looks right.
- The fireteam itself isn't known to the website; friends and clan stand in for it.
- macOS can't host or join yet. A PC whose game files aren't ready for its own servers doesn't host.
- Players see each other's internet address; the hint under the switch in Settings says so.
- Whether Windows' firewall asks about `d1-link.exe`: it listens on any free port, never a fixed one; not seen on a Windows PC yet.
