import * as vscode from 'vscode';
import type { AuditEntry } from './types';
import { normalizeDecision } from './auditLog';

export class RecentEventsProvider implements vscode.TreeDataProvider<EventNode | InfoNode> {
  private _emitter = new vscode.EventEmitter<EventNode | InfoNode | undefined | void>();
  readonly onDidChangeTreeData = this._emitter.event;

  private entries: AuditEntry[] = [];
  private info: string | null = null;

  setEntries(entries: AuditEntry[]): void {
    this.entries = entries;
    this.info = null;
    this._emitter.fire();
  }

  setInfo(message: string): void {
    this.entries = [];
    this.info = message;
    this._emitter.fire();
  }

  refresh(): void {
    this._emitter.fire();
  }

  getTreeItem(element: EventNode | InfoNode): vscode.TreeItem {
    return element;
  }

  getChildren(): (EventNode | InfoNode)[] {
    if (this.info !== null) return [new InfoNode(this.info)];
    if (this.entries.length === 0) return [new InfoNode('No AgentGuard events yet.')];
    return this.entries.map((e) => new EventNode(e));
  }
}

const DECISION_ICON: Record<string, vscode.ThemeIcon> = {
  allow: new vscode.ThemeIcon('check', new vscode.ThemeColor('charts.green')),
  deny: new vscode.ThemeIcon('error', new vscode.ThemeColor('charts.red')),
  ask: new vscode.ThemeIcon('question', new vscode.ThemeColor('charts.yellow')),
  unknown: new vscode.ThemeIcon('circle-outline'),
};

class EventNode extends vscode.TreeItem {
  constructor(entry: AuditEntry) {
    const decision = normalizeDecision(entry.decision);
    const tool = entry.tool_name || 'tool';
    const summary = entry.tool_input_summary || '';
    const label = summary ? `${tool} — ${summary}` : tool;

    super(truncate(label, 80), vscode.TreeItemCollapsibleState.None);

    this.iconPath = DECISION_ICON[decision] || DECISION_ICON.unknown;
    this.description = formatDescription(entry);
    this.tooltip = buildTooltip(entry);
    this.contextValue = `agentguard.event.${decision}`;
  }
}

class InfoNode extends vscode.TreeItem {
  constructor(message: string) {
    super(message, vscode.TreeItemCollapsibleState.None);
    this.iconPath = new vscode.ThemeIcon('info');
    this.contextValue = 'agentguard.info';
  }
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

function formatDescription(entry: AuditEntry): string {
  const parts: string[] = [];
  if (entry.risk_level) parts.push(entry.risk_level);
  if (entry.timestamp) parts.push(relativeTime(entry.timestamp));
  return parts.join(' · ');
}

function buildTooltip(entry: AuditEntry): vscode.MarkdownString {
  const md = new vscode.MarkdownString();
  md.appendMarkdown(`**${entry.tool_name || 'tool'}** — ${entry.decision || 'unknown'}\n\n`);
  if (entry.tool_input_summary) {
    md.appendMarkdown(`\`${entry.tool_input_summary}\`\n\n`);
  }
  if (entry.risk_level) md.appendMarkdown(`- **Risk:** \`${entry.risk_level}\`\n`);
  if (entry.risk_tags && entry.risk_tags.length > 0) {
    md.appendMarkdown(`- **Tags:** \`${entry.risk_tags.join('`, `')}\`\n`);
  }
  if (entry.agent_host) md.appendMarkdown(`- **Host:** \`${entry.agent_host}\`\n`);
  if (entry.initiating_skill) md.appendMarkdown(`- **Skill:** \`${entry.initiating_skill}\`\n`);
  if (entry.reason) md.appendMarkdown(`\n${entry.reason}\n`);
  if (entry.timestamp) md.appendMarkdown(`\n*${entry.timestamp}*`);
  return md;
}

function relativeTime(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const diffMs = Date.now() - t;
  const sec = Math.round(diffMs / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 48) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  return `${days}d ago`;
}
