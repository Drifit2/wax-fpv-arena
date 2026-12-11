# Alpha 9.9 persistence integration

- JSON is the default; PostgreSQL is explicit opt-in. Core records are hydrated and validated before the HTTP listener opens. No automatic migration or empty PostgreSQL fallback.
- Core writes are serialized. Race finishes, lethal combat outcomes and guest-account creation acknowledge new state after persistence. PostgreSQL uses compare-and-swap with monotonically increasing revisions and a transaction. Conflicts or ambiguous commit outcomes stop the writer; reconcile before restarting. Never replay an ambiguous write automatically.
- Team restart journal handling retains existing interrupted-not-awarded semantics, avoids reclassifying recorded results and runs only after core startup succeeds. The team journal, team history, seasonal records and other legacy stores are still JSON; they are not covered by the PostgreSQL transaction.
- `npm run storage:core` accepts `seed-empty`, `import-json VERIFIED_DIRECTORY`, or `export-json NEW_PRIVATE_DIRECTORY`; inspect [migration and rollback gates](MIGRATION-9.9.md). Wallet/NFT entitlement rules are unchanged.
- The new [release report](RELEASE-READINESS-9.9.md) distinguishes live local protocol tests from simulated or unverified checks.
