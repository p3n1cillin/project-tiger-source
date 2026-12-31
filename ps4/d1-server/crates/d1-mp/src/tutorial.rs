// SPDX-License-Identifier: GPL-2.0-or-later
//! The host and responder already share a per-run activity file. Use a sibling
//! marker for the rifle handoff, even on a hosted set with persistence disabled.
//! It conveys no item, amount, or external path. The responder owns the grant.
use std::path::{Path, PathBuf};

/// Pending record in the tutorial profile: crc32("starter_rifle").
pub const RIFLE: u64 = 0x827d_baf0;

pub fn marker(run: &Path, account: u64, character: u64) -> Option<PathBuf> {
    if account == 0 || character == 0 { return None; }
    let mut name = run.file_name()?.to_owned();
    name.push(format!(".rifle-{account:016x}-{character:016x}"));
    Some(run.with_file_name(name))
}

pub fn configured(grants: &str) -> bool {
    grants.split(';').filter_map(|s| s.split_once('=')).any(|(nonce, _)| {
        let n = nonce.trim();
        n.strip_prefix("0x").map_or_else(|| n.parse().ok(), |h| u64::from_str_radix(h, 16).ok()) == Some(RIFLE)
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rifle_is_scoped_to_the_session_and_guardian() {
        let path = |name: &str, a, c| marker(Path::new(name), a, c);
        let first = path("run.one", 1, 2);
        assert_ne!(first, path("run.two", 1, 2));
        assert_ne!(first, path("run.one", 3, 2));
        assert_ne!(first, path("run.one", 1, 4));
        assert_eq!(path("run.one", 0, 2), None);
        assert!(configured("5=other;0x827dbaf0=file"));
        assert!(!configured("5=0x827dbaf0"));
    }
}
