# n8n Cloud screenshots (applyready.app.n8n.cloud)

Captured from Blake's n8n Cloud workspace (logged in as the workspace owner; credentials intentionally not recorded).
Viewport 1600x1000.

| File | What it shows |
|------|---------------|
| `00-home-overview.png` | Home > Workflows overview, Total 5 workflows: 01-05 (02-05 published; 01 unpublished). |
| `01-google-sheets-to-slack.png` | Workflow 01 "Google Sheets to Slack Sync (Idempotent Row Notifier)": Schedule (5 min) > Read Google Sheet Rows > Filter Unsynced Ready Rows > Dedupe & Build Slack Payload > Is High Priority? > Slack #ops-urgent / #task-board-sync > Mark Row Synced in Sheet. Google Sheets/Slack nodes show warning icons (credentials not configured). |
| `02-sheet-to-slack-webhook.png` | Workflow 02 "Local Zero-Auth Sheet-to-Slack Sync Simulator": Webhook > Filter, Dedupe & Format > Route by Priority > Format Urgent/Standard > Merge > Respond with Synced Rows. |
| `03-agentsorch-router.png` | Workflow 03 "AgentsOrch Multi-Agent Router & Human Approval Gate": Webhook > Verify SHA-256 & Allowlist Policy > Switch (route by agent policy) > Dispatch Specialist Brief / Run Redaction Sentinel Scan / Hold for Blake 1:1 Gate > Return Outcome JSON. |
| `04-agentsorch-ai-coordinator.png` | Workflow 04 "AgentsOrch AI Coordinator & Specialist Sub-Agents (LangChain Agent + Tools)": Chat Trigger + Webhook > "Grok Bot - Coordinator" AI Agent with Gemini model, memory, 4 specialist tool nodes and structured output parser > Requires Blake 1:1 Gate? > Stage 12 / Stage 14 > Respond. |
| `05-bionic-fleet-router.png` | Workflow 05 "Bionic Hybrid Fleet Model Router (Local LM Studio vs Cloud Frontier)": Webhook > Classify Task & Pick Model Tier > Switch (cloud vs local LM Link) > Cloud Coordinator / Local Qwen3-Coder-30B / Local Review (Gemma) > Respond with Fleet Route. |
| `06-executions-list.png` | Home > Executions: 8 executions, all "Success" (workflow 02 x2, 03 x3, 05 x3). |
| `walkthrough-home-workflows-executions.mp4` | Video walkthrough (H.264): home > each workflow > executions. |
| `walkthrough-home-workflows-executions.webm` | Same walkthrough in WebM (source capture). |
