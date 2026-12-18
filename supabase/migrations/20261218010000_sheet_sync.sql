-- Tracks whether an application has been copied to the office Google Sheet.
alter table public.applications add column sheet_synced_at timestamptz;
