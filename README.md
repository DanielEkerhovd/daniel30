# Daniel 30: festside med lagring

Statisk side (`public/`), server-funksjon (`src/worker.js`) og database (Cloudflare D1, `migrations/`).
All tilgangskontroll skjer i `src/worker.js`. Hemmelegheiter ligg aldri i koden.

## Første utrulling

    npm install
    npx wrangler login
    npx wrangler d1 create daniel30 --location weur     # lim database_id inn i wrangler.jsonc
    npm run db:prod
    npx wrangler secret put GJESTEKODE                  # koden som står i invitasjonen
    npx wrangler secret put ADMINPASSORD                # langt passord, berre for Daniel
    npm run deploy

## Seinare endringar

Endre `public/index.html` og køyr `npm run deploy`.

## Lokalt

Kopier `.dev.vars.example` til `.dev.vars`, køyr `npm run db:lokal` og `npm run dev`.

## Sider

- `/` gjestesida. `/#admin` er sida til Daniel, bak passord.
- Reservekopi: «Kopier som CSV» på admin-sida.
- Etter festen: `npx wrangler d1 delete daniel30`.
