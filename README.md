# TripSplit

TripSplit is a responsive group-expense ledger built with Next.js, TypeScript, MySQL, and Prisma. It supports private trip workspaces, equal and selected-participant splits, GST-aware itemized bills, repayment tracking, audit history, and the Arunachal Pradesh recruitment example.

## Run locally with MySQL

Requirements: Node.js 20.9 or later and MySQL 8.0+ running locally.

1. Create the application database in MySQL Workbench or a MySQL prompt:

   ```sql
   CREATE DATABASE tripsplit CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Copy `.env.example` to `.env`. Set `DATABASE_URL` to your MySQL username, password, host, port, and database. For example:

   ```text
   mysql://root:YOUR_PASSWORD@127.0.0.1:3306/tripsplit
   ```

   URL-encode special characters in the password. Keep `.env` private; it is ignored by Git.

3. Install dependencies, apply the schema, seed the demo, and start the full-stack app:

   ```powershell
   npm install
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000). `/welcome` is the product landing page; `/` opens the trip workspace.

`npm run db:seed` creates or resets only the public Arunachal demo trip. Do not use a production database for exploratory or integration tests.

## Checks

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

The persistence integration test is skipped when no database URL is configured. To exercise MySQL writes, edits, repayment accounting, and deletions against a separate disposable database, set `TEST_DATABASE_URL` and run:

```powershell
npm run db:migrate
npm run test:database
```

The integration test creates a uniquely named private trip and deletes it in a `finally` block. Keep its database isolated from production data.

## Deployment

Your laptop's MySQL server is only reachable from your laptop; a public deployment cannot connect to `127.0.0.1`. Before deploying, provision a MySQL-compatible managed database, set its connection string as the hosting provider's secret `DATABASE_URL`, apply the checked-in migration with `npm run db:migrate` from a trusted environment, and deploy the Next.js application. The build generates the Prisma client. Seed the demo intentionally with `npm run db:seed`.

The application has no user accounts: a private trip invite is a bearer credential granting edit access to that trip. Anyone with the link can access it. Share invite links only with the group, use HTTPS, and do not put real user financial data into the public demo. Configure database backups and access policies before using real expense data.

## Database schema

- `Trip` is the workspace and access-key hash; it owns participants, expenses, repayments, and audit history.
- `Participant` stores a traveller and optional UPI ID.
- `Expense` stores the payer, date, category, amount in paise, and split method. `ExpenseShare` stores the calculated amount each participant owes for that expense.
- `BillItem` stores each item and its GST calculation. `BillItemParticipant` records who shares that item.
- `Settlement` stores each recorded repayment as an immutable event with an idempotency key.
- `AuditLog` records trip, participant, expense, and repayment changes. The initial schema and constraints are in `prisma/schema.prisma` and `prisma/migrations/`.

## Split formula and edge cases

- Amounts are stored as integer paise. Floating-point arithmetic is not used for monetary calculations.
- For an equal split of `T` paise among `n` people, each gets `floor(T / n)` paise; the first `T mod n` people in selection order get one extra paisa. This makes odd-paisa totals add up exactly.
- For each item, subtotal is `quantity × unit price`; GST is rounded half-up per line using its basis-point rate; that line total is then split among its selected participants. The server recomputes the bill and rejects a submitted total that does not match.
- A participant's net is `paid − allocated shares + repayments sent − repayments received`. Positive means the group owes them; negative means they owe the group.
- Partial repayments reduce the current debtor/creditor balances. The API rechecks direction and outstanding amounts and rejects stale or excessive payments; idempotency keys prevent duplicate recordings.
- Expense edits recalculate shares. Repayments remain recorded history, so deleting or changing an expense does not erase money already recorded as paid.
- Settlement optimization minimizes the transfer count exactly for up to 12 active participants. Larger groups get a valid deterministic plan marked non-optimal.
- Participant IDs are checked against the trip; participants with financial history cannot be removed, and every trip must keep at least one participant.
- Private access tokens are stored in the browser and only their SHA-256 hashes are stored in MySQL. Clearing browser storage loses access unless another copy of the invite key exists.

See [INTERVIEW_GUIDE.md](./INTERVIEW_GUIDE.md) for the architecture and requirement-to-test map.
