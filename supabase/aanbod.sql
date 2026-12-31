-- Het inschrijfformulier is openbaar en mag alleen de lijst met competitiesoorten van een seizoen lezen.
-- Teams, namen, mailadressen en alle andere gegevens blijven afgesloten.
create or replace function public.aanbod(p_seizoen text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select d.data -> 'a' from public.docs d
  where p_seizoen ~ '^(vj|zm|nj)[0-9]{2}$' and d.path = 'days/info-aanbod-' || p_seizoen;
$$;
revoke all on function public.aanbod(text) from public;
grant execute on function public.aanbod(text) to anon, authenticated;
