---
title: "Helia and IPFS"
---

**Helia** is the modern JavaScript implementation of **IPFS** (the InterPlanetary
File System). It is a core building block of Gargantis: it provides
content-addressed storage and the libp2p networking stack that the
[peer-to-peer network](peer-to-peer-network.md) is built on, entirely inside the
[browser node](node.md).

## Role in Gargantis

- **Content addressing.** Scene assets and [JSON-3D](json-3d.md) documents are
  identified by cryptographic hash (CID). Any peer holding a CID can serve it,
  so there is no origin server (this replaces the legacy AWS S3/CloudFront
  origin entirely).
- **Transport & discovery.** libp2p (bundled with Helia) handles peer
  discovery, connection, NAT traversal, and **pubsub** — the substrate for
  per-[realm](realm.md) and per-stream topics.
- **Data plane for streams.** The [Web Stream Message Protocol](web-stream-message-protocol.md)
  and its [log](the-log.md) semantics ride on libp2p pubsub plus
  content-addressed blocks for replay.

## Deployment

The Hugo documentation site is deployable to **IPFS** as well as Cloudflare
Workers, so the docs themselves can be served by the same content-addressed
fabric as the protocol.

## See also

- [Peer-to-Peer Network](peer-to-peer-network.md) · [Node](node.md) ·
  [Gargantis Architecture](gargantis-architecture.md)
