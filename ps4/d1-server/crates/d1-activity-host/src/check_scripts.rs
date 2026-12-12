// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later

//! `d1-activity-host check-scripts [--activity N | --activity all]`: the deploy canary's gate.
//!
//! A client join is the only place the scripts are compiled today, so a broken script or fixture is
//! invisible until a tester joins. This loads every scripted activity the way a join does, with no
//! client and no socket: [`ScriptConfig::from_env`] reads the same env as `serve` (`D1_AH_SCRIPTS*`,
//! `D1_AH_WORLDS`, `D1_AH_SENSOR_*`, so the world and list resolve identically), then for each
//! activity the bridge's own sidecar command is started and sent the same `hello` the bridge sends
//! (`script_bridge.rs`, `drive`). The sidecar compiles the script folder (`D1_SCRIPTS_DIR_FOR` for
//! the activity, else `D1_SCRIPTS_DIR`) and answers `loaded` with its `compile_errors`: the
//! "scripts loaded (N compile errors)" a join logs. Nothing past `loaded` is run.
//!
//! Output, one line per activity: `ok <activity> <world> <n> scripts` or
//! `FAIL <activity> <world>: <reason>`, then `checked N, failed M`. Exit 0 all ok, 1 any FAIL,
//! 2 bad usage or env. `n` is the number of script files in the activity's folder (the sidecar's
//! `loaded` reply does not carry a count).

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use d1_activity_host::script_bridge::{
    HostMsg, LinkEvent, ProcessLink, ScriptConfig, ScriptedActivity, SidecarLink, SidecarMsg, PROTO, TICK_HZ,
};

/// How long one sidecar may take to answer `hello` (compiling a folder is the slow part).
pub const LOAD_TIMEOUT: Duration = Duration::from_secs(180);

/// Which activities to check.
#[derive(Debug, PartialEq, Eq)]
pub enum Selection {
    All,
    One(u16),
}

impl Selection {
    /// `all`, `*` or an activity index (decimal, or `0x` hex).
    pub fn parse(s: &str) -> Result<Self, String> {
        let s = s.trim();
        if s.eq_ignore_ascii_case("all") || s == "*" {
            return Ok(Self::All);
        }
        let n = match s.strip_prefix("0x") {
            Some(h) => u16::from_str_radix(h, 16),
            None => s.parse::<u16>(),
        };
        n.map(Self::One).map_err(|_| format!("--activity {s:?}: expected an activity index or `all`"))
    }
}

/// What a check found; [`Report::render`] is the text, [`Report::exit_code`] the process status.
#[derive(Debug, Default)]
pub struct Report {
    pub lines: Vec<String>,
    pub checked: usize,
    pub failed: usize,
}

impl Report {
    pub fn render(&self) -> String {
        let mut out = self.lines.join("\n");
        if !out.is_empty() {
            out.push('\n');
        }
        out.push_str(&format!("checked {}, failed {}", self.checked, self.failed));
        out
    }

    pub fn exit_code(&self) -> i32 {
        i32::from(self.failed > 0)
    }

    fn add(&mut self, a: &ScriptedActivity, result: Result<usize, String>) {
        self.checked += 1;
        match result {
            Ok(n) => self.lines.push(format!("ok {} {} {n} scripts", a.activity, a.world)),
            Err(why) => {
                self.failed += 1;
                let why = why.split_whitespace().collect::<Vec<_>>().join(" ");
                self.lines.push(format!("FAIL {} {}: {why}", a.activity, a.world));
            }
        }
    }
}

/// The script folder for an activity, as the sidecar resolves it (`scriptsDirFromEnv` in
/// `tools/script-host/src/scripts.mjs`): `D1_SCRIPTS_DIR_FOR` is `activity=folder` entries separated
/// by `;`, else `D1_SCRIPTS_DIR`.
pub fn scripts_dir_for(activity: &str, dir_for: Option<&str>, main: Option<&str>) -> Option<PathBuf> {
    for entry in dir_for.unwrap_or("").split(';') {
        if let Some((name, dir)) = entry.split_once('=') {
            if name.trim() == activity && !dir.trim().is_empty() {
                return Some(PathBuf::from(dir.trim()));
            }
        }
    }
    main.map(str::trim).filter(|d| !d.is_empty()).map(PathBuf::from)
}

/// The script files under `dir` (everything but `.md` notes); an error if it is not a folder.
fn count_scripts(dir: &Path) -> Result<usize, String> {
    let meta = std::fs::metadata(dir).map_err(|e| format!("script folder {}: {e}", dir.display()))?;
    if !meta.is_dir() {
        return Err(format!("script folder {} is not a folder", dir.display()));
    }
    let mut n = 0;
    let mut stack = vec![dir.to_path_buf()];
    while let Some(d) = stack.pop() {
        for entry in std::fs::read_dir(&d).map_err(|e| format!("script folder {}: {e}", d.display()))? {
            let path = entry.map_err(|e| format!("script folder {}: {e}", d.display()))?.path();
            if path.is_dir() {
                stack.push(path);
            } else if path.extension().and_then(|x| x.to_str()) != Some("md") {
                n += 1;
            }
        }
    }
    Ok(n)
}

/// Starts a sidecar for an activity (the bridge's `Launcher`, without `Send`).
pub type Launch<'a> = dyn FnMut(&ScriptedActivity) -> Result<Box<dyn SidecarLink>, String> + 'a;

/// Load one activity's scripts: the folder must exist, the sidecar must start and answer `hello`
/// with `loaded` and no compile errors. Returns the number of script files.
pub fn check_activity(
    a: &ScriptedActivity,
    dir_for: Option<&str>,
    main: Option<&str>,
    incidents_path: Option<&str>,
    launch: &mut Launch,
    timeout: Duration,
) -> Result<usize, String> {
    if a.rows.is_empty() {
        return Err("the world's list has no rows".into());
    }
    let dir = scripts_dir_for(&a.activity, dir_for, main)
        .ok_or("no script folder: D1_SCRIPTS_DIR_FOR does not name it and D1_SCRIPTS_DIR is unset")?;
    let files = count_scripts(&dir)?;
    let mut link = launch(a).map_err(|e| format!("the sidecar did not start: {e}"))?;
    // The same hello the bridge sends at a join (`ScriptBridge::drive`).
    let hello = HostMsg::Hello {
        proto: PROTO,
        build: "56578".into(),
        activity: a.activity.clone(),
        bundles_path: a.bundles_path.clone(),
        incidents_path: incidents_path.map(String::from),
        tick_hz: TICK_HZ,
        phase_index: None,
    };
    link.send(&hello).map_err(|e| format!("hello: {e}"))?;
    let started = Instant::now();
    let result = loop {
        match link.poll() {
            Some(LinkEvent::Msg(SidecarMsg::Loaded { compile_errors, .. })) => {
                if compile_errors.is_empty() {
                    break Ok(());
                }
                let shown: Vec<String> = compile_errors
                    .iter()
                    .take(3)
                    .map(|e| e.as_str().map(String::from).unwrap_or_else(|| e.to_string()))
                    .map(|s| s.chars().take(240).collect())
                    .collect();
                break Err(format!("{} compile errors: {}", compile_errors.len(), shown.join(" | ")));
            }
            Some(LinkEvent::Msg(SidecarMsg::Error { text, fatal: true })) => break Err(format!("the sidecar refused: {text}")),
            Some(LinkEvent::Closed(why)) => break Err(format!("the sidecar stopped before `loaded`: {why}")),
            Some(LinkEvent::Msg(_)) => {}
            None if started.elapsed() >= timeout => break Err(format!("the sidecar gave no `loaded` in {} s", timeout.as_secs())),
            None => std::thread::sleep(Duration::from_millis(10)),
        }
    };
    let _ = link.send(&HostMsg::End);
    result.map(|()| files)
}

/// Check every activity in `activities`, in order.
pub fn check_all(
    activities: &[&ScriptedActivity],
    dir_for: Option<&str>,
    main: Option<&str>,
    incidents_path: Option<&str>,
    launch: &mut Launch,
    timeout: Duration,
) -> Report {
    let mut report = Report::default();
    for a in activities {
        let result = check_activity(a, dir_for, main, incidents_path, launch, timeout);
        report.add(a, result);
    }
    report
}

/// The base sensor params from the same `D1_AH_SENSOR_*` knobs `serve` reads (a list's `@phase`
/// and lifetime row are built from them). Unset phase is 0 here: `serve` builds no script config
/// without `D1_AH_SENSOR_PHASE`, the check does not need the wire phase.
fn base_from_env() -> d1_oracle::sensor::SensorPhaseUpdate {
    let num = |k: &str| {
        std::env::var(k).ok().and_then(|s| {
            let s = s.trim();
            match s.strip_prefix("0x") {
                Some(h) => u32::from_str_radix(h, 16).ok(),
                None => s.parse::<u32>().ok(),
            }
        })
    };
    d1_oracle::sensor::SensorPhaseUpdate {
        gen: num("D1_AH_SENSOR_GEN").unwrap_or(0) as u8,
        name_hash: num("D1_AH_SENSOR_NAME_HASH").unwrap_or(0xC2DA_CAF7),
        name_i8: num("D1_AH_SENSOR_NAME_I8").unwrap_or(0x10) as u8,
        name_sub: std::env::var("D1_AH_SENSOR_NAME_SUB").ok().and_then(|s| s.trim().parse().ok()).unwrap_or(3),
        phase: std::env::var("D1_AH_SENSOR_PHASE").ok().and_then(|s| s.trim().parse().ok()).unwrap_or(0),
        tail: match (num("D1_AH_SENSOR_TAIL_ID"), num("D1_AH_SENSOR_TAIL_HASH")) {
            (Some(id), Some(h)) => Some((id, h)),
            _ => None,
        },
        clients: Vec::new(),
        authority: None,
    }
}

/// The subcommand: returns the exit code (the report goes to stdout, usage problems to stderr).
pub fn main(activity: Option<&str>) -> i32 {
    // Log to stderr so stdout is only the report.
    let _ = tracing_subscriber::fmt().with_env_filter("warn").with_writer(std::io::stderr).try_init();
    let selection = match Selection::parse(activity.unwrap_or("all")) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("check-scripts: {e}");
            return 2;
        }
    };
    let config = match ScriptConfig::from_env(&base_from_env()) {
        Ok(Some(c)) => c,
        Ok(None) => {
            eprintln!("check-scripts: D1_AH_SCRIPTS=1 is not set (the session env is needed: no scripts are configured)");
            return 2;
        }
        // A knob the env must have (the sidecar command, the activity table) is usage; a file the
        // table names that is missing or unreadable is a FAIL.
        Err(e) if e.starts_with("D1_AH_SCRIPTS=1 needs ") => {
            eprintln!("check-scripts: {e}");
            return 2;
        }
        Err(e) => {
            let report = Report { lines: vec![format!("FAIL config: {}", e.split_whitespace().collect::<Vec<_>>().join(" "))], checked: 0, failed: 1 };
            println!("{}", report.render());
            return report.exit_code();
        }
    };
    let mut indexes: Vec<u16> = config.activities.keys().copied().collect();
    indexes.sort_unstable();
    if let Selection::One(n) = selection {
        if !indexes.contains(&n) {
            eprintln!("check-scripts: no activity {n} in D1_AH_SCRIPTS_ACTIVITIES");
            return 2;
        }
        indexes = vec![n];
    }
    if indexes.is_empty() {
        eprintln!("check-scripts: D1_AH_SCRIPTS_ACTIVITIES names no activity");
        return 2;
    }
    let activities: Vec<&ScriptedActivity> = indexes.iter().map(|i| &config.activities[i]).collect();
    let command = config.sidecar.clone();
    let assist_env = config.assist.as_ref().map(d1_activity_host::script_bridge::AssistKnob::sidecar_env);
    // The bridge's own launch (`ScriptBridge::new`): the sidecar's environment names the activity.
    let mut launch = move |a: &ScriptedActivity| -> Result<Box<dyn SidecarLink>, String> {
        let mut env = vec![("D1_SCRIPT_ACTIVITY".to_string(), a.activity.clone())];
        env.extend(assist_env.clone().unwrap_or_default());
        if let Some(p) = &a.bundles_path {
            env.push(("D1_SCRIPT_BUNDLES".to_string(), p.clone()));
        }
        ProcessLink::spawn(&command, &env).map(|l| Box::new(l) as Box<dyn SidecarLink>)
    };
    let dir_for = std::env::var("D1_SCRIPTS_DIR_FOR").ok();
    let main_dir = std::env::var("D1_SCRIPTS_DIR").ok();
    let report = check_all(
        &activities,
        dir_for.as_deref(),
        main_dir.as_deref(),
        config.incidents_path.as_deref(),
        &mut launch,
        LOAD_TIMEOUT,
    );
    println!("{}", report.render());
    report.exit_code()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::VecDeque;

    const GROUP: u32 = 0x4786_c0e0;
    const LIST: &str = "@authority 13\n@phase 0\n0x2fe7dbe6 0x6 0 1 0\n0x2fe7dbe6 0x6 1 1 0\n0x4786c0e0 0xf 0 1 0\n";
    const LINE: &str = "165 cine_reveal 0x4786c0e0 list.txt hash=0x0BBD0E26 kind=cinematic regions=0:25,1:26";

    fn activity() -> ScriptedActivity {
        let base = d1_oracle::sensor::SensorPhaseUpdate {
            gen: 0,
            name_hash: GROUP,
            name_i8: 0x10,
            name_sub: 3,
            phase: 0,
            tail: None,
            clients: Vec::new(),
            authority: None,
        };
        ScriptedActivity::parse(LINE, &base, &|_| Ok(LIST.to_string())).unwrap()
    }

    /// A sidecar double: the reply to `hello` is whatever the test scripted.
    struct Fake {
        reply: Option<LinkEvent>,
        sent: std::sync::Arc<std::sync::Mutex<Vec<HostMsg>>>,
        out: VecDeque<LinkEvent>,
    }

    impl SidecarLink for Fake {
        fn send(&mut self, msg: &HostMsg) -> Result<(), String> {
            self.sent.lock().unwrap().push(msg.clone());
            if matches!(msg, HostMsg::Hello { .. }) {
                self.out.extend(self.reply.take());
            }
            Ok(())
        }
        fn poll(&mut self) -> Option<LinkEvent> {
            self.out.pop_front()
        }
    }

    fn loaded(errors: Vec<serde_json::Value>) -> LinkEvent {
        LinkEvent::Msg(SidecarMsg::Loaded { stand_in: false, stub: false, drives_lifetime: true, compile_errors: errors })
    }

    /// A folder with two scripts and a note, removed on drop.
    struct Scripts(PathBuf);

    impl Scripts {
        fn new(tag: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("d1-check-scripts-{}-{tag}", std::process::id()));
            let _ = std::fs::remove_dir_all(&dir);
            std::fs::create_dir_all(dir.join("es/x")).unwrap();
            std::fs::write(dir.join("es/x/a.esp"), "synthetic").unwrap();
            std::fs::write(dir.join("es/b.es"), "synthetic").unwrap();
            std::fs::write(dir.join("README.md"), "note").unwrap();
            Self(dir)
        }
        fn path(&self) -> String {
            self.0.display().to_string()
        }
    }

    impl Drop for Scripts {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn run(reply: LinkEvent, main: Option<&str>, dir_for: Option<&str>) -> (Report, Vec<HostMsg>) {
        let sent = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let s = sent.clone();
        let mut reply = Some(reply);
        let mut launch = move |_: &ScriptedActivity| -> Result<Box<dyn SidecarLink>, String> {
            Ok(Box::new(Fake { reply: reply.take(), sent: s.clone(), out: VecDeque::new() }))
        };
        let a = activity();
        let report = check_all(&[&a], dir_for, main, Some("incidents.tsv"), &mut launch, Duration::from_millis(50));
        let sent = sent.lock().unwrap().clone();
        (report, sent)
    }

    #[test]
    fn a_good_set_is_ok() {
        let dir = Scripts::new("good");
        let (report, sent) = run(loaded(Vec::new()), Some(dir.path().as_str()), None);
        assert_eq!(report.lines, vec!["ok cine_reveal cine_reveal 2 scripts".to_string()]);
        assert_eq!(report.render().lines().last(), Some("checked 1, failed 0"));
        assert_eq!(report.exit_code(), 0);
        // The same hello a join sends, then the sidecar is told to end.
        assert!(matches!(&sent[0], HostMsg::Hello { proto: 1, activity, tick_hz: 10, phase_index: None, .. } if activity == "cine_reveal"));
        assert_eq!(sent.last(), Some(&HostMsg::End));
    }

    #[test]
    fn a_broken_script_fails_with_exit_1() {
        let dir = Scripts::new("broken");
        let err = serde_json::json!({"path": "es/x/a.esp", "error": "unexpected symbol near '}'"});
        let (report, _) = run(loaded(vec![err]), Some(dir.path().as_str()), None);
        assert_eq!(report.failed, 1);
        assert_eq!(report.exit_code(), 1);
        assert!(report.lines[0].starts_with("FAIL cine_reveal cine_reveal: 1 compile errors: "), "{:?}", report.lines);
        assert!(report.lines[0].contains("unexpected symbol"));
        assert_eq!(report.render().lines().last(), Some("checked 1, failed 1"));
    }

    #[test]
    fn a_missing_script_folder_fails() {
        let (report, sent) = run(loaded(Vec::new()), Some("this-folder-does-not-exist"), None);
        assert_eq!(report.exit_code(), 1);
        assert!(report.lines[0].starts_with("FAIL cine_reveal cine_reveal: script folder "), "{:?}", report.lines);
        assert!(sent.is_empty(), "no sidecar is started for a missing folder");
        let (report, _) = run(loaded(Vec::new()), None, None);
        assert!(report.lines[0].contains("no script folder"), "{:?}", report.lines);
    }

    #[test]
    fn the_per_activity_folder_wins() {
        let dir = Scripts::new("for");
        let for_env = format!("other=elsewhere; cine_reveal = {}", dir.path());
        let (report, _) = run(loaded(Vec::new()), Some("this-folder-does-not-exist"), Some(for_env.as_str()));
        assert_eq!(report.exit_code(), 0, "{:?}", report.lines);
        assert_eq!(scripts_dir_for("cine_reveal", Some(for_env.as_str()), Some("main")), Some(PathBuf::from(dir.path())));
        assert_eq!(scripts_dir_for("x", Some(for_env.as_str()), Some("main")), Some(PathBuf::from("main")));
        assert_eq!(scripts_dir_for("x", Some(""), Some(" ")), None);
    }

    #[test]
    fn a_refusing_or_dead_sidecar_fails() {
        let dir = Scripts::new("dead");
        let refused = LinkEvent::Msg(SidecarMsg::Error { text: "no script folder".into(), fatal: true });
        let (report, _) = run(refused, Some(dir.path().as_str()), None);
        assert!(report.lines[0].contains("the sidecar refused: no script folder"), "{:?}", report.lines);
        let (report, _) = run(LinkEvent::Closed("exited (1)".into()), Some(dir.path().as_str()), None);
        assert!(report.lines[0].contains("stopped before `loaded`"), "{:?}", report.lines);
        // Silence is a failure too, after the timeout.
        let sent = std::sync::Arc::new(std::sync::Mutex::new(Vec::new()));
        let mut launch = |_: &ScriptedActivity| -> Result<Box<dyn SidecarLink>, String> {
            Ok(Box::new(Fake { reply: None, sent: sent.clone(), out: VecDeque::new() }))
        };
        let a = activity();
        let report = check_all(&[&a], None, Some(dir.path().as_str()), None, &mut launch, Duration::from_millis(30));
        assert!(report.lines[0].contains("gave no `loaded`"), "{:?}", report.lines);
    }

    #[test]
    fn a_list_without_rows_fails() {
        let mut a = activity();
        a.rows.clear();
        let mut launch = |_: &ScriptedActivity| -> Result<Box<dyn SidecarLink>, String> { Err("must not start".into()) };
        let report = check_all(&[&a], Some(""), Some("x"), None, &mut launch, Duration::from_millis(10));
        assert!(report.lines[0].contains("has no rows"), "{:?}", report.lines);
    }

    #[test]
    fn the_selection_is_an_index_or_all() {
        assert_eq!(Selection::parse("all"), Ok(Selection::All));
        assert_eq!(Selection::parse("*"), Ok(Selection::All));
        assert_eq!(Selection::parse("165"), Ok(Selection::One(165)));
        assert_eq!(Selection::parse("0xA5"), Ok(Selection::One(165)));
        assert!(Selection::parse("cine_reveal").is_err());
        assert!(Selection::parse("70000").is_err());
    }
}
