# WAX FPV Arena Alpha 9.9

Local release candidate for `development/alpha-9.9`. See [release readiness](RELEASE-READINESS-9.9.md) and [hosting and rollback plan](MIGRATION-9.9.md).

```sh
npm ci
npm start
```

JSON remains the default. To use PostgreSQL, prepare the core tables with the reviewed import procedure, supply a TLS-verified `DATABASE_URL`, and set `FPV_STORAGE_BACKEND=postgres`. An incomplete or invalid database does not fall back to empty JSON. Only guest profiles, basic leaderboards, and persistent combat totals use PostgreSQL in this release; team race journals and other legacy files still need a durable filesystem.

```sh
npm test
npm run test:core
npm run test:all-integration
# Requires a disposable loopback PostgreSQL cluster with TLS and a trusted CA.
# Set FPV_TEST_DATABASE_URL for a role that can create/drop the test databases.
npm run test:postgres
```

A PostgreSQL revision conflict or uncertain write halts core mutations until reconciliation and a controlled restart; no automatic retries or fallback writes. A hard game-server restart records unfinished team races as interrupted, not resumed or awarded, when their journal survives.
