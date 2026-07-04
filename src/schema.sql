-- schema.sql — Reference audit-log shape for the resolver.
-- One row per resolution outcome. The deciding margin on destructive outcomes is
-- what makes the safety behavior externally verifiable after the fact.
-- SPDX-License-Identifier: AGPL-3.0-or-later

CREATE TABLE IF NOT EXISTS resolution_audit (
  id           TEXT PRIMARY KEY,              -- unique per resolution
  at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  persona      TEXT NOT NULL DEFAULT '',      -- acting principal scope
  op           TEXT NOT NULL,                 -- rename | delete | move | search | info | list
  query        TEXT NOT NULL,                 -- the natural-language reference
  outcome      TEXT NOT NULL,                 -- executed | abstain | none | read | unsupported | error
  margin       DOUBLE PRECISION,              -- deciding top-2 gap (destructive ops)
  target_id    TEXT,                          -- chosen candidate (executed)
  target_loc   TEXT,                          -- store location of the target
  options_json JSONB,                         -- offered candidates (abstain)
  detail       TEXT,                          -- error / diagnostic text
  CONSTRAINT resolution_audit_outcome_ck
    CHECK (outcome IN ('executed','abstain','none','read','unsupported','error'))
);

-- Query the abstention rate and near-threshold executions for tuning tau.
CREATE INDEX IF NOT EXISTS resolution_audit_outcome_at_idx ON resolution_audit (outcome, at DESC);
CREATE INDEX IF NOT EXISTS resolution_audit_op_idx ON resolution_audit (op);

-- Example: destructive executions whose margin sat just above the gate (tuning signal).
-- SELECT id, op, query, margin FROM resolution_audit
--   WHERE outcome = 'executed' AND margin IS NOT NULL
--   ORDER BY margin ASC LIMIT 50;

-- Example: abstention clusters that may indicate a catalog naming collision.
-- SELECT query, count(*) FROM resolution_audit
--   WHERE outcome = 'abstain' GROUP BY query ORDER BY count(*) DESC;
