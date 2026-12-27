---
title: "Gargantis Scout"
---

**Gargantis Scout** is the browser-based explorer for the
[Gargantisphere](gargantisphere.md): the JavaScript application that lets a
person enter the network, render [realms](realm.md) with WebGPU, and travel
between them through [portals](portal.md). It runs in any web browser that has
WebGPU — the browser *is* the platform, so there is no separate console or
desktop client (the legacy "Steam"/native-client clients are not part of the
protocol vision).

Scout is itself an ordinary [node](node.md): it joins the
[peer-to-peer network](peer-to-peer-network.md) via
[Helia / IPFS](helia-and-ipfs.md), subscribes to the visible parts of a realm
via the [Scene Composition Protocol](scene-composition-protocol.md), and
represents the visitor with a [persona](persona.md). "Exploring with Scout" and
"being a peer" are the same act.

## Status

The legacy `gargantis-scout` repo and its `static.gargantis.com` demos
(three.js / WebGL monster scene) are historical reference; their working ideas
are being subsumed into this monorepo. The Scout entry point will be served
statically (Hugo on Cloudflare Workers) and over [IPFS](helia-and-ipfs.md).

## See also

- [Node](node.md) · [Gargantisphere](gargantisphere.md) · [Portal](portal.md)
