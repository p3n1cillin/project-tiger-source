# Running the checks

For contributors. Testers need only [TESTING.md](TESTING.md).

## Running the repository's checks yourself

This section is for contributors. Every pull request runs the GitHub workflows in [.github/workflows](../.github/workflows); the GitLab standby runs the same jobs from [.gitlab-ci.yml](../.gitlab-ci.yml) on every mirrored push and merge request.
The jobs and what they run:

| Job | Runs | Locally |
|---|---|---|
| `python`, `python-windows` | unit tests of `server`, `scripts`, `tests`, `tools/content_capture` | `python -m pip install -r requirements.txt`, then `python -m unittest discover -s tests -p "test_*.py"` (once per folder) |
| `rust-package-tools`, `rust-package-tools-windows` | package and platform tools, the tracer's synthetic tests | in `ps4/d1-server`: `cargo test --locked -p d1-pkg --bin d1-byte-scan --bin d1-platform --bin d1-pkg-header-audit` |
| `rust-workspace`, `rust-workspace-windows` | the workspace tests (not `d1-pkg`, `d1-live`) | in `ps4/d1-server`: `cargo test --locked --no-fail-fast --workspace --exclude d1-pkg --exclude d1-live`; on Windows `python tools/check.py --rust` (needs `protoc` and `LIBCLANG_PATH`) |
| `script-host` | the mission-script sidecar's Node tests | `D1_TIGER_DIR=<your tiger checkout> node --test` in `tools/script-host` |
| `launcher-ui` | typecheck, tests and build of the React launcher | in `tools/launcher/ui`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build` |
| `website` | the website and Discord bot: build, tests, browser and performance checks (only when `website/` changes) | in `website` (Node 24): `npm ci`, `npm run check`, `npm run test:browser` |
| `inputs` | no game files, keys or files over 5 MB are added | review `git diff --name-only --diff-filter=A origin/main...HEAD` |
| `conventions` | title `area: summary`, no secrets or personal paths, no broken relative links | `python3 .github/scripts/check_pr.py --title "area: summary"` |
| `lint` (hints only) | `ruff`, `rustfmt` and `clippy` findings on the lines you add | `ruff check <files>`, `rustfmt --check --edition 2021 <files>` |
| `workflows` | the pipeline file parses and is consistent | `python -m unittest tests.test_gitlab_ci` (needs `pyyaml`) |

Tests that need game inputs skip in the pipeline; run them with `D1_EBOOT` and `D1_REPO` set, as
[CONTRIBUTING.md](../CONTRIBUTING.md) describes. The `windows` jobs run on a Windows runner with the tools
preinstalled; they fail at the start with a clear message if `protoc` or `LIBCLANG_PATH` is missing.

### Rust checks on a shared machine

The CI test jobs set both `CARGO_PROFILE_DEV_DEBUG=0` and `CARGO_PROFILE_TEST_DEBUG=0` to keep build
artifacts small. This leaves debug assertions enabled. Use the same environment for a series of local
checks if you can do without debugger symbols. Leave both unset when you need source locations in
backtraces. Switching profiles mid-session makes Cargo rebuild dependencies.

When several changes share a checkout, batch their tests in one Cargo invocation, for example
`cargo test --locked -p d1-bap -p d1-responder` from `ps4/d1-server`. Concurrent builds sharing one
target directory wait for its lock. Independent worktrees can build concurrently, but each compiles
its own dependencies. Budget `CARGO_BUILD_JOBS` across the active builds and run the workspace checks
above on the integrated change.

Build jobs and running tests have separate limits. For the workspace test command, CI sets
`TOKIO_WORKER_THREADS=2` because parallel relay tests each create their own multi-threaded runtime.
Use `-- --test-threads=N` to limit the number of tests running at once within each test binary.

## Checking the scripts load (the deploy canary)

`d1-activity-host check-scripts [--activity N|all] [--jobs N] [--budget SECS] [--worlds a,b] [--strict]`
loads every scripted activity's scripts the way a client join does, with no client and no socket, and
so catches a script or fixture break before a tester joins. It reads the same environment as a normal
start (`D1_AH_SCRIPTS=1`, `D1_AH_SCRIPTS_ACTIVITIES`, `D1_AH_WORLDS`, `D1_SCRIPTS_DIR`,
`D1_SCRIPTS_DIR_FOR`, `D1_AH_SCRIPTS_START_PHASE` and the profile's knobs), so run it with the session
environment. Its `hello` is the one a join sends, start phase included.

- `--jobs N` (default 4) runs up to N sidecars at once; the output stays in activity order.
- `--budget SECS` (default 600) is the wall-clock limit for starting sidecars. When it is spent the
  rest print `SKIP <activity> <world>: budget spent`; a sidecar already running still has its own 180 s
  limit, so the run can end up to 180 s after the budget.
- `--worlds a,b,c` checks only activities whose world is listed (a deploy canary passes the worlds
  its diff touched).
- `--strict` makes a skip exit 1.

One line per activity: `ok <activity> <world> <n> scripts`, `FAIL <activity> <world>: <reason>` (a
compile error, a missing world, list or script folder, or a sidecar that stopped or did not answer;
that reason ends with the sidecar's last 5 stderr lines), or `SKIP`. A non-fatal sidecar error prints
`WARN <activity>: <message>` before the activity's line and does not fail it. Then `checked N, failed
M, skipped K`. Exit status: 0 no FAIL (a skip alone does not fail), 1 any FAIL (or any skip with
`--strict`), 2 bad usage or environment.

Each of `d1-responder`, `d1-activity-host`, `shadnet-server` and `d1-oracle` prints
`<binary> <version> <git short commit>[-dirty]` for `--version`. The commit is read at build time;
set `D1_BUILD_COMMIT` to override it when building from a checkout without git history, and it
reads `unknown` when git is absent.

## Sandbox commands for a running mission (lab)

With `D1_SANDBOX=1` (off by default, never in a profile) and `D1_AH_CONTROL_FILE` set, lines written to the
control file change a scripted mission that is running, at once. The host takes the file about four times a
second; write each command on its own line. With the knob off a `sandbox` line is ignored with one warning.

| Line | What it does |
|---|---|
| `sandbox list` | Logs the mission's phases (number and name) and its squad and player trigger names. |
| `sandbox phase N` | Goes to phase N now, as the scripts' own phase start does; the running phase's tasks stop. |
| `sandbox place SQUAD [COUNT]` | Places the squad, optionally with COUNT members (1 or more, at most what the squad row holds, 32767). |
| `sandbox clear SQUAD\|all` | Removes the named squad, or every placed squad. |
| `sandbox kill SQUAD` | Reports the squad going down, as its client does when the party kills it, so the script's waits on it move on. A squad the client can see keeps reporting its own count, which wins. |
| `sandbox reload [N]` | Reads the mission's script files again and starts phase N (or the running one) with them, without leaving the mission. Files that do not compile change nothing: the old scripts go on. |
| `sandbox event NAME [OBJECT]` | Reports one of the game's events (a name, or a `0x…` hash) to the script as a client would, for example Voltage brought to a foundry: `sandbox event 0x06FBB745 station[1]`. |
| `sandbox trigger NAME` | Fires a player trigger as if the player had crossed it. |
| `sandbox do THREAD` | What that script waits for now counts as done: the trigger crossed, the group fallen, the object used. Once for each wait. |
| `sandbox start INDEX [PHASE AREA]` | The next mission anybody launches is this activity, from phase PHASE on, in AREA (the phase's own, as its `@phase` line names it). Works while no mission runs. Used once; the Tower and patrols are left alone. |
| `sandbox public-event [WORD]` | On a patrol, the public event of the player's area begins now: any of it, or one whose rows' name has WORD in it (`countdown` Warsat, `multipoint` extraction crews, `tank_drop` Walker, `event_patrol` target, `vex_block`, `skirmish`, `pike_gang`, `taken`). Waits 45 s for an area that has one. |
| `sandbox scale X` | Squads placed from now on get their member counts times X (0.25 to 4, rounded, at least 1 where they had members); 1 = off. |

`SQUAD` and `NAME` are the names `list` shows (`PHASE.NAME`); the bare name works when only one row has it.
`D1_AH_LAB_START=<file>` (off in every profile) starts any mission from any other's place on the map: the file holds `FROM INDEX
[PHASE REGION]`, for example `304 180 0 16`, and is read at every join. An empty file changes nothing.

On **This PC** the launcher turns the sandbox on, and **F10 > Tester** has the same as buttons (native/README.md).

A bad name or number changes nothing and logs one line (`sandbox: ...`) saying why. These checks run offline in
`cargo test -p d1-activity-host` and `tools/script-host/test/sandbox.test.mjs`; what the client does with the
rows is shown only by a lab run.

Contributor walkthroughs: [turn footage into an enemy order](dev/video-to-enemy-order.md) and [add a native regression test](dev/native-regression-test.md).

## Playing on your own local servers

If you run the project's local servers kit (see `ps4/hosting/README.md`), Play can use your relay instead of Our
servers. Copy the kit's tester key to the place the launcher reads it from (the same file as for Our servers), then add one line to
`%APPDATA%\ProjectTiger\launcher.env`, with the address the kit prints (the kit's relay is `ws://127.0.0.1:8475/relay/v1`):

```
D1_LOCAL_RELAY_URL=ws://127.0.0.1:8475/relay/v1
```

The address must be `ws://` or `wss://` to `127.0.0.1`, `localhost` or `[::1]` (a port and a path are as the kit prints them); a plain
`ws://` to any other computer is refused, so your key never crosses a network in clear. While it is active, Home says "Servers: your own
local servers (host:port)", Destiny asks the website for no address, notice or account (Settings > Change name is switched off), and a bug
report is saved in `%LOCALAPPDATA%/ProjectTiger/pending-reports/` instead of being sent: it is never uploaded, now or later, so hand it over
yourself (the update check is unchanged). A wrong address, a key spelled in another letter case, or a `launcher.env` that is not saved as
UTF-8 or cannot be read is shown on Home, and Play stops with "D1_LOCAL_RELAY_URL in launcher.env is not a local address: ...".
Delete the line to go back to Our servers.
