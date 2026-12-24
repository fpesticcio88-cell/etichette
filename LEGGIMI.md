# Etichette – app per Brother QL-820NWB

App web per stampare dal telefono o dal tablet, via Bluetooth, due tipi di etichette sul rotolo **62 mm continuo (DK-22205)**:

- **Vivande**: ingrediente o preparazione, data di produzione, scadenza facoltativa (calcolata in giorni), nota facoltativa.
- **Clienti**: il nome o il cognome del cliente, scritto il più grande possibile. Se compili anche il campo facoltativo **Piatto**, sulla stessa etichetta esce la pietanza sotto il nome.

L'app si ricorda le etichette stampate e le mostra come pulsanti rapidi, ordinati dalla più usata. Toccando un pulsante si ricaricano anche scadenza e nota usate l'ultima volta. I piatti hanno i loro pulsanti rapidi nella scheda Clienti: il piatto scelto resta impostato quando cambi cliente, e un secondo tocco lo toglie. I campi del cliente e del piatto fanno anche da ricerca: bastano pezzi di parole, senza accenti e in qualsiasi ordine, oppure il nome della portata (`dolci`). I piatti del menù di Natale 2026 sono già caricati. La scheda **Storico** elenca le ultime 300 stampe e permette di ristamparle.

## File

| File | A cosa serve |
|---|---|
| `index.html` | l'app completa |
| `manifest.webmanifest`, `icon-192.png`, `icon-512.png` | installazione come app sulla schermata Home |
| `sw.js` | funzionamento anche senza internet |

## 1. Mettere l'app online (una volta sola)

Il browser usa il Bluetooth solo con le pagine aperte da un indirizzo `https://`. Il modo gratuito più semplice è GitHub Pages:

1. Crea un account su github.com, se non ce l'hai.
2. Crea un nuovo repository **pubblico**, per esempio `etichette`.
3. Nel repository: **Add file → Upload files** e carica i 5 file della tabella sopra (non questo LEGGIMI). Conferma con **Commit changes**.
4. **Settings → Pages → Branch: main → Save**.
5. Dopo un minuto l'app è su `https://TUO-NOME.github.io/etichette/`.

In alternativa, da un computer: trascina la cartella su app.netlify.com/drop.

## 2. Preparare la stampante

1. Sulla QL-820NWB: **Menu → Impostazioni Bluetooth → Bluetooth: On**.
2. Sul telefono Android: **Impostazioni → Bluetooth**, associa **QL-820NWB…** (se chiede un PIN prova `0000`).
3. Inserisci il rotolo da 62 mm continuo.

## 3. Primo utilizzo sul telefono

1. Apri l'indirizzo dell'app con **Chrome per Android** aggiornato.
2. Menu **⋮ → Installa app** (oppure **Aggiungi a schermata Home**): da quel momento si apre come un'app normale.
3. Tocca **Collega stampante** in alto e scegli la QL-820NWB dall'elenco.
4. Stampa un'etichetta di prova. Le volte successive la stampante si ricollega da sola.

Il pulsante della stampante in alto serve anche a **verificare** lo stato: segnala rotolo mancante, coperchio aperto o un rotolo di misura diversa da 62 mm.

## iPhone e iPad

Safari non permette alle pagine web di usare il Bluetooth. Su iPhone l'app funziona ma il pulsante diventa **Condividi immagine**: l'etichetta viene creata alla risoluzione della stampante (300 dpi) e si può aprire con l'app Brother **iPrint&Label** per stamparla. Per la stampa diretta con un tocco serve un telefono o tablet Android.

## Impostazioni (icona ingranaggio)

- Lunghezza delle etichette vivande (predefinita 38 mm) e clienti (predefinita 29 mm), da 13 mm (il minimo della stampante) a 100 mm. Sotto i 29 mm le vivande usano un formato compatto: nome a sinistra, date a destra.
- Nomi in maiuscolo, giorno della settimana sulle date.
- Taglio di ogni etichetta oppure un solo taglio alla fine.
- **Stampa subito toccando un pulsante rapido**: un tocco su "Scarola" stampa subito l'etichetta con la data di oggi.
- Backup della memoria (esporta/importa) per spostarla su un altro telefono.

La memoria resta sul telefono, nel browser: se si cancellano i dati di Chrome si perde. Conviene esportare un backup ogni tanto.
