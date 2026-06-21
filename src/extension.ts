import * as vscode from 'vscode';
import { existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { StatusBar } from './statusBar';
import { RecentEventsProvider } from './treeView';
import { readTailEntries, summarize } from './auditLog';
import { readAgentGuardConfig } from './config';
import { auditLogPath, configPath, homeExists, resolveAgentGuardHome } from './paths';

let statusBar: StatusBar;
let treeProvider: RecentEventsProvider;
let watchers: vscode.Disposable[] = [];
let refreshTimer: NodeJS.Timeout | undefined;

export function activate(context: vscode.ExtensionContext): void {
  statusBar = new StatusBar();
  treeProvider = new RecentEventsProvider();

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('agentguard.recentEvents', treeProvider),
    vscode.commands.registerCommand('agentguard.refresh', () => refresh()),
    vscode.commands.registerCommand('agentguard.openAuditLog', openAuditLog),
    vscode.commands.registerCommand('agentguard.setLevel', () => setLevel()),
    vscode.commands.registerCommand('agentguard.showStatus', () => showStatus()),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('agentguard')) {
        statusBar.applyMode();
        resetWatchers(context);
        refresh();
      }
    }),
    statusBar
  );

  resetWatchers(context);
  // Refresh once at startup so the user sees content immediately.
  refresh();
  // Light periodic refresh as a safety net for cases where file watchers
  // miss events (e.g. cross-mount audit logs).
  refreshTimer = setInterval(() => refresh(), 15_000);
  context.subscriptions.push({ dispose: () => clearInterval(refreshTimer!) });
}

export function deactivate(): void {
  if (refreshTimer) clearInterval(refreshTimer);
  for (const w of watchers) w.dispose();
}

function resetWatchers(context: vscode.ExtensionContext): void {
  for (const w of watchers) w.dispose();
  watchers = [];

  // We watch the home directory because both the config and the audit log
  // live there. A workspace-relative glob can't reach into $HOME, so we
  // construct a RelativePattern against the home itself.
  const home = resolveAgentGuardHome();
  if (!existsSync(home)) return;
  try {
    const pattern = new vscode.RelativePattern(vscode.Uri.file(home), '{audit.jsonl,config.json}');
    const fw = vscode.workspace.createFileSystemWatcher(pattern);
    fw.onDidChange(() => refresh());
    fw.onDidCreate(() => refresh());
    fw.onDidDelete(() => refresh());
    watchers.push(fw);
    context.subscriptions.push(fw);
  } catch {
    // RelativePattern against arbitrary dirs can fail on some hosts; fall
    // back to the polling timer.
  }
}

function refresh(): void {
  if (!homeExists()) {
    statusBar.hideWithReason('AgentGuard not initialized. Run `agentguard init` to set up.');
    treeProvider.setInfo('AgentGuard home not found. Run `agentguard init` in a terminal, then refresh.');
    return;
  }

  const cfg = readAgentGuardConfig();
  const limit = vscode.workspace.getConfiguration('agentguard').get<number>('recentEventsLimit') ?? 50;
  const entries = readTailEntries(auditLogPath(), limit);
  const stats = summarize(entries);

  statusBar.update(cfg, stats);
  treeProvider.setEntries(entries);
}

async function openAuditLog(): Promise<void> {
  const p = auditLogPath();
  if (!existsSync(p)) {
    void vscode.window.showInformationMessage(
      `AgentGuard audit log not found at ${p}. Run a guarded tool first.`
    );
    return;
  }
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(p));
  await vscode.window.showTextDocument(doc, { preview: false });
}

async function setLevel(): Promise<void> {
  const pick = await vscode.window.showQuickPick(
    [
      { label: 'strict', description: 'Most actions require confirmation; high-risk actions blocked.' },
      { label: 'balanced', description: 'Recommended. Critical actions blocked, ambiguous ones ask.' },
      { label: 'permissive', description: 'Only the worst risks blocked; allows more.' },
    ],
    { placeHolder: 'Choose AgentGuard protection level' }
  );
  if (!pick) return;

  const term = ensureTerminal();
  term.show(true);
  // We invoke the CLI rather than rewriting config.json so AgentGuard can
  // do its own validation, ensure config-dir perms, and stay the source of
  // truth.
  term.sendText(`agentguard init --level ${pick.label}`, true);
  void vscode.window.showInformationMessage(
    `AgentGuard: queued \`agentguard init --level ${pick.label}\` in the terminal.`
  );
}

async function showStatus(): Promise<void> {
  const cfg = readAgentGuardConfig();
  const entries = readTailEntries(auditLogPath(), 200);
  const stats = summarize(entries);
  const lines: string[] = [];
  lines.push(`AgentGuard status`);
  lines.push(`  Home:    ${resolveAgentGuardHome()}`);
  lines.push(`  Config:  ${configPath()}`);
  lines.push(`  Level:   ${cfg.level || 'unset'}`);
  if (cfg.agentHost) lines.push(`  Host:    ${cfg.agentHost}`);
  lines.push(`  Audit:   ${auditLogPath()}`);
  lines.push(`  Recent:  ${stats.total} (allow ${stats.allow} · deny ${stats.deny} · ask ${stats.ask})`);

  const ch = ensureChannel();
  ch.clear();
  ch.appendLine(lines.join('\n'));
  if (entries.length > 0) {
    ch.appendLine('');
    ch.appendLine('Latest events:');
    for (const e of entries.slice(0, 10)) {
      ch.appendLine(
        `  ${e.timestamp}  ${e.decision || '?'.padEnd(5)}  ${e.risk_level || ''}  ${e.tool_name || ''}  ${e.tool_input_summary || ''}`
      );
    }
  }
  ch.show(true);
}

let cachedChannel: vscode.OutputChannel | undefined;
function ensureChannel(): vscode.OutputChannel {
  if (!cachedChannel) cachedChannel = vscode.window.createOutputChannel('AgentGuard');
  return cachedChannel;
}

let cachedTerminal: vscode.Terminal | undefined;
function ensureTerminal(): vscode.Terminal {
  if (cachedTerminal && cachedTerminal.exitStatus === undefined) return cachedTerminal;
  cachedTerminal = vscode.window.createTerminal({
    name: 'AgentGuard',
    cwd: dirname(configPath()),
  });
  return cachedTerminal;
}
