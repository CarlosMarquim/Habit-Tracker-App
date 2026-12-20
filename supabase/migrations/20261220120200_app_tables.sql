-- Tabelas do app. Toda tabela tem user_id (dono), RLS e as quatro políticas.
-- Referências entre tabelas usam chave estrangeira composta (x_id, user_id),
-- para ninguém apontar para um registro de outra pessoa.

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  icon text not null,
  color text not null,
  target_text text,
  position int not null,
  periods jsonb not null default '[]',
  created_at timestamptz not null default now(),
  check (jsonb_typeof(periods) = 'array'),
  unique (id, user_id)
);

create table public.habit_logs (
  habit_id uuid not null,
  date date not null,
  done boolean not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (habit_id, date),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create table public.block_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  color text not null,
  unique (id, user_id)
);

create table public.base_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_time text check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  type_id uuid not null,
  detail text,
  check (start_time < end_time),
  foreign key (type_id, user_id) references public.block_types (id, user_id) on delete restrict
);

create table public.weeks (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  primary key (user_id, week_start)
);

create table public.week_blocks (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  week_start date not null,
  date date not null,
  start_time text check (start_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  end_time text check (end_time ~ '^([01]\d|2[0-3]):[0-5]\d$'),
  type_id uuid not null,
  detail text,
  done boolean not null default false,
  actual_minutes int check (actual_minutes is null or actual_minutes >= 0),
  origin text not null check (origin in ('base', 'adhoc')),
  check (date between week_start and week_start + 6),
  check (start_time < end_time),
  foreign key (user_id, week_start) references public.weeks (user_id, week_start) on delete cascade,
  foreign key (type_id, user_id) references public.block_types (id, user_id) on delete restrict
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  layer text not null check (layer in ('year', 'month', 'week')),
  period text not null,
  title text not null,
  kind text not null check (kind in ('check', 'number')),
  target numeric,
  unit text,
  manual_progress numeric not null default 0,
  done boolean not null default false,
  parent_id uuid,
  auto_mode text check (auto_mode in ('hours', 'times')),
  check (
    case layer
      when 'year' then period ~ '^\d{4}$'
      when 'month' then period ~ '^\d{4}-(0[1-9]|1[0-2])$'
      else period ~ '^\d{4}-\d{2}-\d{2}$' and extract(isodow from period::date) = 1
    end
  ),
  check (auto_mode is null or (layer = 'week' and kind = 'number')),
  unique (id, user_id),
  foreign key (parent_id, user_id) references public.goals (id, user_id) on delete set null (parent_id)
);

create table public.goal_block_types (
  goal_id uuid not null,
  type_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  primary key (goal_id, type_id),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade,
  foreign key (type_id, user_id) references public.block_types (id, user_id) on delete restrict
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  due date,
  created_at timestamptz not null default now(),
  completed_on date
);

-- RLS: cada pessoa só enxerga e altera as próprias linhas (4 políticas por tabela).
do $$
declare
  t text;
begin
  foreach t in array array[
    'habits', 'habit_logs', 'block_types', 'base_blocks', 'weeks',
    'week_blocks', 'goals', 'goal_block_types', 'tasks'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t || ': ler as próprias', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      t || ': criar as próprias', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || ': alterar as próprias', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      t || ': apagar as próprias', t);
    -- O Supabase não concede privilégios automaticamente neste projeto.
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;

-- Troca, numa transação só, os tipos de bloco ligados a uma meta.
create function public.set_goal_block_types(p_goal_id uuid, p_type_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.goal_block_types
  where goal_id = p_goal_id
    and not (type_id = any (coalesce(p_type_ids, '{}')));

  insert into public.goal_block_types (goal_id, type_id)
  select p_goal_id, t from unnest(coalesce(p_type_ids, '{}')) as t
  on conflict do nothing;
end;
$$;

revoke execute on function public.set_goal_block_types(uuid, uuid[]) from public, anon;
grant execute on function public.set_goal_block_types(uuid, uuid[]) to authenticated;
