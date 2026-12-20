-- Neste projeto o Supabase não concede privilégios automaticamente às tabelas novas.
-- A RLS continua decidindo quais linhas cada pessoa enxerga.
grant select, update on public.profiles to authenticated;
