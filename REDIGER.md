# Slik endrar du innhaldet

Alt som blir publisert, ligg i `public/`. Mappene `backup/` og `skjermbilete/` blir aldri publiserte.

## Kvar ligg kva

| Fil | Innhald |
| --- | --- |
| `public/index.html` | All tekst på sida: overskrifter, tider, adresser, hotell, lenkjer, spørsmåla i svarskjemaet. **Her gjer du det meste.** |
| `public/app.js` | Logikken: sending av svar, gjesteliste, admin. Inneheld òg nokre tekstar (sjå under). |
| `public/stil.css` | Fargar, skrift og oppsett. |
| `public/bilete/` | Dei to dansebileta av Daniel. |

I `index.html` står det ein kort kommentar (`<!-- ... -->`) over kvar del, til dømes «Kvelden: festprogrammet laurdag». Søk etter namnet på delen (Ctrl+F i VS Code).

- **Framsida, toppen:** tittel, dato, stad og svarknappen.
- **Kvelden:** festprogrammet laurdag med klokkeslett og kalenderknappar.
- **Kom innom dagen før:** fredag 28. mai, gul boks til høgre for Kvelden (under på mobil).
- **Overnatting, Skyss, Mat og drikke, Underhaldning:** kvar sin del.
- **Reise:** mellom Kvelden og Overnatting. Éin `<div class="reise-plan" data-by="...">` per by (Bergen, Stavanger, Oslo), og kvar rute er eit `<article class="etappe">`. Kjeda er stopp (`li.stopp`) og etappar (`li.leg bil|buss|bat|fly`) annankvar; siste stopp har `class="stopp mal"`. Ny by: legg til ein knapp i `reise-byar` med same `data-by`.
- **Tema og adresse:** i bandet rett under toppen (`class="felt rosa temastad"`).
- **Ingen gåver:** øvst i svarskjemaet, i same avsnitt som svarfristen.
- **Underhaldning:** kort for karaoke, DJ-bord og «Bidra sjølv». Kopier eit `<article>` om du vil leggje til meir.
- **Svarskjemaet:** under kommentaren «Svarskjemaet». Feltet «Vil du bidra med noko?» (`id="bidrag"`) blir vist berre når gjesten svarar ja. Bidraga ser du i boksen «Underhaldning» på admin-sida og i CSV-en.

## Ting som må stemme med kvarandre

Nokre tekstar står både i `index.html` og i `app.js`. Endrar du det eine, må du endre det andre òg:

- **Skyss:** programmet (Kvelden), skyss-vala i svarskjemaet (`id="b1630"` = til festen, `id="b0030"` = heim) og `BUSSAR` øvst i `app.js`. Verdiane (16.30, 00.30) blir lagra i databasen, så endre berre teksten, ikkje verdiane. Når tida for skyss heim er klar, skriv ho i programmet og i teksten ved valet.
- **Svarfristen (1. mai):** står øvst i svarskjemaet i `index.html`.
- **Kontaktpersonar:** nedst på framsida, under «Spørsmål?». Telefonnummeret står både i teksten og i `href="tel:..."`.
- **Overnatting:** svaralternativa i skjemaet (`name="sove"`) og `SOVE` øvst i `app.js`. Teksten i `value="..."` må vere lik, òg i `SOVE` i `src/worker.js`. Valet «Anna» har eit eige tekstfelt (`id="soveanna"`).
- **Kalenderknappane:** under Kvelden i `index.html` (Google-lenkjene) og fila `public/kalender/laurdag-29-mai.ics` (Apple, Outlook og andre). Berre festen har kalenderknappar. Endrar du dato, tid eller stad, endre begge.
- **Takkesida og feilmeldingar:** står i `app.js`. Søk etter teksten du vil endre. Gjestene oppgir ikkje e-post. Vil dei endre svaret eller melde seg av, sender dei ei melding, og du endrar eller slettar svaret på admin-sida.

## Sjå endringane før du publiserer

    npm run dev

Opne http://localhost:8787. Gjestene treng ingen kode. Admin-passordet lokalt er ADMINPASSORD i `.dev.vars`.
Svar du sender lokalt, hamnar berre i den lokale databasen, ikkje hjå dei ekte gjestane.

## Admin-sida

Gå til `/#admin` (til dømes https://daniel30.daniel30.workers.dev/#admin) og skriv admin-passordet. Gjestene ser inga lenkje dit. Når du er logga inn, viser framsida ei lenkje til admin nedst, berre i din nettlesar.

## Demo

Demoen er ein eigen kopi av sida med eigen database: https://daniel30-demo.daniel30.workers.dev

- Demoen opnar utan kode, som den ekte sida. Admin-passordet til demoen står i `hemmeleg.txt`.
- Svar som blir sende i demoen, hamnar berre i demo-databasen, aldri blant dei ekte svara.
- Legg ut det som ligg i `public/` no til demoen med:

      npm run deploy:demo

  Dette rører ikkje den ekte sida.

## Publiser

    npm run deploy

Ingenting blir publisert før du køyrer denne sjølv. Det som ligg i `public/` akkurat då, blir lagt ut på daniel30.daniel30.workers.dev.

## Angre

Mappa er eit git-repo. I VS Code ser du kva du har endra under «Source Control», og kan angre endringar der. Eldre utgåver av sida ligg òg i `backup/`.
