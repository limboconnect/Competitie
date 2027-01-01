# TPV competitie

App voor de competitieleiding van TPV Voerendaal: teams inschrijven, speeldagen, banenschema, kantinedienst, bijdragen en export naar Excel.

De app draait op GitHub Pages. De gegevens staan in Supabase en zijn alleen zichtbaar na inloggen. **Zet nooit namen, mailadressen of Excel-bestanden in deze repo: hij is openbaar.** Alleen de twee clubadressen voor de competitie staan erin, omdat het inschrijfformulier die nodig heeft.

## Eenmalig instellen

1. **Database:** open in Supabase de SQL Editor, plak `supabase/setup.sql` en klik op Run.
2. **Toegang:** voeg de mailadressen toe die erin mogen, in kleine letters:
   ```sql
   insert into public.leiding (email) values ('naam@voorbeeld.nl');
   ```
3. **Accounts:** maak bij Authentication, Users voor elk van die adressen een gebruiker aan met een wachtwoord en zet Auto Confirm aan.
4. **Zelf registreren uitzetten:** zet bij Authentication, in de instellingen voor aanmelden, "Allow new users to sign up" uit.
5. **Koppelen:** vul in `config.js` de Project URL en de publishable key in. Nooit de secret key.
6. **Online zetten:** GitHub, Settings, Pages, Deploy from a branch, `main` en `/ (root)`.

## Bestanden

| Bestand | Inhoud |
|---|---|
| `index.html` | de app |
| `koppeling.js` | inloggen en opslaan in Supabase |
| `handleiding.html` | handleiding, met afbeeldingen in `handleiding/` |
| `config.js` | adres en openbare sleutel van het Supabase-project |
| `supabase/setup.sql` | tabellen en toegangsregels |
| `supabase/aanbod.sql` | laat het inschrijfformulier de lijst met competities lezen, zit ook in `setup.sql` |
| `supabase/gezien.sql` | bewaart per persoon de laatste keer in de app, zit ook in `setup.sql` |
| `knltb.js` | leest de pdf-bestanden van de KNLTB, met `lib/pdf.min.js` (PDF.js van Mozilla, Apache 2.0) |
| `brief.js` | opmaak en vaste teksten van de aanvoerdersbrief |
| `inschrijven.html` | openbaar inschrijfformulier. Heeft geen toegang tot de database en maakt alleen een mail klaar. Seizoen en sluitingsdatum staan in de link (`?s=zm27&t=2027-02-15`) |
| `lijst.js` | opmaak van de lijst voor de penningmeester, de stickers voor de ballen en de poster met QR-code |
| `lib/` | supabase-js 2.120.0, ExcelJS 4.4.0, jsPDF 4.2.1, qrcode-generator 2.0.4 (MIT) en de lettertypen Barlow en Oswald (SIL Open Font License) |

## Versies

Het versienummer staat bovenaan in `koppeling.js`. Verhoog het bij elke wijziging, ook achter `koppeling.js?v=` in `index.html` en in `versie.txt`. De app kijkt in `versie.txt` of er een nieuwere versie is en laadt zichzelf dan opnieuw.

- **1.65.0** (1 januari 2027): onder je naam zie je wanneer de anderen de app voor het laatst gebruikten. Voer hiervoor één keer `supabase/gezien.sql` uit; bestaande gegevens blijven staan
- **1.64.2** (31 december 2026): twee mensen kunnen tegelijk hetzelfde team wijzigen zonder elkaars werk te overschrijven, waarschuwing bij een dubbel team, lettertypen op de eigen site
- **1.64.1** (31 december 2026): uitleg over het inlezen bij Nieuw jaar
- **1.64.0** (31 december 2026): speeldata en aanbod van de KNLTB inlezen uit de pdf, aanbod per jaar aanpassen. Voer hiervoor één keer `supabase/aanbod.sql` uit; bestaande gegevens blijven staan
- **1.63.0** (31 december 2026): nieuw jaar aanmaken, jaar kiezen op Start en teams meenemen
- **1.62.0** (31 december 2026): voorbereiding op meer jaren, het jaartal staat niet meer vast in de app
- **1.61.0** (31 december 2026): de app werkt zichzelf bij naar de nieuwste versie
- **1.60.0** (31 december 2026): meer uitwijkparken voor tennis, met adres en maximum aantal teams per park
- **1.59.0** (31 december 2026): Teams filtert met tegels per stap en een balk voor tennis en padel, het dropdownmenu is weg
- **1.58.0** (31 december 2026): prijzen en bijdrage samen op één tabblad bij Kosten, met alleen de competities die teams hebben
- **1.57.0** (31 december 2026): Betaald en Ballen elk een eigen tabblad bij Kosten, met filter en het aantal blikken per team
- **1.56.0** (31 december 2026): Kosten als één rekening, met de berekening per regel, wat de club betaalt en wat al is ontvangen
- **1.55.0** (30 december 2026): Mail aanvoerders staat nu bij Totaal, naast Delen
- **1.54.0** (30 december 2026): bij Delen kies je Alles, Tennis of Padel
- **1.53.0** (30 december 2026): Totaal heeft de volgorde Teams, Schema, Kantinedienst, Banen, Bijdragen. Delen volgt die volgorde en je kiest wat je meestuurt. De knop heet overal Delen
- **1.52.0** (30 december 2026): Kantine heeft een schema per maand, laat zien of een team echt nog ontbreekt en hoe vaak elk team thuis speelt
- **1.51.0** (30 december 2026): bij Totaal deelt de knop Delen ook het banenschema, als afbeelding en in de pdf
- **1.50.0** (30 december 2026): banenschema van alle speeldagen bij Totaal, tabblad bij Speeldagen heet nu Banen reserveren
- **1.49.0** (30 december 2026): een speeldag heeft de tabbladen Overzicht en Invullen, zodat er bij het invullen niets verspringt
- **1.48.1** (30 december 2026): bij 1 of 2 tennisteams thuis staat 2 banen achter het team, kantinedienst niet meer dubbel
- **1.48.0** (30 december 2026): Speeldagen compacter, met teams op één regel en wijzigen achter een tik
- **1.47.3** (30 december 2026): aanvoerder kiezen uit de spelers in plaats van de naam opnieuw typen
- **1.47.2** (30 december 2026): Bericht aan aanvoerder alleen bij Team, verwijderen bij Team wijzigen
- **1.47.1** (30 december 2026): bij KNLTB krijgt ook de stap waar het team nu is een vinkje
- **1.47.0** (30 december 2026): een team heeft de tabbladen Wedstrijden, Team en KNLTB, met de volgende stap in beeld
- **1.46.3** (30 december 2026): teamblokken bij Totaal even groot, met categorie en klasse op een eigen regel
- **1.46.2** (30 december 2026): teller op Start rustiger en op de pc houdt het venster van een team of speeldag altijd dezelfde maat
- **1.46.1** (30 december 2026): op de pc hebben alle schermen dezelfde randen, dezelfde blauwe balk en even brede kolommen
- **1.46.0** (29 december 2026): Beschikbare plekken op Start compacter, met aantallen
- **1.45.1** (29 december 2026): tabblad Banen heeft op de pc dezelfde indeling als Speeldagen
- **1.45.0** (29 december 2026): lijst met banen die in de ClubApp gereserveerd moeten worden, met seintje bij wijzigingen
- **1.44.2** (29 december 2026): Eerlijk verdelen wisselt tennis en padel af als teams evenveel diensten hebben
- **1.44.1** (29 december 2026): kantinedienst komt vrij als het team niet meer thuis speelt
- **1.44.0** (29 december 2026): losse spelers bovenaan Teams en op Start, knoppen bij Teams op volgorde
- **1.43.1** (29 december 2026): WhatsApp-berichten zonder vraagtekens, en de categorie bij dubbele namen maar één keer
- **1.43.0** (29 december 2026): knop Open in WhatsApp bij een speeldag, een verplaatste wedstrijd en het inschrijfformulier
- **1.42.0** (29 december 2026): Instellingen, je naam en de versie links in de balk op de pc, en een knop Meer op de telefoon; Back-up en beheer staat bij Instellingen
- **1.41.2** (29 december 2026): kantinedienst op zaterdag en zondag met eigen tijden
- **1.41.1** (29 december 2026): eigen starttijden voor padel op zaterdag, 11.00 en 14.00 uur, vanwege de mixochtend
- **1.41.0** (29 december 2026): de app maakt de Excel-export helemaal zelf, een eigen Excel-document kiezen hoeft niet meer
- **1.40.0** (28 december 2026): inschrijfformulier voor aanvoerders (`inschrijven.html`), delen als bericht of poster met QR-code, en de mail ervan inlezen
- **1.39.2** (28 december 2026): oude, vervangen tabbladen gaan niet meer verborgen mee in de Excel-export
- **1.39.1** (28 december 2026): eigen bestandsnaam voor de Excel-export
- **1.39.0** (28 december 2026): Over deze app in het menu, met de beheerder; handleiding en afbeeldingen bijgewerkt
- **1.38.0** (28 december 2026): Totaal > Bijdragen met categorie en groepen, op de pc in twee kolommen; lange uitleg in de Excel-export loopt door op de volgende regel
- **1.37.1** (28 december 2026): duidelijker betalen bij aanvoerders met meer teams, uitleg bij het aantal mailadressen
- **1.37.0** (28 december 2026): in het schema staan HD en DD, GD en jeugd in aparte groepen als ze op andere data spelen
- **1.36.1** (28 december 2026): categorieën padel met de namen van de KNLTB, 15+ herkennen in de mail
- **1.36.0** (28 december 2026): categorie bij teams met dezelfde naam, en altijd bij Betaald, de lijst voor de penningmeester en de stickers
- **1.35.0** (28 december 2026): banenschema tennis op vrijdag houdt rekening met de kantinedienst
- **1.34.2** (28 december 2026): dezelfde vriendelijke tekst in het bericht per team
- **1.34.1** (28 december 2026): vriendelijkere tekst over tennis op vrijdagavond in de aanvoerdersbrief
- **1.34.0** (28 december 2026): tabblad Kantinedienst in de Excel-export, logo en paginaovergang bij Banenschema, betere controle van het Excel-bestand
- **1.33.0** (28 december 2026): stickers met teamnaam en aantal blikken voor de draagzakken met ballen
- **1.32.1** (28 december 2026): eigen blok Penningmeester bij Kosten > Betaald
- **1.32.0** (28 december 2026): overzicht van de bijdragen voor de penningmeester, als pdf en als mail
- **1.31.3** (28 december 2026): overzichten delen op de pc naast elkaar, papierformaat bij de pdf en geen vraagtekens meer op inhaaldagen
- **1.31.2** (28 december 2026): melding bij een leeg seizoen, Teams opent zonder filter en Totaal en Kantine netter op de pc
- **1.31.1** (28 december 2026): Mail alle aanvoerders op de pc met links de berichten en rechts de tekst
- **1.31.0** (28 december 2026): grote vensters op de pc in twee kolommen en de handleiding op de pc met inhoud links en afbeeldingen naast de tekst
- **1.30.0** (28 december 2026): eigen indeling voor de pc met menu links, twee kolommen en het gekozen team naast de lijst
- **1.29.2** (28 december 2026): datums, rekening, sleutel en contact alleen nog bij Instellingen in te vullen
- **1.29.1** (28 december 2026): teams tegelijk thuis apart voor vrijdag en weekend
- **1.29.0** (28 december 2026): instellingen voor banen, maxima, tijden, datums en contact
- **1.28.2** (27 december 2026): kantinedienst in het weekend houdt rekening met de begintijden van tennis en padel
- **1.28.1** (27 december 2026): padel in het weekend met starttijden 10.00 en 13.00 uur, en een melding bij meer dan 4 teams
- **1.28.0** (27 december 2026): aanvoerdersbrief met bijlagen als pdf, gevuld met de gegevens uit de app
- **1.27.3** (27 december 2026): omschrijving bij de betaling ook in het bericht Bijdrage betalen
- **1.27.2** (27 december 2026): handleiding met een eigen stuk over Mail alle aanvoerders
- **1.27.1** (27 december 2026): bericht Ballen ophalen ingekort
- **1.27.0** (27 december 2026): kant-en-klare berichten voor alle aanvoerders, en de verplaatsregels van de KNLTB in de app
- **1.26.6** (27 december 2026): vier knoppen met iconen bovenaan Teams, met Mail alle aanvoerders
- **1.26.5** (27 december 2026): aantal tennis- en padelteams apart bij Teams
- **1.26.4** (27 december 2026): mailadressen achter de knop Mail alle aanvoerders, melding op Start als er een ontbreekt
- **1.26.3** (27 december 2026): dubbele spelers verplaatst van Start naar Teams
- **1.26.2** (27 december 2026): je naam en een menu onder elk scherm, en een vinkje als er geen dubbele spelers zijn
- **1.26.1** (27 december 2026): waarschuwing bij meer dan 3 tennisteams thuis, ook in het weekend
- **1.26.0** (27 december 2026): maximum voor tennis op zaterdag en zondag, en banenschema met het echte aantal partijen per team
- **1.25.6** (27 december 2026): najaar maximaal 8 tennisteams op vrijdag
- **1.25.5** (27 december 2026): maximum aantal teams ook voor het najaar
- **1.25.4** (27 december 2026): beschikbare plekken met een vakje per team
- **1.25.3** (27 december 2026): balk Testversie weg van het startscherm
- **1.25.2** (27 december 2026): startscherm op de computer hersteld, en vanuit de handleiding terug naar dezelfde plek in de app
- **1.25.1** (27 december 2026): handleiding op elk scherm via het vraagteken
- **1.25.0** (27 december 2026): nieuw startscherm met wat er te doen is, teamvenster met drie tabbladen, knoppen bij Teams
- **1.24.0** (27 december 2026): zien wie er in de app is en wie iets het laatst wijzigde. Voer hiervoor `supabase/setup.sql` opnieuw uit; bestaande gegevens blijven staan
- **1.23.1** (27 december 2026): maximum aantal teams voor de zomer
- **1.23.0** (27 december 2026): zomercompetitie padel 2027, met gedeelde kantinedienst in juni
- **1.22.0** (27 december 2026): kampioenen aanvinken, met aantal personen en eigen tabblad in de Excel
- **1.21.0** (27 december 2026): Excel-export bijgewerkt met alle wedstrijden, rekenblad met de prijzen uit de app en echte KNLTB-nummers
- **1.20.1** (27 december 2026): handleiding nagelopen en bijgewerkt
- **1.20.0** (27 december 2026): back-up maken en terugzetten, en een seizoen leegmaken
- **1.19.0** (27 december 2026): indeling inlezen met het Excel-bestand van MijnKNLTB
- **1.18.0** (27 december 2026): inschrijving bij de KNLTB nakijken met de pagina Inschrijving uit MijnKNLTB
- **1.17.0** (27 december 2026): KNLTB-teams koppelen op naam van de aanvoerder, met de pagina Teams uit MijnKNLTB
- **1.16.0** (27 december 2026): indeling inlezen uit gekopieerde tekst van MijnKNLTB, met tegenstander en begintijd
- **1.15.0** (27 december 2026): alle schermen in dezelfde stijl als Kosten, met cijfers bovenaan en kaders per groep
- **1.14.0** (27 december 2026): lunch voor de jeugd in de berekening, Kosten vernieuwd met vier tabbladen
- **1.13.0** (27 december 2026): prijzen van blikken, koffie en KNLTB aanpasbaar, bijdrage per competitie met berekening of eigen bedrag
- **1.12.0** (27 december 2026): lege inhaaldagen achteraan, tot er een wedstrijd op staat
- **1.11.1** (27 december 2026): sleutel en envelop weer inleveren bij een afgelaste speeldag
- **1.11.0** (27 december 2026): wedstrijd verplaatsen en speeldag afgelasten, met de kantinedienst erbij, en een waarschuwing bij meer dan 4 padelteams thuis op vrijdag
- **1.10.1** (27 december 2026): uitwijken naar Klimmen geldt overal alleen voor tennis
- **1.10.0** (27 december 2026): Totaaloverzicht als eigen knop in het menu, Overzicht heet nu Start
- **1.9.0** (27 december 2026): Speeldagen en Dagen samengevoegd tot één lijst bij Speeldagen
- **1.8.0** (27 december 2026): speeldagen in het totaaloverzicht met teams in sportkleur, uitteams en inhaaldagen
- **1.7.1** (27 december 2026): handleiding bijgewerkt, met een hoofdstuk over delen en printen
- **1.7.0** (27 december 2026): pdf met witte achtergrond en met de thuisteams van tennis en padel samen
- **1.6.1** (27 december 2026): kleur per sport bij de filters van Teams
- **1.6.0** (27 december 2026): schema met kleur per sport en alle thuisteams samen, uitwijkteams tellen niet meer mee
- **1.5.0** (26 december 2026): invullen waar sleutel en envelop worden opgehaald en ingeleverd
- **1.4.2** (26 december 2026): speelt er één team thuis, dan opent en sluit dat team
- **1.4.1** (26 december 2026): sleutel en envelop ophalen toegevoegd bij de kantinedienst
- **1.4.0** (26 december 2026): totaaloverzicht delen als afbeelding of pdf, per sport en met één kantineschema
- **1.3.0** (26 december 2026): speeldag delen als afbeelding, en een duidelijkere tekst voor WhatsApp
- **1.2.0** (26 december 2026): label "Testversie" en handleiding in de app
- **1.1.0** (26 december 2026): banenindeling padel (vrijdag 1 baan per team, weekend 2) en meer uitleg in het bericht aan aanvoerders
- **1.0.0** (26 december 2026): eerste versie

Het label "Testversie" zet je in de app uit bij Menu, Instellingen. Haal dan ook het blok TEST uit `handleiding.html`.

## Copyright

© 2026 Ilja Lemmens. Alle rechten voorbehouden. Het logo is van TPV Voerendaal. De bibliotheken in `lib/` vallen onder hun eigen licentie.
