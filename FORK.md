# LogicsSoftwareGmbH/client-zip — fork notes

This is a downstream fork of [Touffy/client-zip](https://github.com/Touffy/client-zip), maintained by LogicsSoftwareGmbH.

## Why this fork exists

[`LogicsSoftwareGmbH/connect`](https://github.com/LogicsSoftwareGmbH/connect) ships JavaScript to enterprise rugged Android scanners (Zebra TC-series and similar) whose System WebView is locked to the factory image. The compatibility floor is **Chromium 74** (Android 10's launch WebView) — see [connect issue #5270](https://github.com/LogicsSoftwareGmbH/connect/issues/5270).

Upstream `client-zip` targets ES2020 and uses a few features unavailable on Chromium 74:

| Source location | Feature | Min Chromium |
|---|---|---|
| `src/index.ts:61`, `src/input.ts:77` | `?.` (optional chaining) | 80 |
| `src/zip.ts:42` | `??` (nullish coalescing) | 80 |
| `src/metadata.ts:25` | `Array.prototype.findLast` | 97 |

Upstream chose ES2020 deliberately (see CHANGES.md `## 2.0.0` — needed for BigInt). They will not accept a target-lowering PR. Hence this fork.

## What this fork changes

Two commits on top of upstream `v2.5.0`, on branch `chrome74`:

1. **`src/metadata.ts`** — replace `findLast(Boolean)` with `filter(Boolean).pop()`. Same semantics for all inputs (verified against `test/metadata.test.ts` cases including trailing-slash and empty-path). Required because `findLast` is a runtime method that esbuild cannot lower.
2. **Build infrastructure**:
   - `src/index_iife.ts` — three-line wrapper that re-exports the public API onto `globalThis.TrClientZip = { downloadZip, makeZip, predictLength }`, matching the global-binding shape that connect already consumes (see `tr.js`, `tr-mt.js`, `tr-custom.js`, `trx-excp.js`, `tr-driver-logbook-archive.js`).
   - `package.json` — `build:trclientzip` script. Also bumps `build:module` and `build:worker` from `--target=es2020` to `--target=chrome74` so the whole fork is consistently downlevelled.

esbuild lowers `?.` and `??` automatically when `--target=chrome74` is set; only `findLast` needs the source patch.

## Build

```sh
npm install
npm run build:trclientzip
```

Produces `client-zip.min.js` in the repo root (gitignored). Pipeline: `esbuild --bundle --target=chrome74 --format=iife | terser --config-file terser.json`.

The artifact is verified by:

- `npx eslint` against [connect's `eslint-plugin-es-x` rule set](https://github.com/LogicsSoftwareGmbH/connect/blob/master/eslint.config.mjs) — exits 0 (no ES2020+ violations slip through after lowering).
- Smoke test in Node — `globalThis.TrClientZip.downloadZip(...)` produces a valid ZIP (magic `50 4b 03 04`).

## Tag naming

`v<upstream-version>+logics.<n>` — e.g. `v2.5.0+logics.1`.

`+logics.<n>` is SemVer build metadata (everything after `+` is ignored for precedence ordering), so `2.5.0+logics.1` sorts equal to `2.5.0`. The numeric suffix `<n>` increments per fork-side rebuild on the same upstream base; resets to `.1` when the upstream version changes.

Examples:

- Bug found in our `filter().pop()` patch → `v2.5.0+logics.2`
- Adjust IIFE wrapper or build flags → `v2.5.0+logics.3`
- Upstream ships `v2.5.1` with a bugfix → rebase, then `v2.5.1+logics.1`

## Consuming the artifact in connect

Copy the built `client-zip.min.js` to `connect/sources/js/client-zip-<tag-without-v>.min.js`, e.g. `client-zip-2.5.0-logics.1.min.js`, and update the registration in `connect/db/APP.json` accordingly.

## Updating to a new upstream release

```sh
git fetch upstream --tags
git rebase v<new-version> chrome74     # resolve any conflict in src/metadata.ts
npm run build:trclientzip               # rebuild
git tag -a v<new-version>+logics.1 -m "..."
git push origin chrome74 'v<new-version>+logics.1'
```

The `upstream` remote is configured push-disabled to prevent accidental pushes to `Touffy/client-zip`. We do not contribute back.

## Remotes

- `origin` → `LogicsSoftwareGmbH/client-zip` (fetch + push)
- `upstream` → `Touffy/client-zip` (fetch only; push set to `DISABLED`)
