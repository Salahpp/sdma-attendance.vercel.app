create table if not exists public.web_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 endpoint text not null unique,
 p256dh text not null,
 auth text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.web_push_subscriptions enable row level security;
drop policy if exists "web_push_subscriptions_read_own" on public.web_push_subscriptions;
drop policy if exists "web_push_subscriptions_insert_own" on public.web_push_subscriptions;
drop policy if exists "web_push_subscriptions_delete_own" on public.web_push_subscriptions;
create policy "web_push_subscriptions_read_own" on public.web_push_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
create policy "web_push_subscriptions_insert_own" on public.web_push_subscriptions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "web_push_subscriptions_delete_own" on public.web_push_subscriptions for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.web_push_subscriptions from anon;
grant select,insert,delete on public.web_push_subscriptions to authenticated;
grant all on public.web_push_subscriptions to service_role;
