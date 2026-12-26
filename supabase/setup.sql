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

-- Alle gegevens: teams, speeldagen, kantinedienst, losse spelers en het Excel-document.
create table if not exists public.docs (
  path text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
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
begin new.updated_at := now(); return new; end $$;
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

-- Wijzigingen van een ander meteen op ieders scherm.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;
