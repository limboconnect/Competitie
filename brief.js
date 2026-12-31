// Maakt de aanvoerdersbrief als pdf. Alle gegevens komen uit de app en worden meegegeven in g.
// Hier staan alleen de algemene teksten: geen namen, adressen of rekeningnummers.
window.maakBrief = async (g) => {
  const nav = '#0c5588', inkt = '#10202e', grijs = '#5b6b78', lijn = '#d7dfe5', bal = '#d8ee3f', kleur = { tennis: '#bd4a24', padel: '#2272b4' };
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const b64 = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  for (const [f, n, st] of [['Barlow-400', 'Barlow', 'normal'], ['Barlow-600', 'Barlow', 'bold'], ['Oswald-500', 'Oswald', 'normal']]) { doc.addFileToVFS(`${f}.ttf`, await b64(`lib/fonts/${f}.ttf`)); doc.addFont(`${f}.ttf`, n, st); }
  const logo = `data:image/png;base64,${await b64('logo.png')}`;
  doc.setProperties({ title: `Aanvoerdersbrief ${g.sz} ${g.jaar}`, author: 'TPV Voerendaal' }); doc.setLanguage('nl');
  const L = 18, B = 174, ONDER = 279, PT = 0.3528; let y = 0;
  const font = (z = 11, vet = false, kl = inkt, fam = 'Barlow') => { doc.setFont(fam, vet ? 'bold' : 'normal'); doc.setFontSize(z); doc.setTextColor(kl); };
  const nieuw = () => { doc.addPage(); doc.setFillColor(nav); doc.rect(0, 0, 210, 5, 'F'); y = 18; };
  const plek = (h) => { if (y + h > ONDER) nieuw(); };
  // Tekst met **vet** en [tekst](link), over meer regels verdeeld.
  const regels = (s, w, z) => {
    const st = []; for (const m of String(s).matchAll(/\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)|([^*[]+|[*[])/g)) st.push(m[1] ? { t: m[1], v: 1 } : m[2] ? { t: m[2], u: m[3] } : { t: m[4] });
    const uit = [[]]; let x = 0, lijm = true;
    for (const p of st) for (const wd of p.t.split(/( +)/)) {
      if (!wd) continue; if (/^ +$/.test(wd)) { lijm = false; continue; }
      font(z, p.v); const sp = lijm || !uit.at(-1).length ? 0 : doc.getTextWidth(' '), br = doc.getTextWidth(wd);
      if (uit.at(-1).length && x + sp + br > w && !lijm) { uit.push([]); x = 0; uit.at(-1).push({ ...p, t: wd, x: 0, br }); x = br; } else { uit.at(-1).push({ ...p, t: wd, x: x + sp, br }); x += sp + br; }
      lijm = true;
    }
    return uit;
  };
  const zet = (rs, x0, z, kl = inkt, rh = z * PT * 1.36) => { for (const r of rs) { for (const d of r) { font(z, d.v, d.u ? '#0c5588' : kl); doc.text(d.t, x0 + d.x, y + z * PT); if (d.u) { doc.setDrawColor(nav); doc.setLineWidth(0.15); doc.line(x0 + d.x, y + z * PT + 0.6, x0 + d.x + d.br, y + z * PT + 0.6); doc.link(x0 + d.x, y, d.br, rh, { url: d.u }); } } y += rh; } };
  const hoogte = (s, w, z = 11) => regels(s, w, z).length * z * PT * 1.36;
  const p = (s, { z = 11, kl = inkt, na = 2.2 } = {}) => { const r = regels(s, B, z); plek(r.length * z * PT * 1.36); zet(r, L, z, kl); y += na; };
  const kop = (s, h = 16, z = 14.5) => { plek(h + 10); if (y > 18) y += 3.2; font(z, false, nav, 'Oswald'); doc.text(s, L, y + z * PT); y += z * PT + 2.4; };
  const lijst = (l, x0 = L, w = B) => { for (const s of l.filter(Boolean)) { const r = regels(s, w - 5, 11); plek(r.length * 5.3); doc.setFillColor(inkt); doc.circle(x0 + 1.3, y + 2.6, 0.55, 'F'); zet(r, x0 + 5, 11); y += 0.9; } y += 1.2; };
  // Tabel: kolommen als [kop, breedte, uitlijning]. De kop komt op elke nieuwe pagina terug.
  const tabel = (kol, rijen, { kl = nav, x0 = L, z = 10.5 } = {}) => {
    const w = kol.reduce((n, k) => n + k[1], 0), kopr = () => { doc.setFillColor(kl); doc.rect(x0, y, w, 7, 'F'); let x = x0; for (const [t, b, a] of kol) { font(z, true, '#ffffff'); doc.text(t, a === 'r' ? x + b - 2 : x + 2, y + 4.9, { align: a === 'r' ? 'right' : 'left' }); x += b; } y += 7; };
    plek(7 + Math.min(rijen.length, 2) * 7); kopr();
    for (const r of rijen) {
      const cel = r.map((c, i) => regels(c || '', kol[i][1] - 4, z)), h = Math.max(...cel.map((c) => c.length)) * z * PT * 1.3 + 2.4; if (y + h > ONDER) { nieuw(); kopr(); }
      const y0 = y; let x = x0; cel.forEach((c, i) => { y = y0 + 1.1; if (kol[i][2] === 'r') { font(z); doc.text(String(r[i]), x + kol[i][1] - 2, y + z * PT, { align: 'right' }); } else zet(c, x + 2, z, inkt, z * PT * 1.3); x += kol[i][1]; });
      y = y0 + h; doc.setDrawColor(lijn); doc.setLineWidth(0.2); doc.line(x0, y, x0 + w, y);
    }
    y += 3;
  };
  const blok = (x, yy, v) => { const b = 6.8, h = 5.4, [vul, tekst] = { T: [bal, inkt], '*': [kleur.tennis, '#ffffff'], U: ['#ffffff', inkt], V: ['#dfe6ec', inkt], '?': ['#ffffff', grijs] }[v[0]]; doc.setFillColor(vul); doc.setDrawColor(v === 'U' ? '#b9c5cf' : vul); doc.setLineWidth(0.25); doc.roundedRect(x - b / 2, yy, b, h, 1.3, 1.3, 'FD'); font(9.5, true, tekst); doc.text(v[0] === '*' ? v[1] : v, x, yy + 3.9, { align: 'center' }); };
  const T = g.wie.includes('tennis'), P = g.wie.includes('padel');

  // ---- De brief ----
  doc.setFillColor(nav); doc.rect(0, 0, 210, 36, 'F'); doc.addImage(logo, 'PNG', L, 7, 22, 22);
  font(22, false, '#ffffff', 'Oswald'); doc.text('Informatie voor aanvoerders', L + 28, 18.5); font(12, false, '#ffffff'); doc.text(`${g.sz[0].toUpperCase()}${g.sz.slice(1)} ${g.jaar}, ${g.wie.join(' en ')}`, L + 28, 25.5); y = 44;
  p('Beste aanvoerder,'); p(`De ${g.sz} begint bijna. Fijn dat je dit voor je team op je neemt. In deze brief lees je wat je vooraf regelt en hoe een speeldag bij ons verloopt. Deel de informatie ook met je teamgenoten.`, { na: 3 });
  const voor = ['**Kantinedienst:** kijk in bijlage 2 wanneer jullie zijn ingedeeld en geef dat door aan je team.', `**Bijdrage:** maak de bijdrage voor je team over vóór **${g.betaal}**.`, `**Ballen:** haal de ballen op **${g.ballen}** op bij het park. Kun je niet, vraag dan een teamgenoot.`, '**Speeldagen:** houd ook de inhaaldagen vrij. Alle data staan in bijlage 1.'];
  const vh = 12.5 + voor.reduce((n, s) => n + hoogte(s, B - 13) + 0.9, 0); doc.setFillColor('#f3f7fa'); doc.setDrawColor('#cfd8df'); doc.setLineWidth(0.25); doc.roundedRect(L, y, B, vh, 3, 3, 'FD');
  font(14.5, false, nav, 'Oswald'); doc.text('Dit regel je vooraf', L + 4, y + 7.4); y += 10.2; lijst(voor, L + 4, B - 8); y += 1.6;
  kop('Speelschema en starttijden'); p('Je speelschema en de starttijden staan op [MijnKNLTB](https://mijnknltb.toernooi.nl/). Je team staat op de homepagina zodra je bent ingelogd. **De starttijden kunnen tot een week voor de speeldag nog veranderen.** Kijk daarom een paar dagen van tevoren nog even.');
  const banen = [g.tvr && '**Tennis op vrijdagavond:** de wedstrijden beginnen om ' + g.t.tvr + ' uur. We vragen alle teams om op tijd aanwezig te zijn, zodat we op tijd kunnen starten en de avond voor iedereen prettig verloopt.', g.pvr && '**Padel op vrijdagavond:** elk team krijgt 1 baan. Soms blijft er een baan leeg. Die houden we bewust vrij voor leden die geen competitie spelen.', g.pwe && '**Padel op zaterdag en zondag:** elk team krijgt 2 banen. Er starten ' + g.t.ronde + '.', ...g.klimmen.map((k) => `**Bij ${k.park}:** op ${k.d} speelt team ${k.t} daar de thuiswedstrijd.${k.adres ? ' Het adres is ' + k.adres + '.' : ''} Neem dan zelf de hapjes mee.`)].filter(Boolean);
  if (banen.length) { kop('Banen'); lijst(banen); }
  kop('Wedstrijd verplaatsen'); p('Dat kan alleen volgens de regels van de KNLTB:', { na: 1 }); lijst(g.regels); p('Wil je een wedstrijd verplaatsen? Overleg dan eerst met ons en zet de afspraak met de tegenstander op de mail of app.');
  kop('Ontvangst en drankjes'); p('Bij een thuiswedstrijd heten we de tegenstander bij aankomst welkom met koffie of thee. Dat eerste drankje is van de club. Voor de andere drankjes krijgt elk team een drankenkaart. Reken die na afloop af bij het team dat kantinedienst heeft.');
  kop('Hapjes en keuken'); p('Elk team zorgt na de wedstrijd zelf voor de hapjes. Maak ze het liefst thuis klaar, want er spelen vaak veel teams tegelijk thuis.', { na: 1 }); lijst(["Frituren en pizza's afbakken mag niet in onze keuken.", 'Ruim op wat jullie hebben gebruikt en laat de keuken netjes achter.', 'Spoel servies eerst af en zet het daarna in de vaatwasser.']);
  kop('Kantinedienst'); p('Alleen teams die zijn ingepland, draaien kantinedienst. Het schema staat in bijlage 2.', { na: 1 });
  lijst([`Zorg dat jullie met **${g.t.pers}** zijn.`, g.vr && '**Vrijdagavond:** het eerste team staat er van ' + g.t.vo + ' tot ' + g.t.vw + ' uur. Daarna neemt een ander team het over tot het einde van de avond.', ...(g.we ? g.t.kweek.map(([d, o, w]) => `**${d}:** openen om ${o} uur, overname om ${w} uur.`) : []), `**Openen:** het team dat opent, haalt vooraf de sleutel en de kantine-envelop op${g.ophalen ? ` bij ${g.ophalen}` : ''}.`, `**Afsluiten:** het laatste team vult de kantine-envelop in en levert die samen met de sleutel in${g.inleveren ? ` bij ${g.inleveren}` : ''}.`, '**Eén team thuis:** speelt er op een dag maar één team thuis, dan opent en sluit dat team.', '**Let op:** de kantinedienst kan al in de KNLTB ClubApp staan. Kijk dit goed na, ook voor het ophalen van de envelop.']);
  if (g.jeugd) { kop('Jeugdteams'); p('Bij jeugdteams moet van de KNLTB **altijd een begeleider van minstens 18 jaar** aanwezig zijn, bijvoorbeeld een ouder. Het vervoer naar uitwedstrijden regelen jullie zelf.'); }
  kop('Competitiebijdrage', 40); p('Je betaalt de bijdrage in één keer voor het hele team en verrekent die zelf met je teamgenoten.');
  const cols = g.wie.filter((s) => g.bijdrage[s].length); plek(9 + Math.max(...cols.map((s) => g.bijdrage[s].length)) * 6.8);
  const by = y; let ey = y; cols.forEach((s, i) => { y = by; tabel([[s[0].toUpperCase() + s.slice(1), 54], ['Per team', 28, 'r']], g.bijdrage[s], { kl: kleur[s], x0: L + i * 92 }); ey = Math.max(ey, y); }); y = ey;
  p(`Maak het bedrag vóór **${g.betaal}** over op **${g.rek}**, ten name van Tennis- en padelvereniging Voerendaal. Vermeld **${g.sz}** en de naam van de aanvoerder.${g.meer ? ' Ben je aanvoerder van meer teams? Maak de bijdrage dan per team apart over, met de categorie erbij.' : ''}`);
  p('Komt een team niet opdagen of trekt het zich terug, dan kan de KNLTB een boete geven. Die verhaalt de club op de leden van het team.');
  kop('Opstelling, uitslagen en fair play', 30); p('Voer na afloop van de speeldag meteen de uitslagen in. Speel je uit, controleer ze dan voordat je het park verlaat. Fair play staat bij ons hoog in het vaandel, op en naast de baan.');
  const t = 'https://www.tennis.nl/alles-over-tennis/', n = 'https://www.nlpadel.nl/alles-over-padel/speel-padel/';
  tabel([['Onderwerp', 74], ...(T ? [['Tennis', 50]] : []), ...(P ? [['Padel', 50]] : [])], [
    ['Teamopstelling invoeren', `[tennis.nl](${t}competitie/teamopstelling/)`, `[nlpadel.nl](${n}competitie/teamopstelling/)`],
    ['Uitslagen invoeren', `[tennis.nl](${t}competitie/uitslagen-invoeren/)`, `[nlpadel.nl](${n}competitie/uitslagen-invoeren/)`],
    ['Regels voor invallers', '[Uitleg (pdf)](https://media.knltb.nl/media/bj4imsh5/uitleg-invallen-in-ander-team.pdf)', '[Uitleg (pdf)](https://media.knltb.nl/media/di2cne0p/uitleg-invallen-in-een-ander-team-padel.pdf)'],
    ['Wedstrijdbulletin en downloads', `[tennis.nl](${t}competitie/downloads/)`, `[nlpadel.nl](${n}competitie/downloads/)`],
    ['Fair play', `[tennis.nl](${t}regelgeving-fair-play/fair-play/)`, `[nlpadel.nl](${n}fair-play/)`],
  ].map((r) => [r[0], ...(T ? [r[1]] : []), ...(P ? [r[2]] : [])]));
  if (g.extra) { kop('Verder nog'); for (const s of g.extra.split(/\n+/)) p(s.replace(/[*[\]]/g, '')); }
  if (g.contact.length) { kop('Vragen?'); lijst(g.contact.map(([s, c]) => `**${s}:** ${c}`)); }
  plek(18); y += 1; p('We wensen jullie een gezellige en sportieve competitie. Succes allemaal!'); p('De competitieleiding van TPV Voerendaal');

  // ---- Bijlage 1: speelschema ----
  nieuw(); kop('Bijlage 1: speelschema', 16, 17); p('Tegenstanders en starttijden staan op MijnKNLTB.', { z: 10, kl: grijs });
  { let x = L; for (const [v, s] of [['T', 'thuis'], ...g.uitw.filter(([k]) => g.schema.some((c) => c.rijen.some((r) => r.v.includes(k)))).map(([k, n]) => [k, 'thuis, maar bij ' + n]), ['U', 'uit'], ...(g.schema.some((c) => c.rijen.some((r) => r.v.includes('V'))) ? [['V', 'verplaatst']] : []), ...(g.schema.some((c) => c.rijen.some((r) => r.v.includes('?'))) ? [['?', 'nog niet bekend']] : [])]) { blok(x + 3.4, y, v); font(10, false, grijs); doc.text(s, x + 8.5, y + 3.9); x += 14 + doc.getTextWidth(s); } y += 8; }
  for (const c of g.schema) {
    const nb = 62, kb = Math.min(15, (B - nb) / c.data.length), rh = 9.6, kopr = () => { doc.setFillColor(kleur[c.sport]); doc.rect(L, y, B, 9.6, 'F'); font(10, true, '#ffffff'); doc.text('Team', L + 2, y + 6.2); c.data.forEach((d, i) => { const x = L + nb + kb * (i + 0.5); doc.text(String(d[0]), x, y + 4.1, { align: 'center' }); font(9, false, '#ffffff'); doc.text(d[1], x, y + 7.9, { align: 'center' }); font(10, true, '#ffffff'); }); y += 9.6; };
    kop(c.titel, 20 + Math.min(c.rijen.length, 3) * rh, 13); kopr();
    for (const r of c.rijen) { if (r.kop) { if (y + 6.4 + rh > ONDER) { nieuw(); kopr(); } doc.setFillColor('#f7e4dc'); doc.rect(L, y, B, 6.4, 'F'); font(9.5, true, kleur[c.sport]); doc.text(r.kop, L + 2, y + 4.4); y += 6.4; continue; } if (y + rh > ONDER) { nieuw(); kopr(); } font(10.5, true); doc.text(doc.splitTextToSize(r.n, nb - 3)[0], L + 2, y + 4.1); font(8.6, false, grijs); doc.text(doc.splitTextToSize(r.s, nb - 3)[0] || '', L + 2, y + 7.8); r.v.forEach((v, i) => { if (v) blok(L + nb + kb * (i + 0.5), y + 2.1, v); }); y += rh; doc.setDrawColor(lijn); doc.setLineWidth(0.2); doc.line(L, y, L + B, y); }
    y += 1.8; if (c.inhaal) p(`Inhaaldagen: ${c.inhaal}.`, { z: 10, kl: grijs });
  }

  // ---- Bijlage 2: kantinedienst ----
  nieuw(); kop('Bijlage 2: kantinedienst', 16, 17); p('Dit schema geldt voor tennis en padel samen, want we delen één park.', { kl: grijs });
  if (g.kantine.length) tabel([['Datum', 42], ['Opent', 44], ['Ondersteunt', 44], ['Sluit af', 44]], g.kantine); else p('Het kantineschema volgt nog.');
  p('Kunnen jullie niet op je dag? Ruil dan met een ander team en geef het aan ons door.');

  // ---- Bijlage 3: banenschema ----
  if (g.banen.length) {
    nieuw(); kop('Bijlage 3: banenschema', 16, 17);
    for (const b of g.banen) {
      kop(b.titel, 30, 13); p(b.uitleg, { z: 10, kl: grijs });
      for (let i = 0; i < b.dagen.length; i += 2) {
        const paar = b.dagen.slice(i, i + 2), h = 7 + Math.max(...paar.map((d) => d.rijen.length)) * 5.8; plek(h + 4); const y0 = y;
        paar.forEach((d, k) => {
          const x = L + k * 89, w = 85; doc.setFillColor(kleur[b.sport]); doc.rect(x, y0, w, 7, 'F'); font(10.5, true, '#ffffff'); doc.text(d.d, x + 2.5, y0 + 4.9);
          d.rijen.forEach(([tn, v], q) => { const yy = y0 + 7 + q * 5.8; font(10); doc.text(doc.splitTextToSize(tn, w - (Array.isArray(v) ? v.length * 6.4 : doc.getTextWidth(v) + 2) - 5)[0], x + 2.5, yy + 4.1); if (Array.isArray(v)) v.forEach((m, j) => doc.text(String(m), x + w - 2.5 - (d.breed - 1 - j) * 6.4, yy + 4.1, { align: 'right' })); else doc.text(v, x + w - 2.5, yy + 4.1, { align: 'right' }); doc.setDrawColor(lijn); doc.setLineWidth(0.2); doc.line(x, yy + 5.8, x + w, yy + 5.8); });
        });
        y = y0 + h + 3.5;
      }
    }
  }
  const N = doc.getNumberOfPages(); for (let i = 1; i <= N; i++) { doc.setPage(i); font(9, false, grijs); doc.text(`TPV Voerendaal, ${g.sz} ${g.jaar}`, L, 289); doc.text(`${i} van ${N}`, L + B, 289, { align: 'right' }); }
  return { blob: doc.output('blob'), n: N };
};
