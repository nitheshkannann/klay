/**
 * Forward-only database changes, applied in order and once each (see migrate.ts). Never edit one that has been released:
 * add a new one at the end. Kept in code so they travel with the API wherever it is packaged.
 */
export const migrations: { name: string; sql: string }[] = [
  {
    name: '001_init.sql',
    sql: `
CREATE TABLE inquiries (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  company    TEXT NOT NULL DEFAULT '',
  service    TEXT NOT NULL,
  message    TEXT NOT NULL,
  links      JSONB NOT NULL DEFAULT '[]'::jsonb,
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','replied','closed','spam')),
  notes      TEXT NOT NULL DEFAULT '',
  ip         TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX inquiries_status_id_idx ON inquiries (status, id DESC);
CREATE INDEX inquiries_id_desc_idx   ON inquiries (id DESC);
CREATE INDEX inquiries_ip_created_idx ON inquiries (ip, created_at DESC); -- stateless rate limiting

CREATE TABLE inquiry_files (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  inquiry_id BIGINT NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  orig_name  TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  size       BIGINT NOT NULL,
  mime       TEXT NOT NULL DEFAULT ''
);
CREATE INDEX inquiry_files_inquiry_idx ON inquiry_files (inquiry_id);
`,
  },
  {
    name: '002_notifications.sql',
    sql: `
-- Outbox columns: an inquiry is "pending notification" until notified_at is set.
ALTER TABLE inquiries
  ADD COLUMN notified_at     TIMESTAMPTZ,
  ADD COLUMN notify_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN notify_error    TEXT NOT NULL DEFAULT '';
-- Inquiries that existed before alerts were enabled must not trigger a flood of emails.
UPDATE inquiries SET notified_at = now();
CREATE INDEX inquiries_pending_notify_idx ON inquiries (id) WHERE notified_at IS NULL;
`,
  },
  {
    name: '003_file_blobs.sql',
    sql: `
-- Attachments kept in PostgreSQL itself (STORAGE_DRIVER=db), so no separate file storage is needed.
CREATE TABLE file_blobs (
  key        TEXT PRIMARY KEY,
  data       BYTEA NOT NULL,
  mime       TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE file_blobs ALTER COLUMN data SET STORAGE EXTERNAL; -- photos and PDFs are already compressed
`,
  },
]
