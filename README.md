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

4. Start appen med `npm run dev`. Valgfri demodata er kun tillatt i en lokal, separat utviklingsdatabase kalt `pengepilot_dev`. Kjør `npx prisma db seed` mot denne databasen; aldri mot en ekstern database.

`DATABASE_URL` og `DIRECT_URL` må peke til samme PostgreSQL-database. For lokale databaser kan begge normalt bruke samme tilkoblingsstreng.

Kjør `npm run typecheck`, `npm run lint`, `npm run build` og `npm test` før endringer godkjennes. CI bruker en separat, midlertidig PostgreSQL-database og kjører en integrasjonstest som oppretter, leser, redigerer og sletter sin egen testtransaksjon. Integrasjonstesten er sperret mot eksterne databaser.

Prisma 7 bruker `prisma.config.ts` for migrasjoner (kun `DIRECT_URL`) og PostgreSQL-driveren i appen (kun `DATABASE_URL`). Klienten genereres ved installasjons-/buildkontrollene og ligger ikke i Git.

Prisma 7.10.1 fikser deepmerge-ts-funnet, men låser fortsatt effect til en sårbar versjon. Den målrettede npm-overstyringen av `@prisma/config → effect` til 3.22.1 følger rettelsen for [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw). Fjern overstyringen først når Prisma selv bruker en rettet versjon og audit/testene består.

CI kjører også `npm audit --audit-level=high`; funn med høy eller kritisk alvorlighetsgrad stopper godkjenning.

## Vercel og Prisma Postgres

Appen mangler foreløpig autentisering og brukerisolasjon. Ikke publiser den med ekte økonomidata. Bruk kun tilgangsbeskyttet forhåndsvisning og testdata.

For et godkjent miljø med en separat Prisma Postgres-database, konfigurer disse miljøvariablene:

- `DATABASE_URL`: Prisma Postgres pooled/runtime-tilkoblingsstreng.
- `DIRECT_URL`: direkte/non-pooled tilkoblingsstreng for migrasjoner.

Bruk verdiene som integrasjonen gir; ikke legg dem i repoet. Kjør `npm run prisma:deploy` kun mot den avtalte databasen fra et kontrollert administrasjonsmiljø. Produksjonsmigrasjoner krever særskilt godkjenning og skal ikke kjøres i build-steget.

## Databasemodell

`MockTransaction` beholder feltene og typene fra SQLite-utgaven. Beløp lagres som heltall i øre, datoer som PostgreSQL `TIMESTAMP(3)`, og ID-er som Prisma-genererte CUID-er.
