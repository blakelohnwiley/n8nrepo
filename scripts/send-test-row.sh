#!/usr/bin/env bash
# Send sample Google Sheet task rows and an AgentsOrch brief to local n8n webhooks (or dry-run locally).
set -euo pipefail

N8N_BASE_URL="${N8N_BASE_URL:-http://localhost:5678}"
MODE="${1:-webhook-test}"

SHEET_PAYLOAD='{
  "rows": [
    {
      "task_id": "DV-627",
      "title": "Verify Data Vault site standards grid gap",
      "owner": "Startup QA Bot",
      "priority": "High",
      "status": "Ready",
      "slack_notified": "false"
    },
    {
      "task_id": "DOC-108",
      "title": "Sync help-center rewrite with commit b7d8b328",
      "owner": "Docs Auditor",
      "priority": "Normal",
      "status": "Ready",
      "slack_notified": "false"
    },
    {
      "task_id": "DOC-108",
      "title": "Sync help-center rewrite with commit b7d8b328",
      "owner": "Docs Auditor",
      "priority": "Normal",
      "status": "Ready",
      "slack_notified": "false"
    },
    {
      "task_id": "SKIP-001",
      "title": "Already notified row (filtered out)",
      "owner": "Writing Bot",
      "priority": "Low",
      "status": "Ready",
      "slack_notified": "true"
    }
  ]
}'

if [[ "$MODE" == "--dry-run" ]]; then
  echo "=== Local Dry-Run Simulation of Workflow 02 (Filter, Dedupe & Priority Route) ==="
  node -e '
    const crypto = require("crypto");
    const payload = JSON.parse(process.argv[1]);
    const seen = new Set();
    const out = [];
    for (const row of payload.rows) {
      if (row.status.toLowerCase() !== "ready" || row.slack_notified === "true") continue;
      const fp = crypto.createHash("sha256")
        .update(`${row.task_id}|${row.title}|${row.owner}|${row.priority}`)
        .digest("hex").slice(0, 12);
      if (seen.has(fp)) continue;
      seen.add(fp);
      const isUrgent = ["high", "urgent", "critical", "p0", "p1"].includes(row.priority.toLowerCase());
      out.push({
        task_id: row.task_id,
        owner: row.owner,
        priority: row.priority,
        target_channel: isUrgent ? "#ops-urgent" : "#task-board-sync",
        delivery_route: isUrgent ? "urgent_escalation_path" : "standard_board_sync",
        sync_fingerprint: fp,
        slack_notified: true
      });
    }
    console.log(JSON.stringify(out, null, 2));
  ' "$SHEET_PAYLOAD"
  exit 0
fi

echo "POSTing sample Google Sheet rows to ${N8N_BASE_URL}/webhook-test/sheet-row-sync ..."
curl -sS -X POST "${N8N_BASE_URL}/webhook-test/sheet-row-sync" \
  -H "Content-Type: application/json" \
  -d "$SHEET_PAYLOAD" | jq .
