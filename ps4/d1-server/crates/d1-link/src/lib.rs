// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//! Friends play on servers one of them runs: `host` stands in front of a `d1-relay server` on this PC, `join` opens a port on a friend's PC
//! that leads there. What goes between is one encrypted QUIC connection from PC to PC (iroh); where no direct way is found, iroh's public
//! forwarders carry it, still encrypted. Our servers take no part.
//!
//! The code the host passes on is the host's address (a public key) and a secret, both new with every hosting. A friend who has it gets a relay
//! key of their own, under the identity their PC keeps: the same friend finds the same Guardian next time.

pub mod peers;

use anyhow::{bail, ensure, Context, Result};
use iroh::endpoint::{presets, Connection, ConnectionError, RecvStream, SendStream};
use iroh::{Endpoint, EndpointAddr, EndpointId, SecretKey};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{Mutex, Semaphore};

pub const ALPN: &[u8] = b"project-tiger/link/1";
const HELLO_MOST: usize = 1024;
/// As many as a shared set has seats for, the host's own game included.
const FRIENDS_MOST: usize = 11;
/// Streams of one friend: the relay client holds one, and a second while it reconnects.
const STREAMS_MOST: usize = 4;
/// Twice this for a friend to be let in: their Guardian comes along.
const ANSWER_IN: Duration = Duration::from_secs(20);

/// A Guardian's record as Our servers hand it out is well below this.
pub const COPY_MOST: usize = 16 << 20;

pub type Secret = [u8; 16];

fn hex(b: &[u8]) -> String {
    b.iter().map(|b| format!("{b:02x}")).collect()
}
fn unhex(s: &str) -> Option<Vec<u8>> {
    if !s.is_ascii() || s.len() % 2 != 0 {
        return None;
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok())
        .collect()
}
/// 32 random bytes (iroh's own source of keys)
fn random() -> [u8; 32] {
    SecretKey::generate().to_bytes()
}
pub fn new_secret() -> Secret {
    random()[..16].try_into().unwrap()
}

pub fn code(host: EndpointId, secret: &Secret) -> String {
    format!("tiger-{}{}", hex(host.as_bytes()), hex(secret))
}
pub fn read_code(s: &str) -> Result<(EndpointId, Secret)> {
    let b = s
        .trim()
        .strip_prefix("tiger-")
        .and_then(unhex)
        .filter(|b| b.len() == 48)
        .context("that isn't a whole join code")?;
    let id = EndpointId::from_bytes(b[..32].try_into()?)
        .map_err(|_| anyhow::anyhow!("that join code has a mistake in it"))?;
    Ok((id, b[32..].try_into()?))
}

#[derive(Serialize, Deserialize)]
struct Hello {
    secret: String,
    name: String,
    release: String,
    /// After a drop: the relay key this friend's game already uses, which then stays good
    #[serde(default, skip_serializing_if = "Option::is_none")]
    key: Option<String>,
    /// A copy of this friend's own Guardian follows on a stream of its own
    #[serde(default)]
    copy: bool,
}
#[derive(Serialize, Deserialize, Default)]
struct Answer {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    key: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

pub async fn write_private(path: &Path, text: &str) -> Result<()> {
    // beside it and then in its place: the relay reads the key file while it changes
    let new = path.with_extension("new");
    let mut o = tokio::fs::OpenOptions::new();
    o.write(true).create(true).truncate(true);
    #[cfg(unix)]
    o.mode(0o600);
    let mut f = o
        .open(&new)
        .await
        .with_context(|| format!("can't write {}", new.display()))?;
    tokio::io::AsyncWriteExt::write_all(&mut f, text.as_bytes()).await?;
    f.sync_all().await?;
    drop(f);
    tokio::fs::rename(&new, path).await?;
    Ok(())
}

/// The relay's key file (`d1-relay/src/keys.rs`): only this program writes this one.
pub struct Keys {
    path: PathBuf,
    all: Mutex<serde_json::Value>,
}
fn tester(id: &[u8; 32]) -> String {
    format!("friend-{}", &hex(&Sha256::digest(id))[..16])
}
impl Keys {
    pub async fn open(path: PathBuf) -> Result<Self> {
        let all = match tokio::fs::read(&path).await {
            Ok(b) => serde_json::from_slice(&b)
                .with_context(|| format!("{} is damaged", path.display()))?,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => serde_json::json!({ "keys": [] }),
            Err(e) => return Err(e.into()),
        };
        ensure!(all["keys"].is_array(), "{} is no key file", path.display());
        Ok(Keys {
            path,
            all: Mutex::new(all),
        })
    }
    /// A new key for whoever holds `id`; the one before it ends, unless it is `had`: then that one stays. Their Guardian is filed under the
    /// id, not under the name.
    pub async fn give(&self, id: &[u8; 32], name: &str, had: Option<&str>) -> Result<String> {
        let who = hex(&Sha256::digest(id));
        let tester = tester(id);
        let key = hex(&random());
        let mut all = self.all.lock().await;
        if let Some(had) = had {
            let hash = hex(&Sha256::digest(had.as_bytes()));
            let same = |k: &serde_json::Value| {
                k["tester"] == tester.as_str() && k["key_sha256"] == hash.as_str()
            };
            if all["keys"].as_array().unwrap().iter().any(same) {
                return Ok(had.into());
            }
        }
        let mut next = all.clone();
        let list = next["keys"].as_array_mut().unwrap();
        list.retain(|k| k["tester"] != tester.as_str());
        let taken = |n: &str| {
            list.iter().any(|k| {
                k["name"]
                    .as_str()
                    .is_some_and(|k| k.eq_ignore_ascii_case(n))
            })
        };
        let base = if d1_name(name) { name } else { "Guardian" };
        let name = std::iter::once(base.to_string())
            .chain((2..100).map(|n| format!("{}{n}", &base[..base.len().min(14)])))
            .find(|n| !taken(n))
            .context("too many of that name")?;
        list.push(serde_json::json!({ "key_sha256": hex(&Sha256::digest(key.as_bytes())), "tester": tester, "account": format!("a{}", &who[..12]), "name": name, "start": "fresh" }));
        write_private(&self.path, &serde_json::to_string_pretty(&next)?).await?;
        *all = next;
        Ok(key)
    }
    /// Puts a player's copy of their own Guardian where the servers on this PC start them from (`D1_STORE_IMPORT`: name, folder), in `dir`.
    /// Folder and file name are ours, never the sender's; it goes under the identity of the one connected, whatever name they say.
    pub async fn file_copy(&self, dir: &Path, id: &[u8; 32], copy: &[u8]) -> Result<()> {
        let record: serde_json::Value =
            serde_json::from_slice(copy).context("that is no Guardian")?;
        ensure!(
            record["schema"].is_u64() && record["characters"].is_object(),
            "that is no Guardian"
        );
        let all = self.all.lock().await;
        let mine = dir.join(tester(id));
        tokio::fs::create_dir_all(&mine).await?;
        write_private(&mine.join("account-copy.json"), &record.to_string()).await?;
        let rows: String = all["keys"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|k| {
                let folder = dir.join(k["tester"].as_str()?);
                folder.is_dir().then(|| {
                    format!(
                        "{}\t{}\n",
                        k["name"].as_str().unwrap_or_default(),
                        folder.display()
                    )
                })
            })
            .collect();
        write_private(&dir.join("import.tsv"), &rows).await
    }
}
fn d1_name(n: &str) -> bool {
    (3..=16).contains(&n.len())
        && n.bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-')
}

/// This PC's lasting identity
pub async fn identity(path: &Path) -> Result<SecretKey> {
    match tokio::fs::read_to_string(path).await {
        Ok(s) => {
            let b: [u8; 32] = unhex(s.trim())
                .and_then(|b| b.try_into().ok())
                .with_context(|| format!("{} is damaged", path.display()))?;
            Ok(SecretKey::from_bytes(&b))
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
            let k = SecretKey::generate();
            write_private(path, &hex(&k.to_bytes())).await?;
            Ok(k)
        }
        Err(e) => Err(e.into()),
    }
}

pub async fn endpoint(key: SecretKey, alpn: &[u8]) -> Result<Endpoint> {
    Ok(Endpoint::builder(presets::N0)
        .secret_key(key)
        .alpns(vec![alpn.to_vec()])
        .bind()
        .await?)
}

pub struct Host {
    pub secret: Secret,
    pub release: String,
    /// Where the relay server listens: the only place a friend's streams can go
    pub relay: SocketAddr,
    pub keys: Keys,
    pub say: fn(&str),
    /// What the launcher puts in the website's list when the host wants that: the code, the version and how many play, kept current
    pub open_file: PathBuf,
    /// Where the players' copies of their own Guardians go; None: nobody's is taken
    pub copies: Option<PathBuf>,
}
impl Host {
    async fn write_open(&self, code: &str, players: usize) -> Result<()> {
        let open = serde_json::json!({ "code": code, "release": self.release, "players": players });
        write_private(&self.open_file, &open.to_string()).await
    }
}

pub async fn host(ep: Endpoint, h: Arc<Host>) -> Result<()> {
    let code = Arc::new(code(ep.id(), &h.secret));
    h.write_open(&code, 1).await?;
    (h.say)("ready");
    let friends = Arc::new(Mutex::new(0usize));
    let seats = Arc::new(Semaphore::new(FRIENDS_MOST));
    // those who haven't shown the secret yet: a stranger can't use up the seats
    let doors = Arc::new(Semaphore::new(16));
    while let Some(incoming) = ep.accept().await {
        let Ok(door) = doors.clone().try_acquire_owned() else {
            incoming.refuse();
            continue;
        };
        let (h, seats, code, friends) = (h.clone(), seats.clone(), code.clone(), friends.clone());
        tokio::spawn(async move {
            let let_in = async {
                let c = incoming.await?;
                let name = admit(&c, &h).await?;
                anyhow::Ok((c, name))
            };
            let Ok(Ok((c, (name, mut answer, key)))) =
                tokio::time::timeout(ANSWER_IN * 2, let_in).await
            else {
                return;
            };
            drop(door);
            let Ok(_seat) = seats.try_acquire_owned() else {
                let _ = say(
                    &mut answer,
                    &Answer {
                        error: Some("everybody's seats are taken".into()),
                        ..Default::default()
                    },
                )
                .await;
                let _ = tokio::time::timeout(ANSWER_IN, c.closed()).await;
                return;
            };
            if say(
                &mut answer,
                &Answer {
                    key: Some(key),
                    ..Default::default()
                },
            )
            .await
            .is_err()
            {
                return;
            }
            (h.say)(&format!("joined {name}"));
            {
                let mut n = friends.lock().await;
                *n += 1;
                let _ = h.write_open(&code, 1 + *n).await;
            }
            let streams = Arc::new(Semaphore::new(STREAMS_MOST));
            while let Ok((send, recv)) = c.accept_bi().await {
                let Ok(one) = streams.clone().try_acquire_owned() else {
                    continue;
                };
                let relay = h.relay;
                tokio::spawn(async move {
                    let _one = one;
                    if let Ok(tcp) = TcpStream::connect(relay).await {
                        carry(tcp, send, recv).await;
                    }
                });
            }
            (h.say)(&format!("left {name}"));
            let mut n = friends.lock().await;
            *n -= 1;
            let _ = h.write_open(&code, 1 + *n).await;
        });
    }
    Ok(())
}

type Admitted = (String, SendStream, String);
async fn admit(c: &Connection, h: &Host) -> Result<Admitted> {
    let (mut send, mut recv) = c.accept_bi().await?;
    let hello: Hello = serde_json::from_slice(&recv.read_to_end(HELLO_MOST).await?)?;
    // over the hashes, so how long it takes says nothing of the secret
    let no = if Sha256::digest(hello.secret.as_bytes()) != Sha256::digest(hex(&h.secret).as_bytes())
    {
        "that code is from an earlier session: ask for the new one"
    } else if hello.release != h.release {
        "you two have different versions of Project Tiger: both need the same one"
    } else {
        ""
    };
    if !no.is_empty() {
        say(
            &mut send,
            &Answer {
                error: Some(no.into()),
                ..Default::default()
            },
        )
        .await?;
        c.closed().await;
        bail!("{no}");
    }
    let key = h
        .keys
        .give(c.remote_id().as_bytes(), &hello.name, hello.key.as_deref())
        .await?;
    // before the answer: the game signs in right after it
    if let (Some(dir), true) = (&h.copies, hello.copy) {
        let copy = c.accept_uni().await?.read_to_end(COPY_MOST).await?;
        if let Err(e) = h.keys.file_copy(dir, c.remote_id().as_bytes(), &copy).await {
            (h.say)(&format!("copy refused: {e}"));
        }
    }
    let name = if d1_name(&hello.name) {
        hello.name
    } else {
        "a friend".into()
    };
    Ok((name, send, key))
}
async fn say(to: &mut SendStream, a: &Answer) -> Result<()> {
    to.write_all(&serde_json::to_vec(a)?).await?;
    to.finish()?;
    Ok(())
}
async fn carry(tcp: TcpStream, mut send: SendStream, mut recv: RecvStream) {
    let _ = tcp.set_nodelay(true);
    let (mut r, mut w) = tcp.into_split();
    // one side's end ends both: the relay's socket has no half that lives on
    tokio::select! {
        _ = tokio::io::copy(&mut r, &mut send) => {}
        _ = tokio::io::copy(&mut recv, &mut w) => {}
    }
    let _ = send.finish();
}

pub const NO_ANSWER: &str =
    "the host's PC doesn't answer: their game has probably ended, or their internet is down";

/// Connects to the host and says the relay key it gave: `had`, when this is a return after a drop.
pub async fn join(
    ep: &Endpoint,
    to: impl Into<EndpointAddr>,
    secret: &Secret,
    name: &str,
    release: &str,
    had: Option<&str>,
    copy: Option<&[u8]>,
) -> Result<(Connection, String)> {
    let go = async {
        let c = ep
            .connect(to, ALPN)
            .await
            .map_err(|_| anyhow::anyhow!(NO_ANSWER))?;
        let (mut send, mut recv) = c.open_bi().await?;
        send.write_all(&serde_json::to_vec(&Hello {
            secret: hex(secret),
            name: name.into(),
            release: release.into(),
            key: had.map(Into::into),
            copy: copy.is_some(),
        })?)
        .await?;
        send.finish()?;
        if let Some(copy) = copy {
            let mut way = c.open_uni().await?;
            // a host that refuses stops reading: its answer says why
            let _ = way.write_all(copy).await;
            let _ = way.finish();
        }
        let a: Answer = serde_json::from_slice(&recv.read_to_end(HELLO_MOST).await?)?;
        match (a.key, a.error) {
            (Some(k), _) if k.len() == 64 && unhex(&k).is_some() => Ok((c, k)),
            // printed by the launcher: words only
            (_, Some(e)) => bail!(
                "{}",
                e.chars()
                    .filter(|c| !c.is_control())
                    .take(200)
                    .collect::<String>()
            ),
            _ => bail!("the host gave no answer this version understands"),
        }
    };
    tokio::time::timeout(ANSWER_IN * 3, go)
        .await
        .unwrap_or_else(|_| bail!(NO_ANSWER))
}

/// Each connection to `local` becomes a stream to the host's relay, until the host is gone. Returns why it is.
pub async fn forward(c: &Connection, local: &TcpListener) -> Result<ConnectionError> {
    loop {
        tokio::select! {
            why = c.closed() => return Ok(why),
            tcp = local.accept() => {
                let (tcp, _) = tcp?;
                let c = c.clone();
                tokio::spawn(async move {
                    if let Ok((send, recv)) = c.open_bi().await {
                        carry(tcp, send, recv).await;
                    }
                });
            }
        }
    }
}

/// Whether the way between the two PCs is a direct one. None while there is no way yet.
pub fn direct(c: &Connection) -> Option<bool> {
    c.paths()
        .iter()
        .find(|p| p.is_selected())
        .map(|p| p.is_ip())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    // no outside service in a test
    async fn alone(key: SecretKey) -> Endpoint {
        Endpoint::builder(presets::Minimal)
            .secret_key(key)
            .alpns(vec![ALPN.to_vec()])
            .bind()
            .await
            .unwrap()
    }
    fn folder(n: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("d1-link-{n}-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn a_code_is_read_back_and_a_broken_one_refused() {
        let id = SecretKey::generate().public();
        let s = new_secret();
        let c = code(id, &s);
        assert_eq!(read_code(&format!(" {c}\n")).unwrap(), (id, s));
        for bad in [
            "",
            "tiger-",
            &c[1..],
            &c[..c.len() - 2],
            &format!("{c}00"),
            "tiger-é",
        ] {
            assert!(read_code(bad).is_err(), "{bad}");
        }
    }

    #[tokio::test]
    async fn the_same_pc_keeps_its_account_and_two_of_a_name_differ() {
        let d = folder("keys");
        let f = d.join("keys.json");
        let _ = std::fs::remove_file(&f);
        let k = Keys::open(f.clone()).await.unwrap();
        let a = k.give(&[1; 32], "Cayde", None).await.unwrap();
        let b = k.give(&[2; 32], "cayde", None).await.unwrap();
        let again = Keys::open(f.clone())
            .await
            .unwrap()
            .give(&[1; 32], "Cayde", None)
            .await
            .unwrap();
        assert!(a != b && a != again);
        let v: serde_json::Value = serde_json::from_slice(&std::fs::read(&f).unwrap()).unwrap();
        let l = v["keys"].as_array().unwrap();
        assert_eq!(l.len(), 2);
        assert_eq!(
            (l[0]["name"].as_str(), l[1]["name"].as_str()),
            (Some("cayde2"), Some("Cayde"))
        );
        assert!(
            !std::fs::read_to_string(&f).unwrap().contains(&again),
            "only the hash is kept"
        );
        // back after a drop: the key in use stays; somebody else's, or an old one, is no way to keep it
        let k = Keys::open(f.clone()).await.unwrap();
        assert_eq!(
            k.give(&[1; 32], "Cayde", Some(&again)).await.unwrap(),
            again
        );
        for not_theirs in [&b, &a] {
            assert_ne!(
                &k.give(&[1; 32], "Cayde", Some(not_theirs)).await.unwrap(),
                not_theirs
            );
        }
        // a name of several bytes a letter, or none at all
        k.give(&[3; 32], "ééééééééé", None).await.unwrap();
    }

    #[tokio::test]
    async fn a_friend_with_the_code_reaches_the_relay_and_nobody_else_does() {
        let d = folder("e2e");
        let _ = std::fs::remove_file(d.join("keys.json"));
        let relay = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let at = relay.local_addr().unwrap();
        tokio::spawn(async move {
            loop {
                let (mut s, _) = relay.accept().await.unwrap();
                tokio::spawn(async move {
                    let mut b = [0; 5];
                    s.read_exact(&mut b).await.unwrap();
                    b.reverse();
                    s.write_all(&b).await.unwrap();
                });
            }
        });
        let ep = alone(SecretKey::generate()).await;
        let to = ep.addr();
        let secret = new_secret();
        let h = Host {
            secret,
            release: "1".into(),
            relay: at,
            keys: Keys::open(d.join("keys.json")).await.unwrap(),
            say: |_| {},
            open_file: d.join("open.json"),
            copies: Some(d.join("copies")),
        };
        tokio::spawn(host(ep.clone(), Arc::new(h)));

        let friend = alone(identity(&d.join("me")).await.unwrap()).await;
        assert_eq!(identity(&d.join("me")).await.unwrap().public(), friend.id());
        let wrong = join(&friend, to.clone(), &new_secret(), "Cayde", "1", None, None)
            .await
            .unwrap_err()
            .to_string();
        assert!(wrong.contains("earlier session"), "{wrong}");
        let old = join(&friend, to.clone(), &secret, "Cayde", "2", None, None)
            .await
            .unwrap_err()
            .to_string();
        assert!(old.contains("different versions"), "{old}");
        assert!(!d.join("keys.json").exists(), "nobody refused got a key");

        let guardian = br#"{"schema":1,"characters":{}}"#;
        let _ = std::fs::remove_dir_all(d.join("copies"));
        let (c, _) = join(
            &friend,
            to.clone(),
            &secret,
            "Cayde",
            "1",
            None,
            Some(b"../x"),
        )
        .await
        .unwrap();
        drop(c);
        assert!(
            !d.join("copies").exists(),
            "what is no Guardian is not kept"
        );
        let (c, key) = join(&friend, to, &secret, "Cayde", "1", None, Some(guardian))
            .await
            .unwrap();
        let rows = std::fs::read_to_string(d.join("copies/import.tsv")).unwrap();
        let (name, folder) = rows.trim().split_once('\t').unwrap();
        assert_eq!(name, "Cayde");
        assert!(Path::new(folder).join("account-copy.json").is_file());
        assert!(std::fs::read_to_string(d.join("keys.json"))
            .unwrap()
            .contains(&hex(&Sha256::digest(key.as_bytes()))));
        let local = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let mine = local.local_addr().unwrap();
        let open = || -> serde_json::Value {
            serde_json::from_slice(&std::fs::read(d.join("open.json")).unwrap()).unwrap()
        };
        for _ in 0..50 {
            if open()["players"] == 2 {
                break;
            }
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
        assert_eq!(
            open(),
            serde_json::json!({ "code": code(ep.id(), &secret), "release": "1", "players": 2 })
        );
        let way = c.clone();
        let f = tokio::spawn(async move { forward(&way, &local).await });
        for _ in 0..6 {
            // one after another, more than may be open at once
            let mut s = TcpStream::connect(mine).await.unwrap();
            s.write_all(b"tiger").await.unwrap();
            let mut b = [0; 5];
            s.read_exact(&mut b).await.unwrap();
            assert_eq!(&b, b"regit");
        }
        assert_eq!(direct(&c), Some(true));
        ep.close().await;
        let why = tokio::time::timeout(Duration::from_secs(10), f)
            .await
            .unwrap()
            .unwrap()
            .unwrap();
        assert!(
            matches!(why, ConnectionError::ApplicationClosed(_)),
            "the host going ends it: {why}"
        );
    }
}
