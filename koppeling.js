// Verbindt de app met Supabase: inloggen, gegevens lezen en opslaan, en Excel-bestanden bewaren op het toestel.
// © 2026 Ilja Lemmens
{
const VERSIE = '1.23.1', RECHT = `© 2026 Ilja Lemmens, versie ${VERSIE}`;
// Testversie: zet TEST op false zodra de app leidend wordt. Haal dan ook het blok TEST uit handleiding.html.
const TEST = true;
window.TPV_TEST = TEST;
const cfg = window.TPV_CONFIG || {}, el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
const sb = cfg.url && cfg.key ? supabase.createClient(cfg.url, cfg.key) : null;

const poort = el(`<div id="poort"><form><img src="logo.png" alt=""><h1>TPV competitieleiding</h1>${TEST ? '<p class="test"><b>Testversie.</b> Het Excel-bestand is leidend.</p>' : ''}
<div id="velden"><label for="p-mail">Mailadres</label><input id="p-mail" type="email" autocomplete="username" autocapitalize="off" required>
<label for="p-ww">Wachtwoord</label><input id="p-ww" type="password" autocomplete="current-password" required>
<button class="pri" type="submit">Inloggen</button></div><p id="p-melding" role="alert"></p><p><a href="handleiding.html">Handleiding</a></p><p class="recht">${RECHT}</p></form></div>`);
const melding = (t) => { poort.querySelector('#p-melding').textContent = t; };
document.addEventListener('DOMContentLoaded', () => { if (!open) document.body.append(poort); });
let open = false;

// Wacht tot iemand met toegang is ingelogd.
const toegang = (async () => {
  if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
  if (!sb) { poort.querySelector('#velden').hidden = true; melding('De app is nog niet gekoppeld. Vul config.js in met de gegevens van Supabase.'); return new Promise(() => {}); }
  const { data } = await sb.auth.getSession();
  let sessie = data.session;
  for (;;) {
    if (!sessie) {
      sessie = await new Promise((klaar) => {
        const f = poort.querySelector('form'), knop = f.querySelector('button');
        f.onsubmit = async (e) => {
          e.preventDefault(); knop.disabled = true; melding('');
          const { data, error } = await sb.auth.signInWithPassword({ email: f.querySelector('#p-mail').value.trim(), password: f.querySelector('#p-ww').value });
          knop.disabled = false;
          if (error) melding(error.status === 400 ? 'Mailadres of wachtwoord klopt niet.' : 'Inloggen lukt nu niet. Controleer je verbinding en probeer het opnieuw.');
          else klaar(data.session);
        };
      });
    }
    const { data: mag, error } = await sb.rpc('is_leiding');
    if (error) { melding('De database reageert niet. Controleer je verbinding en open de app opnieuw.'); return new Promise(() => {}); }
    if (mag) break;
    await sb.auth.signOut({ scope: 'local' }); sessie = null; melding('Dit mailadres heeft geen toegang. Vraag de beheerder om je toe te voegen.');
  }
  open = true; poort.remove();
  sb.auth.onAuthStateChange((g) => { if (g === 'SIGNED_OUT') location.reload(); });
  account(sessie.user.email);
  return true;
})();

function account(mail) {
  const v = el('<footer id="account"><span></span><a href="handleiding.html">Handleiding</a><button type="button" id="a-bu">Back-up en beheer</button><button type="button" id="a-ww">Wachtwoord wijzigen</button><button type="button" id="a-uit">Uitloggen</button><p class="recht">' + RECHT + '</p></footer>');
  v.querySelector('span').textContent = mail;
  v.querySelector('#a-uit').onclick = () => sb.auth.signOut({ scope: 'local' });
  v.querySelector('#a-bu').onclick = beheer;
  v.querySelector('#a-ww').onclick = () => {
    const d = el(`<dialog id="wwdlg"><div class="sh"><h2 style="margin:0">Wachtwoord wijzigen</h2><button type="button">Sluiten</button></div><form class="sb"><label for="w-1">Nieuw wachtwoord</label><input id="w-1" type="password" autocomplete="new-password" minlength="10" required><label for="w-2">Nog een keer</label><input id="w-2" type="password" autocomplete="new-password" minlength="10" required><p class="mut">Minimaal 10 tekens.</p><button class="pri" type="submit">Opslaan</button><p role="status"></p></form></dialog>`);
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('.sh button').onclick = () => d.close();
    d.querySelector('form').onsubmit = async (e) => {
      e.preventDefault(); const [a, b] = d.querySelectorAll('input'), s = d.querySelector('[role=status]');
      if (a.value !== b.value) { s.textContent = 'De twee wachtwoorden zijn niet gelijk.'; return; }
      const { error } = await sb.auth.updateUser({ password: a.value });
      s.textContent = error ? 'Dat lukte niet. Log uit, log opnieuw in en probeer het nog eens.' : 'Je wachtwoord is gewijzigd.'; if (!error) { a.value = b.value = ''; }
    };
  };
  document.querySelector('main').after(v);
}

// Gegevens: alles staat in de tabel docs, met een pad zoals teams/padel-01.
const cache = new Map(), luister = [];
let geladen = null;
const deel = (p) => p.slice(0, p.indexOf('/'));
const snap = (n) => ({ docs: [...cache].filter(([p]) => deel(p) === n).map(([p, d]) => ({ id: p.slice(n.length + 1), exists: true, data: () => structuredClone(d) })) });
const meld = (n) => luister.forEach((l) => { if (!n || l.n === n) l.f(snap(l.n)); });
const goed = ({ data, error }) => { if (error) throw error; return data; };
async function laad() {
  const rijen = [];
  for (let i = 0; ; i += 1000) {
    const d = goed(await sb.from('docs').select('path,data').not('path', 'like', 'files/%').order('path').range(i, i + 999));
    rijen.push(...d); if (d.length < 1000) break;
  }
  cache.clear(); for (const r of rijen) cache.set(r.path, r.data);
}
function volg() {
  let eerder = false;
  sb.channel('docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, (w) => {
    const p = (w.new && w.new.path) || (w.old && w.old.path); if (!p || p.startsWith('files/')) return;
    if (w.eventType === 'DELETE') cache.delete(p); else cache.set(p, w.new.data);
    meld(deel(p));
  }).subscribe((s) => { if (s === 'SUBSCRIBED') { if (eerder) ververs(); eerder = true; } });
  // Een telefoon verbreekt de verbinding op de achtergrond: bij terugkomen alles opnieuw ophalen.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ververs(); });
}
const ververs = () => laad().then(() => meld()).catch((e) => console.error(e));
const db = {
  collection: (n) => ({
    onSnapshot(f, fout) {
      const l = { n, f }; luister.push(l);
      geladen ??= laad().then(volg);
      geladen.then(() => f(snap(n)), (e) => fout && fout(e));
      return () => luister.splice(luister.indexOf(l), 1);
    }
  }),
  doc: (p) => ({
    async get() { const d = goed(await sb.from('docs').select('data').eq('path', p).maybeSingle()); return { exists: !!d, data: () => d && d.data }; },
    async set(d) { goed(await sb.from('docs').upsert({ path: p, data: d })); if (!p.startsWith('files/')) { cache.set(p, structuredClone(d)); meld(deel(p)); } },
    async update(d) { goed(await sb.rpc('doc_wijzig', { p_path: p, p_data: d })); cache.set(p, { ...cache.get(p), ...structuredClone(d) }); meld(deel(p)); },
    async delete() { goed(await sb.from('docs').delete().eq('path', p)); if (cache.delete(p)) meld(deel(p)); }
  })
};
const downloads = {
  async save({ filename, data }) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return { status: 'saved' };
  }
};

// Back-up, terugzetten en leegmaken. Voor elke grote wijziging wordt eerst een back-up gedownload.
const SZ = { vj27: 'Voorjaar 2027', zm27: 'Zomer 2027', nj27: 'Najaar 2027' };
const seizoenVan = (p, d) => (deel(p) === 'days' ? '' : d.season || 'vj27');
const klok = (d) => new Date(d).toLocaleString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const telTeams = (docs) => Object.entries(SZ).map(([s, l]) => { const n = docs.filter((x) => deel(x.path) === 'teams' && seizoenVan(x.path, x.data) === s).length; return `${l}: ${n} ${n === 1 ? 'team' : 'teams'}`; }).join(', ');
const alles = () => [...cache].filter(([p]) => p !== 'days/info-backup').map(([path, data]) => ({ path, data: structuredClone(data) }));
const maakBestand = async (docs) => {
  const nu = new Date(), p = (n) => String(n).padStart(2, '0');
  await downloads.save({ filename: `TPV back-up ${nu.getFullYear()}-${p(nu.getMonth() + 1)}-${p(nu.getDate())} ${p(nu.getHours())}.${p(nu.getMinutes())}.json`, data: new Blob([JSON.stringify({ soort: 'tpv-backup', app: VERSIE, gemaakt: nu.toISOString(), docs }, null, 1)], { type: 'application/json' }) });
};
const noteer = () => db.doc('days/info-backup').set({ op: new Date().toISOString() }).catch((e) => console.error(e));
// Maakt de database gelijk aan docs. Eerst schrijven, dan pas weghalen wat er niet meer bij hoort.
async function maakGelijk(docs) {
  const oud = new Map(alles().map((x) => [x.path, JSON.stringify(x.data)])), nieuw = new Set(docs.map((x) => x.path));
  const zet = docs.filter((x) => oud.get(x.path) !== JSON.stringify(x.data)), weg = [...oud.keys()].filter((p) => !nieuw.has(p));
  try { if (zet.length) goed(await sb.from('docs').upsert(zet)); for (let i = 0; i < weg.length; i += 100) goed(await sb.from('docs').delete().in('path', weg.slice(i, i + 100))); } finally { await laad(); meld(); }
}
function lees(tekst) {
  let o; try { o = JSON.parse(tekst); } catch { return null; }
  return o && o.soort === 'tpv-backup' && Array.isArray(o.docs) && o.docs.length && o.docs.every((x) => x && /^(teams|comps|days|solo)\/[\w.-]+$/.test(x.path) && x.data && typeof x.data === 'object' && !Array.isArray(x.data)) ? o : null;
}
// Kantinediensten van één seizoen weghalen. In juni delen twee seizoenen dezelfde dag, dan blijft de dienst van het andere seizoen staan.
function zonderDiensten(docs, s) {
  const ids = new Set(docs.filter((x) => deel(x.path) === 'teams' && seizoenVan(x.path, x.data) === s).map((x) => x.path.slice(6))), data = {};
  for (const x of docs) if (deel(x.path) === 'comps') for (const d of x.data.dates || []) (data[d.d] ??= new Set()).add(seizoenVan(x.path, x.data));
  return docs.flatMap((x) => {
    const dag = x.path.slice(5); if (deel(x.path) !== 'days' || !/^\d{4}-\d\d-\d\d$/.test(dag)) return [x];
    const d = { ...x.data }, van = data[dag];
    if (van && van.has(s) && van.size === 1) return [];
    for (const k of ['open', 'steun', 'sluit']) if (ids.has(d[k])) delete d[k];
    return Object.values(d).some(Boolean) ? [{ ...x, data: d }] : [];
  });
}
// Planning wissen: teams, spelers en betalingen blijven, thuis/uit, indeling en kantinediensten gaan weg.
const zonderExtra = (x) => ({ ...x, data: { ...x.data, dates: (x.data.dates || []).filter((d) => !d.x) } });
const zonderPlanning = (docs, s) => zonderDiensten(docs, s).map((x) => {
  if (seizoenVan(x.path, x.data) !== s) return x;
  if (deel(x.path) === 'comps') return zonderExtra(x);
  if (deel(x.path) !== 'teams') return x;
  const { tegen, verzet, knltb, kampioen, ...d } = x.data;
  return { ...x, data: { ...d, games: {}, loc: {}, klasse: '', afd: '', status: d.status === 'ingedeeld' ? 'ingeschreven' : d.status } };
});
const zonderSeizoen = (docs, s) => zonderDiensten(docs, s).filter((x) => !(['teams', 'solo'].includes(deel(x.path)) && seizoenVan(x.path, x.data) === s)).map((x) => (deel(x.path) === 'comps' && seizoenVan(x.path, x.data) === s ? zonderExtra(x) : x));

function beheer() {
  const op = cache.get('days/info-backup')?.op, dagen = op ? Math.floor((Date.now() - new Date(op)) / 864e5) : null;
  let sz = 'vj27'; try { const z = localStorage.getItem('tpv-seizoen'); if (SZ[z]) sz = z; } catch { /* geen opslag */ }
  const d = el(`<dialog id="budlg"><div class="sh"><h2 style="margin:0">Back-up en beheer</h2><button type="button">Sluiten</button></div><div class="sb">
<p id="b-uit" class="dl" role="status" hidden></p>
<h2>Back-up maken</h2><p class="${dagen === null || dagen > 30 ? 'warn' : 'mut'}">${op ? `Laatste back-up: ${klok(op)}.` : 'Er is nog geen back-up gemaakt.'}</p>
<p class="mut">Je krijgt een bestand met alle teams, spelers, speeldagen, kantinediensten en prijzen van alle seizoenen. Er staan namen en mailadressen in, dus bewaar het op een veilige plek en stuur het niet rond.</p>
<div class="acts"><button type="button" class="pri" id="b-maak">Back-up downloaden</button></div>
<h2>Back-up terugzetten</h2><p class="mut">Alles in de app wordt vervangen door de back-up. Je ziet eerst wat erin zit.</p><label for="b-bestand">Back-upbestand</label><input type="file" id="b-bestand" accept=".json,application/json"><div id="b-voor"></div>
<h2>Leegmaken</h2><p class="mut">Dit geldt voor iedereen die de app gebruikt. De app downloadt eerst een back-up.</p>
<label for="b-sz">Seizoen</label><select id="b-sz">${Object.entries(SZ).map(([k, l]) => `<option value="${k}" ${k === sz ? 'selected' : ''}>${l}</option>`).join('')}</select>
<label for="b-wat">Wat wil je wissen?</label><select id="b-wat"><option value="">Kies</option><option value="plan">Alleen de planning</option><option value="alles">Alle teams en de planning</option></select>
<p class="mut" id="b-leg" style="margin-top:10px"></p><div id="b-zeker" hidden><label for="b-typ">Typ WISSEN om door te gaan</label><input id="b-typ" autocomplete="off" autocapitalize="characters"></div><div class="acts"><button type="button" id="b-wis" class="gevaar" disabled>Leegmaken</button></div></div></dialog>`);
  const q = (x) => d.querySelector(x), uit = q('#b-uit');
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); q('.sh button').onclick = () => d.close();
  const zeg = (t, terug) => {
    uit.hidden = false; uit.textContent = t; d.scrollTop = 0;
    if (terug) { const b = el('<button type="button" style="display:block;margin-top:10px">Ongedaan maken</button>'); b.onclick = () => doe(b, async () => { await maakGelijk(terug); zeg('Alles staat weer zoals het was.'); }); uit.append(b); }
  };
  const doe = async (knop, f) => { knop.disabled = true; try { await laad(); await f(); } catch (e) { console.error(e); zeg('Dat lukte niet. Controleer je verbinding en probeer het opnieuw.'); } finally { knop.disabled = false; } };
  q('#b-maak').onclick = (e) => doe(e.target, async () => { await maakBestand(alles()); await noteer(); zeg('De back-up is gemaakt. Kijk in je map Downloads.'); });
  q('#b-bestand').onchange = async (e) => {
    const f = e.target.files[0], v = q('#b-voor'); v.innerHTML = ''; if (!f) return;
    const o = lees(await f.text()); if (!o) { v.append(el('<p class="warn" style="margin-top:10px">Dit is geen back-up van deze app.</p>')); return; }
    const w = el(`<div><p style="margin-top:12px"><b>Back-up van ${klok(o.gemaakt)}</b><br>${telTeams(o.docs)}</p><p>Nu in de app<br>${telTeams(alles())}</p><div class="acts"><button type="button" class="pri">Deze back-up terugzetten</button></div></div>`);
    w.querySelector('button').onclick = (x) => doe(x.target, async () => { const oud = alles(); await maakBestand(oud); await maakGelijk(o.docs); v.innerHTML = ''; e.target.value = ''; zeg('De back-up is teruggezet. Van de oude gegevens is eerst een back-up gedownload.', oud); });
    v.append(w);
  };
  const bij = () => {
    const w = q('#b-wat').value, s = q('#b-sz').value, n = alles().filter((x) => deel(x.path) === 'teams' && seizoenVan(x.path, x.data) === s).length;
    q('#b-leg').textContent = w === 'plan' ? `Weg: thuis en uit, tegenstanders, klasse, afdeling en kantinediensten van ${SZ[s]}. Blijft: ${n} teams met spelers, betalingen, speeldata en prijzen.` : w === 'alles' ? `Weg: ${n} teams met spelers en betalingen, losse spelers, thuis en uit en kantinediensten van ${SZ[s]}. Blijft: speeldata, prijzen en de andere seizoenen.` : '';
    q('#b-zeker').hidden = !w; q('#b-wis').disabled = !w || q('#b-typ').value.trim().toUpperCase() !== 'WISSEN';
  };
  for (const x of ['#b-wat', '#b-sz']) q(x).onchange = () => { q('#b-typ').value = ''; bij(); };
  q('#b-typ').oninput = bij;
  q('#b-wis').onclick = (e) => doe(e.target, async () => {
    const oud = alles(), s = q('#b-sz').value, w = q('#b-wat').value; await maakBestand(oud); await maakGelijk((w === 'plan' ? zonderPlanning : zonderSeizoen)(oud, s)); await noteer();
    q('#b-wat').value = ''; q('#b-typ').value = ''; zeg(`${SZ[s]} is leeggemaakt. De back-up staat in je map Downloads.`, oud);
  }).then(bij);
}
window.claude = { use: async (n) => { await toegang; return { db, downloads }[n] || null; } };
}
