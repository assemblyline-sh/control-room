# What the Webview May Do: Commands, Processes and Files

The webview's JavaScript is untrusted input to the Rust side. These rules keep it from running
a command or reading a file it should not.

## No shell-execute capability for JavaScript

- `shell:default` and `shell:allow-open` in `src-tauri/capabilities/default.json` are there
  only to open `file://` URLs through the OS (Open in Finder). Do not add a capability that
  lets JavaScript run a program.
- Rust commands start programs (`pm2`, `ssh`, `node`) with no capability grant, because
  Tauri's ACL gates only the webview → Rust boundary.
- **Hardcode every program name** (`pm2`, `ssh`; `open`, `x-terminal-emulator` or
  `powershell.exe` for Open in Terminal). Never build one from JavaScript input.
- Everything put into a remote command goes through `ssh::shell_quote`. An ssh alias may not
  start with `-` (config validation refuses it).
- pm2 runs in the user's login shell (`ssh::pm2_command`), so a factory gets a full `PATH`.
  Start and restart end with `pm2 save`. Start refuses a factory that runs; stop and restart
  refuse one not under pm2 (al-control's `procs` guards).

## The integrated terminal: the one exception

The webview types into a shell (`src-tauri/src/terminal.rs`). Keep it narrow:

- JavaScript sends `(host, factory, dir)` and keystrokes, never a command or argv.
- Rust resolves the folder (`host_commands::terminal_dir`, containment-checked), hardcodes the
  programs (`ssh -tt`, the user's login shell) and builds the command.
- `terminal_write`, `resize` and `close` are refused for a session that another window opened.
- Output goes over a per-session `tauri::ipc::Channel` as raw bytes, not `emit`.
- A session ends with its tab, its window, the app or the ssh connection. There is no tmux.

## Files

`read_file` resolves `..` and refuses a path outside the factory's folder. The user's file
system is the trust boundary: do not bypass the check.

## Commands and their errors

- Every command returns `Result<T, CommandError>` (`commands.rs`). The variants are specific
  (`Io`, `Json`, `Dialog`, `Pm2`, `Config`, `Ssh`, `Refused`) so the UI can show each failure.
  Do not add a generic `Other(String)`. `Refused` is a guard saying no (the probe's
  `REFUSED`), not an I/O failure.
- Start every process with `process::command` (`process.rs`), not `Command::new`. On Windows
  it sets `CREATE_NO_WINDOW`; without it each `node`, `ssh` and pm2 call opens a console
  window. The exception is Open in Terminal on Windows, which asks for a window
  (`CREATE_NEW_CONSOLE`). CI's `windows-check` job compiles the Windows code (the tests run on
  Unix only).
- Folder dialogs run in `spawn_blocking`, because `blocking_pick_folder` cannot run on the
  main async thread.

## Events

- **ssh:** `source/ssh.rs` has no terminal. It sends ssh's stderr as `ssh-stderr` events and
  each call as `ssh-call` start, ok or error. `SignInBanner` shows a URL from stderr
  (Tailscale SSH check mode) while a call waits. A remote call times out after 120 s.
- **pm2 logs:** a `pm2 logs --raw` child process per pm2 app, kept in `LogTailState`, sends
  `pm2-log` events. It is killed when its tab closes (`stop_log_tail`) or the app exits
  (`RunEvent::ExitRequested` in `lib.rs`). Killing the tail does not touch the factory.

## No Node.js at run time

The app ships a Rust binary and the OS's webview, with no Node.js. `next.config.mjs` sets
`output: 'export'`, so there is no SSR, no route handler and no server action. Privileged work
goes through Rust commands. Why: [Tauri vs. Electron, SSR and Static Export](/docs/architecture/tauri-vs-electron-and-ssr.md).
