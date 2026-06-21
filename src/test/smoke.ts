// Smoke test — runs `node out/test/smoke.js` after `npm run compile`.
// Exercises the audit-log parser and summary against the real AgentGuard
// audit log at $HOME/.agentguard/audit.jsonl. Skipped if no log exists.

import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readTailEntries, summarize } from '../auditLog';

function main(): void {
  const path = process.env.AGENTGUARD_AUDIT_LOG || join(homedir(), '.agentguard', 'audit.jsonl');
  if (!existsSync(path)) {
    console.log(`smoke: no audit log at ${path} — skipped (this is fine on a fresh install)`);
    return;
  }
  const entries = readTailEntries(path, 50);
  if (entries.length === 0) {
    console.log(`smoke: parsed 0 entries from ${path}`);
    return;
  }
  const stats = summarize(entries);
  console.log(`smoke: parsed ${entries.length} entries`);
  console.log(`  stats: allow=${stats.allow}  deny=${stats.deny}  ask=${stats.ask}`);
  const newest = entries[0];
  console.log(`  newest: ${newest.timestamp}  ${newest.decision || '?'}  ${newest.tool_name || ''}  ${newest.tool_input_summary || ''}`);
  const oldest = entries[entries.length - 1];
  console.log(`  oldest in window: ${oldest.timestamp}`);
  if (entries[0].timestamp < entries[entries.length - 1].timestamp) {
    console.error('smoke: FAIL — entries are not newest-first');
    process.exitCode = 1;
    return;
  }
  console.log('smoke: OK');
}

main();
