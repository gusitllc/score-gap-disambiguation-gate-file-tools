# From Reference to Open-Source App

The reference files (`core.js`, `stores.js`, `example.js`, `schema.sql`) are intentionally a *library core*. This note sketches how that core becomes a small, deployable open-source application and how it maps onto a cluster deployment, so the disclosure is enabling not just at the algorithm level but at the system level.

## Shape of the app

A minimal service wraps the executor factory behind an HTTP or MCP interface:

- **Adapters layer.** Replace the in-memory `stores.js` stubs with real accessors: a RAG client (`list()` over upload metadata), a relational Library repository (`SELECT id, title, uploaded_at …`), a Canvas store, and a filesystem lister. Each adapter implements only `{ location, list() }` for resolution plus the mutators it supports (`rename:<loc>`, `delete:<loc>`, `move:<loc>`). Because the resolver depends solely on `list()`, adapters can be added or removed without touching `core.js`.
- **Transport layer.** Expose `POST /tools/run` taking `{ op, args, persona }` and returning the executor's result verbatim — including the `disambiguation` object on abstention. Alternatively, expose the same tools over MCP so any MCP host (an LLM chat surface, an agent runtime) can call them; the `disambiguation: true` return maps naturally onto an MCP tool result that the host renders as a follow-up question.
- **Policy layer.** Load τ, δ, θ, and the cascade weights from configuration (env, a config service, or Helm values). Ship them *out* of the image so the empirically-tuned production values never live in source. A supervising policy can subscribe to the audit stream and escalate on clusters of narrow-margin abstentions (Claim 16).
- **Audit sink.** Point the injected `audit` function at an append-only table (`schema.sql`) or, better, a tamper-evident log. The deciding margin on every destructive outcome is what makes the safety property auditable.

## Reference request flow

1. Chat/agent surface emits a tool call `delete_file{ query: "the Q3 forecast" }`.
2. Gateway forwards to the resolver service as `run("delete", { query })` with the caller's persona.
3. Service fans out across adapters, ranks, gates. On abstention it returns the disambiguation turn; the surface renders a numbered choice. On confidence it mutates and returns success with the margin.
4. The chosen number re-issues `delete_file{ id }` bound to a concrete candidate, bypassing the gate.

## AKS / Kubernetes deployment sketch

The service is stateless (state lives in the stores and the audit DB), which makes it a natural small Deployment:

- **Deployment** `xstore-resolver` (2+ replicas, HPA on CPU/RPS). The image bundles only `core.js` + adapters + the transport; no secrets baked in.
- **ConfigMap** `resolver-policy` carrying non-secret knobs (op-class sets, `maxResults`, band/floor *ranges*); a **Secret** or config service carrying the production-tuned τ/δ/θ/weights so they stay out of the repo and the image.
- **Service + Ingress** for `POST /tools/run`, or an MCP sidecar for host integration.
- **NetworkPolicy** allowing egress only to the store backends (RAG, Library DB, Canvas, and the file volume) and to the audit DB.
- **PersistentVolume** (RWX where the filesystem store is shared) mounted read/write for `root`-location operations; RAG/Library/Canvas reached over their own service endpoints.
- **PostgreSQL** (or the platform's existing DB) holds the audit table from `schema.sql`; a retention job ages entries.
- **Observability.** Emit the audit stream to the log pipeline; alert on abstention-rate spikes (possible catalog collision) and on any destructive execution whose margin sits just above τ (tuning signal).

Because resolution is deterministic and the gate is pure arithmetic on scores, the service needs no GPU and no model call on the hot path — resolution is cheap, and the only model in the loop is the upstream agent that emits the tool call and consumes the disambiguation turn. This keeps the safety-critical decision fast, reproducible, and independent of model availability: even if the LLM provider is degraded, the resolver still binds references and gates destructive ops correctly.
