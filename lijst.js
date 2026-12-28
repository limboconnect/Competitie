// Maakt de stickers voor de ballen en de lijst met bijdragen voor de penningmeester als pdf. Alle gegevens komen uit de app en worden meegegeven in g.
window.maakLijst = async (g) => {
  const nav = '#0c5588', inkt = '#10202e', grijs = '#5b6b78', lijn = '#d7dfe5', L = 18, B = 174, ONDER = 279, K = [50, 38, 46, 21, 19];
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const b64 = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  for (const [f, n, st] of [['Barlow-400', 'Barlow', 'normal'], ['Barlow-600', 'Barlow', 'bold'], ['Oswald-500', 'Oswald', 'normal']]) { doc.addFileToVFS(`${f}.ttf`, await b64(`lib/fonts/${f}.ttf`)); doc.addFont(`${f}.ttf`, n, st); }
  doc.setProperties({ title: g.titel, author: 'TPV Voerendaal' }); doc.setLanguage('nl');
  let y = 14; const RB = L + K[0] + K[1] + K[2] + K[3] - 2;
  const font = (z = 11, vet = false, kl = inkt, fam = 'Barlow') => { doc.setFont(fam, vet ? 'bold' : 'normal'); doc.setFontSize(z); doc.setTextColor(kl); };
  const past = (s, b) => { s = String(s); if (doc.getTextWidth(s) <= b) return s; while (s && doc.getTextWidth(s + '…') > b) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  doc.addImage(`data:image/png;base64,${await b64('logo.png')}`, 'PNG', L, y, 19, 19);
  font(21, false, nav, 'Oswald'); doc.text(g.titel, L + 24, y + 9); font(11, false, grijs); doc.text(`TPV Voerendaal, stand van ${g.stand}`, L + 24, y + 15.5);
  y += 23; doc.setDrawColor(nav); doc.setLineWidth(0.8); doc.line(L, y, L + B, y); y += 5;
  g.totaal.forEach(([l, v, u], i) => { const w = 55.4, x = L + i * (w + 3.9); doc.setFillColor('#eef1f3'); doc.roundedRect(x, y, w, 20, 2.5, 2.5, 'F'); font(10); doc.text(l, x + 4, y + 5.6); font(16, false, nav, 'Oswald'); doc.text(v, x + 4, y + 12.4); font(9.5, false, grijs); doc.text(u, x + 4, y + 17); });
  y += 26; font(11); for (const r of doc.splitTextToSize(g.uitleg, B)) { doc.text(r, L, y); y += 5.2; }
  const kop = (t) => { doc.setFillColor(nav); doc.rect(L, y, B, 7, 'F'); font(10.5, true, '#ffffff'); doc.text(t, L + 2.5, y + 4.9); doc.text('Categorie', L + K[0] + 2, y + 4.9); doc.text('Aanvoerder', L + K[0] + K[1] + 2, y + 4.9); doc.text('Bijdrage', RB, y + 4.9, { align: 'right' }); doc.text('Betaald', L + B - K[4] / 2, y + 4.9, { align: 'center' }); y += 7; };
  const nieuw = () => { doc.addPage(); y = 18; };
  for (const c of g.groepen) {
    y += 2; if (y + 7 + Math.min(c.rijen.length, 2) * 7 + 7 > ONDER) nieuw(); kop(c.titel);
    c.rijen.forEach((r, i) => {
      if (y + 7 + (i === c.rijen.length - 1 ? 8 : 0) > ONDER) { nieuw(); kop(`${c.titel}, vervolg`); }
      font(10.5, true); doc.text(past(r.team, K[0] - 4), L + 2.5, y + 4.8); font(10.5); { let z = 10.5; while (z > 8 && doc.getTextWidth(r.cat || '') > K[1] - 3) font(z -= 0.5); } doc.text(past(r.cat || '', K[1] - 3), L + K[0] + 2, y + 4.8); font(10.5, false, r.wie ? inkt : grijs); doc.text(past(r.wie || 'nog niet bekend', K[2] - 3), L + K[0] + K[1] + 2, y + 4.8);
      font(10.5); doc.text(r.bedrag, RB, y + 4.8, { align: 'right' });
      const x = L + B - K[4] / 2 - 2.1; doc.setDrawColor('#526371'); doc.setLineWidth(0.35); doc.roundedRect(x, y + 1.4, 4.2, 4.2, 0.8, 0.8, 'S');
      if (r.betaald) { doc.setDrawColor('#2f7d32'); doc.setLineWidth(0.7); doc.lines([[1, 1.1], [1.8, -2.3]], x + 0.75, y + 3.5); }
      y += 7; doc.setDrawColor(lijn); doc.setLineWidth(0.2); doc.line(L, y, L + B, y);
    });
    font(10.5, true); doc.text(c.samen, L + 2.5, y + 5); doc.text(c.bedrag, RB, y + 5, { align: 'right' }); y += 8;
  }
  const N = doc.getNumberOfPages(); for (let i = 1; i <= N; i++) { doc.setPage(i); font(9, false, grijs); doc.text(g.titel, L, 289); doc.text(`${i} van ${N}`, L + B, 289, { align: 'right' }); }
  return { blob: doc.output('blob'), n: N };
};

// Stickers voor op de draagzakken: 8 op een A4, elk 99,1 x 67,7 mm.
window.maakStickers = async (g) => {
  const W = 99.1, H = 67.7, inkt = '#10202e', kleur = { tennis: '#bd4a24', padel: '#2272b4' };
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const b64 = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  for (const [f, n, st] of [['Barlow-400', 'Barlow', 'normal'], ['Barlow-600', 'Barlow', 'bold'], ['Oswald-500', 'Oswald', 'normal']]) { doc.addFileToVFS(`${f}.ttf`, await b64(`lib/fonts/${f}.ttf`)); doc.addFont(`${f}.ttf`, n, st); }
  const logo = `data:image/png;base64,${await b64('logo.png')}`;
  doc.setProperties({ title: g.titel, author: 'TPV Voerendaal' }); doc.setLanguage('nl'); doc.viewerPreferences({ PrintScaling: 'None' });
  const font = (z, vet, kl, fam = 'Barlow') => { doc.setFont(fam, vet ? 'bold' : 'normal'); doc.setFontSize(z); doc.setTextColor(kl); };
  const past = (s, b, z, min, vet, kl, fam) => { font(z, vet, kl, fam); while (z > min && doc.getTextWidth(s) > b) font(--z, vet, kl, fam); while (s.length > 2 && doc.getTextWidth(s) > b) s = s.replace(/…$/, '').slice(0, -1) + '…'; return s; };
  g.l.forEach((t, i) => {
    if (i && i % 8 === 0) doc.addPage();
    const x = 4.65 + (i % 2) * 101.6, y = 13.1 + Math.floor((i % 8) / 2) * H, k = kleur[t.sport], l = x + 6, r = x + W - 6, br = r - 26 - 3 - l;
    doc.addImage(logo, 'PNG', l, y + 5, 12, 12, 'logo', 'FAST'); const c = past(t.comp, r - l - 15, 14, 9, true, k); doc.text(c, l + 15, y + 12.7);
    doc.setFillColor(k); doc.rect(l, y + 19.4, r - l, 0.8, 'F'); doc.roundedRect(r - 26, y + 25.5, 26, 25.5, 3, 3, 'F');
    font(42, false, '#ffffff', 'Oswald'); doc.text(String(t.n), r - 13, y + 41.3, { align: 'center' }); font(11.5, true, '#ffffff'); doc.text(t.n === 1 ? 'blik' : 'blikken', r - 13, y + 47.4, { align: 'center' });
    let z = 34; font(z, false, inkt, 'Oswald'); while (z > 22 && doc.getTextWidth(t.team) > br) font(--z, false, inkt, 'Oswald');
    // Past de naam niet op één regel, dan over twee regels.
    let rs = [t.team]; if (doc.getTextWidth(t.team) > br) { const w = (t.team.match(/[^ -]+[ -]*/g) || [t.team]), b = (s) => doc.getTextWidth(s.trim()); let beste = 1; for (let j = 1; j < w.length; j++) { const m = (q) => Math.max(b(w.slice(0, q).join('')), b(w.slice(q).join(''))); if (m(j) < m(beste)) beste = j; } rs = w.length > 1 ? [w.slice(0, beste).join('').trim(), w.slice(beste).join('').trim()] : rs; while (z > 12 && rs.some((s) => doc.getTextWidth(s) > br)) font(--z, false, inkt, 'Oswald'); rs = rs.map((s) => past(s, br, z, z, false, inkt, 'Oswald')); }
    font(z, false, inkt, 'Oswald'); rs.forEach((s, j) => doc.text(s, l, y + 39.5 - (rs.length - 1 - j) * z * 0.42));
    if (t.cat) { const c = past(t.cat, br, 13, 9, true, k); doc.text(c, l, y + 46.3); }
    if (t.wie) { font(8.5, false, inkt); const a = past(doc.getTextWidth(`Aanvoerder: ${t.wie}`) > br ? t.wie : `Aanvoerder: ${t.wie}`, br, 11.5, 8.5, false, inkt); doc.text(a, l, y + (t.cat ? 52.3 : 46.5)); }
    font(9.5, false, '#526371'); doc.text(g.voet, l, y + 60);
  });
  return { blob: doc.output('blob'), n: doc.getNumberOfPages() };
};

// Poster op A4 met een QR-code naar het inschrijfformulier.
window.maakPoster = async (g) => {
  const nav = '#0c5588', inkt = '#10202e', bal = '#d8ee3f', M = 105;
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const b64 = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  for (const [f, n, st] of [['Barlow-400', 'Barlow', 'normal'], ['Barlow-600', 'Barlow', 'bold'], ['Oswald-500', 'Oswald', 'normal']]) { doc.addFileToVFS(`${f}.ttf`, await b64(`lib/fonts/${f}.ttf`)); doc.addFont(`${f}.ttf`, n, st); }
  doc.setProperties({ title: `Inschrijven ${g.comp}`, author: 'TPV Voerendaal' }); doc.setLanguage('nl');
  const t = (s, y, z, kl = inkt, vet = false, fam = 'Barlow', b = 180) => { doc.setFont(fam, vet ? 'bold' : 'normal'); doc.setFontSize(z); while (z > 9 && doc.getTextWidth(s) > b) doc.setFontSize(z -= 0.5); doc.setTextColor(kl); doc.text(s, M, y, { align: 'center' }); };
  doc.setFillColor(nav); doc.rect(0, 0, 210, 92, 'F');
  doc.addImage(`data:image/png;base64,${await b64('logo.png')}`, 'PNG', M - 17, 10, 34, 34);
  t('Speel je mee?', 64, 46, '#ffffff', false, 'Oswald'); t(`Schrijf je team in voor de ${g.comp}`, 79, 19, '#ffffff', true);
  const q = window.qrcode(0, 'M'); q.addData(g.link); q.make();
  const n = q.getModuleCount(), Z = 92, k = Z / n, x = M - Z / 2, y = 104; doc.setFillColor('#000000');
  for (let r = 0; r < n; r++) for (let c = 0; c < n;) { if (!q.isDark(r, c)) { c++; continue; } let e = c; while (e < n && q.isDark(r, e)) e++; doc.rect(x + c * k, y + r * k, (e - c) * k, k + 0.02, 'F'); c = e; }
  t('Scan de code met de camera van je telefoon', 209, 19, inkt, true);
  t('Vul als aanvoerder het formulier in voor je hele team en verstuur de mail.', 218, 14);
  if (g.tot) { doc.setFillColor(bal); doc.roundedRect(25, 226, 160, 17, 3, 3, 'F'); t(`Inschrijven kan tot en met ${g.tot}`, 237, 18, '#1b2a10', true, 'Barlow', 150); }
  t('Geen team, maar wel zin om te spelen? Stuur een mail.', 257, 14, inkt, true);
  g.mail.forEach((s, i) => t(s, 265 + i * 6.5, 14, nav));
  t('TPV Voerendaal', 287, 10, '#526371');
  return { blob: doc.output('blob'), n: 1 };
};
