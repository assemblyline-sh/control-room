# Windows and the UI Shell

## One window per host

A window shows one host for its whole life. `windows.rs` keeps window label → host.

- The host picker calls `open_host_window`: it focuses that host's window, or opens a new one
  (`host-N`, with the host injected as `window.__CONTROL_ROOM_HOST__`).
- `main` opens on the last-focused host (localStorage) and claims it with `claim_window_host`.
- The OS menu is Tauri's default plus File → New Window ▸ `<host>`. It is rebuilt from the
  config when a window opens.
- Closing a window stops its host's pm2 log tails and kills its terminal sessions.
- The capabilities (`src-tauri/capabilities/default.json`) cover `main` and `host-*`.

## The shell

- `src/app/page.jsx` loads the config and renders `<Shell />`. `Shell` holds the config,
  SSH status, tabs and tree in context providers (`src/state/{config,ssh,tabs,tree}-context.jsx`).
- Left pane: `src/components/Rail/`, a recursive tree with lazy children. Right pane:
  `src/components/TabStrip/` and `src/components/TabContent.jsx`, which renders one
  `src/views/<type>/View<X>.jsx` per `resource.type`. Every tab is on the window's host.
- **Every open tab stays mounted**, so it keeps its groups, filters and scroll. Data tabs are
  hidden in React's `<Activity>`, which pauses their fetching and polling. Terminal and logs
  tabs (`ALWAYS_ON` in `TabContent.jsx`) keep running while hidden, and read `useTabVisible()`
  (`src/state/tab-visible.js`) to refit or to flag attention.
- Each view reads its data through a `use<X>Data.js` hook on `src/lib/use-fetcher.js`: a
  window-wide cache keyed by query (stale-while-revalidate). Why: [Remote data](/docs/architecture/remote-data-vs-vscode.md).
- `ResourceId` in `src/lib/resource-id.js` is the one shape every layer uses for a resource.

## Calls to Rust go through one file

React **never** imports `@tauri-apps/api/*` directly. Every Tauri call goes through
`src/lib/tauri-api.js`, which wraps `invoke()` with JSDoc types. Add a new command's wrapper
there. Event listeners are wrapped there too (`onPm2Log`).

## Adding a host or a factory

`src/components/AddFlow/` is the one way to add a host or a factory, one question per screen:
a full page at `/onboarding` on the first run, then an overlay from the rail, so open tabs and
terminals stay open during an add.

- Every screen has a default, a way to choose another answer, and a next step.
- Failures go through `explainError` (`src/lib/explain-error.js`), which keeps the original
  text under Details.
- `detect_node` picks the `node` that has pm2 beside it, because plain ssh often finds the
  wrong one. The config saves `node:` only when plain ssh would not find it.
