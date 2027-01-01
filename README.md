# Fibrin

[![Built with Blood](docs/built-with-blood.svg)](https://github.com/anomalyco/blood)

**A UDP transport library for real-time multiplayer games, written in Blood by [Desarius Games](https://desarius.games/)**<br>
Blood 0.0.28 · Fibrin 0.3.29 · C ABI 3 · Wire protocol 2

[Italiano](README.it.md) · [Build](#build-on-linux) · [Tests](#run-the-core-tests) · [C ABI](#c-interface) · [Ecosystem](#the-desarius-ecosystem) · [Benchmarks](#benchmarks) · [Licensing](#licensing) · [Contact Desarius Games](https://desarius.games/licensing/)

**[Download the repository](https://github.com/Desarius-Games/Fibrin/archive/refs/heads/main.zip)** and open [docs/index.html](docs/index.html) locally for the charts, interactive network diagram and build commands in 33 languages. Keep the [docs](docs/) folder together. GitHub displays the HTML source.

A game may need every inventory change in order, yet only the newest position of a moving player. Fibrin lets you choose delivery per message, with eight independent flows per peer. A missing command on one ordered flow does not hold up the next ordered message on another.

Your application supplies incoming UDP datagrams and a monotonic clock. Fibrin returns outgoing datagrams, application events and the next service deadline. You keep control of the socket, game loop and session routing.

**This repository contains the standalone Fibrin core.** Use it under the [Mozilla Public License 2.0](LICENSE) or obtain a [separate commercial agreement](https://desarius.games/licensing/). Other Desarius products and integrations require their own licenses.

**Core 0.3.29 on `main`** · [Change history](CHANGELOG.md) · 55 offline tests passed on Linux and Windows x64. This is a development build. The [0.3.6 release candidate](https://github.com/Desarius-Games/Fibrin/releases/tag/v0.3.6-rc.1) has its own downloads. Build the matching library and header together.

With adaptive pacing enabled, Fibrin uses recent round trip peaks to schedule the first retry. If a late acknowledgment shows that the original arrived, Fibrin can defer the first retry of other messages on the same ordered flow once. This keeps the wire format and the original millisecond interface intact. See [the timer logic](src/recovery.blood) and [the offline tests](src/recovery_tests.blood).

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

[Blood](https://blood-lang.org/) is in pre-alpha. Use the pinned compiler version to reproduce this build.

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

The program prints `Delivered and acknowledged`.

</details>

## Run the core tests

With Blood 0.0.28 installed, run this from the repository root. The tests use in-memory peers and simulated time. They run offline without a server, SDK or game engine.

```bash
(cd src && BLOOD_CPU=generic blood test --release --offline)
```

Expect `passed=55 failed=0 skipped=0 refused=0`. Omit `--release` to run the same suite in the Blood VM.

| File | Tests | What it checks |
| --- | ---: | --- |
| [peer_tests.blood](src/peer_tests.blood) | 30 | Ordering, acknowledgments, queue limits, retransmission and buffer reuse |
| [path_tests.blood](src/path_tests.blood) | 8 | Pacing, flow control, path MTU and send credit |
| [compact_tests.blood](src/compact_tests.blood) | 4 | Profile negotiation, compact datagrams and short output buffers |
| [fragment_tests.blood](src/fragment_tests.blood) | 4 | Missing fragments, reassembly and isolation between flows |
| [refresh_tests.blood](src/refresh_tests.blood) | 4 | State refresh requests, old versions and pending events |
| [recovery_tests.blood](src/recovery_tests.blood) | 5 | Final message loss, adaptive deadlines and late acknowledgments |

## C interface

The [package manifest](src/package.blood) names the 25 functions exported by [abi.blood](src/abi.blood). Blood requires an [FFI declaration](https://github.com/anomalyco/blood/blob/v0.0.28/docs/guide/ffi.md) for these exports so a game engine can call the compiled library through C ABI 3. Fibrin declares no external C imports or third-party native libraries. The generated header also declares Blood runtime helpers. The library runs inside the host process with its permissions.

- Use the header generated with the library. Check that `fibrin_version()` returns `3` before opening a peer.
- Keep the handle on the thread that opened it. Once `fibrin_close` succeeds, discard the handle.
- Keep all buffers valid for the call. Give each writable buffer exclusive access to its memory. It must not overlap any other argument.
- Use `fibrin_step` to process multiple records in one call. Step and the batch functions drive the same transport. Pass nondecreasing milliseconds and service `fibrin_next` even when the network is quiet.

### Optional nanosecond clock

Before the first send or input, call `fibrin_advance_ns(handle, now_ns)` with a monotonic timestamp. Pass `now_ns / 1000000` to calls that take milliseconds. Keep the same time origin. After processing input or sending data, read `fibrin_next_ns(handle)` again. A value of `UINT64_MAX` means there is no scheduled work on a valid handle.

Call `fibrin_adaptive(handle)` immediately after opening the peer to enable feedback-based pacing. Check for a return value of `1` before advancing the clock. Continue to supply monotonic nanoseconds. Both the fixed and adaptive clocks respect negotiated limits.

`fibrin_host_raw` is for applications that already reserve bandwidth and enforce their own send rate. A positive return value is the datagram size in bytes. Send that datagram through your socket. Pending traffic or a negotiated path policy may prevent this direct send.

See [SECURITY.md](SECURITY.md) for private reporting instructions.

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

### How a hosted match fits together

We build strategy and co-op games at [Desarius Games](https://desarius.games/). In a battle, an order to move a squad must survive a lost packet. Its position can be out of date by the next frame. We built Fibrin so the game can express that distinction and keep the same transport across engines.

This is the intended architecture. Aorta handles invitations and placement. The host approves guests and owns the simulation. The game loop sends Fireball messages over separate Fibrin connections to Atrium. Pulse receives metrics outside the forwarding path. A browser can connect through a separately licensed gateway.

```mermaid
flowchart TD
    G["Guest · Fireball"] -. "Invite" .-> A["Aorta"]
    A -. "Room assignment" .-> R["Atrium · relay"]
    H["Host · Fireball"] -. "Admission" .-> R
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

**Connections.** For N players, a full mesh needs N(N−1)/2 pairwise links. One connection per player to a dedicated relay needs N. At 64 players that is **2,016 vs 64** logical links, a 96.8% reduction. This is a topology calculation. Broadcasting every player's update to every other player can still cost O(N²) in forwarded copies. The relay also adds a hop.

### How Fibrin selects work

```mermaid
flowchart LR
    Q["Send queue"] --> D{"Contiguous ready FIFO?"}
    D -->|Yes| C["Resume at cursor"]
    D -->|No| S["Scan eligible slots"]
    C --> B["Pack compatible messages"]
    S --> B
    B --> U["UDP datagram"]
```

With **s** slots and **b** send decisions, scanning all slots each time can take O(b × s) inspections. On a dense, ready FIFO the [cursor](src/peer.blood) advances directly, reducing selection to O(b). Gaps, special priorities or retries can require a scan. This bound covers selection only. Encoding, copying and acknowledgments still cost CPU.

## Benchmarks

### Fibrin 0.3.29 vs ENet, KCP C and kcp2k

**Fibrin had the lowest overall p99 in all three UDP tests. ENet had the lowest p99 for messages that needed recovery.** With jitter, the overall p99 was 104.61 ms for Fibrin and 106.30 ms for ENet. For messages lost on the first send, it was 115.87 ms and 111.40 ms respectively.

#### Ordered delivery over direct UDP

| Delivery p99 (ms) | Fibrin 0.3.29 | ENet 1.3.18 | KCP C | kcp2k |
| --- | ---: | ---: | ---: | ---: |
| Fixed delay · All | **101.37** | 105.17 | 111.98 | 111.81 |
| Jitter · All | **104.61** | 106.30 | 113.59 | 113.73 |
| End of train · All | **106.89** | 107.23 | 121.55 | 120.12 |
| Fixed delay · Recovery | 114.58 | **107.82** | 221.27 | 140.89 |
| Jitter · Recovery | 115.87 | **111.40** | 131.85 | 141.39 |
| End of train · Recovery | 120.26 | **113.33** | 134.32 | 133.78 |

We timed each message from application submission to in-order delivery. The p99 is the time by which 99% of messages arrived. **All** reports the median of ten directional p99s from five bidirectional runs, covering 10,000 messages per transport and profile. **Recovery** reports one p99 across all messages lost on the first send, including the wait for retransmission.

Each side sent a group every 20 ms, cycling through 1, 2, 3 and 4 messages of 64 bytes each. We dropped the same 12 of 400 groups (3%) on the first send for every transport, in each direction and run. Fixed delay was 30 ms one way. The other profiles added ±4 ms of jitter. In the **end-of-train** test, we added 200 ms to the gap after every 16 groups. Only the last group of four could be lost. That raised first-send losses from 297 to 480 messages per transport. Messages sharing a packet can share a delay, so small differences merit caution.

[UDP percentiles, losses and retries (CSV)](docs/udp-0329.csv) · [Individual directions and runs (CSV)](docs/udp-runs-0329.csv)

#### CPU time with .NET adapters

Each cell shows **median CPU time in nanoseconds per peer** to send one message and receive one. KCP C used the least CPU for single messages. Fibrin used the least for bursts of 4, 8 and 16.

| Messages per burst | Fibrin 0.3.29 | ENet 1.3.18 | KCP C | kcp2k |
| --- | ---: | ---: | ---: | ---: |
| 1 | 249.64 | 396.39 | **198.07** | 249.36 |
| 4 | **105.69** | 267.87 | 132.60 | 174.53 |
| 8 | **75.16** | 246.60 | 126.80 | 158.82 |
| 16 | **58.89** | 236.04 | 129.25 | 153.00 |

Two peers exchanged 64-byte messages in memory and alternated bursts between two streams. Each of six runs measured 100,000 messages per direction after 1,000 warm-up rounds. The simulated round trip was 60 ms with no loss. CPU time includes the adapters, acknowledgments and payload checks. Fibrin used its `Step` API. [Six runs per cell (CSV)](docs/cpu-0329.csv)

<details>
<summary><strong>Fibrin and ENet on a shared CPU · round trips, throughput and idle memory</strong></summary>

Client and server shared one logical CPU on loopback while a background task ran on its SMT sibling. The table shows medians across 64 native or 56 .NET runs per transport. Each run measured 8,192 round trips at one fixed group size, from one to four messages per exchange. CPU time includes both processes, startup and output.

| Client and transport | p95 (µs) | p99 (µs) | CPU/exchange (µs) | Exchanges/s |
| --- | ---: | ---: | ---: | ---: |
| Native · Fibrin 0.3.29 | 4.37 | 8.11 | 4.36 | 233,542 |
| Native · ENet 1.3.18 | 10.96 | 20.30 | 9.95 | 101,817 |
| .NET · Fibrin 0.3.29 | 5.25 | 10.04 | 8.90 | 179,984 |
| .NET · ENet 1.3.18 | 15.73 | 30.64 | 16.04 | 61,528 |

Across 2,048 idle peers, Fibrin requested **392 bytes per peer** with default settings and 768 with path control. ENet requested **547 bytes** with one channel and 1,107 with eight, including its two hosts spread across the peers. In seven runs the median increase in anonymous proportional set size (PSS) per peer was 564 bytes for default Fibrin and 678 for one-channel ENet. These configurations provide different features.

[Loopback by burst size (CSV)](docs/echo-0329.csv) · [Idle peer measurements (CSV)](docs/idle-0329.csv)

</details>

**Test setup.** We tested [ENet 1.3.18](https://github.com/lsalzman/enet/tree/2662c0de09e36f2a2030ccc2c528a3e4c9e8138a), [KCP C](https://github.com/skywind3000/kcp/tree/b1a7a2101dcbb96017681a500d6b82bbe5a88766) and [kcp2k](https://github.com/MirrorNetworking/kcp2k/tree/66efda6686f649838d42f078fbaabf56ac449de4) on the same Intel Core i9-12900K running Linux x64 under WSL2. The UDP test used two isolated network namespaces on one kernel, with no relay. We completed the ENet handshake before timing delivery. Scheduling and jitter varied between runs. Fibrin used a profile-guided build of the 0.3.29 core with adaptive pacing in the UDP test. KCP C and kcp2k used a 1,200-byte MTU, 128-packet windows, a 10 ms interval and fast resend set to 2. These local runs do not establish performance across physical machines.

## Earlier benchmarks · Fibrin 0.3.6

These earlier tests used different workloads and builds on an Intel Core i9-12900K running Ubuntu 24.04 under WSL2. The CSV files contain individual measurements. The server binaries and test harnesses remain private.

### What does the transport cost on its own?

**CPU nanoseconds per delivered 64-byte ordered message**, median of 10 runs per cell. Each run delivered 480,000 messages in memory on a single stream. We alternated implementation order, used a simulated 60 ms round trip with zero loss and an MTU of 1,200 bytes. Fibrin used profile 11. [KCP C](https://github.com/skywind3000/kcp) used `ikcp_nodelay(1,10,2,1)` and windows of 128. The batch is the number of messages ready together per direction. The C program warms up for 1,000 cycles and includes acknowledgments and content validation in its timings. The KCP C column comes from the 0.3.6 comparison.

| Batch | Fibrin 0.3.5 | Fibrin 0.3.6 | KCP C |
| ---: | ---: | ---: | ---: |
| 1 | 282.18 | 240.83 | **124.27** |
| 4 | 115.95 | 105.16 | **81.05** |
| 8 | 88.37 | 75.37 | 75.40 |
| 16 | 80.16 | **61.11** | 74.10 |
| 32 | 90.84 | **58.18** | 72.68 |
| 64 | 130.26 | **57.61** | 71.12 |

**KCP C leads on single messages.** Fibrin 0.3.6 costs 1.94× as much there. At eight messages they are effectively tied. At 64, Fibrin uses 19.0% less CPU time per message than KCP C and 55.8% less than Fibrin 0.3.5. At that batch size Fibrin sent four data datagrams and one ACK (4,469 bytes including IPv4/UDP), versus five and two (7,364 bytes) for KCP C. Waiting to fill a batch adds latency. Send commands when they are ready.

In a separate unreliable test, the compact profile (75) cut the Fibrin header from 18 to 10 bytes. At 32 bytes of payload, median CPU time fell from 143.42 to 93.00 ns per message on 0.3.6.

CSV · [0.3.6 vs KCP C](docs/micro-036.csv) · [0.3.5 vs KCP C](docs/micro-035.csv) · [Packets](docs/packets.csv) · [RAW 0.3.6](docs/raw-036.csv) · [RAW 0.3.5](docs/raw-035.csv)

### What does a 64-player room cost?

One host and 63 simulated guests used IPv4 UDP loopback. Each guest sent 15 inputs of 32 bytes and received 15 state updates of 96 bytes per second, plus one ordered 64-byte message per second in each direction. **Only 1 in 16 deliveries used reliable transport.** R1 is our .NET 10 reference relay. It uses a local build of [KCP2K](https://github.com/MirrorNetworking/kcp2k) for sessions and unreliable traffic. We tested its reliable channel with the managed implementation and with native KCP C on both ends. The Desarius build uses Fibrin 0.3.6 with compact datagrams, `fibrin_step` on the client and a native Atrium relay.

| Median across runs | Fibrin + Atrium | R1 + KCP C | R1 + KCP2K |
| --- | ---: | ---: | ---: |
| Server CPU, % of one logical CPU | 0.933 | 3.495 | 4.151 |
| Server memory, PSS in MiB | 28.705 | 44.004 | 49.567 |
| Delivery p50, ms | 0.208 | 0.207 | 0.231 |
| Delivery p99, ms | 0.922 | 15.136 | 15.540 |
| Inputs p99, ms | 0.981 | 1.043 | 1.485 |
| State p99, ms | 0.723 | 0.922 | 2.271 |
| Ordered p99, ms | 0.375 | 19.568 | 19.895 |
| IP bytes per delivery, both legs | 227.28 | 230.25 | 230.37 |

**The Desarius server used 73.3% less CPU than R1 with KCP C and 77.5% less than R1 with KCP2K.** Median delivery with native KCP C was within 0.001 ms of Desarius. The large p99 difference is concentrated in ordered messages. These are whole-server results. Runtime, scheduling, buffering and the relay all affect them. They cannot isolate the contribution of any one component or predict Internet latency.

[All 18 accepted room runs (CSV)](docs/room.csv) · Six balanced orders, 2 s warm-up and 15 s measured per run, 30,240 deliveries each, **544,320 total**, zero missing or duplicate messages in accepted runs. We repeated the entire group for seed 736 after the load generator fell 35.1 ms behind its schedule, above the 10 ms limit. Server and generator ran on separate logical CPUs. Server CPU includes all server processes. We measured delivery from submission to application at the receiver and report medians of per-run percentiles.

<details>
<summary><strong>All attempts, earlier profiles and interruption tests</strong></summary>

[All 21 room attempts (CSV)](docs/attempts.csv) includes the discarded group. Filter `accepted_group = 1` to match the table. The generator used 2.494%, 6.601% and 7.442% of a logical CPU in table order. The span from submitting the first input to sending the last of 63 inputs was shorter for R1 (0.157 ms with KCP C and 0.169 ms with KCP2K) than for Desarius (0.232 ms). This measures the generator. The delivery percentiles include subsequent work too.

[Earlier 32-run comparison (CSV)](docs/profiles.csv) · Four runs per build and driver using the same traffic pattern. With `step` and profile 75, upgrading from 0.3.5 to 0.3.6 reduced median server CPU from 1.040% to 0.954% of a logical CPU. Switching from profile 11 to 75 on 0.3.5 reduced IP bytes per delivery from 242.43 to 227.31. Profile 0 identifies R1, which has no Fibrin profile. The `legacy` series used separate send, poll and input calls while other jobs shared the machine. Its 0.3.6 input p99 was 1.750 ms versus 1.291 ms on R1. Three complete groups and one partial group were excluded in that series. The two driver series ran under different loads, so their difference cannot be attributed to the API alone.

[Interruption tests (CSV)](docs/interruption.csv) · In independent Desarius tests we connected two rooms of 64 and 2 participants at 15 Hz through emulated links and WireGuard on one machine. With 2 ms delay per leg, all 115,200 replies arrived in 120 seconds and 65 missed the next tick. With 10 ms per leg and a 200 ms outage, all 9,600 replies arrived in 10 seconds and 256 missed the next tick. Command-to-state round-trip p99 in the larger room rose from 10.741 to 195.398 ms. Repeating while other jobs ran raised late replies to 1,002 and 568. These timings include the return trip and the host's work. The room comparison above measures one-way delivery.

</details>

## What we plan to improve

- Measure losses in the first few bursts separately from losses after the peer has learned the round trip time. Track recovery latency and unnecessary retransmissions together.
- Reduce the cost of the first command in a burst without delaying it to wait for other messages.
- Repeat the room comparison across physical machines with jitter, loss and reordering. Track long sessions and reconnects.
- Publish comparable workloads and per-run data alongside future changes so developers can check regressions on their own workloads.

## Licensing

### Option 1 · Mozilla Public License 2.0

You may use Fibrin in commercial games under the [MPL 2.0](LICENSE). You can keep separate game files proprietary. If you distribute covered files in source form, keep them and their modifications under the MPL and preserve the required notices. If you distribute executables, make the corresponding covered source, including your changes, available to recipients and tell them how to get it. Internal use alone does not require public release.

See [sections 3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/#responsibilities) and the [Mozilla FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/). The license text governs.

### Option 2 · Commercial agreement

Contact **Desarius Games S.R.L.** if you need different redistribution terms, such as shipping changes to Fibrin without providing their source under the MPL. This option requires a separate written agreement. The agreement identifies the covered versions, products and rights. A commercial license is optional when you comply with the MPL.

Both options concern the Fibrin core and its tests in `src/` and the code examples in these READMEs. No other Desarius product, service, brand or private repository is licensed by this release. Third-party components retain their own terms. When shipping native builds, account for the Blood runtime and standard library and preserve the applicable license and attribution files from the toolchain.

Before contributing code, [contact the team](https://desarius.games/contact/) to discuss permission to distribute the contribution under both options.

**[Discuss licensing and integration](https://desarius.games/licensing/)** · [info@desarius.games](mailto:info@desarius.games?subject=Fibrin%20licensing)<br>
Tell us which components you need, your target platforms and how you plan to distribute the software.
