# Cross-Store Fuzzy Reference Resolver with Score-Gap Disambiguation Gate

**Defensive publication + clean-room reference implementation.** Public prior art establishing, as of **2026-07-03**, a mechanism for safely executing destructive file operations (rename / delete / move) that an LLM agent requests in natural language across heterogeneous stores.

> **Author:** Gustavo Assuncao, PhD · **Publisher:** Gus IT LLC (Florida, USA) · **Date:** 2026-07-03 · **Version:** 1.0

---

## License

**Dual-licensed: AGPL-3.0-or-later OR commercial.**

- Under **AGPL-3.0-or-later** you may use, study, modify, and redistribute this work, including over a network, provided you preserve the license and the source-availability obligations.
- A **commercial license** (for use without AGPL obligations) is available from **Gus IT LLC** — contact **gus@gusit.de**.

This repository is published as **public prior art**. Its purpose is to place the disclosed mechanism into the timestamped public domain of technical knowledge so that it **cannot later be patented** by another party. Please preserve the publication date in redistributions to maintain the prior-art timestamp.

---

## What this is

An agent that can rename, move, or delete files must first bind an informal reference — *"delete the Q3 forecast"* — to exactly one real object. When several plausible objects exist across different stores, guessing wrong is a **data-loss event**. This work discloses a mechanism that:

1. **Fans the reference out across heterogeneous stores** — RAG uploads, a document Library, a Canvas workspace, and the root filesystem — through **dependency-injected accessors**, so the resolver depends on no concrete store.
2. **Ranks candidates** with a fixed, deterministic, explainable **similarity cascade** (exact → prefix → substring → reverse-substring → token-overlap → bounded edit-distance), with a **recency tie-break** inside a narrow score band.
3. **Gates only destructive operations** behind a **score-gap disambiguation test**: the op executes autonomously when the top candidate beats the runner-up by at least a configured margin τ, and **abstains** — returning a structured disambiguation turn instead of mutating state — when the margin is smaller.
4. Leaves **read-only operations** (search / list / info) fully autonomous.
5. **Audit-logs every resolution**, recording the deciding margin.

### The novelty, stated plainly

Abstention is decided by the **margin of victory** between the top two candidates — `score(top) − score(runner_up) < τ` — **not** by an absolute confidence threshold. An absolute gate cannot tell a clear winner from a true tie; the margin gate can, and it spends a dialogue turn only where a wrong destructive guess is both likely and irreversible. This margin-of-victory criterion, applied selectively to destructive multi-store file tools over a DI fan-in and emitting a structured turn, is absent from mainstream tool-execution models (OpenAI tools, LangChain, MCP). See [`docs/PRIOR-ART.md`](docs/PRIOR-ART.md).

---

## Read the disclosure

- **[`DEFENSIVE-PUBLICATION.md`](DEFENSIVE-PUBLICATION.md)** — the full enabling disclosure: mechanism, data model, worked example, prior-art delta, and defensive claims.
- **[`docs/FIGURES.md`](docs/FIGURES.md)** — the diagrams (fan-in, cascade, gate state machine, cross-store margin, audit).
- **[`docs/PRIOR-ART.md`](docs/PRIOR-ART.md)** — references, delta table, and the honest novelty nub.
- **[`docs/OPEN-SOURCE-APP.md`](docs/OPEN-SOURCE-APP.md)** — how the reference core becomes a deployable service (adapters, transport, policy, AKS sketch).

## Run the reference implementation

Clean-room, dependency-free, offline. No providers, no credentials, no network.

```bash
cd src
node example.js
```

You will see three cases — an **unambiguous delete** that executes, an **ambiguous delete** that abstains with a disambiguation turn, and the **same reference under a read-only search** that stays autonomous — plus the recency tie-break and the audit trail.

Source layout is described in [`src/README.md`](src/README.md).

---

## Withheld constants

The *structure* of the method is disclosed in full and is independently practicable. The **empirically-tuned constants** — the gate margin τ, the recency-band width δ, the inclusion floor θ, and the exact cascade weights — are **withheld as trade secret** and appear as `[WITHHELD — trade secret]`. The reference code uses clearly-labelled **illustrative** placeholders; they are not the production values and are not required to practice the invention.

---

## Field

OS kernel / AI tool execution. This mechanism originated in the tool-execution layer of an autonomous multi-persona AI platform, where file-mutating tools operate across a RAG store, a document Library, a Canvas workspace, and a filesystem.

## Citation

> Assuncao, G. (2026). *Cross-Store Fuzzy Reference Resolver with Score-Gap Disambiguation Gate for Destructive LLM Tool Calls.* Defensive Publication v1.0, Gus IT LLC. 2026-07-03.
