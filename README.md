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

4. Start appen med `npm run dev`. Valgfri demodata er kun tillatt i en lokal, separat utviklingsdatabase kalt `pengepilot_dev`. Sett `PENGEPILOT_DEMO_OWNER_EMAIL` til en eksisterende verifisert lokal testkonto før `npx prisma db seed`. Kjør aldri seed mot en ekstern database.

`DATABASE_URL` og `DIRECT_URL` må peke til samme PostgreSQL-database. For lokale databaser kan begge normalt bruke samme tilkoblingsstreng.

Kjør `npm run typecheck`, `npm run lint`, `npm run build` og `npm test` før endringer godkjennes. CI bruker en separat, midlertidig PostgreSQL-database og kjører integrasjonstester med to syntetiske brukere, ekte databasesesjoner, eierskap, avvisning av uautoriserte operasjoner, utlogging og migreringskontroll. Integrasjonstestene er sperret mot eksterne databaser. Etter build kontrollerer CI den faktiske lokale HTTP-serveren både uten innloggingskonfigurasjon og med syntetiske, signerte databasesesjoner. Den utvidede HTTP-testen verifiserer eieravgrensning på server-renderte sider, transaksjonslagring etter omstart, avviste fremmede mutasjoner og utlogging. Den simulerer en HTTPS-proxy på loopback og kontakter ikke Google.

Prisma 7 bruker `prisma.config.ts` for migrasjoner (kun `DIRECT_URL`) og PostgreSQL-driveren i appen (normalt `DATABASE_URL`; ved Prisma Postgres-integrasjon i Preview brukes en kontrollert `DATABASE_URL_POOLED`). Klienten genereres ved installasjons-/buildkontrollene og ligger ikke i Git.

Prisma 7.10.1 fikser deepmerge-ts-funnet, men låser fortsatt effect til en sårbar versjon. Den målrettede npm-overstyringen av `@prisma/config → effect` til 3.22.1 følger rettelsen for [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw). Fjern overstyringen først når Prisma selv bruker en rettet versjon og audit/testene består.

CI kjører også `npm audit --audit-level=high`; funn med høy eller kritisk alvorlighetsgrad stopper godkjenning.

## Lukket innloggingspilot

Better Auth håndterer OAuth (Google) og databasesesjoner; appen lagrer ikke Google-passord. For å starte en **godkjent, tilgangsbeskyttet pilot** kreves en separat database, fullført migrering og følgende miljøvariabler i tillegg til databasevariablene:

- `BETTER_AUTH_URL`: nøyaktig, godkjent HTTPS-opprinnelse til appen (stabil preview-adresse; HTTP kun lokalt i utvikling/test).
- `BETTER_AUTH_SECRET`: unik, kryptografisk tilfeldig hemmelighet på minst 32 byte; generer utenfor Git og legg som sensitiv miljøvariabel.
- `GOOGLE_CLIENT_ID` og `GOOGLE_CLIENT_SECRET`: opprett et OAuth Web-klientoppsett i Google Cloud Console. Registrer eksakt callback `<BETTER_AUTH_URL>/api/auth/callback/google`. Bruk kun identitetsskopene (openid, email, profile); ingen bank- eller Google-dataadgang.
- `PENGEPILOT_ALLOWED_EMAILS`: kommaseparert liste over inviterte, verifiserte e-postadresser. Ingen jokertegn. Ikke commit private adresser.

Manglende eller ugyldig konfigurasjon stenger innlogging og transaksjons-API. Innlogging er begrenset til inviterte testbrukere; ingen passordinnlogging eller selvbetjent kontokobling. Sesjoner kontrolleres mot databasen ved hver dataforespørsel, og utlogging tilbakekaller sesjonen. Mutasjoner krever eksakt samme Origin. Alle transaksjonsspørringer, inkludert oversikt, budsjett, analyse og coach, avgrenses til eieren fra den verifiserte sesjonen.

Migrasjonen bevarer eksisterende rader uten eier med `userId = NULL`. De er ikke synlige for noen appbruker og tilordnes aldri automatisk. PostgreSQL avviser nye rader uten eier. Eventuell senere gjenoppretting av historiske data må godkjennes særskilt. Den gamle legacy-filen beholdes uendret i Git, men er sperret på den nye appens opprinnelse for å unngå deling av gamle localStorage-data.

Ingen ekstern innlogging er konfigurert eller verifisert gjennom dette repo-oppsettet alene. Ikke publiser appen for ekte økonomidata ennå. Bruk kun en tilgangsbeskyttet forhåndsvisning og testdata; bekreft OAuth-rundtur, miljøvariabler, faktisk hosting, databehandling og sikkerhet før en bredere lansering.

## Vercel og Prisma Postgres

For et godkjent miljø med en separat Prisma Postgres-database, bruk integrasjonens sensitive miljøvariabler. Bruk det dedikerte Vercel-prosjektet `pengepilot-auth-pilot` under PP1, med Vercel Authentication påslått og kun Preview-miljø. Behold `pengepilot-visual-preview` atskilt og uten database eller OAuth. Ikke koble en eksisterende produksjonsdatabase til piloten. Kontroller i leverandørens dashboard at valgt testdatabase er separat og tom før første migrering, og at planen ikke oppgraderes til en betalt plan.

- `DATABASE_URL`: Prisma Postgres-integrasjonens direkte tilkoblingsstreng.
- `DATABASE_URL_POOLED`: integrasjonens pool-baserte tilkoblingsstreng for apptrafikk i Preview. Appen sjekker at begge URL-ene er for samme PostgreSQL-bruker og databasenavn på de forventede Prisma-hostene, og avviser ugyldig konfigurasjon. Poolen er begrenset til tre tilkoblinger per klient.
- `DIRECT_URL`: migreringens eksplisitte direkte tilkobling. I et kontrollert administrasjonsmiljø med Prisma-integrasjonen kan `DIRECT_URL` settes til integrasjonens direkte `DATABASE_URL` kun for migreringskommandoen. Lokalt og utenfor Preview brukes `DATABASE_URL` fortsatt som runtime-URL. Ikke kopier tilkoblingsverdier til chat eller Git.

Bruk verdiene som integrasjonen gir; ikke legg dem i repoet. Kjør `npm run prisma:deploy` kun mot den avtalte databasen fra et kontrollert administrasjonsmiljø. Produksjonsmigrasjoner krever særskilt godkjenning og skal ikke kjøres i build-steget.

## Databasemodell

`MockTransaction` beholder feltene og typene fra SQLite-utgaven. Beløp lagres som heltall i øre, datoer som PostgreSQL `TIMESTAMP(3)`, og ID-er som Prisma-genererte CUID-er.

### Closed visual review (no database or OAuth)

A separate, Vercel-protected preview deployment can show the real dashboard component with clearly labeled fictional examples at `/design-preview`. Set `PENGEPILOT_VISUAL_PREVIEW=1` in Preview only, on an isolated project with **no** database or OAuth environment variables. The route is disabled by default, rejects production and any database/auth configuration, and cannot call transaction APIs or store data. It is not a functional logged-in pilot. Never disable deployment protection or point this project at the production database.

### Visual direction

The approved design direction is a warm off-white canvas, forest-green navigation and balance card, serif dashboard headlines, calm category colors, no decorative emoji, desktop sidebar and accessible mobile bottom menu. Charts use only calculated transaction totals; a clear example-data banner stays visible on the isolated review route. Budget and coach share their actual read-only views with the design review; the coach remains rule-based and savings goals/budget limits are not presented as saved when they are not implemented.
