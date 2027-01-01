// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Game-to-game UDP straight from PC to PC, without the relay server in between. The server tells the players of a shared set
//! each other's public keys (WAYS frames); the first datagram for a player opens an encrypted QUIC connection to them (iroh), and
//! while that has a direct path the datagrams go there. Everything else (no path yet, a datagram too big for one, a player whose
//! client is older or has this off) goes through the relay server as before, so a PC that no direct path reaches loses nothing.
//!
//! Only keys the server named are let in, each only as the player it belongs to, and only while this PC's own game has something
//! for that player: nobody learns a PC's address by being in the same set. The key is new with every start of the client, and
//! nothing is opened on the network before the server has named somebody else.

use crate::frame::Ways;
use crate::peer::{PeerSockets, PEER_PORTS};
use iroh::endpoint::{presets, Connection, VarInt};
use iroh::{Endpoint, EndpointId, SecretKey};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

const ALPN: &[u8] = b"project-tiger/peer/1";
/// How long a player no connection came about with is left alone.
const TRY_AGAIN: Duration = Duration::from_secs(5);
/// How long after the game's last datagram for a player that player may open a connection.
const WANTED: Duration = Duration::from_secs(60);
const OPEN_IN: Duration = Duration::from_secs(20);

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

    /// Sends a datagram to player `to`. False: it has to go through the relay server.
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
                if PEER_PORTS.contains(&p(0)) {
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
