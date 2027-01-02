//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! Every table the item manager reads: the committed fixture TSVs/JSON (embedded at build time,
//! so the binary needs no checkout), the downloaded public manifest (Bungie's D1 data, DIM's
//! archive, kept in the data folder), and the derived maps - item catalog, talent grids, grids'
//! default nodes, progression caps, stat curves.
//!
//! The manifest-derived talent data was checked against tools/ps4_setup/d1-talent-grid.py: the
//! manifest's `exclusiveSets` partition equals the content table's `set` field on every
//! multi-member group (single-member content sets are irrelevant to both uses here), and the
//! first-node-of-each-set default matches `default_active` on sampled grids.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::path::Path;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::archive::JsonArchive;
use crate::error::Result;

// ── embedded fixture tables (ps4/fixtures/56578 + the responder's social tables) ─────────────
const ITEMS_TSV: &str = include_str!("../../d1-responder/data/social/items.tsv");
const BUCKETS_TSV: &str = include_str!("../../d1-responder/data/social/buckets.tsv");
const ITEM_CONTENT_INDEX: &str = include_str!("../../../../fixtures/56578/items/item-content-index.tsv");
const TALENT_GRID_INDEX: &str = include_str!("../../../../fixtures/56578/items/talent-grid-index.tsv");
const PROGRESSION_INDEX: &str = include_str!("../../../../fixtures/56578/progression/progression-index.tsv");
const PROGRESSION_CURVES: &str = include_str!("../../../../fixtures/56578/progression/progression-curves.tsv");
const STAT_CURVES: &str = include_str!("../../../../fixtures/56578/items/stat-curves.json");
const VENDOR_SALES: &str = include_str!("../../../../fixtures/56578/vendor/vendor-sales.tsv");
const STARTING_KIT: &str = include_str!("../../../../fixtures/56578/characters/starting-kit-lists.json");

// ── constants mirrored from item_manager.py ─────────────────────────────────────────────────
pub const MAX_LIGHT_LEVEL: i64 = 60;
pub const BUCKET_NAMES: &[(u32, &str)] = &[
    (1, "Consumables"), (2, "Primary Weapons"), (3, "Special Weapons"), (4, "Heavy Weapons"),
    (5, "Materials"), (6, "Subclass"), (7, "Helmet"), (8, "Gauntlets"), (9, "Chest Armor"),
    (10, "Leg Armor"), (11, "Class Armor"), (12, "Ships"), (13, "Vehicle"), (14, "Ghost"),
    (15, "Mission"), (25, "Emblems"), (26, "Bounties"), (27, "Shaders"), (28, "Emotes"),
    (29, "Ornaments"), (30, "Horns"), (31, "Glimmer"), (32, "Vanguard Marks"),
    (33, "Crucible Marks"), (34, "Silver"), (35, "Legendary Marks"), (36, "Artifacts"),
    (37, "Ornaments"),
];
/// The client's bucket table (the responder's vendor::BUCKETS): ordinal -> (first slot, count, scope).
pub const BUCKETS: &[(u32, (u32, u32, u32))] = &[
    (0x05, (0, 20, 0)), (0x01, (20, 20, 0)), (0x06, (40, 3, 0)), (0x07, (43, 10, 0)),
    (0x08, (53, 10, 0)), (0x09, (63, 10, 0)), (0x0A, (73, 10, 0)), (0x0B, (83, 10, 0)),
    (0x02, (93, 10, 0)), (0x03, (103, 10, 0)), (0x04, (113, 10, 0)), (0x0C, (123, 10, 0)),
    (0x0F, (133, 10, 0)), (0x0D, (143, 10, 0)), (0x0E, (153, 10, 0)), (0x11, (163, 5, 0)),
    (0x12, (168, 1, 0)), (0x10, (169, 20, 0)), (0x14, (189, 20, 0)), (0x15, (0, 20, 1)),
    (0x16, (20, 108, 1)), (0x17, (128, 72, 1)), (0x18, (200, 108, 1)), (0x13, (209, 1, 0)),
    (0x19, (210, 10, 0)), (0x1B, (220, 10, 0)), (0x1C, (230, 10, 0)), (0x1E, (240, 10, 0)),
    (0x1D, (250, 12, 0)), (0x1A, (262, 16, 0)), (0x1F, (308, 1, 1)), (0x20, (278, 1, 0)),
    (0x21, (279, 1, 0)), (0x22, (309, 1, 1)), (0x23, (310, 1, 1)), (0x24, (280, 10, 0)),
    (0x25, (290, 32, 0)), (0x26, (311, 1, 1)), (0x27, (312, 6, 1)),
];

pub fn bucket_range(bucket: u32) -> Option<(u32, u32, u32)> {
    BUCKETS.iter().find(|(b, _)| *b == bucket).map(|(_, r)| *r)
}

pub fn bucket_name(bucket: Option<u32>) -> String {
    match bucket {
        None => "Unknown slot".to_string(),
        Some(b) => BUCKET_NAMES
            .iter()
            .find(|(n, _)| *n == b)
            .map(|(_, s)| s.to_string())
            .unwrap_or_else(|| format!("Other ({b})")),
    }
}

pub const TIERS: &[(u32, &str)] = &[(2, "Basic"), (3, "Common"), (4, "Rare"), (5, "Legendary"), (6, "Exotic")];
pub const CLASSES: &[(u32, &str)] = &[(0, "Titan"), (1, "Hunter"), (2, "Warlock"), (3, "Any")];
pub const RACES: &[(u32, &str)] = &[(0, "Human"), (1, "Awoken"), (2, "Exo")];
pub const GENDERS: &[(u32, &str)] = &[(0, "Male"), (1, "Female")];
pub const CLASS_NAMES: [&str; 3] = ["Titan", "Hunter", "Warlock"];

pub const WEAPON_BUCKETS: std::ops::Range<u32> = 0x02..0x05;
pub const ARMOR_BUCKETS: std::ops::Range<u32> = 0x07..0x0C;
pub const SUBCLASS: u32 = 0x06;
pub const FIRST_SOID: u64 = 0xD100_0000_0001_0001;
pub const PADLOCK_SUBS: &[(u32, u32)] = &[(2, 615), (3, 616), (4, 614)];
pub const PADLOCK_COMPLETIONS: usize = 0x53C0;

/// Bucket -> index in the profile's 20 x u64 equipped array (vendor::equipped_index).
pub const EQUIP_INDEX: &[(u32, usize)] = &[
    (0x06, 0), (0x07, 1), (0x08, 2), (0x09, 3), (0x0A, 4), (0x0B, 5),
    (0x02, 6), (0x03, 7), (0x04, 8), (0x0D, 10), (0x0E, 11),
    (0x0C, 9), (0x19, 12), (0x1B, 13), (0x1C, 14), (0x1E, 15), (0x24, 16),
];

pub const ACCOUNT_CURRENCY: &[(u32, u32)] = &[(31, 308), (34, 309), (35, 310)];

// ── the item catalog row (one entry of ITEMS) ────────────────────────────────────────────────
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ItemDef {
    pub content: u32,
    pub hash: String,
    pub name: String,
    /// The game's bucket; None when it is not known (JSON null, as Python's None).
    pub bucket: Option<u32>,
    pub slot: String,
    pub tier: u32,
    pub rarity: String,
    pub cls: String,
    pub instanced: bool,
    pub equippable: bool,
    pub stack: u32,
    pub kind: u32,
    pub givable: bool,
    #[serde(rename = "type")]
    pub item_type: String,
    pub about: String,
    pub damage: String,
    pub stats: Vec<(String, String)>,
    pub icon_file: String,
    pub banner_file: String,
    pub item_bucket: String,
    pub place: String,
    // No skip_serializing_if: bincode (the disk cache) cannot represent a skipped struct field —
    // the bytes would misalign on load. items_json drops the nulls instead, keeping the
    // Python-shaped output.
    #[serde(default)]
    pub works: Option<bool>,
    #[serde(default)]
    pub problems: Option<Vec<String>>,
    #[serde(default)]
    pub blocked: Option<String>,
}

// ── small helpers ────────────────────────────────────────────────────────────────────────────
pub fn tsv_lines(text: &str) -> impl Iterator<Item = Vec<&str>> {
    text.lines()
        .filter(|l| !l.starts_with('#'))
        .filter_map(|l| {
            let p: Vec<&str> = l.split('\t').collect();
            (p.len() > 1).then_some(p)
        })
}

fn json_u64(v: &Value) -> Option<u64> {
    v.as_u64().or_else(|| v.as_str().and_then(|s| s.parse().ok()))
}



// ── manifest access ──────────────────────────────────────────────────────────────────────────
pub struct Manifest {
    /// The two archives as text + index (see archive.rs), not DOMs.
    pub base: JsonArchive,
    pub strings: JsonArchive,
    /// content index -> item hash (item-content-index.tsv: content<TAB>hash)
    pub content_to_hash: HashMap<u32, String>,
    /// item hash (u64) -> content index, for ornaments and audits
    pub hash_to_content: HashMap<u64, u32>,
    /// grid hash (u64) -> grid index (the element's +0x58 u16), and back
    pub grid_index: HashMap<u64, u32>,
    pub grid_hash_by_index: HashMap<u32, u64>,
    /// runtime progression index -> progression hash, and back
    pub prog_index_to_hash: HashMap<u32, u64>,
    pub prog_hash_to_index: HashMap<u64, u32>,
    /// game bucket -> DestinyInventoryBucketDefinition hash (buckets.tsv)
    pub bucket_hashes: HashMap<u32, u64>,
    /// character_level curve steps (progression-curves.tsv)
    pub level_steps: Vec<i64>,
    /// stat curves by hash (stat-curves.json)
    pub stat_curves: HashMap<u64, StatCurve>,
    /// Per grid hash: nodes as the manifest lists them.
    pub grids: HashMap<u64, Vec<GridNode>>,
    /// grid hash -> true when an exclusive set offers two or more shown nodes (CHOICE_GRIDS).
    pub choice_grids: HashMap<u64, bool>,
    /// item hash -> talent grid hash
    pub item_grid: HashMap<u64, u64>,
    /// item hash -> pure quality node indexes (upgrade_nodes)
    pub upgrade_nodes: HashMap<u64, HashSet<u16>>,
    /// item hash -> sorted distinct option counts of its random nodes (random_options)
    pub random_options: HashMap<u64, Vec<u32>>,
    /// grid hash -> (nodeIndex -> set id), set id = the smallest nodeIndex of the exclusive
    /// component ({node} + exlusiveWithNodes); NO_SET when the node has no exclusive peers.
    pub grid_sets: HashMap<u64, HashMap<i64, i64>>,
    /// grid hash -> default active node indexes (first of each exclusive set, all no-set nodes)
    pub default_active: HashMap<u64, Vec<u16>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GridNode {
    pub index: i64,
    pub column: i64,
    pub row: i64,
    pub name: String,
    pub about: String,
    pub icon: String,
    /// `exlusiveWithNodes` (Bungie's spelling): the nodeIndexes this node excludes. Empty = no set.
    pub exclusive_with: Vec<i64>,
}

#[derive(Debug, Clone)]
pub struct StatCurve {
    pub points: Vec<(f64, f64)>,
    pub quality_points: Vec<(f64, f64)>,
}

pub const NO_SET: i64 = 0x811C_9DC5_u32 as i64;

fn load_archive(path: &Path) -> JsonArchive {
    JsonArchive::load_gz(path).unwrap_or_else(|_| JsonArchive::empty())
}

impl Manifest {
    /// Read both manifest archives and every committed table. `hosted` blanks icon names, as the
    /// Python does (pictures are refused there). A missing or half-downloaded archive is not an
    /// error: load_manifest() of the Python answers {} and the catalog still serves numbers.
    pub fn load(manifest_dir: &Path, hosted: bool) -> Result<Self> {
        let base = load_archive(&manifest_dir.join("d1-manifest-base.json.gz"));
        let strings = load_archive(&manifest_dir.join("d1-manifest-strings-en.json.gz"));

        let mut content_to_hash = HashMap::new();
        let mut hash_to_content = HashMap::new();
        for line in ITEM_CONTENT_INDEX.lines() {
            if line.starts_with('#') || line.starts_with("item_hash") || line.trim().is_empty() {
                continue;
            }
            let mut p = line.split('\t');
            let (Some(h), Some(c)) = (p.next(), p.next()) else { continue };
            let Ok(hash) = u64::from_str_radix(h.trim_start_matches("0x"), 16) else { continue };
            let Ok(content) = c.parse::<u32>() else { continue };
            content_to_hash.insert(content, h.to_string());
            hash_to_content.insert(hash, content);
        }

        let mut grid_index = HashMap::new();
        let mut grid_hash_by_index = HashMap::new();
        let mut prog_index_to_hash = HashMap::new();
        let mut prog_hash_to_index = HashMap::new();
        for line in TALENT_GRID_INDEX.lines() {
            if line.starts_with('#') || line.starts_with("index") || line.trim().is_empty() {
                continue;
            }
            let mut p = line.split_whitespace();
            let (Some(i), Some(h)) = (p.next(), p.next()) else { continue };
            let (Ok(i), Ok(h)) = (i.parse::<u32>(), h.parse::<u64>()) else { continue };
            grid_index.insert(h, i);
            grid_hash_by_index.insert(i, h);
        }
        for line in PROGRESSION_INDEX.lines() {
            if line.starts_with('#') || line.trim().is_empty() {
                continue;
            }
            let p: Vec<&str> = line.split_whitespace().collect();
            if p.len() != 2 {
                continue;
            }
            let (Ok(i), Ok(h)) = (p[0].parse::<u32>(), p[1].parse::<u64>()) else { continue };
            prog_index_to_hash.insert(i, h);
            prog_hash_to_index.insert(h, i);
        }

        let mut bucket_hashes = HashMap::new();
        for p in tsv_lines(BUCKETS_TSV) {
            if p.len() > 2 && p[0].chars().all(|c| c.is_ascii_digit()) {
                if let (Ok(b), Ok(h)) = (p[0].parse::<u32>(), p[1].parse::<u64>()) {
                    bucket_hashes.insert(b, h);
                }
            }
        }

        // character_level steps: the last TSV column of the row whose second column is the name.
        let mut level_steps = Vec::new();
        for line in PROGRESSION_CURVES.lines() {
            if line.starts_with('#') {
                continue;
            }
            let p: Vec<&str> = line.split('\t').collect();
            if p.len() > 1 && p[1] == "character_level" {
                level_steps = p
                    .last()
                    .unwrap()
                    .split(',')
                    .filter_map(|x| x.trim().parse::<i64>().ok())
                    .collect();
                break;
            }
        }

        let mut stat_curves = HashMap::new();
        if let Ok(v) = serde_json::from_str::<Value>(STAT_CURVES) {
            if let Some(data) = v.get("data").and_then(|d| d.as_array()) {
                for c in data {
                    let hash = json_u64(&c["hash"]).unwrap_or(0);
                    let points = c["points"]
                        .as_array()
                        .map(|a| {
                            a.iter()
                                .filter_map(|p| {
                                    let xy = p.as_array()?;
                                    Some((xy.first()?.as_f64()?, xy.get(1)?.as_f64()?))
                                })
                                .collect()
                        })
                        .unwrap_or_default();
                    let quality_points = c
                        .get("quality_points")
                        .or_else(|| c.get("qualityPoints"))
                        .and_then(|x| x.as_array())
                        .map(|a| {
                            a.iter()
                                .filter_map(|p| {
                                    let xy = p.as_array()?;
                                    Some((xy.first()?.as_f64()?, xy.get(1)?.as_f64()?))
                                })
                                .collect()
                        })
                        .unwrap_or_default();
                    stat_curves.insert(hash, StatCurve { points, quality_points });
                }
            }
        }

        // ── talent grids from the manifest (+ English strings for names) ──
        // The scans below cost ~0.8 s; their result is a pure function of the two archives
        // and `hosted`, so it is cached beside them (cache.rs) and only rebuilt on change.
        // Hosted mode skips the cache: the manifest folder may sit outside the folders W()
        // lets this tool write, and the Python tool caches nothing there either.
        let fp = crate::cache::derived_fingerprint(manifest_dir, hosted);
        let cached = if hosted { None } else { crate::cache::load_derived(manifest_dir, fp) };
        let (grids, choice_grids, grid_sets, default_active, item_grid, upgrade_nodes, random_options) =
            match cached {
                Some(d) => (
                    d.grids,
                    d.choice_grids,
                    d.grid_sets,
                    d.default_active,
                    d.item_grid,
                    d.upgrade_nodes,
                    d.random_options,
                ),
                None => {
        let mut grids: HashMap<u64, Vec<GridNode>> = HashMap::new();
        let mut choice_grids: HashMap<u64, bool> = HashMap::new();
        let mut grid_sets: HashMap<u64, HashMap<i64, i64>> = HashMap::new();
        let mut default_active: HashMap<u64, Vec<u16>> = HashMap::new();
        let mut item_grid = HashMap::new();
        let mut upgrade_nodes: HashMap<u64, HashSet<u16>> = HashMap::new();
        let mut random_options: HashMap<u64, Vec<u32>> = HashMap::new();

        base.each_entry("DestinyTalentGridDefinition", |gh, g| {
            {
                let Ok(gh) = gh.parse::<u64>() else { return };
                let named = strings.entry("DestinyTalentGridDefinition", &gh.to_string());
                let named_nodes = named
                    .as_ref()
                    .and_then(|n| n.get("nodes"))
                    .and_then(|n| n.as_array());
                let mut nodes = Vec::new();
                if let Some(arr) = g.get("nodes").and_then(|n| n.as_array()) {
                    for (i, n) in arr.iter().enumerate() {
                        let index = n.get("nodeIndex").and_then(|x| x.as_i64()).unwrap_or(i as i64);
                        let column = n.get("column").and_then(|x| x.as_i64()).unwrap_or(-1);
                        let row = n.get("row").and_then(|x| x.as_i64()).unwrap_or(0);
                        let step = n.get("steps").and_then(|s| s.as_array()).and_then(|s| s.first());
                        let icon = if hosted {
                            String::new()
                        } else {
                            step.and_then(|s| s.get("icon"))
                                .and_then(|x| x.as_str())
                                .map(|s| {
                                    s.rsplit(['/', '\\']).next().unwrap_or(s).to_string()
                                })
                                .unwrap_or_default()
                        };
                        let text = named_nodes
                            .and_then(|a| a.get(i))
                            .and_then(|nn| nn.get("steps"))
                            .and_then(|s| s.as_array())
                            .and_then(|s| s.first());
                        let exclusive_with: Vec<i64> = n
                            .get("exlusiveWithNodes")
                            .and_then(|x| x.as_array())
                            .map(|a| a.iter().filter_map(|x| x.as_i64()).collect())
                            .unwrap_or_default();
                        nodes.push(GridNode {
                            index,
                            column,
                            row,
                            exclusive_with,
                            name: text
                                .and_then(|t| t.get("nodeStepName"))
                                .and_then(|x| x.as_str())
                                .unwrap_or("")
                                .to_string(),
                            about: text
                                .and_then(|t| t.get("nodeStepDescription"))
                                .and_then(|x| x.as_str())
                                .unwrap_or("")
                                .to_string(),
                            icon,
                        });
                    }
                }
                // CHOICE_GRIDS: an exclusive set offers two or more shown nodes. A node's set is
                // {itself} + exlusiveWithNodes; two or more shown members means a choice.
                let mut choices = false;
                for n in &nodes {
                    if n.column < 0 || n.exclusive_with.is_empty() {
                        continue;
                    }
                    let mut members = vec![n.index];
                    members.extend(n.exclusive_with.iter().copied());
                    let shown_count = members
                        .iter()
                        .filter(|mi| nodes.iter().any(|o| o.index == **mi && o.column >= 0))
                        .count();
                    if shown_count > 1 {
                        choices = true;
                    }
                }
                choice_grids.insert(gh, choices);

                // Set id per nodeIndex: the smallest index of {node} + its exclusive peers
                // (exclusive_with lists exactly the other members, so every member computes the
                // same id). NO_SET when the node excludes nothing.
                let mut sets_of: HashMap<i64, i64> = HashMap::new();
                for n in &nodes {
                    if n.exclusive_with.is_empty() {
                        sets_of.insert(n.index, NO_SET);
                    } else {
                        let mut members = vec![n.index];
                        members.extend(n.exclusive_with.iter().copied());
                        sets_of.insert(n.index, *members.iter().min().unwrap());
                    }
                }
                // default_active in node order: every no-set node, and the first node of each set
                // (the game's d1-talent-grid.py default_active: first of each set + all no-set).
                let mut ordered: Vec<u16> = Vec::new();
                let mut seen_sets: HashSet<i64> = HashSet::new();
                for n in &nodes {
                    if n.index < 0 || n.index >= 36 {
                        continue;
                    }
                    let sid = sets_of.get(&n.index).copied().unwrap_or(NO_SET);
                    if sid == NO_SET || seen_sets.insert(sid) {
                        ordered.push(n.index as u16);
                    }
                }
                default_active.insert(gh, ordered);
                grid_sets.insert(gh, sets_of);
                grids.insert(gh, nodes);
            }
        });

        // item hash -> grid hash, and the per-item derived sets. Items share grids, so the
        // grid-derived (upgrade_nodes, random_options) pair is computed once per grid hash.
        let mut grid_derived: HashMap<u64, (HashSet<u16>, Vec<u32>)> = HashMap::new();
        base.each_entry_u64("DestinyInventoryItemDefinition", "talentGridHash", |k, grid| {
            {
                let Ok(ih) = k.parse::<u64>() else { return };
                if grid != 0 {
                    item_grid.insert(ih, grid);
                }
                let (ups, opts) = grid_derived
                    .entry(grid)
                    .or_insert_with(|| {
                        let grid_def = base.entry("DestinyTalentGridDefinition", &grid.to_string());
                        // upgrade_nodes: pure quality nodes (affectsQuality, no perkHashes, no statHashes).
                        let mut ups = HashSet::new();
                        // random_options: sorted distinct step counts of isRandom nodes with >1 step.
                        let mut opts = Vec::new();
                        if let Some(g) = grid_def.as_ref() {
                            if let Some(ns) = g.get("nodes").and_then(|n| n.as_array()) {
                                for n in ns {
                                    let steps = n.get("steps").and_then(|s| s.as_array()).cloned().unwrap_or_default();
                                    if !steps.is_empty()
                                        && steps.iter().all(|st| {
                                            st.get("affectsQuality").and_then(|x| x.as_bool()).unwrap_or(false)
                                                && st.get("perkHashes").and_then(|x| x.as_array()).map(|a| a.is_empty()).unwrap_or(true)
                                                && st.get("statHashes").and_then(|x| x.as_array()).map(|a| a.is_empty()).unwrap_or(true)
                                        })
                                    {
                                        if let Some(idx) = n.get("nodeIndex").and_then(|x| x.as_i64()) {
                                            ups.insert(idx as u16);
                                        }
                                    }
                                }
                                let mut set = BTreeMap::new();
                                for n in ns {
                                    if n.get("isRandom").and_then(|x| x.as_bool()).unwrap_or(false) {
                                        if let Some(steps) = n.get("steps").and_then(|s| s.as_array()) {
                                            if steps.len() > 1 {
                                                set.insert(steps.len() as u32, ());
                                            }
                                        }
                                    }
                                }
                                opts = set.into_keys().collect();
                            }
                        }
                        (ups, opts)
                    })
                    .clone();
                upgrade_nodes.insert(ih, ups);
                random_options.insert(ih, opts);
            }
        });

        if !hosted {
            crate::cache::save_derived(
                manifest_dir,
                &crate::cache::Derived {
                    fp,
                    grids: grids.clone(),
                    choice_grids: choice_grids.clone(),
                    item_grid: item_grid.clone(),
                    upgrade_nodes: upgrade_nodes.clone(),
                    random_options: random_options.clone(),
                    grid_sets: grid_sets.clone(),
                    default_active: default_active.clone(),
                },
            );
        }
        (
            grids,
            choice_grids,
            grid_sets,
            default_active,
            item_grid,
            upgrade_nodes,
            random_options,
        )
                }
            };

        Ok(Self {
            base,
            strings,
            content_to_hash,
            hash_to_content,
            grid_index,
            grid_hash_by_index,
            prog_index_to_hash,
            prog_hash_to_index,
            bucket_hashes,
            level_steps,
            stat_curves,
            grids,
            choice_grids,
            item_grid,
            upgrade_nodes,
            random_options,
            grid_sets,
            default_active,
        })
    }

    /// `grids_.get(items.get(hash))` of talent_manifest(): the manifest node list of the item's grid.
    pub fn grid_nodes_for_item(&self, item_hash: u64) -> &[GridNode] {
        let grid = self.item_grid.get(&item_hash).copied().unwrap_or(0);
        self.grids.get(&grid).map(|v| v.as_slice()).unwrap_or(&[])
    }

    /// CHOICE_GRIDS.get(grid hash of the item).
    pub fn has_choices_for_item(&self, item_hash: u64) -> bool {
        let grid = self.item_grid.get(&item_hash).copied().unwrap_or(0);
        self.choice_grids.get(&grid).copied().unwrap_or(false)
    }

    /// `grid_for(item_hash)`: (grid index, active nodes) for `grids.Grids.for_item`.
    pub fn grid_for(&self, item_hash: u64) -> Option<(u32, Vec<u16>)> {
        if item_hash == 0 {
            return None;
        }
        let gh = self.item_grid.get(&item_hash).copied()?;
        let grid = *self.grid_index.get(&gh)?;
        let nodes = self.grids.get(&gh)?;
        if nodes.len() > 36 {
            return None;
        }
        let active = self.default_active.get(&gh)?.clone();
        Some((grid, active))
    }

    /// `talent_node.sets_of(grid index)`: nodeIndex -> set id (NO_SET when it excludes nothing),
    /// via the grid index -> grid hash tables.
    pub fn sets_of_index(&self, grid_index: u32) -> Option<HashMap<i64, i64>> {
        let hash = *self.grid_hash_by_index.get(&grid_index)?;
        self.grid_sets.get(&hash).cloned()
    }

    /// `grid_progression(item_hash)`: (runtime index, cap, name).
    pub fn grid_progression(&self, item_hash: u64) -> Option<(u32, u64, Option<String>)> {
        let item = self.base.entry("DestinyInventoryItemDefinition", &item_hash.to_string())?;
        let grid_hash = item.get("talentGridHash")?.as_u64()?;
        let grid = self.base.entry("DestinyTalentGridDefinition", &grid_hash.to_string())?;
        let prog_hash = grid.get("progressionHash")?.as_u64()?;
        let prog = self.base.entry("DestinyProgressionDefinition", &prog_hash.to_string())?;
        let cap: u64 = prog
            .get("steps")
            .and_then(|s| s.as_array())
            .map(|a| {
                a.iter()
                    .map(|s| s.get("progressTotal").and_then(|x| x.as_u64()).unwrap_or(0))
                    .sum()
            })
            .unwrap_or(0);
        let index = *self.prog_hash_to_index.get(&prog_hash)?;
        let name = prog.get("name").and_then(|x| x.as_str()).map(|s| s.to_string());
        Some((index, cap, name))
    }

    /// `load_manifest()`: the public item database by item hash.
    pub fn load_item_manifest(&self) -> HashMap<u64, Value> {
        let mut out = HashMap::new();
        let mut stat_names: HashMap<u64, String> = HashMap::new();
        self.strings.each_entry("DestinyStatDefinition", |k, v| {
            if let Ok(h) = k.parse::<u64>() {
                stat_names.insert(
                    h,
                    v.get("statName").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                );
            }
        });
        let mut buckets: HashMap<u64, String> = HashMap::new();
        self.base.each_entry("DestinyInventoryBucketDefinition", |k, v| {
            if let Ok(h) = k.parse::<u64>() {
                buckets.insert(
                    h,
                    v.get("bucketIdentifier").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                );
            }
        });
        const SHOWN_STATS: [&str; 20] = [
            "Attack", "Defense", "Light", "Impact", "Rate of Fire", "Range", "Stability", "Reload",
            "Magazine", "Charge Rate", "Blast Radius", "Velocity", "Speed", "Efficiency", "Energy",
            "Intellect", "Discipline", "Strength", "Durability", "Boost",
        ];
        let damage = |types: &Value| -> String {
            const DAMAGE: &[(u64, &str)] = &[(1, "Kinetic"), (2, "Arc"), (3, "Solar"), (4, "Void")];
            types
                .as_array()
                .and_then(|a| {
                    a.iter()
                        .filter_map(|x| x.as_u64())
                        .find_map(|x| DAMAGE.iter().find(|(d, _)| *d == x).map(|(_, s)| s.to_string()))
                })
                .unwrap_or_default()
        };
        self.base.each_entry("DestinyInventoryItemDefinition", |key, d| {
            {
                let Ok(ih) = key.parse::<u64>() else { return };
                let t = self.strings.entry("DestinyInventoryItemDefinition", key);
                // stats: {statHash: {value, minimum, maximum}} -> shown names only
                let mut stats: Vec<(String, String)> = Vec::new();
                if let Some(sm) = d.get("stats").and_then(|s| s.as_object()) {
                    let mut by_name: HashMap<String, String> = HashMap::new();
                    for (h, v) in sm {
                        let Ok(h) = h.parse::<u64>() else { continue };
                        let Some(name) = stat_names.get(&h).cloned() else { continue };
                        if !SHOWN_STATS.contains(&name.as_str()) {
                            continue;
                        }
                        let value = v.get("value").and_then(|x| x.as_f64()).unwrap_or(0.0);
                        let maximum = v.get("maximum").and_then(|x| x.as_f64()).unwrap_or(0.0);
                        if value == 0.0 && maximum == 0.0 {
                            continue;
                        }
                        let lo = v.get("minimum").and_then(|x| x.as_f64()).unwrap_or(0.0);
                        let hi = v.get("maximum").and_then(|x| x.as_f64()).unwrap_or(0.0);
                        let text = if lo != hi {
                            format!("{lo}-{hi}")
                        } else {
                            format!("{}", v.get("value").and_then(|x| x.as_f64()).unwrap_or(hi) as i64)
                        };
                        by_name.insert(name, text);
                    }
                    for n in SHOWN_STATS {
                        if let Some(v) = by_name.get(n) {
                            stats.push((n.to_string(), v.clone()));
                        }
                    }
                }
                let icon = if d.get("hasIcon").and_then(|x| x.as_bool()).unwrap_or(false) {
                    d.get("icon")
                        .and_then(|x| x.as_str())
                        .map(|s| s.rsplit('/').next().unwrap_or(s).to_string())
                        .unwrap_or_default()
                } else {
                    String::new()
                };
                let mut banner = d
                    .get("secondaryIcon")
                    .and_then(|x| x.as_str())
                    .map(|s| s.rsplit('/').next().unwrap_or(s).to_string())
                    .unwrap_or_default();
                if banner == "missing_icon.png" {
                    banner = String::new();
                }
                let base_name = {
                    let n = d.get("itemName").and_then(|x| x.as_str()).unwrap_or("");
                    if n.starts_with("###") {
                        String::new()
                    } else {
                        n.to_string()
                    }
                };
                let t_name = t
                    .as_ref()
                    .and_then(|x| x.get("itemName"))
                    .and_then(|x| x.as_str())
                    .unwrap_or("")
                    .trim()
                    .to_string();
                let bucket_hash = d.get("bucketTypeHash").and_then(|x| x.as_u64()).unwrap_or(0);
                let mut row = serde_json::Map::new();
                row.insert("banner".into(), Value::String(banner));
                row.insert("name".into(), Value::String(if !t_name.is_empty() { t_name } else { base_name }));
                row.insert(
                    "type".into(),
                    Value::String(
                        t.as_ref()
                            .and_then(|x| x.get("itemTypeName"))
                            .and_then(|x| x.as_str())
                            .or_else(|| d.get("itemTypeName").and_then(|x| x.as_str()))
                            .unwrap_or("")
                            .to_string(),
                    ),
                );
                row.insert(
                    "about".into(),
                    Value::String(
                        t.as_ref()
                            .and_then(|x| x.get("itemDescription"))
                            .and_then(|x| x.as_str())
                            .unwrap_or("")
                            .to_string(),
                    ),
                );
                row.insert("icon".into(), Value::String(icon));
                row.insert("damage".into(), Value::String(damage(&Value::Array(
                    d.get("damageTypes")
                        .and_then(|x| x.as_array())
                        .cloned()
                        .unwrap_or_default(),
                ))));
                row.insert(
                    "stats".into(),
                    Value::Array(
                        stats
                            .iter()
                            .map(|(n, v)| Value::Array(vec![Value::String(n.clone()), Value::String(v.clone())]))
                            .collect(),
                    ),
                );
                row.insert(
                    "bucket".into(),
                    Value::String(buckets.get(&bucket_hash).cloned().unwrap_or_default()),
                );
                row.insert("bucket_hash".into(), Value::from(bucket_hash));
                out.insert(ih, Value::Object(row));
            }
        });
        out
    }
}

// ── the catalog (load_items / client_buckets) ────────────────────────────────────────────────
pub struct Tables {
    pub manifest: Option<Manifest>,
    /// The public per-item manifest rows load_manifest() builds (kept as Values for platform.rs).
    pub item_defs: HashMap<u64, Value>,
    /// ITEMS: content index -> ItemDef.
    pub items: HashMap<u32, ItemDef>,
    /// Serialized /api/items rows (cached until reload).
    pub items_json: Vec<u8>,
    pub items_gzip: Vec<u8>,
    /// NAMES_STATUS.
    pub names: bool,
    pub names_message: String,
}

fn place_of(item_type: &str, name: &str, item_bucket: &str) -> &'static str {
    const WEAPON_TYPES: [&str; 11] = [
        "Auto Rifle", "Scout Rifle", "Hand Cannon", "Pulse Rifle", "Sniper Rifle", "Shotgun",
        "Fusion Rifle", "Rocket Launcher", "Machine Gun", "Sidearm", "Sword",
    ];
    const ARMOR_TYPES: [&str; 7] = [
        "Helmet", "Gauntlets", "Chest Armor", "Leg Armor", "Titan Mark", "Warlock Bond", "Hunter Cloak",
    ];
    const CONSUMABLE_TYPES: [&str; 13] = [
        "Consumable", "Material", "Material Exchange", "Currency", "Vehicle Upgrade", "Summoning Rune",
        "Sweets", "Candy", "Candy Satchel", "Junk", "Mystery Bag", "Buff", "Silver Dust",
    ];
    const CONSUMABLE_BUCKETS: [&str; 8] = [
        "BUCKET_CONSUMABLES", "BUCKET_MATERIALS", "BUCKET_HIDDEN", "BUCKET_CURRENCY_GLIMMER",
        "BUCKET_CURRENCY_FACTION_PVE", "BUCKET_CURRENCY_FACTION_PVP", "BUCKET_CURRENCY_SILVER",
        "BUCKET_CURRENCY_LEGENDARY",
    ];
    const EMOTE_TYPES: [&str; 2] = ["Emote", "Emote Bundle"];
    const QUESTS_TYPES: [&str; 36] = [
        "Package", "Bounty Reward", "Crucible Bounty", "Exotic Weapon Bounty", "Reef Bounty",
        "Completed Crucible Bounty", "Completed Vanguard Bounty", "Completed Iron Banner Bounty",
        "Completed Reef Bounty", "Treasure Map", "Mission Reward", "Invitation", "Quest Step",
        "Daily Reward", "Trials of Osiris", "Trials Reward", "Commendation", "Faction Badge",
        "Armsday Order", "Bribe", "Camera", "Refer-a-Friend Package", "Weapons Package", "Equipment",
        "Curio", "Relic", "Scorecard", "Book", "Vex Technology", "Queen's Orders", "Armor Package",
        "Message from Special Orders", "Message from Bungie", "Message from Zavala",
        "Message from Cayde-6", "Message from Ikora Rey",
    ];
    const BUCKET_PLACES: &[(u32, &str)] = &[
        (1, "consumables"), (2, "weapons"), (3, "weapons"), (4, "weapons"), (5, "consumables"),
        (7, "armour"), (8, "armour"), (9, "armour"), (10, "armour"), (11, "armour"),
        (12, "ships"), (13, "sparrows"), (14, "ghosts"), (15, "quests"), (25, "emblems"),
        (26, "quests"), (27, "shaders"), (28, "emotes"), (29, "ornaments"), (30, "sparrows"),
        (36, "artifacts"), (37, "ornaments"),
    ];
    let low = format!("{} {}", item_type, name).to_lowercase();
    if item_type == "Mask" {
        return "masks";
    }
    if EMOTE_TYPES.contains(&item_type) || item_bucket == "BUCKET_EMOTES" {
        return "emotes";
    }
    if low.contains("engram") {
        return "engrams";
    }
    if WEAPON_TYPES.contains(&item_type)
        || matches!(item_bucket, "BUCKET_PRIMARY_WEAPON" | "BUCKET_SPECIAL_WEAPON" | "BUCKET_HEAVY_WEAPON")
    {
        return "weapons";
    }
    if ARMOR_TYPES.contains(&item_type)
        || matches!(item_bucket, "BUCKET_HEAD" | "BUCKET_ARMS" | "BUCKET_CHEST" | "BUCKET_LEGS" | "BUCKET_CLASS_ITEMS")
    {
        return "armour";
    }
    if item_type == "Ship" || item_bucket == "BUCKET_SHIP" {
        return "ships";
    }
    if item_type == "Vehicle" || item_type == "Horn" || matches!(item_bucket, "BUCKET_VEHICLE" | "BUCKET_HORN") {
        return "sparrows";
    }
    if item_type == "Emblem" || item_bucket == "BUCKET_EMBLEM" {
        return "emblems";
    }
    if item_type == "Armor Shader" || item_type == "Restore Defaults" || item_bucket == "BUCKET_SHADER" {
        return "shaders";
    }
    if matches!(item_type, "Armor Ornament" | "Weapon Ornament" | "Armor Ornament Token") || item_bucket == "BUCKET_MODS" {
        return "ornaments";
    }
    if item_type == "Ghost Shell" || item_bucket == "BUCKET_GHOST" {
        return "ghosts";
    }
    if matches!(item_type, "Artifact" | "Titan Artifact" | "Hunter Artifact" | "Warlock Artifact")
        || item_bucket == "BUCKET_ARTIFACT"
    {
        return "artifacts";
    }
    if matches!(item_type, "Titan Subclass" | "Hunter Subclass" | "Warlock Subclass") || item_bucket == "BUCKET_BUILD" {
        return "gear";
    }
    if CONSUMABLE_TYPES.contains(&item_type) || CONSUMABLE_BUCKETS.contains(&item_bucket) {
        if item_bucket == "BUCKET_HIDDEN" && (name.to_lowercase().contains("curio") || name.to_lowercase().contains("relic")) {
            return "quests";
        }
        return "consumables";
    }
    if QUESTS_TYPES.contains(&item_type)
        || matches!(item_bucket, "BUCKET_BOUNTIES" | "BUCKET_MISSION" | "BUCKET_TEMPORARY" | "BUCKET_BOOK_SMALL" | "BUCKET_BOOK_LARGE")
    {
        return "quests";
    }
    // bucket: u32 (already resolved); BUCKET_PLACES fallback uses the game bucket number.
    // The caller passes the game bucket via a side channel: we encode it in item_bucket? No —
    // place_of in Python falls back to BUCKET_PLACES[item["bucket"]] where bucket is the game number.
    // We handle that in the caller by passing the numeric bucket through `item_bucket` hack? Cleaner:
    // this function returns "" for the fallback and the caller resolves it.
    let _ = BUCKET_PLACES;
    ""
}

/// place_of's fallback needs the numeric bucket; the caller resolves "" via bucket_place().
pub fn bucket_place(bucket: Option<u32>) -> &'static str {
    const BUCKET_PLACES: &[(u32, &str)] = &[
        (1, "consumables"), (2, "weapons"), (3, "weapons"), (4, "weapons"), (5, "consumables"),
        (7, "armour"), (8, "armour"), (9, "armour"), (10, "armour"), (11, "armour"),
        (12, "ships"), (13, "sparrows"), (14, "ghosts"), (15, "quests"), (25, "emblems"),
        (26, "quests"), (27, "shaders"), (28, "emotes"), (29, "ornaments"), (30, "sparrows"),
        (36, "artifacts"), (37, "ornaments"),
    ];
    bucket
        .and_then(|b| BUCKET_PLACES.iter().find(|(k, _)| *k == b).map(|(_, s)| *s))
        .unwrap_or("gear")
}

/// `client_buckets(names, manifest)`: the content->game-bucket map and the manifest-bucket-hash->game-bucket map.
fn client_buckets(
    manifest: &Manifest,
    item_defs: &HashMap<u64, Value>,
) -> (HashMap<u32, u32>, HashMap<u64, u32>) {
    let mut by_content: HashMap<u32, u32> = HashMap::new();
    for p in VENDOR_SALES.lines() {
        if p.starts_with('#') || p.starts_with("vendor") {
            continue;
        }
        let cols: Vec<&str> = p.split('\t').collect();
        if cols.len() < 7 {
            continue;
        }
        if let Ok(c) = cols[3].parse::<u32>() {
            if let Ok(b) = u32::from_str_radix(cols[4].trim_start_matches("0x"), 16) {
                by_content.insert(c, b);
            }
        }
        for cost in cols[6].split(',') {
            let q: Vec<&str> = cost.split(':').collect();
            if cost != "-" && q.len() >= 3 {
                if let (Ok(c), Ok(b)) = (
                    q[0].parse::<u32>(),
                    u32::from_str_radix(q[2].trim_start_matches("0x"), 16),
                ) {
                    by_content.insert(c, b);
                }
            }
        }
    }
    if let Ok(v) = serde_json::from_str::<Value>(STARTING_KIT) {
        if let Some(classes) = v.get("data").and_then(|d| d.as_array()) {
            for cls in classes {
                for key in ["items", "alternate_items"] {
                    if let Some(items) = cls.get(key).and_then(|i| i.as_array()) {
                        for i in items {
                            let idx = i.get("index").and_then(|x| x.as_u64()).unwrap_or(0) as u32;
                            let bucket = i.get("bucket").and_then(|x| x.as_u64()).unwrap_or(0) as u32;
                            by_content.entry(idx).or_insert(bucket);
                        }
                    }
                }
            }
        }
    }
    // pairs: manifest bucket hash -> game bucket, only where every row agrees.
    let mut pairs: HashMap<u64, Option<u32>> = HashMap::new();
    for (&c, &b) in &by_content {
        let Some(h) = manifest.content_to_hash.get(&c) else { continue };
        let Ok(hash) = u64::from_str_radix(h.trim_start_matches("0x"), 16) else { continue };
        let Some(mb) = item_defs.get(&hash).and_then(|d| d.get("bucket_hash")).and_then(|x| x.as_u64()) else { continue };
        if mb == 0 {
            continue;
        }
        pairs
            .entry(mb)
            .and_modify(|e| {
                if *e != Some(b) {
                    *e = None;
                }
            })
            .or_insert(Some(b));
    }
    let by_manifest: HashMap<u64, u32> = pairs
        .into_iter()
        .filter_map(|(k, v)| v.map(|b| (k, b)))
        .collect();
    (by_content, by_manifest)
}

/// `load_items()`: the whole catalog. `hosted` blanks icon/banner names.
pub fn load_items(manifest: &Manifest, item_defs: &HashMap<u64, Value>, hosted: bool) -> HashMap<u32, ItemDef> {
    let (by_content, by_manifest) = client_buckets(manifest, item_defs);
    let mut items = HashMap::new();
    for p in ITEMS_TSV.lines() {
        if p.starts_with('#') || p.starts_with("content") {
            continue;
        }
        let cols: Vec<&str> = p.split('\t').collect();
        if cols.len() < 7 {
            continue;
        }
        let nums: Vec<u32> = cols[..7].iter().filter_map(|x| x.parse().ok()).collect();
        if nums.len() < 7 {
            continue;
        }
        let (c, _bucket_tsv, tier, cls, flags, stack, kind) = (nums[0], nums[1], nums[2], nums[3], nums[4], nums[5], nums[6]);
        let h = manifest.content_to_hash.get(&c).cloned().unwrap_or_default();
        let m = if h.is_empty() {
            None
        } else {
            u64::from_str_radix(h.trim_start_matches("0x"), 16).ok().and_then(|x| item_defs.get(&x))
        };
        let bucket = by_content
            .get(&c)
            .copied()
            .or_else(|| {
                m.and_then(|d| d.get("bucket_hash")).and_then(|x| x.as_u64()).and_then(|bh| by_manifest.get(&bh).copied())
            });
        let (_first, _count, scope) = bucket.and_then(bucket_range).unwrap_or((0, 0, u32::MAX));
        let mut cls_i = cls;
        let name = m
            .and_then(|d| d.get("name"))
            .and_then(|x| x.as_str())
            .unwrap_or("")
            .to_string();
        // A "Classified" item's manifest entry is blanked, so its class 0 is no answer, not Titan.
        // Armour and subclasses keep it: they do belong to one class.
        if name.eq_ignore_ascii_case("classified")
            && cls == 0
            && !matches!(bucket, Some(6..=11))
        {
            cls_i = 3;
        }
        let (icon_file, banner_file) = if hosted {
            (String::new(), String::new())
        } else {
            (
                m.and_then(|d| d.get("icon")).and_then(|x| x.as_str()).unwrap_or("").to_string(),
                m.and_then(|d| d.get("banner")).and_then(|x| x.as_str()).unwrap_or("").to_string(),
            )
        };
        let givable = (scope == 0 && bucket.map(|b| BUCKET_NAMES.iter().any(|(n, _)| *n == b)).unwrap_or(false))
            || matches!(bucket, Some(31 | 34 | 35));
        let mut it = ItemDef {
            content: c,
            hash: h,
            name,
            bucket,
            slot: bucket_name(bucket),
            tier,
            rarity: TIERS.iter().find(|(t, _)| *t == tier).map(|(_, s)| s.to_string()).unwrap_or_else(|| "None".into()),
            cls: CLASSES.iter().find(|(k, _)| *k == cls_i).map(|(_, s)| s.to_string()).unwrap_or_else(|| "Any".into()),
            instanced: flags & 4 != 0,
            equippable: flags & 2 != 0,
            stack,
            kind,
            givable,
            item_type: m.and_then(|d| d.get("type")).and_then(|x| x.as_str()).unwrap_or("").to_string(),
            about: m.and_then(|d| d.get("about")).and_then(|x| x.as_str()).unwrap_or("").to_string(),
            damage: m.and_then(|d| d.get("damage")).and_then(|x| x.as_str()).unwrap_or("").to_string(),
            stats: m
                .and_then(|d| d.get("stats"))
                .and_then(|x| serde_json::from_value::<Vec<(String, String)>>(x.clone()).ok())
                .unwrap_or_default(),
            icon_file,
            banner_file,
            item_bucket: m.and_then(|d| d.get("bucket")).and_then(|x| x.as_str()).unwrap_or("").to_string(),
            place: String::new(),
            works: None,
            problems: None,
            blocked: None,
        };
        it.place = {
            let p = place_of(&it.item_type, &it.name, &it.item_bucket);
            if p.is_empty() {
                bucket_place(it.bucket).to_string()
            } else {
                p.to_string()
            }
        };
        if it.item_type == "Horn" {
            it.instanced = true;
            it.equippable = true;
        }
        items.insert(c, it);
    }
    // audit_weapons.py / audit_items.py results, when present in DATA/work.
    items
}

/// `_items_json()`: the sorted catalog rows as JSON bytes.
pub fn items_json(items: &HashMap<u32, ItemDef>) -> Vec<u8> {
    let mut rows: Vec<Value> = items
        .values()
        .map(|i| {
            let mut v = serde_json::to_value(i).unwrap_or(Value::Null);
            if let Some(o) = v.as_object_mut() {
                o.insert("icon".into(), Value::String(i.icon_file.clone()));
                o.insert("banner".into(), Value::String(i.banner_file.clone()));
                // Python's dicts omit these keys when unset; serde emits them as null now that
                // the struct can't skip fields for bincode's sake.
                for key in ["works", "problems", "blocked"] {
                    if o.get(key).is_some_and(Value::is_null) {
                        o.remove(key);
                    }
                }
            }
            v
        })
        .collect();
    rows.sort_by(|a, b| {
        let key = |v: &Value| {
            let bucket = v.get("bucket").and_then(|x| x.as_u64()).map(|b| b as i64).unwrap_or(999);
            let tier = -(v.get("tier").and_then(|x| x.as_i64()).unwrap_or(0));
            let name = v.get("name").and_then(|x| x.as_str()).unwrap_or("").to_string();
            // items.tsv is content-sorted and Python's sort is stable, so ties fall back to content.
            let content = v.get("content").and_then(|x| x.as_u64()).unwrap_or(0);
            (bucket, tier, name, content)
        };
        key(a).cmp(&key(b))
    });
    crate::jsonfmt::dumps(&Value::Array(rows))
}

/// Apply the audit files (weapon-audit.json / item-audit.json under DATA/work) like load_items does.
pub fn apply_audits(items: &mut HashMap<u32, ItemDef>, work: &Path) {
    for audit in ["weapon-audit.json", "item-audit.json"] {
        let path = work.join(audit);
        let Ok(text) = std::fs::read_to_string(&path) else { continue };
        let Ok(map) = serde_json::from_str::<HashMap<String, Value>>(&text) else { continue };
        for (c, a) in map {
            let Ok(c) = c.parse::<u32>() else { continue };
            let Some(it) = items.get_mut(&c) else { continue };
            it.works = a.get("ok").and_then(|x| x.as_bool());
            it.problems = a
                .get("problems")
                .and_then(|x| x.as_array())
                .map(|arr| arr.iter().filter_map(|x| x.as_str().map(|s| s.to_string())).collect());
            let problems = it.problems.clone().unwrap_or_default();
            if problems.iter().any(|p| p.contains("equipment entry 255"))
                || (it.name.contains("Engram") && problems.iter().any(|p| p.starts_with("no model")))
            {
                it.givable = false;
                it.blocked = Some(
                    "The game can't equip this (no slot or no model in its data), so it isn't offered.".into(),
                );
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::archive::JsonArchive;

    fn manifest() -> Manifest {
        Manifest {
            base: JsonArchive::empty(),
            strings: JsonArchive::empty(),
            content_to_hash: HashMap::new(),
            hash_to_content: HashMap::new(),
            grid_index: HashMap::new(),
            grid_hash_by_index: HashMap::new(),
            prog_index_to_hash: HashMap::new(),
            prog_hash_to_index: HashMap::new(),
            bucket_hashes: HashMap::new(),
            level_steps: Vec::new(),
            stat_curves: HashMap::new(),
            grids: HashMap::new(),
            choice_grids: HashMap::new(),
            item_grid: HashMap::new(),
            upgrade_nodes: HashMap::new(),
            random_options: HashMap::new(),
            grid_sets: HashMap::new(),
            default_active: HashMap::new(),
        }
    }

    fn item(content: u32, name: &str, bucket: Option<u32>, tier: u32) -> ItemDef {
        ItemDef {
            content,
            hash: format!("0x{content:016x}"),
            name: name.to_string(),
            bucket,
            slot: bucket_name(bucket),
            tier,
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
            stats: vec![],
            icon_file: format!("icon{content}.png"),
            banner_file: format!("banner{content}.png"),
            item_bucket: "BUCKET_PRIMARY_WEAPON".into(),
            place: String::new(),
            works: None,
            problems: None,
            blocked: None,
        }
    }

    #[test]
    fn bucket_tables_agree_with_the_client_ranges() {
        assert_eq!(bucket_range(2), Some((93, 10, 0)));
        assert_eq!(bucket_range(0x15), Some((0, 20, 1)), "scope-1 vault range");
        assert!(bucket_range(0x30).is_none());
        assert_eq!(bucket_name(Some(1)), "Consumables");
        assert_eq!(bucket_name(Some(26)), "Bounties");
        assert_eq!(bucket_name(Some(0x77)), "Other (119)");
        assert_eq!(bucket_name(None), "Unknown slot");
        assert_eq!(bucket_place(Some(2)), "weapons");
        assert_eq!(bucket_place(Some(14)), "ghosts");
        assert_eq!(bucket_place(Some(0x77)), "gear", "unknown buckets fall back to gear");
        assert_eq!(bucket_place(None), "gear");
    }

    #[test]
    fn place_of_routes_each_item_family() {
        assert_eq!(place_of("Auto Rifle", "Monte Carlo", "BUCKET_PRIMARY_WEAPON"), "weapons");
        assert_eq!(place_of("Chest Armor", "Rat King", "BUCKET_CHEST"), "armour");
        assert_eq!(place_of("Ghost Shell", "Legend of Aksis", "BUCKET_GHOST"), "ghosts");
        assert_eq!(place_of("Ship", "RS-99 Ancestor", "BUCKET_SHIP"), "ships");
        assert_eq!(place_of("Material", "Fusion Core", "BUCKET_MATERIALS"), "consumables");
        assert_eq!(place_of("Exotic Weapon Bounty", "Ascendant Challenge", "BUCKET_BOUNTIES"), "quests");
        assert_eq!(place_of("Emblem", "Thorncaller", "BUCKET_EMBLEM"), "emblems");
        assert_eq!(place_of("Emote", "Floss", "BUCKET_EMOTES"), "emotes");
        assert_eq!(place_of("Titan Subclass", "Striker", "BUCKET_BUILD"), "gear");
        assert_eq!(place_of("Mask", "Suited Up", "BUCKET_HIDDEN"), "masks");
        assert_eq!(place_of("???", "???", "BUCKET_UNKNOWN"), "");
    }

    #[test]
    fn tsv_lines_skips_comments_and_short_rows() {
        let lines: Vec<Vec<&str>> = tsv_lines("# comment\na\tb\nonlyone\nx\ty\tz\n").collect();
        assert_eq!(lines, vec![vec!["a", "b"], vec!["x", "y", "z"]]);
    }

    #[test]
    fn items_json_sorts_by_bucket_desc_tier_name_and_uses_python_separators() {
        let mut items = HashMap::new();
        items.insert(2, item(2, "Bravo", Some(2), 5));
        items.insert(1, item(1, "Alpha", Some(2), 5));
        items.insert(3, item(3, "Alpha", Some(2), 4)); // lower tier sorts after
        items.insert(4, item(4, "Zulu", Some(1), 2));   // earlier bucket sorts first

        let out = items_json(&items);
        let text = String::from_utf8(out.clone()).unwrap();
        let positions: Vec<usize> = ["\"content\": 4", "\"content\": 1", "\"content\": 2", "\"content\": 3"]
            .iter()
            .map(|needle| text.find(needle).unwrap())
            .collect();
        assert!(positions.windows(2).all(|w| w[0] < w[1]), "order was {positions:?}");
        // Python separators and the icon/banner fields the page expects.
        assert!(text.contains("\"content\": 4"), "{text}");
        assert!(text.contains("\"icon\": \"icon4.png\""));
        assert!(text.contains("\"banner\": \"banner4.png\""));
        assert!(!text.contains("\"content\":4"), "compact separators leaked");
        // None-valued audit fields stay absent, like Python's dicts.
        assert!(!text.contains("\"works\""), "{text}");
        assert!(!text.contains("\"blocked\""));
        // Round-trips as JSON.
        let parsed: Value = serde_json::from_slice(&out).unwrap();
        assert_eq!(parsed.as_array().unwrap().len(), 4);
    }

    #[test]
    fn load_items_builds_a_row_per_items_tsv_line() {
        // The embedded items.tsv is committed fixture data; with an empty manifest no row has a
        // hash or a manifest name, but vendor-sales.tsv and starting-kit-lists.json still give
        // many rows their game bucket.
        let items = load_items(&manifest(), &HashMap::new(), false);
        assert!(items.len() > 1000, "expected the full fixture table, got {}", items.len());
        let bucketed = items.values().filter(|i| i.bucket.is_some()).count();
        assert!(bucketed > 100, "the committed vendor/kit tables should bucket rows, got {bucketed}");
        for it in items.values() {
            assert_eq!(it.hash, "");
            assert_eq!(it.name, "");
            if it.bucket.is_none() {
                assert_eq!(it.slot, "Unknown slot");
            }
        }
        // Every row survives serde round-trip for the cache.
        for it in items.values().take(50) {
            let v = serde_json::to_value(it).unwrap();
            let back: ItemDef = serde_json::from_value(v).unwrap();
            assert_eq!(back.content, it.content);
        }
    }

    #[test]
    fn grid_accessors_answer_empty_for_unknown_hashes() {
        let m = manifest();
        assert!(m.grid_nodes_for_item(0).is_empty());
        assert!(!m.has_choices_for_item(0));
        assert!(m.grid_for(0).is_none());
        assert!(m.sets_of_index(0).is_none());
        assert!(m.grid_progression(0).is_none());
    }
}
