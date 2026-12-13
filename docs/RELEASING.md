# Releasing

## Rolling tester releases (CI)

`.github/workflows/rolling-release.yml` builds the Windows tester zip and publishes it as the next patch release
(`vX.Y.Z` becomes `vX.Y.(Z+1)`), so client-side changes reach testers without a hand-made release.

- **When.** Every 6 hours, only if something client-side changed since the highest `vX.Y.Z` release: the emulator build
  (`d1-latest` of the emulator fork, branch `d1`) is another commit than the one that release records, or this
  repository changed under `tools/launcher/`, `tools/ps4_setup/`, `linux/`, `ps4/profiles/`, `ps4/scripts/` or
  `tools/release/` since its source commit. A release without those commits recorded counts as changed. At most one
  release per 6 hours. The decision is `tools/release/rolling_plan.py` (tests: `tests/test_rolling_plan.py`). The
  commits are read from the release notes (rolling releases write them there) and only for older releases from the
  `RELEASE.txt` inside the zip.
- **What.** The launcher (`tools/launcher/build.ps1 -Version`), the six servers (`cargo build --release`), the emulator
  from the fork's `d1-latest` release, then `tools/release/New-TesterRelease.ps1` and `SHA256SUMS.txt`. Any failed
  step means nothing is published. Build-time downloads (the pinned PowerShell and Python zips, whose SHA-256 the
  script checks, chocolatey's protoc and LLVM, the emulator asset) are fetch-only.
- **The release.** A normal release (not draft, not pre-release), created only from `main`. It is created with the notes'
  first line `rolling-pending`; the workflow then starts `linux-release` and `macos-release` for the tag (a release
  made with the workflow token does not trigger them), and only when both have started edits the first line to
  `rolling`. Ops picks up releases whose notes start with `rolling`; a release left at `rolling-pending` means a
  dispatch failed and needs a look. The notes list the reason, the emulator and source commits and the commit subjects
  (`@` is followed by a zero-width space so nobody is notified). Ops publishes the Windows zip first and adds the
  Linux and macOS zips to the same tag when they arrive.
- **macOS.** `macos-release.yml` takes `shadps4-d1-macos.zip` from the emulator release `d1-<commit>`, else `d1-latest`,
  and fails if that release is not of the base zip's emulator commit or has no such asset. It has no other fallback.
  `d1-latest` currently carries the win64 and linux-appimage zips but no macOS one, so the macOS run fails until the
  fork publishes `shadps4-d1-macos.zip`; the Windows and Linux zips are not affected.
- **Reaching testers.** CI uploads only to GitHub. Ops on the VPS side picks up a new `rolling` GitHub release, scans it
  and publishes it for the launcher; a tester's launcher then sees it at its next start (usually within about
  10 minutes of the release appearing).
- **Dry run.** Actions > rolling-release > Run workflow with `dry_run` on (the default) builds everything and keeps the
  zip as a workflow artifact for 7 days; nothing is published.

If the fork's `d1-latest` moves while the workflow runs, the build fails on purpose; the next run (6 hours later, or a
manual one) takes the new build.

## By hand

`tools/release/New-TesterRelease.ps1` is the same assembly for a local build; its header lists the inputs.
The zip carries node 22 (`bin/node/`, pinned) and the trimmed tiger runtime (`bin/tiger/`, from `-TigerDir`, a built tiger checkout
at 82c57cb; the workflow takes it from the repository variables `TIGER_BUILT_URL` and `TIGER_BUILT_SHA256`). The Linux and macOS zips add
their own pinned node 22 at `bin/linux/node/` and `bin/macos/node/`. `fukugen-daihon` never ships.
