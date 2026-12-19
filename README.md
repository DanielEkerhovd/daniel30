# Daniel 30

Festsida for 30-årsdagen til Daniel, laurdag 29. mai 2027 på Guddalstunet i Rosendal.

Gjestene kan lese om festen, programmet, overnatting, skyss, mat og underhaldning. Dei kan melde seg på eller av, med følgje, allergiar, skyss, overnatting og bidrag. Dei kan òg sjå kven som kjem. Ingen treng å logge inn.

Korleis du endrar tekst og innhald, står i [REDIGER.md](REDIGER.md).

## Adresser

| | |
| --- | --- |
| Ekte side | https://daniel30.daniel30.workers.dev |
| Demo, med eigen database | https://daniel30-demo.daniel30.workers.dev |
| Admin | legg til `/#admin` på adressa, og skriv inn adminpassordet |

## Struktur

| Fil eller mappe | Innhald |
| --- | --- |
| `public/index.html` | All tekst og alt innhald på sida |
| `public/stil.css` | Fargar, skrift og oppsett |
| `public/app.js` | Svarskjema, Kven kjem og admin |
| `public/bilete/`, `public/kalender/` | Bilete og kalenderfila for festen |
| `public/_headers` | Tryggleiksreglar (CSP) for alle sidene |
| `src/worker.js` | Serveren. Alt under `/api/` går hit |
| `migrations/` | Databasetabellane |
| `wrangler.jsonc` | Cloudflare-oppsettet. `env.demo` er demoen |
| `backup/` | Eksportar av databasen. Blir aldri publisert |

API-et i `src/worker.js`:

| Endepunkt | Kven | Kva |
| --- | --- | --- |
| `GET /api/gjester` | alle | Namna til alle som har svart ja, og talet på dei |
| `POST /api/svar` | alle | Sender eit nytt svar |
| `GET/PUT/DELETE /api/svar/:id` | admin | Les, endrar eller slettar eitt svar |
| `GET/POST /api/admin/svar` | admin | Alle svar, eller legg inn eit nytt svar |

## Køyre lokalt

```powershell
npm install
copy .dev.vars.example .dev.vars   # skriv eit lokalt testpassord i ADMINPASSORD
npm run db:lokal
npm run dev                        # http://localhost:8787
```

Wrangler er låst til versjon 4.172.0. Nyare versjonar krev ein nyare Node enn 22.17, som er den som er installert på PC-en.

## Publisering

Publiser alltid demoen først, sjekk han, og publiser så den ekte sida:

```powershell
npm run deploy:demo
npm run deploy
```

Om noko går gale på den ekte sida, kan du gå tilbake til ein tidlegare versjon:

```powershell
npx wrangler deployments list
npx wrangler rollback <versjons-id>
```

Sida køyrer hos Cloudflare, så PC-en treng ikkje stå på.

## Data og tryggleik

- **Database:** Cloudflare D1, tabellen `svar`. Kvart svar blir lagra som JSON, med namn, allergiar, om personen kjem, skyss, overnatting, køyring, bidrag og kommentar. Kolonna `epost` er frå ei eldre utgåve og blir ikkje brukt lenger. Tabellen `grense` tel forsøk per IP.
- **Kven kjem:** viser alle namn som har svart ja. Den lista er open for alle som har lenkja.
- **Admin:** står bak passord i headeren `x-admin`. Etter 10 feil passord blir adressa stengd i 15 minutt.
- **Spam:** svar der det skjulte feltet `nettside` er fylt ut, blir avviste. Kvar IP kan sende maks 10 svar i timen.
- **Opphav:** API-et avviser kall frå andre nettsider med 403.
- **Hemmelegheiter:** `ADMINPASSORD` blir sett med `npx wrangler secret put ADMINPASSORD`, og for demoen med `--env demo` i tillegg. `GJESTEKODE` finst framleis, men er ikkje i bruk. Verdiane står aldri i koden. Dei ligg i `hemmeleg.txt`, som ikkje er i git.

## Backup

```powershell
npx wrangler d1 export daniel30 --remote --output backup/daniel30-db-ÅÅÅÅ-MM-DD.sql
```

Admin-sida har òg knappen «Kopier som CSV».

## Etter festen

Slett databasane i juni 2027, så ingen persondata blir liggjande:

```powershell
npx wrangler d1 delete daniel30
npx wrangler d1 delete daniel30-demo
```
