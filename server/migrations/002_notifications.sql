-- Outbox columns: an inquiry is "pending notification" until notified_at is set.
ALTER TABLE inquiries
  ADD COLUMN notified_at     TIMESTAMPTZ,
  ADD COLUMN notify_attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN notify_error    TEXT NOT NULL DEFAULT '';
-- Inquiries that existed before alerts were enabled must not trigger a flood of emails.
UPDATE inquiries SET notified_at = now();
CREATE INDEX inquiries_pending_notify_idx ON inquiries (id) WHERE notified_at IS NULL;
