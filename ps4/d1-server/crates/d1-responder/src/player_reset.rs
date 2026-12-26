// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//! Applying a requested Guardian reset to a player store ([`d1_status::reset`]). The record is never deleted: it is
//! renamed to `<record>.pre-reset-<time>`, and `.reset-applied-<player>` in the store folder remembers the time, so a
//! record put back by hand stays.

use std::fs::File;
use std::path::Path;

use crate::player_store::sidecar;

/// Held around every check and write of a record, across the processes that share the store folder.
pub fn lock(dir: &Path) -> anyhow::Result<File> {
    let f = File::options().create(true).truncate(false).write(true).open(dir.join(".reset.lock"))?;
    f.lock()?;
    Ok(f)
}

/// The time of the newest reset asked for `player` (0: none).
pub fn asked(dir: &Path, player: &str) -> anyhow::Result<u64> {
    Ok(d1_status::reset::stamp(&d1_status::reset::marker(dir, player))?)
}

/// Set `record` (and its previous copy, which a recovery would read) aside if a newer reset was asked than the last one
/// applied. The caller holds [`lock`]. On an error both files are where they were.
pub fn apply(dir: &Path, record: &Path, player: &str) -> anyhow::Result<u64> {
    let at = asked(dir, player)?;
    let applied = dir.join(format!(".reset-applied-{player}"));
    if at <= d1_status::reset::stamp(&applied)? {
        return Ok(at);
    }
    let mut moved = Vec::new();
    let result = (|| -> anyhow::Result<()> {
        for from in [sidecar(record, "prev"), record.to_path_buf()] {
            if from.exists() {
                let to = sidecar(&from, &format!("pre-reset-{at}"));
                anyhow::ensure!(!to.exists(), "{} is already there", to.display());
                std::fs::rename(&from, &to)?;
                moved.push((from, to));
            }
        }
        d1_status::reset::write(&applied, at)?;
        Ok(())
    })();
    if let Err(e) = result {
        for (from, to) in moved.iter().rev() {
            let _ = std::fs::rename(to, from);
        }
        return Err(e);
    }
    tracing::warn!("      💾 player store: a Guardian reset was asked for; {} file(s) set aside (pre-reset-{at})", moved.len());
    Ok(at)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::player_store::{filed_player, identity_for, Identity, Sources, Store};
    use std::path::PathBuf;

    /// `<temp>/<name>/together` with one filed player, Alice.
    fn folder(name: &str) -> (PathBuf, PathBuf, Identity) {
        let root = std::env::temp_dir().join(format!("d1-reset-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let dir = root.join("together");
        let id = identity_for(&dir, "Alice", Identity::allocated(61)).unwrap();
        assert_eq!(filed_player(&dir, &id).as_deref(), Some("Alice"));
        (root, dir, id)
    }

    fn open(dir: &Path, id: Identity) -> Store {
        Store::open(dir, id.account, id.character, id.profile, &Sources::default()).unwrap()
    }

    fn played(s: &mut Store) {
        s.chr_mut().created = true;
        s.chr_mut().played = true;
        s.save("played").unwrap();
    }

    fn ask(dir: &Path, at: u64) {
        d1_status::reset::write(&d1_status::reset::marker(dir, "Alice"), at).unwrap();
    }

    fn created_on_disk(file: &Path) -> bool {
        std::fs::read_to_string(file).is_ok_and(|t| t.contains("\"created\": true"))
    }

    #[test]
    fn a_late_save_from_either_copy_never_brings_the_old_guardian_back() {
        let (root, dir, id) = folder("late");
        let file = Store::file_for(&dir, id.account);
        let mut a = open(&dir, id);
        played(&mut a);
        played(&mut a); // a .prev that holds the Guardian too
        let mut b = open(&dir, id);
        b.touch("a change waiting for the periodic save");
        ask(&dir, 1000);

        assert!(b.flush().unwrap());
        for copy in [sidecar(&file, "pre-reset-1000"), sidecar(&sidecar(&file, "prev"), "pre-reset-1000")] {
            assert!(created_on_disk(&copy), "{}", copy.display());
        }
        assert!(!created_on_disk(&file) && !b.any_created() && b.creation_open(), "the next sign-in creates a Guardian");
        a.save("signout").unwrap();
        assert!(!a.any_created() && !created_on_disk(&file));
        assert!(!created_on_disk(&sidecar(&file, "prev")));

        // The new Guardian is saved and stays: one request applies once.
        played(&mut a);
        assert!(open(&dir, id).any_created());
        assert!(identity_for(&dir, "Alice", Identity::allocated(62)).unwrap() == id, "name and ids are reused");

        // A record put back by hand stays.
        std::fs::copy(sidecar(&file, "pre-reset-1000"), &file).unwrap();
        assert!(open(&dir, id).any_created());
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn a_reset_that_cannot_set_the_record_aside_keeps_it() {
        let (root, dir, id) = folder("fails");
        let file = Store::file_for(&dir, id.account);
        let mut a = open(&dir, id);
        played(&mut a);
        played(&mut a);
        // the dated name of the record is taken: the .prev, moved first, goes back
        std::fs::write(sidecar(&file, "pre-reset-1000"), "x").unwrap();
        ask(&dir, 1000);
        assert!(a.save("late").is_err());
        assert!(created_on_disk(&file) && created_on_disk(&sidecar(&file, "prev")));
        assert!(!sidecar(&sidecar(&file, "prev"), "pre-reset-1000").exists());
        assert!(Store::open(&dir, id.account, id.character, id.profile, &Sources::default()).is_err());
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn a_reset_player_is_not_imported_from_another_store() {
        let (root, dir, id) = folder("import");
        let other = root.join("own");
        let own = identity_for(&other, "Alice", Identity::from_env()).unwrap();
        played(&mut open(&other, own));
        let tsv = root.join("players.tsv");
        std::fs::write(&tsv, format!("Alice\t{}\n", other.display())).unwrap();
        ask(&dir, 1000);
        let s = Store::open_importing(&dir, id.account, id.character, id.profile, &Sources::default(), Some(&tsv)).unwrap();
        assert!(!s.any_created());
        let _ = std::fs::remove_dir_all(root);
    }
}
