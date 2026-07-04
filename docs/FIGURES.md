# Figures

This document collects the principal diagrams for the disclosure *Cross-Store Fuzzy Reference Resolver with Score-Gap Disambiguation Gate for Destructive LLM Tool Calls*. Each figure is a self-contained Mermaid source with a caption.

## Figure 1 — System context and the destructive/read-only fork

The executor resolves a reference across injected stores, then forks by operation class: read-only tools return the ranked set directly, destructive tools pass through the score-gap gate.

```mermaid
flowchart TD
  U[User / upstream agent] -->|reference + op| TE[Tool executor: run op args]
  TE --> RES[resolveReference]
  subgraph INJ[Injected accessors - list per store]
    A1[RAG] --- A2[Library] --- A3[Canvas] --- A4[Filesystem]
  end
  RES --> INJ --> RANK[score + rank + recency tie-break]
  RANK --> C{op class}
  C -->|read-only| R[return ranked set - never abstains]
  C -->|destructive| G[score-gap gate]
  G -->|margin >= tau| X[execute via injected mutator]
  G -->|margin < tau| D[structured disambiguation turn - no mutation]
  X --> AU[(audit)]
  D --> AU
  R --> AU
```

## Figure 2 — The similarity cascade

A fixed, deterministic priority cascade. The first satisfied tier returns its score; tiers are well-separated so that the downstream margin test is meaningful. Weights are withheld; ordering is disclosed.

```mermaid
flowchart TD
  S[normalized query vs candidate] --> E{exact equal}
  E -->|yes| WE[score = exact]
  E -->|no| P{candidate startsWith query}
  P -->|yes| WP[score = prefix]
  P -->|no| SUB{candidate includes query}
  SUB -->|yes| WS[score = substring]
  SUB -->|no| RS{query includes candidate}
  RS -->|yes| WR[score = reverse-substring]
  RS -->|no| TO{token overlap >= trigger}
  TO -->|yes| WT[score = base + overlap*span]
  TO -->|no| ED{bounded edit-distance > trigger}
  ED -->|yes| WD[score = base + ratio*span]
  ED -->|no| WF[weak overlap fallback or 0]
```

## Figure 3 — The gate decision as a state machine

The abstention decision keys on the top-2 margin, not an absolute score. Read-only and single-candidate paths bypass the margin comparison entirely.

```mermaid
stateDiagram-v2
  [*] --> Rank
  Rank --> None: 0 candidates
  Rank --> One: exactly 1 candidate
  Rank --> Many: >= 2 candidates
  Many --> Margin: compute score0 - score1
  Margin --> Confident: margin >= tau
  Margin --> Abstain: margin < tau
  One --> Confident
  Confident --> Execute: destructive op
  Confident --> Serve: read-only op
  Abstain --> [*]: disambiguation turn, logged, no mutation
  Execute --> [*]: mutated, logged with margin
  Serve --> [*]: ranked set, logged
  None --> [*]: not-found, logged
```

## Figure 4 — Cross-store margin comparison

The winner and runner-up may come from different stores; the gate compares them on one axis. Here a RAG exact match narrowly beats a Library substring match, and the small margin trips the gate.

```mermaid
flowchart LR
  Q[delete the forecast] --> R1[RAG: Q3 Forecast - 1.00]
  Q --> R2[Library: Forecast Notes - 0.80]
  Q --> R3[Canvas: Launch Plan - 0.00]
  R1 --> M[margin = 1.00 - 0.80 = 0.20]
  R2 --> M
  M --> DEC{0.20 vs tau}
  DEC -->|>= tau| EX[execute on RAG doc]
  DEC -->|< tau| AB[abstain, offer both]
```

## Figure 5 — Audit outcomes

Every resolution emits one audit entry; destructive outcomes carry the deciding margin, making the safety behavior externally verifiable.

```mermaid
flowchart TD
  RUN[run op] --> O{outcome}
  O --> EXE[executed: target, location, margin]
  O --> ABS[abstain: margin, option ids]
  O --> NON[none: not found]
  O --> RED[read: count]
  O --> ERR[error / unsupported]
  EXE & ABS & NON & RED & ERR --> LOG[(append-only audit log)]
```

The five figures together establish the enabling structure: fan-in (Fig. 1), scoring (Fig. 2), the gate (Fig. 3), the cross-store nature of the comparison (Fig. 4), and verifiability (Fig. 5). The single load-bearing decision — abstain versus execute — lives entirely in Figure 3's `Margin` node and depends only on the arithmetic difference of the top two scores.
