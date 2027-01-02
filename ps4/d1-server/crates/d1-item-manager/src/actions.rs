//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! The actions and reads behind every route: the catalog reload and name download, the Guardian
//! and character views, XP, give/equip/remove/talent/currency, keep/select, the clan card, the
//! player name, the saved-Guardian picker, the item maker, TIM static files and lazy icons. A port
//! of item_manager.py's functions after the codec section, plus manifest_fetch.py, icon_net.py and
//! the tim_file helper. Everything runs on the one state owner (serve.rs), as the Python's LOCK did.

use std::collections::HashMap;
use std::io::Read;
use std::path::{Path, PathBuf};

use chrono::{Datelike, Timelike};
use serde_json::{json, Map, Value};

use crate::codec::{self};
use crate::error::{BadRequest, Fail, Refused, Result, RouteResult};
use crate::paths::{self};
use crate::state::{b64, b64e, State, ITEM_PROGRESS, ITEM_PROGRESS_INDEX, NODES_AT,
                   NODE_BYTES, PROG_AT, PROG_COUNT, PROG_STRIDE, ROLL_AT, ROLL_BYTES,
                   SLOT_COUNT, SLOT_STRIDE, SLOTS, EQUIPPED, ITEM_LEVEL, ITEM_CURVE, ITEM_CONTENT,
                   ITEM_XP, ITEM_STAT_KEYS, ITEM_STAT_VALUES, CLAN_CARD_BYTES,
                   CLAN_NAME_AT, CLAN_NAME_UNITS, CLAN_TAG_AT, CLAN_TAG_UNITS, CLAN_CARD_PREFIXES,
                   ru16, ru32, ri32, wu16, wu32, wi32, wu64,
                   audit, local_now_stamp};
use crate::tables::{self, ItemDef, Manifest};

const GRID_AT: usize = 0x58;
pub(crate) const MAX_GIVE_QUANTITY: i64 = 99_999;
const ACCOUNT_GIVE_CAP: i64 = 2_000_000_000;
const PLAYER_NAME_RE: &str = r"^[A-Za-z0-9_-]{3,16}$";
const SAVED_GUARDIAN_RE: &str = r"^[A-Za-z0-9][A-Za-z0-9_.-]*\.json$";

// ── the downloaded item names (manifest_fetch.py) ────────────────────────────────────────────
const MANIFEST_BASE_URL: &str =
    "https://raw.githubusercontent.com/DestinyItemManager/DIM/8173a93f14d82d45dd7b73c8ba3e2a6190431a6d/src/data/d1/manifests/";
const MANIFEST_FILES: [(&str, &str); 2] = [
    ("d1-manifest-base.json.gz", "4cb1c9cf7ccd4ab226d5dd895e045b1655e02e24e34b3ac0f3c168d81c4fa6b7"),
    ("d1-manifest-strings-en.json.gz", "91fb5e1e386577eb0ac2bef14f1b5c825d099cdc94ea2a9f800c578ed5be3181"),
];
const MAX_MANIFEST_BYTES: usize = 20 * 1024 * 1024;

/// manifest_fetch.missing: the manifest files not yet in the folder.
pub fn names_missing(folder: &Path) -> Vec<String> {
    MANIFEST_FILES
        .iter()
        .filter(|(n, _)| !folder.join(n).is_file())
        .map(|(n, _)| n.to_string())
        .collect()
}

/// manifest_fetch.fetch: download what is missing, checksum-checked, atomically. Never raises
/// for a network or checksum problem: (ok, message).
pub fn fetch_names(folder: &Path) -> (bool, String) {
    let todo = names_missing(folder);
    if todo.is_empty() {
        return (true, "The item names and descriptions are already downloaded.".into());
    }
    if let Err(e) = std::fs::create_dir_all(folder) {
        return (false, format!("Cannot create {}: {e}", folder.display()));
    }
    for name in todo {
        let url = format!("{MANIFEST_BASE_URL}{name}");
        let data = match ureq::get(&url)
            .header("User-Agent", "d1-item-manager manifest fetch")
            .call()
        {
            Ok(mut r) => {
                let mut buf = Vec::new();
                match r.body_mut().as_reader().take((MAX_MANIFEST_BYTES + 1) as u64).read_to_end(&mut buf) {
                    Ok(_) if buf.len() <= MAX_MANIFEST_BYTES => buf,
                    Ok(_) => return (false, format!("{name} is larger than expected")),
                    Err(e) => {
                        return (
                            false,
                            format!("Could not download {name} ({e}). Items show as numbers until it is downloaded; check the internet connection and try again."),
                        )
                    }
                }
            }
            Err(e) => {
                return (
                    false,
                    format!("Could not download {name} ({e}). Items show as numbers until it is downloaded; check the internet connection and try again."),
                )
            }
        };
        use sha2::Digest;
        let got = format!("{:x}", sha2::Sha256::digest(&data));
        let want = MANIFEST_FILES.iter().find(|(n, _)| *n == name).map(|(_, s)| *s).unwrap_or("");
        if got != want {
            return (false, format!("{name} does not match the expected SHA-256 ({got}); it was not used."));
        }
        let dest = folder.join(&name);
        let part = dest.with_extension("part");
        if std::fs::write(&part, &data).is_err() || std::fs::rename(&part, &dest).is_err() {
            return (false, format!("Could not save {name}"));
        }
    }
    (true, "Downloaded the item names and descriptions.".into())
}

// ── icons (icon_net.py + lazy_icon) ──────────────────────────────────────────────────────────
const ICON_NAME_RE: &str = r"^[A-Za-z0-9_.\-]{1,80}\.(png|jpg)$";
const ICON_RETRY_SECONDS: i64 = 300;
const ICON_OFFLINE_SECONDS: i64 = 60;
const ICON_MAX_BYTES: u64 = 4 * 1024 * 1024;

pub(crate) fn icon_name_ok(name: &str) -> bool {
    let re = regex::Regex::new(ICON_NAME_RE).unwrap();
    re.is_match(name)
}

/// icon_net.real_address: www.bungie.net's public IPv4 from a public DNS server (the hosts file
/// points the name at 127.0.0.1 here, so the name itself cannot be resolved the normal way).
fn bungie_address() -> Result<String> {
    let out = std::process::Command::new("nslookup")
        .args(["www.bungie.net", "1.1.1.1"])
        .output()
        .map_err(|e| Refused::new(format!("nslookup failed: {e}")))?;
    let text = String::from_utf8_lossy(&out.stdout);
    let answer = text.split("Name:").nth(1).unwrap_or("");
    let ip_re = regex::Regex::new(r"\b(\d{1,3}(?:\.\d{1,3}){3})\b").unwrap();
    for cap in ip_re.captures_iter(answer) {
        let ip = &cap[1];
        if !ip.starts_with("127.") && ip != "1.1.1.1" {
            return Ok(ip.to_string());
        }
    }
    Err(Refused::new("Could not find www.bungie.net's address (is the internet connected?)"))
}

/// icon_net.get_icon through curl --resolve: the connection goes to the real address while the
/// certificate is still checked against www.bungie.net.
fn fetch_icon(ip: &str, path: &str, dest: &Path) -> Result<u16> {
    let part = dest.with_extension("part");
    let url = format!("https://www.bungie.net{path}");
    let out = std::process::Command::new("curl")
        .args([
            "-sS", "--max-time", "15", "-o",
        ])
        .arg(&part)
        .args(["--resolve", &format!("www.bungie.net:443:{ip}"), &url])
        .output()
        .map_err(|e| Refused::new(format!("curl failed: {e}")))?;
    if !out.status.success() {
        let _ = std::fs::remove_file(&part);
        return Ok(0); // connection problem: caller marks the site down
    }
    let body = std::fs::read(&part).unwrap_or_default();
    let _ = std::fs::remove_file(&part);
    let is_img = body.starts_with(&[0xFF, 0xD8]) || body.starts_with(&[0x89, b'P']);
    if body.len() as u64 <= ICON_MAX_BYTES && is_img {
        std::fs::write(dest, &body)
            .map_err(|e| Refused::new(format!("cannot save icon: {e}")))?;
        Ok(200)
    } else {
        Ok(415)
    }
}

/// The few pictures the public item data keeps outside icon_net.ICON_DIR.
fn icon_elsewhere(name: &str) -> Option<&'static str> {
    match name {
        "glimmer.png" | "silver.png" | "legendarymark.png" => Some("/img/destiny_content/items/"),
        "kinetic.png" | "arc.png" | "thermal.png" | "void.png" => Some("/img/destiny_content/damage_types/"),
        _ => None,
    }
}

/// lazy_icon: download one icon into ICONS if it is not there. True when it is there afterwards.
pub fn lazy_icon(state: &mut State, name: &str) -> bool {
    let path = state.icons.join(name);
    if path.is_file() {
        return true;
    }
    if state.hosted || state.no_fetch() || !icon_name_ok(name) {
        return false;
    }
    let now = unix_now();
    if now < state.icon_down_until || state.icon_missing.get(name).copied().unwrap_or(0) > now {
        return false;
    }
    let ip = match state.icon_ip.clone() {
        Some(ip) => ip,
        None => match bungie_address() {
            Ok(ip) => {
                state.icon_ip = Some(ip.clone());
                ip
            }
            Err(_) => {
                state.icon_down_until = now + ICON_OFFLINE_SECONDS;
                return false;
            }
        },
    };
    let _ = std::fs::create_dir_all(&state.icons);
    let dir = icon_elsewhere(name).unwrap_or("/common/destiny_content/icons/");
    let icon_path = format!("{dir}{name}");
    match fetch_icon(&ip, &icon_path, &path) {
        Ok(200) => true,
        Ok(status) => {
            if status == 0 {
                state.icon_ip = None;
                state.icon_down_until = unix_now() + ICON_OFFLINE_SECONDS;
            } else {
                state.icon_missing.insert(name.to_string(), unix_now() + ICON_RETRY_SECONDS);
            }
            false
        }
        Err(_) => {
            state.icon_ip = None;
            state.icon_down_until = unix_now() + ICON_OFFLINE_SECONDS;
            false
        }
    }
}

pub fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

// ── catalog reload (ensure_names / reload_items) ─────────────────────────────────────────────
impl State {
    /// NO_FETCH of item_manager.py: offline mode never touches the network.
    pub fn no_fetch(&self) -> bool {
        self.hosted || paths::env("D1_ITEM_MANAGER_NO_FETCH").as_deref() == Some("1")
    }

    /// ensure_names: make sure the public item names are in the manifest folder. The outcome is
    /// in names/names_message, as NAMES_STATUS was.
    pub fn ensure_names(&mut self) -> bool {
        if !names_missing(&self.manifest_dir).is_empty() {
            if self.no_fetch() {
                self.names_message = if self.hosted {
                    "Item names are not downloaded on Our servers.".into()
                } else {
                    "Item names are not downloaded (downloads are switched off by D1_ITEM_MANAGER_NO_FETCH).".into()
                };
                return false;
            }
            let (ok, message) = fetch_names(&self.manifest_dir);
            self.names_message = if ok { String::new() } else { message.clone() };
            if !ok {
                eprintln!("{message}");
            }
            return ok;
        }
        self.names_message = String::new();
        true
    }

    /// reload_items: read the manifest and item list again. Returns {"items","named"}.
    pub fn reload_items(&mut self) -> RouteResult<Value> {
        // The catalog is a pure function of the manifest archives, `hosted` and the audit
        // files; cache.rs keeps the last result so a restart skips ~0.7 s of rebuilds. A cache
        // hit needs nothing from the manifest, so it loads alongside Manifest::load.
        let fp = crate::cache::catalog_fingerprint(&self.manifest_dir, self.hosted, &self.work);
        let cat_data = self.data.clone();
        let cat_thread = std::thread::spawn(move || crate::cache::load_catalog(&cat_data, fp));
        let manifest = Manifest::load(&self.manifest_dir, self.hosted)
            .map_err(|e| Fail::Other(anyhow::anyhow!("{e}")))?;
        if let Some(c) = cat_thread.join().ok().flatten() {
            let named = c.items.values().filter(|i| !i.name.is_empty()).count();
            self.items = c.items;
            self.items_json = c.items_json;
            self.items_gzip = c.items_gzip;
            self.items_gen += 1;
            self.manifest = Some(std::rc::Rc::new(manifest));
            self.names = named > 0;
            return Ok(json!({"items": self.items.len(), "named": named}));
        }
        let item_defs = manifest.load_item_manifest();
        let mut items = tables::load_items(&manifest, &item_defs, self.hosted);
        tables::apply_audits(&mut items, &self.work);
        let named = items.values().filter(|i| !i.name.is_empty()).count();
        self.items_json = tables::items_json(&items);
        self.items_gzip = gzip_compress(&self.items_json);
        crate::cache::save_catalog(
            &self.data,
            &crate::cache::Catalog {
                fp,
                items: items.clone(),
                items_json: self.items_json.clone(),
                items_gzip: self.items_gzip.clone(),
            },
        );
        self.items = items;
        self.items_gen += 1;
        self.manifest = Some(std::rc::Rc::new(manifest));
        self.names = named > 0;
        Ok(json!({"items": self.items.len(), "named": named}))
    }

    // `audit` is in state.rs; platform.rs's audited() calls it there.
}

fn gzip_compress(data: &[u8]) -> Vec<u8> {
    use flate2::write::GzEncoder;
    use flate2::Compression;
    use std::io::Write;
    let mut e = GzEncoder::new(Vec::new(), Compression::new(1));
    let _ = e.write_all(data);
    e.finish().unwrap_or_default()
}

/// (change labels, [(roster index, new card payload)]) as clan_roster_changes returns them.
type ClanRosterChanges = (Vec<String>, Vec<(usize, Vec<u8>)>);

// ── names / clan / player name ───────────────────────────────────────────────────────────────
impl State {
    pub fn get_name(&self) -> Value {
        std::fs::read_to_string(self.name_file())
            .ok()
            .and_then(|t| serde_json::from_str::<Value>(&t).ok())
            .unwrap_or_else(|| json!({"name": "", "clan": ""}))
    }

    /// clip_utf16: cut to at most `max_units` UTF-16 code units. Rust text cannot hold a lone
    /// surrogate, so the Python's refusal case cannot occur.
    fn clip_utf16(text: &str, max_units: usize) -> String {
        let mut out = String::new();
        let mut used = 0usize;
        for ch in text.chars() {
            let n = ch.len_utf16();
            if used + n > max_units {
                break;
            }
            out.push(ch);
            used += n;
        }
        out
    }

    /// patch_clan_card: write {"name","clan"} into a decoded roster card; returns change labels.
    fn patch_clan_card(card: &mut [u8], want: &Value) -> Result<Vec<String>> {
        let mut changes = Vec::new();
        for (at, units, key, label) in [
            (CLAN_NAME_AT, CLAN_NAME_UNITS, "name", "name"),
            (CLAN_TAG_AT, CLAN_TAG_UNITS, "clan", "tag"),
        ] {
            let Some(text) = want.get(key).and_then(|x| x.as_str()) else { continue };
            let text = Self::clip_utf16(text, units - 1);
            let mut raw = vec![0u8; units * 2];
            for (i, u) in text.encode_utf16().enumerate().take(units - 1) {
                raw[2 * i..2 * i + 2].copy_from_slice(&u.to_le_bytes());
            }
            if card[at..at + units * 2] != raw[..] {
                card[at..at + units * 2].copy_from_slice(&raw);
                changes.push(format!("clan {label}: {text:?}"));
            }
        }
        if card.len() != CLAN_CARD_BYTES {
            return Err(Refused::new(format!(
                "the roster card is {} bytes after the clan was written, expected {CLAN_CARD_BYTES}: not saved",
                card.len()
            )));
        }
        Ok(changes)
    }

    /// clan_roster_changes: (changes, [(roster index, new payload)]) for one stored character.
    fn clan_roster_changes(&mut self, c: &Value, want: &Value) -> Result<ClanRosterChanges> {
        let mut changes = Vec::new();
        let mut new = Vec::new();
        let Some(roster) = c.get("roster").and_then(|r| r.as_array()) else { return Ok((changes, new)) };
        for (i, r) in roster.iter().enumerate() {
            let Some(name) = r.get("name").and_then(|x| x.as_str()) else { continue };
            if !CLAN_CARD_PREFIXES.iter().any(|p| name.starts_with(p)) {
                continue;
            }
            let Some(payload) = r.get("payload").and_then(|x| x.as_str()) else { continue };
            let payload = b64(payload)?;
            let mut card = self.decode(codec::CLAN_CARD_TAG, &payload, "clan-card", CLAN_CARD_BYTES)?;
            let got = Self::patch_clan_card(&mut card, want)?;
            if !got.is_empty() {
                for g in &got {
                    changes.push(format!("{} {g}", &name[..4.min(name.len())]));
                }
                let encoded = self.encode(codec::CLAN_CARD_TAG, &card, "clan-card")?;
                new.push((i, encoded));
            }
        }
        Ok((changes, new))
    }

    /// apply_clan: put the saved clan name and tag into the stored Guardian's roster cards.
    /// Only while the servers are stopped. Ok((applied, message)); Err is the Refused the Python
    /// let escape (a roster card the codec cannot read).
    pub fn apply_clan(&mut self) -> Result<(bool, String)> {
        if self.hosted {
            return Ok((false, "not available on Our servers".into()));
        }
        self.run_files.fresh();
        let want = self.get_name();
        let has = want.get("name").and_then(|x| x.as_str()).map(|s| !s.is_empty()).unwrap_or(false)
            || want.get("clan").and_then(|x| x.as_str()).map(|s| !s.is_empty()).unwrap_or(false);
        if !has {
            return Ok((false, "no clan saved".into()));
        }
        if self.servers_may_run() {
            return Ok((false, "the servers are running (or could not be checked)".into()));
        }
        let path = self.store_file()?;
        let mut rec = match std::fs::read_to_string(&path)
            .ok()
            .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        {
            Some(v) => v,
            None => return Ok((false, "the player store could not be read".into())),
        };
        // Every contact card of every stored character that differs (f0t0 and f2t0).
        let mut writes: Vec<(String, usize, Vec<u8>)> = Vec::new();
        if let Some(chars) = rec.get("characters").and_then(|c| c.as_object()) {
            for (key, cv) in chars {
                let (changes, new) = self.clan_roster_changes(cv, &want)?;
                let _ = changes;
                for (i, payload) in new {
                    writes.push((key.clone(), i, payload));
                }
            }
        }
        if writes.is_empty() {
            return Ok((true, "the stored Guardian already has this clan".into()));
        }
        self.backup_store("pre-clan")?;
        for (key, i, payload) in writes {
            if let Some(r) = rec["characters"][&key]["roster"].as_array_mut().and_then(|a| a.get_mut(i)) {
                r["payload"] = Value::String(b64e(&payload));
            }
        }
        let rev = rec.get("revision").and_then(|x| x.as_u64()).unwrap_or(0) + 1;
        let mut hist = rec.get("history").and_then(|x| x.as_array()).cloned().unwrap_or_default();
        hist.push(json!({"revision": rev, "at": unix_now(), "what": "item manager: clan name and tag"}));
        let keep: Vec<Value> = hist.into_iter().rev().take(200).collect::<Vec<_>>().into_iter().rev().collect();
        rec["history"] = Value::Array(keep);
        rec["revision"] = Value::from(rev);
        // path + ".tmp" / path + ".prev", as the Python names them; every write through W().
        let tmp = PathBuf::from(format!("{}.tmp", path.display()));
        let Ok(tmp) = self.w(&tmp) else {
            return Ok((false, "hosted: that path is outside this session's own files, nothing was written".into()));
        };
        if std::fs::write(&tmp, serde_json::to_string_pretty(&rec).unwrap_or_default()).is_err() {
            return Ok((false, "the player store could not be written".into()));
        }
        // The responder check is uncached here: a game that started in the last seconds must stop the write.
        if self.servers_may_run_fresh() {
            let _ = std::fs::remove_file(&tmp);
            return Ok((false, "the servers started meanwhile".into()));
        }
        let prev = PathBuf::from(format!("{}.prev", path.display()));
        let Ok(prev) = self.w(&prev) else {
            let _ = std::fs::remove_file(&tmp);
            return Ok((false, "hosted: that path is outside this session's own files, nothing was written".into()));
        };
        if std::fs::copy(&path, &prev).is_err() {
            let _ = std::fs::remove_file(&tmp);
            return Ok((false, "the previous store could not be backed up".into()));
        }
        let Ok(path_w) = self.w(&path) else {
            let _ = std::fs::remove_file(&tmp);
            return Ok((false, "hosted: that path is outside this session's own files, nothing was written".into()));
        };
        if std::fs::rename(&tmp, &path_w).is_err() {
            let _ = std::fs::remove_file(&tmp);
            return Ok((false, "the player store could not be written".into()));
        }
        Ok((true, "written into the stored Guardian".into()))
    }

    /// watch_clan: a saved clan reaches the store once the servers are stopped.
    pub fn watch_clan(&mut self) {
        if self.responder_running() {
            self.clan_seen = None;
            return;
        }
        let want = self.get_name();
        let key = (
            want.get("name").and_then(|x| x.as_str()).map(|s| s.to_string()),
            want.get("clan").and_then(|x| x.as_str()).map(|s| s.to_string()),
        );
        let any = key.0.as_deref().map(|s| !s.is_empty()).unwrap_or(false)
            || key.1.as_deref().map(|s| !s.is_empty()).unwrap_or(false);
        if self.clan_seen.as_ref() == Some(&key) || !any {
            return;
        }
        // keep trying at the next look; the saved file is untouched
        if let Ok((true, _)) = self.apply_clan() {
            self.clan_seen = Some(key);
        }
    }

    /// set_name: the clan name and clan tag (roster card).
    pub fn set_name(&mut self, name: Option<&str>, clan: Option<&str>) -> RouteResult<Value> {
        if self.hosted {
            return Err(Refused::new("not available on Our servers").into());
        }
        self.run_files.fresh();
        let name = Self::clip_utf16(name.unwrap_or("").trim(), CLAN_NAME_UNITS - 1);
        let clan = Self::clip_utf16(clan.unwrap_or("").trim(), CLAN_TAG_UNITS - 1);
        let dir = self.store_dir();
        if let Ok(dir) = self.w(&dir) {
            let _ = std::fs::create_dir_all(&dir);
        }
        self.write_atomic_text(&self.name_file(), &serde_json::to_string(&json!({"name": name, "clan": clan})).unwrap())?;
        self.clan_seen = None;
        let what = format!(
            "Clan saved as {}{}",
            if name.is_empty() { "(no name)" } else { &name },
            if clan.is_empty() { String::new() } else { format!(" [{clan}]") }
        );
        if self.responder_running() {
            return Ok(json!({"ok": true, "applied": false,
                "message": format!("{what}. The game is running, so it is written into your Guardian when the servers stop (keep this page open) and shows at the next launch.")}));
        }
        match self.apply_clan() {
            Err(e) => {
                return Ok(json!({"ok": false, "error": format!("{what}, but it could not be written into the Guardian: {e}")}));
            }
            Ok((false, why)) => {
                return Ok(json!({"ok": true, "applied": false,
                    "message": format!("{what}. Not written into a Guardian yet: {why}.")}));
            }
            Ok((true, _)) => {}
        }
        Ok(json!({"ok": true, "applied": true,
            "message": format!("{what}: written into your Guardian; it shows at the next launch.")}))
    }

    /// launcher_env: the launcher's settings file (D1_PLAYER_NAME lives there).
    fn launcher_env(&self) -> PathBuf {
        let base = paths::env("APPDATA").unwrap_or_else(|| {
            paths::home().join(".config").to_string_lossy().into_owned()
        });
        paths::user_folder_default(Path::new(&base)).join("launcher.env")
    }

    pub fn get_player_name(&self) -> String {
        if self.hosted {
            return String::new();
        }
        let Ok(text) = std::fs::read_to_string(self.launcher_env()) else { return String::new() };
        let text = text.strip_prefix('\u{feff}').unwrap_or(&text);
        for line in text.lines() {
            let t = line.trim();
            let (k, v) = t.split_once('=').unwrap_or((t, ""));
            if k.trim() == "D1_PLAYER_NAME" {
                return v.trim().to_string();
            }
        }
        String::new()
    }

    /// set_player_name: the name the emulator signs in with.
    pub fn set_player_name(&mut self, name: Option<&str>) -> RouteResult<Value> {
        if self.hosted {
            return Err(Refused::new("not available on Our servers").into());
        }
        let name = name.unwrap_or("").trim().to_string();
        if !name.is_empty() {
            let re = regex::Regex::new(PLAYER_NAME_RE).unwrap();
            if !re.is_match(&name) {
                return Ok(json!({"ok": false, "error": "A player name is 3-16 letters, digits, _ or - (no spaces)."}));
            }
        }
        let path = self.launcher_env();
        let mut lines: Vec<String> = Vec::new();
        if let Ok(text) = std::fs::read_to_string(&path) {
            let text = text.strip_prefix('\u{feff}').unwrap_or(&text);
            for line in text.lines() {
                let t = line.trim();
                let (k, _) = t.split_once('=').unwrap_or((t, ""));
                if k.trim() != "D1_PLAYER_NAME" {
                    lines.push(line.to_string());
                }
            }
        }
        if !name.is_empty() {
            lines.push(format!("D1_PLAYER_NAME={name}"));
        }
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let body = lines.join("\r\n") + "\r\n";
        let tmp = PathBuf::from(format!("{}.tmp", path.display()));
        if std::fs::write(&tmp, body).is_err() || std::fs::rename(&tmp, &path).is_err() {
            return Err(Refused::new("cannot write launcher.env").into());
        }
        let shown = if name.is_empty() { "D1Guardian (the default)".to_string() } else { name };
        Ok(json!({"ok": true, "message": format!("Player name saved as {shown}; it shows from the next launch.")}))
    }
}

// ── XP ───────────────────────────────────────────────────────────────────────────────────────
impl State {
    /// set_xp: guardian or subclass XP through the responder's store commands.
    pub fn set_xp(&mut self, kind: &str, value: i64) -> RouteResult<Value> {
        self.run_files.fresh();
        if self.hosted && !(0..=u32::MAX as i64).contains(&value) {
            return Err(BadRequest("bad value".into()).into());
        }
        let rec = self.read_store()?;
        self.require_signed_in(&rec)?;
        let value = value.max(0);
        match kind {
            "guardian" => self.control(&format!("set-xp {value}")),
            "subclass" => self.control(&format!("subclass-xp {value}")),
            _ => Err(Refused::new("unknown XP kind").into()),
        }
    }

    /// xp_state: Guardian XP (progression 117) and the equipped subclass's XP, with caps and levels.
    pub fn xp_state(&mut self, rec: &Value, obj: &[u8]) -> RouteResult<Value> {
        let n = (ru32(obj, PROG_COUNT) & 0x7F) as usize;
        let mut prog: HashMap<u16, u32> = HashMap::new();
        for k in 0..n {
            let o = PROG_AT + PROG_STRIDE * k;
            prog.insert(ru16(obj, o + 12), ru32(obj, o));
        }
        let steps = self
            .manifest
            .as_ref()
            .map(|m| m.level_steps.clone())
            .unwrap_or_default();
        let xp = prog.get(&117).copied().unwrap_or(0) as i64;
        let mut total = 0i64;
        let mut level = 0i64;
        for st in &steps {
            total += st;
            if xp < total {
                break;
            }
            level += 1;
        }
        let mut out = Map::new();
        out.insert("guardian".into(), json!({"xp": xp, "cap": steps.iter().sum::<i64>(), "level": level}));
        let (_, c) = self.character(rec)?;
        let sub = Self::equipped(obj)[0];
        let item = c
            .get("items")
            .and_then(|x| x.as_array())
            .and_then(|arr| {
                arr.iter().find(|i| {
                    i.get("soid").and_then(|s| s.as_str())
                        .and_then(|s| u64::from_str_radix(s.trim_start_matches("0x"), 16).ok())
                        == Some(sub)
                })
            });
        if let Some(item) = item {
            let el_b64 = item.get("element").and_then(|x| x.as_str()).unwrap_or("");
            let payload = b64(el_b64)?;
            let el = self.decode(codec::ITEM_TAG, &payload, "item", codec::ELEMENT_BYTES)?;
            let content = ru16(&el, ITEM_CONTENT);
            let hash = self
                .items
                .get(&u32::from(content))
                .map(|d| d.hash.clone())
                .unwrap_or_default();
            let hash_u = u64::from_str_radix(hash.trim_start_matches("0x"), 16).unwrap_or(0);
            let got = self.manifest.as_ref().and_then(|m| m.grid_progression(hash_u));
            out.insert(
                "subclass".into(),
                json!({
                    "xp": ru32(&el, ITEM_XP),
                    "cap": got.as_ref().map(|g| g.1),
                    "name": self.items.get(&(content as u32)).map(|d| d.name.clone()).unwrap_or_default(),
                    "index": ru16(&el, ITEM_PROGRESS_INDEX),
                }),
            );
        }
        Ok(Value::Object(out))
    }
}

// ── the Guardian view ────────────────────────────────────────────────────────────────────────
impl State {
    /// guardian(): everything the page's main panel shows.
    pub fn guardian(&mut self) -> RouteResult<Value> {
        let fp = self.guardian_fingerprint();
        if let Some((f, v)) = &self.guardian_cache {
            if *f == fp {
                // Only process/push-file state can change without a fingerprint change;
                // refresh those two fields and serve the rest from the cache.
                let mut v = v.clone();
                v["running"] = json!(self.responder_running());
                let push_path = self.push_path();
                v["pending"] = json!(!push_path.as_os_str().is_empty() && push_path.exists());
                return Ok(v);
            }
        }
        let rec = self.read_store()?;
        let (key, c) = self.character(&rec)?;
        let obj = self.current_profile(&rec)?;
        let worn: std::collections::HashSet<u64> = Self::equipped(&obj).into_iter().filter(|&i| i != 0).collect();
        // levels/has_grid are only read for instances sitting in a slot, so only those
        // elements need decoding - the rest of the store's item list is skipped outright.
        let mut needed: std::collections::HashSet<u64> = worn.clone();
        for slot in 0..SLOT_COUNT {
            let inst = Self::entry(&obj, slot).1;
            if inst != 0 {
                needed.insert(inst);
            }
        }
        let mut levels: HashMap<u64, i32> = HashMap::new();
        let mut has_grid: std::collections::HashSet<u64> = std::collections::HashSet::new();
        if let Some(items) = c.get("items").and_then(|x| x.as_array()) {
            for it in items {
                let Some(soid_s) = it.get("soid").and_then(|x| x.as_str()) else { continue };
                let Ok(soid) = u64::from_str_radix(soid_s.trim_start_matches("0x"), 16) else { continue };
                if !needed.contains(&soid) {
                    continue;
                }
                let Some(el_b64) = it.get("element").and_then(|x| x.as_str()) else { continue };
                let Ok(payload) = b64(el_b64) else { continue };
                if let Ok(el) = self.decode(codec::ITEM_TAG, &payload, "item", codec::ELEMENT_BYTES) {
                    levels.insert(soid, ri32(&el, ITEM_LEVEL));
                    if ru16(&el, GRID_AT) != 0xFFFF {
                        has_grid.insert(soid);
                    }
                }
            }
        }
        let mine = self.guardian_class(&obj);
        let mut held: Vec<Value> = Vec::new();
        for &(bucket, (first, count, scope)) in tables::BUCKETS {
            if scope != 0 {
                continue;
            }
            for slot in first..first + count {
                let slot = slot as usize;
                let (content, inst, qty) = Self::entry(&obj, slot);
                if content == 0xFFFF {
                    continue;
                }
                let d = self.items.get(&(content as u32));
                let (can, why) = match self.check_equip(&obj, slot, mine.as_deref()) {
                    Ok(_) => (true, String::new()),
                    Err(e) => (false, e.to_string()),
                };
                let sub = tables::PADLOCK_SUBS.iter().find(|(b, _)| *b == bucket).map(|(_, s)| *s);
                let padlocked = sub
                    .map(|s| obj.get(tables::PADLOCK_COMPLETIONS + s as usize).copied().unwrap_or(0) != 2)
                    .unwrap_or(false);
                let hash = d.map(|x| x.hash.clone()).unwrap_or_default();
                let hash_u = u64::from_str_radix(hash.trim_start_matches("0x"), 16).unwrap_or(0);
                let perks = has_grid.contains(&inst)
                    && self.manifest.as_ref().map(|m| m.has_choices_for_item(hash_u)).unwrap_or(false);
                held.push(json!({
                    "padlocked": padlocked,
                    "slot": slot,
                    "content": content,
                    "name": d.map(|x| x.name.clone()).filter(|n| !n.is_empty()).unwrap_or_else(|| format!("Item #{content}")),
                    "where": tables::bucket_name(Some(bucket)),
                    "rarity": d.map(|x| x.rarity.clone()).unwrap_or_else(|| "None".into()),
                    "instance": if inst != 0 { format!("{inst:#x}") } else { String::new() },
                    "quantity": qty,
                    "equipped": worn.contains(&inst),
                    "level": levels.get(&inst),
                    "can_equip": can,
                    "equip_reason": why,
                    "perks": perks,
                }));
            }
        }
        held.sort_by_key(|h| h.get("slot").and_then(|x| x.as_u64()).unwrap_or(0));
        let xp = match self.xp_state(&rec, &obj) {
            Ok(v) => v,
            Err(e) => {
                let msg = self.say(&e.to_string());
                json!({"error": &msg[..msg.len().min(160)]})
            }
        };
        let on = self.signed_in();
        let push_path = self.push_path();
        let out = json!({
            "character": key,
            "signed_in": on,
            "editable": on.as_ref().map(|o| key.to_lowercase() == *o).unwrap_or(true),
            "xp": xp,
            "display": self.get_name(),
            "player_name": self.get_player_name(),
            "revision": rec.get("revision"),
            "held": held,
            "running": self.responder_running(),
            "pending": !push_path.as_os_str().is_empty() && push_path.exists(),
            "saved": self.saved_dir.is_dir(),
        });
        self.guardian_cache = Some((fp, out.clone()));
        Ok(out)
    }

    /// Everything guardian() reads, as one fingerprint: the store and push/state/name/saved
    /// files' (size, mtime), the character pick and the catalog generation. `running` and
    /// `pending` are refreshed on every hit, so they are not part of it.
    fn guardian_fingerprint(&self) -> u64 {
        use std::hash::{Hash, Hasher};
        let sig = |p: &Path| -> (u64, u128) {
            std::fs::metadata(p)
                .ok()
                .map(|m| {
                    let nanos = m
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_nanos())
                        .unwrap_or(0);
                    (m.len(), nanos)
                })
                .unwrap_or((0, 0))
        };
        let mut h = std::collections::hash_map::DefaultHasher::new();
        self.items_gen.hash(&mut h);
        self.selected.hash(&mut h);
        self.hosted.hash(&mut h);
        if let Ok(p) = self.store_file() {
            sig(&p).hash(&mut h);
        }
        sig(&self.push_path()).hash(&mut h);
        sig(&self.state_path()).hash(&mut h);
        sig(&self.name_file()).hash(&mut h);
        sig(&self.saved_dir).hash(&mut h);
        h.finish()
    }

    /// _say: hosted mode removes every location from the text.
    pub fn say(&self, text: &str) -> String {
        if !self.hosted {
            return text.to_string();
        }
        let mut out = text.to_string();
        for root in [self.store_dir(), self.data.clone()] {
            let r = root.to_string_lossy().replace('\\', "/");
            out = out.replace(&r, "<path>");
        }
        // Anything shaped like a path: drive letter or leading slash, segments of word chars.
        // (The regex crate has no look-around, so the "not inside a word" check is done on the
        // byte before each match instead of a lookbehind.)
        let re = regex::Regex::new(r"(?:[A-Za-z]:)?[\\/][\w.\-]+(?:[\\/][\w.\-]+)+").unwrap();
        let redacted = re.replace_all(&out, |caps: &regex::Captures| {
            let m = caps.get(0).unwrap();
            let inside_word = out[..m.start()]
                .chars()
                .next_back()
                .is_some_and(|c| c == '_' || c == '.' || c.is_alphanumeric());
            if inside_word {
                m.as_str().to_string()
            } else {
                "<path>".to_string()
            }
        });
        redacted.into_owned()
    }
}

// ── characters / saved guardians ─────────────────────────────────────────────────────────────
impl State {
    /// characters(): every stored character: identity, level, Light and emblem.
    pub fn characters(&mut self) -> RouteResult<Value> {
        let rec = self.read_store()?;
        let on = self.signed_in();
        let (sel, _) = self.character(&rec)?;
        let mut out = Vec::new();
        let mut keys: Vec<String> = rec
            .get("characters")
            .and_then(|c| c.as_object())
            .map(|m| m.keys().cloned().collect())
            .unwrap_or_default();
        keys.sort();
        for key in keys {
            let c = &rec["characters"][&key];
            let mut row = json!({
                "key": key,
                "signed_in": on.as_ref().map(|o| key.to_lowercase() == *o).unwrap_or(false),
                "selected": key == sel,
            });
            // D1: a Guardian made by character creation has no character record yet; its peer card
            // (roster "f0t1-") holds the same identity at +0x08, its level at +0x30 and its
            // equipment list at +0x218 (the record's +0x250 less 0x38).
            let peer = c
                .get("roster")
                .and_then(|r| r.as_array())
                .and_then(|arr| arr.iter().find(|r| {
                    r.get("name").and_then(|x| x.as_str()).map(|n| n.starts_with("f0t1-")).unwrap_or(false)
                }));
            let decoded: Result<(Vec<u8>, usize, usize)> = (|| {
                // Python's `if c.get("character")`: the key exists with JSON null until the
                // character record is written, and null is falsy there.
                let card_b64 = c.get("character").and_then(|x| x.as_str()).filter(|s| !s.is_empty());
                if let Some(b64s) = card_b64 {
                    let payload = b64(b64s)?;
                    let card = self.decode_any(codec::CARD_TAG, &payload, "pick-card")?;
                    Ok((card, 0x68, 0x250))
                } else if let Some(p) = peer {
                    let payload = b64(p.get("payload").and_then(|x| x.as_str()).unwrap_or(""))?;
                    let card = self.decode_any(codec::PEER_TAG, &payload, "pick-peer")?;
                    Ok((card, 0x30, 0x218))
                } else {
                    Err(Refused::new("no character record or peer card yet"))
                }
            })();
            match decoded {
                Ok((card, level_at, equipment_at)) => {
                    let race = card.get(0x08).copied().unwrap_or(0);
                    let gender = card.get(0x09).copied().unwrap_or(0);
                    let cls = card.get(0x0A).copied().unwrap_or(0);
                    let race_s = tables::RACES.iter().find(|(r, _)| *r == race as u32).map(|(_, s)| *s)
                        .map(|s| s.to_string()).unwrap_or_else(|| format!("race {race}"));
                    let gender_s = tables::GENDERS.iter().find(|(g, _)| *g == gender as u32).map(|(_, s)| *s)
                        .unwrap_or("").to_string();
                    let cls_s = tables::CLASSES.iter().find(|(k, _)| *k == cls as u32).map(|(_, s)| *s)
                        .map(|s| s.to_string()).unwrap_or_else(|| format!("class {cls}"));
                    let level = ru32(&card, level_at);
                    let m = row.as_object_mut().unwrap();
                    m.insert("race".into(), json!(race_s));
                    m.insert("gender".into(), json!(gender_s));
                    m.insert("cls".into(), json!(cls_s));
                    m.insert("level".into(), json!(level));
                    if level_at == 0x68 {
                        let mut light = Value::Null;
                        for i in 0..16 {
                            let at = 0x870 + 8 * i;
                            if card.get(at).copied().unwrap_or(0) == 0 {
                                light = json!(ru32(&card, at + 4));
                                break;
                            }
                        }
                        m.insert("light".into(), light);
                    }
                    let emblem = ru16(&card, equipment_at + 64 * 12 + 8);
                    let e = self.items.get(&(emblem as u32));
                    m.insert("emblem".into(), json!(emblem));
                    m.insert("emblem_name".into(), json!(e.map(|x| x.name.clone()).unwrap_or_default()));
                    m.insert("emblem_icon".into(), json!(e.map(|x| x.icon_file.clone()).unwrap_or_default()));
                    m.insert("emblem_banner".into(), json!(e.map(|x| x.banner_file.clone()).unwrap_or_default()));
                }
                Err(e) => {
                    let msg = self.say(&e.to_string());
                    row["error"] = json!(&msg[..msg.len().min(120)]);
                }
            }
            out.push(row);
        }
        Ok(json!({"characters": out, "signed_in": on}))
    }

    /// saved_guardians(): the Guardians kept aside by the responder, newest first.
    pub fn saved_guardians(&mut self) -> RouteResult<Value> {
        let dir = self.guardians_dir();
        let mut names: Vec<String> = Vec::new();
        if let Ok(rd) = std::fs::read_dir(&dir) {
            for e in rd.flatten() {
                let n = e.file_name().to_string_lossy().to_string();
                if n.ends_with(".json") {
                    names.push(n);
                }
            }
        }
        names.sort();
        names.reverse();
        let pending = std::fs::read_to_string(self.guardian_swap())
            .ok()
            .and_then(|t| serde_json::from_str::<Value>(&t).ok())
            .and_then(|v| v.get("file").and_then(|x| x.as_str()).map(|s| s.to_string()));
        let mut out = Vec::new();
        for name in names {
            let mut row = json!({"file": name, "pending": Some(&name) == pending.as_ref()});
            let path = dir.join(&name);
            let decoded = std::fs::read_to_string(&path)
                .ok()
                .and_then(|t| serde_json::from_str::<Value>(&t).ok())
                .and_then(|c| {
                    let b = c.get("character").and_then(|x| x.as_str())?;
                    let payload = b64(b).ok()?;
                    self.decode_any(codec::CARD_TAG, &payload, "saved-card").ok()
                });
            match decoded {
                Some(card) => {
                    let race = card.get(0x08).copied().unwrap_or(0);
                    let gender = card.get(0x09).copied().unwrap_or(0);
                    let cls = card.get(0x0A).copied().unwrap_or(0);
                    row["race"] = json!(tables::RACES.iter().find(|(r, _)| *r == race as u32).map(|(_, s)| *s).unwrap_or(""));
                    row["gender"] = json!(tables::GENDERS.iter().find(|(g, _)| *g == gender as u32).map(|(_, s)| *s).unwrap_or(""));
                    row["cls"] = json!(tables::CLASSES.iter().find(|(k, _)| *k == cls as u32).map(|(_, s)| *s).unwrap_or(""));
                    row["level"] = json!(ru32(&card, 0x68));
                    // saved: "%d %b %H:%M" local time of the unix timestamp leading the file name.
                    let ts: i64 = name.split('-').next().and_then(|s| s.parse().ok()).unwrap_or(0);
                    row["saved"] = json!(local_stamp(ts));
                }
                None => {
                    row["error"] = json!("could not be read");
                }
            }
            out.push(row);
        }
        Ok(json!({"guardians": out}))
    }

    /// choose_saved_guardian: pick the Guardian that comes back at the next launch.
    pub fn choose_saved_guardian(&mut self, name: Option<&Value>) -> RouteResult<Value> {
        self.run_files.fresh();
        let dir = self.guardians_dir();
        let name = name.and_then(|v| v.as_str());
        if self.hosted && name.is_none() {
            return Err(Refused::new("no such saved Guardian").into());
        }
        let ok = name
            .map(|n| {
                !n.is_empty()
                    && Path::new(n).file_name().map(|f| f == n).unwrap_or(false)
                    && dir.join(n).exists()
            })
            .unwrap_or(false);
        if !ok {
            return Err(Refused::new("no such saved Guardian").into());
        }
        let name = name.unwrap();
        if self.hosted {
            let re = regex::Regex::new(SAVED_GUARDIAN_RE).unwrap();
            let one = dir.join(name);
            let real_ok = re.is_match(name)
                && one.is_file()
                && !is_symlink(&one)
                && one.parent().map(|p| same_dir(p, &dir)).unwrap_or(false);
            if !real_ok {
                return Err(Refused::new("no such saved Guardian").into());
            }
        }
        self.write_atomic_text(&self.guardian_swap(), &serde_json::to_string(&json!({"file": name})).unwrap())?;
        Ok(json!({"ok": true,
            "message": "That Guardian comes back at the next launch; the current one is kept in the saved list."}))
    }
}

fn is_symlink(p: &Path) -> bool {
    std::fs::symlink_metadata(p).map(|m| m.file_type().is_symlink()).unwrap_or(false)
}

fn same_dir(a: &Path, b: &Path) -> bool {
    let ra = std::fs::canonicalize(a).unwrap_or_else(|_| a.to_path_buf());
    let rb = std::fs::canonicalize(b).unwrap_or_else(|_| b.to_path_buf());
    ra == rb
}

/// "%d %b %H:%M" local time (English month abbreviations, as C locale gives).
pub fn local_stamp(unix: i64) -> String {
    const MONTHS: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    // civil-from-days, then local offset via chrono-free math is fragile; use chrono.
    let dt = chrono::DateTime::from_timestamp(unix, 0)
        .map(|u| u.with_timezone(&chrono::Local))
        .unwrap_or_else(|| chrono::DateTime::from_timestamp(0, 0).unwrap().with_timezone(&chrono::Local));
    format!("{:02} {} {:02}:{:02}", dt.day(), MONTHS[(dt.month() - 1) as usize], dt.hour(), dt.minute())
}

// ── changes: next_soid / element_template / give / remove / equip / keep / select ─────────────
impl State {
    /// next_soid: this tool's own instance range, away from the vendors'.
    fn next_soid(&mut self, rec: &Value, obj: &[u8]) -> Result<u64> {
        let (_, c) = self.character(rec)?;
        let mut seen: Vec<u64> = Vec::new();
        if let Some(items) = c.get("items").and_then(|x| x.as_array()) {
            for i in items {
                if let Some(s) = i.get("soid").and_then(|x| x.as_str()) {
                    if let Ok(v) = u64::from_str_radix(s.trim_start_matches("0x"), 16) {
                        seen.push(v);
                    }
                }
            }
        }
        for s in 0..SLOT_COUNT {
            seen.push(Self::entry(obj, s).1);
        }
        let state_file = self.data.join("state.json");
        let last = std::fs::read_to_string(&state_file)
            .ok()
            .and_then(|t| serde_json::from_str::<Value>(&t).ok())
            .and_then(|v| v.get("last_soid").and_then(|x| x.as_str()).map(|s| s.to_string()))
            .and_then(|s| u64::from_str_radix(s.trim_start_matches("0x"), 16).ok())
            .unwrap_or(0);
        let mut soid = tables::FIRST_SOID.saturating_sub(1).max(last);
        for s in seen.iter().filter(|&&s| s >= tables::FIRST_SOID) {
            soid = soid.max(*s);
        }
        if soid == u64::MAX {
            // packed into an unsigned 64-bit instance field: max + 1 would not fit
            return Err(Refused::new("no more item instance IDs are available; nothing was written"));
        }
        let soid = soid + 1;
        if let Ok(d) = self.w(&self.data) {
            let _ = std::fs::create_dir_all(d);
        }
        self.write_atomic_text(&state_file, &serde_json::to_string(&json!({"last_soid": format!("{soid:#x}")})).unwrap())?;
        Ok(soid)
    }

    /// element_template: a decoded item element to start from (one without a talent grid).
    fn element_template(&mut self, rec: &Value) -> Result<Vec<u8>> {
        let (_, c) = self.character(rec)?;
        if let Some(items) = c.get("items").and_then(|x| x.as_array()) {
            for it in items {
                let Some(el_b64) = it.get("element").and_then(|x| x.as_str()) else { continue };
                let Ok(payload) = b64(el_b64) else { continue };
                let el = self.decode(codec::ITEM_TAG, &payload, "template", codec::ELEMENT_BYTES)?;
                if ru16(&el, GRID_AT) == 0xFFFF {
                    return Ok(el);
                }
            }
        }
        Err(Refused::new("the Guardian has no item to model a new one on"))
    }

    /// grids.apply: write a grid index and its active nodes into a decoded element.
    fn apply_grid(el: &mut [u8], grid: u32, active: &[u16]) {
        let mut nodes = [0u8; NODE_BYTES];
        for &a in active {
            if (a as usize) < NODE_BYTES {
                nodes[a as usize] = 1;
            }
        }
        wu16(el, GRID_AT, grid as u16);
        el[NODES_AT..NODES_AT + NODE_BYTES].copy_from_slice(&nodes);
    }

    /// item_quality: the stat curves' quality bonus at curve offset +0x20.
    pub fn item_quality(offset: i32) -> f64 {
        (offset as f64 / 10.0).clamp(-10.0, 25.0)
    }

    /// cap_item_level: an item above 400 becomes exactly 400. True if changed.
    fn cap_item_level(el: &mut [u8]) -> bool {
        let level = ri32(el, ITEM_LEVEL);
        let offset = i16::from_le_bytes([el[ITEM_CURVE], el[ITEM_CURVE + 1]]) as i32;
        if level as f64 + Self::item_quality(offset) <= tables::MAX_LIGHT_LEVEL as f64 {
            return false;
        }
        wi32(el, ITEM_LEVEL, tables::MAX_LIGHT_LEVEL as i32);
        el[ITEM_CURVE..ITEM_CURVE + 2].copy_from_slice(&0i16.to_le_bytes());
        true
    }

    /// best_roll: the given level and a best-but-same-options roll for a decoded element.
    fn best_roll(&self, el: &mut [u8], item_hash: u64, level: i32) -> bool {
        let mut changed = Self::cap_item_level(el);
        if ru16(el, GRID_AT) == 0xFFFF {
            return changed;
        }
        if ri32(el, ITEM_LEVEL) != level || i16::from_le_bytes([el[ITEM_CURVE], el[ITEM_CURVE + 1]]) != 0 {
            wi32(el, ITEM_LEVEL, level);
            el[ITEM_CURVE..ITEM_CURVE + 2].copy_from_slice(&0i16.to_le_bytes());
            changed = true;
        }
        if let Some(m) = &self.manifest {
            for node in m.upgrade_nodes.get(&item_hash).cloned().unwrap_or_default() {
                if (node as usize) < NODE_BYTES && el[NODES_AT + node as usize] != 0 {
                    el[NODES_AT + node as usize] = 0;
                    changed = true;
                }
            }
        }
        // Undo an earlier experiment that put Intellect/Discipline/Strength (keys 5, 6, 7)
        // into the definition stat lists at +0x88/+0x98.
        let count = ru16(el, ITEM_STAT_KEYS) as usize;
        if count > 0 && count <= 7 && ru32(el, ITEM_STAT_VALUES) as usize == count {
            let mut pairs: Vec<(u16, u32)> = Vec::new();
            for i in 0..count {
                pairs.push((ru16(el, ITEM_STAT_KEYS + 2 + 2 * i), ru32(el, ITEM_STAT_VALUES + 4 + 4 * i)));
            }
            let kept: Vec<(u16, u32)> = pairs.iter().copied().filter(|(k, _)| ![5, 6, 7].contains(k)).collect();
            if kept.len() != pairs.len() {
                el[ITEM_STAT_KEYS..ITEM_STAT_KEYS + 16].fill(0);
                el[ITEM_STAT_VALUES..ITEM_STAT_VALUES + 32].fill(0);
                wu16(el, ITEM_STAT_KEYS, kept.len() as u16);
                wu32(el, ITEM_STAT_VALUES, kept.len() as u32);
                for (i, (k, v)) in kept.iter().enumerate() {
                    wu16(el, ITEM_STAT_KEYS + 2 + 2 * i, *k);
                    wu32(el, ITEM_STAT_VALUES + 4 + 4 * i, *v);
                }
                changed = true;
            }
        }
        if el[ROLL_AT..ROLL_AT + ROLL_BYTES].iter().all(|&b| b == 0) {
            let mut step: i64 = 1;
            if let Some(m) = &self.manifest {
                for &n in m.random_options.get(&item_hash).unwrap_or(&Vec::new()) {
                    step = step * n as i64 / gcd(step, n as i64);
                }
            }
            let best = 255 - 255 % step.max(1);
            if best >= 200 {
                el[ROLL_AT..ROLL_AT + ROLL_BYTES].fill(best as u8);
                changed = true;
            }
        }
        changed
    }

    /// give_currency: account currencies through the responder's account-stack command.
    fn give_currency(&mut self, d: &ItemDef, quantity: i64) -> RouteResult<Value> {
        let rec = self.read_store()?;
        self.require_signed_in(&rec)?;
        let Some(&slot) = tables::ACCOUNT_CURRENCY.iter().find(|(b, _)| *b == d.bucket.unwrap_or(0)).map(|(_, s)| s) else {
            return Err(Refused::new("unknown currency").into());
        };
        let held = rec
            .get("account")
            .and_then(|a| a.get("slots"))
            .and_then(|s| s.get(slot.to_string()));
        let have = match held.and_then(|h| h.as_array()) {
            Some(h) if h.first().and_then(|x| x.as_u64()) == Some(d.content as u64) => {
                h.get(1).and_then(|x| x.as_i64()).unwrap_or(0)
            }
            _ => 0,
        };
        let cap = if d.stack > 1 { d.stack as i64 } else { ACCOUNT_GIVE_CAP };
        let total = (have + quantity).clamp(0, cap);
        let mut r = self.control(&format!("account-stack {slot} {} {total}", d.content))?;
        if let Some(msg) = r.get("message").and_then(|x| x.as_str()).map(|s| s.to_string()) {
            r["message"] = json!(format!("{}: {have} -> {total}. {msg}", d.name));
        }
        Ok(r)
    }

    /// give: put `quantity` of `content` into the Guardian's inventory at `level`.
    pub fn give(&mut self, content: u32, quantity: i64, level: i32) -> RouteResult<Value> {
        self.run_files.fresh();
        if !(1..=MAX_GIVE_QUANTITY).contains(&quantity) {
            return Err(Refused::new(format!("quantity must be between 1 and {MAX_GIVE_QUANTITY}")).into());
        }
        let Some(d) = self.items.get(&content).cloned() else {
            return Err(Refused::new(format!("item {content} is not in the item table")).into());
        };
        if d.bucket.map(|b| tables::ACCOUNT_CURRENCY.iter().any(|(cb, _)| *cb == b)).unwrap_or(false) {
            return self.give_currency(&d, quantity);
        }
        if let Some(blocked) = &d.blocked {
            return Err(Refused::new(blocked.clone()).into());
        }
        if !d.givable {
            return Err(Refused::new(format!(
                "{} items cannot be given yet (stage 1 covers what the character carries)",
                d.slot
            ))
            .into());
        }
        let rec = self.read_store()?;
        self.require_signed_in(&rec)?;
        let mut obj = self.current_profile(&rec)?;
        let Some(bucket) = d.bucket else {
            return Err(Refused::new(format!("{} items cannot be given yet", d.slot)).into());
        };
        let Some((first, count, _)) = tables::bucket_range(bucket) else {
            return Err(Refused::new(format!("{} items cannot be given yet", d.slot)).into());
        };
        let mut slots = first..first + count;
        let label = if d.name.is_empty() { format!("Item #{content}") } else { d.name.clone() };
        // Class-locked gear belongs to one class: never put a Hunter's cloak on a Titan.
        if tables::CLASS_NAMES.contains(&d.cls.as_str()) {
            let mine = self.guardian_class(&obj);
            let what = if d.slot == "Subclass" { "subclass" } else { "gear" };
            let Some(mine) = mine else {
                return Err(Refused::new(format!(
                    "{label} is {} {what}, and your Guardian's class is not known yet: nothing class-locked is given until it is",
                    d.cls
                ))
                .into());
            };
            if mine != d.cls {
                return Err(Refused::new(format!("{label} is {} {what}; your Guardian is a {mine}", d.cls)).into());
            }
        }
        if d.instanced {
            let slot = (slots.clone()).find(|&s| Self::entry(&obj, s as usize).0 == 0xFFFF)
                .map(|s| s as usize);
            let Some(slot) = slot else {
                return Err(Refused::new(format!("{} is full: remove something first", d.slot)).into());
            };
            let soid = self.next_soid(&rec, &obj)?;
            let mut el = self.element_template(&rec)?;
            wu64(&mut el, 0x00, soid);
            wi32(&mut el, ITEM_LEVEL, level);
            Self::cap_item_level(&mut el);
            wu16(&mut el, ITEM_CONTENT, content as u16);
            // Its talent grid with the default nodes.
            let hash_u = u64::from_str_radix(d.hash.trim_start_matches("0x"), 16).unwrap_or(0);
            if let Some(m) = &self.manifest {
                if let Some((grid, active)) = m.grid_for(hash_u) {
                    Self::apply_grid(&mut el, grid, &active);
                }
            }
            if let Some(m) = &self.manifest {
                if let Some((index, cap, _)) = m.grid_progression(hash_u) {
                    wu32(&mut el, ITEM_PROGRESS, cap as u32);
                    wu16(&mut el, ITEM_PROGRESS_INDEX, index as u16);
                }
            }
            self.best_roll(&mut el, hash_u, level);
            let e = SLOTS + SLOT_STRIDE * slot;
            wu16(&mut obj, e, content as u16);
            wu64(&mut obj, e + 8, soid);
            wu32(&mut obj, e + 0x10, 0);
            return Ok(self.push(&obj, Some((soid, el)), &format!("{label} given ({}, slot {slot})", d.slot))?);
        }
        let slot = (slots.clone()).find(|&s| u32::from(Self::entry(&obj, s as usize).0) == content)
            .map(|s| s as usize);
        let have = slot.map(|s| Self::entry(&obj, s).2).unwrap_or(0) as i64;
        let slot = match slot {
            Some(s) => s,
            None => (slots).find(|&s| Self::entry(&obj, s as usize).0 == 0xFFFF)
                .map(|s| s as usize)
                .ok_or_else(|| Refused::new(format!("{} is full: remove something first", d.slot)))?,
        };
        let total = (have + quantity.max(1)).min((d.stack.max(1)) as i64);
        let e = SLOTS + SLOT_STRIDE * slot;
        wu16(&mut obj, e, content as u16);
        wu64(&mut obj, e + 8, 0);
        wu32(&mut obj, e + 0x10, total as u32);
        Ok(self.push(&obj, None, &format!("{label} x{total} ({})", d.slot))?)
    }

    /// remove: take the held item out of its slot.
    pub fn remove(&mut self, slot: usize) -> RouteResult<Value> {
        self.run_files.fresh();
        let rec = self.read_store()?;
        self.require_signed_in(&rec)?;
        let mut obj = self.current_profile(&rec)?;
        if slot >= SLOT_COUNT {
            return Err(Refused::new("no such slot").into());
        }
        let (content, inst, _) = Self::entry(&obj, slot);
        if content == 0xFFFF {
            return Err(Refused::new("that slot is already empty").into());
        }
        if inst != 0 && Self::equipped(&obj).contains(&inst) {
            return Err(Refused::new("that item is equipped: equip something else in the game first").into());
        }
        let empty = (0..SLOT_COUNT).find(|&s| Self::entry(&obj, s).0 == 0xFFFF);
        let e = SLOTS + SLOT_STRIDE * slot;
        if let Some(x) = empty {
            let x = SLOTS + SLOT_STRIDE * x;
            let bytes: Vec<u8> = obj[x..x + SLOT_STRIDE].to_vec();
            obj[e..e + SLOT_STRIDE].copy_from_slice(&bytes);
        } else {
            let mut fill = vec![0xFF, 0xFF];
            fill.extend(std::iter::repeat_n(0u8, 30));
            obj[e..e + SLOT_STRIDE].copy_from_slice(&fill);
        }
        let name = self.items.get(&(content as u32)).map(|d| d.name.clone())
            .filter(|n| !n.is_empty()).unwrap_or_else(|| format!("Item #{content}"));
        Ok(self.push(&obj, None, &format!("{name} removed"))?)
    }

    /// equip: point the item's equipped-array entry at it.
    pub fn equip(&mut self, slot: usize) -> RouteResult<Value> {
        self.run_files.fresh();
        let rec = self.read_store()?;
        self.require_signed_in(&rec)?;
        let mut obj = self.current_profile(&rec)?;
        let (index, inst, d) = {
            let (i, s, d) = self.check_equip(&obj, slot, None)?;
            (i, s, d.clone())
        };
        let label = if d.name.is_empty() { format!("Item #{}", d.content) } else { d.name.clone() };
        if Self::equipped(&obj)[index] == inst {
            return Ok(json!({"ok": true, "message": format!("{label} is already equipped")}));
        }
        if !self.responder_running_fresh() {
            return Err(Refused::new("the game's servers are not running: launch the game first").into());
        }
        let push_path = self.push_path();
        if !push_path.as_os_str().is_empty() && push_path.exists() {
            return Err(Refused::new(
                "the last change is still waiting for the game (is it signed in?). Try again in a moment",
            )
            .into());
        }
        let backup = self.backup_store("pre-equip")?;
        wu64(&mut obj, EQUIPPED + 8 * index, inst);
        let mut result = self.push(&obj, None, &format!("{label} equipped in {} (slot {slot})", d.slot))?;
        result["backup"] = json!(backup.to_string_lossy());
        Ok(result)
    }

    /// keep: copy the current Guardian's store files into the saved copy.
    pub fn keep(&mut self) -> RouteResult<Value> {
        let push_path = self.push_path();
        if !push_path.as_os_str().is_empty() && push_path.exists() {
            return Err(Refused::new("a change is still waiting for the game: keep it once it has been delivered").into());
        }
        self.read_store()?;
        self.run_files.fresh();
        let parent = self.saved_dir.parent().map(|p| p.to_path_buf()).unwrap_or_else(|| self.data.clone());
        if let Ok(parent) = self.w(&parent) {
            let _ = std::fs::create_dir_all(&parent);
        }
        // A staging folder a dead run left behind is swept; ours gets a unique name (the
        // Python's TemporaryDirectory) and is removed on every exit, error included.
        if let Ok(rd) = std::fs::read_dir(&parent) {
            for e in rd.flatten() {
                if e.file_name().to_string_lossy().starts_with(".saving-") {
                    if let Ok(p) = self.w(&e.path()) {
                        let _ = std::fs::remove_dir_all(p);
                    }
                }
            }
        }
        let unique = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let stage = parent.join(format!(".saving-{}-{unique}", std::process::id()));
        let copy = stage.join("copy");
        let result = (|| -> Result<()> {
            self.stage_store(&copy)?;
            let stamp = local_now_stamp();
            let previous = if self.saved_dir.is_dir() {
                Some(self.move_to_backup(&self.saved_dir, &stamp)?)
            } else {
                None
            };
            let (copy, saved) = match (self.w(&copy), self.w(&self.saved_dir)) {
                (Ok(c), Ok(s)) => (c, s),
                _ => return Err(Refused::new("hosted: that path is outside this session's own files, nothing was written")),
            };
            if let Err(e) = std::fs::rename(&copy, &saved) {
                if let Some(prev) = &previous {
                    if !saved.exists() {
                        if let (Ok(p), Ok(s)) = (self.w(prev), self.w(&self.saved_dir)) {
                            let _ = std::fs::rename(p, s);
                        }
                    }
                }
                return Err(Refused::new(format!("cannot keep the Guardian: {e}")));
            }
            Ok(())
        })();
        if let Ok(stage) = self.w(&stage) {
            let _ = std::fs::remove_dir_all(stage);
        }
        result?;
        if self.hosted {
            self.prune_backups(State::BACKUP_KEEP_HOSTED_PUB);
        }
        Ok(json!({"ok": true,
            "message": "Kept: this Guardian is copied to saved-guardian (the previous copy is in saved-guardian-backups)"}))
    }

    /// select_key: the character the page picked.
    /// select_key: the character the page picked (the key itself, or None). Hosted mode takes only
    /// a name the store already has.
    pub fn select_key(&mut self, key: Option<&Value>) -> RouteResult<Option<String>> {
        let key = key.and_then(|v| v.as_str());
        if !self.hosted {
            let k = key.filter(|s| !s.is_empty()).map(str::to_string);
            self.selected = k.clone();
            return Ok(k);
        }
        let Some(key) = key.filter(|s| !s.is_empty()) else {
            self.selected = None;
            return Ok(None);
        };
        let re = regex::Regex::new(r"^[A-Za-z0-9_.-]{1,64}$").unwrap();
        if !re.is_match(key) {
            return Err(Refused::new("no such character").into());
        }
        let rec = self.read_store()?;
        let exists = rec
            .get("characters")
            .and_then(|c| c.as_object())
            .map(|m| m.keys().any(|k| k.to_lowercase() == key.to_lowercase()))
            .unwrap_or(false);
        if !exists {
            return Err(Refused::new("no such character").into());
        }
        self.selected = Some(key.to_string());
        Ok(Some(key.to_string()))
    }
}

impl State {
    pub const BACKUP_KEEP_HOSTED_PUB: usize = 3;
}

// ── audit ────────────────────────────────────────────────────────────────────────────────────
impl State {
    fn audit_key(&mut self) -> Option<String> {
        let rec = self.read_store().ok()?;
        self.character(&rec).ok().map(|(k, _)| k)
    }

    pub(crate) fn audit_slot_item(&mut self, slot: i64) -> String {
        let Ok(rec) = self.read_store() else { return format!("slot:{slot}") };
        let Ok(obj) = self.current_profile(&rec) else { return format!("slot:{slot}") };
        if slot < 0 || slot as usize >= SLOT_COUNT {
            return format!("slot:{slot}");
        }
        let content = Self::entry(&obj, slot as usize).0;
        let h = self.items.get(&(content as u32)).map(|d| d.hash.clone());
        match h {
            Some(h) if !h.is_empty() => format!("content:{content} hash:{h}"),
            _ => format!("content:{content}"),
        }
    }

    /// audited: run `f` and log the request with its result.
    pub fn audited<F>(&mut self, action: &str, item: String, f: F) -> RouteResult<Value>
    where
        F: FnOnce(&mut State) -> RouteResult<Value>,
    {
        let key = self.audit_key();
        match f(self) {
            Ok(out) => {
                let refused = out.get("ok").and_then(|x| x.as_bool()) == Some(false);
                let result = if refused {
                    format!("refused: {}", out.get("error").and_then(|x| x.as_str()).unwrap_or(""))
                } else {
                    "ok".to_string()
                };
                audit(action, key.as_deref(), Some(&item), &result);
                Ok(out)
            }
            Err(Fail::Refused(e)) => {
                audit(action, key.as_deref(), Some(&item), &format!("refused: {e}"));
                Err(Fail::Refused(e))
            }
            Err(Fail::BadRequest(e)) => {
                audit(action, key.as_deref(), Some(&item), &format!("refused: {e}"));
                Err(Fail::BadRequest(e))
            }
            Err(Fail::Busy(e)) => {
                audit(action, key.as_deref(), Some(&item), &format!("refused: {e}"));
                Err(Fail::Busy(e))
            }
            Err(e) => {
                audit(action, key.as_deref(), Some(&item), "error");
                Err(e)
            }
        }
    }
}

// ── talents ──────────────────────────────────────────────────────────────────────────────────
impl State {
    /// held_element: (instance, decoded element, item definition) of the held item in `slot`.
    fn held_element(&mut self, rec: &Value, obj: &[u8], slot: i64) -> RouteResult<(u64, Vec<u8>, ItemDef)> {
        let (content, inst, _) = State::entry_at(obj, slot)?;
        if content == 0xFFFF || inst == 0 {
            return Err(Refused::new("that slot holds no single item").into());
        }
        let (_, c) = self.character(rec)?;
        let it = c
            .get("items")
            .and_then(|x| x.as_array())
            .and_then(|arr| {
                arr.iter().find(|i| {
                    i.get("soid").and_then(|s| s.as_str())
                        .and_then(|s| u64::from_str_radix(s.trim_start_matches("0x"), 16).ok())
                        == Some(inst)
                })
            });
        let Some(it) = it else {
            return Err(Refused::new("the store has no copy of that item yet (pick it up in game first)").into());
        };
        let payload = b64(it.get("element").and_then(|x| x.as_str()).unwrap_or(""))?;
        let el = self.decode(codec::ITEM_TAG, &payload, "item", codec::ELEMENT_BYTES)?;
        let d = self.items.get(&(content as u32)).cloned().unwrap_or(ItemDef {
            content: u32::from(content),
            hash: String::new(),
            name: String::new(),
            bucket: None,
            slot: String::new(),
            tier: 0,
            rarity: String::new(),
            cls: String::new(),
            instanced: false,
            equippable: false,
            stack: 0,
            kind: 0,
            givable: false,
            item_type: String::new(),
            about: String::new(),
            damage: String::new(),
            stats: Vec::new(),
            icon_file: String::new(),
            banner_file: String::new(),
            item_bucket: String::new(),
            place: String::new(),
            works: None,
            problems: None,
            blocked: None,
        });
        Ok((inst, el, d))
    }

    /// talent_grid: the perk columns of a held item.
    pub fn talent_grid(&mut self, slot: i64) -> RouteResult<Value> {
        if self.hosted && !(0..SLOT_COUNT as i64).contains(&slot) {
            return Err(Refused::new("no such slot").into());
        }
        let rec = self.read_store()?;
        let obj = self.current_profile(&rec)?;
        let (inst, el, d) = self.held_element(&rec, &obj, slot)?;
        let grid = ru16(&el, GRID_AT);
        if grid == 0xFFFF {
            return Err(Refused::new(format!(
                "{} has no perks to choose",
                if d.name.is_empty() { "this item".to_string() } else { d.name.clone() }
            ))
            .into());
        }
        let active = &el[NODES_AT..NODES_AT + NODE_BYTES];
        let hash_u = u64::from_str_radix(d.hash.trim_start_matches("0x"), 16).unwrap_or(0);
        let nodes = self
            .manifest
            .as_ref()
            .map(|m| m.grid_nodes_for_item(hash_u).to_vec())
            .unwrap_or_default();
        let sets = self
            .manifest
            .as_ref()
            .and_then(|m| m.sets_of_index(grid as u32))
            .unwrap_or_default();
        let set_len = sets.keys().max().map(|m| *m + 1).unwrap_or(0);
        let mut columns: std::collections::BTreeMap<i64, Vec<Value>> = std::collections::BTreeMap::new();
        for n in &nodes {
            let i = n.index;
            if n.column < 0 || !(0..36).contains(&i) || i >= set_len {
                continue;
            }
            let sid = sets.get(&i).copied().unwrap_or(tables::NO_SET);
            let same = sets.values().filter(|&&x| x == sid).count();
            let choice = sid != tables::NO_SET && same > 1;
            columns.entry(n.column).or_default().push(json!({
                "node": n.index,
                "column": n.column,
                "row": n.row,
                "name": if n.name.is_empty() { format!("Node {i}") } else { n.name.clone() },
                "about": n.about,
                "icon": n.icon,
                "active": active.get(i as usize).copied().unwrap_or(0) != 0,
                "choice": choice,
            }));
        }
        for col in columns.values_mut() {
            col.sort_by_key(|n| n.get("row").and_then(|x| x.as_i64()).unwrap_or(0));
        }
        Ok(json!({
            "slot": slot,
            "instance": format!("{inst:#x}"),
            "name": d.name,
            "grid": grid,
            "columns": columns.into_values().collect::<Vec<_>>(),
        }))
    }

    /// choose_talent: pick a perk node through the responder's talent command.
    pub fn choose_talent(&mut self, slot: i64, node: i64) -> RouteResult<Value> {
        self.run_files.fresh();
        if self.hosted && !(0..SLOT_COUNT as i64).contains(&slot) {
            return Err(Refused::new("no such slot").into());
        }
        let rec = self.read_store()?;
        self.require_signed_in(&rec)?;
        let obj = self.current_profile(&rec)?;
        let (inst, el, d) = self.held_element(&rec, &obj, slot)?;
        let grid = ru16(&el, GRID_AT);
        if grid == 0xFFFF {
            return Err(Refused::new(format!(
                "{} has no perks to choose",
                if d.name.is_empty() { "this item".to_string() } else { d.name.clone() }
            ))
            .into());
        }
        if !(0..36).contains(&node) {
            return Err(Refused::new("no such perk").into());
        }
        if el[NODES_AT + node as usize] != 0 {
            return Ok(json!({"ok": true, "message": "already active"}));
        }
        self.backup_store("pre-talent")?;
        let mut r = self.control(&format!("talent {inst:#x} {node}"))?;
        r["message"] = json!(format!(
            "{}: perk chosen, sent to the game",
            if d.name.is_empty() { "Item".to_string() } else { d.name.clone() }
        ));
        Ok(r)
    }
}

// ── item maker ───────────────────────────────────────────────────────────────────────────────
impl State {
    /// open_item_maker: start lab/item-maker/item_maker.py unless its page is up already.
    pub fn open_item_maker(&mut self) -> RouteResult<Value> {
        if self.hosted {
            return Err(Refused::new("not available on Our servers").into());
        }
        if answers_port(self.maker_port) {
            return Ok(json!({"ok": true, "url": format!("http://127.0.0.1:{}", self.maker_port)}));
        }
        // The maker is the Python tool in lab/item-maker; it needs a Python. Prefer the release's
        // bundled one, then PATH.
        let script = self
            .repo
            .as_ref()
            .map(|r| r.join("lab/item-maker/item_maker.py"))
            .unwrap_or_default();
        if !script.is_file() {
            return Err(Refused::new("the item maker is not in this copy").into());
        }
        let python = maker_python(&self.repo);
        let mut child = std::process::Command::new(&python)
            .args(["-I"])
            .arg(&script)
            .args(["--no-browser", "--parent", &std::process::id().to_string()])
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map_err(|e| Refused::new(format!("the item maker did not start: {e}")))?;
        let until = std::time::Instant::now() + std::time::Duration::from_secs(15);
        loop {
            if answers_port(self.maker_port) {
                // Keep the child handle so it is not reaped weirdly; it ends with --parent.
                std::mem::forget(child);
                return Ok(json!({"ok": true, "url": format!("http://127.0.0.1:{}", self.maker_port)}));
            }
            match child.try_wait() {
                Ok(Some(_)) => return Err(Refused::new("the item maker did not start").into()),
                Ok(None) => {}
                Err(_) => {}
            }
            if std::time::Instant::now() > until {
                let _ = child.kill();
                return Err(Refused::new("the item maker did not start").into());
            }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
    }
}

fn answers_port(port: u16) -> bool {
    std::net::TcpStream::connect_timeout(
        &std::net::SocketAddr::new(std::net::IpAddr::from([127, 0, 0, 1]), port),
        std::time::Duration::from_millis(300),
    )
    .is_ok()
}

fn maker_python(repo: &Option<PathBuf>) -> String {
    let _ = repo; // only the Windows branch below reads it
    if let Some(p) = paths::env("D1_PYTHON") {
        return p;
    }
    #[cfg(windows)]
    {
        if let Some(r) = repo {
            for cand in [r.join("bin/python/pythonw.exe"), r.join("bin/python/python.exe")] {
                if cand.is_file() {
                    return cand.to_string_lossy().into_owned();
                }
            }
        }
        "pythonw".to_string()
    }
    #[cfg(not(windows))]
    {
        "python3".to_string()
    }
}

fn gcd(a: i64, b: i64) -> i64 {
    if b == 0 { a.abs() } else { gcd(b, a % b) }
}

// ── codec env: the eboot and packages the oracle reads ───────────────────────────────────────
pub fn prepare_codec_env(state: &State) {
    // d1-oracle's Image::open_default reads $D1_EBOOT; oodle reads $D1_PKGDIR (PATH-separated).
    let run = state.run_files.get();
    let (elf, _) = paths::eboot_choice(&run);
    // Always point at the discovered ELF: the run's own choice wins, as the Python's per-call env
    // did. A SELF file fails inside the oracle with its own message.
    std::env::set_var("D1_EBOOT", &elf);
    if paths::env("D1_PKGDIR").is_none() {
        let game = paths::location("game")
            .or_else(|| paths::env("D1_GAME").map(PathBuf::from))
            .unwrap_or_else(|| state.data.clone());
        let dirs = paths::package_dirs(&game);
        let run_pkg = run.get("D1_PKGDIR").map(PathBuf::from);
        let chosen: Vec<PathBuf> = if let Some(rp) = run_pkg {
            if rp.components().count() > 1 { vec![rp] } else { dirs.clone() }
        } else {
            dirs.clone()
        };
        if !chosen.is_empty() {
            if let Ok(joined) = std::env::join_paths(&chosen) {
                std::env::set_var("D1_PKGDIR", joined);
            }
        }
    }
}
