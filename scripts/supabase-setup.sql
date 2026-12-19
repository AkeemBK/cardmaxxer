-- Cardmaxxer account tables. Run this once in the Supabase SQL editor.
-- No keys or passwords belong in this file.
-- The website still decides who may read or write, in apps/web/src/lib/access-rules.ts.
-- These database rules are a second lock, so the public key cannot read someone else's rows.

create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique not null references auth.users (id) on delete cascade,
  email text unique not null,
  first_name text not null,
  last_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.wallets (
  user_id uuid primary key references public.users (id) on delete cascade,
  card_ids text[] not null default '{}'
);

create table if not exists public.point_balances (
  user_id uuid not null references public.users (id) on delete cascade,
  program_id text not null,
  balance integer not null check (balance >= 0 and balance <= 999999999),
  primary key (user_id, program_id)
);

create table if not exists public.point_values (
  user_id uuid not null references public.users (id) on delete cascade,
  program_id text not null,
  pence numeric(4, 2) not null check (pence >= 0.01 and pence <= 10),
  primary key (user_id, program_id)
);

create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  card_id text not null,
  merchant_id text not null,
  percent numeric(6, 2) not null,
  kind text not null default 'cashback' check (kind in ('cashback', 'points')),
  expires_on date,
  updated_at timestamptz not null default now()
);

create index if not exists promos_user_id_idx on public.promos (user_id);

create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.users where auth_id = auth.uid()
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (auth_id, email, first_name, last_name)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'first_name'), ''), 'Unknown'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'last_name'), ''), 'Unknown')
  )
  on conflict (auth_id) do update
    set email = excluded.email,
        first_name = excluded.first_name,
        last_name = excluded.last_name;
  insert into public.wallets (user_id)
  select id from public.users where auth_id = new.id
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.users enable row level security;
alter table public.wallets enable row level security;
alter table public.point_balances enable row level security;
alter table public.point_values enable row level security;
alter table public.promos enable row level security;

drop policy if exists users_own_row on public.users;
create policy users_own_row on public.users
  for all
  using (auth_id = auth.uid())
  with check (auth_id = auth.uid());

drop policy if exists wallets_own_row on public.wallets;
create policy wallets_own_row on public.wallets
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

drop policy if exists point_balances_own_row on public.point_balances;
create policy point_balances_own_row on public.point_balances
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

drop policy if exists point_values_own_row on public.point_values;
create policy point_values_own_row on public.point_values
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

drop policy if exists promos_own_row on public.promos;
create policy promos_own_row on public.promos
  for all
  using (user_id = public.current_app_user_id())
  with check (user_id = public.current_app_user_id());

grant usage on schema public to authenticated;
grant execute on function public.current_app_user_id() to authenticated;
grant select, insert, update, delete on public.users, public.wallets, public.point_balances, public.point_values, public.promos to authenticated;
