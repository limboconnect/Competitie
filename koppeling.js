// Verbindt de app met Supabase: inloggen, gegevens lezen en opslaan, en Excel-bestanden bewaren op het toestel.
// © 2026 Ilja Lemmens
{
const VERSIE = '1.17.0', RECHT = `© 2026 Ilja Lemmens, versie ${VERSIE}`;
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
  const v = el('<footer id="account"><span></span><a href="handleiding.html">Handleiding</a><button type="button" id="a-ww">Wachtwoord wijzigen</button><button type="button" id="a-uit">Uitloggen</button><p class="recht">' + RECHT + '</p></footer>');
  v.querySelector('span').textContent = mail;
  v.querySelector('#a-uit').onclick = () => sb.auth.signOut({ scope: 'local' });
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
window.claude = { use: async (n) => { await toegang; return { db, downloads }[n] || null; } };
}
