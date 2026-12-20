-- Perfil de cada pessoa: criado automaticamente pelo gatilho ao cadastrar o usuário.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  theme text not null default 'system' check (theme in ('system', 'dark', 'light')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: ler as próprias" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: alterar as próprias" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
