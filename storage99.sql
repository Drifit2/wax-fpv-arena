BEGIN;
CREATE TABLE IF NOT EXISTS fpv_storage99 (
 name text PRIMARY KEY,
 payload bytea NOT NULL CHECK(octet_length(payload)<=67108864),
 revision bigint NOT NULL CHECK(revision>0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON fpv_storage99 FROM PUBLIC;
COMMIT;
