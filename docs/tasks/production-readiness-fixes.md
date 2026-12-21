# Production readiness: local fixes before Vercel hosting

## Intent

The first production-readiness audit (`docs/production-readiness.html`) found local gaps that block a planned static Vercel deployment. Fix the gaps an agent can close in the repository, without changing application behavior. The user approved this package in the conversation.

## Acceptance criteria

- A root `.gitattributes` keeps text files with LF line endings in every checkout. On Windows with `core.autocrlf=true`, `npm run format:check`, `npm run design-system:check` and `npm run verify:packet` no longer fail because of CRLF. The agent-kit files keep their bytes.
- `npm audit fix` without `--force` updates the vulnerable development tools: Vite becomes at least 7.3.8. Any finding that needs a breaking upgrade stays open and is reported.
- `package.json` `engines.node` is `24.x`, which matches `.nvmrc` and CI, so Vercel builds with Node 24 and not its default Node 26.
- `docs/release-runbook.md` describes the post-publication smoke check and the outage plan for the workshop. It has placeholders for the incident owner and the reporting channel.
- The generated readiness report is excluded from Prettier, like other generated output.
- Lint, types, unit tests, build, format, design-system and packet checks pass locally. The main journey still works in the built app.

## Out of scope

- Installing Playwright Chromium or Node 24 locally, pushing, deploying and creating a Vercel project.
- Choosing between the Vercel Hobby and Pro plans, and naming the incident owner. These are human decisions recorded in the readiness report.

## Product behavior register

FEATURES.md was reviewed. These changes affect tooling, dependencies and documentation only, so the register does not need an update.

## Verification

Run on Windows with Node 22.24.0 on 2026-12-21:

- Line endings: before the change, `git ls-files --eol` showed 206 LF files in the index and 193 CRLF files in the working tree. After adding `.gitattributes`, the agent re-checked out those files, and all 206 now have LF in the working tree. The Git index did not change.
- `npm audit fix`: 58 packages changed, 9 removed and 5 added in `package-lock.json`. Vite is now 7.3.8 and cross-spawn 7.1.2. `npm audit` finds 0 vulnerabilities, so no `--force` upgrade was needed. npm warns `EBADENGINE` because the local Node is 22.
- Passed: `format:check`, `lint`, `typecheck`, `test` (31 tests), `verify:packet`, `build` and `git diff --check`.
- `design-system:check`: the integrity part now passes ("67 files match version 1.0.0"). The kit's own `scripts/check.mjs` stops with "Use Node 24", which is an environment limit.
- Not run: `npm run test:e2e` and `./scripts/verify`, because Playwright Chromium is not provisioned.
- Manual smoke test on the rebuilt `vite preview`: Anna submitted an application and Karolina moved it to "Zaproszenie na rozmowę". After a reload the stage and its 3 events persisted, and all resources came from the local server.

### Browser suite (after the user approved installing Chromium)

- `npx playwright install chromium` installed chromium-1243 into the user profile; no OS dependencies.
- `npm run test:e2e`: 33 passed, 2 failed. Both failures are `legacy application draft stays compatible without notes or AI controls` (1440 px and 375 px). The saved draft now also contains `questionAnswers: []` because `draftSchema` defaults it (commit a1030b5), but the exact `toEqual` at `tests/e2e/prototype.spec.ts:411` was not updated, and the e2e suite was not run in that change. The failure comes from a stale test, not from this package.
- With the user's approval, the expectation now includes `questionAnswers: []`. After that, `npm run test:e2e` passes all 35 tests, and `format:check`, `lint`, `typecheck`, `test`, `verify:packet`, `build` and `git diff --check` pass too. Only the kit's Node 24 guard in `design-system:check` still stops the full gate locally.

## Separate review

Reviewed the diff. `.gitattributes` and `.prettierignore` are small additions. `package.json` changes only `engines.node`. The `package-lock.json` changes are semver-compatible updates from `npm audit fix`. The runbook and this note are new documents. No source under `src/` and no agent-kit file changed. No commit, push or deployment was made.
