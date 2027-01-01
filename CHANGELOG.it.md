# Cronologia del nucleo Fibrin

[English](CHANGELOG.md) · [Compilazione e test](README.it.md#compilare-su-linux)

Il [manifest](src/package.blood) identifica la versione della libreria. Le note di integrazione spiegano come le applicazioni possono usare il nucleo esistente. Programmi host e SDK completi hanno una distribuzione separata. La cronologia parte dalla [base pubblica 0.3.6](https://github.com/Desarius-Games/Fibrin/tree/v0.3.6-rc.1).

## 0.3.29

- Quando il ritardo varia poco, Fibrin può ritrasmettere prima. Se una conferma tardiva identifica l’originale, può rinviare una sola volta la prima ritrasmissione degli altri messaggi sullo stesso flusso ordinato. I messaggi già scaduti o con indizi di perdita mantengono la precedenza.

## 0.3.28

- Con conferme recenti il peer adattivo può aumentare la velocità di ricarica del credito. Le applicazioni che riservano banda possono richiedere direttamente un datagramma senza conferma.

## 0.3.27 · Integrazione con il nucleo 0.3.26

- Usa la stessa origine temporale monotona per tutta la sessione. Rileggi la scadenza dopo ogni gruppo anche durante il traffico continuo.

## 0.3.26

- Attiva il credito continuo con `fibrin_advance_ns` e leggi la prossima scadenza con `fibrin_next_ns`. Resta disponibile l’interfaccia in millisecondi.

## 0.3.25 · Integrazione con il nucleo 0.3.20

- Dopo una pausa ricontrolla la scadenza dell’applicazione e i recuperi in attesa. Evita di trasferire un ritardo facoltativo alla nuova raffica.

## 0.3.24 · Integrazione con il nucleo 0.3.20

- Puoi saltare una breve pausa facoltativa. Quando il peer esaurisce il credito, rispetta la prossima scadenza utile.

## 0.3.23 · Integrazione con il nucleo 0.3.20

- Distribuisci gli invii dell’applicazione nel budget disponibile e verifica gli arrivi fra una raffica e la successiva.

## 0.3.22 · Integrazione con il nucleo 0.3.20

- Imposta un solo timer per la scadenza successiva. Se una risposta e nuovi dati sono pronti insieme, gestiscili prima di attendere.

## 0.3.21 · Integrazione con il nucleo 0.3.20

- Limita l’attesa in ricezione alla prossima scadenza di servizio e torna al polling dopo un periodo inattivo.

## 0.3.20

- Il timer facoltativo di Blood tiene conto dei ritardi al risveglio per regolare le pause brevi prima di nuovi invii.

## 0.3.19

- Un’applicazione Blood può distribuire le raffiche nel millisecondo. Le scadenze obbligatorie hanno precedenza.

## 0.3.18

- Fibrin affina il calcolo della scadenza per i messaggi ordinati mentre altri dati sono in transito.

## 0.3.17

- Fibrin limita i tentativi ripetuti quando il flusso è sotto pressione e continua a servire gli altri messaggi pronti.

## 0.3.16

- Il primo elemento mancante di un gruppo ordinato può colmare una lacuna anche al limite del flusso.

## 0.3.15

- Più invii ordinati possono essere in attesa di conferma. Le ritrasmissioni compatibili rimangono raggruppate.

## 0.3.14

- Lo stato del peer e dei tentativi occupa meno spazio. Gli invii ordinati tengono conto delle lacune nelle conferme.
- Le piccole variazioni del tempo di andata e ritorno mantengono la gestione ordinaria dei pacchetti mancanti.

## 0.3.13

- Il timer di ritrasmissione tiene conto dei picchi recenti del tempo di andata e ritorno. I messaggi affidabili occupano meno spazio nella coda.
- Le attese successive vengono accorciate solo se continuano ad arrivare conferme per datagrammi più recenti.

## 0.3.12

- Blood e C usano la stessa procedura di servizio. Fibrin può anticipare il recupero quando i tempi di andata e ritorno sono stabili.
- Gli invii ripetuti riutilizzano la memoria. I gruppi compatti vengono controllati senza decodificare due volte ogni elemento.

## 0.3.11

- I datagrammi ordinati consecutivi vengono elaborati insieme. Gli eventi pronti senza vincolo di ordine evitano una copia in coda.

## 0.3.10

- I flussi secondari allocano memoria quando serve. Una sola conferma può coprire una sequenza ordinata contigua.
- Limitata la memoria trattenuta dai flussi secondari durante la gestione delle conferme raggruppate.

## 0.3.9

- La memoria per regolare il ritmo viene allocata alla negoziazione. Gli otto flussi mantengono lo stato di consegna indipendente con meno memoria a riposo.

## 0.3.8

- I peer possono negoziare una mappa delle conferme e aggiornamenti di stato compatti. I gruppi ordinati pronti possono essere consegnati direttamente.

## 0.3.7

- Il ricevitore riserva spazio ai messaggi di controllo. Una conferma in attesa può coprire pacchetti duplicati e fuori ordine.
