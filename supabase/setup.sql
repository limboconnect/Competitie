-- TPV competitie: database klaarzetten.
-- Plak dit hele bestand in Supabase bij SQL Editor en klik op Run. Nog een keer uitvoeren kan geen kwaad.

-- Wie mag erin? Alleen mailadressen uit deze lijst zien en wijzigen gegevens.
create table if not exists public.leiding (
  email text primary key check (email = lower(email))
);
alter table public.leiding enable row level security;
revoke all on public.leiding from anon, authenticated;

create or replace function public.is_leiding()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.leiding l
    where l.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_leiding() from public, anon;
grant execute on function public.is_leiding() to authenticated;

-- De naam die de anderen zien. Leeg = afgeleid van het mailadres. Iedereen past zijn eigen naam aan in de app.
alter table public.leiding add column if not exists naam text;
create or replace function public.wie_ben_ik()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(l.naam, ''), initcap((regexp_split_to_array(l.email, '[@._+-]'))[1]))
  from public.leiding l where l.email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
revoke all on function public.wie_ben_ik() from public, anon;
grant execute on function public.wie_ben_ik() to authenticated;
create or replace function public.zet_naam(p_naam text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  update public.leiding set naam = left(btrim(p_naam), 30) where email = lower(coalesce(auth.jwt() ->> 'email', ''));
  return public.wie_ben_ik();
end $$;
revoke all on function public.zet_naam(text) from public, anon;
grant execute on function public.zet_naam(text) to authenticated;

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

-- Alle gegevens: teams, speeldagen, kantinedienst, losse spelers en het Excel-document.
create table if not exists public.docs (
  path text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
-- Wie heeft dit onderdeel het laatst gewijzigd?
alter table public.docs add column if not exists door text;
alter table public.docs enable row level security;
revoke all on public.docs from anon;
grant select, insert, update, delete on public.docs to authenticated;

drop policy if exists "leiding leest" on public.docs;
drop policy if exists "leiding voegt toe" on public.docs;
drop policy if exists "leiding wijzigt" on public.docs;
drop policy if exists "leiding verwijdert" on public.docs;
create policy "leiding leest" on public.docs for select to authenticated using ((select public.is_leiding()));
create policy "leiding voegt toe" on public.docs for insert to authenticated with check ((select public.is_leiding()));
create policy "leiding wijzigt" on public.docs for update to authenticated using ((select public.is_leiding())) with check ((select public.is_leiding()));
create policy "leiding verwijdert" on public.docs for delete to authenticated using ((select public.is_leiding()));

create or replace function public.docs_tijd() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); new.door := public.wie_ben_ik(); return new; end $$;
drop trigger if exists docs_tijd on public.docs;
create trigger docs_tijd before insert or update on public.docs for each row execute function public.docs_tijd();

-- Wijzigt alleen de meegegeven velden, zodat twee mensen tegelijk verschillende velden kunnen aanpassen.
create or replace function public.doc_wijzig(p_path text, p_data jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  update public.docs set data = data || p_data where path = p_path;
  if not found then raise exception 'Niet gevonden of geen toegang'; end if;
end $$;
revoke all on function public.doc_wijzig(text, jsonb) from public, anon;
grant execute on function public.doc_wijzig(text, jsonb) to authenticated;

-- Het inschrijfformulier is openbaar en mag alleen de lijst met competitiesoorten van een seizoen lezen.
-- Teams, namen, mailadressen en alle andere gegevens blijven afgesloten.
create or replace function public.aanbod(p_seizoen text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select d.data -> 'a' from public.docs d
  where p_seizoen ~ '^(vj|zm|nj)[0-9]{2}$' and d.path = 'days/info-aanbod-' || p_seizoen;
$$;
revoke all on function public.aanbod(text) from public;
grant execute on function public.aanbod(text) to anon, authenticated;

-- Wie is er nu in de app? Alleen de leiding kan dit kanaal lezen. Er wordt niets bewaard.
drop policy if exists "leiding ziet wie er is" on realtime.messages;
drop policy if exists "leiding meldt zich" on realtime.messages;
create policy "leiding ziet wie er is" on realtime.messages for select to authenticated using ((select realtime.topic()) = 'aanwezig' and (select public.is_leiding()));
create policy "leiding meldt zich" on realtime.messages for insert to authenticated with check ((select realtime.topic()) = 'aanwezig' and (select public.is_leiding()));

-- Wijzigingen van een ander meteen op ieders scherm.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;
