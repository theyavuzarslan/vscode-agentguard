import * as vscode from 'vscode';
import type { AgentGuardConfig } from './types';
import type { AuditStats } from './auditLog';

const LEVEL_ICON: Record<string, string> = {
  strict: '$(shield)',
  balanced: '$(shield)',
  permissive: '$(shield)',
};

export class StatusBar {
  private item: vscode.StatusBarItem;
  private mode: 'level-and-counts' | 'level-only' | 'off' = 'level-and-counts';

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    this.item.command = 'agentguard.showStatus';
    this.applyMode();
  }

  applyMode(): void {
    const cfg = vscode.workspace.getConfiguration('agentguard');
    this.mode = (cfg.get<'level-and-counts' | 'level-only' | 'off'>('statusBarMode') ||
      'level-and-counts');
    if (this.mode === 'off') {
      this.item.hide();
    }
  }

  update(config: AgentGuardConfig, stats: AuditStats): void {
    if (this.mode === 'off') {
      this.item.hide();
      return;
    }
    const level = config.level || 'unset';
    const icon = LEVEL_ICON[level] || '$(shield)';

    if (this.mode === 'level-only') {
      this.item.text = `${icon} AgentGuard: ${level}`;
    } else {
      const counts = formatCounts(stats);
      this.item.text = `${icon} AgentGuard ${level}${counts ? ` ${counts}` : ''}`;
    }

    const tooltip = new vscode.MarkdownString();
    tooltip.appendMarkdown(`### GoPlus AgentGuard\n\n`);
    tooltip.appendMarkdown(`- **Level:** \`${level}\`\n`);
    if (config.agentHost) tooltip.appendMarkdown(`- **Agent host:** \`${config.agentHost}\`\n`);
    tooltip.appendMarkdown(`- **Recent decisions:** ${stats.total}\n`);
    tooltip.appendMarkdown(
      `  - 🟢 allow: ${stats.allow}  ·  🔴 deny: ${stats.deny}  ·  🟡 ask: ${stats.ask}\n\n`
    );
    tooltip.appendMarkdown(`*Click for full status*`);
    this.item.tooltip = tooltip;
    this.item.show();
  }

  hideWithReason(reason: string): void {
    if (this.mode === 'off') return;
    this.item.text = `$(shield) AgentGuard: $(warning)`;
    this.item.tooltip = `AgentGuard: ${reason}\n\nClick to open status.`;
    this.item.show();
  }

  dispose(): void {
    this.item.dispose();
  }
}

function formatCounts(stats: AuditStats): string {
  if (stats.total === 0) return '';
  const parts: string[] = [];
  if (stats.deny > 0) parts.push(`✗${stats.deny}`);
  if (stats.ask > 0) parts.push(`?${stats.ask}`);
  if (stats.allow > 0) parts.push(`✓${stats.allow}`);
  return parts.length > 0 ? `(${parts.join(' ')})` : '';
}
