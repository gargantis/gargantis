---
title: "Web Stream Message Protocol"
---

The **Web Stream Message Protocol (WSMP)** defines how a **web stream** is
carried between [nodes](node.md). A web stream is a resource that provides data
to many subscribers in the form of a replicated [log](the-log.md) of messages.
The channel between publisher and subscriber is **bidirectional and symmetric**:
what a publisher emits may depend on messages its subscribers send, so a stream
is a conversation rather than a broadcast.

Web streams carry both stream kinds the
[Scene Composition Protocol](scene-composition-protocol.md) uses — the
[structural stream](structural-stream.md) and the
[parameter stream](parameter-stream.md). The same abstraction composes into data
pipelines, where a stage consumes web streams and publishes another, and it
simplifies distributing updates to a replicated store.

## In a peer-to-peer network

WSMP rides on **[Helia / IPFS](helia-and-ipfs.md)**: libp2p pubsub topics per
realm and per stream for live delivery, and content-addressed blocks for replay,
so a late-joining or reconnecting [node](node.md) can catch up from any peer
that still holds the blocks rather than from an origin. Because every node is
ephemeral, a stream is not hosted anywhere in particular — it exists for as long
as some subset of peers still carries it, with the availability characteristics
described under [Peer-to-Peer Network](peer-to-peer-network.md).

The earlier design proposed building on **Aeron** — a server-oriented messaging
system chosen for its throughput and latency — and adding a symmetric protocol,
simpler connection establishment, and a persistent backing store for replay.
That framing predates the peer-to-peer protocol and is kept below as prior art
only.

## External links

Similar concepts and prior art:

* [libp2p](https://libp2p.io/) — [concepts](https://docs.libp2p.io/concepts/) and the [gossipsub spec](https://github.com/libp2p/specs/tree/master/pubsub/gossipsub), the pubsub layer WSMP would ride on
* [Publish–subscribe pattern](https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern) and [gossip protocols](https://en.wikipedia.org/wiki/Gossip_protocol) on Wikipedia
* [Aeron](https://github.com/aeron-io/aeron) — the low-latency replicated-log transport the legacy design proposed building on
* [Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka) — replicated logs with replay, broker-based
* [WebTransport](https://developer.mozilla.org/en-US/docs/Web/API/WebTransport), [WebRTC](https://en.wikipedia.org/wiki/WebRTC), and [MQTT](https://en.wikipedia.org/wiki/MQTT) — browser-reachable and lightweight transports

## See also

- [The Log](the-log.md) · [Helia and IPFS](helia-and-ipfs.md) ·
  [Structural Stream](structural-stream.md) ·
  [Parameter Stream](parameter-stream.md)
