export type Decision = 'allow' | 'deny' | 'ask' | 'confirm' | 'block' | 'require_approval';
export type RiskLevel = 'safe' | 'low' | 'medium' | 'high' | 'critical';

/**
 * Shape of a row in ~/.agentguard/audit.jsonl.
 * Fields outside of what we strictly need are left as `unknown` so future
 * AgentGuard versions can extend the schema without breaking us.
 */
export interface AuditEntry {
  timestamp: string;
  tool_name?: string;
  tool_input_summary?: string;
  decision?: Decision;
  risk_level?: RiskLevel;
  risk_tags?: string[];
  // Older / runtime-engine entries may also carry:
  agent_host?: string;
  initiating_skill?: string | null;
  action_type?: string;
  reason?: string;
}

export interface AgentGuardConfig {
  level?: 'strict' | 'balanced' | 'permissive';
  agentHost?: string;
  auditPath?: string;
}
