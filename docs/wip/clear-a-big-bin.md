# Clear a big bin without the app grinding

## Status: IN PROGRESS (~90%): what's left is checking on the laptop
## Priority: P2: clearing a big bin seems to hang for over 30 minutes; `al-control workpieces clear` still works
## Project: assembly-line

Clearing `SM1/done` on `factory-ather-warranty` (258,856 workpieces) takes a long time to
plan. After Delete is clicked, the dialog stays on "Deleting…" for over 30 minutes. The
delete is working, but slowly, and the app makes it slower: while the delete runs, it keeps
starting new full reads of the same bin. This WIP stops those extra reads, shows the
delete's progress, and cuts the work done once per workpiece in the plan and in the bin view.

---

## Problem Statement

### What was seen (2026-12-09, `ae-lp-3643`, macOS)

- **Planning.** "Planning a clear on local…" takes a long time before the confirm screen
  appears.
- **Deleting.** After Delete, the dialog stays on "Deleting…". The folder count on disk was
  falling the whole time:

  | Time | Left in `SM1/done` |
  |---|---|
  | 13:12:07 | 156,424 |
  | 13:12:58 | 150,761 |
  | 13:14:49 | 141,055 |

  That is 90 to 110 workpieces a second. The whole bin takes about 40 minutes.
- **A pile of probes.** 11 `node --input-type=module -` processes from the app were running
  at once. They started about 30 seconds apart, and each was 2 to 14 minutes old.
- **A slow disk.** The laptop runs GTB endpoint security (`gtb-app-control -l trace`), which
  probably checks every file operation. Each file operation costs much more there than on
  `alex-linux-pc`. Every step below that works once per workpiece costs that much more.

### Background: what changed in al-control and lib-factory

al-control 0.11.0 (`docs/wip/bin-scan-cost.md` and decision 0009 there) made **finding** the
workpieces in a bin cheap. The probe used to check every folder for `pointer.json`. Now it
checks 3 folders and lists the rest from one directory read. control-room already has this
(`d774a83`).

That work did not touch anything that **opens every workpiece** after they are found. Four
places in control-room still do. Each is one file operation or more per workpiece, so each
costs 258,856 operations here.

### Cause 1: the app keeps starting new reads of the bin (the pile of probes)

The `SM1/done` tab was open behind the dialog. That tab reloads its list whenever the
bin's count changes, so it doesn't show stale rows (`useBinData.js`: the count is a
"signal"). The rail polls counts every 2 seconds, plus however long a poll takes.

A delete changes the count on every poll. Each change made the tab ask for the list again.
`use-fetcher.js:79` only skips a new fetch if the one running has the same count. A new
count meant a new fetch, **while the previous one kept running**. Its result is thrown away
when it arrives, but its probe still runs to the end.

Each of those fetches is expensive (cause 3), and they all read the same disk the delete is
working on. So the delete got slower, the polls took longer, and probes piled up.

### Cause 2: the delete is one call with no progress

`ClearDialog.runClear` sends all 258,856 folder paths to `clear_workpieces` in one call. That
call:

1. reads the whole factory again (`floor`) to check that every path is still clearable,
2. sends all 258,856 paths to the probe's `remove`. It checks every folder for
   `pointer.json`, then deletes the folders one at a time.

Nothing comes back until the last folder is gone, and there is no way to stop it. 40 minutes
of "Deleting…" looks the same as a hang.

### Cause 3: the bin view reads every workpiece's log

`list_bin_workpieces` (`monitor_commands.rs:188`) shows each row's last event ("conveyed").
To get it, the probe reads **every** workpiece's `log.jsonl` in the bin and sends them all
back. That is 258,856 file reads, and all the logs cross the pipe. The list shows the same
rows whether or not anyone scrolls to them.

### Cause 4: the plan stats every workpiece, and reads the factory twice

`plan_clear` (`housekeeping.rs:90`) does two things per factory:

- **`floor`**: the probe's `state` and `lines` queries. Both call `readState`, so the
  factory is read twice. `state` also reads every line, though a clear of one bin only needs
  that bin's line.
- **`ages`**: two `stat` calls per workpiece (the folder and its `log.jsonl`), so 517,712
  calls here. Ages are used for two things: the "Older than" filter, and the "oldest Dec 08"
  note. With "any age" selected, which is the default, only the note uses them.

Measured on `alex-linux-pc`, warm cache, with a test factory of 258,856 workpieces in one
`done` bin:

| Step | Time | Data |
|---|---|---|
| `floor` (`state` + `lines`) | 0.76 s | 6.7 MB out |
| `ages` | 1.45 s | 5.7 MB in, 9.3 MB out |

On the laptop each file operation costs many times more, so `ages` is most of the wait.
The laptop's own timings could not be measured cleanly: the benchmark ran alongside the
delete and was stopped after 10 minutes.

## Proposed Solution

Phases 1 and 2 fix the Delete that looks stuck. Phases 3 to 5 make planning and viewing a
big bin cheaper. Each phase ships on its own.

### 1. One read at a time per query

In `use-fetcher.js`, if a fetch for a key is already running when its count changes, don't
start another one. Note that the count moved, and fetch once more when the running one
finishes. A bin tab then runs at most one probe at a time, however fast the count changes.

This applies to every view built on `useFetcher`, not only the bin tab.

### 2. Delete in chunks, with progress and Stop

`ClearDialog` sends the paths in chunks rather than all at once. Each chunk is its own
`clear_workpieces` call with the same three checks as today. While it runs, the Delete button reads
"Deleting 40,000 of 258,856…" and the Cancel button becomes Stop, which stops after the
current chunk.

**Changes from today:** a refused chunk stops the clear, but earlier chunks are already
deleted. Today one refusal deletes nothing. The outcome text already handles a partial
clear across factories ("Deleted …; X refused. Stopped there."), and the same wording works
for a partial clear inside one factory.

**Chunk size:** 5,000. Every chunk re-reads the factory (`floor`) to re-check its paths,
so a 258,856 clear makes 52 reads. Measure that cost on the laptop.

### 3. The bin view loads one page of rows

Read `log.jsonl` only for the rows shown, the same way lib-factory's batch fetch now stops at
`batch_size`. The total comes from the count the rail already polls. Rows past the first page
load on scroll or by "Show more".

### 4. The plan skips ages when no age filter is set

With "any age", don't call `ages`. Then the "oldest" note needs another source (see the open
questions). Choosing an "Older than" value plans again with ages, as today.

### 5. The plan reads only the line it clears

- **control-room:** for a clear scoped to one bin or one line, pass `line` to the `state`
  query (al-control's change A). A host or factory clear still reads everything.
- **al-control first:** the `lines` query should not run `readState` a second time when
  `state` already ran. The probe is al-control's, byte for byte, so this change is made there,
  released, and copied here with `npm run check:probe -- --copy`.

## Open questions (for Alex)

1. ~~**Phase 2, chunk size.**~~ Decided 2026-12-09 (Alex): 5,000 per chunk.
2. ~~**Phase 2, partial clear.**~~ Decided 2026-12-09 (Alex): a refused chunk stops the
   clear, and the chunks before it stay deleted.
3. ~~**Phase 4, "oldest" with no age filter.**~~ Decided 2026-12-09 (Alex): drop the note.
   It appears, exact, once an "Older than" value is picked. This also applies to the
   Housekeeping view, which uses the same plan.
4. ~~**Phase 3, page size.**~~ Decided 2026-12-09 (Alex): 500 rows.
5. ~~**Phase 3, sort of a big bin.**~~ Decided 2026-12-09 (Alex). The view sorts by
   last-event time, newest first, and the newest 500 of 258k can't be known without
   reading every workpiece. A bin over 500 loads rows in name order, 500 at a time, with
   "Show next 500"; a sort applies to the loaded rows only. A bin of 500 or fewer is
   unchanged.

## Implementation Phases

### Phase 1: One read at a time per query 🔄
- [x] `use-fetcher.js`: while a fetch is running for a key, a signal change records "fetch
      again" instead of starting a fetch; the running fetch's result is kept, then one
      more fetch runs
- [x] Tests in `tests/use-fetcher.test.mjs` for: a change during a fetch starts no second fetch, the follow-up
      fetch runs once, an epoch bump (after a clear) still forces a fetch
- [ ] Check on the laptop: with a busy bin's tab open, at most one probe per tab runs

### Phase 2: Delete in chunks with progress and Stop 🔄
- [x] Decide open questions 1 and 2
- [x] `ClearDialog.runClear`: send chunks; the Delete button reads "Deleting 40,000 of
      258,856…"; the Cancel button becomes Stop, which stops after the current chunk
- [x] Outcome text for a clear stopped part way through one factory: "Stopped: deleted …,
      of 258,856 planned.", and the existing "…refused… Stopped there." for a refusal
- [ ] Check in the app (not run yet: no Rust toolchain on `alex-linux-pc`)
- [ ] Measure on the laptop: time per chunk and the whole delete, against today's 90 to
      110 a second

### Phase 3: The bin view loads one page 🔄
- [x] Decide open question 4
- [x] `list_bin_workpieces` returns `{ total, rows }`; `limit` reads logs for the first
      `limit` rows by id only; `events: false` reads none
- [x] The rail's bin children ask for ids only (`events: false`); they used every log for
      nothing
- [x] `ViewBin` loads 500 at a time, sorted by name when partial, "Show next 500"; the
      total comes from the same call. `limit` is a fetch signal, not part of the key, so
      the loaded rows stay up while the next page loads
- [ ] `cargo test` and a look in the app (no Rust toolchain on `alex-linux-pc`)

### Phase 4: The plan skips ages with no age filter 🔄
- [x] Decide open question 3
- [x] `plan_factory`: no `ages` call when `older_than_days` is none
- [x] Test `no_age_filter_reads_no_ages`; `age_filter_keeps_recent_folders` covers the filter
- [ ] `cargo test` (no Rust toolchain on `alex-linux-pc`: CI or the Mac)

### Phase 5: The plan reads only its line 🔄

Found while starting it: passing `line` to `state` alone saves only half. `floor` also
sends the `lines` query for station order and terminals, and `readLines` calls `readState`
to count every bin in the factory. control-room may not work out order and terminals in
Rust (CLAUDE.md: they come from the probe), so the fix starts in al-control.

The biggest gain is in the clear, not the plan: `clear_in` runs `floor` once per chunk, so
52 full reads for this bin.

Decided 2026-12-09 (Alex): go ahead, and JS sends the line.

- **al-control 0.12.0:** the `lines` query takes `counts: false` and returns each line's
  shape from the definitions alone. 377 ms → under 1 ms on the 258,856 test factory.
- **`floor` never needed the counts.** `join_lines` takes only order and terminal, so every
  `floor` (plan, clear, failures, the monitor views) now asks for the shape alone: the
  factory's bins are walked once, not twice. `floor_of(line)` also reads only that
  line's bins and returns that line alone.
- **The line from JS:** bin and workpiece scopes carry `line`; `plan_clear` reads one line
  when every scope names the same one. `clear_workpieces` takes `line` when all of a
  factory's dirs are on one line, so each chunk's re-check reads only its bins. An empty
  line means unknown: read every line. A wrong one finds no such station: refused.
- **Order of release:** the control-room code works with the 0.11.1 probe too (it ignores
  `counts: false`, and `LineShape` skips the counts), so it ships first; the pin moves
  once 0.12.0 is on npm.

- [x] Alex approves the al-control change and its release
- [x] al-control: `lines` with `counts: false`; test; docs; CHANGELOG; `v0.12.0` tagged
      and pushed (`8e27735`)
- [x] `npm publish` of al-control 0.12.0
- [x] Bump the pin here; `npm run check:probe -- --copy`. The floor's probe run on the
      258,856 test factory: 563 ms → 310 ms
- [x] `floor_of(line)`; `plan_clear` and `clear_in` use it; scopes and `clearWorkpieces`
      carry the line; test `a_line_hint_reads_that_line_and_a_wrong_one_is_refused`
- [ ] Measure the plan and the clear on the laptop before and after

## Known limitations, not planned

- `clear_workpieces` re-reads the whole factory to re-check paths, and the paths travel to
  JS and back (5.7 MB here). Both are part of the "never trust what JS sends" rule. Leave
  them until the measurements in phase 2 show they matter.
- The GTB endpoint security cost on the laptop is outside the app.

## Related Files

- `src/lib/use-fetcher.js` — the window-wide fetch cache; line 79 is the in-flight check
- `src/views/bin/useBinData.js` — the bin tab's list, revalidated by the polled count
- `src/components/ClearDialog.jsx` — plan, confirm and `runClear`
- `src-tauri/src/housekeeping.rs` — `plan_clear`, `plan_factory`, `clear_in`
- `src-tauri/src/monitor_commands.rs` — `list_bin_workpieces`
- `src-tauri/src/source/mod.rs` — `floor`, `ages`, `logs`, `remove`
- `src-tauri/resources/probe.js` — al-control's probe (`readState`, `readAges`, `readLines`)
- `~/ec2code/assemblyline/cli/al-control/docs/wip/bin-scan-cost.md` — the bin scan work this builds on
