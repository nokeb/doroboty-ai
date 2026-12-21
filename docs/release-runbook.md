# Release runbook: static hosting on Vercel

The workshop build is the static `dist/` folder. Vercel builds it with `npm run build`, using Node 24 from `package.json` `engines.node`. The app has no server, accounts or shared data: each participant's scenario lives in their own browser's localStorage. Use synthetic data only.

## Roles

| Role                                            | Person                            |
| ----------------------------------------------- | --------------------------------- |
| Incident owner during workshops (can roll back) | _to be named_                     |
| Participant reporting channel                   | _to be named, e.g. workshop chat_ |

## Before publishing

1. Publish only a pushed commit whose CI run (`.github/workflows/ci.yml`) passed.
2. Confirm that `dist/` contains only the app, company logos, sample CVs and `case/baseline.csv`. Instructor material (`docs/source`, task notes, Git history) must never be published.

## Smoke check right after publishing

Open the production URL in a private window and check these five things:

1. The home page loads and shows the Polish UI with the illustration.
2. A pasted deep link such as `<url>/#/oferty/ai-product-manager` opens the offer directly, also after a reload.
3. Choose Anna Kowalska, apply to "AI Product Manager", tick the approval checkbox and submit. The application list shows "Aplikacja została wysłana".
4. Choose Karolina Wiśniewska, open Kandydaci → Anna Kowalska, and move the application to "W przeglądzie" and then "Zaproszenie na rozmowę".
5. Reload the page. The stage is still "Zaproszenie na rozmowę". The browser's Network tab shows no requests to other hosts, and the console shows no errors.

Also check that the address uses HTTPS. Record the deployment ID, the commit and the result in `docs/production-readiness.html` by running the production-readiness check again with the production URL.

## When something breaks during a workshop

Participants report problems in the reporting channel. The incident owner checks the deployment's logs in the Vercel dashboard.

1. **Roll back.** In the Vercel project, open Deployments and use Instant Rollback to restore the previous production deployment. On the Hobby plan only the immediately previous deployment can be restored. Then repeat the smoke check.
2. **If the rollback does not help or Vercel is unavailable,** participants run the participant package locally with Node.js 24: `npm ci`, then `npm run dev`, then open `http://127.0.0.1:3001`.
3. **Moving a participant's scenario.** localStorage belongs to one address, so the hosted and local copies do not share data. In Ustawienia, export the scenario to JSON on one address and import it on the other.

A version that cannot read a newer save does not overwrite it. Settings offer a download of the original save, an import or an explicit reset.

## Limits to keep in mind

- Vercel's Terms limit the Hobby plan to personal or non-commercial use. Confirm whether the workshop qualifies, or use a Pro team.
- When a Hobby team exceeds its included usage, Vercel pauses it and does not bill. The app is about 2.3 MB per first visit, well within the 100 GB monthly Fast Data Transfer for about 50 participants.
