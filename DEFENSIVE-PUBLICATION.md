# Cross-Store Fuzzy Reference Resolver with Score-Gap Disambiguation Gate for Destructive LLM Tool Calls

### A margin-of-victory abstention gate that turns ambiguous destructive file operations into a single disambiguation dialogue turn, while unambiguous operations stay autonomous

| | |
|---|---|
| **Document type** | Technical Defensive Publication (public prior art) |
| **Title** | Cross-Store Fuzzy Reference Resolver with Score-Gap Disambiguation Gate for Destructive LLM Tool Calls |
| **Author** | Gustavo Assuncao, PhD |
| **Publisher** | Gus IT LLC (Florida, USA) |
| **Publication date** | 2026-07-03 |
| **Version** | 1.0 |
| **Classification** | Public |
| **License** | AGPL-3.0-or-later + commercial (contact gus@gusit.de) |
| **Deposit channel** | Public Git repository + defensive-publication archive (timestamped) |
| **Field** | OS kernel / AI tool execution |

## Abstract

This document discloses, in enabling detail, a mechanism for safely executing destructive file operations requested in natural language by an LLM-driven agent. A user or agent refers to a file by an informal name ("delete the Q3 forecast"). That reference is fanned out across several heterogeneous stores — retrieval-augmented-generation (RAG) uploads, a document Library, a Canvas workspace, and the root filesystem — through dependency-injected accessor functions, so the resolver depends on no concrete store. Candidates are scored by a fixed, deterministic, explainable heuristic cascade (exact, prefix, substring, reverse-substring, token-overlap, bounded edit-distance) and ranked, with a recency tie-break inside a narrow score band. The distinguishing element is a **score-gap disambiguation gate**: a destructive operation (rename, delete, move) executes autonomously only when the top candidate's score exceeds the runner-up's by at least a configured margin; otherwise it **abstains**, returning a structured disambiguation turn — a numbered list and a request to choose — instead of mutating state. Read-only operations (search, list, info) never abstain. Every resolution, whether executed, abstained, or failed, is audit-logged. The gate keys on the **margin of victory** between the top two candidates, not on any absolute confidence threshold; this is the specific contribution placed into the public domain by this disclosure.

## 1. Executive Summary

### 1.1 Thesis

Agentic systems increasingly let a language model call tools that mutate durable state — renaming, moving, or deleting files. The hard problem is not calling the tool; it is **binding an informal natural-language reference to exactly one object** when several plausible objects exist, spread across stores with different schemas and identifier spaces. The prevailing designs offer two unsatisfying poles: (a) execute on the best guess (fast, but silently destroys the wrong file when the guess is wrong), or (b) require human confirmation for every mutation (safe, but destroys the autonomy that makes an agent useful). Neither adapts to *how ambiguous a particular reference actually is.*

The mechanism disclosed here occupies the middle. It measures ambiguity directly as the **numeric gap between the top-ranked and second-ranked candidate**, and it spends a dialogue turn on disambiguation only when that gap is small — precisely the cases where a wrong guess is both likely and irreversible. When one candidate clearly wins, the agent proceeds without friction. The system thus converts *ambiguity* (a property of the world) into a *dialogue turn* (a controllable interaction), rather than converting *all destructive intent* into friction.

### 1.2 Contributions

1. **A margin-of-victory abstention gate for destructive tool calls.** Abstention is decided by `score(top) − score(runner_up) < τ`, not by `score(top) < θ`. An absolute-threshold gate blocks *high-confidence unambiguous* operations whenever the domain's scores run low, and waves through *two near-tied strong candidates*; the margin gate does the opposite — exactly what safety requires. (Section 3.5.)
2. **A dependency-injection fan-in over heterogeneous stores.** The resolver receives per-store `list()` accessors by injection and emits a single normalized, cross-store ranking. It knows nothing of RAG, Library, Canvas, or the filesystem. (Section 3.2.)
3. **Operation-class-conditioned gating.** The same resolution feeds both read-only and destructive tools, but the gate is applied only to the destructive class; read-only tools return the full ranked set and never abstain. (Section 3.5.)
4. **A structured disambiguation turn as the abstention output.** Abstention is not an error and not a silent no-op; it is a first-class return value carrying the numbered candidate set and the measured margin, consumable by both a human and an upstream agent. (Section 3.5.)
5. **Uniform audit of every resolution outcome** — executed, abstained, none-found, or errored — with the deciding margin recorded. (Section 3.6.)

### 1.3 What is deliberately withheld

The *structure* of the method is disclosed completely and is independently practicable. The *empirically-tuned constants* — the gate margin τ, the recency-band width δ, the per-store inclusion floor θ, and the exact weights of the similarity cascade — are withheld as trade secret and appear throughout as `[WITHHELD — trade secret]`. The reference implementation ships with clearly-labelled **illustrative** placeholder values chosen only so the demonstration runs; they are not the production values and are not required to practice the invention.

## 2. Problem and the Inadequacy of Prior Art

### 2.1 The reference-binding problem

An agent holds a set of file-manipulation tools. A request arrives as free text. Between the words and an actual object lie three difficulties:

- **Informality.** "the onboarding doc", "my Q3 numbers", "contract" — none of these is a primary key. Matching must tolerate abbreviation, word reordering, and typos.
- **Heterogeneity.** The same conceptual file may live in a vector store keyed by upload id, a relational Library keyed by row id, a Canvas keyed by title, or on disk keyed by path. Each has its own listing API and metadata shape.
- **Irreversibility.** Rename, move, and especially delete are not idempotent and not trivially reversible. A wrong bind is a data-loss event, not a retry.

### 2.2 Why the two common designs fail

**Execute-on-best-guess.** Frameworks that turn a tool call into an immediate function invocation (the default execution model in mainstream tool-calling APIs and orchestration libraries) resolve the reference — often with a single-store lookup or an embedding nearest-neighbor — and act on the top hit. When two files are near-ties, this deletes a coin-flip. The failure is silent: the tool reports success, having destroyed the wrong object.

**Confirm-everything.** The safety-conscious reaction is a human-in-the-loop approval on every mutating tool. This is correct but blunt: it taxes the 95% of operations that are unambiguous to protect against the 5% that are not, and it trains users to click "approve" reflexively, which reintroduces the original risk.

**Absolute-confidence thresholds.** A more sophisticated design abstains when the top candidate's absolute score is below a threshold θ. This still misdiagnoses ambiguity. Consider two cases with the same top score of 0.55: in case A the runner-up scores 0.20 (a clear winner); in case B the runner-up scores 0.54 (a genuine tie). An absolute gate treats them identically — either both proceed or both block. The property that actually predicts a costly wrong bind is the **separation between the top two**, which an absolute threshold discards.

### 2.3 The nearest prior art and the delta

The closest art is voice-assistant **entity resolution** combined with **confirmation prompts** (e.g., "Did you mean…?" flows), and slot-filling dialogue managers that re-prompt on low confidence. These establish that (i) fuzzy resolution over a catalog is standard and (ii) low-confidence re-prompting is standard. They do **not** disclose the specific combination claimed here: a **margin-of-victory (top-2 gap) abstention criterion** applied **selectively to the destructive subclass of file-mutation tools**, fed by a **dependency-injected fan-in across heterogeneous stores**, returning a **structured disambiguation turn** while leaving unambiguous and read-only operations autonomous. The novelty is moderate-to-high and is drawn narrowly around the score-gap criterion, the destructive-only conditioning, and the DI fan-in — precisely the combination this document publishes to keep in the public domain. A fuller treatment is in `docs/PRIOR-ART.md`.

## 3. The Mechanism in Detail

### 3.1 System context

```mermaid
flowchart TD
  U[User or upstream agent] -->|natural-language reference + op| TE[Tool executor]
  TE --> RES[Reference resolver]
  subgraph INJ[Dependency-injected store accessors]
    A1[RAG.list]
    A2[Library.list]
    A3[Canvas.list]
    A4[Filesystem.list]
  end
  RES --> A1 & A2 & A3 & A4
  A1 & A2 & A3 & A4 --> RANK[Score + rank + recency tie-break]
  RANK --> CLASS{Operation class}
  CLASS -->|read-only| READ[Return full ranked set - no gate]
  CLASS -->|destructive| GATE[Score-gap disambiguation gate]
  GATE -->|margin >= tau| EXEC[Execute mutation via injected mutator]
  GATE -->|margin < tau| ABST[Return structured disambiguation turn]
  EXEC --> AUD[(Audit log)]
  ABST --> AUD
  READ --> AUD
```

The executor is a factory that closes over a bag of injected dependencies and returns a single `run(op, args)` entry point. Nothing inside the resolver imports a concrete store; the stores arrive as functions.

### 3.2 Cross-store fan-in by dependency injection

The resolver accepts a list of **store accessors**, each an object of the shape `{ location, list() }`. `list()` returns an array of normalized candidates `{ id, name, persona?, recency?, meta? }`. The resolver iterates the injected accessors, scores each candidate's `name` against the query, keeps those above the inclusion floor θ, and accumulates them into one flat list annotated with their originating `location`. Because the contract is just `list()`, adding a fifth store (say, an email-attachment store) is purely additive and requires no change to the resolver, the gate, or the executor.

Two consequences matter for the claims. First, the ranking is genuinely **cross-store**: the winner of a delete may come from RAG while the runner-up comes from the Library, and the gate compares them on equal footing. Second, each accessor is wrapped in a best-effort guard, so a single failing store degrades gracefully — it contributes no candidates rather than aborting the whole resolution.

```mermaid
flowchart LR
  Q[query string] --> N[normalize: lowercase + trim]
  N --> L1[for each injected store: list of candidates]
  L1 --> S[similarity cascade per candidate name]
  S --> F{score > inclusion floor theta}
  F -->|yes| ACC[accumulate with location + recency + meta]
  F -->|no| DROP[discard]
  ACC --> SORT[rank]
```

### 3.3 The fixed heuristic similarity cascade

Scoring is deliberately **not** a model call. It is a fixed cascade evaluated in strict priority order, returning a value in `[0,1]`. The ordinal tiers are:

1. **Exact** normalized equality → weight `exact`.
2. **Prefix**: candidate starts with the query → weight `prefix`.
3. **Substring**: candidate contains the query → weight `substring`.
4. **Reverse-substring**: query contains the candidate → weight `reverseSubstring`.
5. **Token overlap**: Jaccard-style set overlap of whitespace tokens; if it meets a trigger, score is `tokenBase + overlap × tokenSpan`.
6. **Bounded edit-distance**: for short strings only, a length-clipped Levenshtein ratio; if it clears a trigger, score is `editBase + ratio × editSpan`.
7. **Weak token fallback**: any non-zero overlap → `overlap × tokenFallback`.
8. Otherwise `0`.

The *tiers and their ordering* are disclosed and are the enabling substance. The *numeric weights and triggers* are `[WITHHELD — trade secret]`; the reference code carries illustrative values. Determinism is a design property, not an accident: the same query against the same catalog always yields the same scores, which makes the gate's decisions reproducible and auditable — a property a stochastic embedding score would not give for free.

The cascade is designed so that its tiers are **well-separated on the score axis**, which is what makes the downstream margin test meaningful: an exact match sits far above a substring match, which sits far above a fuzzy edit-distance match. Two candidates in the *same* tier (e.g., both substrings) land close together and correctly trip the gate; candidates in *different* tiers separate and correctly pass it.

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

### 3.4 Ranking and the recency tie-break

After scoring, candidates are sorted by descending score. Within a narrow **score band** δ (`[WITHHELD — trade secret]`), two candidates are treated as a *score tie* and ordered instead by **recency** — most-recently-updated first — using whichever timestamp the store supplied (`recency`, else `updatedAt`, else `createdAt`). This encodes a domain prior: when the text can't separate two files, the one the user touched most recently is the better default *ordering*. Crucially, the tie-break decides *ordering within the band*, not *whether to act*; the act/abstain decision is the gate's alone (Section 3.5). The two mechanisms are orthogonal and composable.

### 3.5 The score-gap disambiguation gate (the crux)

The gate runs **only** for destructive operations. Given the ranked list:

- **Zero candidates** → return a "not found" error; nothing to disambiguate.
- **Exactly one candidate** → resolved; proceed to execute.
- **Two or more candidates** → compute `margin = score[0] − score[1]`. If `margin < τ` (`τ = [WITHHELD — trade secret]`), **abstain**: return a structured disambiguation turn carrying the top options and the measured margin, and **do not mutate any state**. If `margin ≥ τ`, the top candidate is the confident winner; proceed to execute via the injected mutator for `op:location`.

```mermaid
sequenceDiagram
  participant Ag as Agent/LLM
  participant Ex as Executor
  participant Rs as Resolver
  participant St as Injected stores
  participant Mu as Mutator
  participant Au as Audit log
  Ag->>Ex: run("delete", {query})
  Ex->>Rs: resolveReference(query, stores)
  Rs->>St: list() x N (best-effort)
  St-->>Rs: candidates
  Rs-->>Ex: ranked[]
  Ex->>Ex: margin = score[0]-score[1]
  alt margin >= tau (confident)
    Ex->>Mu: mutate(target, args)
    Mu-->>Ex: result
    Ex->>Au: outcome=executed, margin
    Ex-->>Ag: {success, target, margin}
  else margin < tau (ambiguous)
    Ex->>Au: outcome=abstain, margin, options
    Ex-->>Ag: {disambiguation:true, message, margin}
  end
```

The returned disambiguation object is **actionable by either party**. A human sees a numbered list and replies with a number. An upstream agent sees `disambiguation: true` plus a structured `options` array and can re-issue the operation against a specific `id`, or ask its own principal. Because the margin is included, a supervising policy can log or escalate on repeated narrow-margin abstentions.

```mermaid
stateDiagram-v2
  [*] --> Resolve
  Resolve --> None: 0 candidates
  Resolve --> Confident: 1 candidate
  Resolve --> Compare: >= 2 candidates
  Compare --> Confident: margin >= tau
  Compare --> Abstain: margin < tau
  None --> [*]: error not-found (logged)
  Confident --> Execute: destructive
  Confident --> Return: read-only
  Execute --> [*]: mutated + logged
  Abstain --> [*]: disambiguation turn (no mutation, logged)
  Return --> [*]: ranked set (no mutation, logged)
```

Read-only operations bypass the gate entirely: the executor returns the ranked candidate set directly and never abstains, so the autonomy of non-destructive work is untouched. The gate's cost — one dialogue turn — is spent exclusively where the consequence is destructive and the evidence is genuinely divided.

### 3.6 Uniform audit

Every invocation of `run()` emits exactly one audit entry, regardless of outcome: `executed` (with the target id, location, and deciding margin), `abstain` (with the margin and the option ids), `none`, `read`, `unsupported`, or `error`. The audit sink is itself injected and its writes are best-effort — a failing audit never blocks or reverts the operation, but the common path always records the deciding margin, which makes the safety behavior externally verifiable after the fact.

### 3.7 Configurability

Every constant that shapes behavior — τ, δ, θ, the cascade weights, `maxResults`, the destructive/read-only op sets — is external configuration, not a literal in the algorithm. This satisfies the design goal that behavior be tunable per deployment without code change, and it is what allows the production values to remain trade secret while the mechanism is fully disclosed.

## 4. Data Model

The mechanism is largely stateless between calls; its durable artifacts are the audit log and whatever the stores persist. The normalized in-flight shapes are:

**Candidate (post-normalization, pre-scoring)**

| Field | Type | Notes |
|---|---|---|
| `id` | string | Store-local identifier (opaque to the resolver) |
| `name` | string | Human label matched against the query |
| `location` | enum | `rag` \| `library` \| `canvas-doc` \| `canvas-draft` \| `root` \| … |
| `persona` | string? | Optional owner scope for persona isolation |
| `recency` | ISO-8601? | Newest-wins tie-break key |
| `meta` | object | Store-specific passthrough (size, mime, tags…) |

**Ranked match (post-scoring)** — the candidate plus `score ∈ [0,1]`.

**Gate decision** — `{ status: none | resolved | abstain, margin, target?, options? }`.

**Audit entry**

| Field | Type | Notes |
|---|---|---|
| `id` | string | Unique per resolution |
| `at` | ISO-8601 | Timestamp |
| `persona` | string | Acting principal scope |
| `op` | string | rename \| delete \| move \| search \| … |
| `query` | string | The reference text |
| `outcome` | enum | executed \| abstain \| none \| read \| unsupported \| error |
| `margin` | number? | Deciding top-2 gap when applicable |
| `target` / `options` | ids | Chosen target or offered options |

A reference relational shape for the audit table is provided in `schema.sql`.

## 5. Worked Example

Consider a persona `finance` whose stores contain, among others, two RAG documents: **"Q3 Revenue Forecast"** (updated 2026-06-01) and **"Q3 Revenue Forecast (draft)"** (updated 2026-06-20), plus a Library file **"Onboarding Checklist"**.

**Case A — unambiguous delete.** Request: *delete "Onboarding Checklist"*. The fan-in finds one strong match in the Library (exact/prefix tier) and nothing close elsewhere. The ranked list has a single dominant candidate; margin defaults to maximal. The gate resolves and the injected Library mutator soft-deletes the row. The agent proceeds with zero friction. Audit: `outcome=executed, margin=1.000`.

**Case B — ambiguous delete.** Request: *delete "Q3 Revenue Forecast"*. The exact document scores at the exact tier; the draft scores at the prefix tier (the query is a prefix of "Q3 Revenue Forecast (draft)"). The top-2 margin equals the gap between those two tiers, which is below τ. The gate **abstains**. Instead of deleting, the agent returns:

> I found 2 candidates that match closely:
> 1. Q3 Revenue Forecast (rag · finance) [score 1.000]
> 2. Q3 Revenue Forecast (draft) (rag · finance) [score 0.900]
> Reply with the number to disambiguate before I proceed.

No file is touched. Audit: `outcome=abstain, margin≈0.100`.

**Case C — same reference, read-only.** Request: *search "Q3 Revenue Forecast"*. Identical resolution, but because `search` is in the read-only class the gate is skipped entirely; the full ranked set is returned and the agent stays autonomous. Audit: `outcome=read`.

The contrast between B and C is the heart of the mechanism: **the same ambiguity produces a dialogue turn when the consequence is destructive and produces an answer when it is not.** The reference `example.js` reproduces all three cases plus the recency tie-break and prints the audit trail; running it verifies that `margin = 1.000 − 0.900` falls below the illustrative gate and triggers abstention exactly as described.

## 6. Prior-Art Delta

| Dimension | Voice-assistant ER + confirm | Absolute-threshold abstain | Confirm-every-mutation | **This disclosure** |
|---|---|---|---|---|
| Abstention trigger | Low ASR/NLU confidence | `score(top) < θ` | Always | **`score(top) − score(runner_up) < τ`** |
| Distinguishes clear-winner from true tie | No | No | N/A | **Yes** |
| Cross-store DI fan-in | Single catalog | Usually single store | N/A | **Yes, injected `list()`** |
| Gated by op class | Whole intent | Whole call | All mutations | **Destructive only; read-only autonomous** |
| Abstention is machine-actionable | Prompt text | Prompt/error | Approval UI | **Structured turn: `{disambiguation, options, margin}`** |
| Records deciding margin | No | Sometimes | No | **Always audit-logged** |

The honest novelty nub: fuzzy resolution and low-confidence re-prompting are old; the **margin-of-victory criterion applied selectively to destructive file tools over a DI fan-in, emitting a structured turn, with unambiguous and read-only paths kept autonomous**, is the combination this document publishes as prior art.

## 7. Claims (Defensive)

The following are drafted in claim form to delineate the disclosed subject matter placed in the public domain. They are **not** patent claims; they exist so that any later application reciting the same subject matter reads on this dated publication.

**Independent claim 1.** A computer-implemented method for executing a destructive file operation requested in natural language, comprising: receiving a reference string and an operation identifier; fanning the reference string out across a plurality of heterogeneous storage subsystems via a corresponding plurality of injected accessor functions each returning candidate records; computing, for each candidate, a similarity score between the reference string and a name of the candidate using a fixed ordinal heuristic cascade; ranking the candidates by score; when the operation identifier denotes a destructive operation, computing a margin equal to the difference between the highest and second-highest candidate scores and, responsive to the margin being below a configured threshold, abstaining from the operation and returning a structured disambiguation response identifying at least the two highest-ranked candidates, and responsive to the margin being at or above the threshold, executing the destructive operation against the highest-ranked candidate; and recording the outcome in an audit log.

**Dependent claims.**

2. The method of claim 1, wherein the destructive operation is one of rename, delete, and move.

3. The method of claim 1, wherein, when the operation identifier denotes a read-only operation, the margin is not computed and the ranked candidates are returned without abstention.

4. The method of claim 1, wherein the abstention response is a structured object comprising a disambiguation flag, an ordered list of candidate options, and the computed margin, and is consumable by both a human and an upstream automated agent.

5. The method of claim 1, wherein ranking further comprises, for candidates whose scores differ by less than a configured band, ordering said candidates by a recency timestamp with the most recent first.

6. The method of claim 1, wherein the plurality of storage subsystems comprises at least two of: a retrieval-augmented-generation upload store, a relational document library, a canvas workspace store, and a root filesystem.

7. The method of claim 1, wherein each accessor function is invoked within an isolation guard such that failure of one subsystem contributes no candidates without aborting resolution across the remaining subsystems.

8. The method of claim 1, wherein the similarity cascade evaluates, in strict priority order, exact equality, prefix containment, substring containment, reverse-substring containment, token-set overlap, and bounded edit-distance, returning the score of the first satisfied tier.

9. The method of claim 8, wherein numeric weights of the cascade tiers, the abstention threshold, the recency band, and a per-candidate inclusion floor are supplied as external configuration and are not literals of the method.

10. The method of claim 1, wherein candidates scoring at or below a configured inclusion floor are discarded before ranking.

11. The method of claim 1, wherein the highest-ranked candidate and its runner-up originate from different ones of the plurality of storage subsystems, and the margin is computed across said subsystems.

12. The method of claim 1, wherein execution of the destructive operation is dispatched to a mutator function selected by a key formed from the operation identifier and the storage location of the highest-ranked candidate.

13. The method of claim 1, wherein candidates are filtered by an acting-principal scope such that only candidates owned by or shared with the principal participate in ranking.

14. The method of claim 1, wherein the audit record for a destructive operation includes the computed margin, whereby the abstention behavior is externally verifiable.

15. The method of claim 1, wherein, responsive to the ranking yielding exactly one candidate, the destructive operation executes without computing the margin.

16. The method of claim 4, wherein a supervising policy escalates or rate-limits responsive to a frequency of abstentions whose recorded margins fall below the configured threshold.

17. A non-transitory computer-readable medium storing instructions that, when executed, perform the method of any of claims 1–16.

## Appendix A — Reference Implementation

A clean-room, dependency-free, offline-runnable Node.js (ESM) reference accompanies this disclosure: `core.js` (resolver, cascade, gate, executor factory), `stores.js` (injectable in-memory heterogeneous store stubs and mutators), `example.js` (the three worked cases plus the recency tie-break and audit trail), and `schema.sql` (audit-log table). It contains no proprietary code, no credentials, and no production-tuned constants; illustrative placeholder constants are labelled inline. Running `node example.js` reproduces Section 5.

## Appendix B — Withheld Constants

The following are `[WITHHELD — trade secret]` and are not necessary to practice the disclosed method: the gate margin τ, the recency-band width δ, the inclusion floor θ, the cascade tier weights and triggers, and the bounded-edit-distance clip length. The reference implementation's values are illustrative and expressly not the production values.

## Appendix C — Provenance and License

Published 2026-07-03 by Gus IT LLC (Florida, USA), author Gustavo Assuncao, PhD. Dual-licensed AGPL-3.0-or-later plus a commercial option (contact gus@gusit.de). This document and its reference code are dedicated as public prior art. Redistribution should preserve the publication date to maintain the prior-art timestamp.
