// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Game-to-game UDP straight from PC to PC, without the relay server in between. The server tells the players of a shared set
//! each other's public keys (WAYS frames); the first datagram for a player opens an encrypted QUIC connection to them (iroh), and
//! while that has a direct path the datagrams go there too. They always go through the relay server as well: whichever copy is there
//! first goes to the game ([`Direct::first`]), so the quicker way wins for each, one lost on the direct path still comes, and a
//! path that opens or breaks is not noticed. A PC that no direct path reaches loses nothing.
//!
//! Only keys the server named are let in, each only as the player it belongs to, and only while this PC's own game has something
//! for that player: nobody learns a PC's address by being in the same set. The key is new with every start of the client, and
//! nothing is opened on the network before the server has named somebody else.

use crate::frame::Ways;
use crate::peer::{PeerSockets, PEER_PORTS};
use iroh::endpoint::{presets, Connection, VarInt};
use iroh::{Endpoint, EndpointId, SecretKey};
use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

const ALPN: &[u8] = b"project-tiger/peer/2"; // 1: did not know a copy;
/// How long a player no connection came about with is left alone.
/// How long a copy is waited for.
const COPY_IN: Duration = Duration::from_secs(10);
const TRY_AGAIN: Duration = Duration::from_secs(5);
/// How long after the game's last datagram for a player that player may open a connection.
const WANTED: Duration = Duration::from_secs(60);
const OPEN_IN: Duration = Duration::from_secs(20);

#[derive(Clone, Copy, PartialEq)]
pub enum Way {
    Direct,
    Relay,
}

/// One datagram's copies. A game may send the same bytes twice: the second of one way is then new.
struct Seen {
    at: Instant,
    came: [u16; 2],
}

/// What came from a player since the last [`Direct::links`].
#[derive(Default, Clone, Copy)]
struct Got {
    all: u32,
    /// Of those, how many the direct path brought, and how many it brought first.
    direct: u32,
    first: u32,
}

/// For the server's log: player, the direct path's round trip in ms (none without one), and [`Got`].
#[derive(serde::Serialize, serde::Deserialize, Clone, Copy, Debug, PartialEq)]
pub struct LinkWord(pub u8, pub Option<u32>, pub u32, pub u32, pub u32);

struct Link {
    c: Connection,
    /// Whether it ever had a direct path, said once.
    said: bool,
}

#[derive(Default)]
struct State {
    /// The players of the set and their keys, as the server names them now.
    ways: HashMap<u8, EndpointId>,
    links: HashMap<u8, Link>,
    tried: HashMap<u8, Instant>,
    /// When the game last had something for a player who isn't connected.
    wanted: HashMap<u8, Instant>,
    socks: Option<Arc<PeerSockets>>,
    seen: HashMap<u64, Seen>,
    got: HashMap<u8, Got>,
    swept: Option<Instant>,
}

pub struct Direct {
    key: SecretKey,
    ep: OnceLock<Endpoint>,
    binding: AtomicBool,
    state: Mutex<State>,
    say: Box<dyn Fn(u8, bool) + Send + Sync>,
}

fn direct(c: &Connection) -> bool {
    c.paths().iter().any(|p| p.is_selected() && p.is_ip())
}

impl Direct {
    /// `say(player, direct)`: a player is reached directly, or no longer.
    pub fn new(say: impl Fn(u8, bool) + Send + Sync + 'static) -> Arc<Self> {
        let key = SecretKey::generate();
        Arc::new(Direct { key, ep: OnceLock::new(), binding: false.into(), state: Default::default(), say: Box::new(say) })
    }

    async fn bind(self: Arc<Self>, b: iroh::endpoint::Builder) {
        // `b` asks for any free port: on Windows a fixed one would bring up the firewall's question
        let ep = match b.secret_key(self.key.clone()).alpns(vec![ALPN.to_vec()]).bind().await {
            Ok(ep) => ep,
            Err(e) => return tracing::warn!("no direct connections between players: {e}"),
        };
        let _ = self.ep.set(ep.clone());
        let weak = Arc::downgrade(&self);
        drop(self);
        tokio::spawn(async move {
            while let Some(incoming) = ep.accept().await {
                let Some(d) = weak.upgrade() else { return };
                tokio::spawn(async move {
                    let Ok(Ok(c)) = tokio::time::timeout(OPEN_IN, async { incoming.await }).await else { return };
                    let n = {
                        let s = d.state.lock().unwrap();
                        let n = s.ways.iter().find(|(_, id)| **id == c.remote_id()).map(|(n, _)| *n);
                        n.filter(|n| s.wanted.get(n).is_some_and(|t| t.elapsed() < WANTED))
                    };
                    match n {
                        Some(n) => d.add(n, c),
                        None => c.close(VarInt::from_u32(1), b"not expected"),
                    }
                });
            }
        });
    }

    /// This client's public key, for the handshake.
    pub fn key(&self) -> String {
        self.key.public().to_string()
    }

    pub fn sockets(&self, socks: Option<Arc<PeerSockets>>) {
        self.state.lock().unwrap().socks = socks;
    }

    /// The set's players as the server names them. Whoever left or came back with another key loses the connection they had.
    pub fn ways(self: &Arc<Self>, ways: &Ways) {
        let mut s = self.state.lock().unwrap();
        let me = self.key.public();
        s.ways = ways.iter().filter_map(|(n, k)| Some((*n, k.parse::<EndpointId>().ok().filter(|k| *k != me)?))).collect();
        if !s.ways.is_empty() && !self.binding.swap(true, Ordering::Relaxed) {
            tokio::spawn(self.clone().bind(Endpoint::builder(presets::N0)));
        }
        let State { ways, links, tried, wanted, .. } = &mut *s;
        links.retain(|n, l| {
            let stays = ways.get(n) == Some(&l.c.remote_id());
            if !stays {
                l.c.close(VarInt::from_u32(0), b"gone");
            }
            stays
        });
        tried.retain(|n, _| ways.contains_key(n));
        wanted.retain(|n, _| ways.contains_key(n));
    }

    /// Whether a datagram that came from player `from` by `way` is for the game: false for the second copy of one it has.
    pub fn first(&self, way: Way, from: u8, sport: u16, port: u16, data: &[u8]) -> bool {
        let mut h = std::hash::DefaultHasher::new();
        (from, sport, port, data).hash(&mut h);
        let (mut s, now) = (self.state.lock().unwrap(), Instant::now());
        if s.swept.is_none_or(|t| now - t > COPY_IN) {
            s.swept = Some(now);
            s.seen.retain(|_, e| now - e.at <= COPY_IN);
        }
        let e = s.seen.entry(h.finish()).or_insert(Seen { at: now, came: [0; 2] });
        if now - e.at > COPY_IN {
            e.came = [0; 2];
        }
        e.at = now;
        let other = e.came[1 - way as usize];
        e.came[way as usize] += 1;
        let new = e.came[way as usize] > other;
        let linked = s.links.get(&from).is_some_and(|l| direct(&l.c));
        let g = s.got.entry(from).or_default();
        if linked {
            g.all += u32::from(new);
            g.direct += u32::from(way == Way::Direct);
            g.first += u32::from(new && way == Way::Direct);
        }
        new
    }

    pub fn links(&self) -> Vec<LinkWord> {
        let mut s = self.state.lock().unwrap();
        let got = std::mem::take(&mut s.got);
        got.into_iter()
            .map(|(n, g)| {
                let trip = s.links.get(&n).and_then(|l| l.c.paths().iter().find(|p| p.is_selected() && p.is_ip()).map(|p| p.rtt().as_millis() as u32));
                LinkWord(n, trip, g.all, g.direct, g.first)
            })
            .collect()
    }

    /// Sends a datagram to player `to` on the direct path. False: there is none, or it is too big for it.
    pub fn send(self: &Arc<Self>, to: u8, sport: u16, port: u16, data: &[u8]) -> bool {
        let mut s = self.state.lock().unwrap();
        let Some(l) = s.links.get(&to) else {
            self.open(&mut s, to);
            return false;
        };
        if !direct(&l.c) || l.c.max_datagram_size().is_none_or(|most| data.len() + 4 > most) {
            return false;
        }
        let mut v = Vec::with_capacity(4 + data.len());
        v.extend_from_slice(&sport.to_be_bytes());
        v.extend_from_slice(&port.to_be_bytes());
        v.extend_from_slice(data);
        l.c.send_datagram(v.into()).is_ok()
    }

    fn open(self: &Arc<Self>, s: &mut State, to: u8) {
        let Some(&id) = s.ways.get(&to) else { return };
        s.wanted.insert(to, Instant::now());
        let Some(ep) = self.ep.get().cloned() else { return };
        // both games send: the one with the smaller key opens, so that there is one connection and not two
        if self.key.public().as_bytes() > id.as_bytes() || s.tried.get(&to).is_some_and(|t| t.elapsed() < TRY_AGAIN) {
            return;
        }
        s.tried.insert(to, Instant::now());
        let d = self.clone();
        tokio::spawn(async move {
            match tokio::time::timeout(OPEN_IN, ep.connect(id, ALPN)).await {
                Ok(Ok(c)) => d.add(to, c),
                _ => tracing::info!(player = to, "no direct connection"),
            }
        });
    }

    fn add(self: Arc<Self>, n: u8, c: Connection) {
        {
            let mut s = self.state.lock().unwrap();
            if s.ways.get(&n) != Some(&c.remote_id()) {
                return c.close(VarInt::from_u32(0), b"gone");
            }
            if let Some(old) = s.links.insert(n, Link { c: c.clone(), said: false }) {
                old.c.close(VarInt::from_u32(0), b"replaced");
            }
        }
        let d = Arc::downgrade(&self);
        drop(self);
        tokio::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_secs(2));
            let mut buf;
            loop {
                buf = tokio::select! {
                    b = c.read_datagram() => match b { Ok(b) => Some(b), Err(_) => break },
                    _ = tick.tick() => None,
                };
                let Some(d) = d.upgrade() else { return c.close(VarInt::from_u32(0), b"over") };
                let mut s = d.state.lock().unwrap();
                let Some(b) = buf else {
                    let now = direct(&c);
                    if let Some(l) = s.links.get_mut(&n).filter(|l| l.c.stable_id() == c.stable_id() && l.said != now) {
                        l.said = now;
                        drop(s);
                        (d.say)(n, now);
                    }
                    continue;
                };
                let (Some(socks), true) = (s.socks.clone(), b.len() >= 4) else { continue };
                drop(s);
                let p = |i: usize| u16::from_be_bytes([b[i], b[i + 1]]);
                if PEER_PORTS.contains(&p(0)) && d.first(Way::Direct, n, p(0), p(2), &b[4..]) {
                    let _ = socks.deliver(n, p(0), p(2), &b[4..]);
                }
            }
            let Some(d) = d.upgrade() else { return };
            let mut s = d.state.lock().unwrap();
            if s.links.get(&n).is_some_and(|l| l.c.stable_id() == c.stable_id()) {
                let was = s.links.remove(&n).is_some_and(|l| l.said);
                s.tried.remove(&n); // a connection that was there is tried again at once
                drop(s);
                if was {
                    (d.say)(n, false);
                }
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::net::UdpSocket;

    /// No outside service in a test: the two learn each other's address by hand.
    async fn alone() -> Arc<Direct> {
        let d = Direct::new(|_, _| {});
        d.binding.store(true, Ordering::Relaxed);
        d.clone().bind(Endpoint::builder(presets::Minimal)).await;
        d
    }

    async fn open(from: &Direct, to: &Direct) -> Result<Connection, iroh::endpoint::ConnectError> {
        from.ep.get().unwrap().connect(to.ep.get().unwrap().addr(), ALPN).await
    }

    async fn stand_in(net: u8, me: u8, other: u8) -> (Arc<PeerSockets>, UdpSocket) {
        let game = UdpSocket::bind((std::net::Ipv4Addr::new(127, net, 0, me), 2001)).await.unwrap();
        let sock = UdpSocket::bind((std::net::Ipv4Addr::new(127, net, 0, other), 2001)).await.unwrap();
        let socks = HashMap::from([((other, 2001), Arc::new(sock))]);
        (Arc::new(PeerSockets { me, net: [127, net], socks, tasks: vec![] }), game)
    }

    #[cfg(target_os = "linux")] // every 127.x address is there
    #[tokio::test]
    async fn two_players_reach_each_other_and_a_stranger_reaches_nobody() {
        let (a, b, stranger) = (alone().await, alone().await, alone().await);
        let ((sa, ga), (sb, gb)) = (stand_in(91, 1, 2).await, stand_in(92, 2, 1).await);
        a.sockets(Some(sa));
        b.sockets(Some(sb));
        assert!(!a.send(2, 2001, 2001, b"x"), "nobody is named yet");
        let ways: Ways = vec![(1, a.key()), (2, b.key())];
        a.ways(&ways);
        b.ways(&ways);
        // the smaller key opens; `connect` here takes the whole address, as there is no lookup in a test
        let (small, n, big, m) = if a.key.public().as_bytes() < b.key.public().as_bytes() { (&a, 2, &b, 1) } else { (&b, 1, &a, 2) };
        // the other game has nothing to say yet: not let in
        let c = open(small, big).await.unwrap();
        assert!(tokio::time::timeout(Duration::from_secs(5), c.closed()).await.is_ok());
        assert!(!big.send(m, 2001, 2001, b"x"));
        small.clone().add(n, open(small, big).await.unwrap());
        for _ in 0..100 {
            if small.send(n, 2001, 2001, b"hi") && big.send(m, 2001, 2001, b"yo") {
                break;
            }
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
        let mut buf = [0u8; 64];
        for (game, from, word) in [(&ga, 2, if m == 1 { b"yo" } else { b"hi" }), (&gb, 1, if m == 1 { b"hi" } else { b"yo" })] {
            let (len, src) = tokio::time::timeout(Duration::from_secs(5), game.recv_from(&mut buf)).await.unwrap().unwrap();
            assert_eq!((&buf[..len], src.ip().to_string().ends_with(&format!(".0.{from}"))), (&word[..], true));
        }
        assert!(!small.send(n, 2001, 2001, &[0; 2000]), "too big for one datagram: the relay's");
        // not named by the server: closed, and nothing of theirs is delivered
        let c = open(&stranger, &a).await.unwrap();
        let _ = c.send_datagram(vec![7, 0xd1, 7, 0xd1, 9].into());
        assert!(tokio::time::timeout(Duration::from_secs(5), c.closed()).await.is_ok());
        // who left is not reached any more
        small.ways(&vec![]);
        assert!(!small.send(n, 2001, 2001, b"x"));
    }

    #[test]
    fn each_datagram_reaches_the_game_once_by_whichever_way_is_first() {
        let d = Direct::new(|_, _| {});
        let come = |way, data: &[u8]| d.first(way, 2, 2001, 2001, data);
        assert!(come(Way::Direct, b"a") && !come(Way::Relay, b"a"));
        assert!(come(Way::Relay, b"b") && !come(Way::Direct, b"b"));
        assert!(come(Way::Relay, b"c"), "lost on the direct path");
        // the game says the same twice: both count, whatever the order of the copies
        assert!(come(Way::Direct, b"d") && come(Way::Direct, b"d") && !come(Way::Relay, b"d") && !come(Way::Relay, b"d"));
        assert!(come(Way::Relay, b"d"));
        assert!(d.first(Way::Direct, 3, 2001, 2001, b"a"), "another player's");
    }

    /// Two hops of TCP as by the relay server against the direct path and both at once, on a link made slow and lossy:
    /// `unshare -n sh -c 'ip link set lo up; tc qdisc add dev lo root netem delay 30ms 5ms loss 2%; TEST --ignored --nocapture both_ways_beat'`.
    #[cfg(target_os = "linux")]
    #[ignore = "needs a link made slow and lossy"]
    #[tokio::test(flavor = "multi_thread")]
    async fn on_a_slow_lossy_link_both_ways_beat_either() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        const N: usize = 1200;
        let (a, b) = (alone().await, alone().await);
        let c = tokio::spawn({
            let b = b.clone();
            async move { b.ep.get().unwrap().accept().await.unwrap().await.unwrap() }
        });
        let to = open(&a, &b).await.unwrap();
        let from = c.await.unwrap();
        let (l1, l2) = (tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap(), tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap());
        let mut up = tokio::net::TcpStream::connect(l1.local_addr().unwrap()).await.unwrap();
        let mut hop_in = l1.accept().await.unwrap().0;
        let mut hop_out = tokio::net::TcpStream::connect(l2.local_addr().unwrap()).await.unwrap();
        let mut down = l2.accept().await.unwrap().0;
        for s in [&up, &hop_out] {
            s.set_nodelay(true).unwrap();
        }
        tokio::spawn(async move { tokio::io::copy(&mut hop_in, &mut hop_out).await });
        let start = Instant::now();
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
        let tx2 = tx.clone();
        tokio::spawn(async move {
            let mut m = [0u8; 200];
            while down.read_exact(&mut m).await.is_ok() {
                let _ = tx.send((Way::Relay, m.to_vec(), start.elapsed()));
            }
        });
        tokio::spawn(async move {
            while let Ok(m) = from.read_datagram().await {
                let _ = tx2.send((Way::Direct, m.to_vec(), start.elapsed()));
            }
        });
        let mut sent = vec![];
        for i in 0..N {
            let mut m = [0u8; 200];
            m[..8].copy_from_slice(&(i as u64).to_be_bytes());
            sent.push(start.elapsed());
            up.write_all(&m).await.unwrap();
            let _ = to.send_datagram(m.to_vec().into());
            tokio::time::sleep(Duration::from_millis(30)).await;
        }
        tokio::time::sleep(Duration::from_secs(3)).await;
        let mut took: [Vec<u128>; 3] = Default::default();
        while let Ok((way, m, at)) = rx.try_recv() {
            let ms = (at - sent[u64::from_be_bytes(m[..8].try_into().unwrap()) as usize]).as_millis();
            took[way as usize].push(ms);
            if b.first(way, 1, 2001, 2001, &m) {
                took[2].push(ms);
            }
        }
        for (name, t) in ["direct", "server", "both"].iter().zip(&mut took) {
            t.sort_unstable();
            println!("{name}: lost {} median {} p95 {} p99 {} max {} ms", N - t.len(), t[t.len() / 2], t[t.len() * 95 / 100], t[t.len() * 99 / 100], t[t.len() - 1]);
        }
        assert_eq!(took[2].len(), N, "each once");
        assert!(took[2][N * 95 / 100] <= took[1][N * 95 / 100]);
    }

    /// By hand: `cargo test -p d1-relay -- --ignored find_each_other`.
    #[cfg(target_os = "linux")]
    #[ignore = "asks iroh's public lookup"]
    #[tokio::test]
    async fn two_players_find_each_other_by_their_keys_alone() {
        let (a, b) = (Direct::new(|_, _| {}), Direct::new(|_, _| {}));
        let ((sa, _ga), (sb, gb)) = (stand_in(93, 1, 2).await, stand_in(94, 2, 1).await);
        a.sockets(Some(sa));
        b.sockets(Some(sb));
        let ways: Ways = vec![(1, a.key()), (2, b.key())];
        a.ways(&ways);
        b.ways(&ways);
        let start = Instant::now();
        while !(a.send(2, 2001, 2001, b"hi") & b.send(1, 2001, 2001, b"yo")) {
            assert!(start.elapsed() < Duration::from_secs(60), "no direct path");
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
        println!("direct after {:?}", start.elapsed());
        let mut buf = [0u8; 8];
        let (len, _) = tokio::time::timeout(Duration::from_secs(5), gb.recv_from(&mut buf)).await.unwrap().unwrap();
        assert_eq!(&buf[..len], b"hi");
    }
}
