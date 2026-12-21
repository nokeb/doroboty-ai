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

## Iteration 2: fit-focused catalog

### Intent

The first catalog asked logistics questions (start date, portfolio, salary). The questions should instead verify the candidate's fit for the specific offer, in addition to "Dlaczego pasujesz do tej roli?". The catalog was agreed with the user before implementation.

### Acceptance criteria

- Catalog of 7 descriptive questions, each with a short recruiter-facing title and the full candidate-facing question: independent work and results, supporting others (and the limits of that support), tools and methods, hardest problem and own decisions, one key requirement with an example, gaps against requirements, lesson from a setback.
- In the job editor the fieldset sits directly below "Opis oferty", before taxonomy, location and salary. Each option shows the title (checkbox name) and the question (description).
- Candidates answer in multi-line fields with a live count; answers need at least 20 characters after trimming (max 1000). The domain operation enforces the same minimum.
- Saves from the first catalog keep loading: unknown ids are dropped from jobs and drafts; submitted snapshots keep their original question text and answers.

### Implementation and verification

- `screening-questions.ts` now exports `{ id, title, question }`, `screeningQuestionTitle/Text`, `isScreeningQuestionId` and `MIN_SCREENING_ANSWER_LENGTH = 20`. `jobSchema`/`draftSchema` preprocess unknown ids away; the application snapshot stores `questionId` as a plain id.
- Unit tests updated for the new catalog, the 20-character minimum and loading saves from the first catalog (31 tests pass). The Playwright journey was rewritten for the new titles, editor order and short-answer error; it remains unexecuted because Chromium is not provisioned.

## Iteration 3: freeze questions after the first application

### Intent

Imported test data showed one job with applications answering two different question sets. This happened because the editor allowed changing the questions after candidates had applied. Every candidate of a job must answer the same set (decision of the user).

### Acceptance criteria

- When a job has at least one application (any stage, including withdrawn), the editor shows the current questions read-only with an explanation; no checkboxes are rendered. With no questions it explains that none can be added.
- `publish` rejects any change of `screeningQuestionIds` (order included) for such a job with „Nie można zmienić pytań do kandydatów po wpłynięciu pierwszej aplikacji.”. Other edits remain allowed.
- Existing data with mixed sets (from the catalog change during development) is left as is; the user resets it manually.

### Implementation and verification

- Added `screeningQuestionsLocked(state, jobId)` in `model.ts`, used by `publish` and the job editor.
- Screening unit tests now use the BrightLabs job without applications (`ai-operations-specialist`); the snapshot test also asserts the freeze and that other edits keep the question set. The e2e journey checks the read-only editor after submission (unexecuted, Chromium not provisioned).

## Iteration 4: candidate-facing name and layout

### Intent

Make the candidate section warmer and easier to scan. The user renamed it to „Opowiedz o sobie więcej” on the candidate side and picked variant C (highlighted block with a progress checklist) from three sketched options (A: question cards, B: one question at a time, C: highlighted block).

### Acceptance criteria

- The apply form shows one bordered block: pink header with „Opowiedz o sobie więcej”, „{n} pytania od {firma} dopasowane do tej oferty…” and a live „{gotowe} z {n} gotowe” pill (ready = at least 20 characters after trimming).
- Each question row has a serif number (01, 02…), the short title (with a check icon once ready), the full question and the answer field; validation, focus order, draft and consent reset are unchanged.
- The candidate's own record uses the new heading; the employer view keeps „Pytania od pracodawcy”.
- At 640 px and below the number column narrows and the pill wraps below the heading.

### Implementation and verification

- `ApplyPage` renders the block with `.fit-questions*` classes in `application.css` (host `--pp-*`/`--gui-*` tokens only); the old `.application-question*` styles were removed. `ApplicationRecord` chooses the heading by audience.
- The e2e journey now checks the region name, company caption, progress pill (0 → 1 → 2 of 2) and both record headings; it remains unexecuted without Chromium.

## Iteration 5: submitted application readability

### Intent

On the submitted-application page the questions and answers ran together (same 15px size, tight line height, long bold questions) and used a different type scale than the main answer. The user asked to align fonts on the page, rename the employer heading to „Dodatkowe pytania” and picked variant A (question–answer cards) from three sketched options (A: cards, B: two columns, C: expandable list).

### Acceptance criteria

- Employer heading „Dodatkowe pytania”, candidate heading „Opowiedz o sobie więcej”, in a separated section like „Notatka rekrutacyjna”.
- Each answer is a paper card: serif number, catalog short title, full question in muted 13px text, answer in a white bordered field. Unknown (older) question ids show the stored question as title without a second line.
- One type scale on the page: serif 26px headings in sheet and margin (no mid-word breaks), body 16/1.75 for main and card answers (14px ≤ 600px), 15/600 titles (question titles, CV file name), 13/1.6 supporting text.

### Implementation and verification

- `ApplicationRecord` renders `article.record-qa` cards; styles moved to `records.css` (old `.record-question-*` removed). Margin headings went from 28px to 26px with `overflow-wrap: normal`, which fixed „Podsumowanie” breaking mid-word.
- Measured in the browser: main answer and card answers 16px/28px, titles 15px/600, question text and captions 13px/20.8px; at 375px both answers are 14px and there is no horizontal overflow. An older-catalog answer rendered with its stored text as the title. The e2e journey now checks the employer heading and card contents; it remains unexecuted without Chromium.

## Iteration 6: candidate record mirrors the apply form

### Intent

In „Moje aplikacje” the candidate saw the employer-style cards. The user wants the candidate to see the additional questions in the same form as when filling in the application, read-only.

### Acceptance criteria

- The candidate's record shows the „Opowiedz o sobie więcej” block: pink header, „{n} pytania od {firma} dopasowane do tej oferty.” (no call to answer), a „Wysłano {n} z {n}” pill, numbered rows with title, check icon and full question, and the answer as text in a frame styled like the form field (no counter, no editable control).
- The employer view keeps the „Dodatkowe pytania” cards. The apply form looks and behaves as before.

### Implementation and verification

- Extracted `FitQuestionsBlock` (`src/features/prototype/fit-questions.tsx`), used by `ApplyPage` (textarea rows with labels and help) and `ApplicationRecord` for the candidate (read-only rows). `records.css` shields the block from the reading-sheet `p`/`h3` rules; answers keep the sheet's 16/1.75 (14px on phones). The header text now takes at least 18rem, so in narrower sheets the pill wraps below instead of breaking the title.
- Browser check: candidate record with 3 rows and „Wysłano 3 z 3”, caption 13px, titles 15px/600, questions 13px, answers 16px/28px, no cards; 375px without horizontal overflow; an older-catalog answer shows its stored text as the title; the apply form still shows „0 z 3 gotowe”, label association and focus/inline errors; the employer still sees 3 cards. The e2e journey asserts the candidate block (unexecuted without Chromium).
