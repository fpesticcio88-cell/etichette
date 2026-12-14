# Stampare le etichette dal sistema prenotazioni

Istruzioni per aggiungere al sistema prenotazioni la stampa diretta delle etichette con il nome del cliente, sulla **Brother QL-820NWB** (rotolo **62 mm continuo**) collegata via **Bluetooth** al tablet Android del locale.

La parte che parla con la stampante è già pronta e collaudata: è il file [`stampa-etichette.js`](stampa-etichette.js) in questa cartella. È lo stesso motore dell'app Etichette, già in uso con la stampante vera, e produce gli stessi comandi della libreria di riferimento `brother_ql`. Non va riscritto: va solo copiato nel progetto e usato.

## Cosa aggiungere

1. **Pulsante "Etichetta" accanto a ogni prenotazione** della lista del giorno: stampa un'etichetta con il **cognome** della prenotazione.
2. **Pulsante "Etichette del servizio"** nella vista del giorno: stampa in un solo invio un'etichetta per ogni prenotazione del servizio mostrato (pranzo o cena), escluse quelle annullate o rifiutate. L'ordine è lo stesso della lista a schermo.
3. **Nelle impostazioni o nel menu**:
   - un pulsante **"Collega stampante"** che chiama `EtichetteQL.choosePrinter()`;
   - un pulsante **"Verifica stampante"** che chiama `EtichetteQL.checkPrinter()`;
   - la scelta della **lunghezza dell'etichetta** (13, 15, 17, 20, 25, 29, 33, 38 mm; predefinita 29), salvata nel `localStorage` del dispositivo.

## Come usare il modulo

Copia `stampa-etichette.js` tra i file statici del progetto, senza caricarlo da GitHub mentre l'app gira, e includilo con un normale `<script src="…/stampa-etichette.js"></script>`. Il modulo crea l'oggetto globale `window.EtichetteQL` e non ha dipendenze. Se il progetto usa i moduli ES, basta importarlo per l'effetto (`import './stampa-etichette.js'`) e poi usare `window.EtichetteQL`.

```js
// mostrare i pulsanti solo dove si può stampare (Chrome su Android o su computer)
if (!EtichetteQL.isSupported()) { /* nascondi i pulsanti di stampa */ }

// una prenotazione: chiamare direttamente dentro il gestore del click
// (la prima volta Chrome apre l'elenco delle stampanti e serve il gesto dell'utente)
button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    const r = await EtichetteQL.printName(prenotazione.cognome, { lengthMm: lunghezzaScelta });
    avviso(r.confirmed ? 'Etichetta stampata' : 'Etichetta inviata alla stampante');
  } catch (e) {
    avviso(e.message);            // messaggi già in italiano, pronti da mostrare
  } finally {
    button.disabled = false;
  }
});

// tutto il servizio, in un solo invio (una etichetta per nome, ognuna tagliata)
await EtichetteQL.printNames(prenotazioniDelServizio.map(p => p.cognome), { lengthMm: lunghezzaScelta });

// anteprima facoltativa: restituisce un <canvas> 696 px di larghezza
contenitore.append(EtichetteQL.preview('Rossi', { lengthMm: 29 }));
```

Opzioni di `printName` e `printNames`: `lengthMm` (13–100, predefinita 29), `copies` (1–20), `upper` (maiuscolo, predefinito `true`), `cutEach` (taglia ogni etichetta, predefinito `true`), `onProgress(frazione)` per una barra di avanzamento.

Ogni errore ha un `code` e un `message` in italiano:

| `code` | Quando succede |
|---|---|
| `NON_SUPPORTATO` | il browser non è Chrome |
| `NESSUNA_STAMPANTE` | l'elenco di Chrome è stato chiuso senza scegliere; il messaggio contiene già i passi per associare la stampante, disponibili anche in `EtichetteQL.aiutoAssociazione` |
| `BLUETOOTH_BLOCCATO` | la pagina non può usare il Bluetooth |
| `NON_RISPONDE` | stampante spenta o fuori portata |
| `ROTOLO` | rotolo diverso dal 62 mm continuo |
| `ERRORE_STAMPANTE` | rotolo finito, coperchio aperto, inceppamento… |
| `OCCUPATA` | una stampa è già in corso |
| `NESSUN_NOME` | nessun nome da stampare |

## Regole

- **Privacy:** il cognome va solo alla stampante. Non salvarlo in nuove tabelle, nel `localStorage`, nei log o nel registro delle azioni, e non mandarlo a nessun servizio esterno. Il pulsante usa solo dati che il ruolo dell'utente già vede.
- **Nessuna modifica al database**, ai permessi o alle funzioni lato server: è tutto nella pagina.
- **Prenotazioni senza cognome** (per esempio un walk-in senza nome): niente pulsante, e vanno saltate nella stampa del servizio.
- **Stile:** pulsanti e messaggi seguono lo stile esistente dell'app. Il pulsante resta disattivato durante la stampa.

## Requisiti sul tablet

- Il sistema prenotazioni va aperto in **Chrome** (non Samsung Internet) su **https**, sul tablet Android già associato alla stampante nelle impostazioni Bluetooth.
- La prima volta che si stampa dal sistema prenotazioni, Chrome chiede di scegliere la stampante, anche se è già stata scelta nell'app Etichette: il permesso vale per ogni sito separatamente.
- La stampante accetta una sola connessione alla volta. Il modulo la rilascia dopo un minuto di inattività o quando la pagina va in secondo piano, e l'app Etichette fa lo stesso, così le due app possono alternarsi.

## Prova

1. In locale: controlla che i pulsanti compaiano solo in Chrome e che `EtichetteQL.preview()` mostri il cognome giusto.
2. Sul tablet, con la stampante accesa: stampa una prenotazione, poi un servizio con almeno 3 prenotazioni. Verifica che ogni etichetta esca tagliata e con il cognome giusto.
