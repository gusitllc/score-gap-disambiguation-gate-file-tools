// example.js — Offline, dependency-free demonstration of the mechanism.
// Run: node example.js
// SPDX-License-Identifier: AGPL-3.0-or-later
import { createResolvingExecutor, resolveReference, DEFAULT_POLICY } from './core.js';
import { makeStores, makeMutators, makeAudit } from './stores.js';

function line() { console.log('-'.repeat(72)); }

const stores = makeStores();
const mutators = makeMutators(stores);
const audit = makeAudit();
const exec = createResolvingExecutor({ stores: stores.all, mutators, audit: audit.sink, persona: 'finance' });

const run = async (label, op, args) => {
  const out = await exec.run(op, args);
  console.log(`\n[${label}] op=${op} args=${JSON.stringify(args)}`);
  console.log('  ->', JSON.stringify(out));
  return out;
};

(async () => {
  line();
  console.log('DEMO: Cross-Store Fuzzy Reference Resolver + Score-Gap Disambiguation Gate');
  line();

  // 1) UNAMBIGUOUS destructive op — clear winner, executes autonomously.
  await run('A: unambiguous delete', 'delete', { query: 'Onboarding Checklist' });

  // 2) AMBIGUOUS destructive op — two near-tied RAG docs -> ABSTAIN, dialogue turn.
  await run('B: ambiguous delete (abstains)', 'delete', { query: 'Q3 Revenue Forecast' });

  // 3) The SAME ambiguous reference under a READ-ONLY op stays fully autonomous.
  await run('C: ambiguous search (autonomous)', 'search', { query: 'Q3 Revenue Forecast' });

  // 4) Show the raw ranking + top-2 margin behind decision B.
  line();
  const ranked = resolveReference('Q3 Revenue Forecast', { stores: stores.all, filterPersona: 'finance' });
  console.log('\nRaw ranking for "Q3 Revenue Forecast":');
  ranked.forEach((m, i) => console.log(`  ${i + 1}. ${m.name} (${m.location}) score=${m.score.toFixed(3)} recency=${m.recency}`));
  const margin = ranked.length > 1 ? (ranked[0].score - ranked[1].score) : 1;
  console.log(`  top-2 margin = ${margin.toFixed(3)}  gateMargin = ${DEFAULT_POLICY.gateMargin}  -> ` +
    (margin < DEFAULT_POLICY.gateMargin ? 'ABSTAIN' : 'EXECUTE'));

  // 5) Recency tie-break: exact match wins; note ordering within the score band.
  line();
  const tie = resolveReference('Q3 Revenue Forecast (draft)', { stores: stores.all, filterPersona: 'finance' });
  console.log('\nRecency tie-break demo (exact match on the draft):');
  tie.slice(0, 2).forEach((m, i) => console.log(`  ${i + 1}. ${m.name} score=${m.score.toFixed(3)} recency=${m.recency}`));

  // 6) Every resolution is audit-logged, with the deciding margin.
  line();
  console.log('\nAudit trail (every resolution outcome captured):');
  for (const e of audit.entries) console.log(`  ${e.at}  op=${e.op}  outcome=${e.outcome}${e.margin != null ? `  margin=${Number(e.margin).toFixed(3)}` : ''}`);
  line();
})();
