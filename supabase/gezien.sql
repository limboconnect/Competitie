-- Laatst gezien: per persoon bewaart de database alleen de laatste keer dat die de app gebruikte.
-- Iedereen van de leiding ziet de lijst. Je kunt alleen je eigen tijd bijwerken, en die zet de database zelf.
alter table public.leiding add column if not exists gezien timestamptz;
create or replace function public.laatst_gezien()
returns table (wie text, moment timestamptz, ik boolean)
language plpgsql security definer set search_path = '' as $$
declare mij text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  update public.leiding l set gezien = now() where l.email = mij;
  if not found then return; end if;
  return query
    select coalesce(nullif(l.naam, ''), initcap((regexp_split_to_array(l.email, '[@._+-]'))[1])), l.gezien, l.email = mij
    from public.leiding l;
end $$;
revoke all on function public.laatst_gezien() from public, anon;
grant execute on function public.laatst_gezien() to authenticated;
