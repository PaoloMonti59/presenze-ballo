# Presenze Scuola di Ballo

Web app per gestire tesserati, pacchetti di ingressi, presenze agli allenamenti e contabilità delle sezioni **Balli di gruppo** e **Folk romagnolo**.

- **App online:** https://paolomonti59.github.io/presenze-ballo/
- **Guida d'uso:** [GUIDA.md](GUIDA.md)

## Tecnologie
React + Vite + TypeScript + Tailwind CSS, database e login su **Supabase** (progetto "App Ballo"), pubblicazione su **GitHub Pages**.

## Struttura
- `src/pages/` schermate: Home, Allenamenti, Presenze, Corsisti, Scheda corsista, Riepilogo, Contabilità, Account
- `src/lib/` accesso ai dati (`supabase.ts`), modalità prova (`demo.ts`), store, formattazione, conti (`accounting.ts`) ed esportazioni PDF/Excel (`export.ts`)
- `src/index.css` blocco **TEMA**: colori e font dell'app
- `supabase/schema.sql` schema completo del database (tabelle, vista ingressi residui, regole RLS)
- `.github/workflows/deploy.yml` pubblica l'app a ogni modifica del ramo `main`

## Database (Supabase)
Tabelle: `students` (anagrafica: cognome, nome, sesso, data di nascita, telefono, sezioni, scadenza certificato), `memberships` (tessera associativa per stagione: quota, data, metodo), `seasons` (stagioni sportive e data di inizio), `packages` (pacchetti di ingressi per sezione), `trainings` (allenamenti), `attendances` (presenze: da pacchetto o ingresso singolo). La vista `student_balances` calcola gli ingressi residui per corsista e sezione.

Tutte le tabelle hanno RLS attiva: leggono e scrivono solo gli utenti autenticati. Le nuove registrazioni sono disattivate: gli accessi si creano da Supabase → Authentication → Users.

Le modifiche al database si applicano incollando file SQL in Supabase → SQL Editor. `.env.production` contiene URL e publishable key (chiavi pubbliche, i dati sono protetti da RLS e login).

## Regole del progetto
- Il repository è **pubblico**: non caricare mai dati personali dei corsisti (export, `seed.sql`, file Excel) né chiavi segrete (service_role / secret).
- App pensata prima di tutto per smartphone: ogni modifica va controllata su schermo mobile.
- Testi dell'app in italiano.

## Sviluppo
```
npm install
npm run dev      # senza .env parte in modalità prova con dati finti
npm run build
```
