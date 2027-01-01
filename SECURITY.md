# Reporting a security issue in Fibrin

[Italiano](#segnalare-un-problema-di-sicurezza)

Please email [info@desarius.games](mailto:info@desarius.games?subject=Fibrin%20security) with the subject **Fibrin security**. This mailbox belongs to Desarius Games. Keep the report private and leave technical details out of public issues, discussions and pull requests.

For the standalone Fibrin core and its C interface, include what you know about the following.

- Affected release or commit, operating system, architecture and Blood version.
- What you expected, what happened and how it affects the application.
- A minimal example using synthetic data, ideally a local test that runs without a server.

Remove credentials, personal data and live player traffic before sending. If the details are sensitive, start with a short summary and ask us to arrange a suitable way to exchange the rest. Please coordinate disclosure with us before publishing the details.

## Scope

Include the version in [the package manifest](src/package.blood) and the Git commit when reporting an issue on `main`. You can also report problems in earlier versions. Identify the affected version even if you have not tried the latest one. This repository covers the core in [src](src/). Mention the specific Desarius component if the issue involves a separate product.

Fibrin handles datagram delivery. The host application is responsible for authenticating players, protecting traffic and managing resources. For native builds, the caller must follow the buffer and handle requirements in the [C interface guide](README.md#c-interface).

## Segnalare un problema di sicurezza

Scrivi a [info@desarius.games](mailto:info@desarius.games?subject=Fibrin%20security) con oggetto **Fibrin security**. La casella è di Desarius Games. Mantieni riservati i dettagli tecnici ed evita di inserirli in issue, discussioni o pull request pubbliche.

Indica, se disponibili, versione o commit, sistema operativo, architettura e versione di Blood. Descrivi il comportamento atteso, quello osservato e l’impatto sull’applicazione. È utile un esempio minimo con dati sintetici, riproducibile in locale senza server.

Rimuovi credenziali, dati personali e traffico reale dei giocatori. Per informazioni sensibili, invia prima una sintesi e chiedici di concordare un canale adatto per i dettagli. Concorda con noi i tempi di divulgazione prima della pubblicazione.

Per le segnalazioni su `main` indica la versione nel [manifest](src/package.blood) e il commit Git. Puoi segnalare anche problemi delle versioni precedenti. Questo repository comprende il nucleo in [src](src/) e la sua [interfaccia C](README.it.md#interfaccia-c). Se il problema riguarda un altro prodotto Desarius, indicane il nome.
