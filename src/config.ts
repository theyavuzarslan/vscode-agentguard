import { existsSync, readFileSync } from 'node:fs';
import type { AgentGuardConfig } from './types';
import { configPath } from './paths';

/**
 * Read ~/.agentguard/config.json. Returns an empty object if the file is
 * missing or unparseable — we never throw from this path because the
 * extension polls it frequently.
 */
export function readAgentGuardConfig(): AgentGuardConfig {
  const p = configPath();
  if (!existsSync(p)) return {};
  try {
    const text = readFileSync(p, 'utf-8');
    const parsed = JSON.parse(text) as AgentGuardConfig;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
