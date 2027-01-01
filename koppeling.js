// Verbindt de app met Supabase: inloggen, gegevens lezen en opslaan, en bestanden opslaan op het toestel.
// © 2026 Ilja Lemmens
{
const VERSIE = '1.65.0', MAKER = 'Ilja Lemmens', RECHT = `© 2026 Ilja Lemmens, versie ${VERSIE}`;
// Testversie staat aan of uit bij Instellingen. Voor het inloggen is dat alleen bekend als het op dit toestel eerder is gelezen.
let TEST = false; try { TEST = localStorage.getItem('tpv-test') === '1'; } catch {}
Object.defineProperty(window, 'TPV_TEST', { get: () => { const aan = cache.get('days/info-instel')?.test !== false; try { localStorage.setItem('tpv-test', aan ? '1' : '0'); } catch {} return aan; } });
const cfg = window.TPV_CONFIG || {}, el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
// ---- Automatisch bijwerken ----
// Op de site staat in versie.txt de nieuwste versie. Is die anders, dan laadt de app zichzelf opnieuw.
// Dat gebeurt nooit terwijl iemand iets invult of terwijl er nog iets wordt opgeslagen. Dan komt er een balkje met een knop.
let opslaan = 0;
{
  const balk = el('<div id="nieuw" role="status" hidden><span></span><button type="button">Bijwerken</button></div>'), knop = balk.querySelector('button');
  const las = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, zet = (k, v) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch {} };
  const zeg = (t, metKnop) => { balk.querySelector('span').textContent = t; knop.hidden = !metKnop; balk.hidden = false; };
  let nieuw = '', actief = Date.now(), laatst = 0, weg = false;
  const typt = () => { const a = document.activeElement; return !!a && a.matches('textarea,select,input:not([type=checkbox]):not([type=radio])'); };
  const bezig = () => opslaan > 0 || typt() || !!document.querySelector('#toast')?.checkVisibility() || !!document.querySelector('dialog[open]:not(#dlg)') || [...document.querySelectorAll('#poort input')].some((i) => i.value) || !!window.TPV_BEZIG?.();
  function herlaad() { if (weg) return; if (opslaan > 0) { setTimeout(herlaad, 300); return; } weg = true; zet('tpv-bij', nieuw); if (!document.querySelector('#poort')) window.TPV_PLEK?.(); location.reload(); }
  // Eén keer vanzelf per versie: lukt dat niet, dan alleen nog met de knop. Zo kan de app nooit blijven herladen.
  function probeer(meteen) { if (!nieuw || weg) return; if (las('tpv-bij') !== nieuw && !bezig() && (meteen || Date.now() - actief > 60000)) herlaad(); else if (balk.hidden) zeg('Er is een nieuwe versie van de app.', true); }
  async function kijk(meteen) {
    if (weg || document.hidden) return; laatst = Date.now();
    try {
      const r = await fetch('versie.txt?t=' + laatst, { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : '';
      if (!/^\d+\.\d+\.\d+$/.test(v) || v === VERSIE) return;
      // Haal de pagina vers op, zodat de browser niet de oude uit het geheugen pakt. Staat de nieuwe er nog niet, dan later opnieuw.
      const p = await fetch(location.pathname, { cache: 'reload' });
      if (p.ok && (await p.text()).includes('koppeling.js?v=' + v)) { nieuw = v; probeer(meteen); }
    } catch {}
  }
  knop.onclick = () => { if (window.TPV_BEZIG?.() || document.querySelector('dialog[open]:not(#dlg)')) zeg('Rond eerst af wat je aan het invullen bent.', true); else herlaad(); };
  for (const e of ['pointerdown', 'keydown', 'input', 'scroll']) document.addEventListener(e, () => { actief = Date.now(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (nieuw) probeer(true); else if (Date.now() - laatst > 30000) kijk(true); } });
  setInterval(() => { if (nieuw) probeer(); else if (Date.now() - laatst > 300000) kijk(); }, 5000);
  document.addEventListener('DOMContentLoaded', () => {
    document.body.append(balk);
    if (las('tpv-bij') === VERSIE) { zet('tpv-bij'); toegang.then(() => { zeg('De app is bijgewerkt naar versie ' + VERSIE + '.'); setTimeout(() => { if (!nieuw) balk.hidden = true; }, 6000); }); }
    kijk(true);
  });
}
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
    await sb.auth.signOut({ scope: 'local' }); sessie = null; melding('Dit mailadres heeft geen toegang. Vraag de beheerder, ' + MAKER + ', om je toe te voegen.');
  }
  open = true; poort.remove();
  sb.auth.onAuthStateChange((g) => { if (g === 'SIGNED_OUT') location.reload(); });
  account(sessie.user.email);
  aanwezig(sessie.user);
  return true;
})();

// Wie is er nu in de app? Dat loopt via een besloten kanaal en wordt nergens bewaard.
// Zolang het nieuwe setup.sql nog niet is uitgevoerd, blijft dit onderdeel gewoon weg.
let ik = '', mailNaam = '', mijn = '', hier = [], kanaal = null;
const opsom = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} en ${l.at(-1)}`);
function toonHier() {
  const balk = document.querySelector('#samen'), voet = document.querySelectorAll('.a-hier');
  if (balk) { balk.hidden = !hier.length; balk.querySelector('span').textContent = `Ook in de app: ${opsom(hier)}`; }
  if (!voet.length) return;
  const naam = ik || mailNaam;
  for (const q of ['#a-naam', '#m-kop']) document.querySelector(q).textContent = naam;
  document.querySelector('.av').textContent = naam.charAt(0).toUpperCase(); document.querySelector('.av').classList.toggle('aan', !!ik);
  toonGezien();
  for (const x of voet) x.textContent = ik ? (hier.length ? `Ook in de app: ${opsom(hier)}` : 'Alleen jij bent nu in de app') : '';
}
// Laatst gezien: onder je naam staat wanneer de anderen de app voor het laatst gebruikten. Per persoon wordt alleen de laatste keer bewaard.
// Zolang gezien.sql nog niet is uitgevoerd, blijft ook dit weg.
let gezien = null, gzUit = false, gzTijd = 0;
function wanneer(t) {
  if (!t) return 'nog niet gezien';
  const d = new Date(t), nu = new Date(), dag = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()), n = Math.round((dag(nu) - dag(d)) / 864e5), uur = `${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`;
  if (n <= 0) return 'vandaag ' + uur; if (n === 1) return 'gisteren ' + uur;
  const kort = (o) => d.toLocaleDateString('nl-NL', o).replace(/\./g, '');
  return n < 180 ? `${kort({ weekday: 'short', day: 'numeric', month: 'short' })} ${uur}` : kort({ day: 'numeric', month: 'short', year: 'numeric' });
}
function toonGezien() {
  const a = document.querySelector('#a-gz'), m = document.querySelector('#m-gz'); if (!a) return;
  const l = (gezien || []).filter((x) => !x.ik).map((x) => ({ ...x, nu: hier.includes(String(x.wie).slice(0, 30)) })).sort((p, q) => q.nu - p.nu || new Date(q.moment || 0) - new Date(p.moment || 0) || p.wie.localeCompare(q.wie));
  document.body.classList.toggle('gz', !!l.length); document.body.style.setProperty('--gz', Math.min(l.length, 4));
  const rij = (x, vol) => { const r = el('<span class="gzr"><b></b><span></span></span>'); r.firstChild.textContent = x.wie; r.lastChild.textContent = x.nu ? (vol ? 'Nu in de app' : 'nu') : wanneer(x.moment); r.lastChild.className = x.nu ? 'nu' : ''; return r; };
  a.replaceChildren(...l.slice(0, 4).map((x) => rij(x))); m.replaceChildren(...l.map((x) => rij(x, true)));
}
async function meldGezien() {
  if (gzUit || !ik) return; clearTimeout(gzTijd); gzTijd = setTimeout(() => !document.hidden && meldGezien(), 120000);
  const { data, error } = await sb.rpc('laatst_gezien');
  if (error) { if (/PGRST202|42883/.test(error.code || '')) gzUit = true; return; }
  if (Array.isArray(data)) { gezien = data; toonGezien(); }
}
async function aanwezig(user) {
  const { data, error } = await sb.rpc('wie_ben_ik'); if (error || !data) return;
  ik = data; mijn = user.id || user.email;
  document.querySelector('main').before(el('<p id="samen" role="status" hidden><i></i><span></span></p>')); toonHier();
  meldGezien(); document.addEventListener('visibilitychange', meldGezien);
  await sb.realtime.setAuth();
  kanaal = sb.channel('aanwezig', { config: { private: true, presence: { key: mijn } } });
  let klaar = false, timer = 0;
  const meldMij = () => { if (klaar && !document.hidden) kanaal.track({ naam: ik }); };
  kanaal.on('presence', { event: 'sync' }, () => {
    hier = Object.entries(kanaal.presenceState()).filter(([k]) => k !== mijn).map(([, l]) => String(l.at(-1)?.naam || '').slice(0, 30)).filter(Boolean).sort((a, b) => a.localeCompare(b)); toonHier(); clearTimeout(gzTijd); if (!document.hidden) gzTijd = setTimeout(meldGezien, 1500);
  }).subscribe((s) => { klaar = s === 'SUBSCRIBED'; if (klaar) meldMij(); else { hier = []; toonHier(); } });
  // Wie de app twee minuten niet in beeld heeft, telt niet meer mee.
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); if (document.hidden) timer = setTimeout(() => klaar && kanaal.untrack(), 120000); else meldMij(); });
}
// Wie de app gemaakt heeft en wie helpt als er iets niet goed gaat. De contactgegevens vult de leiding in bij Instellingen.
function over() {
  const a = cache.get('days/info-algemeen') || {}, naam = String(a.beheerder || '').trim() || MAKER, bereik = String(a.beheercontact || '').trim();
  const d = el(`<dialog id="ovdlg" aria-labelledby="ov-kop"><div class="sh"><h2 id="ov-kop" style="margin:0">Over deze app</h2><button type="button">Sluiten</button></div><div class="sb"><p><b>TPV Competitie</b>, versie ${VERSIE}<br>Gemaakt door ${MAKER}</p><h2>Vragen of gaat er iets niet goed?</h2><p>Neem contact op met de beheerder.</p><section class="vak"><div class="post"><span>Beheerder</span><b id="ov-n"></b></div><div class="post"><span>Bereikbaar via</span><b id="ov-c" style="overflow-wrap:anywhere;text-align:right"></b></div></section><p class="mut" id="ov-u" hidden>Vul dit in bij Instellingen, onder Vereniging en contact.</p><p class="mut" style="margin-top:14px">Vermeld erbij wat je deed, wat je zag en welke versie je gebruikt. Een schermafbeelding helpt ook.</p></div></dialog>`);
  d.querySelector('#ov-n').textContent = naam; const c = d.querySelector('#ov-c'), m = bereik.match(/[^\s,;<>]+@[^\s,;<>]+\.[a-z]{2,}/i);
  if (m && m[0] === bereik) { const l = document.createElement('a'); l.href = 'mailto:' + encodeURIComponent(bereik).replace('%40', '@') + '?subject=' + encodeURIComponent('TPV Competitie, versie ' + VERSIE); l.textContent = bereik; l.style.color = 'var(--link)'; c.append(l); } else c.textContent = bereik || 'Nog niet ingevuld';
  d.querySelector('#ov-u').hidden = !!bereik;
  document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('.sh button').onclick = () => d.close();
}
function mijnNaam() {
  const d = el('<dialog id="nmdlg"><div class="sh"><h2 style="margin:0">Mijn naam</h2><button type="button">Sluiten</button></div><form class="sb"><p class="mut">Deze naam zien de anderen als je in de app bent of iets wijzigt.</p><label for="n-1">Naam</label><input id="n-1" maxlength="30" required autocomplete="given-name"><div class="acts"><button class="pri" type="submit">Opslaan</button></div><p role="status"></p></form></dialog>');
  document.body.append(d); d.querySelector('input').value = ik; d.showModal(); d.onclose = () => d.remove(); d.querySelector('.sh button').onclick = () => d.close();
  d.querySelector('form').onsubmit = async (e) => {
    e.preventDefault(); const naam = d.querySelector('input').value.trim(); if (!naam) return;
    const { data, error } = await sb.rpc('zet_naam', { p_naam: naam });
    if (error || !data) { d.querySelector('[role=status]').textContent = 'Dat lukte niet. Controleer je verbinding en probeer het opnieuw.'; return; }
    ik = data; if (kanaal) kanaal.track({ naam: ik }); toonHier(); meldGezien(); d.close();
  };
}

const ICOON = {
  tand: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>',
  naam: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>',
  slot: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  boek: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h13v-3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>',
  uit: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
};
const regel = (t, id, ic, kop, uitleg) => `<${t} ${t === 'a' ? 'href="handleiding.html"' : 'type="button"'} id="${id}" class="mr"><svg viewBox="0 0 24 24" aria-hidden="true">${ICOON[ic]}</svg><span>${kop}<small>${uitleg}</small></span><i aria-hidden="true">›</i></${t}>`;
// Pc: onder in de linkerbalk staan Instellingen, je naam met een menu, en de versie. Telefoon: hetzelfde achter de knop Meer in de onderste balk.
function account(mail) {
  const kaart = el(`<footer id="account"><button type="button" id="a-inst"><svg viewBox="0 0 24 24" aria-hidden="true">${ICOON.tand}</svg>Instellingen</button><button type="button" id="a-menu" aria-haspopup="dialog"><span class="av" aria-hidden="true"></span><span><b id="a-naam"></b><small class="a-hier" id="a-hier"></small><small class="gzj">Jij bent in de app</small></span><i aria-hidden="true">›</i><span id="a-gz"></span></button><p class="recht">${RECHT}</p></footer>`);
  const v = el(`<dialog id="menu" aria-labelledby="m-kop"><div class="sh"><h2 id="m-kop" style="margin:0"></h2><button type="button">Sluiten</button></div><div class="sb"><p class="mut" id="a-mail"></p><p class="a-hier" id="m-hier"></p><div id="m-gz" aria-label="Laatst gezien" role="group"></div>${regel('button', 'a-in', 'tand', 'Instellingen', 'Banen, tijden, contact en back-up')}${regel('button', 'a-nm', 'naam', 'Mijn naam', 'Zo zien de anderen jou')}${regel('button', 'a-ww', 'slot', 'Wachtwoord wijzigen', 'Voor deze app')}${regel('a', 'a-hl', 'boek', 'Handleiding', 'Uitleg per onderwerp')}${regel('button', 'a-ov', 'info', 'Over deze app', 'Maker, versie en hulp')}${regel('button', 'a-uit', 'uit', 'Uitloggen', 'Op dit apparaat')}<p class="recht">${RECHT}</p></div></dialog>`);
  v.querySelector('#a-mail').textContent = mail;
  window.TPV_MEER = () => v.showModal(); window.TPV_BEHEER = beheer;
  kaart.querySelector('#a-menu').onclick = window.TPV_MEER;
  kaart.querySelector('#a-inst').onclick = () => window.TPV_INSTEL();
  v.querySelector('.sh button').onclick = () => v.close();
  // Eerst het menu dicht, dan pas het gekozen venster open.
  v.addEventListener('click', (e) => { if (e.target === v || e.target.closest('button.mr')) v.close(); }, true);
  v.querySelector('#a-uit').onclick = () => sb.auth.signOut({ scope: 'local' });
  v.querySelector('#a-ov').onclick = over;
  v.querySelector('#a-in').onclick = () => window.TPV_INSTEL();
  v.querySelector('#a-nm').onclick = () => (ik ? mijnNaam() : alert('Dit werkt zodra de beheerder de database heeft bijgewerkt.'));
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
  document.querySelector('main').after(kaart, v); mailNaam = mail.split(/[@._+-]/)[0].replace(/^./, (c) => c.toUpperCase()); toonHier();
}

// Gegevens: alles staat in de tabel docs, met een pad zoals teams/padel-01.
const cache = new Map(), meta = new Map(), luister = [];
const merk = (p, r) => { if (r && r.updated_at) meta.set(p, { op: r.updated_at, door: r.door || '' }); };
const merkMij = (p) => meta.set(p, { op: new Date().toISOString(), door: ik });
window.TPV_NAAM = () => ik || mailNaam;
window.TPV_LAATST = (p) => meta.get(p);
let geladen = null;
const deel = (p) => p.slice(0, p.indexOf('/'));
const snap = (n) => ({ docs: [...cache].filter(([p]) => deel(p) === n).map(([p, d]) => ({ id: p.slice(n.length + 1), exists: true, data: () => structuredClone(d) })) });
const meld = (n) => luister.forEach((l) => { if (!n || l.n === n) l.f(snap(l.n)); });
const goed = ({ data, error }) => { if (error) throw error; return data; };
async function laad() {
  const rijen = [];
  for (let i = 0; ; i += 1000) {
    const d = goed(await sb.from('docs').select('*').not('path', 'like', 'files/%').order('path').range(i, i + 999));
    rijen.push(...d); if (d.length < 1000) break;
  }
  cache.clear(); meta.clear(); for (const r of rijen) { cache.set(r.path, r.data); merk(r.path, r); }
}
function volg() {
  let eerder = false;
  sb.channel('docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, (w) => {
    const p = (w.new && w.new.path) || (w.old && w.old.path); if (!p || p.startsWith('files/')) return;
    if (w.eventType === 'DELETE') { cache.delete(p); meta.delete(p); } else { cache.set(p, w.new.data); merk(p, w.new); }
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
    async set(d) { opslaan++; try { goed(await sb.from('docs').upsert({ path: p, data: d })); } finally { opslaan--; } if (!p.startsWith('files/')) { cache.set(p, structuredClone(d)); merkMij(p); meld(deel(p)); } },
    async update(d) { opslaan++; try { goed(await sb.rpc('doc_wijzig', { p_path: p, p_data: d })); } finally { opslaan--; } cache.set(p, { ...cache.get(p), ...structuredClone(d) }); merkMij(p); meld(deel(p)); },
    async delete() { opslaan++; try { goed(await sb.from('docs').delete().eq('path', p)); } finally { opslaan--; } if (cache.delete(p)) meld(deel(p)); }
  })
};
const downloads = {
  async save({ filename, data }) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return { status: 'saved' };
  }
};

// Back-up, terugzetten en leegmaken. Voor elke grote wijziging wordt eerst een back-up gedownload.
const SZ = () => window.TPV_SEIZ || {}; // de seizoenen staan in index.html
const seizoenVan = (p, d) => (deel(p) === 'days' ? '' : d.season || 'vj27');
const klok = (d) => new Date(d).toLocaleString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const telTeams = (docs) => Object.entries(SZ()).map(([s, l]) => { const n = docs.filter((x) => deel(x.path) === 'teams' && seizoenVan(x.path, x.data) === s).length; return `${l}: ${n} ${n === 1 ? 'team' : 'teams'}`; }).join(', ');
const alles = () => [...cache].filter(([p]) => p !== 'days/info-backup').map(([path, data]) => ({ path, data: structuredClone(data) }));
const maakBestand = async (docs) => {
  const nu = new Date(), p = (n) => String(n).padStart(2, '0');
  await downloads.save({ filename: `TPV back-up ${nu.getFullYear()}-${p(nu.getMonth() + 1)}-${p(nu.getDate())} ${p(nu.getHours())}.${p(nu.getMinutes())}.json`, data: new Blob([JSON.stringify({ soort: 'tpv-backup', app: VERSIE, gemaakt: nu.toISOString(), docs }, null, 1)], { type: 'application/json' }) });
};
const noteer = () => db.doc('days/info-backup').set({ op: new Date().toISOString() }).catch((e) => console.error(e));
window.TPV_BACKUP = async () => { await maakBestand(alles()); await noteer(); };
// Maakt de database gelijk aan docs. Eerst schrijven, dan pas weghalen wat er niet meer bij hoort.
async function maakGelijk(docs) {
  const oud = new Map(alles().map((x) => [x.path, JSON.stringify(x.data)])), nieuw = new Set(docs.map((x) => x.path));
  const zet = docs.filter((x) => oud.get(x.path) !== JSON.stringify(x.data)), weg = [...oud.keys()].filter((p) => !nieuw.has(p));
  opslaan++;
  try { if (zet.length) goed(await sb.from('docs').upsert(zet)); for (let i = 0; i < weg.length; i += 100) goed(await sb.from('docs').delete().in('path', weg.slice(i, i + 100))); } finally { opslaan--; await laad(); meld(); }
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
    if (d.res) { d.res = { ...d.res }; delete d.res[s]; if (!Object.keys(d.res).length) delete d.res; }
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

// De laatste wijzigingen, voor in het beheervenster.
function wijzigingen() {
  const dag = (d) => new Date(`${d}T12:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
  const naam = (p) => {
    const n = deel(p), k = p.slice(n.length + 1), d = cache.get(p) || {};
    if (n === 'teams') return `Team ${d.name || ''}, ${d.sport || ''} ${(SZ()[d.season || 'vj27'] || '').toLowerCase()}`;
    if (n === 'solo') return `Losse speler ${d.name || ''}`;
    if (n === 'comps') return `Speeldata ${d.sport || ''} ${{ do: 'donderdag', vr: 'vrijdag', za: 'zaterdag', zo: 'zondag' }[d.day || p.split('-').at(-1)] || ''}, ${(SZ()[d.season || 'vj27'] || '').toLowerCase()}`;
    if (/^\d{4}-/.test(k)) return `Kantine en banen ${dag(k)}`;
    if (k === 'info-algemeen') return 'Contact, sleutel en envelop';
    if (k === 'info-instel') return 'Instellingen';
    if (k === 'info-jaren') return 'Nieuw jaar';
    if (k.startsWith('info-aanbod-')) return `Aanbod ${(SZ()[k.slice(12)] || '').toLowerCase()}`;
    return `Prijzen en betaalgegevens, ${(SZ()[k.slice(5)] || '').toLowerCase()}`;
  };
  const l = [...meta].filter(([p]) => p !== 'days/info-backup' && cache.has(p)).sort((a, b) => new Date(b[1].op) - new Date(a[1].op)).slice(0, 10), v = el('<div class="vak"></div>');
  for (const [p, m] of l) { const r = el('<div class="line"><span><b></b><br><span class="mut"></span></span></div>'); r.querySelector('b').textContent = naam(p); r.querySelector('.mut').textContent = `${m.door ? `${m.door}, ` : ''}${klok(m.op)}`; v.append(r); }
  return v;
}
function beheer() {
  const op = cache.get('days/info-backup')?.op, dagen = op ? Math.floor((Date.now() - new Date(op)) / 864e5) : null;
  let sz = 'vj27'; try { const z = localStorage.getItem('tpv-seizoen'); if (SZ()[z]) sz = z; } catch { /* geen opslag */ }
  const d = el(`<dialog id="budlg"><div class="sh"><h2 style="margin:0">Back-up en beheer</h2><button type="button">Sluiten</button></div><div class="sb">
<p id="b-uit" class="dl" role="status" hidden></p>
<details id="b-log"><summary>Laatste wijzigingen</summary></details>
<h2>Back-up maken</h2><p class="${dagen === null || dagen > 30 ? 'warn' : 'mut'}">${op ? `Laatste back-up: ${klok(op)}.` : 'Er is nog geen back-up gemaakt.'}</p>
<p class="mut">Je krijgt een bestand met alle teams, spelers, speeldagen, kantinediensten en prijzen van alle seizoenen. Er staan namen en mailadressen in, dus bewaar het op een veilige plek en stuur het niet rond.</p>
<div class="acts"><button type="button" class="pri" id="b-maak">Back-up downloaden</button></div>
<h2>Back-up terugzetten</h2><p class="mut">Alles in de app wordt vervangen door de back-up. Je ziet eerst wat erin zit.</p><label for="b-bestand">Back-upbestand</label><input type="file" id="b-bestand" accept=".json,application/json"><div id="b-voor"></div>
<h2>Leegmaken</h2><p class="mut">Dit geldt voor iedereen die de app gebruikt. De app downloadt eerst een back-up.</p>
<label for="b-sz">Seizoen</label><select id="b-sz">${Object.entries(SZ()).map(([k, l]) => `<option value="${k}" ${k === sz ? 'selected' : ''}>${l}</option>`).join('')}</select>
<label for="b-wat">Wat wil je wissen?</label><select id="b-wat"><option value="">Kies</option><option value="plan">Alleen de planning</option><option value="alles">Alle teams en de planning</option></select>
<p class="mut" id="b-leg" style="margin-top:10px"></p><div id="b-zeker" hidden><label for="b-typ">Typ WISSEN om door te gaan</label><input id="b-typ" autocomplete="off" autocapitalize="characters"></div><div class="acts"><button type="button" id="b-wis" class="gevaar" disabled>Leegmaken</button></div></div></dialog>`);
  const q = (x) => d.querySelector(x), uit = q('#b-uit');
  q('#b-log').append(wijzigingen());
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
    q('#b-leg').textContent = w === 'plan' ? `Weg: thuis en uit, tegenstanders, klasse, afdeling en kantinediensten van ${SZ()[s]}. Blijft: ${n} teams met spelers, betalingen, speeldata en prijzen.` : w === 'alles' ? `Weg: ${n} teams met spelers en betalingen, losse spelers, thuis en uit en kantinediensten van ${SZ()[s]}. Blijft: speeldata, prijzen en de andere seizoenen.` : '';
    q('#b-zeker').hidden = !w; q('#b-wis').disabled = !w || q('#b-typ').value.trim().toUpperCase() !== 'WISSEN';
  };
  for (const x of ['#b-wat', '#b-sz']) q(x).onchange = () => { q('#b-typ').value = ''; bij(); };
  q('#b-typ').oninput = bij;
  q('#b-wis').onclick = (e) => doe(e.target, async () => {
    const oud = alles(), s = q('#b-sz').value, w = q('#b-wat').value; await maakBestand(oud); await maakGelijk((w === 'plan' ? zonderPlanning : zonderSeizoen)(oud, s)); await noteer();
    q('#b-wat').value = ''; q('#b-typ').value = ''; zeg(`${SZ()[s]} is leeggemaakt. De back-up staat in je map Downloads.`, oud);
  }).then(bij);
}
window.claude = { use: async (n) => { await toegang; return { db, downloads }[n] || null; } };
}
