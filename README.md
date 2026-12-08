# Presenze Scuola di Ballo

Web app (React + Vite + TypeScript + Tailwind + Supabase) per gestire presenze, pacchetti e incassi delle sezioni **Balli di gruppo** e **Folk romagnolo**.

## Cartelle
- `src/` codice dell'app. Colori e font si cambiano in `src/index.css` (blocco "TEMA").
- `supabase/schema.sql` tabelle, vista ingressi residui e regole di sicurezza (RLS: solo utenti autenticati).
- `supabase/seed.sql` importazione dei corsisti dal file Excel 2026/27 (generato da `students.json`).

## Messa online
- Il sito è pubblicato con **GitHub Pages** da `.github/workflows/deploy.yml` a ogni modifica del ramo `main`.
- `.env.production` contiene URL e publishable key di Supabase (chiavi pubbliche: i dati sono protetti dalle regole RLS e dal login).
- Database: esegui `supabase/schema.sql` nell'SQL Editor di Supabase; disattiva le nuove registrazioni e crea l'utente da Authentication.

Senza variabili Supabase l'app parte in **modalità prova** con dati finti salvati nel browser.

## Sviluppo
```
npm install
npm run dev
```
