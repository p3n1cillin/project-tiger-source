//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! The state behind every route: the player store read the way item_manager.py reads it, the
//! profile/item codec calls, the push and control files, and every action the page and the
//! /D1/Platform API can take. One thread owns this (see serve.rs), which is what item_manager.py's
//! global LOCK did for its oracle subprocesses.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::io::Write;
use std::path::{Path, PathBuf};

use base64::Engine;
use serde_json::{json, Value};

use crate::codec::{self, Codec};
use crate::error::{Busy, Fail, Refused, Result, RouteResult};
use crate::paths::{self, RunFiles};
use crate::tables::{self, ItemDef, Manifest};

// ── little-endian readers/writers over the decoded objects ───────────────────────────────────
pub fn ru16(b: &[u8], at: usize) -> u16 {
    u16::from_le_bytes([b[at], b[at + 1]])
}
pub fn ru32(b: &[u8], at: usize) -> u32 {
    u32::from_le_bytes([b[at], b[at + 1], b[at + 2], b[at + 3]])
}
pub fn ri32(b: &[u8], at: usize) -> i32 {
    i32::from_le_bytes([b[at], b[at + 1], b[at + 2], b[at + 3]])
}
pub fn ru64(b: &[u8], at: usize) -> u64 {
    u64::from_le_bytes(b[at..at + 8].try_into().unwrap())
}
pub fn rf32(b: &[u8], at: usize) -> f32 {
    f32::from_le_bytes([b[at], b[at + 1], b[at + 2], b[at + 3]])
}
pub fn wu16(b: &mut [u8], at: usize, v: u16) {
    b[at..at + 2].copy_from_slice(&v.to_le_bytes());
}
pub fn wu32(b: &mut [u8], at: usize, v: u32) {
    b[at..at + 4].copy_from_slice(&v.to_le_bytes());
}
pub fn wi32(b: &mut [u8], at: usize, v: i32) {
    b[at..at + 4].copy_from_slice(&v.to_le_bytes());
}
pub fn wu64(b: &mut [u8], at: usize, v: u64) {
    b[at..at + 8].copy_from_slice(&v.to_le_bytes());
}
pub fn wf32(b: &mut [u8], at: usize, v: f32) {
    b[at..at + 4].copy_from_slice(&v.to_le_bytes());
}

pub const SLOTS: usize = 0x38;
pub const EQUIPPED: usize = 0x2B80;
pub const SLOT_STRIDE: usize = 32;
pub const SLOT_COUNT: usize = 340;
pub const ITEM_PROGRESS: usize = 0x38;
pub const ITEM_PROGRESS_INDEX: usize = 0x44;
pub(crate) const NODES_AT: usize = 0x5A;
pub(crate) const NODE_BYTES: usize = 36;
pub(crate) const ROLL_AT: usize = 0x7E;
pub(crate) const ROLL_BYTES: usize = 8;
pub(crate) const ITEM_LEVEL: usize = 0x18;
pub(crate) const ITEM_CURVE: usize = 0x20;
pub(crate) const ITEM_CONTENT: usize = 0x24;
pub(crate) const ITEM_XP: usize = 0x38;
pub(crate) const ITEM_STAT_KEYS: usize = 0x88;
pub(crate) const ITEM_STAT_VALUES: usize = 0x98;

// profile progression table (dress_guardian.py)
pub(crate) const PROG_COUNT: usize = 0x3660;
pub(crate) const PROG_AT: usize = 0x3664;
pub(crate) const PROG_STRIDE: usize = 16;
pub(crate) const PROG_SLOTS: usize = 127;
pub(crate) const LEVEL_PROGRESSION: u16 = 117;
pub(crate) const REQUIRED_PROGRESSIONS: [u16; 5] = [117, 118, 124, 249, 250];

// roster / peer / card offsets (dress_guardian.py): the literals 0x68/0x250 (pick-card) and
// 0x30/0x218 (pick-peer) are used inline in actions.rs, matching the Python's own literals.
pub(crate) const LOOK_CLASS_AT: usize = 0x0A;

// clan card (item_manager.py)
pub(crate) const CLAN_CARD_BYTES: usize = 0x50;
pub(crate) const CLAN_NAME_AT: usize = 0x10;
pub(crate) const CLAN_NAME_UNITS: usize = 27;
pub(crate) const CLAN_TAG_AT: usize = 0x46;
pub(crate) const CLAN_TAG_UNITS: usize = 5;
pub(crate) const CLAN_CARD_PREFIXES: [&str; 2] = ["f0t0-", "f2t0-"];

pub struct State {
    pub hosted: bool,
    pub port: u16,
    pub bind: String,
    // folders
    pub data: PathBuf,
    pub staging: PathBuf,
    pub manifest_dir: PathBuf,
    pub icons: PathBuf,
    pub tim_dir: PathBuf,
    pub work: PathBuf,
    pub saved_dir: PathBuf,
    pub backups: PathBuf,
    pub here: PathBuf,
    pub repo: Option<PathBuf>,
    pub run_files: RunFiles,
    // env-fixed paths (Python's _INITIAL_*: set once, env or empty)
    initial_store_dir: String,
    control_env: String,
    push_env: String,
    store_dir_default: PathBuf,
    // loaded data
    pub codec: Codec,
    pub manifest: Option<std::rc::Rc<Manifest>>,
    pub items: HashMap<u32, ItemDef>,
    /// Bumped whenever `items` is replaced, so cached views keyed on it invalidate.
    pub items_gen: u64,
    /// Last guardian() result and the fingerprint of every input it read.
    pub(crate) guardian_cache: Option<(u64, Value)>,
    /// responder_running's last answer; the check spawns tasklist (~0.5 s), so it is
    /// reused for a few seconds.
    responder_cache: Option<(std::time::Instant, bool)>,
    pub items_json: Vec<u8>,
    pub items_gzip: Vec<u8>,
    pub names: bool,
    pub names_message: String,
    // request state
    pub selected: Option<String>,
    // caches / misc
    pub tasklist_failed: bool,
    pub icon_ip: Option<String>,
    pub icon_down_until: i64,
    pub icon_missing: HashMap<String, i64>,
    pub clan_seen: Option<(Option<String>, Option<String>)>,
    pub maker_port: u16,
    eboot_self: bool,
}

// ── construction ─────────────────────────────────────────────────────────────────────────────
impl State {
    pub fn new(hosted: bool, port: u16, bind: String) -> Self {
        let data = paths::env("D1_ITEM_MANAGER_DATA")
            .map(PathBuf::from)
            .unwrap_or_else(|| paths::local(&["item-manager"]));
        let staging = if hosted {
            data.join("staging")
        } else {
            paths::location("staging").unwrap_or_else(|| data.join("staging"))
        };
        let manifest_dir = paths::env("D1_DIM_MANIFEST_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|| data.join("manifest"));
        let icons = data.join("icons");
        let here = std::env::current_exe()
            .ok()
            .and_then(|e| e.parent().map(|p| p.to_path_buf()))
            .unwrap_or_else(|| PathBuf::from("."));
        let repo = paths::repo_root();
        // TIM_DIR: env, else <here>/tim when that folder is there, else the checkout's
        // tools/item_manager/tim (the Python's HERE), else <data>/tim — tim_file() itself
        // decides whether anything is actually served from it.
        let tim = paths::env("D1_TIM_DIR").map(PathBuf::from).unwrap_or_else(|| {
            let beside = here.join("tim");
            if beside.is_dir() {
                beside
            } else if let Some(r) = &repo {
                let tool = r.join("tools/item_manager/tim");
                if tool.is_dir() {
                    return tool;
                }
                data.join("tim")
            } else {
                data.join("tim")
            }
        });
        let work = data.join("work");
        // A run that names no folder saves where the responder does by default (player_store.rs
        // default_dir): %LOCALAPPDATA%/ProjectTiger/player-store on Windows,
        // ~/.project-tiger (or the pre-rename folder)/player-store elsewhere.
        let store_dir_default = if cfg!(windows) {
            paths::local(&["player-store"])
        } else {
            paths::user_folder(&paths::home(), ".project-tiger", ".d1reimagined").join("player-store")
        };
        let run_files = RunFiles::new(staging.clone(), hosted);
        let eboot = paths::eboot_choice(&run_files.get()).0;
        let eboot_self = paths::is_self(&eboot);
        let mut codec = Codec::new();
        codec.load_disk(&data.join("decode-cache.bin"));
        if hosted {
            // ORACLE_TIMEOUT = 30 if HOSTED else None: a codec call may take 30 seconds.
            codec.set_emu_timeout(Some(std::time::Duration::from_secs(30)));
        }
        Self {
            hosted,
            port,
            bind,
            data: data.clone(),
            staging: staging.clone(),
            manifest_dir,
            icons,
            tim_dir: tim,
            work: work.clone(),
            saved_dir: data.join("saved-guardian"),
            backups: data.join("saved-guardian-backups"),
            here,
            repo,
            run_files,
            initial_store_dir: paths::env("D1_STORE_DIR").unwrap_or_default(),
            control_env: paths::env("D1_STORE_CONTROL").unwrap_or_default(),
            push_env: paths::env("D1_PROFILE_PUSH_FILE").unwrap_or_default(),
            store_dir_default,
            codec,
            manifest: None,
            items: HashMap::new(),
            items_gen: 0,
            guardian_cache: None,
            responder_cache: None,
            items_json: Vec::new(),
            items_gzip: Vec::new(),
            names: false,
            names_message: String::new(),
            selected: None,
            tasklist_failed: false,
            icon_ip: None,
            icon_down_until: 0,
            icon_missing: HashMap::new(),
            clan_seen: None,
            maker_port: paths::env("D1_ITEM_MAKER_PORT")
                .and_then(|v| v.parse().ok())
                .unwrap_or(8779),
            eboot_self,
        }
    }

    // ── paths (item_manager.py's _store_dir/_control_path/_push_path/_state_path) ──
    fn run(&self) -> HashMap<String, String> {
        self.run_files.get()
    }

    /// item_manager._store_dir: an env value (now or at start) wins over the run folder; the
    /// value itself is the one fixed at start (env or the responder's default).
    pub fn store_dir(&self) -> PathBuf {
        if !self.initial_store_dir.is_empty() || paths::env("D1_STORE_DIR").is_some() {
            // Python returns STORE_DIR: the start-time value, which is the default when the env
            // only appeared after start.
            return if self.initial_store_dir.is_empty() {
                self.store_dir_default.clone()
            } else {
                PathBuf::from(&self.initial_store_dir)
            };
        }
        if !self.hosted {
            if let Some(v) = self.run().get("D1_STORE_DIR") {
                return PathBuf::from(v);
            }
        }
        self.store_dir_default.clone()
    }

    pub fn control_path(&self) -> PathBuf {
        if !self.control_env.is_empty() || paths::env("D1_STORE_CONTROL").is_some() {
            return PathBuf::from(&self.control_env);
        }
        if self.hosted {
            return PathBuf::new();
        }
        self.run()
            .get("D1_STORE_CONTROL")
            .map(PathBuf::from)
            .unwrap_or_default()
    }

    pub fn push_path(&self) -> PathBuf {
        if !self.push_env.is_empty() || paths::env("D1_PROFILE_PUSH_FILE").is_some() {
            return PathBuf::from(&self.push_env);
        }
        if self.hosted {
            return PathBuf::new();
        }
        self.run()
            .get("D1_PROFILE_PUSH_FILE")
            .map(PathBuf::from)
            .unwrap_or_default()
    }

    pub(crate) fn state_path(&self) -> PathBuf {
        let ctrl = self.control_path();
        if ctrl.as_os_str().is_empty() {
            return PathBuf::new();
        }
        // os.path.splitext(ctrl)[0] + ".state.json": with_extension does the same on the file name.
        ctrl.with_extension("state.json")
    }

    pub(crate) fn name_file(&self) -> PathBuf {
        self.store_dir().join("guardian-name.json")
    }

    pub(crate) fn guardians_dir(&self) -> PathBuf {
        self.store_dir().join("guardians")
    }

    pub(crate) fn guardian_swap(&self) -> PathBuf {
        self.store_dir().join("guardian-swap.json")
    }

    // ── the store ──
    pub fn store_file(&self) -> Result<PathBuf> {
        let dir = self.store_dir();
        let mut files: Vec<String> = Vec::new();
        if dir.is_dir() {
            if let Ok(rd) = std::fs::read_dir(&dir) {
                for e in rd.flatten() {
                    let n = e.file_name().to_string_lossy().to_string();
                    if n.starts_with("account-") && n.ends_with(".json") {
                        files.push(n);
                    }
                }
            }
        }
        files.sort();
        if files.is_empty() {
            if self.hosted {
                return Err(Refused::new(
                    "No Guardian is saved for this session yet: sign in to the game once first.",
                ));
            }
            return Err(Refused::new(format!(
                "No local Guardian store found yet in {}. In Destiny.exe Settings -> Servers choose 'This PC', \
                 launch Orbit, and sign in once (Item Manager works with This PC servers, not Our servers).",
                dir.display()
            )));
        }
        Ok(dir.join(&files[0]))
    }

    pub fn read_store(&self) -> Result<Value> {
        for _ in 0..5 {
            match std::fs::read_to_string(self.store_file()?) {
                Ok(text) => match serde_json::from_str::<Value>(&text) {
                    Ok(v) => return Ok(v),
                    Err(_) => std::thread::sleep(std::time::Duration::from_millis(200)),
                },
                Err(e) if matches!(e.kind(), std::io::ErrorKind::PermissionDenied | std::io::ErrorKind::NotFound) => {
                    std::thread::sleep(std::time::Duration::from_millis(200))
                }
                Err(_) => std::thread::sleep(std::time::Duration::from_millis(200)),
            }
        }
        Err(Refused::new("the player store could not be read"))
    }

    pub fn signed_in(&self) -> Option<String> {
        let state_file = self.state_path();
        if state_file.as_os_str().is_empty() {
            return None;
        }
        let text = std::fs::read_to_string(state_file).ok()?;
        let v: Value = serde_json::from_str(&text).ok()?;
        let key = v
            .get("guardian")
            .or_else(|| v.get("character"))
            .and_then(|x| x.as_str())?;
        Some(key.to_lowercase())
    }

    /// (key, character object): the page's pick, else the signed-in one, else `playing`, else first.
    pub fn character<'a>(&self, rec: &'a Value) -> Result<(String, &'a Value)> {
        let chars = rec.get("characters").and_then(|c| c.as_object());
        let Some(chars) = chars else {
            return Err(Refused::new("the store has no character yet"));
        };
        if chars.is_empty() {
            return Err(Refused::new("the store has no character yet"));
        }
        let keys: HashMap<String, String> = chars
            .keys()
            .map(|k| (k.to_lowercase(), k.clone()))
            .collect();
        let want = self
            .selected
            .clone()
            .or_else(|| self.signed_in())
            .or_else(|| rec.get("playing").and_then(|x| x.as_str()).map(|s| s.to_string()));
        let key = want
            .and_then(|w| keys.get(&w.to_lowercase()).cloned())
            .unwrap_or_else(|| chars.keys().cloned().collect::<Vec<_>>().into_iter().min().unwrap());
        Ok((key.clone(), &chars[&key]))
    }

    pub fn require_signed_in(&self, rec: &Value) -> Result<String> {
        let (key, _) = self.character(rec)?;
        if let Some(on) = self.signed_in() {
            if key.to_lowercase() != on {
                return Err(Refused::new(format!(
                    "that change is for {key}, but the game is signed in as {on}: \
                     sign in as this character to change it (changes only go to the character you are playing)"
                )));
            }
        }
        Ok(key)
    }

    /// `_plain_eboot`: the encrypted dump file is refused with the setup message, as the Python's
    /// per-call check did.
    fn check_eboot(&self) -> Result<()> {
        if self.eboot_self {
            return Err(Refused::new(paths::SELF_MESSAGE));
        }
        Ok(())
    }

    // ── the codec boundary ──
    pub(crate) fn decode(&mut self, tag: u32, payload: &[u8], name: &str, size: usize) -> Result<Vec<u8>> {
        self.check_eboot()?;
        self.codec.decode(tag, payload, name, size)
    }

    pub(crate) fn decode_any(&mut self, tag: u32, payload: &[u8], name: &str) -> Result<Vec<u8>> {
        self.check_eboot()?;
        self.codec.decode_any(tag, payload, name)
    }

    pub(crate) fn encode(&mut self, tag: u32, obj: &[u8], name: &str) -> Result<Vec<u8>> {
        self.check_eboot()?;
        self.codec.encode(tag, obj, name)
    }

    pub fn current_profile(&mut self, rec: &Value) -> Result<Vec<u8>> {
        let (_, c) = self.character(rec)?;
        let Some(p) = c.get("profile").and_then(|x| x.as_str()) else {
            return Err(Refused::new("the store has no profile yet: sign in first"));
        };
        let payload = b64(p)?;
        self.decode(codec::PROFILE_TAG, &payload, "profile", codec::PROFILE_BYTES)
    }

    // ── profile slot helpers ──
    pub fn entry(obj: &[u8], slot: usize) -> (u16, u64, u32) {
        let e = SLOTS + SLOT_STRIDE * slot;
        (ru16(obj, e), ru64(obj, e + 8), ru32(obj, e + 0x10))
    }

    /// entry() with Python's slot arithmetic: the byte offset is SLOTS + 32*slot as a signed
    /// value, and struct.unpack_from accepts a negative offset (counted from the end). Out of
    /// range is the struct.error the Python lets escape to a 500.
    pub fn entry_at(obj: &[u8], slot: i64) -> RouteResult<(u16, u64, u32)> {
        fn at(obj: &[u8], off: i64, need: usize) -> RouteResult<usize> {
            let mut o = off;
            if o < 0 {
                o += obj.len() as i64;
            }
            if o < 0 || o + need as i64 > obj.len() as i64 {
                // CPython's struct.error: type name is "error", so _fail renders "error: <msg>".
                return Err(Fail::Other(anyhow::anyhow!(
                    "error: unpack_from requires a buffer of at least {} bytes for unpacking {} bytes at offset {} (actual buffer size is {})",
                    o + need as i64,
                    need,
                    off,
                    obj.len()
                )));
            }
            Ok(o as usize)
        }
        let e = SLOTS as i64 + SLOT_STRIDE as i64 * slot;
        let c = at(obj, e, 2)?;
        let i = at(obj, e + 8, 8)?;
        let n = at(obj, e + 0x10, 4)?;
        Ok((ru16(obj, c), ru64(obj, i), ru32(obj, n)))
    }

    pub fn equipped(obj: &[u8]) -> Vec<u64> {
        (0..20).map(|i| ru64(obj, EQUIPPED + 8 * i)).collect()
    }

    pub fn instance_slot(obj: &[u8], inst: u64) -> Option<usize> {
        (0..SLOT_COUNT).find(|&s| Self::entry(obj, s).1 == inst)
    }

    pub fn bucket_of_slot(slot: usize) -> Option<u32> {
        tables::BUCKETS
            .iter()
            .find(|(_, (first, count, scope))| *scope == 0 && *first as usize <= slot && slot < (*first + *count) as usize)
            .map(|(b, _)| *b)
    }

    // ── equip checks ──
    fn gear_class(&self, obj: &[u8]) -> Option<String> {
        for inst in Self::equipped(obj).into_iter().take(6) {
            if inst == 0 {
                continue;
            }
            let Some(s) = Self::instance_slot(obj, inst) else { continue };
            let content = Self::entry(obj, s).0;
            if let Some(cls) = self.items.get(&u32::from(content)).map(|d| d.cls.clone()) {
                if tables::CLASS_NAMES.contains(&cls.as_str()) {
                    return Some(cls);
                }
            }
        }
        None
    }

    pub fn guardian_class(&self, obj: &[u8]) -> Option<String> {
        if let Some(g) = self.gear_class(obj) {
            return Some(g);
        }
        if obj.len() > LOOK_CLASS_AT {
            let cls = obj[LOOK_CLASS_AT] as usize;
            if cls < tables::CLASS_NAMES.len() {
                let written = obj[LOOK_CLASS_AT] != 0 || obj[LOOK_CLASS_AT + 2..LOOK_CLASS_AT + 0x1E].iter().any(|&b| b != 0);
                if written {
                    return Some(tables::CLASS_NAMES[cls].to_string());
                }
            }
        }
        None
    }

    /// check_equip: (array index, instance, item def) or Refused.
    pub fn check_equip(&self, obj: &[u8], slot: usize, mine: Option<&str>) -> Result<(usize, u64, &ItemDef)> {
        if slot >= SLOT_COUNT {
            return Err(Refused::new("no such slot"));
        }
        let (content, inst, _) = Self::entry(obj, slot);
        if content == 0xFFFF || inst == 0 {
            return Err(Refused::new("that slot holds no instanced item"));
        }
        let Some(d) = self.items.get(&u32::from(content)) else {
            return Err(Refused::new(format!("item {content} is not in the item table")));
        };
        let label = if d.name.is_empty() { format!("Item #{content}") } else { d.name.clone() };
        if !d.equippable {
            return Err(Refused::new(format!("{label} is not equippable")));
        }
        let Some(bucket) = Self::bucket_of_slot(slot) else {
            return Err(Refused::new(format!("slot {slot} is not a character bucket")));
        };
        if bucket == tables::SUBCLASS {
            return Err(Refused::new(
                "equip subclasses in the game's subclass screen: the server then rebuilds your abilities from it",
            ));
        }
        let Some(&index) = tables::EQUIP_INDEX.iter().find(|(b, _)| *b == bucket).map(|(_, i)| i) else {
            return Err(Refused::new(format!("{} has no known equipment slot yet", d.slot)));
        };
        if tables::CLASS_NAMES.contains(&d.cls.as_str()) {
            let mine = mine.map(|s| s.to_string()).or_else(|| self.guardian_class(obj));
            let Some(mine) = mine else {
                return Err(Refused::new(
                    "cannot tell your Guardian's class yet (no class gear is equipped)",
                ));
            };
            if mine != d.cls {
                return Err(Refused::new(format!("{label} is {} gear; your Guardian is a {mine}", d.cls)));
            }
        }
        if d.tier == 6 && (tables::WEAPON_BUCKETS.contains(&bucket) || tables::ARMOR_BUCKETS.contains(&bucket)) {
            let is_weapon = tables::WEAPON_BUCKETS.contains(&bucket);
            for other in Self::equipped(obj) {
                if other == 0 || other == inst {
                    continue;
                }
                let Some(s) = Self::instance_slot(obj, other) else { continue };
                let Some(ob) = Self::bucket_of_slot(s) else { continue };
                if !(if is_weapon { tables::WEAPON_BUCKETS.contains(&ob) } else { tables::ARMOR_BUCKETS.contains(&ob) }) {
                    continue;
                }
                let oc = Self::entry(obj, s).0;
                if self.items.get(&u32::from(oc)).map(|x| x.tier) == Some(6) {
                    let oname = self.items.get(&u32::from(oc)).map(|x| x.name.clone()).unwrap_or_else(|| "another exotic".into());
                    return Err(Refused::new(format!(
                        "only one exotic {} at a time: {oname} is equipped",
                        if is_weapon { "weapon" } else { "armour piece" }
                    )));
                }
            }
        }
        Ok((index, inst, d))
    }

    // ── responder liveness ──
    pub fn responder_running(&mut self) -> bool {
        if let Some((t, v)) = self.responder_cache {
            if t.elapsed() < std::time::Duration::from_secs(5) {
                return v;
            }
        }
        let v = if self.hosted {
            self.tasklist_failed = false;
            match paths::env("D1_RESPONDER_ALIVE_FILE") {
                Some(f) => PathBuf::from(f).exists(),
                None => true,
            }
        } else {
            let found = process_running("d1-responder");
            self.tasklist_failed = found.is_none();
            found.unwrap_or(false)
        };
        self.responder_cache = Some((std::time::Instant::now(), v));
        v
    }

    /// responder_running without the 5 s cache: the recheck right before a store write must
    /// see a responder that started or stopped since the last poll.
    pub fn responder_running_fresh(&mut self) -> bool {
        self.responder_cache = None;
        self.responder_running()
    }

    pub fn servers_may_run(&mut self) -> bool {
        self.responder_running() || self.tasklist_failed
    }

    /// servers_may_run without the cache, for the same pre-write recheck.
    pub fn servers_may_run_fresh(&mut self) -> bool {
        self.responder_running_fresh() || self.tasklist_failed
    }

    // ── push / control ──
    fn session_has_store(&self) -> bool {
        if self.hosted {
            return paths::env("D1_STORE").unwrap_or_else(|| "1".into()).trim() == "1";
        }
        let v = paths::env("D1_STORE").or_else(|| self.run().get("D1_STORE").cloned()).unwrap_or_default();
        v.trim() == "1"
    }

    /// dress_guardian.ensure_progressions_present
    pub fn ensure_progressions_present(obj: &mut [u8]) {
        let n = (ru32(obj, PROG_COUNT) & 0x7F) as usize;
        let mut have: HashSet<u16> = (0..n)
            .map(|k| ru16(obj, PROG_AT + PROG_STRIDE * k + 12))
            .collect();
        let mut n = n;
        for &idx in &REQUIRED_PROGRESSIONS {
            if have.contains(&idx) || n >= PROG_SLOTS {
                continue;
            }
            let o = PROG_AT + PROG_STRIDE * n;
            obj[o..o + PROG_STRIDE].fill(0);
            wu16(obj, o + 12, idx);
            have.insert(idx);
            n += 1;
        }
        if n != (ru32(obj, PROG_COUNT) & 0x7F) as usize {
            let word = ru32(obj, PROG_COUNT);
            wu32(obj, PROG_COUNT, (word & !0x7F) | n as u32);
        }
    }

    /// item_manager.push: encode and hand to the responder; wait for the game to take it.
    pub fn push(&mut self, profile_obj: &[u8], item: Option<(u64, Vec<u8>)>, what: &str) -> Result<Value> {
        self.run_files.fresh();
        let push_path = self.push_path();
        if push_path.as_os_str().is_empty() {
            return Err(Refused::new(
                "D1_PROFILE_PUSH_FILE is not set: launch the game with This PC servers or set D1_PROFILE_PUSH_FILE",
            ));
        }
        if !self.responder_running_fresh() {
            return Err(Refused::new("the game's servers are not running: launch the game first"));
        }
        if !self.session_has_store() {
            return Err(Refused::new(
                "this session has no saved Guardian, so items cannot be changed live and nothing was changed. \
                 Items work in a session started from orbit with a saved Guardian",
            ));
        }
        if push_path.exists() {
            return Err(Refused::new(
                "the last change is still waiting for the game (is it signed in?). Try again in a moment",
            ));
        }
        let mut obj = profile_obj.to_vec();
        Self::ensure_progressions_present(&mut obj);
        Self::open_held_slots(&mut obj);
        let profile = self.encode(codec::PROFILE_TAG, &obj, "profile")?;
        let base = push_path.with_extension("");
        // The Python's push writes share one temporary: push_path + ".tmp".
        let tmp = PathBuf::from(format!("{}.tmp", push_path.display()));
        if let Some((soid, el)) = item {
            let item_bytes = self.encode(codec::ITEM_TAG, &el, "item")?;
            self.write_atomic_tmp(&base.with_extension("item"), &item_bytes, &tmp)?;
            self.write_atomic_tmp(&base.with_extension("soid"), format!("{soid:#x}").as_bytes(), &tmp)?;
        }
        self.write_atomic_tmp(&push_path, &profile, &tmp)?;
        for _ in 0..40 {
            std::thread::sleep(std::time::Duration::from_millis(500));
            if !push_path.exists() {
                return Ok(json!({"ok": true, "delivered": true, "message": format!("{what}: sent to the game")}));
            }
        }
        Ok(json!({"ok": true, "delivered": false,
                  "message": format!("{what}: written, but the game has not picked it up yet (it will when it next talks to the server)")}))
    }

    /// open_held_slots: the game's own padlock rule.
    pub fn open_held_slots(obj: &mut [u8]) -> Vec<u32> {
        let mut opened = Vec::new();
        if obj.len() < tables::PADLOCK_COMPLETIONS + 1 + 616 || obj.len() < SLOTS + 32 * SLOT_COUNT {
            return opened;
        }
        for &(bucket, sub) in tables::PADLOCK_SUBS {
            let Some(&(first, count, _)) = tables::BUCKETS.iter().find(|(b, _)| *b == bucket).map(|(_, r)| r) else { continue };
            let held = (first..first + count).any(|s| ru16(obj, SLOTS + 32 * s as usize) != 0xFFFF);
            if held && obj[tables::PADLOCK_COMPLETIONS + sub as usize] != 2 {
                obj[tables::PADLOCK_COMPLETIONS + sub as usize] = 2;
                opened.push(bucket);
            }
        }
        opened
    }

    /// control(): one store command to the responder; waits until it has taken it.
    pub fn control(&mut self, command: &str) -> RouteResult<Value> {
        self.run_files.fresh();
        let ctrl = self.control_path();
        if ctrl.as_os_str().is_empty() {
            return Err(Refused::new(
                "D1_STORE_CONTROL is not set: launch the game with This PC servers or set D1_STORE_CONTROL",
            )
            .into());
        }
        if !self.responder_running_fresh() {
            return Err(Refused::new("the game's servers are not running: launch the game first").into());
        }
        if self.hosted && ctrl.exists() && std::fs::metadata(&ctrl).map(|m| m.len()).unwrap_or(0) > 64 * 1024 {
            return Err(Busy("server busy".into()).into());
        }
        let ctrl = self.w(&ctrl)?;
        let mut f = std::fs::OpenOptions::new().create(true).append(true).open(&ctrl)
            .map_err(|e| Refused::new(format!("cannot write {}: {e}", ctrl.display())))?;
        writeln!(f, "{command}").map_err(|e| Refused::new(format!("cannot write {}: {e}", ctrl.display())))?;
        drop(f);
        for _ in 0..20 {
            std::thread::sleep(std::time::Duration::from_millis(250));
            let gone = !ctrl.exists() || std::fs::metadata(&ctrl).map(|m| m.len()).unwrap_or(0) == 0;
            if gone {
                return Ok(json!({"ok": true, "message": format!("{command}: sent to the game")}));
            }
        }
        Ok(json!({"ok": true, "message": format!("{command}: written; the servers will apply it within a few seconds")}))
    }

    /// withdraw(): take a command back when the responder has not read it.
    pub fn withdraw(&self, command: &str) -> bool {
        let ctrl = self.control_path();
        let mine = ctrl.with_extension("back");
        // W(mine), as the Python wraps it; a refusal reads the same as a failed rename here.
        let Ok(mine_w) = self.w(&mine) else { return false };
        if std::fs::rename(&ctrl, &mine_w).is_err() {
            return false;
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
        let Ok(text) = std::fs::read_to_string(&mine_w) else {
            // Put the control file back rather than lose the server's pending lines.
            let _ = std::fs::rename(&mine_w, &ctrl);
            return false;
        };
        let mut lines: Vec<String> = text.lines().map(|s| s.to_string()).collect();
        let found = lines.iter().position(|l| l == command).is_some();
        if found {
            let i = lines.iter().position(|l| l == command).unwrap();
            lines.remove(i);
        }
        if !lines.is_empty() {
            // W(ctrl) on the rewrite; if it is refused, put the file back untouched.
            match self.w(&ctrl).and_then(|c| {
                std::fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(&c)
                    .and_then(|mut f| writeln!(f, "{}", lines.join("\n")))
                    .map_err(|e| Refused::new(format!("cannot write {}: {e}", c.display())))
            }) {
                Ok(()) => {}
                Err(_) => {
                    let _ = std::fs::rename(&mine_w, &ctrl);
                    return false;
                }
            }
        }
        let _ = std::fs::remove_file(&mine_w);
        found
    }

    // ── backups ──
    /// _store_jsons: hosted mode does not follow a link out of the store folder.
    fn store_jsons(&self, store_dir: &Path) -> Vec<String> {
        let mut names: Vec<String> = Vec::new();
        if let Ok(rd) = std::fs::read_dir(store_dir) {
            for e in rd.flatten() {
                let n = e.file_name().to_string_lossy().to_string();
                if !n.ends_with(".json") {
                    continue;
                }
                if self.hosted {
                    // os.path.isfile && !os.path.islink: symlink_metadata sees the link itself.
                    let ok = std::fs::symlink_metadata(e.path())
                        .map(|m| m.file_type().is_file())
                        .unwrap_or(false);
                    if !ok {
                        continue;
                    }
                }
                names.push(n);
            }
        }
        names.sort();
        names
    }

    pub(crate) fn stage_store(&self, dest: &Path) -> Result<()> {
        let dest = self.w(dest)?;
        std::fs::create_dir_all(&dest)
            .map_err(|e| Refused::new(format!("cannot create {}: {e}", dest.display())))?;
        let source = self.store_dir();
        let names = self.store_jsons(&source);
        for name in &names {
            let target = self.w(&dest.join(name))?;
            std::fs::copy(source.join(name), &target)
                .map_err(|e| Refused::new(format!("cannot copy {name}: {e}")))?;
        }
        let mut got = self.store_jsons(&dest);
        got.sort();
        if got != names || self.store_jsons(&source) != names {
            return Err(Refused::new("the store changed while it was being copied; try again"));
        }
        Ok(())
    }

    /// _move_to_backup: publish a generation after the newest same-second name.
    pub(crate) fn move_to_backup(&self, source: &Path, stamp: &str) -> Result<PathBuf> {
        let backups = self.w(&self.backups)?;
        std::fs::create_dir_all(&backups)
            .map_err(|e| Refused::new(format!("cannot create {}: {e}", backups.display())))?;
        let mut newest: i64 = -1;
        if let Ok(rd) = std::fs::read_dir(&self.backups) {
            for e in rd.flatten() {
                let n = e.file_name().to_string_lossy().to_string();
                // fullmatch stamp or stamp-<digits>
                let num = if n == stamp {
                    Some(0)
                } else {
                    n.strip_prefix(stamp)
                        .and_then(|r| r.strip_prefix('-'))
                        .filter(|r| !r.is_empty() && r.bytes().all(|c| c.is_ascii_digit()))
                        .and_then(|r| r.parse::<i64>().ok())
                };
                if let Some(num) = num {
                    newest = newest.max(num);
                }
            }
        }
        let index = newest + 1;
        let name = if index == 0 { stamp.to_string() } else { format!("{stamp}-{index:08}") };
        let dest = backups.join(&name);
        if dest.exists() {
            return Err(Refused::new("backup generation already exists"));
        }
        let source = self.w(source)?;
        let dest = self.w(&dest)?;
        std::fs::rename(&source, &dest)
            .map_err(|e| Refused::new(format!("cannot move backup: {e}")))?;
        Ok(dest)
    }

    pub const BACKUP_KEEP: usize = 10;

    /// backup_store(tag): a complete, distinct snapshot before pruning older generations.
    pub fn backup_store(&self, tag: &str) -> Result<PathBuf> {
        self.run_files.fresh();
        let backups = self.w(&self.backups)?;
        std::fs::create_dir_all(&backups)
            .map_err(|e| Refused::new(format!("cannot create {}: {e}", backups.display())))?;
        // A staging folder a dead run left behind is swept; ours gets a unique name (the
        // Python's TemporaryDirectory) and is removed on every exit, error included.
        if let Ok(rd) = std::fs::read_dir(&backups) {
            for e in rd.flatten() {
                if e.file_name().to_string_lossy().starts_with(".staging-") {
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
        let stage = backups.join(format!(".staging-{}-{unique}", std::process::id()));
        let copy = stage.join("copy");
        let result = (|| {
            self.stage_store(&copy)?;
            let stamp = format!("{tag}-{}", local_now_stamp());
            self.move_to_backup(&copy, &stamp)
        })();
        if let Ok(stage) = self.w(&stage) {
            let _ = std::fs::remove_dir_all(stage);
        }
        let dest = result?;
        // prune: of each tag kind, keep the newest BACKUP_KEEP (names starting "{tag}-", sorted)
        let mut old: Vec<String> = Vec::new();
        if let Ok(rd) = std::fs::read_dir(&backups) {
            for e in rd.flatten() {
                let n = e.file_name().to_string_lossy().to_string();
                if n.starts_with(&format!("{tag}-")) {
                    old.push(n);
                }
            }
        }
        old.sort();
        for n in old.iter().take(old.len().saturating_sub(Self::BACKUP_KEEP)) {
            if let Ok(p) = self.w(&backups.join(n)) {
                let _ = std::fs::remove_dir_all(p);
            }
        }
        if self.hosted {
            self.prune_backups(Self::BACKUP_KEEP_HOSTED);
        }
        Ok(dest)
    }

    const BACKUP_KEEP_HOSTED: usize = 3;

    /// _prune_backups (hosted): of each kind of backup folder (its name before the timestamp),
    /// the newest `keep` by the timestamp in the name.
    pub(crate) fn prune_backups(&self, keep: usize) {
        let mut kinds: BTreeMap<String, Vec<String>> = BTreeMap::new();
        let Ok(rd) = std::fs::read_dir(&self.backups) else { return };
        for e in rd.flatten() {
            let n = e.file_name().to_string_lossy().to_string();
            if let Some((kind, name)) = split_stamp(&n) {
                // os.path.isdir and not os.path.islink, as _prune_backups checks.
                let is_dir = e.path().is_dir()
                    && !e.path().is_symlink();
                if is_dir {
                    kinds.entry(kind).or_default().push(name);
                }
            }
        }
        for (_, mut names) in kinds {
            names.sort();
            let drop = names.len().saturating_sub(keep);
            for name in names.into_iter().take(drop) {
                let path = self.backups.join(name);
                if let Ok(path) = self.w(&path) {
                    let _ = std::fs::remove_dir_all(path);
                }
            }
        }
    }

    // ── W(): the hosted write boundary ──────────────────────────────────────────────────────

    /// W() of item_manager.py: hosted mode writes only inside the store folder or the data
    /// folder (links resolved, so none lead out), or exactly the control/push file or a
    /// sibling the push/control protocol writes beside it. Returns the path to use; `!hosted`
    /// is the identity, like the Python.
    pub(crate) fn w(&self, path: &Path) -> Result<PathBuf> {
        if !self.hosted {
            return Ok(path.to_path_buf());
        }
        let real = norm_case(&real_path(path));
        let roots: Vec<String> = [self.store_dir(), self.data.clone()]
            .iter()
            .map(|r| norm_case(&real_path(r)))
            .collect();
        let exacts: Vec<String> = self
            .exact_files()
            .iter()
            .map(|exact| {
                norm_case(
                    &exact
                        .parent()
                        .map(real_path)
                        .unwrap_or_default()
                        .join(exact.file_name().unwrap_or_default()),
                )
            })
            .collect();
        if w_allows(&real, &roots, &exacts) {
            return Ok(path.to_path_buf());
        }
        Err(Refused::new(
            "hosted: that path is outside this session's own files, nothing was written",
        ))
    }

    /// _exact_files(): the files hosted mode may write outside its two folders — the control
    /// file, the push file and the names written beside them, plus withdraw()'s `.back`.
    fn exact_files(&self) -> Vec<PathBuf> {
        let mut out = Vec::new();
        let ctrl = self.control_path();
        if !ctrl.as_os_str().is_empty() {
            out.push(ctrl.clone());
            out.push(ctrl.with_extension("back"));
        }
        let push = self.push_path();
        if !push.as_os_str().is_empty() {
            out.push(push.clone());
            out.push(PathBuf::from(format!("{}.tmp", push.display())));
            out.push(push.with_extension("item"));
            out.push(push.with_extension("soid"));
        }
        out
    }

    /// _write_atomic(): a temporary file renamed over `path`, both ends through W(). The
    /// temporary is `path + ".tmp"`, as the Python names it.
    pub(crate) fn write_atomic(&self, path: &Path, data: &[u8]) -> Result<()> {
        let tmp = PathBuf::from(format!("{}.tmp", path.display()));
        self.write_atomic_tmp(path, data, &tmp)
    }

    /// _write_atomic(path, data, tmp=...): the push protocol names one temporary for the push
    /// file and the item/SOID files written beside it.
    pub(crate) fn write_atomic_tmp(&self, path: &Path, data: &[u8], tmp: &Path) -> Result<()> {
        let tmp = self.w(tmp)?;
        let path = self.w(path)?;
        std::fs::write(&tmp, data)
            .map_err(|e| Refused::new(format!("cannot write {}: {e}", tmp.display())))?;
        std::fs::rename(&tmp, &path)
            .map_err(|e| Refused::new(format!("cannot replace {}: {e}", path.display())))?;
        Ok(())
    }

    pub(crate) fn write_atomic_text(&self, path: &Path, data: &str) -> Result<()> {
        self.write_atomic(path, data.as_bytes())
    }
}

/// `_STAMP` of item_manager.py: `^(.*?)-?(\d{8}-\d{6})(.*)$` -> (kind, full name) when it matches.
pub(crate) fn split_stamp(name: &str) -> Option<(String, String)> {
    let b = name.as_bytes();
    for i in 0..b.len().saturating_sub(14) {
        let s = &b[i..i + 15];
        let ok = s[0].is_ascii_digit() && s[1].is_ascii_digit() && s[2].is_ascii_digit() && s[3].is_ascii_digit()
            && s[4] == b'-' && s[5].is_ascii_digit() && s[6].is_ascii_digit() && s[7].is_ascii_digit()
            && s[8].is_ascii_digit() && s[9] == b'-' && s[10].is_ascii_digit() && s[11].is_ascii_digit()
            && s[12].is_ascii_digit() && s[13].is_ascii_digit() && s[14].is_ascii_digit();
        if ok {
            let mut kind = name[..i].to_string();
            if kind.ends_with('-') {
                kind.pop();
            }
            return Some((kind, name.to_string()));
        }
    }
    None
}

// ── free helpers ─────────────────────────────────────────────────────────────────────────────
pub fn b64(s: &str) -> Result<Vec<u8>> {
    base64::engine::general_purpose::STANDARD
        .decode(s)
        .map_err(|e| Refused::new(format!("bad base64: {e}")))
}

pub fn b64e(b: &[u8]) -> String {
    base64::engine::general_purpose::STANDARD.encode(b)
}

/// `os.path.realpath` for a path that may not exist yet: canonicalize the deepest existing
/// ancestor and re-append the rest, so a `.tmp` that was never created still resolves every
/// link above it.
fn real_path(path: &Path) -> PathBuf {
    let mut tail: Vec<std::ffi::OsString> = Vec::new();
    let mut cur = path.to_path_buf();
    loop {
        if let Ok(canon) = std::fs::canonicalize(&cur) {
            let mut out = canon;
            for part in tail.iter().rev() {
                out.push(part);
            }
            return out;
        }
        let (Some(name), Some(parent)) = (cur.file_name(), cur.parent()) else {
            return cur;
        };
        tail.push(name.to_os_string());
        cur = parent.to_path_buf();
    }
}

/// `os.path.normcase`: folded on Windows, the identity elsewhere.
fn norm_case(path: &Path) -> String {
    let s = path.to_string_lossy();
    if cfg!(windows) {
        s.to_lowercase()
    } else {
        s.into_owned()
    }
}

/// The W() containment test on resolved, folded strings: the candidate equals a root or sits
/// under it (never a mere prefix — `store-evil` is not inside `store`), or it is exactly one of
/// the allowed files.
fn w_allows(real: &str, roots: &[String], exacts: &[String]) -> bool {
    for root in roots {
        let base = root.trim_end_matches(std::path::MAIN_SEPARATOR);
        if real == root
            || real == base
            || real.starts_with(&format!("{base}{}", std::path::MAIN_SEPARATOR))
        {
            return true;
        }
    }
    exacts.iter().any(|e| real == e)
}

/// UTC timestamp in the strftime subset we use (%Y %m %d %H %M %S).
pub fn utc_stamp(fmt: &str) -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    // civil-from-days algorithm
    let days = (secs / 86400) as i64;
    let tod = secs % 86400;
    let (h, m, s) = (tod / 3600, (tod / 60) % 60, tod % 60);
    let z = days + 719468;
    let era = z.div_euclid(146097);
    let doe = z.rem_euclid(146097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let mo = if mp < 10 { mp + 3 } else { mp - 9 };
    let yr = if mo <= 2 { y + 1 } else { y };
    let mut out = fmt.to_string();
    for (k, v) in [
        ("%Y", format!("{yr:04}")),
        ("%m", format!("{mo:02}")),
        ("%d", format!("{d:02}")),
        ("%H", format!("{h:02}")),
        ("%M", format!("{m:02}")),
        ("%S", format!("{s:02}")),
    ] {
        out = out.replace(k, &v);
    }
    out
}

/// time.strftime("%Y%m%d-%H%M%S") in local time: the Python's backup stamps are local, not UTC.
pub fn local_now_stamp() -> String {
    chrono::Local::now().format("%Y%m%d-%H%M%S").to_string()
}

/// responder_running's process check.
pub fn process_running(name: &str) -> Option<bool> {
    #[cfg(windows)]
    {
        let exe = format!("{name}.exe");
        let out = std::process::Command::new("tasklist")
            .args(["/FI", &format!("IMAGENAME eq {exe}"), "/NH"])
            .output()
            .ok()?;
        if !out.status.success() {
            return None;
        }
        let text = String::from_utf8_lossy(&out.stdout);
        Some(text.contains(&exe))
    }
    #[cfg(target_os = "linux")]
    {
        let proc = Path::new("/proc");
        let rd = std::fs::read_dir(proc).ok()?;
        for e in rd.flatten() {
            let n = e.file_name();
            let Some(n) = n.to_str() else { continue };
            if !n.chars().all(|c| c.is_ascii_digit()) {
                continue;
            }
            if let Ok(comm) = std::fs::read_to_string(e.path().join("comm")) {
                if comm.trim() == name {
                    return Some(true);
                }
            }
        }
        Some(false)
    }
    #[cfg(not(any(windows, target_os = "linux")))]
    {
        let out = std::process::Command::new("pgrep")
            .args(["-x", name])
            .output()
            .ok()?;
        Some(match out.status.code() {
            Some(0) => true,
            Some(1) => false,
            _ => return None,
        })
    }
}

// ── audit ──
pub fn audit(action: &str, key: Option<&str>, item: Option<&str>, result: &str) {
    let line = format!(
        "ITEM-AUDIT {} action={} character={} item={} result={}",
        utc_stamp("%Y-%m-%dT%H:%M:%SZ"),
        action,
        key.unwrap_or("-"),
        item.unwrap_or("-"),
        result
    );
    println!("{}", &line[..line.len().min(300)]);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn buf() -> Vec<u8> {
        vec![0u8; 0x3000]
    }

    #[test]
    fn byte_order_helpers_round_trip() {
        let mut b = [0u8; 16];
        wu16(&mut b, 0, 0xBEEF);
        wu32(&mut b, 4, 0xDEAD_BEEF);
        wu64(&mut b, 8, 0x0123_4567_89AB_CDEF);
        assert_eq!(ru16(&b, 0), 0xBEEF);
        assert_eq!(ru32(&b, 4), 0xDEAD_BEEF);
        assert_eq!(ru64(&b, 8), 0x0123_4567_89AB_CDEF);
        wi32(&mut b, 4, -7);
        assert_eq!(ri32(&b, 4), -7);
        wf32(&mut b, 4, 1.5);
        assert_eq!(rf32(&b, 4), 1.5);
    }

    #[test]
    fn entry_reads_content_instance_and_bucket() {
        let mut b = buf();
        let e = SLOTS + SLOT_STRIDE * 3;
        wu16(&mut b, e, 1702);
        wu64(&mut b, e + 8, 0xABCD);
        wu32(&mut b, e + 0x10, 93);
        assert_eq!(State::entry(&b, 3), (1702, 0xABCD, 93));
        assert_eq!(State::entry_at(&b, 3).unwrap(), (1702, 0xABCD, 93));
    }

    #[test]
    fn entry_at_rejects_out_of_range_like_python() {
        let b = buf();
        // Negative offsets count from the end of the buffer, exactly like struct.unpack_from.
        // slot -384 lands the entry at SLOTS (the same bytes entry() reads for slot 0).
        assert_eq!(State::entry_at(&b, -384).unwrap(), State::entry(&b, 0));
        // One stride further misses the buffer entirely.
        assert!(State::entry_at(&b, -386).is_err());
    }

    #[test]
    fn equipped_and_instance_slot() {
        let mut b = buf();
        wu64(&mut b, EQUIPPED + 8 * 2, 0x55);
        let eq = State::equipped(&b);
        assert_eq!(eq[2], 0x55);
        assert!(eq.iter().filter(|&&v| v != 0).count() == 1);
        // A matching instance resolves to its slot.
        let e = SLOTS + SLOT_STRIDE * 5;
        wu16(&mut b, e, 1);
        wu64(&mut b, e + 8, 0x55);
        wu32(&mut b, e + 0x10, 0);
        assert_eq!(State::instance_slot(&b, 0x55), Some(5));
        assert_eq!(State::instance_slot(&b, 0x56), None);
    }

    #[test]
    fn bucket_of_slot_covers_the_defined_ranges() {
        // Slot 0 sits in the first scope-0 bucket range.
        assert_eq!(State::bucket_of_slot(0), crate::tables::BUCKETS.first().map(|(b, _)| *b));
        // Far outside every range.
        assert!(State::bucket_of_slot(10_000).is_none());
    }

    #[test]
    fn base64_round_trip() {
        for raw in [b"".to_vec(), b"a".to_vec(), b"hello world".to_vec(), vec![0, 1, 2, 250, 251, 252]] {
            assert_eq!(b64(&b64e(&raw)).unwrap(), raw);
        }
        assert!(b64("!!!not-base64!!!").is_err());
    }

    /// Test paths are written '/'-joined; real_path/norm_case produce the platform separator.
    fn sep(s: &str) -> String {
        s.replace('/', std::path::MAIN_SEPARATOR.to_string().as_str())
    }

    #[test]
    fn w_allows_inside_a_root_but_never_a_prefix_sibling() {
        let roots: Vec<String> = ["/data", "/store"].iter().map(|s| sep(s)).collect();
        let exacts: Vec<String> = Vec::new();
        assert!(w_allows(&sep("/data/x/y.json"), &roots, &exacts));
        assert!(w_allows(&sep("/data"), &roots, &exacts)); // the root itself, as makedirs(W(root)) needs
        assert!(w_allows(&sep("/store/a.json"), &roots, &exacts));
        // A shared string prefix is not containment.
        assert!(!w_allows(&sep("/database/evil"), &roots, &exacts));
        assert!(!w_allows(&sep("/store-evil/x"), &roots, &exacts));
        assert!(!w_allows(&sep("/etc/passwd"), &roots, &exacts));
        assert!(!w_allows(&sep("/datax"), &roots, &exacts));
    }

    #[test]
    fn w_allows_the_exact_protocol_files_only() {
        let roots: Vec<String> = vec![sep("/data")];
        let exacts: Vec<String> = ["/run/control", "/run/control.back", "/run/profile.push",
            "/run/profile.push.tmp", "/run/profile.item", "/run/profile.soid"]
            .iter().map(|s| sep(s)).collect();
        for e in &exacts {
            assert!(w_allows(e, &roots, &exacts), "{e}");
        }
        // Siblings that are not the protocol's names stay refused.
        assert!(!w_allows(&sep("/run/profile.push.item.bak"), &roots, &exacts));
        assert!(!w_allows(&sep("/run/other"), &roots, &exacts));
        assert!(!w_allows(&sep("/run/control.state.json"), &roots, &exacts));
    }

    #[test]
    fn real_path_resolves_links_and_missing_tails() {
        let dir = std::env::temp_dir().join(format!("d1-w-real-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(dir.join("real")).unwrap();
        std::fs::write(dir.join("real").join("f.txt"), b"x").unwrap();
        #[cfg(unix)]
        {
            let link = dir.join("link");
            std::os::unix::fs::symlink(dir.join("real"), &link).unwrap();
            // A not-yet-created file under a link resolves through it.
            assert_eq!(
                real_path(&link.join("new.tmp")),
                std::fs::canonicalize(dir.join("real")).unwrap().join("new.tmp")
            );
            let _ = std::fs::remove_file(&link);
        }
        // The missing tail is re-appended after the canonical ancestor.
        assert!(real_path(&dir.join("real").join("new.tmp")).ends_with("new.tmp"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
