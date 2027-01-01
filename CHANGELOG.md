# Fibrin core history

[Italiano](CHANGELOG.it.md) · [Build and test](README.md#build-on-linux)

The [manifest](src/package.blood) identifies the library version. Host integration notes describe how applications can use the existing core. Host programs and full SDKs are distributed separately. The history starts from the [0.3.6 public baseline](https://github.com/Desarius-Games/Fibrin/tree/v0.3.6-rc.1).

## 0.3.29

- When timing varies little, Fibrin can retry earlier. An acknowledgment that identifies a late original can postpone the first retry of another message on the same ordered flow once. Expired deadlines and detected gaps remain eligible for repair.

## 0.3.28

- Adaptive peers can increase the credit refill rate with fresh acknowledgments. Applications that already reserve bandwidth can request a raw datagram directly.

## 0.3.27 · Host integration with core 0.3.26

- Use the same monotonic time origin for the entire session. Read the next deadline again after every batch, including sustained traffic.

## 0.3.26

- Opt into continuous send credit with `fibrin_advance_ns`. Read the next deadline with `fibrin_next_ns`. The millisecond API remains available.

## 0.3.25 · Host integration with core 0.3.20

- Recheck the application deadline and pending repairs after idle time. Avoid carrying an optional delay into a fresh burst.

## 0.3.24 · Host integration with core 0.3.20

- A short optional pause may be skipped. When the peer has spent its credit, wait for the next eligible send time.

## 0.3.23 · Host integration with core 0.3.20

- Spread application sends across the available budget and check for incoming datagrams between bursts.

## 0.3.22 · Host integration with core 0.3.20

- Arm a single timer for the next deadline. If a reply and new data become ready together, service both before sleeping.

## 0.3.21 · Host integration with core 0.3.20

- Bound the receive wait by the next service deadline and return to polling after an idle period.

## 0.3.20

- The optional Blood timer uses observed wakeup delays to adjust short waits before sending new data.

## 0.3.19

- A Blood caller can space new bursts within a millisecond. Mandatory deadlines retain priority.

## 0.3.18

- Refine when an ordered message is retried while more data is in flight.

## 0.3.17

- Limit repeated recovery work when the flow is under pressure and keep other ready work moving.

## 0.3.16

- Allow the missing head of an ordered group to fill a gap even at the flow limit.

## 0.3.15

- Multiple ordered sends can be in flight together. Compatible repairs stay grouped.

## 0.3.14

- Peer and retry state use less storage. Ordered sends take gaps in the feedback into account.
- Small changes in round trip time keep the ordinary handling of missing packets.

## 0.3.13

- The retry timer takes recent round trip peaks into account. Reliable messages use smaller queue entries.
- Only shorten repeated waits while later datagrams still receive acknowledgments.

## 0.3.12

- Blood and C now share the same service step. Fibrin can recover earlier when round trips are stable.
- Reuse storage during repeated sends and validate compact groups without decoding every record twice.

## 0.3.11

- Service consecutive ordered datagrams together and avoid a queue copy for ready unordered events.

## 0.3.10

- Secondary flows allocate storage on demand. A single acknowledgment can cover a contiguous ordered run.
- Bound the storage retained for secondary flows while processing grouped acknowledgments.

## 0.3.9

- Allocate pacing state when a peer negotiates it. The eight flows keep independent delivery state with less idle storage.

## 0.3.8

- Peers can negotiate an acknowledgment map and compact state updates. Ordered groups can be delivered directly when the next messages are ready.

## 0.3.7

- The receiver reserves space for control traffic. A pending acknowledgment can cover duplicate and reordered packets.
