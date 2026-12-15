# Rust Commands and the Probe: How control-room Reads a Factory

control-room is the desktop window onto factory floors that the al-control CLI reads from the
terminal. It reads the same config, `~/.al/al-control/config.yml` (hosts and their factories),
and runs al-control's probe to get each factory's state: with this machine's `node` for the
`local` host, or piped over `ssh` for a remote host. The user's machine needs `node`, but not
the CLI.

## The layers

The React layer (Next.js, static export) calls Tauri 2 Rust commands with `invoke()`. Every
factory command takes `(host, factory name)`; `resolve.rs` turns them into config entries on
each call.

| Module (`src-tauri/src/`) | Does |
|---|---|
| `commands.rs`, `central_config.rs` | Load, add and remove entries in the central config; `pick_folder` |
| `monitor_commands.rs`, `monitor.rs` | Lines, stations, bins, workpieces and files. `monitor.rs` joins the probe's `lines` (order, terminal stations) with `state`'s bins |
| `source/` | The only reader of a factory: `probe.rs` runs the probe (several queries per run, `probe_all`); `ssh.rs` runs `ssh … node -` for remote hosts |
| `failures.rs`, `housekeeping.rs`, `requeue.rs` | Failure groups, clear and retry: [Clearing and Triage](/docs/architecture/clearing-and-triage-parity.md) |
| `host_commands.rs`, `terminal.rs`, `windows.rs`, `pm2.rs` | Hosts, the integrated terminal, windows, pm2: [Windows and the UI Shell](/docs/architecture/windows-and-ui-shell.md), [What the Webview May Do](/docs/architecture/what-the-webview-may-do.md) |

## Data rule

- Nothing above `source/` touches a factory's disk. Nothing in `source/` reads one except
  through the probe (al-control decision 0006).
- Station order, terminal stations and line summaries come from the probe's `lines` query. Do
  not port them to Rust.
- `src-tauri/resources/probe.js` is al-control's `src/probe.js`, byte for byte, at the
  `@assemblyline/al-control` version in `package.json`. **Do not edit it here.** Change
  al-control first, bump the version, then run `npm run check:probe -- --copy`. CI fails on
  any difference.
- On this machine the probe runs with the local host's `node:` from the config, else the login
  shell's `node` (`probe::local_node`). That node's folder goes first on `PATH`, so the
  probe's `pm2 jlist` finds pm2.
- Two commands read local files directly: `fetch_file` and `read_file_bytes` hand a local
  workpiece file to the OS or to the media view. Both are containment-checked in
  `host_commands.rs`.
- control-room makes no API call to the Orchestrator; it only links to it. A factory's lines
  and stations, and the Orchestrator URL and org for those links, come from the factory's
  `.factory/factory.json`, read by the probe. The factory session writes that file when it
  starts, so a factory whose session never started has none.

## Config rule

control-room has no config of its own. It writes the central file only to add or remove a
host or a factory (comments in the file are lost on write, as with the CLI's `hosts use`).
It **never writes `current_host`**: the host is per-window state, so nothing in the app can
change the CLI's host.
