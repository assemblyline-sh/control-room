# Release 0.5.0 and install it on the Mac

## Status: IN PROGRESS (~30%)
## Priority: P1: CI on main is red, and the installed app (0.3.1) predates the conveyor.from housekeeping
## Bet: assembly-line-public

Turn CI green, release the ten commits since v0.4.3 as 0.5.0, and replace the 0.3.1 in `/Applications` with it.

---

## Problem Statement

- CI has failed on the last three pushes (`99745c4`, `c14f817`, `bf61232`) at `npm run check:probe`: `src-tauri/resources/probe.js` is al-control 0.8.0's probe, but `package.json` still pins `@assemblyline/al-control` at 0.3.0.
- Nothing has been released since v0.4.3 (2026-11-11). Unreleased: lib-ui DataTable tables, housekeeping reading `conveyor.from` (breaking: `move_files` source bins no longer count), and the probe reading only the generated `.orchestrator/factory.json`. `CHANGELOG.md`'s `[Unreleased]` is empty.
- This Mac runs Control Room 0.3.1.

## Proposed Solution

Bump the pin to 0.8.0, which makes the check pass with no change to `probe.js`. Release as **0.5.0** (minor: a breaking change before 1.0). The release workflow builds a draft from the `v0.5.0` tag; publish it like the earlier ones, then install the universal `.dmg` from it. The build isn't notarized (`macos-signing-notarization.md`), so the download's quarantine flag is removed on install.

## Implementation Phases

### Phase 1: CI green 🔄
- [x] Pin `@assemblyline/al-control` 0.8.0, `npm install`
- [x] `npm run check:probe`, `npm test`, `npm run typecheck`, `cargo test` pass locally
- [ ] Commit, push, CI green

### Phase 2: Release 0.5.0 ❌
- [ ] CHANGELOG `[0.5.0]` from the commits since v0.4.3
- [ ] Version 0.5.0 in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `Cargo.lock`, `tauri.conf.json`
- [ ] Commit `chore: release 0.5.0`, tag `v0.5.0`, push; CI and Release workflows green
- [ ] Publish the draft release

### Phase 3: Install on this Mac ❌
- [ ] Download the macOS `.dmg` from the release, replace `/Applications/Control Room.app`
- [ ] Remove quarantine; the app opens and reports 0.5.0

## Related Files

- `package.json` - the al-control pin and the version
- `scripts/check-probe.mjs` - the probe parity check
- `.github/workflows/release.yml` - builds the draft release from a `v*` tag
- `CHANGELOG.md`
