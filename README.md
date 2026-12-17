# PengePilot

Next.js app med Prisma ORM og PostgreSQL for transaksjonslagring.

## Lokal utvikling

Bruk Node.js 24 (se `.nvmrc`), og en separat utviklingsdatabase uten ekte personopplysninger.

1. Opprett en PostgreSQL-database lokalt eller bruk en PostgreSQL-hostet utviklingsdatabase.
2. Kopier `.env.example` til `.env` og sett `DATABASE_URL` til databasens runtime/pool-tilkobling og `DIRECT_URL` til dens direkte tilkobling. Ikke commit `.env` eller legg credentials i kildekoden.
3. Installer avhengigheter og opprett databaseskjemaet:

   ```sh
   npm ci
   npx prisma generate
   npx prisma migrate dev
   ```

4. Start appen med `npm run dev`. Valgfri demodata kan legges inn med `npx prisma db seed`.

`DATABASE_URL` og `DIRECT_URL` må peke til samme PostgreSQL-database. For lokale databaser kan begge normalt bruke samme tilkoblingsstreng.

Kjør `npm run typecheck`, `npm run lint`, `npm run build` og `npm test` før endringer godkjennes. CI bruker en separat, midlertidig PostgreSQL-database og kjører en integrasjonstest som oppretter, leser, redigerer og sletter sin egen testtransaksjon. Integrasjonstesten er sperret mot eksterne databaser.

## Vercel og Prisma Postgres

Appen mangler foreløpig autentisering og brukerisolasjon. Ikke publiser den med ekte økonomidata. Bruk kun tilgangsbeskyttet forhåndsvisning og testdata.

For et godkjent miljø med en separat Prisma Postgres-database, konfigurer disse miljøvariablene:

- `DATABASE_URL`: Prisma Postgres pooled/runtime-tilkoblingsstreng.
- `DIRECT_URL`: direkte/non-pooled tilkoblingsstreng for migrasjoner.

Bruk verdiene som integrasjonen gir; ikke legg dem i repoet. Kjør `npm run prisma:deploy` kun mot den avtalte databasen fra et kontrollert administrasjonsmiljø. Produksjonsmigrasjoner krever særskilt godkjenning og skal ikke kjøres i build-steget.

## Databasemodell

`MockTransaction` beholder feltene og typene fra SQLite-utgaven. Beløp lagres som heltall i øre, datoer som PostgreSQL `TIMESTAMP(3)`, og ID-er som Prisma-genererte CUID-er.
