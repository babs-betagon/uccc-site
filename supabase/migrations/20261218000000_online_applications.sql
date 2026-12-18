-- UCCC online applications: title registration and membership.
-- Access model: the public website never reads or writes these tables or the bucket directly.
-- All writes go through the `applications` Edge Function (service role), which validates input.
-- RLS is enabled with no policies for anon/authenticated, so the Data API exposes nothing.

create table public.application_fees (
  kind text primary key,
  label text not null,
  amount_paise integer check (amount_paise is null or amount_paise > 0), -- null = fee confirmed by the office, no online payment
  updated_at timestamptz not null default now()
);

insert into public.application_fees (kind, label, amount_paise) values
  ('uccc_title',      'Title registration (U.C.C.C.)',        300000),  -- ₹3,000 per the printed form
  ('ofpa_title',      'Title registration — Odia (O.F.P.A.)',  null),
  ('ofpa_membership', 'Producer membership (O.F.P.A.)',        null),
  ('ofds_membership', 'Distributor membership (O.F.D.S.)',     null);

create sequence public.application_ref_seq;

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  kind text not null references public.application_fees(kind),
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'withdrawn')),
  applicant_name text not null check (char_length(applicant_name) between 2 and 200),
  email text not null check (char_length(email) <= 254),
  phone text not null check (char_length(phone) <= 30),
  data jsonb not null check (pg_column_size(data) < 64000),
  files jsonb not null default '[]'::jsonb,       -- [{field, path, name, type, size}]
  access_token_hash text not null,                -- sha256 of the token the applicant's browser holds
  fee_paise integer,
  payment_status text not null default 'not_required'
    check (payment_status in ('not_required', 'pending', 'paid', 'failed', 'refunded')),
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  paid_at timestamptz,
  office_notes text,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index applications_kind_status_idx on public.applications (kind, status, created_at desc);
create index applications_created_idx on public.applications (created_at desc);

alter table public.applications enable row level security;
alter table public.application_fees enable row level security;
revoke all on public.applications, public.application_fees from anon, authenticated;
revoke all on sequence public.application_ref_seq from anon, authenticated;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger applications_touch before update on public.applications
for each row execute function public.touch_updated_at();

-- Human-friendly reference, e.g. UCCC-TR-26-00042. Called only by the Edge Function (service role).
create or replace function public.next_application_ref(p_kind text) returns text
language sql set search_path = '' as $$
  select 'UCCC-' ||
    case p_kind when 'uccc_title' then 'TR' when 'ofpa_title' then 'PT'
                when 'ofpa_membership' then 'PM' when 'ofds_membership' then 'DM' else 'XX' end
    || '-' || to_char(now() at time zone 'Asia/Kolkata', 'YY')
    || '-' || lpad(nextval('public.application_ref_seq')::text, 5, '0');
$$;
revoke execute on function public.next_application_ref(text) from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.next_application_ref(text) to service_role;
grant usage on sequence public.application_ref_seq to service_role;

-- Private bucket for supporting documents. No storage policies: uploads happen only through
-- short-lived signed upload URLs issued by the Edge Function; only the office (service role / dashboard) can read.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('application-files', 'application-files', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
