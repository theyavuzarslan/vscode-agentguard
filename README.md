# vscode-agentguard

A small VS Code extension that surfaces [GoPlus AgentGuard](https://github.com/GoPlusSecurity/agentguard)'s tool-call decisions live in the editor — so when Claude Code / Cline / Continue / etc. tries to do something risky and AgentGuard blocks or asks, you actually *see* it.

Companion to the AgentGuard CLI; doesn't replace it. Install AgentGuard separately:

```bash
npm i -g @goplus/agentguard
agentguard init --level balanced
```

…then install this extension and you'll get:

## Features

- **Status bar.** Shows the active protection level and counts of recent deny / ask / allow decisions. Click for a full status readout.
- **Activity-bar sidebar.** "Recent decisions" view listing the latest events from `~/.agentguard/audit.jsonl` — color-coded by decision (✓ allow, ✗ deny, ? ask), with tool, summary, risk tags, originating skill, and relative timestamps.
- **Live updates.** Watches the audit log; new tool calls show up within a second.
- **Commands.**
  - `AgentGuard: Show status` — full status in the output channel
  - `AgentGuard: Open audit log` — opens `audit.jsonl` in the editor
  - `AgentGuard: Set protection level…` — quick-pick strict / balanced / permissive, runs `agentguard init --level <choice>` in a terminal
  - `AgentGuard: Refresh` — manual refresh

## Settings

| Setting | Default | Description |
|---|---|---|
| `agentguard.homeDir` | _(unset)_ | Override the AgentGuard home (otherwise `$AGENTGUARD_HOME` or `~/.agentguard`). |
| `agentguard.recentEventsLimit` | `50` | How many events to show in the sidebar. |
| `agentguard.statusBarMode` | `level-and-counts` | `level-and-counts`, `level-only`, or `off`. |

## How it works

The extension is read-only against the AgentGuard runtime — it reads `~/.agentguard/config.json` for the level and tails `~/.agentguard/audit.jsonl` for events. It doesn't intercept tool calls itself (that's AgentGuard's job, via its hooks into Claude Code / Cline / etc.). If you haven't installed AgentGuard yet, the sidebar will say so and the status bar will show a warning.

## Develop

```bash
npm install
npm run compile
```

Then `F5` in VS Code to launch a dev host with the extension loaded. The `.vscode/tasks.json` is wired so the watch build runs automatically.

## License

MIT
