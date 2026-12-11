# WAX FPV Arena Alpha 9.9 | Release readiness

**December 11, 2026 • Local alpha: pass • Public cutover: hold**

The development candidate is suitable for a controlled local playtest. It is not a sign-off for production, a fully durable free hosting cutover, or a live WAX release.

## Completed

| Work | Outcome |
|---|---|
| Recovered dependencies | Reproducible installation from the lockfile. Added `pg` 8.23.1; updated `ws` to 8.23.2 and the wallet library's transitive Babel runtime to an advisory-free compatible version. `npm audit` returned zero advisories at the time checked. Offline wallet challenge sign/verify passed. |
| Integrated PostgreSQL | Running Node server uses real PostgreSQL for guest profiles, basic race leaderboards, and combat statistics; TLS certificate validation, strict bootstrap, serialized commits, and no fallback on a database error. JSON default remains compatible. |
| Repaired navigation | The real HTTP navigation suite initially failed on a missing tournament page. Restored 17 missing routed HTML pages byte-for-byte from the owner's older Alpha 9.9 archive; no existing HTML replaced. The rerun passed for all 49 pages and local links. |
| Prepared migration | Documented backup/import/export, rollback and zero-spend provider gates in [MIGRATION-9.9.md](MIGRATION-9.9.md). The core export/import was exercised against two disposable PostgreSQL databases and produced identical records. |

## Test evidence

Tests used Node 24.24.0, npm 11.21.3, and PostgreSQL 17.12 with trusted TLS on loopback. Synthetic guest identities and test-only wallet sessions were used. No external infrastructure or live data was written.

- `npm test` passed the 17 existing suite commands, including 51 inline browser scripts and DOM/controller regression coverage. Browser rendering in the runtime tests used a stub.
- `npm run test:core`: **25 passing tests** covering atomic JSON storage, checksums, revision conflicts, simulated lost commit response, local wallet signing and TLS configuration.
- `npm run test:all-integration`: **8 real local integration scripts passed** after dependency preflight. Covers actual HTTP/WebSocket transport, four-player matches and reconnects, race completion and persistence, club fixture, eight-player 4v4, eight-client relay, all 49 pages, controller pairing/disconnect neutralization, and cross-account isolation.
- `npm run test:postgres`: actual Node processes and WebSocket clients over real PostgreSQL; two-player team combat (four hits, kill, respawn and score), concurrent race finishes and duplicate/timing rejection, missing-schema fail-closed, revision conflict and 503 readiness, restart after conflict, and a database export/import round trip. The game process was killed with SIGKILL. Its new process recovered PostgreSQL state and recorded the unfinished 2v2 once as interrupted and ineligible, using the **same** filesystem for that team journal.

## Pending before any public cutover

- Obtain verified, consistent and private source backups for each existing FPV service. Actual hosted records and disk retention remain unverified. Verify player-data counts, entitlement configuration and rollback on the proposed host.
- Team race journals, team history, clubs, tournaments, ranked/season and other legacy state are still JSON. They need durable disk or a separately tested migration. Free Render disk is ephemeral; PostgreSQL core alone cannot preserve them. The plan provides an existing-hardware route if eligible, and a core-only disposable cloud pilot if its costs and workspace effects can be ruled out.
- Rehearse target-host TLS, WebSockets, quota/cold start, physical device performance, multi-user load, and read-only wallet/NFT eligibility. Local test identities do not verify live wallet ownership, production rendering or mobile hardware. Basic race results are intentionally unverified; these tests do not certify anti-cheat or prize readiness.
- Release actions remain out of scope without approval: merge, deploy, run GitHub workflows, provision, suspend, or initiate chain transactions. Preserve existing versions and services.

## Provenance

Started from `f886415b3b93a4bbff50be7bc149ed0f4fff309a` on `development/alpha-9.9`. Runtime candidate ZIP SHA-256: `3c40431b3886857ff21fe1b15f9223d2248e842cce1118a6ee06755c528ebead`. Owner Alpha 9.9 source archive SHA-256: `8ceef84a22101ab09ca9c8943ffa980e6ffd70848569255af4db4d33181e81a8`.
