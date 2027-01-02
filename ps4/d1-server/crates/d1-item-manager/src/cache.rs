//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! Derived-data caches. The manifest archives are ~50 MB of JSON; turning them into the
//! talent-grid maps and the item catalog costs ~1.5 s of parsing on every start, yet the
//! inputs only change when the downloaded archives or the audit files do. Both results are
//! deterministic, so they are kept next to their inputs as small binary caches keyed by a
//! fingerprint of those inputs: a matching fingerprint loads in a fraction of the parse.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::tables::{GridNode, ItemDef};

/// Bump when a cached structure changes shape; stale caches are then ignored.
const VERSION: u32 = 3;

fn fingerprint(buf: &[u8]) -> u64 {
    let mut h = Sha256::new();
    h.update(buf);
    u64::from_le_bytes(h.finalize()[..8].try_into().unwrap())
}

fn file_tag(path: &Path, out: &mut Vec<u8>) {
    match std::fs::metadata(path) {
        Ok(m) => {
            out.extend_from_slice(path.file_name().map(|n| n.as_encoded_bytes()).unwrap_or_default());
            out.extend_from_slice(&m.len().to_le_bytes());
            if let Ok(t) = m.modified() {
                out.extend_from_slice(&t.duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0).to_le_bytes());
            }
        }
        Err(_) => {
            out.extend_from_slice(b"missing:");
            out.extend_from_slice(path.file_name().map(|n| n.as_encoded_bytes()).unwrap_or_default());
        }
    }
    out.push(0);
}

/// What the manifest-derived maps depend on: the two archives' identity and `hosted`
/// (which blanks grid icons). Fixture TSVs are compiled in, so a new binary is a new cache
/// only through VERSION.
fn manifest_fingerprint(manifest_dir: &Path, hosted: bool) -> u64 {
    let mut buf = Vec::new();
    buf.extend_from_slice(&VERSION.to_le_bytes());
    buf.push(hosted as u8);
    file_tag(&manifest_dir.join("d1-manifest-base.json.gz"), &mut buf);
    file_tag(&manifest_dir.join("d1-manifest-strings-en.json.gz"), &mut buf);
    fingerprint(&buf)
}

/// The item catalog additionally depends on the audit files under `work`.
pub fn catalog_fingerprint(manifest_dir: &Path, hosted: bool, work: &Path) -> u64 {
    let mut buf = Vec::new();
    buf.extend_from_slice(&manifest_fingerprint(manifest_dir, hosted).to_le_bytes());
    for name in ["weapon-audit.json", "item-audit.json"] {
        let path = work.join(name);
        match std::fs::read(&path) {
            Ok(bytes) => buf.extend_from_slice(&bytes),
            Err(_) => buf.extend_from_slice(b"absent"),
        }
        buf.push(0);
    }
    fingerprint(&buf)
}

// ── the manifest's derived maps (everything the two archive scans produce) ──────────────────
#[derive(Serialize, Deserialize)]
pub struct Derived {
    pub fp: u64,
    pub grids: HashMap<u64, Vec<GridNode>>,
    pub choice_grids: HashMap<u64, bool>,
    pub item_grid: HashMap<u64, u64>,
    pub upgrade_nodes: HashMap<u64, std::collections::HashSet<u16>>,
    pub random_options: HashMap<u64, Vec<u32>>,
    pub grid_sets: HashMap<u64, HashMap<i64, i64>>,
    pub default_active: HashMap<u64, Vec<u16>>,
}

#[derive(Serialize, Deserialize)]
pub struct Catalog {
    pub fp: u64,
    pub items: HashMap<u32, ItemDef>,
    pub items_json: Vec<u8>,
    pub items_gzip: Vec<u8>,
}

fn read_bin<T: for<'de> Deserialize<'de>>(path: &Path) -> Option<T> {
    let bytes = std::fs::read(path).ok()?;
    bincode::deserialize(&bytes).ok()
}

fn write_bin<T: Serialize>(path: &Path, value: &T) -> std::io::Result<()> {
    let bytes = bincode::serialize(value).map_err(std::io::Error::other)?;
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, bytes)?;
    std::fs::rename(&tmp, path)
}

pub fn derived_path(manifest_dir: &Path) -> PathBuf {
    manifest_dir.join("d1-derived.bin")
}

pub fn catalog_path(data: &Path) -> PathBuf {
    data.join("catalog-cache.bin")
}

/// The cached derived maps when `fp` matches, else None.
pub fn load_derived(manifest_dir: &Path, fp: u64) -> Option<Derived> {
    let d = read_bin::<Derived>(&derived_path(manifest_dir))?;
    (d.fp == fp).then_some(d)
}

pub fn save_derived(manifest_dir: &Path, d: &Derived) {
    let _ = write_bin(&derived_path(manifest_dir), d);
}

pub fn load_catalog(data: &Path, fp: u64) -> Option<Catalog> {
    let c = read_bin::<Catalog>(&catalog_path(data))?;
    (c.fp == fp).then_some(c)
}

pub fn save_catalog(data: &Path, c: &Catalog) {
    let _ = write_bin(&catalog_path(data), c);
}

/// `manifest_fingerprint` for tables.rs (kept crate-visible through this re-export-free path:
/// tables.rs calls the pieces itself is not possible, so expose a thin wrapper).
pub fn derived_fingerprint(manifest_dir: &Path, hosted: bool) -> u64 {
    manifest_fingerprint(manifest_dir, hosted)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tables::ItemDef;

    fn temp_dir() -> PathBuf {
        // One directory per test: cargo runs them in parallel and each cleans up after itself.
        let dir = std::env::temp_dir().join(format!(
            "d1-item-manager-cache-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn item(content: u32, name: &str) -> ItemDef {
        ItemDef {
            content,
            hash: format!("0x{content:016x}"),
            name: name.to_string(),
            bucket: Some(2),
            slot: "Primary".into(),
            tier: 4,
            rarity: "Rare".into(),
            cls: "Titan".into(),
            instanced: true,
            equippable: true,
            stack: 1,
            kind: 0,
            givable: true,
            item_type: "Auto Rifle".into(),
            about: String::new(),
            damage: "Kinetic".into(),
            stats: vec![("Attack".into(), "300".into())],
            icon_file: "icon.png".into(),
            banner_file: "banner.png".into(),
            item_bucket: "Weapons".into(),
            place: "Primary Weapons".into(),
            works: Some(true),
            problems: None,
            blocked: None,
        }
    }

    #[test]
    fn catalog_cache_round_trips_and_checks_the_fingerprint() {
        let dir = temp_dir();
        let mut items = HashMap::new();
        items.insert(42, item(42, "Monte Carlo"));
        let c = Catalog {
            fp: 7,
            items,
            items_json: b"[{\"content\": 42}]".to_vec(),
            items_gzip: vec![0x1f, 0x8b, 1, 2],
        };
        save_catalog(&dir, &c);
        assert!(catalog_path(&dir).is_file(), "cache file was not written");
        let raw = std::fs::read(catalog_path(&dir)).unwrap();
        let probe: std::result::Result<Catalog, _> = bincode::deserialize(&raw);
        assert!(probe.is_ok(), "bincode round-trip failed: {:?}", probe.err());

        let hit = load_catalog(&dir, 7).expect("fingerprint match");
        assert_eq!(hit.items.len(), 1);
        assert_eq!(hit.items[&42].name, "Monte Carlo");
        assert_eq!(hit.items[&42].stats, vec![("Attack".to_string(), "300".to_string())]);
        assert_eq!(hit.items_json, b"[{\"content\": 42}]".to_vec());
        assert_eq!(hit.items_gzip, vec![0x1f, 0x8b, 1, 2]);
        assert!(load_catalog(&dir, 8).is_none(), "a changed input must miss");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn derived_cache_round_trips() {
        let dir = temp_dir();
        let manifest_dir = dir.join("manifest");
        std::fs::create_dir_all(&manifest_dir).unwrap();
        let mut d = Derived {
            fp: 3,
            grids: HashMap::new(),
            choice_grids: HashMap::new(),
            item_grid: HashMap::from([(55, 77)]),
            upgrade_nodes: HashMap::from([(55, std::collections::HashSet::from([1, 2]))]),
            random_options: HashMap::from([(55, vec![2, 4])]),
            grid_sets: HashMap::from([(77, HashMap::from([(1, 1), (2, 1)]))]),
            default_active: HashMap::from([(77, vec![1, 2])]),
        };
        d.grids.insert(
            77,
            vec![crate::tables::GridNode {
                index: 1,
                column: 0,
                row: 0,
                name: "Node".into(),
                about: String::new(),
                icon: String::new(),
                exclusive_with: vec![],
            }],
        );
        save_derived(&manifest_dir, &d);

        let hit = load_derived(&manifest_dir, 3).expect("fingerprint match");
        assert_eq!(hit.item_grid[&55], 77);
        assert!(hit.upgrade_nodes[&55].contains(&2));
        assert_eq!(hit.random_options[&55], vec![2, 4]);
        assert_eq!(hit.grid_sets[&77][&2], 1);
        assert_eq!(hit.default_active[&77], vec![1, 2]);
        assert_eq!(hit.grids[&77][0].name, "Node");
        assert!(load_derived(&manifest_dir, 4).is_none());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn fingerprint_covers_the_inputs() {
        let dir = temp_dir();
        let mdir = dir.join("m");
        std::fs::create_dir_all(&mdir).unwrap();
        let f = catalog_fingerprint(&mdir, false, &dir);
        assert_eq!(f, catalog_fingerprint(&mdir, false, &dir), "same inputs, same fingerprint");
        assert_ne!(f, catalog_fingerprint(&mdir, true, &dir), "hosted changes it");
        std::fs::write(mdir.join("d1-manifest-base.json.gz"), b"x").unwrap();
        assert_ne!(f, catalog_fingerprint(&mdir, false, &dir), "archive presence changes it");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
