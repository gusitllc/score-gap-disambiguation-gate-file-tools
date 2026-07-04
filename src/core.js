// core.js — Cross-Store Fuzzy Reference Resolver with Score-Gap Disambiguation Gate
// Clean-room reference implementation. Dependency-free, offline-runnable (Node.js ESM).
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Demonstrates the mechanism disclosed in DEFENSIVE-PUBLICATION.md.
// NO proprietary code, NO credentials, NO production-tuned constants.
// Every empirically-tuned constant below is ILLUSTRATIVE; production values are
// WITHHELD as a trade secret and are NOT required to practice the method.

// ---------------------------------------------------------------------------
// Tunable policy. In production these are config-driven (env / config service /
// Helm). The VALUES here are illustrative placeholders so the demo runs.
// ---------------------------------------------------------------------------
export const DEFAULT_POLICY = Object.freeze({
  // Candidates at/below this per-store similarity floor are discarded pre-ranking.
  inclusionFloor: 0.25,   // ILLUSTRATIVE — production value WITHHELD (trade secret)
  // Score-gap disambiguation gate: a destructive op ABSTAINS when the top-2 margin
  // (winner.score - runnerUp.score) is strictly LESS than this. THIS IS THE CRUX.
  gateMargin: 0.1,        // ILLUSTRATIVE — production value WITHHELD (trade secret)
  // Recency tie-break band: within this score band, candidates are a tie and are
  // ordered by recency (newest first) instead of by score.
  recencyBand: 0.05,      // ILLUSTRATIVE — production value WITHHELD (trade secret)
  maxResults: 10,
});

// Cascade weights. The TIER ORDERING is the disclosed method; the exact WEIGHTS
// are illustrative and production values are WITHHELD.
export const DEFAULT_WEIGHTS = Object.freeze({
  exact: 1.0,
  prefix: 0.9,            // ILLUSTRATIVE — WITHHELD
  substring: 0.8,         // ILLUSTRATIVE — WITHHELD
  reverseSubstring: 0.75, // ILLUSTRATIVE — WITHHELD
  tokenBase: 0.5, tokenSpan: 0.3, tokenTrigger: 0.5,  // ILLUSTRATIVE — WITHHELD
  editBase: 0.3, editSpan: 0.3, editTrigger: 0.7,     // ILLUSTRATIVE — WITHHELD
  tokenFallback: 0.4,     // ILLUSTRATIVE — WITHHELD
});

// ---------------------------------------------------------------------------
// String primitives (self-contained, no deps).
// ---------------------------------------------------------------------------
const normalize = (s) => String(s ?? '').toLowerCase().trim();

export function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    const cur = new Array(n + 1);
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[n];
}

export function tokenOverlap(a, b) {
  const wa = new Set(normalize(a).split(/\s+/).filter(Boolean));
  const wb = new Set(normalize(b).split(/\s+/).filter(Boolean));
  if (wa.size === 0 || wb.size === 0) return 0;
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / Math.max(wa.size, wb.size);
}

// ---------------------------------------------------------------------------
// The fixed heuristic similarity cascade. Deterministic, explainable, no model
// call. Returns a value in [0,1]. The ORDINAL TIERS are the disclosed method.
// ---------------------------------------------------------------------------
export function similarity(query, candidate, W = DEFAULT_WEIGHTS) {
  const q = normalize(query), c = normalize(candidate);
  if (!q || !c) return 0;
  if (q === c) return W.exact;
  if (c.startsWith(q)) return W.prefix;
  if (c.includes(q)) return W.substring;
  if (q.includes(c)) return W.reverseSubstring;
  const wo = tokenOverlap(q, c);
  if (wo >= W.tokenTrigger) return W.tokenBase + wo * W.tokenSpan;
  if (q.length <= 40 && c.length <= 80) {
    const clipped = c.slice(0, q.length + 10);
    const dist = levenshtein(q, clipped);
    const maxLen = Math.max(q.length, clipped.length) || 1;
    const lev = 1 - dist / maxLen;
    if (lev > W.editTrigger) return W.editBase + lev * W.editSpan;
  }
  if (wo > 0) return wo * W.tokenFallback;
  return 0;
}

// ---------------------------------------------------------------------------
// Cross-store fan-in. `stores` is an ARRAY of injected accessors — the entire
// point of the dependency-injection seam: the resolver knows nothing about RAG,
// Library, Canvas, or the filesystem; each accessor yields normalized candidates.
//
// Accessor shape: { location, list: () => [ { id, name, persona?, recency?, meta? } ] }
// ---------------------------------------------------------------------------
export function resolveReference(query, {
  stores = [], filterPersona = null,
  policy = DEFAULT_POLICY, weights = DEFAULT_WEIGHTS,
} = {}) {
  const matches = [];
  for (const store of stores) {
    let candidates;
    try { candidates = store.list() || []; } catch { continue; } // best-effort per store
    for (const cand of candidates) {
      if (filterPersona && cand.persona && normalize(cand.persona) !== normalize(filterPersona)) continue;
      const s = similarity(query, cand.name, weights);
      if (s > policy.inclusionFloor) {
        matches.push({
          id: cand.id, name: cand.name, location: store.location,
          score: s, persona: cand.persona || null,
          recency: cand.recency || cand.meta?.updatedAt || cand.meta?.createdAt || '',
          meta: cand.meta || {},
        });
      }
    }
  }
  // Rank by score desc; WITHIN the recency band, treat as a tie and prefer newest.
  matches.sort((a, b) => {
    const ds = b.score - a.score;
    if (Math.abs(ds) > policy.recencyBand) return ds;
    return String(b.recency).localeCompare(String(a.recency));
  });
  return matches.slice(0, policy.maxResults);
}

// ---------------------------------------------------------------------------
// THE SCORE-GAP DISAMBIGUATION GATE.
// Margin-of-victory (not absolute-threshold) abstention. A single winner, or a
// winner that beats the runner-up by >= gateMargin, is "confident" -> resolved.
// Otherwise the op ABSTAINS and returns a structured disambiguation turn.
// ---------------------------------------------------------------------------
export function disambiguationGate(matches, policy = DEFAULT_POLICY) {
  if (matches.length === 0) return { status: 'none' };
  if (matches.length === 1) return { status: 'resolved', target: matches[0], margin: 1 };
  const margin = matches[0].score - matches[1].score;
  if (margin < policy.gateMargin) return { status: 'abstain', margin, options: matches.slice(0, 5) };
  return { status: 'resolved', target: matches[0], margin };
}

export function formatDisambiguationTurn(options) {
  const lines = options.map((m, i) =>
    `  ${i + 1}. ${m.name}  (${m.location}${m.persona ? ` · ${m.persona}` : ''})  [score ${m.score.toFixed(3)}]`);
  return `I found ${options.length} candidates that match closely:\n${lines.join('\n')}\n` +
         `Reply with the number to disambiguate before I proceed.`;
}

// ---------------------------------------------------------------------------
// Op classification. The gate is applied to DESTRUCTIVE ops only; read-only ops
// remain fully autonomous (they never abstain).
// ---------------------------------------------------------------------------
export const DESTRUCTIVE_OPS = new Set(['rename', 'delete', 'move']);
export const READONLY_OPS = new Set(['search', 'info', 'list']);

// ---------------------------------------------------------------------------
// Resolving executor factory. Wires resolution + gate + audit around injected
// mutators. `audit(entry)` receives EVERY resolution outcome — tamper-evident
// logging is a first-class output; the deciding margin is always recorded.
// ---------------------------------------------------------------------------
export function createResolvingExecutor({
  stores = [], mutators = {}, audit = null,
  policy = DEFAULT_POLICY, weights = DEFAULT_WEIGHTS, persona = null,
} = {}) {
  function record(entry) {
    if (!audit) return;
    try {
      audit({ id: `res-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        at: new Date().toISOString(), persona: persona || '', ...entry });
    } catch { /* audit is best-effort, never blocks the op */ }
  }

  async function run(op, args = {}) {
    const { query, ...rest } = args;
    if (!query) { const r = { error: '"query" is required.' }; record({ op, outcome: 'error', detail: r.error }); return r; }

    const matches = resolveReference(query, { stores, filterPersona: rest.persona || persona, policy, weights });

    // Read-only ops: return the ranked set, no gate, always autonomous.
    if (READONLY_OPS.has(op)) {
      const out = { results: matches.map(m => ({ name: m.name, location: m.location, score: Math.round(m.score * 100), persona: m.persona || undefined })) };
      record({ op, query, outcome: 'read', count: matches.length });
      return out;
    }

    if (!DESTRUCTIVE_OPS.has(op)) { const r = { error: `Unknown op "${op}".` }; record({ op, query, outcome: 'error', detail: r.error }); return r; }

    const gate = disambiguationGate(matches, policy);
    if (gate.status === 'none') { const r = { error: `No file found matching "${query}".` }; record({ op, query, outcome: 'none' }); return r; }
    if (gate.status === 'abstain') {
      record({ op, query, outcome: 'abstain', margin: gate.margin, options: gate.options.map(o => ({ id: o.id, location: o.location, score: o.score })) });
      return { disambiguation: true, margin: gate.margin, message: formatDisambiguationTurn(gate.options) };
    }

    // Confident single winner -> execute the destructive mutation via injected mutator.
    const target = gate.target;
    const mutator = mutators[`${op}:${target.location}`] || mutators[op];
    if (!mutator) { const r = { error: `${op} not supported for location "${target.location}".` }; record({ op, query, target: target.id, outcome: 'unsupported' }); return r; }
    try {
      const result = await mutator(target, rest);
      record({ op, query, target: target.id, location: target.location, margin: gate.margin, outcome: 'executed', result });
      return { success: true, target: target.name, location: target.location, margin: gate.margin, ...result };
    } catch (err) {
      const r = { error: err?.message || `${op} failed.` };
      record({ op, query, target: target.id, outcome: 'error', detail: r.error });
      return r;
    }
  }

  return { run };
}
