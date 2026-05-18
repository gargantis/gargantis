# Bitsy Ledger — an aspirational value & permanence layer for Gargantis

> **Status: ASPIRATIONAL / RESEARCH. Not part of the protocol.**
> This memo is deliberately kept **out of the Hugo wiki** and the `site/`
> documentation. It is a design exploration, not a specification, and nothing
> in the shipped or planned protocol depends on it. It exists to be argued
> with. Where it asserts something hard, it says so.

## 1. The idea, in one paragraph

Gargantis already has the hard half of a decentralised system: a pure
peer-to-peer network of homogeneous browser nodes with content addressing and
transport on Helia / IPFS. The aspiration here is to add a **value and data-
permanence layer** on top of that substrate that (a) is **not block-oriented**
— transactions are individual vertices in an [IOTA-style
Tangle](#3-borrowing-the-tangle-honestly) (a DAG), at fine granularity, rather
than batched into blocks; (b) keeps the **payload itself in IPFS**, with each
ledger vertex carrying only metadata plus content identifiers (CIDs); (c) is
**Ethereum-compatible**, running the **EVM** so existing Solidity contracts and
tooling work unchanged; and (d) is denominated in **Bitsy**, a unit whose
purchasing power tracks the real cost of **storing data for a period of time**,
with a companion instrument for **storing data forever**. The thesis is that a
money whose value is *defined by* the cost of information persistence is the
natural currency for a network whose reason to exist is information
persistence — and that the storage economy is not a bolt-on but the thing that
makes "the data lives in IPFS" actually true.

## 2. Decomposing the requirement

| Desired property | Closest prior art | What to borrow | What to avoid |
|---|---|---|---|
| Not block-oriented; per-transaction granularity | IOTA Tangle (original) | DAG vertices reference prior tips; no monolithic blocks | The belief that an *unstructured, leaderless* DAG alone can finalise smart-contract state (IOTA itself abandoned this) |
| Payload in IPFS, ledger holds pointers | Filecoin / IPLD, content addressing | Vertices carry CIDs + storage attestations; bytes live in the data plane | A CID with nothing guaranteeing the bytes stay retrievable (a dangling pointer) |
| Ethereum-compatible execution | Fantom/Sonic (Lachesis), Hedera, Aleph Zero, Aptos Block-STM | DAG for dissemination + a consensus layer that derives a *total order*, then a (parallelised) EVM over that order | Expecting the EVM to run directly on a partial order |
| Currency = cost of storage for a time | Filecoin storage market, Solana rent | Protocol *is* the dominant storage market; price discovery + burn/mint against **proven** physical storage | A hard fiat/oracle peg with no physical anchor |
| Currency = cost of storage forever | Arweave endowment | Pay-once principal; perpetual payout funded by declining storage cost | Assuming Kryder's law continues without conservative over-collateralisation |
| Browser-node reality | Light/full split everywhere | Always-on nodes are storage providers; browsers transact/verify | Pretending a browser tab is durable long-term storage |

## 3. Borrowing the Tangle honestly

The single most important fact for this design: **IOTA no longer runs the thing
this requirement describes.** The original Tangle was a feeless, coordinator-
anchored DAG where each transaction approved two prior tips and "confirmation"
was probabilistic via cumulative weight. IOTA 2.0 / Coordicide spent years
trying to remove the coordinator from that pure DAG. In **May 2025 IOTA
Rebased** abandoned that line entirely: it replaced the DAG ledger with a
**Move object ledger** and the **Mysticeti** DPoS consensus (derived from Sui
research, ~50k TPS, sub-500 ms finality), with **EVM only as a Layer-2**. ([IOTA
Rebased][iota-rebased], [Tangle 2.0 → Rebased analysis][iota-analysis])

That is not a footnote — it is the load-bearing lesson. A leaderless,
unstructured DAG is excellent for *dissemination* and for a *partial* order of
independent events, and bad at the *total order with finality* that a global
mutable state machine (the EVM) requires. The teams that successfully run an
EVM over a DAG do **not** execute on the bare DAG; they layer a consensus
protocol that extracts a deterministic total order from the DAG, then run the
EVM on that order:

- **Fantom / Sonic — Lachesis:** a leaderless, asynchronous-BFT protocol where
  each node keeps a local *block-DAG* (the OPERA DAG) and consensus produces a
  *consistent total order* of events via Lamport timestamps and graph layering.
  EVM-compatible, in production. ([Lachesis][lachesis])
- **Aptos — Block-STM:** takes a *preset total order* and turns it into a
  performance asset — optimistic parallel speculative execution that is
  guaranteed to yield the same result as serial execution in that order. The
  ordering "curse" becomes the parallelism "blessing." ([Block-STM][blockstm])
- **Hedera Hashgraph, Aleph Zero:** gossip/DAG for spread, aBFT for the order,
  EVM on top.

So the defensible reading of "not block-oriented" is: **no monolithic blocks;
each transaction is its own DAG vertex at fine granularity** — *and* a
consensus layer over that DAG yields a virtual total order that a parallelised
EVM consumes. We keep the Tangle's granularity and dissemination model; we do
**not** keep the original Tangle's coordinator, nor pretend cumulative-weight
tip selection is sufficient finality for contract state. This is the honest
synthesis, and it is the opposite of hand-waving "it's a DAG so it scales."

## 4. Proposed layered architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Application: Solidity contracts, Gargantis realms paying rent    │
├─────────────────────────────────────────────────────────────────┤
│  Execution:  EVM, parallelised à la Block-STM over the total      │
│              order. Precompiles bridge EVM state ↔ IPFS CIDs.     │
├─────────────────────────────────────────────────────────────────┤
│  Ordering:   Leaderless aBFT (Lachesis-style) derives a           │
│              deterministic TOTAL ORDER + finality from the DAG.   │
├─────────────────────────────────────────────────────────────────┤
│  Ledger:     Tangle — each tx is ONE vertex referencing prior     │
│              tips. Vertex = metadata + CIDs + storage attestation.│
├─────────────────────────────────────────────────────────────────┤
│  Data plane: Helia / IPFS. The bytes. Persistence is NOT free —   │
│              it is purchased and proven (§5).                     │
├─────────────────────────────────────────────────────────────────┤
│  Sybil/incentive: consensus & issuance weight = PROVEN, paid-for  │
│              storage (Proof-of-Spacetime), not raw stake or PoW.  │
└─────────────────────────────────────────────────────────────────┘
```

Key design commitments:

1. **The vertex is content-addressed and tiny.** It carries the transaction
   semantics (EVM call, value transfer), the CIDs of any bulk payload, and a
   *storage attestation* proving the referenced bytes are held by paid
   providers. The Tangle is a pointer log; IPFS is the data plane. This is the
   only way "the data lives in IPFS" survives contact with reality — IPFS is
   content addressing and transport, **not** durability.
2. **Sybil resistance = proven useful storage.** Original IOTA needed a
   coordinator, then "mana"; pure PoS is just financial weight; PoW is waste.
   Here the resource that secures the network is the *same* resource the
   network sells: a node's ordering/issuance weight is its **continuously
   proven, paid-for storage** (Filecoin-style Proof-of-Replication +
   Proof-of-Spacetime — a provider must keep proving, over time, that it still
   holds the bytes). ([Filecoin storage market & PoSt][filecoin]) This unifies
   consensus weight, anti-Sybil, and useful work into one quantity. It is a
   research bet with a known, hard attack surface (outsourcing/generation
   attacks — Filecoin spends enormous effort here); flagged as such.
3. **"Feeless" is reinterpreted, not adopted.** A feeless granular DAG is a
   spam cannon. The clean resolution: the *only* fee to write a vertex is the
   true marginal cost of storing that vertex for its retention window —
   denominated in Bitsy (§5). Spam is priced at exactly its real externality;
   honest use is near-free; there is no rent-seeking miner fee on top.

## 5. Bitsy — money defined by the cost of remembering

**Bitsy is a commodity money whose commodity is storage-time.** One Bitsy is
defined against a physical unit — provisionally **one gibibyte stored and
provably available for one month** (GB·month). It is *not* a fiat-pegged
stablecoin and needs no external price oracle, because the protocol itself is
the dominant market for the thing Bitsy buys:

- **Price discovery, Filecoin-style:** always-on providers quote ask prices to
  store-and-prove; clients pay in Bitsy; the protocol observes a clearing
  price. Bitsy's purchasing power tracks storage cost because storage is
  literally and only what it buys. ([Filecoin storage market][filecoin])
- **Burn/mint against proven physical state:** writing data **burns** Bitsy
  proportional to bytes × retention; providers **mint/earn** Bitsy only on
  *continued, proven* storage (PoSt). Issuance is therefore bounded by real
  physical storage delivered, not by a schedule. Supply and the storage base
  move together; the peg is *soft and structural*, not enforced.

This is the elegant closure of the whole design: the currency exists to fund
the persistence that the ledger's own payload depends on. The network's money
and the network's memory are the same economic object.

**Honest limits.** A *hard* peg to a real-world cost without an oracle is
unsolved; what is achievable is a commodity money whose real value drifts with
storage cost the way a gram of gold drifts with mining cost — stable in
*storage* terms, volatile in fiat terms. Bootstrapping a two-sided market
(providers vs. demand) is the classic cold-start problem. Both are called out,
not papered over.

### 5.1 The permanence instrument — "store forever"

The companion the requirement gestures at is **Arweave's endowment model**,
which is exactly "pay once, store forever" and is the most successful existing
design for it:

- A user pays a one-time premium. A small fraction (~5%) pays providers now;
  the rest (~95%) enters a **principal endowment**. The endowment pays
  providers perpetually, drawing down only when ongoing rewards fall short.
- Solvency rests on the **secular decline of storage cost** (Kryder's law,
  historically ~30–38%/yr). Arweave's published analysis shows the endowment
  is sustainable even under an extremely conservative ~0.5%/yr decline; supply
  is capped (66M AR) and demand locks tokens into the 200-year pool.
  ([Arweave endowment][arweave-endow], [storage endowment explained][arweave-explained])

In Bitsy terms this is clean: the permanence instrument — provisionally
**Aeon** (other candidates: *Permabit*, *Forever-Bitsy*; **naming is open**) —
is priced as the **present value of an infinite Bitsy rent stream** under a
deliberately pessimistic cost-decline curve, held as an over-collateralised
endowment that pays the §5 rent forever. Aeon is therefore a *derivative of
Bitsy*, not an independent currency: `price(Aeon for X bytes) ≈
Σ_{t=0}^{∞} rent_Bitsy(X, t) · decline(t)`, over-collateralised. **The single
biggest risk is explicit: if Kryder's law stalls, every "forever" promise is
underfunded.** The mitigation is conservative assumptions + over-collateral,
exactly as Arweave does — and saying so plainly is part of the quality bar.

## 6. The EVM ↔ content-addressed-data bridge

The EVM has its own Merkle-Patricia state trie; Gargantis data is IPLD/CIDs.
These do not natively meet. The bridge (prior art: Filecoin's **FVM** for
programmable storage deals — ([Filecoin FVM][filecoin])):

- **Precompiles / system contracts** let a contract (a) hold a CID, (b) verify
  a *storage attestation* that the bytes are held by paid providers, (c) pay
  Bitsy rent from the contract's own balance, and (d) react on-chain when rent
  lapses or a proof fails. A Gargantis realm becomes a contract that pays Bitsy
  to keep its scene data resolvable; when rent stops, the data is allowed to
  fall out of the durability set — *state rent, applied to a 3-D world.*

## 7. Where this meets browser-node reality

Gargantis nodes are browser tabs. A tab is not durable storage. Therefore:

- **Always-on nodes are the storage providers** and the consensus/ordering
  participants (their weight = proven storage, §4.2). Browser tabs are
  **light/verifying/transacting** nodes: they submit vertices, verify
  attestations and the EVM state they care about, and pay Bitsy — they do not
  promise to store the world.
- **Speculative — flag:** Gargantis already does GPU compute via WebGL.
  Storage proofs and erasure coding are hash/encode-heavy and GPU-amenable;
  WebGL *might* let even light nodes cheaply *verify* (or providers *generate*)
  proofs. This is unproven and called out as speculation, not a claim.

## 8. Open design questions (for discussion)

These are the real forks in the road; none has an obvious answer.

1. **Ordering layer:** adopt a Lachesis-style leaderless aBFT wholesale, or a
   DAG + separate finality gadget? This decides finality latency and the
   security model.
2. **EVM equivalence vs. compatibility:** bytecode-equivalent (every Solidity
   contract works untouched, including gas-sensitive ones), or merely
   Solidity-source-compatible? Equivalence is far more constraining but is what
   "Ethereum-compatible" usually means to users.
3. **Bitsy peg mechanism:** pure market price discovery, algorithmic
   mint/burn, or a hybrid — and what is the GB·month base unit exactly?
4. **Sybil resistance:** commit to proof-of-storage-as-consensus (elegant,
   ties security to the product, but a deep unsolved-ish research area), or a
   pragmatic PoS/proof-of-storage hybrid for v1?
5. **Aeon solvency assumptions:** what cost-decline curve and over-collateral
   ratio are we willing to *guarantee* against? This is an existential
   parameter, not a tuning knob.
6. **Spam/fee model:** is "the only fee is true marginal storage cost"
   actually sufficient against adversarial flooding, or is a small mandatory
   anti-spam proof-of-work (original-IOTA-style) still required per vertex?
7. **Scope/sequencing:** is this one system, or two shippable layers — (i) a
   Bitsy storage market + proofs on Helia (useful *without* any ledger), then
   (ii) the Tangle+EVM on top? Layer (i) alone already makes "data lives in
   IPFS" true and may be the honest first milestone.

## 9. Honest verdict

Each piece exists in production *separately*: leaderless-DAG + EVM
(Fantom/Sonic), parallel EVM (Aptos), proof-of-spacetime storage markets
(Filecoin), pay-once permanence (Arweave), content addressing (IPFS). **No one
has combined all of them**, and the hardest unsolved part is exactly the
combination the requirement asks for: EVM global state over a granular
leaderless DAG *with* storage-backed Sybil resistance. IOTA's retreat from the
pure Tangle is the cautionary precedent. The most defensible path is the
layered synthesis in §4 plus the §8.7 sequencing — ship the storage economy
first (it stands alone and makes the IPFS-permanence claim real), then the
ordered EVM ledger on top. The vision is coherent and, uniquely, *closed*: a
money defined by the cost of memory, securing a network whose purpose is
memory. That closure is the strongest argument for it.

---

### Sources

- IOTA Rebased / Tangle → Rebased: [blog.iota.org][iota-rebased] ·
  [comparative analysis (MDPI/PMC)][iota-analysis]
- Lachesis aBFT on DAG (Fantom/Sonic): [arXiv:2108.01900][lachesis]
- Block-STM parallel EVM (Aptos): [arXiv:2203.06871][blockstm]
- Filecoin storage market, PoSt, FVM: [docs.filecoin.io][filecoin]
- Arweave endowment: [arweave.com/blog/endowment-with-arweave][arweave-endow] ·
  [storage endowment explained][arweave-explained]

[iota-rebased]: https://blog.iota.org/iota-rebased-fast-forward/
[iota-analysis]: https://pmc.ncbi.nlm.nih.gov/articles/PMC12157984/
[lachesis]: https://arxiv.org/abs/2108.01900
[blockstm]: https://arxiv.org/pdf/2203.06871
[filecoin]: https://docs.filecoin.io/basics/what-is-filecoin/storage-market
[arweave-endow]: https://www.arweave.com/blog/endowment-with-arweave
[arweave-explained]: https://permaweb-journal.arweave.net/article/storage-endowment-explained.html
