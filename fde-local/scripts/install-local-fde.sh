#!/usr/bin/env bash
set -euo pipefail

# One-command installer for the Local FDE App MCP Server, Skills, Agents, and Hooks.
# Replaces the hosted https://fde.digitaloperationsinstitute.com/mcp connector completely.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FDE_LOCAL_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DATA_DIR="${FDE_DATA_DIR:-$FDE_LOCAL_ROOT/libraries}"

mkdir -p "$HOME/.local/bin" "$DATA_DIR"

# 1. Link fde-mcp-server & fde-navigator CLI binaries
ln -sf "$FDE_LOCAL_ROOT/mcp-server/server.mjs" "$HOME/.local/bin/fde-mcp-server"
ln -sf "$FDE_LOCAL_ROOT/navigator/server.mjs" "$HOME/.local/bin/fde-navigator"
ln -sf "$FDE_LOCAL_ROOT/navigator/lint.mjs" "$HOME/.local/bin/fde-lint"
chmod +x "$FDE_LOCAL_ROOT/mcp-server/server.mjs" "$FDE_LOCAL_ROOT/navigator/server.mjs" "$FDE_LOCAL_ROOT/navigator/lint.mjs" "$FDE_LOCAL_ROOT/hooks/"*.mjs

# 2. Install skills into ~/.claude/skills and ~/.agents/skills
mkdir -p "$HOME/.claude/skills" "$HOME/.agents/skills"
for skill_dir in "$FDE_LOCAL_ROOT/skills/"*; do
  if [ -d "$skill_dir" ]; then
    skill_name="$(basename "$skill_dir")"
    ln -sfn "$skill_dir" "$HOME/.claude/skills/fde-$skill_name"
    ln -sfn "$skill_dir" "$HOME/.agents/skills/fde-$skill_name"
  fi
done

# 3. Install specialist agents into ~/.claude/agents
mkdir -p "$HOME/.claude/agents"
for agent_md in "$FDE_LOCAL_ROOT/agents/"*.md; do
  if [ -f "$agent_md" ]; then
    ln -sfn "$agent_md" "$HOME/.claude/agents/$(basename "$agent_md")"
  fi
done

# 4. Register fde-app in ~/.cursor/mcp.json (preserving existing entries such as rea)
mkdir -p "$HOME/.cursor"
node -e '
const fs = require("node:fs");
const p = process.env.HOME + "/.cursor/mcp.json";
let cfg = { mcpServers: {} };
if (fs.existsSync(p)) {
  try { cfg = JSON.parse(fs.readFileSync(p, "utf8")); } catch {}
}
cfg.mcpServers = cfg.mcpServers || {};
cfg.mcpServers["fde-app"] = {
  command: "node",
  args: [process.argv[1]],
  env: { FDE_DATA_DIR: process.argv[2] }
};
fs.writeFileSync(p, JSON.stringify(cfg, null, 2) + "\n", "utf8");
' "$FDE_LOCAL_ROOT/mcp-server/server.mjs" "$DATA_DIR"

echo "Local FDE App installed:"
echo "  - MCP Server (stdio): $HOME/.local/bin/fde-mcp-server"
echo "  - MCP Server (HTTP) : fde-mcp-server --http --port 4174"
echo "  - Navigator Web UI  : ROOT=\"$DATA_DIR/<company>\" fde-navigator --port 4173"
echo "  - Library Linter    : fde-lint \"$DATA_DIR/<company>\""
echo "  - Skills linked     : ~/.claude/skills/fde-* and ~/.agents/skills/fde-*"
echo "  - Agents linked     : ~/.claude/agents/fde-*.md"
echo "  - Cursor MCP config : ~/.cursor/mcp.json (fde-app + rea)"
