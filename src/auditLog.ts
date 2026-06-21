import { existsSync, openSync, closeSync, fstatSync, readSync } from 'node:fs';
import type { AuditEntry } from './types';

/**
 * Read the last `limit` JSONL entries from a file, parsing each.
 *
 * Implemented by reading the tail of the file (default 256 KiB) so even a
 * very large audit log doesn't pull the whole thing into memory. If the tail
 * doesn't include enough complete lines we read further back, but we cap the
 * total read so we never blow out on a huge log.
 */
export function readTailEntries(path: string, limit: number): AuditEntry[] {
  if (!existsSync(path)) return [];
  const MAX_READ = 4 * 1024 * 1024; // 4 MiB max — bounded
  const fd = openSync(path, 'r');
  try {
    const { size } = fstatSync(fd);
    let toRead = Math.min(size, 256 * 1024);
    let entries: AuditEntry[] = [];

    while (toRead <= MAX_READ && toRead <= size) {
      const start = Math.max(0, size - toRead);
      const buf = Buffer.alloc(toRead);
      readSync(fd, buf, 0, toRead, start);
      const text = buf.toString('utf-8');
      // If start > 0 we likely sliced into the middle of a line — drop the
      // first partial line.
      const lines = text.split('\n').filter(Boolean);
      const safe = start > 0 ? lines.slice(1) : lines;
      entries = parseLines(safe);
      if (entries.length >= limit || start === 0) break;
      toRead *= 2;
    }
    return entries.slice(-limit).reverse(); // newest first
  } finally {
    closeSync(fd);
  }
}

function parseLines(lines: string[]): AuditEntry[] {
  const out: AuditEntry[] = [];
  for (const line of lines) {
    try {
      const obj = JSON.parse(line) as AuditEntry;
      if (obj && typeof obj === 'object' && typeof obj.timestamp === 'string') {
        out.push(obj);
      }
    } catch {
      // Skip malformed lines silently — audit logs may have partial writes
      // from crashed processes; we don't want one bad line to kill the view.
    }
  }
  return out;
}

/**
 * Quick stats over the most recent N entries.
 */
export interface AuditStats {
  total: number;
  allow: number;
  deny: number;
  ask: number;
}

export function summarize(entries: AuditEntry[]): AuditStats {
  let allow = 0;
  let deny = 0;
  let ask = 0;
  for (const e of entries) {
    const d = normalizeDecision(e.decision);
    if (d === 'allow') allow++;
    else if (d === 'deny') deny++;
    else if (d === 'ask') ask++;
  }
  return { total: entries.length, allow, deny, ask };
}

export function normalizeDecision(d?: string): 'allow' | 'deny' | 'ask' | 'unknown' {
  if (d === 'allow') return 'allow';
  if (d === 'deny' || d === 'block') return 'deny';
  if (d === 'ask' || d === 'confirm' || d === 'require_approval') return 'ask';
  return 'unknown';
}
