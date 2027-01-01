// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! The launcher's background node: when Our servers are down, the PCs of players who play together agree on one that runs the servers.
//! `docs/players-pcs-take-over.md` has the design. The launcher reads the plan on stdout and carries it out with `host` and `join`.
//!
//! While Our servers are up nobody is connected to: the website is told this PC's address, and says who the friends are.

use crate::{hex, unhex, write_private};
use anyhow::{ensure, Context, Result};
use iroh::endpoint::Connection;
use iroh::{Endpoint, EndpointId, SecretKey};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tokio::io::{AsyncBufReadExt, BufReader};

pub const ALPN: &[u8] = b"project-tiger/peers/1";
const WORD_MOST: usize = 1024;
const PEERS_MOST: usize = 40;
/// Our servers answer nothing this many times in a row before they count as down, and answer this often before they count as back.
const TRIES: i32 = 4;
/// An announced update may take this long before it counts as an outage.
const UPDATE_S: u64 = 600;

/// Somebody this player plays with, as the website says.
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Peer {
    pub node: String,
    /// 0 a friend, 1 in the same clan
    pub rank: u8,
}

/// What two nodes tell each other.
#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Word {
    pub release: String,
    /// Our servers answer this PC
    pub up: bool,
    /// They are down for this PC, and its player is playing
    pub down: bool,
    /// How well this PC would host; 0: it can't
    pub score: u32,
    /// Who should host
    pub vote: String,
    /// This PC hosts, or is starting to
    pub host: bool,
    /// What the others join with, once its servers run
    pub code: String,
    pub players: u64,
}

#[derive(Clone, PartialEq, Eq, Debug)]
pub enum Plan {
    /// Our servers
    Home,
    Wait,
    Host,
    Join(String),
}

pub struct Seen {
    pub id: String,
    pub rank: u8,
    pub word: Word,
}

/// Who should host as this PC sees it, and what it does now. `settled`: the others it sees have been the same ones for a while.
/// Two PCs that see each other never both begin: each needs the other's vote, and both order by the same (score, then id).
pub fn decide(me: &str, mine: &Word, seen: &[Seen], settled: bool) -> (String, Plan) {
    let key = |id: &str, w: &Word| (std::cmp::Reverse(w.score), id.to_string());
    let with: Vec<&Seen> = seen
        .iter()
        .filter(|s| s.word.down && s.word.release == mine.release)
        .collect();
    let host = with
        .iter()
        .filter(|s| s.word.host)
        .min_by_key(|s| (s.rank, key(&s.id, &s.word)));
    match host {
        // two after all (they couldn't see each other): the lesser goes, unless somebody already plays there
        Some(h) if !mine.host || (mine.players <= 1 && key(&h.id, &h.word) < key(me, mine)) => {
            let plan = if h.word.code.is_empty() {
                Plan::Wait
            } else {
                Plan::Join(h.word.code.clone())
            };
            return (h.id.clone(), plan);
        }
        _ if mine.host => return (me.into(), Plan::Host),
        _ => {}
    }
    // who waits for a host this PC can't see is not waited for
    let ours = |id: &str| id.is_empty() || id == me || with.iter().any(|s| s.id == id);
    let group: Vec<&&Seen> = with.iter().filter(|s| ours(&s.word.vote)).collect();
    let best = group
        .iter()
        .map(|s| key(&s.id, &s.word))
        .chain([key(me, mine)])
        .filter(|k| k.0 .0 > 0)
        .min();
    let Some((_, best)) = best else {
        return (String::new(), Plan::Wait);
    };
    let all = group.iter().all(|s| s.word.vote == best);
    let plan = if best == me && all && settled {
        Plan::Host
    } else {
        Plan::Wait
    };
    (best, plan)
}

pub struct Config {
    /// The website's `/api/peers`
    pub api: String,
    /// The tester key
    pub key: String,
    pub release: String,
    pub score: u32,
    /// Holds peers.json (who was there last), guardian.json (the player's copy of their own)
    pub dir: PathBuf,
    /// `d1-link host`'s open.json: there while this PC hosts
    pub open_file: PathBuf,
    /// Seconds between two looks
    pub pace: u64,
    pub say: fn(&str),
}

#[derive(Deserialize)]
struct Site {
    relay_url: String,
    /// The announced update's start, unix seconds
    #[serde(default)]
    update: u64,
    peers: Vec<Peer>,
}

#[derive(Default)]
struct State {
    word: Word,
    peers: Vec<Peer>,
    seen: HashMap<String, (Word, Instant)>,
}

pub struct Node {
    cfg: Config,
    node: SecretKey,
    /// Open once there is somebody to talk to, or Our servers are down
    ep: OnceLock<Endpoint>,
    me: String,
    state: Mutex<State>,
    links: tokio::sync::Mutex<HashMap<String, Connection>>,
    http: reqwest::Client,
}

fn unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs())
}

fn usable(mut peers: Vec<Peer>, me: &str) -> Vec<Peer> {
    peers.retain(|p| p.node != me && node_id(&p.node).is_some());
    peers.truncate(PEERS_MOST);
    peers
}
fn node_id(s: &str) -> Option<EndpointId> {
    EndpointId::from_bytes(&unhex(s)?.try_into().ok()?).ok()
}

impl Node {
    pub fn new(cfg: Config, node: SecretKey) -> Result<Arc<Self>> {
        #[allow(deprecated)] // as d1-relay: the workspace has one TLS provider
        let tls = rustls::ClientConfig::builder_with_provider(Arc::new(
            rustls::crypto::ring::default_provider(),
        ))
        .with_safe_default_protocol_versions()?
        .with_root_certificates(rustls::RootCertStore::from_iter(
            webpki_roots::TLS_SERVER_ROOTS.iter().cloned(),
        ))
        .with_no_client_auth();
        let http = reqwest::Client::builder()
            .tls_backend_preconfigured(tls)
            .timeout(Duration::from_secs(15))
            .build()?;
        let me = hex(node.public().as_bytes());
        let peers = std::fs::read(cfg.dir.join("peers.json"))
            .ok()
            .and_then(|b| serde_json::from_slice(&b).ok())
            .unwrap_or_default();
        let word = Word {
            release: cfg.release.clone(),
            score: cfg.score,
            ..Default::default()
        };
        let state = Mutex::new(State {
            word,
            peers: usable(peers, &me),
            ..Default::default()
        });
        Ok(Arc::new(Node {
            cfg,
            node,
            ep: OnceLock::new(),
            me,
            state,
            links: Default::default(),
            http,
        }))
    }

    /// An answer, or a question of somebody we know: both say what the other is doing.
    fn heard(&self, id: &str, word: Word) {
        self.state
            .lock()
            .unwrap()
            .seen
            .insert(id.into(), (word, Instant::now()));
    }
    fn knows(&self, id: &str) -> bool {
        self.state
            .lock()
            .unwrap()
            .peers
            .iter()
            .any(|p| p.node == id)
    }
    fn word(&self) -> Vec<u8> {
        serde_json::to_vec(&self.state.lock().unwrap().word).unwrap_or_default()
    }

    /// Friends ask; nobody else gets a word.
    async fn answer(self: Arc<Self>) {
        while let Some(incoming) = self.ep.get().expect("open").accept().await {
            let node = self.clone();
            tokio::spawn(async move {
                let c = tokio::time::timeout(Duration::from_secs(10), incoming)
                    .await
                    .ok()?
                    .ok()?;
                let id = hex(c.remote_id().as_bytes());
                while node.knows(&id) {
                    let (mut send, mut recv) = c.accept_bi().await.ok()?;
                    let word =
                        serde_json::from_slice(&recv.read_to_end(WORD_MOST).await.ok()?).ok()?;
                    node.heard(&id, word);
                    send.write_all(&node.word()).await.ok()?;
                    send.finish().ok()?;
                }
                c.close(1u8.into(), b"");
                Some(())
            });
        }
    }

    async fn ask(&self, peer: &str) -> Result<()> {
        let old = self.links.lock().await.get(peer).cloned();
        let c = match old.filter(|c| c.close_reason().is_none()) {
            Some(c) => c,
            None => {
                let c = self
                    .ep
                    .get()
                    .context("not open yet")?
                    .connect(node_id(peer).context("no node")?, ALPN)
                    .await?;
                self.links.lock().await.insert(peer.into(), c.clone());
                c
            }
        };
        let asked = async {
            let (mut send, mut recv) = c.open_bi().await?;
            send.write_all(&self.word()).await?;
            send.finish()?;
            anyhow::Ok(serde_json::from_slice(&recv.read_to_end(WORD_MOST).await?)?)
        };
        // a PC that went to sleep leaves a connection that only looks open
        let word = match tokio::time::timeout(Duration::from_secs(self.cfg.pace * 2), asked).await {
            Ok(Ok(w)) => w,
            _ => {
                self.links.lock().await.remove(peer);
                anyhow::bail!("no answer")
            }
        };
        self.heard(peer, word);
        Ok(())
    }

    async fn site(&self) -> Result<Site> {
        let body = serde_json::json!({ "node": self.me }).to_string();
        let r = self
            .http
            .post(&self.cfg.api)
            .bearer_auth(&self.cfg.key)
            .header("content-type", "application/json")
            .body(body)
            .send()
            .await?;
        ensure!(r.status().is_success(), "the website said {}", r.status());
        let mut s: Site = serde_json::from_slice(&read(r, 64 << 10).await?)?;
        s.peers = usable(s.peers, &self.me);
        Ok(s)
    }

    /// The player's own Guardian, as Our servers have it now.
    async fn copy(&self, relay: &str) -> Result<()> {
        let r = self
            .http
            .post(relay)
            .bearer_auth(&self.cfg.key)
            .body(r#"{"copy":"ours"}"#)
            .send()
            .await?;
        ensure!(r.status().is_success(), "no copy");
        let b = read(r, crate::COPY_MOST).await?;
        write_private(
            &self.cfg.dir.join("guardian.json"),
            std::str::from_utf8(&b)?,
        )
        .await
    }

    /// Until stdin ends: the launcher is gone then.
    pub async fn run(self: Arc<Self>) -> Result<()> {
        let mut stdin = BufReader::new(tokio::io::stdin()).lines();
        let pace = Duration::from_secs(self.cfg.pace);
        let mut tick = tokio::time::interval(pace);
        tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        let (mut relay, mut update) = (None::<String>, 0u64);
        let (mut site_at, mut copy_at, mut n) = (0u64, 0u64, 0u64);
        // > 0: so many answers in a row; < 0: so many tries without one
        let (mut row, mut down, mut playing) = (0i32, false, false);
        let (mut company, mut since): (Vec<String>, _) = (vec![], Instant::now());
        let mut plan = Plan::Home;
        let mut hosted = false;
        let mut said = None;
        loop {
            tokio::select! {
                line = stdin.next_line() => match line?.as_deref() {
                    None => return Ok(()),
                    Some("playing") => { playing = true; since = Instant::now(); }
                    Some("stopped") => playing = false,
                    // the servers here wouldn't start, or ended: somebody else's turn
                    Some("failed") => { let w = &mut self.state.lock().unwrap().word; (w.score, w.host) = (0, false); }
                    _ => {}
                },
                _ = tick.tick() => {
                    n += 1;
                    let now = unix();
                    if now >= site_at {
                        // the website counts the requests of an hour
                        site_at = now + 60;
                        if let Ok(s) = self.site().await {
                            write_private(&self.cfg.dir.join("peers.json"), &serde_json::to_string(&s.peers)?).await?;
                            (relay, update) = (Some(http_of(&s.relay_url)), update.max(s.update));
                            self.state.lock().unwrap().peers = s.peers;
                        }
                    }
                    if n % 4 == 1 {
                        let up = match &relay {
                            Some(r) => self.http.get(r).send().await.is_ok_and(|a| a.status().as_u16() < 500),
                            _ => false,
                        };
                        row = if up { row.max(0) + 1 } else { row.min(0) - 1 };
                        if up && now >= copy_at {
                            copy_at = now + 900;
                            let _ = self.copy(relay.as_deref().unwrap_or_default()).await;
                        }
                    }
                    let updating = now + 60 >= update && now < update + UPDATE_S;
                    if row >= TRIES || (row > 0 && !down) { down = false } else if row <= -TRIES && !updating && !down { down = true; since = Instant::now() }
                }
            }
            let open: Option<serde_json::Value> = std::fs::read(&self.cfg.open_file)
                .ok()
                .and_then(|b| serde_json::from_slice(&b).ok());
            let ask: Vec<String> = {
                let mut s = self.state.lock().unwrap();
                s.word.up = row > 0 && !down;
                s.word.down = down && playing;
                s.word.code = open
                    .as_ref()
                    .filter(|_| s.word.host)
                    .and_then(|o| o["code"].as_str())
                    .unwrap_or_default()
                    .into();
                s.word.players = open
                    .as_ref()
                    .and_then(|o| o["players"].as_u64())
                    .unwrap_or(0);
                // its servers ran and are gone: another's turn
                if hosted && s.word.host && open.is_none() {
                    (s.word.host, s.word.score) = (false, 0);
                }
                hosted = s.word.host && open.is_some();
                if s.word.down || s.word.host {
                    s.peers.iter().map(|p| p.node.clone()).collect()
                } else {
                    vec![]
                }
            };
            if ask.is_empty() {
                self.links.lock().await.clear();
            }
            for peer in ask {
                let node = self.clone();
                tokio::spawn(async move {
                    let _ = tokio::time::timeout(Duration::from_secs(15), node.ask(&peer)).await;
                });
            }
            if self.ep.get().is_none() && (down || !self.state.lock().unwrap().peers.is_empty()) {
                if let Ok(ep) = crate::endpoint(self.node.clone(), ALPN).await {
                    let _ = self.ep.set(ep);
                    tokio::spawn(self.clone().answer());
                }
            }
            let online = match self.ep.get() {
                Some(ep) => tokio::time::timeout(Duration::from_millis(50), ep.online())
                    .await
                    .is_ok(),
                None => false,
            };
            let mut ours_down = down;
            let next = {
                let mut s = self.state.lock().unwrap();
                s.seen.retain(|_, (_, at)| at.elapsed() < pace * 5);
                let seen: Vec<Seen> = s
                    .peers
                    .iter()
                    .filter_map(|p| {
                        Some(Seen {
                            id: p.node.clone(),
                            rank: p.rank,
                            word: s.seen.get(&p.node)?.0.clone(),
                        })
                    })
                    .collect();
                let mut ids: Vec<String> = seen
                    .iter()
                    .filter(|s| s.word.down)
                    .map(|s| s.id.clone())
                    .collect();
                ids.sort();
                if ids != company {
                    (company, since) = (ids, Instant::now());
                }
                // somebody still reaches Our servers: then it is this PC's own way there that is broken
                let only_me = seen.iter().any(|s| s.word.up);
                ours_down &= !only_me;
                if s.word.host && s.word.players > 1 {
                    Plan::Host // the others go home first
                } else if !s.word.down || (only_me && !s.word.host) {
                    (s.word.vote, s.word.host, s.word.score) =
                        (String::new(), false, self.cfg.score);
                    Plan::Home
                } else {
                    let settled =
                        since.elapsed() >= pace * if company.is_empty() { 9 } else { 3 } && online;
                    let (vote, plan) = decide(&self.me, &s.word, &seen, settled);
                    s.word.vote = vote;
                    s.word.host = plan == Plan::Host;
                    plan
                }
            };
            if said != Some(ours_down) {
                (self.cfg.say)(if ours_down { "ours down" } else { "ours up" });
                said = Some(ours_down);
            }
            if next != plan {
                (self.cfg.say)(&match &next {
                    Plan::Home => "plan home".into(),
                    Plan::Wait => "plan wait".into(),
                    Plan::Host => "plan host".into(),
                    Plan::Join(code) => format!("plan join {code}"),
                });
                plan = next;
            }
        }
    }
}

fn http_of(relay: &str) -> String {
    relay.replacen("ws", "http", 1)
}

async fn read(mut r: reqwest::Response, most: usize) -> Result<Vec<u8>> {
    let mut b = vec![];
    while let Some(c) = r.chunk().await? {
        ensure!(b.len() + c.len() <= most, "too much");
        b.extend_from_slice(&c);
    }
    Ok(b)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every PC tells every PC it sees its word, round after round; who hosts in the end.
    fn play(
        scores: &[u32],
        sees: impl Fn(usize, usize) -> bool,
        gone: &[usize],
    ) -> (Vec<usize>, Vec<Word>) {
        let id = |i: usize| format!("{i:02}");
        let mut words: Vec<Word> = scores
            .iter()
            .map(|s| Word {
                release: "1".into(),
                down: true,
                score: *s,
                ..Default::default()
            })
            .collect();
        for round in 0..12 {
            for i in (0..scores.len()).filter(|i| !gone.contains(i)) {
                let seen: Vec<Seen> = (0..scores.len())
                    .filter(|j| *j != i && !gone.contains(j) && sees(i, *j))
                    .map(|j| Seen {
                        id: id(j),
                        rank: 0,
                        word: words[j].clone(),
                    })
                    .collect();
                let (vote, plan) = decide(&id(i), &words[i], &seen, round > 2);
                (words[i].vote, words[i].host) = (vote, plan == Plan::Host);
                let hosts: Vec<usize> = (0..scores.len()).filter(|j| words[*j].host).collect();
                assert!(
                    hosts
                        .iter()
                        .all(|a| hosts.iter().all(|b| a == b || !sees(*a, *b))),
                    "two at once: {hosts:?}"
                );
            }
        }
        (
            (0..scores.len()).filter(|i| words[*i].host).collect(),
            words,
        )
    }

    #[test]
    fn one_of_those_who_see_each_other_hosts() {
        let all = |_: usize, _: usize| true;
        assert_eq!(
            play(&[16, 32, 32], all, &[]).0,
            [1],
            "the best, and of two equals the first id"
        );
        assert_eq!(
            play(&[16, 32, 32], all, &[1]).0,
            [2],
            "the next one when it is gone"
        );
        assert_eq!(play(&[0, 0], all, &[]).0, [0usize; 0], "nobody can");
        assert_eq!(play(&[0, 8], all, &[]).0, [1]);
        assert_eq!(play(&[8], all, &[]).0, [0], "alone");
        // a friend of a friend: 0-1-2, where 0 and 2 don't know each other
        let (hosts, words) = play(&[32, 8, 16], |a, b| a.abs_diff(b) == 1, &[]);
        assert_eq!((hosts, words[1].vote.as_str()), (vec![0, 2], "00"));
    }

    #[test]
    fn versions_stay_apart_and_a_full_second_host_stays() {
        let w = |release: &str, host, code: &str| Word {
            release: release.into(),
            down: true,
            score: 9,
            host,
            code: code.into(),
            ..Default::default()
        };
        let seen = |word| {
            [Seen {
                id: "a".into(),
                rank: 0,
                word,
            }]
        };
        assert_eq!(
            decide("b", &w("2", false, ""), &seen(w("1", true, "x")), true).1,
            Plan::Host
        );
        assert_eq!(
            decide("b", &w("1", false, ""), &seen(w("1", true, "x")), true).1,
            Plan::Join("x".into())
        );
        assert_eq!(
            decide("b", &w("1", false, ""), &seen(w("1", true, "")), true).1,
            Plan::Wait
        );
        let mut mine = w("1", true, "y");
        assert_eq!(
            decide("b", &mine, &seen(w("1", true, "x")), true).1,
            Plan::Join("x".into())
        );
        mine.players = 2;
        assert_eq!(
            decide("b", &mine, &seen(w("1", true, "x")), true).1,
            Plan::Host
        );
    }
}
