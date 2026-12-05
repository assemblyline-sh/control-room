# Remote data: control-room vs. VS Code Remote-SSH

How control-room gets data from a remote host, how VS Code Remote-SSH does the same job, and
which of VS Code's pieces control-room copies. Read this before changing caching, polling or
the SSH transport.

## Summary

- VS Code feels instant for three separate reasons: **a client-side cache** (switching tabs
  never touches the network), **push-based change events** (the remote tells the client what
  changed) and **one long-lived connection** to a server process on the remote.
- control-room has the first: a window-wide cache keyed by query. It polls instead of pushing,
  and runs one short-lived `ssh … node -` per query instead of a long-lived process.

## How control-room fetches

```
tab becomes active
   → View<X> → use<X>Data → useFetcher(key, fetcher, signals)
   → cached entry shown at once; revalidated in the background when stale
   → invoke("show_line", {host, factory, line})
   → Source::Ssh → ssh -o ControlMaster=auto … -- <alias> 'node --input-type=module -'
        stdin  = probe.js + main(<query>)
        remote = node starts, walks .factory/stations + .factory/factory.json, prints JSON, exits
tab becomes inactive
   → kept mounted, hidden in React's <Activity>: fetching and polling pause
```

`src/lib/use-fetcher.js` holds the cache:

- An entry is revalidated when it's older than 10 s, read under an older data epoch, or read
  with different `signals` (stale-while-revalidate). Identical calls in flight share one.
- Entries no view reads are kept, the oldest dropped beyond 100, so a tab hidden for hours
  still shows its data the moment it's shown.
- **`counts-store.js`** polls the host's counts every 2 s in one probe call. Rail rows show
  them, and a bin view passes its count as a `signal`, so the bin refetches when it moves.
- **`data-epoch.js`** is bumped after a clear or retry from this window: open views refetch
  now, the rest when they next mount.

Inactive tabs stay mounted, so their UI state (open groups, filters, scroll) survives a
switch, as VS Code keeps each editor's view state. Terminal and logs tabs keep running while
hidden, so a shell session or log tail survives too.

Per query on a remote host you pay for the network round trip, an ssh exec on the existing
ControlMaster socket, sending the probe source, node startup and a full read of the factory.
ControlMaster saves only the SSH handshake. On `local` the same call runs the probe with this
machine's `node`: no ssh, no network.

## How VS Code Remote-SSH does it

| Concern | VS Code Remote-SSH | control-room |
|---|---|---|
| Remote side | Installs `vscode-server` on the host once and keeps it running | No install. The probe is piped in on every call |
| Connection | One SSH connection with a multiplexed RPC channel. Each request costs about one round trip | A process per query: ssh exec + node start + probe |
| Change detection | The server watches files with OS events (inotify on Linux, via `@parcel/watcher`) and **pushes** change events | Polling: counts every 2 s, entries older than 10 s |
| Client state | An in-memory model per open document | A cache entry per query |
| On change | Re-reads only the changed resource | Re-reads the whole query |

## What it would take to go further

- **Push events.** Locally, watching each factory's `.factory/` with the `notify` crate. Remotely,
  one long-lived `ssh <alias> node -` per host with the probe watching `fs.watch(root, {
  recursive: true })` and writing a JSON line per change. Recursive `fs.watch` on Linux needs
  Node 20 or later and one inotify watch per directory, so a large `.factory/stations` tree can
  hit `fs.inotify.max_user_watches`. The probe is al-control's, so a watch mode starts there.
- **One process per host.** The same process could take queries on stdin and answer on stdout,
  removing the ssh exec and node startup from every call. It gains little if the network round
  trip dominates a call.

## What not to copy

- **Installing a server on the host.** A remote host needs only node (and pm2). Streaming the
  probe over stdin gives a long-lived process without an install step or version management.
- **A full remote filesystem abstraction.** VS Code needs arbitrary file editing. control-room
  reads a handful of probe-shaped queries and has two guarded writes (clear, requeue). Keep the
  `Source` trait narrow.

## Related Notes

- [Clearing and Triage: Parity with al-control](/docs/architecture/clearing-and-triage-parity.md)
- [Tauri vs. Electron, SSR and Static Export](/docs/architecture/tauri-vs-electron-and-ssr.md)
