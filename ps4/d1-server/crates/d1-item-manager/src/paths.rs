//! SPDX-License-Identifier: GPL-2.0-or-later
//!
//! Where every file lives: the d1paths resolution order (environment, then the release's own
//! bundled folders, then paths.json, then the defaults), the per-user data folder, and the newest
//! run folder under staging that names the store, control, push and ELF files. A port of
//! tools/ps4_setup/d1paths.py and the path half of tools/item_manager/item_manager.py.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

/// First bytes of an encrypted SELF, as the dump's eboot.bin is.
pub const SELF_MAGIC: [u8; 4] = [0x4F, 0x15, 0x3D, 0x1D];

/// The environment keys a run folder may set that this tool honours.
pub const RUN_KEYS: [&str; 8] = [
    "D1_STORE",
    "D1_STORE_DIR",
    "D1_STORE_CONTROL",
    "D1_PROFILE_PUSH_FILE",
    "D1_ACCOUNT_PUSH_FILE",
    "D1_EBOOT",
    "D1_ORACLE",
    "D1_PKGDIR",
];

pub fn env(name: &str) -> Option<String> {
    std::env::var(name).ok().filter(|v| !v.is_empty())
}

/// d1paths.user_folder: `base/new` if it is a folder that can be opened, else `base/old` if
/// anything is there (also a link that leads nowhere today, unless it is our own, to `new`),
/// else `base/new`.
pub fn user_folder(base: &Path, new: &str, old: &str) -> PathBuf {
    let now = base.join(new);
    let was = base.join(old);
    if now.is_dir() {
        return now;
    }
    match std::fs::symlink_metadata(&was) {
        Ok(_) => {
            if let Ok(target) = std::fs::read_link(&was) {
                let to = target.to_string_lossy().trim_start_matches("\\\\?\\").to_string();
                if same_path(&to, &now.to_string_lossy()) {
                    return now;
                }
            }
            was
        }
        Err(_) => now,
    }
}

pub fn user_folder_default(base: &Path) -> PathBuf {
    user_folder(base, "ProjectTiger", "d1reimagined")
}

fn same_path(a: &str, b: &str) -> bool {
    #[cfg(windows)]
    {
        a.eq_ignore_ascii_case(b)
    }
    #[cfg(not(windows))]
    {
        a == b
    }
}

fn config_file() -> PathBuf {
    if let Some(p) = env("D1_PATHS_CONFIG") {
        return PathBuf::from(p);
    }
    let base = if cfg!(windows) {
        env("APPDATA").unwrap_or_else(|| {
            dirs_home().join("AppData").join("Roaming").to_string_lossy().into_owned()
        })
    } else {
        let xdg = env("XDG_CONFIG_HOME").unwrap_or_default();
        if Path::new(&xdg).is_absolute() && !xdg.is_empty() {
            xdg
        } else {
            dirs_home().join(".config").to_string_lossy().into_owned()
        }
    };
    user_folder_default(Path::new(&base)).join("paths.json")
}

/// The user's home directory (USERPROFILE / HOME).
pub fn home() -> PathBuf {
    dirs_home()
}

fn dirs_home() -> PathBuf {
    #[cfg(windows)]
    {
        env("USERPROFILE").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."))
    }
    #[cfg(not(windows))]
    {
        env("HOME").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."))
    }
}

fn paths_config() -> HashMap<String, String> {
    let path = config_file();
    let Ok(text) = std::fs::read_to_string(&path) else {
        return HashMap::new();
    };
    // utf-8-sig: strip a BOM.
    let text = text.strip_prefix('\u{feff}').unwrap_or(&text);
    match serde_json::from_str::<serde_json::Value>(text) {
        Ok(serde_json::Value::Object(map)) => map
            .into_iter()
            .filter_map(|(k, v)| v.as_str().map(|s| (k, s.to_string())))
            .collect(),
        _ => HashMap::new(),
    }
}

fn clean_path(value: &str) -> PathBuf {
    let expanded = shellexpand(value);
    // canonicalize resolves links but returns a \\?\ verbatim path on Windows, which makes every
    // later filesystem call slower; d1paths returns the configured path as written.
    let canon = std::fs::canonicalize(&expanded).unwrap_or(expanded);
    let s = canon.to_string_lossy();
    if let Some(rest) = s.strip_prefix("\\\\?\\") {
        PathBuf::from(rest)
    } else {
        canon
    }
}

fn shellexpand(value: &str) -> PathBuf {
    let mut out = value.to_string();
    for (k, v) in std::env::vars() {
        out = out.replace(&format!("%{k}%"), &v).replace(&format!("${{{k}}}"), &v);
    }
    if let Some(rest) = out.strip_prefix("~/") {
        out = dirs_home().join(rest).to_string_lossy().into_owned();
    }
    PathBuf::from(out)
}

/// The repository root: two folders up from tools/ps4_setup is the checkout; for the compiled
/// tool, walk up from the executable (or `D1_REPO`) looking for `ps4/fixtures`.
pub fn repo_root() -> Option<PathBuf> {
    if let Some(r) = env("D1_REPO") {
        let p = PathBuf::from(r);
        if p.join("ps4/fixtures").is_dir() {
            return Some(p);
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        let mut dir = exe.parent().map(|p| p.to_path_buf());
        for _ in 0..8 {
            let Some(d) = dir else { break };
            // A checkout has ps4/fixtures; a release zip has RELEASE.txt. Both keep tools/.
            if d.join("tools").is_dir()
                && (d.join("ps4/fixtures").is_dir() || d.join("RELEASE.txt").is_file())
            {
                return Some(d);
            }
            dir = d.parent().map(|p| p.to_path_buf());
        }
    }
    // Compile-time fallback: this crate sits at <repo>/ps4/d1-server/crates/d1-item-manager.
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    if let Some(candidate) = manifest.ancestors().nth(4) {
        if candidate.join("ps4/fixtures").is_dir() {
            return Some(candidate.to_path_buf());
        }
    }
    None
}

fn is_release_root(dir: &Path) -> bool {
    dir.join("RELEASE.txt").is_file()
}

/// d1paths.resolve for the locations this tool uses. Returns (path, found).
/// `name` is one of root/tools/workspace/staging/game/server_bin/manifest/eboot.
pub fn resolve(name: &str) -> Option<(PathBuf, &'static str)> {
    // env first
    if let Some(v) = env(&format!("D1_{}", name.to_uppercase())) {
        return Some((clean_path(&v), "env"));
    }
    let repo = repo_root();
    // A packaged release carries its own bundled emulator and servers.
    if let Some(root) = &repo {
        if is_release_root(root) {
            match name {
                "server_bin" => {
                    let cand = root.join("bin/servers");
                    if cand.is_dir() {
                        return Some((cand, "release"));
                    }
                }
                "shadps4" => {
                    let cand = root.join("bin/shadPS4");
                    if cand.is_dir() {
                        return Some((cand, "release"));
                    }
                }
                _ => {}
            }
        }
    }
    // paths.json
    let config = paths_config();
    if let Some(v) = config.get(name) {
        return Some((clean_path(v), "config"));
    }
    // defaults
    let root = resolve("root").map(|(p, _)| p);
    let workspace = resolve("workspace").map(|(p, _)| p);
    let manifest = resolve("manifest").map(|(p, _)| p);
    match name {
        "root" => repo.map(|p| (p, "default")),
        "tools" => root.map(|r| (r.join("tools"), "default")),
        "workspace" => root.map(|r| (r.join("d1preservation-main"), "default")),
        "staging" => workspace.map(|w| (w.join("cfw-staging"), "default")),
        "game" => None, // no default: the tester's own dump folder
        "server_bin" => None,
        "manifest" => root.map(|r| (r.join("manifests/later-56578-full_en.bin"), "default")),
        "eboot" => manifest.map(|m| {
            let p = if m.is_dir() {
                m.join("later-56578-eboot.elf")
            } else {
                m.with_file_name("later-56578-eboot.elf")
            };
            (p, "default")
        }),
        _ => None,
    }
}

/// `d1paths.get(name)`: a location or an error. We only call it for optional spots.
pub fn location(name: &str) -> Option<PathBuf> {
    resolve(name).map(|(p, _)| p)
}

/// d1paths.is_set: set by env, release or config (a default does not count).
pub fn is_set(name: &str) -> bool {
    env(&format!("D1_{}", name.to_uppercase())).is_some()
        || paths_config().contains_key(name)
        || (is_release_root_opt() && matches!(name, "server_bin" | "shadps4"))
}

fn is_release_root_opt() -> bool {
    repo_root().map(|r| is_release_root(&r)).unwrap_or(false)
}

/// A folder under the per-user data folder, like `_local(*parts)`.
pub fn local(parts: &[&str]) -> PathBuf {
    let mut out = if cfg!(windows) {
        let base = env("LOCALAPPDATA").unwrap_or_else(|| {
            dirs_home().join("AppData").join("Local").to_string_lossy().into_owned()
        });
        user_folder_default(Path::new(&base))
    } else {
        // Linux/macOS: ~/.local/share/ProjectTiger (or the pre-rename folder), then XDG-aware shares.
        let mut shares = vec![dirs_home().join(".local").join("share")];
        if let Some(xdg) = env("XDG_DATA_HOME") {
            let p = PathBuf::from(&xdg);
            if p.is_absolute() {
                shares.insert(0, p);
            }
        }
        // `_location("staging")`-style folders resolve through d1paths.user_folder on each share.
        let mut found = None;
        for s in &shares {
            let cand = user_folder(s, "ProjectTiger/launcher", "d1reimagined");
            if cand.is_dir() && std::fs::read_dir(&cand).map(|mut d| d.next().is_some()).unwrap_or(false) {
                found = Some(cand);
                break;
            }
        }
        found.unwrap_or_else(|| user_folder(&shares[0], "ProjectTiger/launcher", "d1reimagined"))
    };
    for p in parts {
        out = out.join(p);
    }
    out
}

// ── run discovery ────────────────────────────────────────────────────────────────────────────

/// The newest run folder (by env file mtime) holding server.env or server-environment.txt,
/// up to two levels under staging. Returns (run_dir, env_file).
/// DirEntry::file_type comes with the listing (no extra stat); only symlinks fall back to a
/// metadata call, matching os.path.isdir's follow-links semantics.
pub fn find_run(staging: &Path) -> (Option<PathBuf>, Option<PathBuf>) {
    if !staging.is_dir() {
        return (None, None);
    }
    fn is_dir_entry(e: &std::fs::DirEntry) -> bool {
        match e.file_type() {
            Ok(t) if t.is_dir() => true,
            Ok(t) if t.is_symlink() => e.path().is_dir(),
            _ => false,
        }
    }
    let Ok(level1) = std::fs::read_dir(staging) else {
        return (None, None);
    };
    let level1_dirs: Vec<PathBuf> = level1
        .flatten()
        .filter(is_dir_entry)
        .map(|e| e.path())
        .collect();
    // Enumerate each level-1 dir's subdirectories in parallel, then probe every
    // candidate for the env files below.
    let workers = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).min(32);
    let workers = workers.min(level1_dirs.len().max(1));
    let chunk = level1_dirs.len().div_ceil(workers).max(1);
    let mut dirs: Vec<PathBuf> = Vec::new();
    std::thread::scope(|s| {
        let mut handles = Vec::new();
        for part in level1_dirs.chunks(chunk) {
            handles.push(s.spawn(move || {
                let mut found = Vec::new();
                for d in part {
                    found.push(d.clone());
                    if let Ok(sub) = std::fs::read_dir(d) {
                        for s in sub.flatten() {
                            if is_dir_entry(&s) {
                                found.push(s.path());
                            }
                        }
                    }
                }
                found
            }));
        }
        for h in handles {
            if let Ok(found) = h.join() {
                dirs.extend(found);
            }
        }
    });
    // Probe each candidate dir for the two env file names directly (os.path.isfile
    // semantics), split across threads: the staging tree has tens of thousands of run
    // folders and each stat is a slow drive round-trip, so serial probing takes minutes.
    const ENV_FILES: [&str; 2] = ["server.env", "server-environment.txt"];
    let workers = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).min(32);
    let workers = workers.min(dirs.len().max(1));
    let chunk = dirs.len().div_ceil(workers);
    let mut runs: Vec<(std::time::SystemTime, PathBuf, PathBuf)> = Vec::new();
    std::thread::scope(|s| {
        let mut handles = Vec::new();
        for part in dirs.chunks(chunk.max(1)) {
            handles.push(s.spawn(move || {
                let mut found = Vec::new();
                for d in part {
                    for fn_ in ENV_FILES {
                        let f = d.join(fn_);
                        if !f.is_file() {
                            continue;
                        }
                        if let Ok(meta) = std::fs::metadata(&f) {
                            if let Ok(mtime) = meta.modified() {
                                found.push((mtime, d.clone(), f));
                            }
                        }
                    }
                }
                found
            }));
        }
        for h in handles {
            if let Ok(found) = h.join() {
                runs.extend(found);
            }
        }
    });
    // Python's runs.sort(reverse=True) orders by (mtime, dir, file) all descending.
    runs.sort_by(|a, b| {
        b.0.cmp(&a.0)
            .then_with(|| b.1.to_string_lossy().cmp(&a.1.to_string_lossy()))
            .then_with(|| b.2.to_string_lossy().cmp(&a.2.to_string_lossy()))
    });
    match runs.into_iter().next() {
        Some((_, d, f)) => (Some(d), Some(f)),
        None => (None, None),
    }
}

/// KEY=value lines of an env file, restricted to RUN_KEYS with a value.
fn read_env_file(path: &Path) -> HashMap<String, String> {
    let mut found = HashMap::new();
    let Ok(text) = std::fs::read_to_string(path) else {
        return found;
    };
    for raw in text.lines() {
        let line = raw.trim();
        if !line.contains('=') || line.starts_with('#') {
            continue;
        }
        let (k, v) = line.split_once('=').unwrap(); // split on first '='
        let (k, v) = (k.trim(), v.trim());
        if RUN_KEYS.contains(&k) && !v.is_empty() {
            found.insert(k.to_string(), v.to_string());
        }
    }
    found
}

/// What the newest run folder says: D1_STORE_DIR, D1_STORE_CONTROL, D1_PROFILE_PUSH_FILE,
/// D1_ACCOUNT_PUSH_FILE, D1_EBOOT, D1_PKGDIR, D1_STORE, RUN_DIR.
pub fn discover_run_files(staging: &Path) -> HashMap<String, String> {
    let (Some(run_dir), Some(env_file)) = find_run(staging) else {
        return HashMap::new();
    };
    let mut found = read_env_file(&env_file);
    for fn_ in ["server.env", "server-environment.txt"] {
        let other = run_dir.join(fn_);
        if other != env_file && other.is_file() {
            for (k, v) in read_env_file(&other) {
                found.entry(k).or_insert(v);
            }
        }
    }
    found
        .entry("D1_PROFILE_PUSH_FILE".into())
        .or_insert_with(|| run_dir.join("profile-push.bin").to_string_lossy().into_owned());
    found
        .entry("D1_STORE_CONTROL".into())
        .or_insert_with(|| run_dir.join("store-control.txt").to_string_lossy().into_owned());
    found.insert("RUN_DIR".into(), run_dir.to_string_lossy().into_owned());
    found
}

/// Cached for RUN_FILES_TTL seconds: a rescan stats every run folder and callers ask per item.
/// The scan runs on a background thread and callers always get the last result — on a slow
/// staging drive a synchronous rescan stalls every request for tens of seconds (the Python's
/// _run_files blocks the same way).
pub struct RunFiles {
    cache: std::sync::Arc<std::sync::Mutex<RunCache>>,
    staging: PathBuf,
    hosted: bool,
}

struct RunCache {
    at: Instant,
    files: HashMap<String, String>,
    scanning: bool,
    /// The first get() scans inline, as the Python's first _run_files() call does; later
    /// refreshes run on the scan thread so requests never stall on the staging walk.
    primed: bool,
    /// Bumped by fresh(): a scan spawned before it must not overwrite the fresh answer.
    gen: u64,
}

impl RunFiles {
    pub fn new(staging: PathBuf, hosted: bool) -> Self {
        Self {
            cache: std::sync::Arc::new(std::sync::Mutex::new(RunCache {
                at: Instant::now() - Duration::from_secs(60),
                files: HashMap::new(),
                scanning: false,
                primed: false,
                gen: 0,
            })),
            staging,
            hosted,
        }
    }

    pub fn get(&self) -> HashMap<String, String> {
        if self.hosted {
            return HashMap::new();
        }
        let mut guard = self.cache.lock().unwrap();
        if guard.primed && guard.at.elapsed() < Duration::from_secs(10) {
            return guard.files.clone();
        }
        if !guard.primed {
            guard.primed = true;
            let files = discover_run_files(&self.staging);
            guard.at = Instant::now();
            guard.files = files.clone();
            return files;
        }
        if !guard.scanning {
            guard.scanning = true;
            let gen = guard.gen;
            let cache = std::sync::Arc::clone(&self.cache);
            let staging = self.staging.clone();
            std::thread::Builder::new()
                .name("run-files-scan".into())
                .spawn(move || {
                    let files = discover_run_files(&staging);
                    let mut g = cache.lock().unwrap();
                    if g.gen == gen {
                        g.at = Instant::now();
                        g.files = files;
                    }
                    g.scanning = false;
                })
                .ok();
        }
        guard.files.clone()
    }

    /// A synchronous rescan for the paths a change is about to write through. Reads keep the
    /// cached answer; a writer takes a fresh one so a just-started run is seen — the Python's
    /// _run_files() walks the staging folder on every call.
    pub fn fresh(&self) -> HashMap<String, String> {
        if self.hosted {
            return HashMap::new();
        }
        let files = discover_run_files(&self.staging);
        let mut guard = self.cache.lock().unwrap();
        guard.gen += 1;
        guard.at = Instant::now();
        guard.files = files.clone();
        files
    }

    pub fn get_one(&self, key: &str) -> Option<String> {
        self.get().get(key).cloned()
    }
}

// ── the eboot choice ────────────────────────────────────────────────────────────────────────

/// (path, source): env D1_EBOOT, the run's D1_EBOOT, the d1paths `eboot` location, then
/// <game>/eboot.bin. The first three count only when the file exists (the env one always counts).
pub fn eboot_choice(run: &HashMap<String, String>) -> (PathBuf, &'static str) {
    if let Some(v) = env("D1_EBOOT") {
        return (PathBuf::from(v), "env D1_EBOOT");
    }
    if let Some(v) = run.get("D1_EBOOT") {
        let p = PathBuf::from(v);
        if p.is_file() {
            return (p, "run D1_EBOOT");
        }
    }
    if let Some((p, _)) = resolve("eboot") {
        if p.is_file() {
            return (p, "d1paths eboot");
        }
    }
    let game = location("game").unwrap_or_else(|| local(&["item-manager"]));
    (game.join("eboot.bin"), "game eboot.bin")
}

/// The plain ELF the oracle reads; refuses with a plain message when it is the encrypted dump file.
pub const SELF_MESSAGE: &str =
    "eboot.bin is the encrypted dump file; run Setup's Prepare game data (or press Play once \
     on This PC) to make the plain ELF";

pub fn is_self(path: &Path) -> bool {
    std::fs::File::open(path)
        .and_then(|mut f| {
            use std::io::Read;
            let mut b = [0u8; 4];
            f.read_exact(&mut b)?;
            Ok(b == SELF_MAGIC)
        })
        .unwrap_or(false)
}

/// The package folders the oracle would read content from (D1_PKGDIR or the run's).
pub fn package_dirs(game: &Path) -> Vec<PathBuf> {
    let game = game.to_string_lossy().trim_end_matches(['/', '\\']).to_string();
    if game.is_empty() {
        return Vec::new();
    }
    let g = PathBuf::from(&game);
    [g.join("packages"), PathBuf::from(format!("{game}-UPDATE")).join("packages"),
     PathBuf::from(format!("{game}-patch")).join("packages")]
        .into_iter()
        .filter(|p| p.is_dir())
        .take(2)
        .collect()
}

pub fn path_join(dir: &Path) -> String {
    dir.to_string_lossy().replace('/', std::path::MAIN_SEPARATOR_STR)
}
