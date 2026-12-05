# Control Room

A desktop window onto [Assembly Line](https://assemblyline.sh) factory floors, on this machine
and on machines you reach over SSH: browse lines, stations, bins and workpieces, see why
workpieces failed, retry them, clear finished work, start and stop factory sessions, and open a
terminal in any factory or workpiece folder. It is the desktop companion to the
[al-control](https://github.com/assemblyline-sh/al-control) CLI: both read
`~/.al/al-control/config.yml` and run the same probe, so they agree on what is in a bin and
what is safe to delete.

## Install

**macOS** (universal):

```bash
curl -fsSL https://raw.githubusercontent.com/assemblyline-sh/control-room/main/install.sh | bash
```

It installs the latest release into `/Applications` (or `~/Applications`); run it again to
update. The macOS build isn't notarized: a `.dmg` downloaded in a browser is quarantined and
won't open. Clear the flag once with
`xattr -dr com.apple.quarantine "/Applications/Control Room.app"`, or click **Open Anyway** in
System Settings → Privacy & Security. The install script avoids this.

**Windows:** the `.exe` or `.msi` from
[Releases](https://github.com/assemblyline-sh/control-room/releases/latest). The installer
isn't signed: at "Windows protected your PC", click **More info**, then **Run anyway**. On
Windows, pm2 status, start, stop and logs work only for factories on Mac or Linux hosts, a
Windows computer can't be a remote host, and each remote call signs in afresh.

## Example

On first run, with no factories yet, the app asks where they run, one question at a time:

- **On this computer:** running factories are listed and ticked, or you pick a folder.
- **On another computer:** pick it from your SSH settings or type its name. `ssh <name>` has
  to work in a terminal without a password. The app finds `node` and pm2 there and lists the
  running factories.
- **No factory yet:** it points you to the [quickstart](https://assemblyline.sh/docs/quickstart).

Add more later from **+** (a computer) and **+ Add factory** in the sidebar.

## Build from source

Node.js 20+, a Rust toolchain and the
[Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
npm install
npm run tauri:dev     # Next.js dev server and the native window
npm run tauri:build   # installers in src-tauri/target/release/bundle/
```

## Docs

- [assemblyline.sh/docs](https://assemblyline.sh/docs): the method, the quickstart and the guides
- [al-control reference](https://assemblyline.sh/docs/reference/al-control): the config file
  Control Room shares with al-control
- For agents: [assemblyline.sh/llms.txt](https://assemblyline.sh/llms.txt)
- How it works inside, and the rules every change follows: [CLAUDE.md](CLAUDE.md) and
  [`docs/architecture/`](docs/architecture/)

## Licence

Apache-2.0. Forked from fob-watch (FinOpsBricks); see [NOTICE](NOTICE).
