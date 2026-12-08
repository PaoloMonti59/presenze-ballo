# Presenze Scuola di Ballo

Web app (React + Vite + TypeScript + Tailwind + Supabase) per gestire presenze, pacchetti e incassi delle sezioni **Balli di gruppo** e **Folk romagnolo**.

## Cartelle
- `src/` codice dell'app. Colori e font si cambiano in `src/index.css` (blocco "TEMA").
- `supabase/schema.sql` tabelle, vista ingressi residui e regole di sicurezza (RLS: solo utenti autenticati).
- `supabase/seed.sql` importazione dei corsisti dal file Excel 2026/27 (generato da `students.json`).

## Messa online
1. Crea un progetto su Supabase, apri **SQL Editor** ed esegui `schema.sql`, poi `seed.sql`.
2. In **Authentication > Sign In / Providers** disattiva "Allow new users to sign up".
3. In **Authentication > Users** crea l'utente amministratore (email + password).
4. Copia `.env.example` in `.env` con URL e anon key del progetto (Project Settings > API).
5. Su Vercel importa il progetto, imposta le due variabili `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e pubblica.

Senza variabili Supabase l'app parte in **modalità prova** con dati finti salvati nel browser.

## Sviluppo
```
npm install
npm run dev
```
