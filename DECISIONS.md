# Wallet design decisions

## Money type

PostgreSQL stores `amount` as `NUMERIC(18,2)`. The original seed has two decimal places. Its upgrade converts once at that precision. GraphQL uses decimal strings and the database compares the available balance with the requested amount at decimal precision. The two credits of `0.10` and `0.20` on account 101 add up to exactly `"0.30"`. Binary floating-point addition can instead yield `0.30000000000000004`. The amount scale covers all three currencies in the supplied ledger.

## Primary keys and seed data

The original migrations and all 70 transaction IDs are preserved. PostgreSQL sequences do not advance when the seed supplies explicit IDs. The wallet migration sets each sequence to the maximum seeded ID. The first new transaction on a fresh database is 71. A separate nullable unique `request_id` identifies client retries and leaves historical rows intact.

## Balance and available

A completed transfer debits the source and credits the destination. A missing source represents a deposit and a missing destination represents a withdrawal. The history shows the signed amount for each account, including attempted and held operations. Only completed movements change the booked balance.

Available funds equal the booked balance less open outgoing authorizations. A completed or failed direct child closes its parent hold. We treat a partial capture as final and release the unused portion. For example, transaction 24 settles 64.50 of hold 23 for 80.00. Hold 25 closes with failed transaction 26. Hold 22 remains open for 300.00. Account 101 therefore has 5,723.68 USD booked and 5,423.68 USD available. Incoming holds do not increase spending power. A completed refund linked to a completed payment remains a separate movement.

## Monthly stats

A row represents one UTC calendar month and one currency. Accounts in the same currency contribute to the same row. The currency field can be selected alongside the four requested fields. A completed movement with an external counterparty contributes once to the count and to either gross income or gross expense according to its direction. Refunds and chargebacks count in their own posting months. Bob's transactions 52 and 53 therefore produce both 400.00 USD income and 400.00 USD expense in April. Transfers between a user's own accounts change both account balances and are excluded from that user's external cash flows. A month without external completed movements has no report row.

## Mutations and concurrency

Each mutation runs in a single PostgreSQL transaction. A transaction-scoped advisory lock on the request key serializes retries. An identical committed request returns its receipt. A changed payload with the same key returns a conflict. Different keys with a hash collision merely wait for each other because the lookup uses the full key.

A new operation locks participating account rows by ascending ID. After the locks are acquired, a separate statement at `READ COMMITTED` reads the sender's available funds and sees the previous writer's commit. One insert records both sides of a transfer. A rejected withdrawal or transfer leaves the ledger and the request key untouched. These guarantees apply across connections and replicas. All writers of new money movements must follow the same locking protocol.

## Nested data in GraphQL

`Query.user` matches names exactly and case-sensitively. A missing user returns null, and an ambiguous exact name produces a conflict. The resolver inspects the selection set, including fragments, aliases and directives. A full wallet needs four reads per user: identity, balances for all accounts, recent history for all accounts, and monthly aggregates. Omitting transactions removes the history read. A name-only query needs one read. Each wallet uses a repeatable-read snapshot.

The ledger view emits one signed entry for each participating account. PostgreSQL groups balances and monthly totals over the entire journal. An indexed, per-account history query orders entries by timestamp and then numeric ID, with a limit of 100 per account. The cost of the aggregates grows with the ledger. A measured read bottleneck would justify transactionally maintained summaries.

## Database initialization

Compose creates persistent credentials, starts PostgreSQL, runs one migration job, then starts the two replicas. Prisma tracks applied migrations. Repeated starts preserve the ledger. Both original SQL migration files from main remain byte-for-byte identical. The additional migration supplies exact amounts, sequence alignment, retry keys, indexes, the ledger view and foreign keys with default actions. The app role can read wallet data, insert transactions, use their sequence and lock accounts. The migration role owns the schema.

## Dockerfile

The toolchain installs the checked-in dependency lock and generates Prisma Client. The build compiles NestJS and the migration image retains the Prisma CLI. The runtime starts as the non-root Node user with the compiled application and production dependencies. Database readiness is checked through each app's HTTP endpoint. Nginx discovers the replicas through Docker DNS. Authentication, a request body limit, a GraphQL selection limit and an ingress rate limit bound access to the private service.

On the arm64 acceptance host, Docker reported an uncompressed runtime image size of 616 MB. One replica passed its first database-backed HTTP probe 5.4 seconds after container start with PostgreSQL already ready. This measurement excludes the image build and database initialization.

## Template conventions

The implementation keeps the template's NestJS modules, code-first GraphQL, Prisma, PostgreSQL, Nginx, ESM imports, lockfile and seed migrations. Money, concurrency, deployment and loading rules follow the invariants above. The wallet shares one database and has a single atomic write path, so additional network services and process-local balance caches would complicate consistency. Prisma Client is generated during the build from the locked version. Jest runs the TypeScript tests. Nest TestingModule isolates the service and HTTP boundaries, and the integration suite starts an isolated copy of the complete deployment.

## Implementation and verification

Codex implemented the wallet and prepared this technical rationale. The acceptance suite exercises the public GraphQL endpoint through Nginx, compares the full three-user response with README, checks selected totals independently and races real writes against PostgreSQL. It verifies both replica IDs, replayed deposits, conflicting requests, transfers and withdrawals. The service credential represents a trusted operator across wallets. Consumer identity, TLS termination, backups and recovery operations belong to the hosting deployment.
