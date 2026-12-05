# Next.js and PostCSS security upgrade

## Status: NOT STARTED
## Priority: P2: `next build` stops on a security error, which likely blocks the 0.6.0 release build in CI
## Bet: none

Move Next.js from 16.4.2 to the latest 16.4 patch (16.4.6) and PostCSS past 8.5.22, so
`next build` passes on the first run and `npm audit --omit=dev` is clean. Then tag 0.6.0.

---

## Problem Statement

Building 0.6.0 locally (2026-12-05), `npm run tauri:build` failed in `beforeBuildCommand`:

```
> Build error occurred
Error [SecurityFatalError]: Your version of Next.js is affected by a known security vulnerability.
```

The same command passed on the second run. CI starts from a clean checkout on every run, so the
release workflow (`release.yml`, `tauri-apps/tauri-action`) will probably stop at the same error.
0.6.0 is not tagged yet: v0.5.0 is the latest release.

`npm audit --omit=dev`:

- **next 16.0.0 – 16.4.4** (moderate): seven advisories, about `use cache` and
  `unstable_cache` leaks, image-optimization SVG bypass, Edge runtime cookie exposure and
  self-hosted response injection. Fixed in 16.4.5.
- **postcss ≤ 8.5.22** (high): GHSA-fxqj-rqcc-2cmp, an attacker-controlled
  `sourceMappingURL` reads `.map` files.

Control Room is a static export inside Tauri: no server, no image optimizer, no Edge routes, and
no untrusted CSS. The advisories don't reach the app's users. The cost is the blocked build.

## Proposed Solution

A patch bump within the current major: `next@16.4.6` (and `eslint-config-next` if pinned
alongside it), then `npm audit fix` for PostCSS. No code change expected.

## Implementation Phases

### Phase 1: Upgrade ❌
- [ ] `npm install next@16.4.6`; `npm audit fix`; `npm audit --omit=dev` shows no next or postcss advisory
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:probe`
- [ ] `npm run build` passes on the first run; `npm run tauri:dev` opens and shows alex-linux-pc's factories with counts
- [ ] Commit: `fix: next 16.4.6 and postcss past the security advisories`

### Phase 2: Release 0.6.0 ❌
- [ ] Tag `v0.6.0` and push (Alex); the Release workflow is green and the `.dmg` is attached
- [ ] Delete this WIP

## Related Files

- `package.json`, `package-lock.json` - the Next.js and PostCSS versions
- `src-tauri/tauri.conf.json` - `beforeBuildCommand` runs `npm run build`
- `.github/workflows/release.yml` - the release build that will hit the error
