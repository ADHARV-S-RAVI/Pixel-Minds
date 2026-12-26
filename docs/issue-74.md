# Issue 74 verification and rollout

Run `npm ci`, `npm test`, `npm run lint` and `npm run build`. The tests in
`src/tests/issue74Database.test.mjs` run in a fresh in-memory PostgreSQL
instance with selected repository tables and functions. They simulate Supabase
identity and never connect to a remote database.

## Staging checks

Use a disposable Supabase project with the existing migrations through
`20261212150000`. Apply `supabase/migrations/20261216120000_issue74.sql` there
before pointing a preview at it. Do not run the integration suite on public data.
Before releasing the database and client together, check the following with test accounts.

- Set a positive referral rate, invite a user, then change the rate and permanently
  delete the invited user. The original credit should be reversed once. The debit
  is capped at the available balance. Deactivation leaves the reward intact.
  Historical referrals without a matching ledger credit are never debited.
- Confirm a registration. Past credits remain in history. Self-confirmation no
  longer awards Pixels, including through the old client claim function.
- Edit a pending submission, add a community link, leave the deadline blank
  and approve it. Check the rolling listing and confirm edits stop after approval.
- Compare the admin totals with all retained ledger rows. Issued includes positive
  credits. Spent excludes referral reversals and admin deductions, which appear
  under other deductions. Registered users counts profiles. History shows the
  latest 500 transactions.
- In an installed browser app, navigate offline to check the offline page.
  Account pages and API results should never be saved by the service worker.

The migration changes future behavior. It does not recalculate past balances or
restore deleted records. A client rollback alone does not restore claim permissions.
