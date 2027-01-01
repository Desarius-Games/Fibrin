# Fibrin

[![Sviluppato con Blood](docs/built-with-blood.svg)](https://github.com/anomalyco/blood)

**Libreria di trasporto UDP per giochi multiplayer in tempo reale, scritta in Blood da [Desarius Games](https://desarius.games/)**<br>
Blood 0.0.28 · Fibrin 0.3.29 · ABI C 3 · Protocollo 2

[English](README.md) · [Compilazione](#compilare-su-linux) · [Test](#eseguire-i-test-del-nucleo) · [ABI C](#interfaccia-c) · [Ecosistema](#ecosistema-desarius) · [Benchmark](#benchmark) · [Licenze](#licenze) · [Contatta Desarius Games](https://desarius.games/licensing/)

**[Scarica il repository](https://github.com/Desarius-Games/Fibrin/archive/refs/heads/main.zip)** e apri [docs/it.html](docs/it.html) in locale per i grafici, lo schema interattivo della rete e i comandi di compilazione in 33 lingue. Mantieni insieme i file della cartella [docs](docs/). GitHub mostra il sorgente HTML.

Il gioco deve applicare ogni modifica all’inventario nell’ordine corretto. Per un giocatore in movimento può bastare la posizione più recente. Fibrin permette di scegliere come consegnare ogni messaggio, con otto flussi indipendenti per connessione. Un comando mancante su un flusso ordinato lascia procedere gli altri flussi.

L’applicazione fornisce i datagrammi UDP in ingresso e un orologio monotono. Fibrin restituisce i datagrammi da inviare, gli eventi da elaborare e la prossima scadenza. Socket, ciclo di gioco e instradamento delle sessioni restano sotto il controllo dell’applicazione.

**Questo repository contiene il nucleo autonomo di Fibrin.** Puoi usarlo secondo la [Mozilla Public License 2.0](LICENSE) oppure richiedere un [accordo commerciale separato](https://desarius.games/licensing/). Gli altri prodotti e le integrazioni Desarius richiedono licenze proprie.

**Nucleo 0.3.29 su `main`** · [Cronologia](CHANGELOG.it.md) · Superati 55 test offline su Linux e Windows x64. Questa è una versione di sviluppo. La [candidata 0.3.6](https://github.com/Desarius-Games/Fibrin/releases/tag/v0.3.6-rc.1) ha pacchetti propri. Compila insieme la libreria e il suo header.

In modalità adattiva Fibrin usa i picchi recenti del tempo di andata e ritorno per calcolare quando ritrasmettere un messaggio. Se una conferma tardiva indica che l’originale era arrivato, Fibrin può rinviare una sola volta la prima ritrasmissione di altri messaggi sullo stesso flusso ordinato. Il formato dei pacchetti e l’interfaccia in millisecondi restano invariati. Vedi [la gestione dei timer](src/recovery.blood) e [i test offline](src/recovery_tests.blood).

## Scegliere la modalità di consegna

| Esempio | Modalità | Cosa riceve il destinatario |
| --- | --- | --- |
| Comandi dell’inventario | Affidabile ordinata | Messaggi in sequenza sullo stesso flusso |
| Blocchi di dati indipendenti | Affidabile senza ordine | Ogni messaggio completo appena disponibile, con eliminazione dei duplicati |
| Posizioni dei giocatori | Inaffidabile con sequenza | La versione più recente sostituisce quelle in attesa con la stessa chiave e generazione |
| Effetti visivi momentanei | Inaffidabile | Un solo tentativo, senza garanzia di consegna o di ordine |

Il [codice del peer](src/peer.blood) gestisce code, conferme e ritrasmissioni. Puoi assegnare una priorità a ogni flusso per dare precedenza ai comandi urgenti rispetto ai trasferimenti voluminosi. I due estremi possono [negoziare](src/profile.blood) la frammentazione affidabile, il formato compatto per datagrammi inaffidabili, la regolazione della frequenza di invio e il rilevamento della MTU del percorso.

**Compiti dell’applicazione.** Fibrin da solo non cifra i datagrammi e non autentica i giocatori. L’applicazione deve proteggere il traffico, convalidare gli interlocutori, autorizzare le sessioni e limitare le risorse. Una conferma di trasporto indica che il destinatario ha accettato il messaggio. Per sapere se un comando è stato salvato serve una conferma del gioco.

## Compilare su Linux

[Blood](https://blood-lang.org/) è in fase pre-alpha. Usa la versione indicata del compilatore per riprodurre questa build.

Installa [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Clang e un compilatore C. Assicurati che `blood` sia nel `PATH`. Dalla radice del repository su Linux x86-64 esegui il comando seguente. Il nucleo usa solo la libreria standard di Blood.

```bash
mkdir -p build
(
  cd src
  BLOOD_CPU=generic blood build --offline --release fibrin \
    --emit cdylib --emit-header ../build/fibrin.h -o ../build/libfibrin.so
)
```

Otterrai `build/libfibrin.so` e il corrispondente `build/fibrin.h`. Gli stessi sorgenti si compilano anche per Windows x64. Usa l’header generato insieme alla relativa libreria.

<details>
<summary><strong>Prova in C con un messaggio ordinato e la sua conferma</strong></summary>

Salva il codice in `build/demo.c`. I due handle rappresentano le estremità di una sessione. L’esempio trasferisce i pacchetti in memoria e fa avanzare un orologio simulato di 30 ms per direzione.

```c
#include "fibrin.h"
#include <stdio.h>
#include <string.h>

int main(void) {
    enum { ORDERED = 1, WIRE = 0, EVENT = 1, HEADER = 20 };
    if (fibrin_version() != 3) return 1;
    uint64_t a = fibrin_open(42), b = fibrin_open(42);
    uint8_t packet[1200], event[1200];
    const uint8_t data[] = {7, 42};
    if (!a || !b) return 1;
    if (fibrin_send(a, 0, ORDERED, 0, 0, 0, 0, data, sizeof data) != 1) return 1;

    int n = fibrin_poll(a, 0, WIRE, packet, sizeof packet);
    if (n <= 0 || fibrin_input(b, 30, packet, n) != 1) return 1;
    n = fibrin_poll(b, 30, EVENT, event, sizeof event);
    if (n != HEADER + 2 || memcmp(event + HEADER, data, 2)) return 1;

    n = fibrin_poll(b, 30, WIRE, packet, sizeof packet);
    if (n <= 0 || fibrin_input(a, 60, packet, n) != 1) return 1;
    if (fibrin_stat(a, 0) != 0) return 1;
    if (fibrin_close(a) != 1 || fibrin_close(b) != 1) return 1;
    puts("Delivered and acknowledged");
    return 0;
}
```

```bash
cc -std=c11 -O2 -Wall -Wextra -Werror -Ibuild build/demo.c -Lbuild -lfibrin -o build/demo
LD_LIBRARY_PATH="$PWD/build" ./build/demo
```

Il programma stampa `Delivered and acknowledged`.

</details>

## Eseguire i test del nucleo

Con Blood 0.0.28 installato, esegui il comando dalla radice del repository. I test usano peer in memoria e un orologio simulato. Funzionano offline senza server, SDK o motore di gioco.

```bash
(cd src && BLOOD_CPU=generic blood test --release --offline)
```

Il risultato atteso è `passed=55 failed=0 skipped=0 refused=0`. Togli `--release` per eseguire gli stessi test nella macchina virtuale di Blood.

| File | Test | Cosa verifica |
| --- | ---: | --- |
| [peer_tests.blood](src/peer_tests.blood) | 30 | Ordine, conferme, limiti delle code, ritrasmissioni e riuso dei buffer |
| [path_tests.blood](src/path_tests.blood) | 8 | Ritmo, controllo del flusso, MTU del percorso e credito di invio |
| [compact_tests.blood](src/compact_tests.blood) | 4 | Negoziazione dei profili, datagrammi compatti e buffer di uscita insufficienti |
| [fragment_tests.blood](src/fragment_tests.blood) | 4 | Frammenti mancanti, ricomposizione e indipendenza dei flussi |
| [refresh_tests.blood](src/refresh_tests.blood) | 4 | Richieste di aggiornamento dello stato, versioni superate ed eventi in attesa |
| [recovery_tests.blood](src/recovery_tests.blood) | 5 | Perdita dell’ultimo messaggio, scadenze adattive e conferme tardive |

## Interfaccia C

Il [manifest del pacchetto](src/package.blood) elenca le 25 funzioni esportate da [abi.blood](src/abi.blood). Blood richiede una [dichiarazione FFI](https://github.com/anomalyco/blood/blob/v0.0.28/docs/guide/ffi.md) per queste esportazioni, che permettono al motore di gioco di chiamare la libreria tramite l’ABI C 3. Fibrin non dichiara importazioni di funzioni C esterne né librerie native di terzi. L’header generato dichiara anche le funzioni di supporto del runtime Blood. La libreria opera nel processo dell’applicazione con i suoi permessi.

- Usa l’header generato con la libreria. Prima di aprire un peer verifica che `fibrin_version()` restituisca `3`.
- Usa ogni handle sul thread che lo ha aperto. Dopo il successo di `fibrin_close` smetti di utilizzarlo.
- Mantieni validi tutti i buffer per la durata della chiamata. Ogni buffer scrivibile richiede accesso esclusivo alla propria memoria e non deve sovrapporsi agli altri argomenti.
- Usa `fibrin_step` per elaborare più record in una chiamata. Step e le funzioni batch usano lo stesso trasporto. Passa tempi in millisecondi che non tornano indietro e rispetta la scadenza di `fibrin_next` anche quando non arrivano pacchetti.

### Orologio facoltativo in nanosecondi

Prima di inviare o ricevere chiama `fibrin_advance_ns(handle, now_ns)` con un tempo monotono. Passa `now_ns / 1000000` alle funzioni che usano i millisecondi. Mantieni la stessa origine temporale. Dopo ogni ingresso o invio rileggi `fibrin_next_ns(handle)`. Su un handle valido `UINT64_MAX` indica che non ci sono scadenze programmate.

Per attivare il ritmo adattivo chiama `fibrin_adaptive(handle)` subito dopo l’apertura del peer. Verifica che restituisca `1` prima di avanzare l’orologio. Continua a fornire il tempo monotono in nanosecondi. Entrambe le modalità rispettano i limiti negoziati.

`fibrin_host_raw` serve alle applicazioni che riservano banda e regolano già la frequenza degli invii. Un valore positivo indica la lunghezza in byte del datagramma da trasmettere sul socket. Il traffico in attesa o una politica negoziata sul percorso possono impedire l’invio diretto.

Per segnalazioni riservate consulta [SECURITY.md](SECURITY.md).

## Ecosistema Desarius

Quando un ospite entra in una partita, **Aorta** risolve l’invito e individua il relay. **Atrium** inoltra i messaggi tra host e ospiti. **Fibrin** gestisce la consegna su ogni connessione. **Pulse** monitora i servizi. Puoi usare il nucleo di Fibrin anche da solo.

| Componente | Compito | Disponibilità |
| --- | --- | --- |
| **Nucleo Fibrin** | Trasporto nativo e funzioni C in [src](src/) | Incluso con doppia licenza |
| **Aorta** | Assegnazione delle stanze, titolarità, scadenze e inviti | Licenza separata |
| **Atrium** | Relay nativo, partecipanti e inoltro dei messaggi | Licenza separata |
| **Pulse** | Metriche dei servizi, pannelli e avvisi | Licenza separata |
| **Fireball** | Protocollo di gioco e integrazione nei client | Licenza separata |
| **Relay** e **Balancer** | Ricerca delle sessioni, inoltro del traffico e scelta del punto di accesso | Licenze separate |
| **Nexus** | Trasporto protetto e monitoraggio della connessione | Licenza separata |
| **SDK e integrazioni Fibrin** | C/C++, Go, Java, .NET, JavaScript, Unity, Unreal e gateway WebTransport | Licenze separate per i pacchetti esterni al repository |

Il [catalogo delle tecnologie Desarius](https://desarius.games/technology/) comprende anche la simulazione con **Legion**, la matematica multipiattaforma con **Bitstream64**, l’animazione con **Phalanx**, la costruzione dei mondi e gli strumenti di produzione. Disponibilità e condizioni di licenza dipendono dal prodotto.

### Come si svolge una partita

In [Desarius Games](https://desarius.games/) sviluppiamo giochi di strategia e cooperativi. In battaglia, l’ordine di spostare una squadra deve arrivare anche se si perde un pacchetto. La posizione dei soldati può essere già superata al fotogramma successivo. Abbiamo creato Fibrin perché il gioco possa distinguere questi casi e usare lo stesso trasporto con motori diversi.

Questo è il progetto della rete. Aorta gestisce inviti e assegnazione delle stanze. L’host approva gli ospiti e controlla la simulazione. I giocatori scambiano messaggi Fireball tramite connessioni Fibrin distinte verso Atrium. Pulse riceve le metriche fuori dal percorso di inoltro. Per il browser è previsto un gateway con licenza separata.

```mermaid
flowchart TD
    G["Ospite · Fireball"] -. "Invito" .-> A["Aorta"]
    A -. "Assegnazione stanza" .-> R["Atrium · relay"]
    H["Host · Fireball"] -. "Ammissione" .-> R
    G <-->|UDP| F1["Fibrin"]
    F1 <--> R
    R <--> F2["Fibrin"]
    F2 <-->|UDP| H
    B["Browser"] <-->|WebTransport| W["Gateway"]
    W <-->|Fibrin| R
    A -.-> P["Pulse"]
    R -.-> P
    classDef core fill:#e43229,stroke:#e43229,color:#fff
    class F1,F2 core
```

**Connessioni.** Con N giocatori una rete a maglia completa richiede N(N−1)/2 collegamenti fra coppie. Con un relay dedicato ne basta uno a giocatore. A 64 giocatori si passa da **2.016 a 64** collegamenti logici, il 96,8% in meno. È un calcolo sulla topologia. Inoltrare l’aggiornamento di ogni giocatore a tutti gli altri può ancora richiedere O(N²) copie e il relay aggiunge un passaggio.

### Come Fibrin sceglie cosa inviare

```mermaid
flowchart LR
    Q["Coda di invio"] --> D{"FIFO contigua e pronta?"}
    D -->|Sì| C["Riparti dal cursore"]
    D -->|No| S["Cerca nelle posizioni utilizzabili"]
    C --> B["Raggruppa messaggi compatibili"]
    S --> B
    B --> U["Datagramma UDP"]
```

Con **s** posizioni e **b** decisioni di invio, ripetere una scansione completa ogni volta può richiedere O(b × s) verifiche. Su una coda FIFO contigua e pronta il [cursore](src/peer.blood) avanza direttamente e la selezione richiede O(b). Posizioni vuote, priorità particolari o ritrasmissioni possono richiedere una scansione. Il calcolo riguarda solo la selezione. Codifica, copie e conferme continuano a consumare CPU.

## Benchmark

### Fibrin 0.3.29, ENet, KCP C e kcp2k a confronto

**Fibrin ha il p99 complessivo più basso nelle tre prove UDP. ENet ha il p99 più basso sui messaggi persi al primo invio.** Con jitter il p99 complessivo è di 104,61 ms per Fibrin e 106,30 ms per ENet. Se si considerano solo i messaggi da recuperare, i valori sono rispettivamente 115,87 e 111,40 ms.

#### Consegna ordinata su UDP diretto

| p99 di consegna (ms) | Fibrin 0.3.29 | ENet 1.3.18 | KCP C | kcp2k |
| --- | ---: | ---: | ---: | ---: |
| Ritardo fisso · Tutti | **101,37** | 105,17 | 111,98 | 111,81 |
| Jitter · Tutti | **104,61** | 106,30 | 113,59 | 113,73 |
| Fine raffica · Tutti | **106,89** | 107,23 | 121,55 | 120,12 |
| Ritardo fisso · Recuperi | 114,58 | **107,82** | 221,27 | 140,89 |
| Jitter · Recuperi | 115,87 | **111,40** | 131,85 | 141,39 |
| Fine raffica · Recuperi | 120,26 | **113,33** | 134,32 | 133,78 |

Abbiamo misurato il tempo dall’invio dell’applicazione alla consegna in ordine. Il p99 è il tempo entro cui arriva il 99% dei messaggi. **Tutti** indica la mediana dei dieci p99 misurati nelle due direzioni di cinque prove, con 10.000 messaggi per trasporto e profilo. **Recuperi** indica il p99 calcolato sull’insieme dei soli messaggi persi al primo invio, compresa l’attesa della ritrasmissione.

Ogni lato inviava un gruppo ogni 20 ms, alternando 1, 2, 3 e 4 messaggi da 64 byte. In ogni prova e per ogni direzione abbiamo scartato al primo invio gli stessi 12 gruppi su 400 (3%) per tutti i trasporti. Il ritardo fisso era di 30 ms per tratta. Gli altri due profili aggiungevano un jitter di ±4 ms. Nella prova di **fine raffica** abbiamo allungato di 200 ms la pausa dopo ogni sequenza di 16 gruppi. Le perdite potevano colpire solo l’ultimo gruppo di quattro messaggi. I messaggi persi al primo invio sono così saliti da 297 a 480 per trasporto. Più messaggi nello stesso pacchetto possono subire lo stesso ritardo, quindi le piccole differenze vanno interpretate con cautela.

[Percentili UDP, perdite e ritrasmissioni (CSV)](docs/udp-0329.csv) · [Singole prove per direzione (CSV)](docs/udp-runs-0329.csv)

#### Tempo CPU con adattatori .NET

Ogni cella indica il **tempo CPU mediano in nanosecondi** che un peer impiega per inviare un messaggio e riceverne uno. KCP C ha il costo più basso per i messaggi singoli. Fibrin ha il costo più basso per i gruppi da 4, 8 e 16.

| Messaggi per gruppo | Fibrin 0.3.29 | ENet 1.3.18 | KCP C | kcp2k |
| --- | ---: | ---: | ---: | ---: |
| 1 | 249,64 | 396,39 | **198,07** | 249,36 |
| 4 | **105,69** | 267,87 | 132,60 | 174,53 |
| 8 | **75,16** | 246,60 | 126,80 | 158,82 |
| 16 | **58,89** | 236,04 | 129,25 | 153,00 |

Due peer si sono scambiati in memoria messaggi da 64 byte alternando i gruppi tra due flussi. Ognuna delle sei prove ha misurato 100.000 messaggi per direzione dopo 1.000 cicli di riscaldamento. Il tempo simulato di andata e ritorno era di 60 ms senza perdite. Il tempo CPU include gli adattatori, le conferme e la verifica dei dati. Fibrin ha usato la sua API `Step`. [Sei prove per cella (CSV)](docs/cpu-0329.csv)

<details>
<summary><strong>Fibrin ed ENet su CPU condivisa · andata e ritorno, scambi al secondo e memoria a riposo</strong></summary>

Client e server comunicavano in locale sulla stessa CPU logica, con un processo attivo sulla seconda CPU logica dello stesso nucleo. La tabella riporta le mediane di 64 prove native o 56 prove .NET per trasporto. Ogni prova ha misurato 8.192 scambi di andata e ritorno con un numero fisso di messaggi per scambio, da uno a quattro. Il tempo CPU comprende entrambi i processi, il loro avvio e la scrittura dei risultati.

| Client e trasporto | p95 (µs) | p99 (µs) | CPU/scambio (µs) | Scambi/s |
| --- | ---: | ---: | ---: | ---: |
| Nativo · Fibrin 0.3.29 | 4,37 | 8,11 | 4,36 | 233.542 |
| Nativo · ENet 1.3.18 | 10,96 | 20,30 | 9,95 | 101.817 |
| .NET · Fibrin 0.3.29 | 5,25 | 10,04 | 8,90 | 179.984 |
| .NET · ENet 1.3.18 | 15,73 | 30,64 | 16,04 | 61.528 |

Su 2.048 peer inattivi, Fibrin ha richiesto **392 byte per peer** con le impostazioni di base e 768 con il controllo del percorso. ENet ha richiesto **547 byte** con un canale e 1.107 con otto, ripartendo fra i peer anche la memoria dei due host. Su sette prove, la mediana dell’aumento di memoria anonima proporzionale (PSS) per peer è stata di 564 byte per Fibrin base e 678 per ENet a un canale. Le configurazioni offrono funzionalità diverse.

[Scambi locali per dimensione del gruppo (CSV)](docs/echo-0329.csv) · [Memoria dei peer inattivi (CSV)](docs/idle-0329.csv)

</details>

**Ambiente di prova.** Abbiamo confrontato [ENet 1.3.18](https://github.com/lsalzman/enet/tree/2662c0de09e36f2a2030ccc2c528a3e4c9e8138a), [KCP C](https://github.com/skywind3000/kcp/tree/b1a7a2101dcbb96017681a500d6b82bbe5a88766) e [kcp2k](https://github.com/MirrorNetworking/kcp2k/tree/66efda6686f649838d42f078fbaabf56ac449de4) sullo stesso Intel Core i9-12900K con Linux x64 in WSL2. La prova UDP ha usato due ambienti di rete isolati sullo stesso kernel, senza relay. Abbiamo completato la connessione ENet prima di misurare la consegna. Il jitter e i tempi di esecuzione dei processi variavano tra le prove. Il nucleo Fibrin 0.3.29 era compilato con ottimizzazione guidata dal profilo e usava il ritmo adattivo nella prova UDP. KCP C e kcp2k usavano MTU di 1.200 byte, finestre di 128 pacchetti, intervallo di 10 ms e ritrasmissione rapida impostata a 2. Il confronto su macchine fisiche resta da verificare.

## Benchmark precedenti · Fibrin 0.3.6

Queste prove precedenti usavano versioni e carichi diversi su Intel Core i9-12900K con Ubuntu 24.04 in WSL2. I CSV contengono le singole misure. Gli eseguibili dei server e gli strumenti di prova restano privati.

### Quanto costa il solo trasporto?

**Nanosecondi di CPU per messaggio ordinato da 64 byte consegnato**, mediana di 10 prove per cella. In ogni prova abbiamo consegnato in memoria 480.000 messaggi su un singolo flusso. Abbiamo alternato l’ordine delle implementazioni, simulato un’andata e ritorno di 60 ms senza perdite e impostato la MTU a 1.200 byte. Fibrin usava il profilo 11. [KCP C](https://github.com/skywind3000/kcp) usava `ikcp_nodelay(1,10,2,1)` e finestre di 128. Il gruppo indica quanti messaggi erano pronti insieme per direzione. Il programma C effettua 1.000 cicli di riscaldamento e misura anche conferme e validazione del contenuto. La colonna KCP C proviene dalle prove con la 0.3.6.

| Gruppo | Fibrin 0.3.5 | Fibrin 0.3.6 | KCP C |
| ---: | ---: | ---: | ---: |
| 1 | 282,18 | 240,83 | **124,27** |
| 4 | 115,95 | 105,16 | **81,05** |
| 8 | 88,37 | 75,37 | 75,40 |
| 16 | 80,16 | **61,11** | 74,10 |
| 32 | 90,84 | **58,18** | 72,68 |
| 64 | 130,26 | **57,61** | 71,12 |

**KCP C è più veloce sul messaggio singolo.** In quel caso il costo di Fibrin 0.3.6 è 1,94 volte quello di KCP C. A otto messaggi sono quasi alla pari. A 64 Fibrin usa il 19,0% di tempo CPU in meno per messaggio rispetto a KCP C e il 55,8% in meno rispetto a Fibrin 0.3.5. A 64 messaggi Fibrin ha inviato quattro datagrammi dati e una conferma (4.469 byte compresi IPv4 e UDP), KCP C cinque e due (7.364 byte). Attendere di riempire un gruppo aggiunge latenza. Conviene inviare i comandi quando sono pronti.

In una prova separata di invio inaffidabile il profilo compatto (75) ha ridotto l’intestazione Fibrin da 18 a 10 byte. Con 32 byte di dati il tempo CPU mediano sulla 0.3.6 è sceso da 143,42 a 93,00 ns per messaggio.

CSV · [0.3.6 e KCP C](docs/micro-036.csv) · [0.3.5 e KCP C](docs/micro-035.csv) · [Pacchetti](docs/packets.csv) · [RAW 0.3.6](docs/raw-036.csv) · [RAW 0.3.5](docs/raw-035.csv)

### Quanto costa una stanza con 64 giocatori?

Un host e 63 ospiti simulati su UDP IPv4 locale. Ogni ospite inviava 15 input da 32 byte e riceveva 15 aggiornamenti di stato da 96 byte al secondo, più un messaggio ordinato da 64 byte al secondo per direzione. **Solo una consegna su 16 era affidabile.** R1 è il nostro relay di riferimento in .NET 10. Usa una versione locale di [KCP2K](https://github.com/MirrorNetworking/kcp2k) per sessioni e traffico inaffidabile. Sul canale affidabile abbiamo provato sia la versione gestita sia KCP C nativo su entrambe le estremità. La configurazione Desarius usa Fibrin 0.3.6 con datagrammi compatti, `fibrin_step` nel client e il relay nativo Atrium.

| Mediana delle prove | Fibrin + Atrium | R1 + KCP C | R1 + KCP2K |
| --- | ---: | ---: | ---: |
| CPU server, % di una CPU logica | 0,933 | 3,495 | 4,151 |
| Memoria server, PSS in MiB | 28,705 | 44,004 | 49,567 |
| Consegna p50, ms | 0,208 | 0,207 | 0,231 |
| Consegna p99, ms | 0,922 | 15,136 | 15,540 |
| Input p99, ms | 0,981 | 1,043 | 1,485 |
| Stati p99, ms | 0,723 | 0,922 | 2,271 |
| Ordinati p99, ms | 0,375 | 19,568 | 19,895 |
| Byte IP per consegna, entrambe le tratte | 227,28 | 230,25 | 230,37 |

**Il server Desarius ha usato il 73,3% di CPU in meno rispetto a R1 con KCP C e il 77,5% in meno rispetto a R1 con KCP2K.** La differenza fra le mediane di consegna di Desarius e R1 con KCP C è di circa 0,001 ms. Il divario sul p99 si concentra sui messaggi ordinati. Le misure riguardano il server completo. Runtime, pianificazione degli invii, buffer e relay contribuiscono al risultato. Queste prove non isolano il contributo di ciascun componente e non prevedono la latenza su Internet.

[Le 18 prove valide della stanza (CSV)](docs/room.csv) · Sei ordini di esecuzione bilanciati, 2 s di riscaldamento e 15 s di misura per prova, 30.240 consegne ciascuna, **544.320 in totale**, nessun messaggio perso o duplicato nelle prove valide. Abbiamo ripetuto l’intero gruppo con seme 736 perché il generatore aveva accumulato 35,1 ms di ritardo, oltre il limite di 10 ms. Server e generatore giravano su CPU logiche distinte. La CPU del server comprende tutti i suoi processi. Misuriamo il tempo dall’invio alla consegna all’applicazione ricevente e riportiamo la mediana dei percentili calcolati per ogni prova.

<details>
<summary><strong>Tutti i tentativi, i profili precedenti e le prove di interruzione</strong></summary>

[I 21 tentativi della stanza (CSV)](docs/attempts.csv) comprendono il gruppo escluso. Filtra `accepted_group = 1` per ottenere la tabella. Nell’ordine delle colonne il generatore ha usato il 2,494%, il 6,601% e il 7,442% di una CPU logica. Il tempo fra la presentazione del primo input e l’invio dell’ultimo dei 63 input è stato inferiore su R1 (0,157 ms con KCP C e 0,169 ms con KCP2K) rispetto a Desarius (0,232 ms). Questo intervallo misura il generatore. I percentili della consegna comprendono anche il lavoro successivo.

[Confronto precedente su 32 prove (CSV)](docs/profiles.csv) · Quattro prove per configurazione e modalità di chiamata con lo stesso carico di gioco. Con `step` e profilo 75, passando da 0.3.5 a 0.3.6 la CPU mediana del server è scesa dall’1,040% allo 0,954% di una CPU logica. Passando dal profilo 11 al 75 sulla 0.3.5 i byte IP per consegna sono scesi da 242,43 a 227,31. Lo zero identifica R1, che non usa profili Fibrin. La serie `legacy` usava chiamate separate di invio, lettura e ricezione mentre la macchina svolgeva altri lavori. Il p99 degli input sulla 0.3.6 era di 1,750 ms contro 1,291 ms su R1. Da quella serie sono stati esclusi tre gruppi completi e uno parziale. Le due serie hanno avuto carichi di sistema diversi, quindi non possiamo attribuire la differenza alla sola API.

[Prove di interruzione (CSV)](docs/interruption.csv) · In prove Desarius indipendenti abbiamo collegato due stanze da 64 e 2 partecipanti a 15 Hz su reti emulate con WireGuard sulla stessa macchina. Con 2 ms di ritardo per tratta sono arrivate tutte le 115.200 risposte in 120 secondi e 65 hanno superato il tick successivo. Con 10 ms per tratta e un’interruzione di 200 ms sono arrivate tutte le 9.600 risposte in 10 secondi e 256 hanno superato il tick successivo. Il p99 di andata e ritorno dal comando allo stato nella stanza più grande è passato da 10,741 a 195,398 ms. Ripetendo le prove durante altri lavori, le risposte tardive sono salite a 1.002 e 568. Questi tempi comprendono l’elaborazione dell’host e il ritorno dello stato. Il confronto della stanza sopra misura la consegna in una direzione.

</details>

## Prossimi passi

- Misurare separatamente le perdite nelle prime raffiche e quelle dopo la stima del tempo di andata e ritorno. Controllare insieme la latenza di recupero e le ritrasmissioni superflue.
- Ridurre il costo del primo comando di una sequenza senza ritardarlo in attesa di altri messaggi.
- Ripetere il confronto fra macchine fisiche con ritardi variabili, perdite e riordino dei pacchetti. Misurare sessioni lunghe e riconnessioni.
- Pubblicare carichi confrontabili e dati per singola prova a ogni modifica significativa, così gli sviluppatori potranno verificare eventuali regressioni nei propri giochi.

## Licenze

### Opzione 1 · Mozilla Public License 2.0

Puoi usare Fibrin in giochi commerciali secondo la [MPL 2.0](LICENSE). Puoi mantenere proprietari i file separati del gioco. Se distribuisci i sorgenti coperti, mantieni i file e le relative modifiche sotto MPL e conserva gli avvisi richiesti. Se distribuisci eseguibili, rendi disponibili ai destinatari i sorgenti coperti corrispondenti, comprese le modifiche, e indica come ottenerli. Il solo uso interno non richiede la pubblicazione dei sorgenti.

Consulta le [sezioni 3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/#responsibilities) e le [FAQ di Mozilla](https://www.mozilla.org/en-US/MPL/2.0/FAQ/). Fa fede il testo della licenza.

### Opzione 2 · Accordo commerciale

Contatta **Desarius Games S.R.L.** per condizioni di redistribuzione diverse, ad esempio per distribuire modifiche a Fibrin senza fornirne i sorgenti ai sensi della MPL. Serve un accordo scritto separato che individui versioni, prodotti e diritti concessi. Se rispetti la MPL, la licenza commerciale è facoltativa anche per un gioco a pagamento.

Le due opzioni riguardano il nucleo di Fibrin e i relativi test in `src/` e gli esempi di codice dei README. Questa distribuzione non concede diritti su altri prodotti, servizi, marchi o repository privati Desarius. I componenti di terzi mantengono le proprie condizioni. Quando distribuisci binari nativi, verifica il runtime e la libreria standard di Blood e conserva le licenze e le attribuzioni applicabili fornite con gli strumenti di compilazione.

Prima di proporre codice, [contatta il team](https://desarius.games/contact/) per concordare i diritti di distribuzione del contributo con entrambe le opzioni.

**[Licenze e integrazione](https://desarius.games/licensing/)** · [info@desarius.games](mailto:info@desarius.games?subject=Licenza%20Fibrin)<br>
Indicaci i componenti che ti servono, le piattaforme di destinazione e come intendi distribuire il software.
