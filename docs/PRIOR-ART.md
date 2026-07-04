# Prior Art and Novelty Analysis

This note situates the disclosed mechanism against real, publicly documented art and states the novelty honestly and narrowly.

## References

1. **Amazon Alexa entity resolution and slot confirmation.** The Alexa Skills Kit documents entity-resolution over catalog values and dialog-management features that re-prompt or confirm on low slot confidence ("Did you mean…?"). Public developer documentation, 2017 onward. Establishes: fuzzy resolution over a catalog plus low-confidence confirmation prompts are standard practice.
2. **Google Dialogflow / Assistant slot filling.** Dialogflow's parameter slot-filling re-prompts when a required parameter is unfilled or ambiguous. Public docs. Establishes: dialogue re-prompting as an ambiguity remedy.
3. **OpenAI function/tool calling.** The Chat Completions / Responses tool-calling model returns a tool name and arguments which the application executes directly; the platform performs no reference disambiguation and no destructive-op gating. Public API docs, 2023 onward. Establishes: the dominant execute-on-emit model this disclosure improves upon.
4. **LangChain / LangGraph tool and agent abstractions.** Tools are invoked with model-produced arguments; human-in-the-loop is offered as an *all-or-nothing* interrupt on a node, not as an ambiguity-proportional gate. Public docs/source. Establishes: confirm-everything as the safety pattern.
5. **Anthropic Model Context Protocol (MCP).** MCP standardizes tool exposure and invocation between hosts and servers; it defines transport and schemas, not a resolution or abstention policy. Public spec, 2024. Establishes: the execution substrate lacks a margin gate.
6. **Record linkage / fuzzy matching literature.** Levenshtein (1966); Jaro–Winkler; token-set similarity (Jaccard). Establishes: the scoring primitives are classical and unclaimed.
7. **Classifier abstention / reject option and selective prediction.** Chow's reject option (1970); selective classification (El-Yaniv & Wiener, 2010); top-2 "margin" confidence in ranking. Establishes: abstaining on low separation is a known idea *in classification*, but not applied as a destructive-tool execution gate over multi-store reference resolution.

## Delta table

| Feature | [1][2] Voice ER + confirm | [3] OpenAI tools | [4] LangChain HITL | [5] MCP | [7] Selective prediction | **This disclosure** |
|---|---|---|---|---|---|---|
| Fuzzy multi-candidate resolution | Yes (single catalog) | No | No | No | N/A | **Yes, cross-store** |
| Dependency-injected fan-in over heterogeneous stores | No | No | No | No | No | **Yes** |
| Abstain on **top-2 margin** (not absolute conf.) | No | No | No | No | Concept exists in classification | **Yes, as a tool-exec gate** |
| Gate applied **only to destructive** file ops | No | No | All mutations | No | N/A | **Yes** |
| Read-only ops stay autonomous | Partial | Yes | Yes | Yes | N/A | **Yes, by design** |
| Abstention = structured, agent-actionable turn | Prompt text | N/A | Approval UI | N/A | Score only | **Yes** |
| Deciding margin audit-logged | No | No | No | No | No | **Yes** |

## The honest novelty nub

None of the primitives is new. Fuzzy matching (ref. 6), low-confidence re-prompting (refs. 1–2), tool execution (refs. 3–5), and margin-based abstention *in classification* (ref. 7) are all prior art. The specific, non-obvious **combination** disclosed here is:

> Applying a **margin-of-victory (top-2 score gap)** abstention criterion **selectively to the destructive subclass** of file-mutation tools, over a **dependency-injected fan-in across heterogeneous stores**, returning a **structured disambiguation turn** consumable by human or agent, while unambiguous destructive ops and all read-only ops remain fully autonomous, with the deciding margin **audit-logged**.

The prior-art risk was assessed **moderate-to-high** precisely because Alexa-style ER combined with approval gates lands nearby. The response is to draw the disclosure **narrowly** around the score-gap criterion + destructive-only conditioning + DI fan-in, and to **publish defensively** rather than pursue exclusivity — placing exactly this combination in the timestamped public domain so that it cannot later be removed from it. The value captured is negative-right protection: freedom to operate for the publisher and for the community, and a bar to a later patent that would otherwise read on any agent that gates destructive file tools on the separation between its top two candidate bindings.
