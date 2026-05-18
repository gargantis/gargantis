---
title: "Peer-to-Peer Network"
---

Gargantis is a **pure peer-to-peer network**: there is no central server and no
privileged tier. Participants are homogeneous [nodes](Node.md) running
essentially the same software. A node that stays online continuously provides a
more stable base for discovery and data availability, but it is an ordinary
peer — the protocol grants it no special authority.

## Why pure P2P

- **No single point of failure or control.** The
  [Gargantisphere](Gargantisphere.md) survives any individual node leaving.
- **Content-addressed data.** Scene and stream data is identified by hash and
  fetched from whoever has it, via [Helia / IPFS](Helia-and-IPFS.md), not from
  an owning server.
- **Locality of interest.** A node subscribes only to the [realm](Realm.md)
  partitions it can see, using a
  [Bounding Volume Hierarchy](Bounding-Volume-Hierarchy.md), so traffic scales
  with attention rather than world size.

## Mechanisms

- **Transport & discovery:** libp2p (via [Helia](Helia-and-IPFS.md)) — peer
  discovery, NAT traversal, and pubsub topics per realm/stream.
- **Replication:** the append-only [log](The-Log.md) model gives ordering and
  durability so peers converge deterministically (see
  [Web Stream Message Protocol](Web-Stream-Message-Protocol.md)).
- **Always-on peers:** optional stability nodes — same code, run as a service.

## See also

- [Node](Node.md) · [Gargantis Architecture](Gargantis-Architecture.md) ·
  [Helia and IPFS](Helia-and-IPFS.md)
