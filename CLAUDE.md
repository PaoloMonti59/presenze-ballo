# Istruzioni per Claude

- Utente non tecnico, comunica in italiano, passo per passo.
- App mobile-first: verifica ogni modifica su viewport smartphone (es. iPhone 13) prima di pubblicarla.
- Il push su `main` pubblica su GitHub Pages (`.github/workflows/deploy.yml`). Controlla che il workflow finisca con successo.
- Router a hash (`HashRouter`) e `base: './'` in Vite: necessari per GitHub Pages.
- Repository pubblico: mai committare dati personali dei corsisti, export, file Excel o chiavi secret/service_role. Solo la publishable key in `.env.production`.
- Modifiche al database: aggiorna `supabase/schema.sql` e consegna all'utente un file SQL separato da incollare in Supabase → SQL Editor, idempotente e con una SELECT di controllo finale. Il codice deve funzionare anche se il file non è ancora stato eseguito, oppure avvisa di eseguirlo prima.
- Prezzi sempre inseriti a mano. Pacchetti per sezione, senza scadenza. Solo i tesserati della stagione corrente possono essere segnati presenti.
