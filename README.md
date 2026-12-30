# Fibrin

**A UDP transport library for real-time multiplayer games, written in Blood by [Desarius Games](https://desarius.games/)**<br>
Blood 0.0.28 · Fibrin 0.3.6 · C ABI 3 · Wire protocol 2

[Italiano](README.it.md) · [Build](#build-on-linux) · [Ecosystem](#the-desarius-ecosystem) · [Licensing](#licensing) · [Contact Desarius Games](https://desarius.games/licensing/)

A game may need every inventory change in order, yet only the newest position of a moving player. Fibrin lets you choose delivery per message, with eight independent flows per peer. A missing command on one ordered flow does not hold up the next ordered message on another.

Your application supplies incoming UDP datagrams and a monotonic clock. Fibrin returns outgoing datagrams, application events and the next service deadline. You keep control of the socket, game loop and session routing.

**This repository contains the standalone Fibrin core.** Use it under the [Mozilla Public License 2.0](LICENSE) or obtain a [separate commercial agreement](https://desarius.games/licensing/). Other Desarius products and integrations require their own licenses.

## Choose a delivery mode

| Example | Mode | What the receiver gets |
| --- | --- | --- |
| Inventory commands | Reliable ordered | Messages in sequence within one flow |
| Independent chunks of data | Reliable unordered | Each complete message as soon as it is ready, with duplicates suppressed |
| Player positions | Unreliable sequenced | Newer versions replace pending older ones for the same key and generation |
| A transient visual effect | Unreliable | A single transmission attempt with no retry or ordering guarantee |

The [peer implementation](src/peer.blood) handles queues, acknowledgments and retransmission. Set priorities per flow to give time-sensitive commands precedence over bulk transfers. Peers can [negotiate](src/profile.blood) reliable fragmentation, compact unreliable packets, pacing and path MTU discovery.

**Integration boundary.** Fibrin itself does not encrypt datagrams or authenticate players. Your host must protect traffic, validate endpoints, authorize sessions and limit resource use. A transport acknowledgment confirms admission by the receiving peer. Use a game-level acknowledgment when a command must be committed to persistent state.

## Build on Linux

Install the [Blood 0.0.28 toolchain](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Clang and a C compiler. Put `blood` on your `PATH`. From the repository root on Linux x86-64, run the following command. The core uses only the Blood standard library.

```bash
mkdir -p build
(
  cd src
  BLOOD_CPU=generic blood build --offline --release fibrin \
    --emit cdylib --emit-header ../build/fibrin.h -o ../build/libfibrin.so
)
```

This creates `build/libfibrin.so` and its matching `build/fibrin.h`. The same source also builds on Windows x64. Keep the header with its matching library.

<details>
<summary><strong>Try an ordered message and its acknowledgment in C</strong></summary>

Save the following as `build/demo.c`. The two handles stand for opposite ends of one session. The example moves packets through memory and advances a simulated clock by 30 ms per direction.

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

The program prints `Delivered and acknowledged`. The [C interface](src/abi.blood) also provides `fibrin_step` to process multiple records in one call. In a game loop, keep each handle on its creating thread, use nondecreasing milliseconds and service `fibrin_next` even when the network is quiet.

</details>

## The Desarius ecosystem

In a hosted match, **Aorta** resolves an invitation and selects the relay. **Atrium** forwards game messages between the host and guests. **Fibrin** handles delivery on each connection. **Pulse** monitors the running services. You can use the Fibrin core independently of this arrangement.

| Component | Role | Availability |
| --- | --- | --- |
| **Fibrin core** | Native delivery engine and C exports in [src](src/) | Included here under dual licensing |
| **Aorta** | Room placement, ownership, leases and invitations | Separate license |
| **Atrium** | Native game relay, room membership and forwarding | Separate license |
| **Pulse** | Service metrics, dashboards and alerts | Separate license |
| **Fireball** | Game networking protocol and client integration | Separate license |
| **Relay** and **Balancer** | Session discovery, traffic forwarding and connection point selection | Separate licenses |
| **Nexus** | Protected transport and connection monitoring | Separate license |
| **Fibrin SDKs and integrations** | C/C++, Go, Java, .NET, JavaScript, Unity, Unreal and the WebTransport gateway | Separate licenses for packages outside this repository |

The wider [Desarius technology catalog](https://desarius.games/technology/) covers simulation with **Legion**, cross-platform math with **Bitstream64**, animation with **Phalanx**, world building and production tools. Each product has its own availability and licensing terms.

## Licensing

### Option 1 · Mozilla Public License 2.0

You may use Fibrin in commercial games under the [MPL 2.0](LICENSE). You can keep separate game files proprietary. If you distribute covered files in source form, keep them and their modifications under the MPL and preserve the required notices. If you distribute executables, make the corresponding covered source, including your changes, available to recipients and tell them how to get it. Internal use alone does not require public release.

See [sections 3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/#responsibilities) and the [Mozilla FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/). The license text governs.

### Option 2 · Commercial agreement

Contact **Desarius Games S.R.L.** if you need different redistribution terms, such as shipping changes to Fibrin without providing their source under the MPL. This option requires a separate written agreement. The agreement identifies the covered versions, products and rights. A commercial license is optional when you comply with the MPL.

Both options concern the Fibrin core in `src/` and the code examples in these READMEs. No other Desarius product, service, brand or private repository is licensed by this release. Third-party components retain their own terms. When shipping native builds, account for the Blood runtime and standard library and preserve the applicable license and attribution files from the toolchain.

Before contributing code, [contact the team](https://desarius.games/contact/) to discuss permission to distribute the contribution under both options.

**[Discuss licensing and integration](https://desarius.games/licensing/)** · [info@desarius.games](mailto:info@desarius.games?subject=Fibrin%20licensing)<br>
Tell us which components you need, your target platforms and how you plan to distribute the software.
