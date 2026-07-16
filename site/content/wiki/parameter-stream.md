---
title: "Parameter Stream"
---

A **parameter stream** specifies numerical, Boolean, and other parameters that
typically vary **quickly** over time — the positions, rotations, and states that
change as a [realm](realm.md)'s [game loop](game-loop.md) runs. It is the
fast-moving counterpart to the [structural stream](structural-stream.md), and
together the two carry the
[Scene Composition Protocol](scene-composition-protocol.md).

## Higher-order derivatives

A parameter may carry derivatives alongside its value: a point's position can
also specify velocity and acceleration. This is what lets a [node](node.md)
**extrapolate** between updates instead of waiting for them — it renders the
predicted value each frame and corrects when the next record arrives. Motion
then stays smooth at frame rate while the stream runs at whatever rate the
network and the loop sustain, and an update becomes a *correction* rather than a
hard requirement.

That property matters more here than in a client/server game. Records reach a
node through [peers](peer-to-peer-network.md) that may leave mid-stream, so
gaps are ordinary; a representation that degrades into prediction rather than
into a stall is the difference between a realm that stutters under churn and one
that does not.

This is the bargain networked simulation has always made under the name **dead
reckoning**: tolerance of latency and loss, paid for with visible correction
when a prediction was wrong. How corrections are blended, and how much
divergence is tolerated before a snap, is **not yet specified**.

## External links

Similar concepts and prior art:

* [Dead reckoning](https://en.wikipedia.org/wiki/Dead_reckoning) on Wikipedia — including its use in networked simulation
* [Distributed Interactive Simulation](https://en.wikipedia.org/wiki/Distributed_Interactive_Simulation) — the standard that made dead reckoning normative
* [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation/) — Gaffer on Games
* [Netcode](https://en.wikipedia.org/wiki/Netcode) and [delta encoding](https://en.wikipedia.org/wiki/Delta_encoding) on Wikipedia

## See also

- [Structural Stream](structural-stream.md) · [Game Loop](game-loop.md) ·
  [Transform](transform.md) ·
  [Web Stream Message Protocol](web-stream-message-protocol.md)
