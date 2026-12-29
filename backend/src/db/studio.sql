-- Apply using the same database owner as the private Express backend.
BEGIN;
CREATE TABLE IF NOT EXISTS studio_records (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  interview_id TEXT UNIQUE REFERENCES interviews(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_records_job_idx ON studio_records(job_id);
ALTER TABLE studio_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON studio_records FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON studio_records FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON studio_records FROM authenticated;
  END IF;
END $$;
COMMIT;
