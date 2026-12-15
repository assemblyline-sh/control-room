# Run the Real-Data Checks

Some Rust tests are `#[ignore]`d because they read your own config and real hosts. Run them in
`src-tauri/` after a change to the probe, clear, failures or the add flow.

| Run | Checks |
|---|---|
| `cargo test -- --ignored error_key_parity` | `failures.rs` makes the same error keys as al-control's `errorKey`, over every real failure |
| `cargo test -- --ignored plan_every_host` | The clear plan's totals match al-control's `clear` dry runs on every real factory |
| `cargo test -- --ignored every_configured_factory` | Every factory in the config loads |
| `cargo test -- --ignored counts_timing` | How long the bin counts take |
| `HOME=/tmp/cr CR_TEST_SSH=<alias> <test binary> --ignored first_run --nocapture` | A newcomer's first run against a real host. It writes a config, so it refuses a `HOME` outside `/tmp` |
| `CR_UI_FIXTURES=… cargo test -- --ignored dump_ui_fixtures` | Writes fixtures to render the UI in a browser with `scripts/browser-mock.js` |
