// Maakt de lijst met bijdragen voor de penningmeester als pdf. Alle gegevens komen uit de app en worden meegegeven in g.
window.maakLijst = async (g) => {
  const nav = '#0c5588', inkt = '#10202e', grijs = '#5b6b78', lijn = '#d7dfe5', L = 18, B = 174, ONDER = 279, K = [58, 66, 26, 24];
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const b64 = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  for (const [f, n, st] of [['Barlow-400', 'Barlow', 'normal'], ['Barlow-600', 'Barlow', 'bold'], ['Oswald-500', 'Oswald', 'normal']]) { doc.addFileToVFS(`${f}.ttf`, await b64(`lib/fonts/${f}.ttf`)); doc.addFont(`${f}.ttf`, n, st); }
  doc.setProperties({ title: g.titel, author: 'TPV Voerendaal' }); doc.setLanguage('nl');
  let y = 14;
  const font = (z = 11, vet = false, kl = inkt, fam = 'Barlow') => { doc.setFont(fam, vet ? 'bold' : 'normal'); doc.setFontSize(z); doc.setTextColor(kl); };
  const past = (s, b) => { s = String(s); if (doc.getTextWidth(s) <= b) return s; while (s && doc.getTextWidth(s + '…') > b) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  doc.addImage(`data:image/png;base64,${await b64('logo.png')}`, 'PNG', L, y, 19, 19);
  font(21, false, nav, 'Oswald'); doc.text(g.titel, L + 24, y + 9); font(11, false, grijs); doc.text(`TPV Voerendaal, stand van ${g.stand}`, L + 24, y + 15.5);
  y += 23; doc.setDrawColor(nav); doc.setLineWidth(0.8); doc.line(L, y, L + B, y); y += 5;
  g.totaal.forEach(([l, v, u], i) => { const w = 55.4, x = L + i * (w + 3.9); doc.setFillColor('#eef1f3'); doc.roundedRect(x, y, w, 20, 2.5, 2.5, 'F'); font(10); doc.text(l, x + 4, y + 5.6); font(16, false, nav, 'Oswald'); doc.text(v, x + 4, y + 12.4); font(9.5, false, grijs); doc.text(u, x + 4, y + 17); });
  y += 26; font(11); for (const r of doc.splitTextToSize(g.uitleg, B)) { doc.text(r, L, y); y += 5.2; }
  const kop = (t) => { doc.setFillColor(nav); doc.rect(L, y, B, 7, 'F'); font(10.5, true, '#ffffff'); doc.text(t, L + 2.5, y + 4.9); doc.text('Aanvoerder', L + K[0] + 2, y + 4.9); doc.text('Bijdrage', L + K[0] + K[1] + K[2] - 2, y + 4.9, { align: 'right' }); doc.text('Betaald', L + B - K[3] / 2, y + 4.9, { align: 'center' }); y += 7; };
  const nieuw = () => { doc.addPage(); y = 18; };
  for (const c of g.groepen) {
    y += 2; if (y + 7 + Math.min(c.rijen.length, 2) * 7 + 7 > ONDER) nieuw(); kop(c.titel);
    c.rijen.forEach((r, i) => {
      if (y + 7 + (i === c.rijen.length - 1 ? 8 : 0) > ONDER) { nieuw(); kop(`${c.titel}, vervolg`); }
      font(10.5, true); doc.text(past(r.team, K[0] - 4), L + 2.5, y + 4.8); font(10.5, false, r.wie ? inkt : grijs); doc.text(past(r.wie || 'nog niet bekend', K[1] - 4), L + K[0] + 2, y + 4.8);
      font(10.5); doc.text(r.bedrag, L + K[0] + K[1] + K[2] - 2, y + 4.8, { align: 'right' });
      const x = L + B - K[3] / 2 - 2.1; doc.setDrawColor('#526371'); doc.setLineWidth(0.35); doc.roundedRect(x, y + 1.4, 4.2, 4.2, 0.8, 0.8, 'S');
      if (r.betaald) { doc.setDrawColor('#2f7d32'); doc.setLineWidth(0.7); doc.lines([[1, 1.1], [1.8, -2.3]], x + 0.75, y + 3.5); }
      y += 7; doc.setDrawColor(lijn); doc.setLineWidth(0.2); doc.line(L, y, L + B, y);
    });
    font(10.5, true); doc.text(c.samen, L + 2.5, y + 5); doc.text(c.bedrag, L + K[0] + K[1] + K[2] - 2, y + 5, { align: 'right' }); y += 8;
  }
  const N = doc.getNumberOfPages(); for (let i = 1; i <= N; i++) { doc.setPage(i); font(9, false, grijs); doc.text(g.titel, L, 289); doc.text(`${i} van ${N}`, L + B, 289, { align: 'right' }); }
  return { blob: doc.output('blob'), n: N };
};
