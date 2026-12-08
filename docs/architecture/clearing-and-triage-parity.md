# Clearing and Triage: Parity with al-control

control-room's Failures and Housekeeping tabs do what `al-control workpieces errors` and `workpieces clear` do. Both tools act on the same prod factories, so they must agree: the same failure lands in the same group, and the same bin is clearable or not in both.

## What has to match

| Rule | al-control | control-room | Checked by |
|---|---|---|---|
| Error key | `src/utils/failures.js` `errorKey` | `failures.rs` `error_key` (scanner; no regex crate, and the path rule needs a lookbehind) | its test vectors; `cargo test -- --ignored error_key_parity` runs `errorKey` with node over every real failure and expects identical keys |
| Orphaned failures (failed folder, no `pointer.json` and no `bin.json`) | probe `state.orphans`; `count` adds to FAILED; `errors` lists | the same probe's `state.orphans` (`failures.rs`); rail failed counts; Failures group; failed bin rows | One probe: `src-tauri/resources/probe.js` is al-control's, byte for byte (`npm run check:probe`) |
| Clearable | `done` anywhere, terminal `output` | `housekeeping.rs` `clearable_bins` | `plan_every_host` totals = `clear --bin done/finished` dry runs on every real factory |
| Skipped | config `keep`; a station's `conveyor.from` bins (first two segments) | `skip_for`, `drained_bins` | unit tests |
| Age | probe `ages`: later of folder and `log.jsonl` mtime | `Source::ages`, the same probe query | One probe |
| Delete guard | probe `remove`: the station folders, done/output, not kept, has pointer.json, all-or-nothing | `Source::remove`, the same probe query on every host | One probe; `remote_clear_scratch` |

## Three layers, so one bug isn't a deletion

1. **Plan** (`plan_clear`) — read-only; what the dialog shows.
2. **Re-plan** (`clear_workpieces`) — reloads state and refuses the batch if any dir from JS isn't clearable *now* (moved, kept since, drained, gone, outside the station folders). JS input is never trusted.
3. **Source** — the probe re-checks each dir before deleting any.

## Deliberate differences

- **No `-f` in the app.** The CLI requires a factory for `clear`; the app can clear a whole host because the dialog names every factory, bin and count, and the host is on the button.
- **Delete workpiece…** removes the one folder at the workpiece's position; the CLI's `clear <id>` removes every done and finished copy of the id.

## Related Notes

- al-control's [Clearing Workpieces Safely](https://github.com/assemblyline-sh/al-control/blob/main/docs/architecture/clearing-workpieces-safely.md): the CLI's side of the same guards
- [Remote data: control-room vs. VS Code Remote-SSH](/docs/architecture/remote-data-vs-vscode.md)
- [Tauri vs. Electron, SSR and Static Export](/docs/architecture/tauri-vs-electron-and-ssr.md)
