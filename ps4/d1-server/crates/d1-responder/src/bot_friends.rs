// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Friends nobody plays: with `D1_BOT_FRIENDS=<file>` (and `D1_MP=1`) the lab's bots are in the roster of the one player
//! of a server on this PC, with a name, a state and an activity, and can be invited with the game's own invitation.
//!
//! Who they are, what they do and whether they come is not decided here but by the tool that writes the file
//! (`lab/crucible-bots/bodylab/friends.py`):
//!
//! ```json
//! {"run": "<of the \"started\" line>", "friends": [{"name": "Ann", "online": true, "activity": 93, "level": 40, "light": 335,
//!  "emblem": 1512}], "fireteam": ["Ann"]}
//! ```
//!
//! `activity` is an index of the activity table, none: in Orbit. The server tells the tool in `friends-asked.jsonl` beside the file, one line each:
//! `started` (a new server: the fireteam of an earlier one does not count, which is what `run` is for), `invited`, `joined` and `left` (what became
//! of `fireteam` here, with the `number` of the bot whose ids the friend has), `removed` (the game took somebody out of the session), `over`.
//! When the file is older than [`STALE`] the tool is gone, and everybody is offline.
//!
//! **They exist on this PC only.** [`refusal`] says no unless every address of this server is this machine's loopback and nothing
//! about it is a hosted set's; and with a second player they are gone before that one is answered (`PlatformSessions::set_made_up`).
//!
//! To the game a friend is what a player is (56578): an entry of `friendList`, an account (BAP 23), and that account's cards
//! (families 0, 2, 6, 7). The accounts are the fireteam bots' (`bot_ids`), from [`FIRST`] on.

use std::collections::{BTreeMap, BTreeSet};
use std::io::Write as _;
use std::net::IpAddr;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

use d1_mp::identity::{bot_ids, AccountSoid, OnlineId};
use d1_mp::Services;
use serde::Deserialize;
use tracing::{info, warn};

use crate::bot_cards::{Cards, Look};

/// The bots' numbers the friends have. The first ones are left to bots who fill a fireteam up.
const FIRST: usize = 8;
const MOST: usize = 12;
/// Our choices: how often the file is read, and when whoever writes it is taken to be gone.
const EVERY: Duration = Duration::from_millis(500);
const STALE: Duration = Duration::from_secs(120);
/// The most a fireteam has.
const FIRETEAM: usize = 6;

#[derive(Debug, Clone, PartialEq, Deserialize)]
struct Friend {
    name: String,
    #[serde(default)]
    online: bool,
    activity: Option<u16>,
    level: Option<u32>,
    light: Option<u32>,
    emblem: Option<u16>,
}

#[derive(Debug, Default, Deserialize)]
struct List {
    #[serde(default)]
    run: String,
    #[serde(default)]
    friends: Vec<Friend>,
    #[serde(default)]
    fireteam: Vec<String>,
}

#[derive(Debug, Default)]
struct Book {
    run: String,
    /// The friends by number: the first is bot [`FIRST`]. A name keeps its number, as the game keeps the account.
    names: Vec<String>,
    /// Each as the game was last told; in the fireteam with the player's own activity.
    now: BTreeMap<String, Friend>,
    fireteam: BTreeSet<String>,
    /// Taken out by the game, until the tool has them out of its list too.
    removed: BTreeSet<String>,
}

/// What a new list changes for the game.
#[derive(Debug, Default, PartialEq)]
struct News {
    /// Whose presence changed, and whether they came or went.
    presence: Vec<(String, bool)>,
    /// The accounts whose roster card is another one now.
    cards: Vec<u64>,
    joined: Vec<String>,
    left: Vec<String>,
    /// A second player is here.
    over: bool,
}

struct State {
    said: PathBuf,
    book: Mutex<Book>,
}

static STATE: OnceLock<State> = OnceLock::new();

/// Locked after the services (mp.rs), never before.
fn book<R>(f: impl FnOnce(&mut Book) -> R) -> Option<R> {
    STATE.get().map(|s| f(&mut s.book.lock().unwrap_or_else(|e| e.into_inner())))
}

/// Why there are no such friends on this server: they are for one player, on a server that only this machine can reach.
fn refusal(binds: &[IpAddr], env: &dyn Fn(&str) -> Option<String>, names: &[String]) -> Option<String> {
    let set = |k: &str| env(k).map(|v| v.trim().to_owned()).filter(|v| !v.is_empty() && v != "0");
    if let Some(ip) = binds.iter().find(|ip| !ip.is_loopback()) {
        return Some(format!("the server listens on {ip}, which others can reach"));
    }
    if binds.is_empty() {
        return Some("the server's addresses are not known".into());
    }
    let push = env("D1_SHADNET_PUSH").and_then(|a| a.trim().parse::<std::net::SocketAddr>().ok());
    if !push.is_some_and(|a| a.ip().is_loopback()) {
        return Some("D1_SHADNET_PUSH names no address of this machine".into());
    }
    // What only a hosted set has (ps4/hosting/d1-set-run): its servers listen on loopback too, behind the relay.
    let hosted = ["D1_MP_FRIENDS", "D1_STORE_IMPORT", "D1_MP_ONE_PLAYER", "D1_CHAT", "D1_CHAT_SEAT_BIND", "D1_DISCORD_STATUS_QUERY"];
    if let Some(k) = hosted.iter().find(|k| set(k).is_some()) {
        return Some(format!("{k} is set, as on a hosted server"));
    }
    names.iter().find(|n| n.starts_with("D1H_") || n.starts_with("D1R_")).map(|n| format!("{n} is set: the relay server started this"))
}

/// Read `D1_BOT_FRIENDS` once and begin. `binds`: every address this server listens on.
pub fn start(binds: &[IpAddr]) {
    let Some(file) = std::env::var_os("D1_BOT_FRIENDS").filter(|p| !p.is_empty()).map(PathBuf::from) else { return };
    if !crate::mp::enabled() {
        warn!("⛔ FRIENDS: off: D1_BOT_FRIENDS needs D1_MP=1");
        return;
    }
    let names: Vec<String> = std::env::vars_os().filter_map(|(k, _)| k.into_string().ok()).collect();
    if let Some(why) = refusal(binds, &|k| std::env::var(k).ok(), &names) {
        warn!("⛔ FRIENDS: off: {why}. Friends nobody plays are for one player on this PC's own server");
        return;
    }
    let run = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_millis().to_string();
    let said = file.with_file_name("friends-asked.jsonl");
    let _ = std::fs::remove_file(&said);
    if STATE.set(State { said, book: Mutex::new(Book { run: run.clone(), ..Book::default() }) }).is_err() {
        return;
    }
    tell_tool(serde_json::json!({ "what": "started" }));
    warn!("⭐ FRIENDS: the bots are in the roster (run {run}), as {} says", file.display());
    std::thread::spawn(move || {
        let mut was = None;
        loop {
            let list = read(&file);
            let gone = list.is_none();
            if was != Some(gone) {
                if gone {
                    warn!("      ⚠ FRIENDS: {} is missing, unreadable or older than {STALE:?}: everybody is offline", file.display());
                }
                was = Some(gone);
            }
            if tick(&list.unwrap_or_default()) {
                return;
            }
            std::thread::sleep(EVERY);
        }
    });
}

fn read(file: &Path) -> Option<List> {
    let age = std::fs::metadata(file).ok()?.modified().ok()?.elapsed().unwrap_or_default();
    (age < STALE).then_some(())?;
    serde_json::from_slice(&std::fs::read(file).ok()?).ok()
}

/// One line for the tool.
fn tell_tool(mut line: serde_json::Value) {
    let Some(state) = STATE.get() else { return };
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
    line["at"] = (now.as_millis() as u64).into();
    if line.get("run").is_none() {
        line["run"] = state.book.lock().unwrap_or_else(|e| e.into_inner()).run.clone().into();
    }
    let written = std::fs::OpenOptions::new().create(true).append(true).open(&state.said).and_then(|mut f| f.write_all(format!("{line}\n").as_bytes()));
    if let Err(e) = written {
        warn!("      ⚠ FRIENDS: {}: {e}", state.said.display());
    }
}

/// Whether the friends are over for good.
fn tick(list: &List) -> bool {
    let news = crate::mp::with(|s| {
        let me = s.sessions.players().next().and_then(OnlineId::new).map(|me| s.identity.account_for(&me).0);
        let news = book(|b| apply(s, b, list, me.and_then(crate::players::activity_of)))?;
        for (name, came_or_went) in &news.presence {
            crate::mp::tell_friends(&s.sessions, name, *came_or_went);
        }
        Some(news)
    });
    let Some(Some(news)) = news else { return true };
    news.cards.iter().for_each(|a| crate::players::card_changed_of(2, *a));
    for (names, what) in [(&news.joined, "joined"), (&news.left, "left")] {
        for name in names {
            warn!("⭐ FRIENDS: {name} {what} the fireteam");
            let number = book(|b| b.names.iter().position(|n| n == name)).flatten().map(|k| FIRST + k);
            tell_tool(serde_json::json!({ "what": what, "name": name, "number": number }));
        }
    }
    if news.over {
        warn!("⛔ FRIENDS: a second player is on this server: nobody made up is on it any more");
        tell_tool(serde_json::json!({ "what": "over" }));
    }
    news.over
}

fn is_name(name: &str) -> bool {
    (1..=OnlineId::MAX_LEN).contains(&name.len()) && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

fn account(number: usize) -> u64 {
    bot_ids(FIRST + number)[1]
}

/// Bring the server to what `list` says. `mine`: the activity the player is in.
fn apply(s: &mut Services, b: &mut Book, list: &List, mine: Option<u16>) -> News {
    let mut news = News::default();
    for f in list.friends.iter().filter(|f| is_name(&f.name)) {
        if !b.names.contains(&f.name) && b.names.len() < MOST {
            b.names.push(f.name.clone());
        }
    }
    let here = |name: &str| list.friends.iter().find(|f| f.name == name);
    let wanted: BTreeSet<String> = match list.run == b.run {
        true => list.fireteam.iter().filter(|n| b.names.contains(*n) && here(n).is_some_and(|f| f.online)).cloned().collect(),
        false => BTreeSet::new(),
    };
    b.removed.retain(|n| wanted.contains(n));

    // The state of each, and who they are: before anybody can be in a session.
    for name in &b.names {
        let online = here(name).is_some_and(|f| f.online);
        match s.sessions.set_made_up(name, online) {
            Some(true) => news.presence.push((name.clone(), true)),
            Some(false) => {}
            None => {
                s.sessions.drop_made_up();
                *b = Book { run: std::mem::take(&mut b.run), ..Book::default() };
                news.over = true;
                return news;
            }
        }
        // Before the game asks: an account it is given here would be filed in the player store.
        if let Some(id) = OnlineId::new(name) {
            let number = b.names.iter().position(|n| n == name).unwrap_or(0);
            if let Err(e) = s.identity.bind(id, AccountSoid(account(number))) {
                warn!("      ⚠ FRIENDS: {name}: {e}");
            }
        }
    }

    let me = s.sessions.players().next().map(str::to_owned);
    let party = me.and_then(|me| s.sessions.party_of(&me).map(|(p, _)| p.id.clone()));
    for name in b.names.clone() {
        let theirs = s.sessions.party_of(&name).map(|(p, _)| p.id.clone());
        let comes = party.as_ref().filter(|_| wanted.contains(&name) && !b.removed.contains(&name));
        if let Some(old) = theirs.as_ref().filter(|t| comes != Some(*t)) {
            let _ = s.sessions.leave(old, &name);
        }
        let there = match comes {
            Some(id) if theirs.as_ref() == Some(id) => true,
            Some(id) if s.sessions.session(id).is_some_and(|p| p.members.len() < FIRETEAM) => s.sessions.join(id, &name).is_ok(),
            _ => false,
        };
        if there && b.fireteam.insert(name.clone()) {
            news.joined.push(name.clone());
        } else if !there && b.fireteam.remove(&name) {
            news.left.push(name.clone());
        }
    }

    for (number, name) in b.names.iter().enumerate() {
        let Some(mut f) = here(name).cloned() else {
            if b.now.remove(name).is_some() {
                news.cards.push(account(number));
            }
            continue;
        };
        let together = b.fireteam.contains(name);
        if together {
            f.activity = mine;
        }
        let was = b.now.insert(name.clone(), f.clone());
        if was.as_ref() != Some(&f) || news.joined.contains(name) || news.left.contains(name) {
            news.cards.push(account(number));
        }
    }
    news
}

/// The friend this account is, if one is.
fn of_account(account: u64) -> Option<(usize, String, Option<Friend>, bool)> {
    let bot = crate::bot_cards::bot_of(account)?;
    book(|b| {
        let name = b.names.get(bot.checked_sub(FIRST)?)?.clone();
        Some((bot, name.clone(), b.now.get(&name).cloned(), b.fireteam.contains(&name)))
    })?
}

pub fn is_friend(account: u64) -> bool {
    of_account(account).is_some()
}

/// What a friend's roster card says besides who they are.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Doing {
    pub online: bool,
    pub activity: Option<u16>,
    /// In the player's own fireteam.
    pub together: bool,
}

pub fn doing(account: u64) -> Option<Doing> {
    let (_, _, now, together) = of_account(account)?;
    let online = now.as_ref().is_some_and(|f| f.online);
    Some(Doing { online, activity: now.and_then(|f| f.activity).filter(|_| online), together })
}

/// A friend's cards: the server's own player's, under the friend's keys, name, level, Light and emblem.
pub fn cards(account: u64) -> Option<Cards> {
    let (bot, name, now, _) = of_account(account)?;
    let look = now.map_or_else(|| Look { name: name.clone(), ..Look::default() }, |f| Look { name: name.clone(), level: f.level, light: f.light, emblem: f.emblem });
    let own = crate::players::run_as(Some(crate::players::primary()), crate::player_store::roster_cards)?;
    crate::bot_cards::cards(bot, &look, &own)
}

/// The game invited `to` into `session`. True: that is a friend, and the tool was told instead of a console.
pub fn invited(session: &str, invitation: &str, from: &str, to: &str) -> bool {
    if book(|b| b.names.iter().any(|n| n == to)) != Some(true) {
        return false;
    }
    info!("      ⭐ FRIENDS: {to} is asked by {from} (invitation {invitation})");
    tell_tool(serde_json::json!({ "what": "invited", "name": to, "from": from, "id": invitation, "session": session }));
    true
}

/// The game took `name` out of a session.
pub fn removed(name: &str) {
    let was = book(|b| {
        let was = b.fireteam.contains(name);
        if was {
            b.removed.insert(name.to_owned());
        }
        was
    });
    if was == Some(true) {
        tell_tool(serde_json::json!({ "what": "removed", "name": name }));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn none(_: &str) -> Option<String> {
        None
    }

    fn local(k: &str) -> Option<String> {
        (k == "D1_SHADNET_PUSH").then(|| "127.0.0.1:31316".into())
    }

    #[test]
    fn only_a_server_of_this_machine_for_one_player_has_them() {
        let own: Vec<IpAddr> = vec!["127.77.0.2".parse().unwrap(), "127.0.0.1".parse().unwrap()];
        assert_eq!(refusal(&own, &local, &["PATH".into()]), None);
        for other in ["0.0.0.0", "192.168.1.5", "10.77.0.2", "::"] {
            let binds = [own.clone(), vec![other.parse().unwrap()]].concat();
            assert!(refusal(&binds, &local, &[]).is_some(), "{other}");
        }
        assert!(refusal(&[], &local, &[]).is_some());
        assert!(refusal(&own, &none, &[]).is_some(), "no push address");
        assert!(refusal(&own, &|k| (k == "D1_SHADNET_PUSH").then(|| "10.0.0.4:31316".into()), &[]).is_some());
        for hosted in ["D1_MP_FRIENDS", "D1_STORE_IMPORT", "D1_MP_ONE_PLAYER", "D1_CHAT", "D1_CHAT_SEAT_BIND", "D1_DISCORD_STATUS_QUERY"] {
            let env = |k: &str| if k == hosted { Some("1".into()) } else { local(k) };
            assert!(refusal(&own, &env, &[]).is_some(), "{hosted}");
            let off = |k: &str| if k == hosted { Some("0".into()) } else { local(k) };
            assert_eq!(refusal(&own, &off, &[]), None, "{hosted}=0");
        }
        for relay in ["D1H_ENV_DIR", "D1R_TESTER"] {
            assert!(refusal(&own, &local, &[relay.into()]).is_some(), "{relay}");
        }
    }

    fn friend(name: &str, online: bool, activity: Option<u16>) -> Friend {
        Friend { name: name.into(), online, activity, level: None, light: Some(300), emblem: None }
    }

    fn list(run: &str, friends: Vec<Friend>, fireteam: &[&str]) -> List {
        List { run: run.into(), friends, fireteam: fireteam.iter().map(|n| (*n).to_owned()).collect() }
    }

    /// A server where "Me" plays, with a fireteam session.
    fn server() -> (Services, Book, String) {
        let mut s = Services::default();
        s.sessions.put_game_data("Me", br#"{"gameData":"AAEC"}"#);
        let head = b"--b\r\nContent-Description: session-data\r\n\r\n";
        let body = [&head[..], &[0u8; 0x4E], b"\r\n--b--\r\n"].concat();
        let (id, _) = s.sessions.create("Me", Some("multipart/mixed; boundary=b"), &body).unwrap();
        (s, Book { run: "7".into(), ..Book::default() }, id)
    }

    fn members(s: &Services, id: &str) -> Vec<String> {
        s.sessions.session(id).unwrap().members.clone()
    }

    #[test]
    fn a_friend_comes_on_does_something_and_goes() {
        let (mut s, mut b, _) = server();
        let news = apply(&mut s, &mut b, &list("7", vec![friend("Ann", true, Some(93)), friend("Bo", false, None)], &[]), None);
        assert_eq!(news.presence, [("Ann".to_owned(), true), ("Bo".to_owned(), true)]);
        assert_eq!(s.identity.online_id_of(AccountSoid(account(0))).unwrap().as_str(), "Ann");
        assert_eq!(s.translate_accounts(&[d1_bap::platform_identifier("Bo")])[0].1, account(1), "never the player store's");
        let again = apply(&mut s, &mut b, &list("7", vec![friend("Ann", true, Some(93)), friend("Bo", false, None)], &[]), None);
        assert_eq!(again, News::default(), "nothing new, nothing told");
        let other = apply(&mut s, &mut b, &list("7", vec![friend("Bo", false, None), friend("Ann", true, None)], &[]), None);
        assert_eq!(other, News { cards: vec![account(0)], ..News::default() }, "another activity is another card, and a name keeps its number");
        let gone = apply(&mut s, &mut b, &List::default(), None);
        assert_eq!(gone.presence, [("Ann".to_owned(), true)], "nobody writes any more: offline");
    }

    #[test]
    fn whoever_comes_along_is_in_the_players_session_until_they_leave() {
        let (mut s, mut b, id) = server();
        let both = |fireteam: &[&str], run: &str| list(run, vec![friend("Ann", true, Some(93)), friend("Bo", false, None)], fireteam);
        assert!(apply(&mut s, &mut b, &both(&["Ann"], "6"), None).joined.is_empty(), "an earlier server's fireteam");
        let news = apply(&mut s, &mut b, &both(&["Ann", "Bo", "Me"], "7"), Some(207));
        assert_eq!((news.joined, news.cards), (vec!["Ann".to_owned()], vec![account(0)]), "Bo is offline, and nobody else is a friend");
        assert_eq!(members(&s, &id), ["Me", "Ann"]);
        assert_eq!(b.now["Ann"].activity, Some(207), "where the player is");
        assert_eq!(apply(&mut s, &mut b, &both(&["Ann"], "7"), Some(207)), News::default());
        let news = apply(&mut s, &mut b, &both(&[], "7"), Some(207));
        assert_eq!((news.left, news.cards), (vec!["Ann".to_owned()], vec![account(0)]));
        assert_eq!(members(&s, &id), ["Me"]);
    }

    #[test]
    fn whoever_was_taken_out_stays_out_until_the_tool_asks_again() {
        let (mut s, mut b, id) = server();
        let l = |fireteam: &[&str]| list("7", vec![friend("Ann", true, None)], fireteam);
        apply(&mut s, &mut b, &l(&["Ann"]), None);
        s.sessions.leave(&id, "Ann").unwrap();
        b.removed.insert("Ann".into());
        assert_eq!(apply(&mut s, &mut b, &l(&["Ann"]), None).left, ["Ann"]);
        assert!(apply(&mut s, &mut b, &l(&["Ann"]), None).joined.is_empty());
        apply(&mut s, &mut b, &l(&[]), None);
        assert_eq!(apply(&mut s, &mut b, &l(&["Ann"]), None).joined, ["Ann"]);
    }

    #[test]
    fn a_fireteam_has_six_and_the_list_twelve() {
        let (mut s, mut b, id) = server();
        let names: Vec<String> = (0..20).map(|i| format!("F{i:02}")).collect();
        let all: Vec<&str> = names.iter().map(String::as_str).collect();
        apply(&mut s, &mut b, &list("7", all.iter().map(|n| friend(n, true, None)).chain([friend("not a name!", true, None)]).collect(), &all), None);
        assert_eq!(b.names.len(), MOST);
        assert_eq!(members(&s, &id).len(), FIRETEAM);
        assert!(crate::bot_cards::bot_of(account(MOST - 1)).is_some(), "each has a bot's account");
    }

    #[test]
    fn with_a_second_player_they_are_over() {
        let (mut s, mut b, id) = server();
        let l = list("7", vec![friend("Ann", true, None)], &["Ann"]);
        apply(&mut s, &mut b, &l, None);
        assert_eq!(s.sessions.friend_list("Other", "")["totalResults"], 1, "the other player sees the first one alone");
        assert!(apply(&mut s, &mut b, &l, None).over);
        assert_eq!(members(&s, &id), ["Me"]);
        assert!(b.names.is_empty() && b.now.is_empty() && b.fireteam.is_empty());
    }

    #[test]
    fn a_list_is_read_as_the_tool_writes_it() {
        let text = r#"{"version": 1, "run": "7", "friends": [{"name": "Ann", "online": true, "activity": null, "level": 40, "light": 335, "emblem": 1512}], "fireteam": ["Ann"]}"#;
        let l: List = serde_json::from_str(text).unwrap();
        assert_eq!(l.friends, [Friend { name: "Ann".into(), online: true, activity: None, level: Some(40), light: Some(335), emblem: Some(1512) }]);
        let dir = std::env::temp_dir().join(format!("d1-bot-friends-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let file = dir.join("friends.json");
        assert!(read(&file).is_none());
        std::fs::write(&file, text).unwrap();
        assert_eq!(read(&file).unwrap().fireteam, ["Ann"]);
        let old = std::time::SystemTime::now() - STALE - Duration::from_secs(5);
        std::fs::File::options().write(true).open(&file).unwrap().set_modified(old).unwrap();
        assert!(read(&file).is_none(), "whoever wrote it is gone");
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn without_the_variable_there_is_nobody() {
        assert!(!is_friend(account(0)) && doing(account(0)).is_none() && cards(account(0)).is_none());
        assert!(!invited("s", "i", "Me", "Ann"));
        removed("Ann");
    }

    /// One request of the game over the web API: the status and the body.
    fn ask(at: std::net::SocketAddr, verb: &str, path: &str, who: &str, body: &[u8]) -> (u16, serde_json::Value) {
        use std::io::Read as _;
        let mut c = std::net::TcpStream::connect(at).unwrap();
        let head = format!(
            "{verb} {path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\nAuthorization: Bearer token@{who}\r\n\
             Content-Type: multipart/mixed; boundary=b\r\nContent-Length: {}\r\n\r\n",
            body.len()
        );
        c.write_all(&[head.as_bytes(), body].concat()).unwrap();
        let mut answer = Vec::new();
        c.read_to_end(&mut answer).unwrap();
        let answer = String::from_utf8_lossy(&answer).into_owned();
        let (head, body) = answer.split_once("\r\n\r\n").unwrap();
        (head.split(' ').nth(1).unwrap().parse().unwrap(), serde_json::from_str(body).unwrap_or_default())
    }

    fn wait_for<T>(what: &str, f: impl Fn() -> Option<T>) -> T {
        for _ in 0..100 {
            if let Some(v) = f() {
                return v;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        panic!("{what}: not within five seconds");
    }

    /// The whole way with what the game sends: the list, the account, the card, the invitation, the fireteam, a second player. In a process
    /// of its own: the variables are read once.
    #[test]
    fn the_game_lists_a_friend_invites_them_and_has_them_in_its_session() {
        const NAME: &str = "bot_friends::tests::the_game_lists_a_friend_invites_them_and_has_them_in_its_session";
        const IN_GAME: &str = "/v1/users/Me/friendList?friendStatus=friend&presenceType=incontext&filter=incontext&limit=100&offset=0";
        let Some(dir) = std::env::var_os("BOT_FRIENDS_CHILD").map(PathBuf::from) else {
            let dir = std::env::temp_dir().join(format!("d1-bot-friends-way-{}", std::process::id()));
            std::fs::create_dir_all(&dir).unwrap();
            let push = std::net::UdpSocket::bind("127.0.0.1:0").unwrap();
            let roster = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../fixtures/56578/characters/rosters-f0-geared");
            let mut child = std::process::Command::new(std::env::current_exe().unwrap());
            child.args(["--exact", NAME, "--nocapture"]).env("BOT_FRIENDS_CHILD", &dir).env("D1_MP", "1").env("D1_ROSTER_DIR", roster);
            for k in ["D1_STORE", "D1_BOT_CARDS", "D1_MP_FRIENDS", "D1_MP_ONE_PLAYER", "D1_CHAT", "D1_STORE_IMPORT"] {
                child.env_remove(k);
            }
            let out = child
                .env("D1_BOT_FRIENDS", dir.join("friends.json"))
                .env("D1_SHADNET_PUSH", push.local_addr().unwrap().to_string())
                .output()
                .unwrap();
            let _ = std::fs::remove_dir_all(&dir);
            let said = String::from_utf8_lossy(&out.stdout);
            assert!(out.status.success() && said.contains("1 passed"), "{said}\n{}", String::from_utf8_lossy(&out.stderr));
            // What the player's console was told: that a friend is there, and never of an invitation to that friend.
            push.set_nonblocking(true).unwrap();
            let mut told = Vec::new();
            let mut buf = [0u8; 4096];
            while let Ok(n) = push.recv(&mut buf) {
                told.push(String::from_utf8_lossy(&buf[..n]).into_owned());
            }
            assert!(told.iter().any(|t| t.contains("np:service:friendlist:friend")), "{told:?}");
            assert!(!told.iter().any(|t| t.contains("np:service:invitation")), "{told:?}");
            return;
        };
        let (file, said) = (dir.join("friends.json"), dir.join("friends-asked.jsonl"));
        let write = |run: &str, fireteam: &[&str]| {
            let friends = serde_json::json!([{ "name": "Ann", "online": true, "activity": 93, "level": 40, "light": 335, "emblem": 1512 }]);
            std::fs::write(&file, serde_json::json!({ "run": run, "friends": friends, "fireteam": fireteam }).to_string()).unwrap();
        };
        let lines = || -> Vec<serde_json::Value> {
            std::fs::read_to_string(&said).unwrap_or_default().lines().map(|l| serde_json::from_str(l).unwrap()).collect()
        };
        let me = crate::players::primary().account;
        crate::mp::init("Me", me);
        start(&["127.0.0.1".parse().unwrap()]);
        let run = lines()[0]["run"].as_str().unwrap().to_owned();
        assert_eq!(lines()[0]["what"], "started");

        let rt = tokio::runtime::Builder::new_multi_thread().enable_all().build().unwrap();
        let listener = rt.block_on(tokio::net::TcpListener::bind("127.0.0.1:0")).unwrap();
        let at = listener.local_addr().unwrap();
        let app = crate::router(crate::Cfg { npid: "Me".into(), account_id: 1 });
        rt.spawn(async move { axum::serve(listener, app).await.unwrap() });

        // The list, asked before anybody is there, and after.
        assert_eq!(ask(at, "GET", IN_GAME, "Me", b"").1["totalResults"], 0);
        write(&run, &[]);
        let there = wait_for("a friend", || Some(ask(at, "GET", IN_GAME, "Me", b"").1).filter(|l| l["totalResults"] == 1));
        assert_eq!(there["friendList"][0]["onlineId"], "Ann");
        // Their account, and what the game is served for it.
        let account = crate::mp::translate(&[d1_bap::platform_identifier("Ann")]).unwrap()[0].1;
        assert_eq!(account, super::account(0));
        assert!(crate::anothers_card(account, me) && !crate::anothers_card(me, me), "a friend's cards don't start the player's own over");
        let roster = wait_for("the friend's cards", || crate::build_roster_family_body(2, account));
        assert_ne!(roster, crate::build_roster_family_body(2, me).unwrap());
        let codec = std::env::var_os("D1_EBOOT").is_some_and(|p| Path::new(&p).exists());
        let card = |account: u64| {
            let cards = crate::roster_cards_of(account).unwrap();
            let stored = cards.iter().find(|(n, _)| n.starts_with("f2t1-")).unwrap().1.clone();
            crate::vendor::decode_object("", "0x80801810", &crate::mp::with_fireteam_state(account, stored), "friend-card").unwrap()
        };
        if codec {
            let c = card(account);
            assert_eq!((c[0x08..0x0C].to_vec(), c[0x10], c[0x14..0x16].to_vec()), (vec![93, 0, 93, 0], 40, 335u16.to_le_bytes().to_vec()));
            assert_eq!(c[0x24..0x26], [0, 0], "nobody can join them");
            let contact = crate::roster_cards_of(account).unwrap().into_iter().find(|(n, _)| n.starts_with("f2t0-")).unwrap().1;
            let contact = crate::vendor::decode_object("", "0x808018B7", &contact, "friend-contact").unwrap();
            assert_eq!((contact[..8].to_vec(), contact[0x10..0x18].to_vec()), (account.to_le_bytes().to_vec(), b"A\0n\0n\0\0\0".to_vec()));
        } else {
            eprintln!("SKIP: the cards' contents need the codec's schemas (D1_EBOOT)");
        }

        // The game's session, and its invitation as the native runner sends it.
        let part = |role: &str, body: &[u8]| [format!("--b\r\nContent-Description: {role}\r\n\r\n").as_bytes(), body, b"\r\n"].concat();
        let made = ask(at, "POST", "/v1/sessions", "Me", &[part("session-data", &[0; 0x4E]), b"--b--\r\n".to_vec()].concat());
        let session = made.1["sessionId"].as_str().unwrap().to_owned();
        let to_ann = [part("invitation-request", br#"{"to":["Ann"]}"#), b"--b--\r\n".to_vec()].concat();
        assert_eq!(ask(at, "POST", &format!("/v1/sessions/{session}/invitations"), "Me", &to_ann).0, 200);
        let asked = lines().pop().unwrap();
        assert_eq!((&asked["what"], &asked["name"], &asked["from"]), (&"invited".into(), &"Ann".into(), &"Me".into()));

        // They come: a member of the session, and the same group on both cards.
        write(&run, &["Ann"]);
        let members = || ask(at, "GET", &format!("/v1/sessions/{session}"), "Me", b"").1["members"].as_array().map_or(0, Vec::len);
        wait_for("the friend in the session", || (members() == 2).then_some(()));
        wait_for("the friend's card", || doing(account).filter(|d| d.together));
        wait_for("the tool to hear of it", || lines().pop().filter(|l| l["what"] == "joined" && l["name"] == "Ann" && l["number"] == FIRST));
        if codec {
            assert_eq!(card(account)[0x28..0x2C], card(me)[0x28..0x2C], "in one fireteam");
        }

        // The game takes them out again.
        assert_eq!(ask(at, "DELETE", &format!("/v1/sessions/{session}/members/Ann"), "Me", b"").0, 204);
        wait_for("word of it", || lines().into_iter().find(|l| l["what"] == "removed" && l["name"] == "Ann"));

        // Somebody else on this server: they see the player, and nobody who does not exist.
        let other = ask(at, "GET", "/v1/users/Other/friendList", "Other", b"").1;
        assert_eq!((&other["totalResults"], &other["friendList"][0]["onlineId"]), (&1.into(), &"Me".into()));
        assert_eq!(ask(at, "GET", IN_GAME, "Me", b"").1["totalResults"], 0);
        wait_for("the end of it", || lines().pop().filter(|l| l["what"] == "over"));
        assert!(!is_friend(account));
    }
}
