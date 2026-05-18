---
title: "Gargantis Scout"
---

**Gargantis Scout** is the browser-based explorer for the
[Gargantisphere](Gargantisphere.md): the JavaScript application that lets a
person enter the network, render [realms](Realm.md) with WebGL, and travel
between them through [portals](Portal.md). It runs in any modern web browser —
the browser *is* the platform, so there is no separate console or desktop client
(the legacy "Steam"/native-client clients are not part of the protocol vision).

Scout is itself an ordinary [node](Node.md): it joins the
[peer-to-peer network](Peer-to-Peer-Network.md) via
[Helia / IPFS](Helia-and-IPFS.md), subscribes to the visible parts of a realm
via the [Scene Composition Protocol](Scene-Composition-Protocol.md), and
represents the visitor with a [persona](Persona.md). "Exploring with Scout" and
"being a peer" are the same act.

## Status

The legacy `gargantis-scout` repo and its `static.gargantis.com` demos
(three.js / WebGL monster scene) are historical reference; their working ideas
are being subsumed into this monorepo. The Scout entry point will be served
statically (Hugo on Cloudflare Workers) and over [IPFS](Helia-and-IPFS.md).

## See also

- [Node](Node.md) · [Gargantisphere](Gargantisphere.md) · [Portal](Portal.md)
