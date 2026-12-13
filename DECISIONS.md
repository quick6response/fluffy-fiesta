# Decisions

## Money type

Chosen: `NUMERIC(18,2)` in PostgreSQL and decimal strings in GraphQL (`prisma/schema.prisma`, `src/wallet/api/dto/wallet.dto.ts`).

The seed uses two decimal places. Decimal arithmetic keeps cents exact when
checking funds. With floats, the sum of 0.10 and 0.20 can be
`0.30000000000000004`. A GraphQL Float would also show the README amount
`"2500.10"` as `2500.1`, losing the trailing zero.


## Primary keys and seed data

Chosen: `SERIAL` IDs with sequences reset to the highest seeded IDs (`prisma/migrations/20261210000000_wallet/migration.sql`).

The seed inserts explicit IDs, so the first automatic transaction ID would
be 1, which is already taken. The wallet migration calls `setval` for users,
accounts and transactions. On a fresh database the next transaction gets 71.


## Balance and available

Chosen: Completed entries for balance, less open outgoing holds for available funds (`src/wallet/persistence/wallet.queries.ts`).

Only `COMPLETED` rows debit the sender and credit the recipient. An outgoing
`HELD` row reserves funds until a `COMPLETED` or `FAILED` child points to it
via `parent_id`. Incoming holds add nothing. On account 101, payment 24
captures 64.50 of hold 23 and releases the rest. Failed payment 26 releases
hold 25. Hold 22 still reserves 300.00, leaving 5423.68 available out of
5723.68 USD.


## Monthly stats

Chosen: External cash flows by UTC month and currency (`src/wallet/persistence/wallet.queries.ts`).

Each completed external transaction counts once in its posting month.
Credits count as income and debits as expenses. Transfers between the same
owner’s accounts are excluded. Bob’s refund and chargeback (52 and 53)
produce 400.00 USD of income and 400.00 USD of expenses in April.
Accounts in the same currency share a monthly total. Other currencies get
separate rows without conversion.


## Mutations and concurrency

Chosen: One transaction per mutation with a lock on the request ID and row locks in account ID order (`src/wallet/persistence/wallet.queries.ts`).

Both replicas use PostgreSQL. Each mutation takes an advisory lock on
`requestId` to handle retries. For a new operation, `SELECT … FOR UPDATE`
locks the accounts in ascending ID order. A separate `READ COMMITTED`
query then checks available funds. A waiting withdrawal sees the first
debit after it commits and fails if the remaining funds are insufficient.
PostgreSQL releases the locks when the transaction ends.


## Nested data in GraphQL

Chosen: Load only the requested sections in one repeatable-read transaction (`src/wallet/persistence/wallet.repository.ts`).

Without `transactions`, each user needs three reads in one snapshot. The
first finds the user by name, the second gets all accounts with balances,
and the third groups monthly totals. The README requests history too, so
one more query fetches up to 100 entries per account. The mapper groups
them by account ID. For all three users that means 9 reads without history
or 12 with it, regardless of the number of accounts.


## Database initialization

Chosen: One migration job before both replicas start (`docker-compose.yml`).

Once PostgreSQL is healthy, the Compose `migrate` service runs
`prisma migrate deploy` and sets up the application role. Both replicas
wait for that job to succeed, so simultaneous starts cannot race to migrate.
A later deployment can run the job again. Prisma skips migrations recorded
as applied. For multiple deployment hosts, a single release job would run
before rolling out any replicas.


## Dockerfile

Chosen: Multi-stage build with compiled code and production dependencies in the runtime image (`Dockerfile`).

The Node 24 slim image runs as `node` and contains `dist`, `package.json`
and production dependencies. The build stage compiles the app and the
migration image carries the CLI, so replicas can start directly with Node.
On arm64, Docker reported 616.3 MB uncompressed. The first successful
`/health` probes finished 5.38 s and 5.46 s after container start with
PostgreSQL already running. This includes the wait for the first probe.


## Template conventions

Chosen: One NestJS application with two replicas and a shared PostgreSQL database (`docker-compose.yml`).

The project keeps Nest modules, code-first GraphQL, Prisma migrations
and Jest specs under `tests/`. A transfer fits in one database transaction,
so the ledger and reports share one app without a TCP gateway or CQRS.
In-process locks and cached balances would be local to one replica.
PostgreSQL handles locking and aggregation, and the resolver skips
unrequested history. The build generates Prisma Client from the locked
version to keep generated files out of the repository.


## What I delegated

Chosen: The owner set the implementation constraints and delegated coding and test execution to Codex.

The owner asked to keep the original seed, separate SQL from service logic,
return typed errors at the service boundary and test with Nest’s
`TestingModule`. Codex implemented the changes, wrote the tests and prepared
these answers. The checks included lint, 13 unit tests and 6 end-to-end
tests. The latter compared the three README wallets with the API and raced
six transfers across both replicas. Only one could spend the available funds.
