-- One row per summarized article.
create table public.summaries (
  id bigint generated always as identity primary key,
  url text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- Row Level Security: block everything by default, then allow only what we need.
alter table public.summaries enable row level security;

-- Anyone may read the list.
create policy "Anyone can read summaries"
  on public.summaries
  for select
  to anon, authenticated
  using (true);

-- No insert/update/delete policies: only the server, using the secret key
-- (service_role, which bypasses RLS), can add rows.

-- Newest-first listing.
create index summaries_created_at_idx on public.summaries (created_at desc);
