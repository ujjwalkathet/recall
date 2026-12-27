-- Run once in a NEW dedicated project after creating your one confirmed user.
begin;
create table public.recall_state (
  owner_id uuid primary key references auth.users(id) on delete restrict,
  revision uuid not null default gen_random_uuid(),
  payload jsonb check (payload is null or jsonb_typeof(payload) = 'object')
);
alter table public.recall_state enable row level security;
revoke all on public.recall_state from public, anon, authenticated;
grant select, update(payload,revision) on public.recall_state to authenticated;
create policy read_own on public.recall_state for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy change_own on public.recall_state for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
-- Replace the placeholder with the UID from Authentication > Users.
insert into public.recall_state(owner_id) values ('YOUR_USER_UUID');
commit;
