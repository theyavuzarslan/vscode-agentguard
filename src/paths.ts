import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';

/**
 * Resolve the AgentGuard home directory in the same precedence order the
 * `agentguard` CLI uses:
 *   1. Explicit user setting (agentguard.homeDir)
 *   2. AGENTGUARD_HOME env var
 *   3. ~/.agentguard
 */
export function resolveAgentGuardHome(): string {
  const cfg = vscode.workspace.getConfiguration('agentguard');
  const explicit = (cfg.get<string>('homeDir') || '').trim();
  if (explicit) return explicit;
  const fromEnv = (process.env.AGENTGUARD_HOME || '').trim();
  if (fromEnv) return fromEnv;
  return join(homedir(), '.agentguard');
}

export function configPath(): string {
  return join(resolveAgentGuardHome(), 'config.json');
}

export function auditLogPath(): string {
  return join(resolveAgentGuardHome(), 'audit.jsonl');
}

export function homeExists(): boolean {
  return existsSync(resolveAgentGuardHome());
}
