# Fibrin

**Libreria di trasporto UDP per giochi multiplayer in tempo reale, scritta in Blood da [Desarius Games](https://desarius.games/)**<br>
Blood 0.0.28 · Fibrin 0.3.6 · ABI C 3 · Protocollo 2

[English](README.md) · [Compilazione](#compilare-su-linux) · [Ecosistema](#ecosistema-desarius) · [Licenze](#licenze) · [Contatta Desarius Games](https://desarius.games/licensing/)

Il gioco deve applicare ogni modifica all’inventario nell’ordine corretto. Per un giocatore in movimento può bastare la posizione più recente. Fibrin permette di scegliere come consegnare ogni messaggio, con otto flussi indipendenti per connessione. Un comando mancante su un flusso ordinato lascia procedere gli altri flussi.

L’applicazione fornisce i datagrammi UDP in ingresso e un orologio monotono. Fibrin restituisce i datagrammi da inviare, gli eventi da elaborare e la prossima scadenza. Socket, ciclo di gioco e instradamento delle sessioni restano sotto il controllo dell’applicazione.

**Questo repository contiene il nucleo autonomo di Fibrin.** Puoi usarlo secondo la [Mozilla Public License 2.0](LICENSE) oppure richiedere un [accordo commerciale separato](https://desarius.games/licensing/). Gli altri prodotti e le integrazioni Desarius richiedono licenze proprie.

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

Il programma stampa `Delivered and acknowledged`. L’[interfaccia C](src/abi.blood) espone anche `fibrin_step` per elaborare più record in una chiamata. Nel ciclo di gioco usa ogni handle sul thread che lo ha creato, passa tempi in millisecondi che non tornano indietro e rispetta la scadenza di `fibrin_next` anche quando non arrivano pacchetti.

</details>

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

## Licenze

### Opzione 1 · Mozilla Public License 2.0

Puoi usare Fibrin in giochi commerciali secondo la [MPL 2.0](LICENSE). Puoi mantenere proprietari i file separati del gioco. Se distribuisci i sorgenti coperti, mantieni i file e le relative modifiche sotto MPL e conserva gli avvisi richiesti. Se distribuisci eseguibili, rendi disponibili ai destinatari i sorgenti coperti corrispondenti, comprese le modifiche, e indica come ottenerli. Il solo uso interno non richiede la pubblicazione dei sorgenti.

Consulta le [sezioni 3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/#responsibilities) e le [FAQ di Mozilla](https://www.mozilla.org/en-US/MPL/2.0/FAQ/). Fa fede il testo della licenza.

### Opzione 2 · Accordo commerciale

Contatta **Desarius Games S.R.L.** per condizioni di redistribuzione diverse, ad esempio per distribuire modifiche a Fibrin senza fornirne i sorgenti ai sensi della MPL. Serve un accordo scritto separato che individui versioni, prodotti e diritti concessi. Se rispetti la MPL, la licenza commerciale è facoltativa anche per un gioco a pagamento.

Le due opzioni riguardano il nucleo di Fibrin in `src/` e gli esempi di codice dei README. Questa distribuzione non concede diritti su altri prodotti, servizi, marchi o repository privati Desarius. I componenti di terzi mantengono le proprie condizioni. Quando distribuisci binari nativi, verifica il runtime e la libreria standard di Blood e conserva le licenze e le attribuzioni applicabili fornite con gli strumenti di compilazione.

Prima di proporre codice, [contatta il team](https://desarius.games/contact/) per concordare i diritti di distribuzione del contributo con entrambe le opzioni.

**[Licenze e integrazione](https://desarius.games/licensing/)** · [info@desarius.games](mailto:info@desarius.games?subject=Licenza%20Fibrin)<br>
Indicaci i componenti che ti servono, le piattaforme di destinazione e come intendi distribuire il software.
