// Leest de pdf-bestanden van de KNLTB met de speeldata en het aanbod.
// De pdf blijft op het toestel. De app kijkt naar de plek van elk woord, zodat rijen en kolommen kloppen.
// © 2026 Ilja Lemmens
{
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'], DGN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const KORT = { dinsdag: 'di', donderdag: 'do', vrijdag: 'vr', zaterdag: 'za', zondag: 'zo' };
const DATUM = /^(\d{1,2})[- ](jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*\.?(\*?)$/i;
const net = (s) => s.replace(/\s+/g, ' ').trim();
let pdfjs = null;
async function woorden(bestand) {
  pdfjs ??= import(new URL('lib/pdf.min.js', location.href)).then((m) => { m.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.js', location.href).href; return m; }).catch((e) => { pdfjs = null; throw e; });
  const lib = await pdfjs, taak = lib.getDocument({ data: new Uint8Array(await bestand.arrayBuffer()), verbosity: 0, isEvalSupported: false }), doc = await taak.promise, uit = [];
  try {
    for (let n = 1; n <= Math.min(doc.numPages, 5); n++) {
      const t = await (await doc.getPage(n)).getTextContent();
      for (const i of t.items) if (i.str && i.str.trim()) uit.push({ s: net(i.str), x: i.transform[4], m: i.transform[4] + i.width / 2, w: i.width, y: i.transform[5], n });
    }
  } finally { taak.destroy(); }
  return uit;
}
function regels(l) {
  const r = [];
  for (const i of [...l].sort((a, b) => a.n - b.n || b.y - a.y || a.x - b.x)) { const k = r.at(-1); if (k && k.n === i.n && Math.abs(k.y - i.y) <= 3) k.l.push(i); else r.push({ n: i.n, y: i.y, l: [i] }); }
  for (const k of r) { k.l.sort((a, b) => a.x - b.x); k.t = k.l.map((i) => i.s).join(' '); }
  return r;
}
const seizoen = (t) => (/voorjaar/i.test(t) ? 'vj' : /zomer/i.test(t) ? 'zm' : /najaar/i.test(t) ? 'nj' : /winter/i.test(t) ? 'wi' : '');

// ---- Speeldata: per dag een rij, per week een kolom ----
function speeldata(l) {
  const R = regels(l), kopregel = R.find((r) => /^data\b.*competitie/i.test(r.t)) || { t: '' }, jaar = +(kopregel.t.match(/\b20\d\d\b/) || [0])[0], sz = seizoen(kopregel.t), sport = /padel/i.test(kopregel.t) ? 'padel' : /tennis/i.test(kopregel.t) ? 'tennis' : '', let_ = [];
  if (!jaar || !sz || !sport) return { fout: 'De titel van dit bestand is niet herkend. Vul de speeldagen met de hand in.' };
  if (sz === 'wi') return { fout: 'De wintercompetitie zit niet in de app.' };
  let kol = null, kop = null, blok = '', gelezen = 0;
  const rijen = [], iso = (d, m) => { const x = new Date(Date.UTC(jaar, m, d)); return x.getUTCMonth() === m ? x.toISOString().slice(0, 10) : ''; };
  for (const r of R) {
    if (/^speeldagen/i.test(r.t)) { kop = { s: r.l.find((i) => /^speel/i.test(i.s))?.m, i: r.l.find((i) => /^(in)?haal/i.test(i.s))?.m }; continue; }
    if (/^week\b/i.test(r.t)) {
      kol = r.l.slice(1).filter((i) => /^\d{1,2}$/.test(i.s)).map((i) => ({ w: +i.s, m: i.m }));
      // Begint het weeknummer opnieuw, dan zijn dat de inhaaldagen. Zo niet, dan zegt de plek van het kopje waar ze beginnen.
      let n = kol.findIndex((k, j) => j && k.w < kol[j - 1].w);
      if (n < 1 && kop?.i) { let best = Infinity; const mid = (a, b) => (kol[a].m + kol[b].m) / 2; for (let k = 1; k < kol.length; k++) { const e = Math.abs(mid(0, k - 1) - kop.s) + Math.abs(mid(k, kol.length - 1) - kop.i); if (e < best) { best = e; n = k; } } }
      if (n < 1) let_.push('Er zijn geen inhaaldagen herkend. Kijk dat goed na.');
      kol.forEach((k, j) => { k.inh = n > 0 && j >= n; }); kop = null; continue;
    }
    const d = r.t.match(/^(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)(avond)?\s*(\(overdag\)|[A-Z][\w+&]*)?/i);
    if (d && kol?.length && r.l.some((i) => DATUM.test(i.s))) {
      const dag = d[1].toLowerCase(), data = [];
      for (const i of r.l) {
        const q = i.s.match(DATUM); if (!q) continue;
        const k = kol.reduce((a, b) => (Math.abs(b.m - i.m) < Math.abs(a.m - i.m) ? b : a)), m = MND.findIndex((x) => x === q[2].toLowerCase().replace('maa', 'mrt')), x = iso(+q[1], m);
        gelezen++; if (x) data.push({ d: x, k: k.inh ? 'i' : 's', ster: !!q[3], goed: new Date(x + 'T00:00Z').getUTCDay() === DGN.indexOf(dag) }); else let_.push(`De datum ${i.s} bestaat niet.`);
      }
      rijen.push({ blok, dag, avond: !!d[2], soort: (d[3] || '').toUpperCase(), data }); continue;
    }
    if (/competitie\b/i.test(r.t) && !/^data\b/i.test(r.t)) blok = r.t.toLowerCase();
  }
  if (!rijen.length) return { fout: 'Er is geen tabel met speeldagen gevonden. Vul de speeldagen met de hand in.' };
  // Een datum op een andere weekdag mag alleen als de KNLTB er een sterretje bij zet of als het een feestdag is.
  const feest = new Set(R.flatMap((r) => { const m = r.t.match(/:\s*(\d{1,2})(?: en (\d{1,2}))? (januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)/i); if (!m) return []; const k = MND.indexOf(m[3].slice(0, 3).toLowerCase().replace('maa', 'mrt')); return [m[1], m[2]].filter(Boolean).map((x) => iso(+x, k)); }));
  const vreemd = new Set(rijen.flatMap((r) => r.data.filter((x) => !x.goed && !x.ster && !feest.has(x.d)).map((x) => `${r.dag} ${+x.d.slice(8)} ${MND[+x.d.slice(5, 7) - 1]}`)));
  if (vreemd.size) let_.push(`Deze datums vallen op een andere weekdag, kijk ze na: ${[...vreemd].join(', ')}.`);
  if (l.filter((i) => DATUM.test(i.s)).length !== gelezen) let_.push('Niet alle datums in het bestand zijn herkend. Vergelijk ze met de pdf.');
  const G = rijen.some((r) => /regulier/.test(r.blok)) ? rijen.filter((r) => /regulier/.test(r.blok)) : rijen, C = {}, kaal = (r) => r.data.map(({ d, k }) => ({ d, k }));
  const samen = (delen) => { // [[groep, data], …]: wat voor elke groep gelijk is, krijgt geen groep
    const m = new Map(); for (const [g, data] of delen) for (const x of data) { const s = x.d + x.k; if (!m.has(s)) m.set(s, { d: x.d, k: x.k, g: [] }); m.get(s).g.push(g); }
    return [...m.values()].flatMap((x) => (x.g.length === delen.length ? [{ d: x.d, k: x.k }] : x.g.map((g) => ({ d: x.d, k: x.k, g })))).sort((a, b) => (a.d + a.k < b.d + b.k ? -1 : 1));
  };
  for (const dag of Object.keys(KORT)) {
    const r = G.filter((x) => x.dag === dag); if (!r.length) continue;
    const k = KORT[dag], av = r.filter((x) => x.avond), over = r.find((x) => /OVERDAG/.test(x.soort));
    if (sport === 'tennis' && av.length > 1) {
      const gd = av.find((x) => /GD|8&9/.test(x.soort)), hd = av.find((x) => /HD|DD/.test(x.soort) && x !== gd);
      if (!gd || !hd || av.length > 2) { let_.push('De soorten op vrijdagavond zijn niet herkend. Kijk de vrijdag goed na.'); C[k] = { dates: samen(av.map((x, j) => ['x' + j, kaal(x)])).map(({ d, k: s }) => ({ d, k: s })) }; } else C[k] = { dates: samen([['gd', kaal(gd)], ['hd', kaal(hd)]]) };
    } else C[k] = { dates: kaal(av[0] || r.find((x) => x !== over) || r[0]) };
    if (over && av.length) { C[k].mid = kaal(over); const er = new Set(C[k].dates.map((x) => x.d)); C[k].dates.push(...C[k].mid.filter((x) => !er.has(x.d)).map((x) => ({ ...x, g: 'mid' }))); }
    if (r.length > 1 && !av.length) let_.push(`Voor ${dag} staan er ${r.length} rijen in de tabel. Alleen de eerste is gebruikt.`);
  }
  // Zondag: spelen junioren op andere dagen dan de senioren, dan krijgt elke groep eigen data.
  const jg = rijen.find((r) => /junior/.test(r.blok) && r.dag === 'zondag') || rijen.find((r) => /groen/.test(r.blok) && r.dag === 'zondag');
  if (sport === 'tennis' && jg && C.zo && !/regulier/.test(jg.blok)) C.zo.dates = samen([['jg', kaal(jg)], ['sen', C.zo.dates]]);
  const gr = rijen.find((r) => /groen/.test(r.blok) && r.dag === 'zondag'); if (gr && jg && gr !== jg && JSON.stringify(kaal(gr)) !== JSON.stringify(kaal(jg))) let_.push('Jeugd groen speelt op andere dagen dan de junioren. De app gebruikt de data van de junioren.');
  for (const [k, c] of Object.entries(C)) { c.dates.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)); if (!c.dates.some((x) => x.k === 's')) let_.push(`Voor ${Object.keys(KORT).find((x) => KORT[x] === k)} zijn geen speeldagen gevonden.`); }
  return { wat: 'data', sport, sz, jaar, C, let_ };
}

// ---- Aanbod ----
const hoofd = (s) => s[0].toUpperCase() + s.slice(1);
// Van de naam op de pdf naar [naam in de lijst, soort, leeftijd], zoals de app ze overal gebruikt.
function tennisSoort(naam, vorm, dag) {
  const n = net(naam.replace(/\*/g, '')), deel = (n.match(/\b(ochtend|middag|avond)\b/i) || [''])[0].toLowerCase(), lt = (n.match(/\d+\+/) || [''])[0], b = net(n.replace(/\b(ochtend|middag|avond)\b/ig, '')), v = vorm.replace(/[()\s]/g, ''), st = deel ? ', ' + deel : '';
  if (/8&9/.test(b)) return [`8&9-tennis${lt ? ' ' + lt : ''}${st}`, '8&9 tennis', lt];
  if (/^gemengd dubbel/i.test(b)) return [b + st, 'GD', lt];
  if (/^gemengd/i.test(b)) return [b + st, 'Gemengd', lt];
  const s = /^heren dubbel/i.test(b) ? 'HD' : /^dames dubbel/i.test(b) ? 'DD' : ''; if (s) return [b + st, s + (dag === 'vr' && deel === 'middag' ? ' middag' : ''), lt];
  return /^(heren|dames)\b/i.test(b) && v ? [`${b} (${v})${st}`, v, lt] : [b + st, b.replace(/\s*\d+\+/, ''), lt];
}
function jeugdSoort(naam) {
  const n = net(naam.replace(/\*/g, '')), lt = (n.match(/\d+ t\/m \d+/) || [''])[0], k = (n.match(/rood|oranje|groen|geel/i) || [''])[0];
  if (k) return [`Jeugd ${hoofd(k.toLowerCase())}`, `jeugd ${hoofd(k.toLowerCase())}`, ''];
  const g = (n.match(/jongens|meisjes|gemengd/i) || [''])[0].toLowerCase(); return [net(`Jeugd junioren ${g} ${lt}`), net(`jeugd junioren ${g}`), lt];
}
function tennisAanbod(l, titel) {
  const H = { MA: 'ma', DI: 'di', WOE: 'wo', WO: 'wo', DO: 'do', VR: 'vr', ZA: 'za', ZO: 'zo' }, kopdag = (s) => H[s.toUpperCase()] || (/^(maan|dins|woens|donder|vrij|zater|zon)dag/i.test(s) && !/\s/.test(s) ? KORT[s.toLowerCase().match(/^[a-z]+?dag/)[0]] || '-' : '');
  const jeugd = /jeugd/i.test(titel), k = l.filter((i) => kopdag(i.s)), let_ = [], A = {}; if (!k.length) return { fout: 'De kolommen met de dagen zijn niet herkend. Pas het aanbod met de hand aan.' };
  const y = Math.min(...k.map((i) => i.y)), body = l.filter((i) => i.n === k[0].n && i.y < y - 5), ster = body.filter((i) => /^\*/.test(i.s)), voet = Math.max(-1e9, ...ster.map((i) => i.y));
  const rand = Math.max(0, ...ster.flatMap((v) => body.filter((q) => Math.abs(q.y - v.y) < 3 && q.x - v.x < 200 && q.x < v.x + v.w + 10).map((q) => q.x + q.w))), tekst = body.filter((i) => !(i.y <= voet + 1 && i.x < rand));
  const kol = []; for (const x of [...new Set(tekst.map((i) => Math.round(i.x)))].sort((a, b) => a - b)) if (!kol.length || x - kol.at(-1) > 60) kol.push(x);
  let over = 0;
  kol.forEach((x, j) => {
    const c = tekst.filter((i) => i.x >= x - 2 && i.x < (kol[j + 1] ?? 1e9) - 2).sort((a, b) => b.y - a.y || a.x - b.x);
    // De dagnaam staat midden boven zijn kolom. Bij de jeugd zijn er meer kolommen onder één dag.
    const mid = x + Math.max(...c.map((i) => i.w)) / 2, dag = kopdag(k.reduce((a, b) => (Math.abs(b.m - mid) < Math.abs(a.m - mid) ? b : a)).s);
    let naam = [], vorm = '', open = false; const uit = [];
    for (const i of c) {
      if (!open && /^\(/.test(i.s) && !naam.length) { if (uit.length) uit.at(-1).extra = i.s; continue; }
      if (/^\(/.test(i.s) || open) { vorm += i.s; open = !vorm.endsWith(')'); if (!open) { uit.push({ naam: naam.join(' '), vorm }); naam = []; vorm = ''; } } else naam.push(i.s);
    }
    if (naam.length || vorm) over++;
    for (const u of uit) { if (u.extra) continue; if (!Object.values(KORT).includes(dag)) { over++; continue; } (A['tennis-' + dag] ??= []).push(jeugd ? jeugdSoort(u.naam) : tennisSoort(u.naam, u.vorm, dag)); }
  });
  if (!Object.keys(A).length) return { fout: 'Er zijn geen competitiesoorten herkend. Pas het aanbod met de hand aan.' };
  if (over) let_.push('Een deel van het bestand is niet herkend, of hoort bij een dag die niet in de app zit. Vergelijk de lijst met de pdf.');
  const szn = [/voorjaar/i.test(titel) && 'vj', /zomer/i.test(titel) && 'zm', /najaar/i.test(titel) && 'nj'].filter(Boolean);
  return { wat: 'aanbod', sport: 'tennis', groep: jeugd ? 'jeugd' : 'senioren', szn, jaar: +(titel.match(/\b20\d\d\b/) || [0])[0], A, let_ };
}
function padelAanbod(l, titel) {
  const A = {}, let_ = []; let mis = 0;
  for (const r of regels(l)) {
    const m = r.t.match(/\b(vrijdag|zaterdag|zondag)(?:avond|middag|ochtend)?\s+((?:\S+ )?padel\b.*?)\**\s+(\d+\s?\+|alle leeftijden|t\/m \d+(?: jaar)?)/i);
    if (!m) { if (/\bpadel (dames|heren|gemengd|vrijdag|zaterdag|zondag|jeugd)\b/i.test(r.t) && !/\*niet|spelen/i.test(r.t)) mis++; continue; }
    const dag = m[1].toLowerCase(), D = hoofd(dag), n = net(m[2].replace(/\*/g, '')), alle = /alle/i.test(m[3]), lt = alle ? '' : net(m[3].replace(/ jaar/i, '').replace(/\s\+/, '+')), j = (n.match(/expert|experience/i) || [''])[0];
    (A['padel-' + KORT[dag]] ??= []).push(j || /jeugd/i.test(n) ? [`${n}, ${/^t/.test(lt) ? lt + ' jaar' : lt || 'alle leeftijden'}`, net(`jeugd ${j ? hoofd(j.toLowerCase()) : ''}`), lt] : /dames/i.test(n) ? [`Padel Dames ${D}, ${lt || 'alle leeftijden'}`, 'DD', lt] : /heren/i.test(n) ? [`Padel Heren ${D}, ${lt || 'alle leeftijden'}`, 'HD', lt] : [`Padel ${D}, gemengd (alle combinaties), ${lt || 'alle leeftijden'}`, 'Gemengd', lt]);
  }
  if (!Object.keys(A).length) return { fout: 'Er zijn geen competitiesoorten herkend. Pas het aanbod met de hand aan.' };
  if (mis) let_.push('Niet elke regel is herkend. Vergelijk de lijst met de pdf.');
  return { wat: 'aanbod', sport: 'padel', groep: 'padel', szn: ['vj', 'zm', 'nj'], jaar: +(titel.match(/\b20\d\d\b/) || [0])[0], A, let_ };
}

window.leesKnltbPdf = async (bestand) => {
  const naam = bestand.name;
  try {
    if (!/\.pdf$/i.test(naam) && bestand.type !== 'application/pdf') return { naam, fout: 'Dit is geen pdf. Een plaatje kan de app niet lezen.' };
    const l = await woorden(bestand); if (l.length < 8) return { naam, fout: 'In dit bestand zit geen leesbare tekst, het is een plaatje. Pas de gegevens met de hand aan.' };
    const t = regels(l).map((r) => r.t), alles = t.join('\n'), kop = t.filter((r) => /\b(aanbod|competitie)\b|competitie/i.test(r)).slice(0, 4).join(' ');
    if (/^data\b.*competitie/im.test(alles)) return { naam, ...speeldata(l) };
    const titel = t.find((r) => /\baanbod\b.*(competitie|padel)/i.test(r)); if (!titel) return { naam, fout: 'Dit bestand is niet herkend als speeldata of aanbod van de KNLTB.' };
    if (/padel/i.test(titel)) return { naam, ...padelAanbod(l, titel) };
    const onder = t.find((r) => /^(jeugd|senioren)\b/i.test(r)) || kop; if (/regiona/i.test(onder)) return { naam, fout: 'Dit is het regionale aanbod. Gebruik het bestand met het landelijke aanbod.' };
    return { naam, ...tennisAanbod(l, titel + ' ' + onder) };
  } catch (e) { console.error(e); return { naam, fout: 'Dit bestand kon niet worden gelezen. Controleer je verbinding of probeer het opnieuw.' }; }
};
}
