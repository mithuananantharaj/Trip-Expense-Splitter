# TripSplit — Interview Guide

## Product and architecture

TripSplit is a single-page group ledger backed by a Next.js App Router application and MySQL. The client owns presentation and interaction state; API routes authorize access and validate every write; Prisma persists trips, participants, expenses, itemized bill lines, repayments, and audit history. Financial values are integer paise throughout.

Private trips use random bearer keys. The browser stores each key locally and sends it only when calling the corresponding API. The database stores a SHA-256 hash. The seeded Arunachal trip is intentionally public for the recruitment demo.

## Recruitment example

The demo contains four participants and three expenses totaling ₹2,410:

| Expense | Payer | Amount | Split |
| --- | --- | ---: | --- |
| Tawang roadside momos | Aarav | ₹400 | Equal across four |
| Shared Sumo cab | Bhavya | ₹900 | Equal across Bhavya, Charan, Diya |
| Bomdila restaurant | Charan | ₹1,110 | Itemized with GST |

Expected final balances are Aarav +₹88, Bhavya +₹288, Charan +₹498, and Diya −₹874. The settlement plan has Diya pay each creditor directly. The calculation regression suite asserts these exact values.

## Key behavior to discuss

- The money module owns equal allocation, itemized GST, balances, repayment effects, and debt simplification.
- Expense writes re-fetch participants, reject IDs outside the trip, calculate shares on the server, and replace the expense and audit record transactionally.
- Repayment writes are idempotent and transactional. Direction and remaining balances are checked again on the server before persistence.
- The database integration test verifies a fresh Prisma connection can read an expense, then checks edit, partial repayment, and delete effects against computed balances.
- The user interface includes trip creation and deletion, participant management, expense creation and editing, settlement payment recording, analytics, history, theme preferences, invite-key copying, and keyboard-accessible navigation controls.

## Verification commands

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run db:generate
npm run db:migrate
npm run test:database
```

`npm run test:database` requires a disposable MySQL database configured as `TEST_DATABASE_URL`. Browser-specific rendering and payment-provider behavior are not covered by the unit suite. UPI is opened through a user-confirmed payment app link; TripSplit does not move money or verify payment externally.

## Production caveats

- There are no user accounts or roles; an invite link grants full edit access to one trip.
- The public demo access key is not a secret.
- Configure `DATABASE_URL`, backups, HTTPS, and hosting access controls before using real financial data.
- The production deployment and MySQL integration test require credentials supplied by the deployer.
