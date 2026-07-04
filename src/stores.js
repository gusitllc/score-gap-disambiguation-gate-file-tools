// stores.js — In-memory, injectable heterogeneous store stubs + mutators.
// Clean-room. No real providers, no credentials, no network. Each store is a
// plain accessor object exposing list()/get()/set()/del() — the ONLY contract the
// resolver depends on. Swap these for RAG / Library / Canvas / FS adapters in prod.
// SPDX-License-Identifier: AGPL-3.0-or-later

function makeStore(location, seed) {
  const rows = new Map(seed.map((r) => [r.id, { ...r }]));
  return {
    location,
    list: () => [...rows.values()].map((r) => ({ id: r.id, name: r.name, persona: r.persona, recency: r.recency, meta: r.meta })),
    get: (id) => rows.get(id),
    set: (id, patch) => { const r = rows.get(id); if (r) Object.assign(r, patch); return r; },
    del: (id) => rows.delete(id),
  };
}

// Four heterogeneous stores standing in for the real subsystems. `all` is what
// the resolver fans out over; the individual stores are exposed for the mutators.
export function makeStores() {
  const rag = makeStore('rag', [
    { id: 'rag-1', name: 'Q3 Revenue Forecast', persona: 'finance', recency: '2026-06-01T10:00:00Z', meta: { type: 'pdf' } },
    { id: 'rag-2', name: 'Q3 Revenue Forecast (draft)', persona: 'finance', recency: '2026-06-20T09:00:00Z', meta: { type: 'pdf' } },
  ]);
  const library = makeStore('library', [
    { id: 'lib-1', name: 'Onboarding Checklist', recency: '2026-05-11T12:00:00Z', meta: { mime: 'text/markdown' } },
    { id: 'lib-2', name: 'Vendor Contract 2026', recency: '2026-04-02T12:00:00Z', meta: { mime: 'application/pdf' } },
  ]);
  const canvas = makeStore('canvas-doc', [
    { id: 'cv-1', name: 'Launch Plan', persona: 'growth', recency: '2026-06-25T08:00:00Z', meta: {} },
  ]);
  const fs = makeStore('root', [
    { id: 'notes.txt', name: 'notes.txt', recency: '2026-06-28T08:00:00Z', meta: { size: 4096 } },
  ]);
  return { rag, library, canvas, fs, all: [rag, library, canvas, fs] };
}

// Mutators keyed by `${op}:${location}` (with a bare-op fallback). Each receives
// the RESOLVED target and the op args, and performs the actual state change.
// Note the fs store's location is 'root', so its key is e.g. 'delete:root'.
export function makeMutators(stores) {
  const byLoc = {
    rag: stores.rag, library: stores.library,
    'canvas-doc': stores.canvas, root: stores.fs,
  };
  return {
    'rename:rag': (t, a) => { byLoc.rag.set(t.id, { name: a.new_name }); return { message: `renamed to "${a.new_name}"` }; },
    'rename:library': (t, a) => { byLoc.library.set(t.id, { name: a.new_name }); return { message: `renamed to "${a.new_name}"` }; },
    'rename:canvas-doc': (t, a) => { byLoc['canvas-doc'].set(t.id, { name: a.new_name }); return { message: `renamed to "${a.new_name}"` }; },
    'delete:rag': (t) => { byLoc.rag.del(t.id); return { message: 'deleted from RAG' }; },
    'delete:library': (t) => { byLoc.library.set(t.id, { deleted: true }); return { message: 'moved to recycle bin' }; },
    'delete:canvas-doc': (t) => { byLoc['canvas-doc'].del(t.id); return { message: 'deleted from Canvas' }; },
    'delete:root': (t) => { byLoc.root.del(t.id); return { message: 'deleted from filesystem' }; },
    'move:library': (t, a) => { byLoc.library.set(t.id, { folder: a.destination }); return { message: `moved to "${a.destination}"` }; },
  };
}

// A trivial append-only audit sink standing in for the tamper-evident log.
export function makeAudit() {
  const entries = [];
  return { sink: (e) => entries.push(e), entries };
}
