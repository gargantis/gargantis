---
title: "The Log"
---

A **log** is an append-only sequence of records ordered by time — a very simple
storage abstraction, and the one underneath every Gargantis stream. It acts as a
kind of messaging system with durability guarantees and strong ordering
semantics, and it solves the two problems every distributed data system has:
**ordering changes** and **distributing data**.

The load-bearing property is the **State Machine Replication Principle**: if two
identical, deterministic processes begin in the same state and get the same
inputs in the same order, they will produce the same output and end in the same
state. A [game loop](game-loop.md) is exactly such a process, which is why a
[realm](realm.md) can converge across the network with no authoritative server
deciding what is true.

## In a peer-to-peer network

The classic formulation assumes a broker, or an elected leader, that assigns the
order. Gargantis has neither: there is
[no central server](peer-to-peer-network.md) and every node is ephemeral. What
the protocol keeps is the *shape* — records appended and replayed in order —
carried by the
[Web Stream Message Protocol](web-stream-message-protocol.md) over
[Helia / IPFS](helia-and-ipfs.md), where content addressing makes a record's
identity its hash and replay a matter of fetching blocks from whichever peers
still hold them.

How a total order is agreed among peers — or whether realms should instead adopt
order-free convergent structures, in which concurrent updates merge without
anyone agreeing on a sequence — is **not yet specified**. The prior art below
maps that design space.

## External links

Similar concepts and prior art:

* [The Log: What every software engineer should know about real-time data's unifying abstraction](https://web.archive.org/web/20181229062300/https://engineering.linkedin.com/distributed-systems/log-what-every-software-engineer-should-know-about-real-time-datas-unifying) — Jay Kreps; the essay this entry is drawn from (LinkedIn's original is offline, so this is the Internet Archive copy)
* [Apache Kafka](https://en.wikipedia.org/wiki/Apache_Kafka) and its [log-centric design](https://kafka.apache.org/documentation/#design)
* [State machine replication](https://en.wikipedia.org/wiki/State_machine_replication) and [Raft](https://en.wikipedia.org/wiki/Raft_(algorithm)) — ordering by consensus
* [Conflict-free replicated data types](https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type) — convergence *without* a total order
* [Lamport timestamps](https://en.wikipedia.org/wiki/Lamport_timestamp) and [vector clocks](https://en.wikipedia.org/wiki/Vector_clock) — partial order without a leader
* [Event sourcing](https://martinfowler.com/eaaDev/EventSourcing.html) — Martin Fowler; state as a replayable record of changes
* [Transaction log](https://en.wikipedia.org/wiki/Transaction_log), [write-ahead logging](https://en.wikipedia.org/wiki/Write-ahead_logging), [journaling file system](https://en.wikipedia.org/wiki/Journaling_file_system), and [log-structured file system](https://en.wikipedia.org/wiki/Log-structured_file_system) on Wikipedia
* [Merkle DAG](https://docs.ipfs.tech/concepts/merkle-dag/) — how IPFS names and links immutable records

## See also

- [Web Stream Message Protocol](web-stream-message-protocol.md) ·
  [Game Loop](game-loop.md) · [Peer-to-Peer Network](peer-to-peer-network.md) ·
  [Helia and IPFS](helia-and-ipfs.md)
