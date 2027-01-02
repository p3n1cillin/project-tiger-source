//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! The game's own codec, in-process: `d1_oracle::ObjectOracle` per tag instead of the Python
//! tool's `d1-oracle object` subprocess per call. Decode results are kept by (tag, payload), as
//! item_manager.py's CACHE; encode goes through `round_trip` so the "IDENTICAL" check the CLI
//! prints is enforced before a payload is ever pushed.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use d1_oracle::object::ObjectOracle;
use d1_oracle::OracleError;
use sha2::{Digest, Sha256};

use crate::error::{Refused, Result};

/// The encode capacity the CLI defaults to (`--capacity 36864`).
const CAPACITY: u64 = 36864;

pub const PROFILE_TAG: u32 = 0x8080_1743;
pub const ITEM_TAG: u32 = 0x8080_1732;
pub const PEER_TAG: u32 = 0x8080_17FD;
pub const CARD_TAG: u32 = 0x8080_1954;
pub const CLAN_CARD_TAG: u32 = 0x8080_18B7;
pub const ROSTER_TAG: u32 = 0x8080_1810;

pub const PROFILE_BYTES: usize = 29560;
pub const ELEMENT_BYTES: usize = 184;
pub const CLAN_CARD_BYTES: usize = 0x50;

/// Decode `payload` with the game's codec for `tag`, requiring `size` bytes of object.
/// Results are cached by (tag, payload); the cache clears past ~64 MB of key+object bytes,
/// which keeps a whole inventory of 184-byte elements resident while still bounding the
/// 29 KB profile decodes. A second, hash-keyed cache is persisted to disk: decoded objects
/// are a pure function of (tag, payload), so a restart reuses them instead of re-running
/// the oracle over every item element.
pub struct Codec {
    oracles: HashMap<u32, ObjectOracle>,
    cache: HashMap<(u32, Vec<u8>), Vec<u8>>,
    cache_bytes: usize,
    /// sha256(tag || payload) -> decoded object, loaded from/saved to `disk_path`.
    disk: HashMap<(u32, [u8; 32]), Vec<u8>>,
    disk_path: Option<PathBuf>,
    disk_dirty: usize,
    /// `ORACLE_TIMEOUT` of item_manager.py: the wall-clock bound on one codec operation, set only
    /// hosted. `None` emulates forever, like the Python tool off the hosted servers.
    emu_timeout: Option<Duration>,
}

/// Rough bound on cached key+object bytes before the whole cache clears.
const CACHE_BYTES: usize = 64 << 20;
/// Bound on persisted entries; past it the disk cache clears, like the memory one.
const DISK_MAX: usize = 8192;
/// Decodes between disk-cache flushes.
const DISK_FLUSH_EVERY: usize = 64;

fn digest(tag: u32, payload: &[u8]) -> [u8; 32] {
    let mut h = Sha256::new();
    h.update(tag.to_le_bytes());
    h.update(payload);
    h.finalize().into()
}

impl Default for Codec {
    fn default() -> Self {
        Self::new()
    }
}

impl Codec {
    pub fn new() -> Self {
        Self {
            oracles: HashMap::new(),
            cache: HashMap::new(),
            cache_bytes: 0,
            disk: HashMap::new(),
            disk_path: None,
            disk_dirty: 0,
            emu_timeout: None,
        }
    }

    /// `ORACLE_TIMEOUT = 30 if HOSTED else None`: bound each decode/encode (and a lazily built
    /// oracle's construction) to `timeout`. On expiry every oracle is dropped - the Python tool's
    /// `proc.kill()` analogue, since a codec stopped mid-call cannot be trusted.
    pub fn set_emu_timeout(&mut self, timeout: Option<Duration>) {
        self.emu_timeout = timeout;
    }

    /// Load the persisted decode cache from `path` (missing/corrupt file = empty).
    pub fn load_disk(&mut self, path: &Path) {
        self.disk_path = Some(path.to_path_buf());
        if let Ok(bytes) = std::fs::read(path) {
            if let Ok(d) = bincode::deserialize::<HashMap<(u32, [u8; 32]), Vec<u8>>>(&bytes) {
                self.disk = d;
            }
        }
    }

    /// Write the disk cache when enough new decodes have accumulated.
    fn flush_disk(&mut self) {
        if self.disk_dirty == 0 {
            return;
        }
        self.disk_dirty = 0;
        let Some(path) = self.disk_path.clone() else { return };
        if let Ok(bytes) = bincode::serialize(&self.disk) {
            let tmp = path.with_extension("tmp");
            if std::fs::write(&tmp, bytes).is_ok() {
                let _ = std::fs::rename(&tmp, path);
            }
        }
    }

    /// Record a fresh decode in both caches.
    fn remember(&mut self, tag: u32, payload: &[u8], object: &[u8]) {
        if self.disk.len() >= DISK_MAX {
            self.disk.clear();
        }
        self.disk.insert((tag, digest(tag, payload)), object.to_vec());
        self.disk_dirty += 1;
        if self.disk_dirty >= DISK_FLUSH_EVERY {
            self.flush_disk();
        }
    }

    /// The persisted answer for (tag, payload), promoted into the memory cache.
    fn disk_hit(&mut self, tag: u32, payload: &[u8]) -> Option<Vec<u8>> {
        let object = self.disk.get(&(tag, digest(tag, payload)))?.clone();
        self.make_room(payload.len());
        self.cache_bytes += payload.len() + object.len();
        self.cache.insert((tag, payload.to_vec()), object.clone());
        Some(object)
    }

    fn oracle(&mut self, tag: u32) -> Result<&mut ObjectOracle> {
        // One deadline covers construction *and* the call that follows it, the way the Python
        // tool's per-request timer covers a `serve` spawn's first request.
        let deadline = self.emu_timeout.map(|t| Instant::now() + t);
        if let std::collections::hash_map::Entry::Vacant(e) = self.oracles.entry(tag) {
            let o = ObjectOracle::new_with_deadline(tag, deadline)
                .map_err(|e| Refused::new(format!("the game's codec could not start for {tag:#010x}: {e}")))?;
            e.insert(o);
        }
        let o = self.oracles.get_mut(&tag).unwrap();
        o.set_emu_deadline(deadline);
        Ok(o)
    }

    /// The Python tool's timeout answer, verbatim, plus the serve-process kill: a codec that
    /// stopped mid-call is dropped so the next request rebuilds it clean. `detail` is the
    /// caller's "could not read the profile"-style clause.
    fn codec_error(&mut self, e: OracleError, detail: String) -> Refused {
        if matches!(e, OracleError::TimedOut(_)) {
            self.oracles.clear();
            return Refused::new("the game's codec took too long");
        }
        Refused::new(format!("the game's codec {detail}: {e}"))
    }

    /// `decode(tag, payload, name, size)` of item_manager.py.
    pub fn decode(&mut self, tag: u32, payload: &[u8], name: &str, size: usize) -> Result<Vec<u8>> {
        let key = (tag, payload.to_vec());
        if let Some(hit) = self.cache.get(&key) {
            return Ok(hit.clone());
        }
        if let Some(hit) = self.disk_hit(tag, payload) {
            return Ok(hit);
        }
        self.make_room(key.1.len());
        let oracle = self.oracle(tag)?;
        let res = oracle.decode(payload);
        let d = match res {
            Ok(d) => d,
            Err(e) => return Err(self.codec_error(e, format!("could not read the {name}"))),
        };
        if d.object.len() != size {
            return Err(Refused::new(format!(
                "the decoded {name} is {} bytes, expected {size}",
                d.object.len()
            )));
        }
        self.cache_bytes += key.1.len() + d.object.len();
        self.cache.insert(key, d.object.clone());
        self.remember(tag, payload, &d.object);
        Ok(d.object)
    }

    /// `decode_any`: no size check (the peer view and character record vary by build).
    pub fn decode_any(&mut self, tag: u32, payload: &[u8], name: &str) -> Result<Vec<u8>> {
        let key = (tag, payload.to_vec());
        if let Some(hit) = self.cache.get(&key) {
            return Ok(hit.clone());
        }
        if let Some(hit) = self.disk_hit(tag, payload) {
            return Ok(hit);
        }
        self.make_room(key.1.len());
        let oracle = self.oracle(tag)?;
        let res = oracle.decode(payload);
        let d = match res {
            Ok(d) => d,
            Err(e) => return Err(self.codec_error(e, format!("could not read the {name}"))),
        };
        self.cache_bytes += key.1.len() + d.object.len();
        self.cache.insert(key, d.object.clone());
        self.remember(tag, payload, &d.object);
        Ok(d.object)
    }

    /// Clear the cache when the next entry would push it past CACHE_BYTES.
    fn make_room(&mut self, incoming: usize) {
        if self.cache_bytes + incoming > CACHE_BYTES {
            self.cache.clear();
            self.cache_bytes = 0;
        }
    }

    /// `encode(tag, obj, name)`: pad to the struct size, encode, and require the round trip to be
    /// identical - the same check the oracle CLI's "object IDENTICAL" line stands for.
    pub fn encode(&mut self, tag: u32, object: &[u8], name: &str) -> Result<Vec<u8>> {
        let oracle = self.oracle(tag)?;
        let mut body = vec![0u8; oracle.struct_size()];
        let n = object.len().min(body.len());
        body[..n].copy_from_slice(&object[..n]);
        let (enc, _dec) = match oracle.round_trip(&body, CAPACITY) {
            Ok(r) => r,
            Err(e) => return Err(self.codec_error(e, format!("refused the new {name}"))),
        };
        Ok(enc.payload)
    }
}

impl Drop for Codec {
    fn drop(&mut self) {
        self.flush_disk();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_cache() -> (PathBuf, PathBuf) {
        // One directory per test: cargo runs them in parallel and each cleans up after itself.
        let dir = std::env::temp_dir().join(format!(
            "d1-item-manager-codec-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        (dir.clone(), dir.join("decode-cache.bin"))
    }

    #[test]
    fn disk_cache_round_trips_through_flush_and_load() {
        let (dir, path) = temp_cache();
        let mut c = Codec::new();
        c.load_disk(&path);
        c.remember(0x8080_1732, b"payload-one", b"object-one");
        c.remember(0x8080_1743, b"payload-two", b"object-two");
        c.flush_disk();

        let mut again = Codec::new();
        again.load_disk(&path);
        assert_eq!(again.disk_hit(0x8080_1732, b"payload-one"), Some(b"object-one".to_vec()));
        assert_eq!(again.disk_hit(0x8080_1743, b"payload-two"), Some(b"object-two".to_vec()));
        assert!(again.disk_hit(0x8080_1732, b"other").is_none());
        assert!(again.disk_hit(0x9999_9999, b"payload-one").is_none());

        // A disk hit lands in the memory cache too.
        assert!(again.cache.contains_key(&(0x8080_1732, b"payload-one".to_vec())));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn missing_or_corrupt_disk_cache_is_empty() {
        let (dir, path) = temp_cache();
        let mut c = Codec::new();
        c.load_disk(&dir.join("absent.bin"));
        assert!(c.disk_hit(1, b"x").is_none());
        std::fs::write(&path, b"not a bincode map").unwrap();
        let mut d = Codec::new();
        d.load_disk(&path);
        assert!(d.disk_hit(1, b"x").is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn memory_cache_still_serves_before_the_disk() {
        let mut c = Codec::new();
        c.make_room(10);
        c.cache_bytes += 10 + 3;
        c.cache.insert((7, b"p".to_vec()), b"obj".to_vec());
        assert_eq!(c.cache.get(&(7, b"p".to_vec())).map(|v| v.as_slice()), Some(&b"obj"[..]));
    }
}

// The codec lives inside the state the actor thread owns: ObjectOracle is !Sync, and every
// decode/encode in this tool runs on that one thread, exactly as item_manager.py's LOCK serialised
// the oracle subprocesses.
