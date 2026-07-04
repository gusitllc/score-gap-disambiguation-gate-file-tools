# Reference Implementation — clean-room, illustrative code

**Notice.** The files in this directory are a **clean-room** reference implementation written to demonstrate the mechanism disclosed in [`../DEFENSIVE-PUBLICATION.md`](../DEFENSIVE-PUBLICATION.md). They contain **no proprietary code, no credentials, no network calls, and no production-tuned constants.** Every empirically-tuned numeric constant is an **illustrative placeholder** chosen only so the demonstration runs; the production values are **withheld as trade secret** (`[WITHHELD — trade secret]`) and are not required to practice the method.

The code is **dependency-free** and **offline-runnable** on a stock Node.js (ESM) runtime. There is no `package.json` to install and nothing to fetch.

## Run it

```bash
node example.js
```

Expected output: an unambiguous delete that executes autonomously; an ambiguous delete that **abstains** and returns a numbered disambiguation turn; the same reference under a read-only `search` that stays autonomous; a recency tie-break demonstration; and the audit trail with the deciding margin on each destructive outcome.

## Files

| File | Purpose |
|---|---|
| `core.js` | The mechanism: the similarity cascade (`similarity`), the cross-store fan-in (`resolveReference`), the **score-gap disambiguation gate** (`disambiguationGate`), and the executor factory (`createResolvingExecutor`) that applies the gate to destructive ops only and audit-logs every outcome. Tunable constants live in `DEFAULT_POLICY` / `DEFAULT_WEIGHTS`, marked illustrative. |
| `stores.js` | Injectable **in-memory** heterogeneous store stubs (RAG, Library, Canvas, filesystem) exposing the only contract the resolver needs — `{ location, list() }` — plus per-location mutators and a trivial audit sink. Swap these for real adapters in a deployment. |
| `example.js` | Offline driver reproducing the worked example from the disclosure (Section 5): the three cases, the tie-break, and the audit trail. |
| `schema.sql` | Reference relational shape for the audit log (one row per resolution outcome, including the deciding margin). |

## Mapping to the disclosure

- `similarity()` ⇢ §3.3 fixed heuristic cascade.
- `resolveReference()` ⇢ §3.2 DI fan-in + §3.4 recency tie-break.
- `disambiguationGate()` ⇢ §3.5 **the crux** (margin-of-victory abstention).
- `createResolvingExecutor()` ⇢ §3.5/§3.6 op-class conditioning + execution + audit.

To adapt for real use, replace `stores.js` with adapters over your actual stores and load `DEFAULT_POLICY`/`DEFAULT_WEIGHTS` from external configuration so the production-tuned values stay out of source control.
