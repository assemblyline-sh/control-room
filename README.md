# Control Room

A desktop window onto [Assembly Line](https://assemblyline.sh) factory floors, on this machine
and on machines you reach over SSH: browse lines, stations, bins and workpieces, see why
workpieces failed, retry them, clear finished work, start and stop factory sessions, and open a
terminal in any factory or workpiece folder. It is the desktop companion to the
[al-control](https://github.com/assemblyline-sh/al-control) CLI: both read
`~/.al/al-control/config.yml` and run the same probe, so they agree on what is in a bin and
what is safe to delete.

## Install

**macOS:**

```bash
curl -fsSL https://raw.githubusercontent.com/assemblyline-sh/control-room/main/install.sh | bash
```

Windows, the first run, and what to do when macOS or Windows blocks the app:
[Watch lines in Control Room](https://assemblyline.sh/docs/guides/watch-lines-in-control-room).

## Build from source

Node.js (CI builds with 24), a Rust toolchain and the
[Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
npm install
npm run tauri:dev     # Next.js dev server and the native window
```

The other commands are the `scripts` in `package.json`.

## Docs

- [Watch lines in Control Room](https://assemblyline.sh/docs/guides/watch-lines-in-control-room)
- [assemblyline.sh/docs](https://assemblyline.sh/docs): the method, the quickstart and the guides
- [al-control reference](https://assemblyline.sh/docs/reference/al-control): the config file
  Control Room shares with al-control
- For agents: [assemblyline.sh/llms.txt](https://assemblyline.sh/llms.txt)
- How it works inside, and the rules every change follows:
  [`docs/architecture/`](https://github.com/assemblyline-sh/control-room/tree/main/docs/architecture)

## Licence

Apache-2.0. Forked from fob-watch (FinOpsBricks); see [NOTICE](NOTICE).
