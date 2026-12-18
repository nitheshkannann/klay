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
