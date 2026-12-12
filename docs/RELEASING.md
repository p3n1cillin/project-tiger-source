# Releasing

## Rolling tester releases (CI)

`.github/workflows/rolling-release.yml` builds the Windows tester zip and publishes it as the next patch release
(`vX.Y.Z` becomes `vX.Y.(Z+1)`), so client-side changes reach testers without a hand-made release.

- **When.** Every 6 hours, only if something client-side changed since the last release: the emulator build
  (`d1-latest` of the emulator fork, branch `d1`) is another commit than the one in the last release's `RELEASE.txt`, or
  this repository changed under `tools/launcher/`, `tools/ps4_setup/`, `linux/`, `ps4/profiles/`, `ps4/scripts/` or
  `tools/release/` since that release's source commit. At most one release per 6 hours. The decision is
  `tools/release/rolling_plan.py` (tests: `tests/test_rolling_plan.py`).
- **What.** The launcher (`tools/launcher/build.ps1 -Version`), the six servers (`cargo build --release`), the emulator
  from the fork's `d1-latest` release, then `tools/release/New-TesterRelease.ps1` and `SHA256SUMS.txt`. Any failed
  step means nothing is published.
- **The release.** A normal release (not draft, not pre-release). Its notes start with the line `rolling`, then the
  reason, the emulator commit, the source commit and the commit list. The workflow then starts `linux-release` for the
  tag, which attaches the Linux zip. The macOS zip is still made by hand (`macos-release` runs by dispatch only).
- **Reaching testers.** CI never uploads anywhere but GitHub. Ops on the VPS side picks up a new GitHub release, scans
  it and publishes it for the launcher; a tester's launcher then sees it at its next start (usually within about
  10 minutes of the release appearing).
- **Dry run.** Actions > rolling-release > Run workflow with `dry_run` on (the default) builds everything and keeps the
  zip as a workflow artifact for 7 days; nothing is published.

The first run after the emulator fork's `d1-latest` moves while the workflow runs fails on purpose; the next run
(6 hours later, or a manual one) takes the new build.

## By hand

`tools/release/New-TesterRelease.ps1` is the same assembly for a local build; its header lists the inputs.
