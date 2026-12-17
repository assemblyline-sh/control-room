# Issue: A local `npm run tauri:build` fails to bundle the `.dmg`

## Status: OPEN
## Priority: P4: the `.app` builds and installs; CI's release build makes the `.dmg`
## Project: assembly-line
## App: control-room

## Summary

On the Mac, `npm run tauri:build` builds `Control Room.app`, then fails in `bundle_dmg.sh`
and leaves its temporary disk image mounted. The release workflow on GitHub builds the `.dmg`
fine (v0.5.0, v0.4.3), so only local builds are affected.

## What We Hit

Building 0.6.0 from Claude Code's shell (2026-12-05):

```
Bundling Control Room_0.6.0_aarch64.dmg (…/bundle/dmg/Control Room_0.6.0_aarch64.dmg)
Running bundle_dmg.sh
failed to bundle project error running bundle_dmg.sh: `failed to run …/bundle/dmg/bundle_dmg.sh`
```

- `bundle/macos/Control Room.app` was complete (0.6.0) and is now installed in `/Applications`.
- `/Volumes/dmg.6ORb56` stayed mounted, holding `Applications` and `Control Room.app`: the
  script got as far as copying the app, then failed. It was ejected by hand with `hdiutil detach`.
- `bundle/dmg/` holds only `bundle_dmg.sh` and `icon.icns`.
- The real error is hidden. Likely cause, not checked: the script's step that uses
  AppleScript to arrange the Finder window. That step needs automation permission, which a
  shell that isn't interactive doesn't have. (In `fork-and-reshape.md`, a local build made the
  `.dmg`.)

## Why It Matters

A local `.dmg` is only needed to hand a build to another Mac before it's released. The command
exits non-zero, which reads as a failed build when the `.app` is fine, and the leftover mount
piles up with each try.

## Workaround

Install from `src-tauri/target/release/bundle/macos/Control Room.app`
(`ditto` it into `/Applications`), or run `npx tauri build --bundles app`. Eject
any `/Volumes/dmg.*` left behind.

## Proposal

Rerun `bash -x src-tauri/target/release/bundle/dmg/bundle_dmg.sh …` from a Terminal window to
see the failing step. If it's the Finder step, either build the `.dmg` locally only from a
Terminal that has Automation permission for Finder, or set `"targets": ["app"]` for local builds
and leave the `.dmg` to CI.
