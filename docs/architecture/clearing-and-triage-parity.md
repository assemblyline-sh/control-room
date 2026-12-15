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

`clear_workpieces` is the only delete. Every UI entry point opens `ClearDialog` through
`useClear()` (`src/state/clear-context.jsx`). After a clear it bumps `src/state/data-epoch.js`,
which marks every cached `useFetcher` entry stale. Keep the checks in step with al-control's
`workpieces clear` and its decision 0005.

## Retry: the only move

`requeue_workpieces` is the only move. It takes a workpiece from a station's `failed` or `done`
bin to **that same station's** `input`, flat at `input/<id>` (lib-factory reads input flat).
Like clear, it has three layers:

1. `canRetry` (`src/lib/retry.js`) decides the rail's drop target and menu items.
2. The command resolves ids against fresh state. JavaScript sends ids, never paths.
3. The probe's `requeue` checks again before it moves anything: a normalised path in
   `failed` or `done`, a `pointer.json`, and `input/<id>` free.

The move deletes `error.json` and `error.txt` and adds a `requeued` event to `log.jsonl`. A
retry from `done` asks first. control-room starts no run: for an `auto_drain_enabled` station,
the factory session's bin watcher sees the input and asks the Orchestrator for a run; any
other station takes it on its next run.

## Deliberate differences

- **No `-f` in the app.** The CLI requires a factory for `clear`; the app can clear a whole host because the dialog names every factory, bin and count, and the host is on the button.
- **Delete workpiece…** removes the one folder at the workpiece's position; the CLI's `clear <id>` removes every done and finished copy of the id.

## Related Notes

- al-control's [Clearing Workpieces Safely](https://github.com/assemblyline-sh/al-control/blob/main/docs/architecture/clearing-workpieces-safely.md): the CLI's side of the same guards
- [Remote data: control-room vs. VS Code Remote-SSH](/docs/architecture/remote-data-vs-vscode.md)
- [Tauri vs. Electron, SSR and Static Export](/docs/architecture/tauri-vs-electron-and-ssr.md)
