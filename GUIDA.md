# Guida d'uso

Apri https://paolomonti59.github.io/presenze-ballo/ ed entra con email e password. Su iPhone, da Safari: Condividi → Aggiungi alla schermata Home.

## Home
Titolo **Gestione tesserati**. Per **Balli di gruppo** (ottanio, blu-verde) e **Folk romagnolo** (verde salvia) ci sono 5 riquadri: Gestione corsisti, numero di Tesserati, numero di Avvisi, Allenamenti svolti nella stagione e Avvia allenamento. Sotto, i **prossimi 3 allenamenti** (oggi, domani, ...): tocca per segnare le presenze. Gli altri sono in Allenamenti. In fondo c'è **Contabilità**.

In alto a destra, accanto all'ingranaggio, il **dischetto** fa un **backup**: crea due file nuovi con data e ora nel nome (es. `backup-10-12-2026-ore-18.30.xlsx` e `.json`) e li salva nella cartella Google Drive "Backup-App Presenza Ballo". I backup vecchi restano. La prima volta chiede di accedere con l'account Google proprietario della cartella. Se Google non risponde, i file vengono scaricati sul dispositivo. L'Excel serve per consultare i dati; il JSON serve per il ripristino.

## Allenamenti e presenze
1. Sezione → **Allenamenti** → **Nuovo**: scegli data e fascia (mattina, pomeriggio, sera). Se fai due lezioni nella stessa fascia, dai a ognuna un **nome del gruppo** diverso (es. Principianti, Avanzati).
2. Nella schermata presenze:
   - **Tocca il nome**: la persona è presente e si scala subito 1 ingresso dal pacchetto
   - **Cerca**: scrivi le prime lettere del cognome; se resta un nome solo basta Invio. La ricerca si svuota da sola dopo ogni presenza
   - **ANNULLA**: per 6 secondi compare in basso; toccalo se hai segnato la persona sbagliata
   - **€ Singolo**: scrivi l'importo e tocca Contanti o Carta / Bancomat
   - Tocca un nome già segnato (verde) per aprire la scheda o **togliere la presenza** (l'ingresso torna nel pacchetto)
3. Badge ingressi: verde 3 o più, giallo 1-2, rosso **ESAURITO** o **NESSUN PACCHETTO**: toccando il nome si sceglie tra ingresso singolo, **Usa il pacchetto di un altro** (scegli con la ricerca il corsista da cui scalare l'ingresso) e **Nuovo pacchetto**. Per usare il pacchetto di un altro serve aver eseguito il file 9-pacchetto-di-un-altro.sql.
4. I **non tesserati** sono in fondo, in grigio, e non si possono selezionare finché non pagano la quota.

## Corsisti
- Menu **Mostra**: solo tesserati, tutti della sezione, tutti i contatti (anche stagioni passate). Filtri: Tutti, Senza ingressi, Avvisi.
- Scheda corsista: pulsanti **WhatsApp** e **chiamata**, pacchetti, dati personali (cognome, nome, data di nascita, sesso, telefono, sezioni, note), stagione (quota associativa, data e metodo di pagamento, scadenza certificato medico), storico pagamenti e storico presenze.
- **TESSERATO** (verde) quando la quota associativa della stagione è spuntata.
- Certificato medico: **croce rossa** = scaduto, **croce arancione con i giorni** = scade entro 30 giorni. Il triangolo indica "non tesserato" o certificato senza data.
- I pacchetti sono separati per sezione e non scadono. Prezzi sempre inseriti a mano.

## Riepilogo
Per sezione e per mese: presenze mattina/sera, ingressi da pacchetto e singoli, incassi carta e contanti. Scaricabile in Excel.

## Contabilità
Scegli un giorno o un periodo: vedi i movimenti (pacchetti, ingressi singoli, quote associative) divisi tra Balli di gruppo, Folk romagnolo e Quote associative, con totali contanti, carta e generale. **Scarica PDF** o **Scarica Excel** per l'estratto conto.

## Account
- Cambia password, esci.
- **Aspetto**: Chiaro, Scuro (modalità scura) o Automatico (segue il telefono). La scelta vale per il dispositivo che stai usando.
- **Stagione sportiva**: a fine stagione scegli la data di inizio della nuova e premi **Azzera le tessere** (serve la password). Da quella data tutti risultano non tesserati; lo storico resta.
- **Ripristina da backup**: scarica dalla cartella dei backup il file `.json` che ti serve, sceglilo qui, controlla i numeri e conferma con la password. Tutti i dati tornano com'erano al momento del backup. Prima di iniziare l'app scarica una copia dei dati di adesso (`prima-del-ripristino-...json`).

## Colori e font
Si cambiano nel blocco TEMA di `src/index.css` (sotto c'è anche il blocco MODALITÀ SCURA).
