begin;
create table if not exists public.workout_journals (
  owner_email text primary key check (owner_email = lower(owner_email)),
  revision integer not null default 0 check (revision >= 0),
  document jsonb not null default '{"active":null,"history":[]}'::jsonb
    check (jsonb_typeof(document->'history') = 'array' and document ? 'active'),
  last_write uuid
);
alter table public.workout_journals enable row level security;
revoke all on public.workout_journals from anon, authenticated, public;
grant select on public.workout_journals to authenticated;
grant update (document, revision, last_write) on public.workout_journals to authenticated;
drop policy if exists read_own on public.workout_journals;
create policy read_own on public.workout_journals for select to authenticated
  using (owner_email = lower(auth.jwt()->>'email'));
drop policy if exists edit_own on public.workout_journals;
create policy edit_own on public.workout_journals for update to authenticated
  using (owner_email = lower(auth.jwt()->>'email'))
  with check (owner_email = lower(auth.jwt()->>'email'));
commit;
