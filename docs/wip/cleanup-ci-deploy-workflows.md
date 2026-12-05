# Cleanup CI/deploy workflows

## Status: NOT STARTED

Standardize CI/deploy workflows to match the reference implementation
in `statements.finopsbricks.com` (completed 2026-12-05).

## Checklist

- [ ] Remove `check-types` job from ci.yml
  - Verify `jsconfig.json` has `checkJs: false` (making typecheck a no-op)
  - If checkJs is true, do NOT remove — skip this fix

## Reference

See `statements.finopsbricks.com` commit `3ebe35a1` for the reference implementation.

## Done when

All checked items above are applied, committed, pushed, and CI passes.
