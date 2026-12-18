# Employer screening questions in job offers

## Intent

Let an employer attach up to three extra questions to a job offer, chosen from a predefined catalog. Candidates must answer every attached question before they can submit an application. Both the employer and the candidate see the answers in the application record.

## Acceptance criteria

- The job editor has an optional fieldset with the catalog as checkboxes. At most three questions can be selected; the remaining options are disabled at the limit. Changing the selection clears publication approval. Editing an existing job restores its selection.
- All catalog questions take a short free-text answer (max 1000 characters). The catalog is fixed in code; there is no custom question editor.
- The application form shows one required field per attached question after the main answer. Submitting with an empty answer keeps the user on the form, focuses the first empty field and shows an inline error. Drafts persist the answers.
- The domain operation rejects submissions with missing answers or answers to questions not attached to the job. The application stores a snapshot of question text and trimmed answers in job order; later job edits do not change it.
- The employer process view and the candidate record show the questions and answers in the Answer tab.
- Existing version-1 saves and imports without the new fields stay compatible (default to empty lists).

## Implementation and verification

- Added `src/features/jobs/screening-questions.ts` (8 Polish questions, limits, label helper). Extended `jobSchema`, `applicationSchema` and `draftSchema` with defaulted lists; `submit` validates and snapshots answers. Storage key and schema version are unchanged.
- UI: fieldset in `EmployerJobEditor` (C04 `fieldset > legend` pattern with the existing Base UI checkbox), question section in `ApplyPage`, question/answer list in `ApplicationRecord`. Styles use host tokens only; the kit is untouched.
- Unit tests cover the selection limit and uniqueness, missing/blank/foreign answers, snapshot immutability after job edits, draft answers and legacy state parsing. A new Playwright journey covers employer selection (including keyboard and the limit), candidate validation, draft reload, submission and both record views; the existing publish journey now targets the approval checkbox by name.
- Run on Windows with Node 22.24.0 (the project expects Node 24): `npm run lint`, `npm run typecheck`, `npm test` (31 passed) and `npm run build` passed. Prettier passes on all changed files.
- Not passing in this environment, independent of this change (same result on a clean tree): `npm run format:check` and `npm run design-system:check` report CRLF differences caused by `core.autocrlf=true`, and `npm run verify:packet` fails on CRLF in the baseline CSV. Playwright Chromium is not provisioned, so `npm run test:e2e` and `./scripts/verify` were not run; the new e2e journey is unexecuted.
- Manual check in the dev server: published a job with two questions (limit reached at three, keyboard selection works), submitted as Anna with one empty answer (focus and inline error, no submission), then completed and submitted; Karolina's process view and the 375px layout show the answers without horizontal overflow; reopening the job editor restores the selection.

## Separate review

Reviewed the full diff: schema defaults for legacy data, submit validation order (main answer → questions → consent), draft round-trip, snapshot ownership and both record views. No issue requiring a product change was found. `git diff --check` passed. No new runtime dependencies, external requests or theme tokens. No merge, push or human approval is claimed.
