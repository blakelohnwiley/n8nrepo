# n8n Forward Deployed Engineering — Workflows & Interview Prep (`n8nrepo`)

Workspace for **Blake Lohn-Wiley's** n8n Forward Deployed Engineering (FDE) interview prep and live workflow library deployed on **`https://applyready.app.n8n.cloud`** (`n8n@3.4.5`).

- **n8n Cloud Workspace:** [https://applyready.app.n8n.cloud](https://applyready.app.n8n.cloud)
- **First Call:** Tuesday, Dec 8, 2026 · **7:30–8:00 AM MT** (`America/Denver`, UTC-7) / 3:30–4:00 PM CET (Berlin) on Google Meet
- **With:** **Viktoriia Dankevych**, Senior Talent Acquisition Partner (n8n — Forward Deployed Engineering)

---

## Live Workflows & AI Agents Created on `applyready.app.n8n.cloud`

All 5 workflows and AI agent orchestrators are live in your [applyready.app.n8n.cloud](https://applyready.app.n8n.cloud) workspace (with active production webhooks and verified green runs in the **Executions** tab):

| # | Live n8n Cloud Link | Status | Local JSON | Architecture Pattern |
|---|---|---|---|---|
| **01** | [01 - Google Sheets to Slack Sync](https://applyready.app.n8n.cloud/workflow/FaRmcGCcs1sQgz5D) | Saved (OAuth template) | [`workflows/01-google-sheets-to-slack-sync.json`](workflows/01-google-sheets-to-slack-sync.json) | **Idempotent Polling Sync:** Schedule Trigger (5m) → Google Sheets Read (`Tasks`) → Filter (`status == Ready` & `slack_notified != true`) → Code (SHA-256 row fingerprint & dedupe) → IF (`is_urgent`) → Slack (`#ops-urgent` vs `#task-board-sync`) → Google Sheets Update (`slack_notified = true` write-back). |
| **02** | [02 - Sheet-to-Slack Webhook Simulator](https://applyready.app.n8n.cloud/workflow/zqS97RhJuzgyKM70) | **Active / Published** (`POST /webhook/sheet-row-sync`) | [`workflows/02-webhook-to-slack-local-demo.json`](workflows/02-webhook-to-slack-local-demo.json) | **Live Webhook Simulator:** Webhook Trigger → Code (filter, SHA-256 dedupe, Slack formatter) → IF Priority → Set Urgent / Standard → Merge (`append`) → Respond to Webhook. |
| **03** | [03 - AgentsOrch Multi-Agent Router & Gate](https://applyready.app.n8n.cloud/workflow/whshYVNgcyWSoou8) | **Active / Published** (`POST /webhook/agentsorch-dispatch`) | [`workflows/03-agentsorch-router-n8n.json`](workflows/03-agentsorch-router-n8n.json) | **Deterministic AgentsOrch Router:** Webhook Trigger → Code (SHA-256 brief verification + specialist allowlist vs `Branch Push Captain` / `Tech Lead` human gate) → 3-way Switch (`Allowed Specialist`, `Privacy Gate`, `Hold for Blake 1:1 Gate`) → Respond to Webhook. |
| **04** | [04 - AgentsOrch AI Coordinator & Sub-Agents](https://applyready.app.n8n.cloud/workflow/rm1EANjkiARxf5IP) | **Active / Published** (Chat + `/webhook/agentsorch-ai-agent`) | [`workflows/04-agentsorch-ai-agent-orchestrator.json`](workflows/04-agentsorch-ai-agent-orchestrator.json) | **LangChain AI Agent + Specialist Tools:** `Grok Bot · Coordinator Agent` (`@n8n/n8n-nodes-langchain.agent`) + Gemini 2.5 Flash Model + Window Buffer Memory + 4 Specialist Code Tools (`Startup QA Bot`, `Docs Auditor`, `Redaction Sentinel`, `Projects Manager Board`) + Structured Output Parser → `Requires Blake 1:1 Gate?` IF node. |
| **05** | [05 - Bionic Hybrid Fleet Model Router](https://applyready.app.n8n.cloud/workflow/pSVE3d8lkELwmzI5) | **Active / Published** (`POST /webhook/bionic-fleet-route`) | [`workflows/05-bionic-hybrid-fleet-router.json`](workflows/05-bionic-hybrid-fleet-router.json) | **Hybrid Local/Cloud Inference Router:** Routes tasks across local Windows LM Studio (`gemma-4-e4b`, `gemma-4-12b`, `qwen3-coder-30b`, `qwen3.8-27b` via LM Link `:1234`) and escalates `deploy/PR/CI`, `multi-service`, or `local_failures >= 2` to Cloud Frontier Coordinator. |

---

## Screenshots & Walkthrough (`screenshots/`)

Captured from the live `applyready.app.n8n.cloud` workspace (viewport 1600x1000). Index: [`screenshots/README.md`](screenshots/README.md).

| Artifact | Preview |
|---|---|
| Home overview (5 workflows) | [`screenshots/00-home-overview.png`](screenshots/00-home-overview.png) |
| Workflow 01 canvas | [`screenshots/01-google-sheets-to-slack.png`](screenshots/01-google-sheets-to-slack.png) |
| Workflow 02 canvas | [`screenshots/02-sheet-to-slack-webhook.png`](screenshots/02-sheet-to-slack-webhook.png) |
| Workflow 03 canvas | [`screenshots/03-agentsorch-router.png`](screenshots/03-agentsorch-router.png) |
| Workflow 04 AI Agent canvas | [`screenshots/04-agentsorch-ai-coordinator.png`](screenshots/04-agentsorch-ai-coordinator.png) |
| Workflow 05 Bionic Fleet canvas | [`screenshots/05-bionic-fleet-router.png`](screenshots/05-bionic-fleet-router.png) |
| Executions list (8 successes) | [`screenshots/06-executions-list.png`](screenshots/06-executions-list.png) |
| Video walkthrough | [`screenshots/walkthrough-home-workflows-executions.mp4`](screenshots/walkthrough-home-workflows-executions.mp4) |

## Quick Commands

| Goal | Command |
|---|---|
| **Live Call Cheat Sheet** ("Why n8n", 3 STAR stories, workflow walkthrough, questions for Viktoriia) | [`prep/INTERVIEW-CHEATSHEET.md`](prep/INTERVIEW-CHEATSHEET.md) |
| **Validate all 5 workflow JSONs** | `python3 scripts/validate-workflows.py` |
| **Trigger live Sheet-to-Slack webhook on `applyready.app.n8n.cloud`** | `./scripts/send-test-row.sh --prod` |
| **Trigger live AgentsOrch Router webhook on `applyready.app.n8n.cloud`** | `./scripts/send-test-row.sh --agentsorch webhook` |
