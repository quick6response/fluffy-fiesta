# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: `NUMERIC(18,2)` in PostgreSQL and decimal strings in GraphQL (`prisma/schema.prisma`, `src/wallet/api/dto/wallet.dto.ts`).

<!-- OWNER: which type you store and return amounts as, and why; what the
README output would look like with the other option -->


## Primary keys and seed data

Chosen: `SERIAL` ids with sequences reset to the highest seeded ids (`prisma/migrations/20261210000000_wallet/migration.sql`).

<!-- OWNER: what happens on the first insert after the seed, and how you
handled it -->


## Balance and available

Chosen: Completed entries for balance, less open outgoing holds for available funds (`src/wallet/persistence/wallet.queries.ts`).

<!-- OWNER: which transactions count towards balance and towards available
(statuses, holds, parent_id), with an example from the data -->


## Monthly stats

Chosen: External cash flows by UTC month and currency (`src/wallet/persistence/wallet.queries.ts`).

<!-- OWNER: how months are cut (time zone), what counts as income and
expense (own-account transfers, refunds, chargebacks), and what you do about
accounts in different currencies -->


## Mutations and concurrency

Chosen: One transaction per request with a lock on the request id and row locks in account id order (`src/wallet/persistence/wallet.queries.ts`).

<!-- OWNER: what stops two concurrent withdrawals or transfers from
overdrawing an account when the app runs in two replicas -->


## Nested data in GraphQL

Chosen: Load only the requested sections in one repeatable-read transaction (`src/wallet/persistence/wallet.repository.ts`).

<!-- OWNER: how user -> accounts -> transactions / monthlyStats are loaded,
and what queries hit the database for the README query (without
transactions) -->


## Database initialization

Chosen: One migration job before both replicas start (`docker-compose.yml`).

<!-- OWNER: how and where migrations run, what happens when two replicas
start at the same time, and how you would make them run exactly once -->


## Dockerfile

Chosen: Multi-stage build with compiled code and production dependencies in the runtime image (`Dockerfile`).

<!-- OWNER: what ends up in the final image and why; its size and start
time -->


## Template conventions

Chosen: One NestJS application with two replicas and a shared PostgreSQL database (`docker-compose.yml`).

<!-- OWNER: which conventions from .claude/skills you kept, changed or
removed, and why -->


## What I delegated

Chosen: _not decided yet_

<!-- OWNER: what you wrote or decided yourself, what you delegated to a
tool, and how you checked the result -->
