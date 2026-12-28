// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! The player store's folder, which the responder writes and the activity host keeps the raid checkpoints in.

use std::path::PathBuf;

/// Where the store lives when `D1_STORE_DIR` is unset: `%LOCALAPPDATA%\ProjectTiger\player-store`,
/// else `$HOME/.project-tiger/player-store` (never the repository).
pub fn default_dir() -> PathBuf {
    default_dir_from(std::env::var_os("LOCALAPPDATA"), std::env::var_os("HOME"))
}

/// The folder of the new name if it can be opened, else the old name's if anything is there (also a link that leads nowhere today,
/// unless it is our own, to the new name), else the new one (as d1paths.py user_folder; tests/folder_states.txt).
pub fn default_dir_from(
    local: Option<std::ffi::OsString>,
    home: Option<std::ffi::OsString>,
) -> PathBuf {
    let (base, new, old) = match local {
        Some(d) => (PathBuf::from(d), "ProjectTiger", "d1reimagined"),
        None => (
            PathBuf::from(home.unwrap_or_else(|| ".".into())),
            ".project-tiger",
            ".d1reimagined",
        ),
    };
    let (new, old) = (base.join(new), base.join(old));
    // "Cannot tell" counts as there.
    let there = !matches!(std::fs::symlink_metadata(&old), Err(e) if e.kind() == std::io::ErrorKind::NotFound);
    let ours = std::fs::read_link(&old).is_ok_and(|to| {
        let to = to.to_string_lossy();
        let to = to.strip_prefix(r"\\?\").unwrap_or(&to);
        let new = new.to_string_lossy();
        if cfg!(windows) {
            to.eq_ignore_ascii_case(&new)
        } else {
            to == new
        }
    });
    let folder = if std::fs::read_dir(&new).is_ok() || !there || ours {
        new
    } else {
        old
    };
    folder.join("player-store")
}
