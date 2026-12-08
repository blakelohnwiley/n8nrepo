# n8n Cloud Live Workspace Guide (`applyready.app.n8n.cloud`)

All 5 workflows and AI agent orchestrators are already created, configured, and tested on **[https://applyready.app.n8n.cloud](https://applyready.app.n8n.cloud)** (`n8n@3.4.5`) ahead of tomorrow morning's call (**Tue Dec 8, 2026, 7:30–8:00 AM MT** / 3:30–4:00 PM CET) with **Viktoriia Dankevych**.

---

## Live Workflows & Direct URLs on `applyready.app.n8n.cloud`

| Workflow | Direct Editor URL | Live Webhook / Trigger | Status |
|---|---|---|---|
| **01 - Google Sheets to Slack Sync (Idempotent Row Notifier)** | https://applyready.app.n8n.cloud/workflow/FaRmcGCcs1sQgz5D | `Every 5 Minutes` (`scheduleTrigger`) | Saved |
| **02 - Local Zero-Auth Sheet-to-Slack Sync Simulator** | https://applyready.app.n8n.cloud/workflow/zqS97RhJuzgyKM70 | `POST https://applyready.app.n8n.cloud/webhook/sheet-row-sync` | **Active** (Verified in Executions) |
| **03 - AgentsOrch Multi-Agent Router & Human Approval Gate** | https://applyready.app.n8n.cloud/workflow/whshYVNgcyWSoou8 | `POST https://applyready.app.n8n.cloud/webhook/agentsorch-dispatch` | **Active** (All 3 Switch branches verified) |
| **04 - AgentsOrch AI Coordinator & Specialist Sub-Agents** | https://applyready.app.n8n.cloud/workflow/rm1EANjkiARxf5IP | Chat Trigger + `POST https://applyready.app.n8n.cloud/webhook/agentsorch-ai-agent` | **Active** (LangChain AI Agent + 4 Specialist Tools) |
| **05 - Bionic Hybrid Fleet Model Router** | https://applyready.app.n8n.cloud/workflow/pSVE3d8lkELwmzI5 | `POST https://applyready.app.n8n.cloud/webhook/bionic-fleet-route` | **Active** (All 3 model tiers verified) |

---

## Trigger Live Executions Anytime

```bash
# 1. Trigger Workflow 02 (Sheet-to-Slack Filter, SHA-256 Dedupe, IF Priority & Merge)
./scripts/send-test-row.sh --prod

# 2. Trigger Workflow 03 (AgentsOrch Router -> Docs Auditor allowlist path)
./scripts/send-test-row.sh --agentsorch webhook

# 3. Trigger Workflow 05 (Bionic Fleet Router -> Local Qwen3-Coder-30B vs Cloud Frontier)
curl -sS -X POST "https://applyready.app.n8n.cloud/webhook/bionic-fleet-route" \
  -H "Content-Type: application/json" \
  -d '{"task_type":"code","prompt":"Implement SHA-256 row deduplication in n8n Code node","local_failures":0}' | jq .
```
