# n8n Forward Deployed Engineering — Workflows & Interview Prep (`n8nrepo`)

Workspace for **Blake Lohn-Wiley's** n8n Forward Deployed Engineering (FDE) interview prep and hands-on workflow library.

- **n8n Cloud Workspace:** [https://applyready.app.n8n.cloud](https://applyready.app.n8n.cloud) (`n8n@3.4.5`)
- **First Call:** Tuesday, Dec 8, 2026 · **7:30–8:00 AM MT** (`America/Denver`, UTC-7) / 3:30–4:00 PM CET (Berlin) on Google Meet
- **With:** **Viktoriia Dankevych**, Senior Talent Acquisition Partner (n8n — Forward Deployed Engineering)

---

## Quick Start (`applyready.app.n8n.cloud`)

| Goal | File / Command |
|---|---|
| **Live Call Cheat Sheet** ("Why n8n", 3 STAR stories, workflow walkthrough, questions for Viktoriia) | [`prep/INTERVIEW-CHEATSHEET.md`](prep/INTERVIEW-CHEATSHEET.md) |
| **n8n Cloud Setup & Import Guide** (`applyready.app.n8n.cloud`) | [`SETUP.md`](SETUP.md) |
| **Validate all n8n workflow JSONs** | `python3 scripts/validate-workflows.py` |
| **Fire test rows at `applyready.app.n8n.cloud` webhook** | `./scripts/send-test-row.sh` *(or `./scripts/send-test-row.sh --dry-run`)* |
| **Fire AgentsOrch brief at `applyready.app.n8n.cloud` webhook** | `./scripts/send-test-row.sh --agentsorch` |
| **Push all workflows via n8n Cloud API** | `N8N_API_KEY=... ./scripts/push-workflows-to-cloud.sh` |

---

## Included n8n Workflows (`workflows/`)

All workflows are valid n8n JSON exports ready to import into **https://applyready.app.n8n.cloud** via **Workflows → `...` → Import from File...**:

| Workflow File | Nodes | Pattern Demonstrated |
|---|---|---|
| [`workflows/01-google-sheets-to-slack-sync.json`](workflows/01-google-sheets-to-slack-sync.json) | 8 nodes | **Google Sheets → Slack Sync (Idempotent):** Schedule Trigger (5m) → Read Google Sheet (`Tasks`) → Filter (`status == Ready` & `slack_notified != true`) → Code node (SHA-256 row fingerprint & dedupe) → IF (`is_urgent`) → Slack (`#ops-urgent` vs `#task-board-sync`) → Google Sheets Update (`slack_notified = true` write-back via `$('Dedupe & Build Slack Payload').item.json.task_id`). |
| [`workflows/02-webhook-to-slack-local-demo.json`](workflows/02-webhook-to-slack-local-demo.json) | 6 nodes | **Zero-Auth Webhook Simulator:** Webhook Trigger (`POST /webhook-test/sheet-row-sync`) → Code node (filter, SHA-256 dedupe, Slack formatter) → IF priority router → Set nodes (urgent vs standard route) → Respond to Webhook. |
| [`workflows/03-agentsorch-router-n8n.json`](workflows/03-agentsorch-router-n8n.json) | 7 nodes | **AgentsOrch Mailbox Router in n8n:** Webhook Trigger (`POST /webhook-test/agentsorch-dispatch`) → Code node (SHA-256 brief verification + specialist allowlist vs `Branch Push Captain` / `Tech Lead` human gate policy) → 3-way Switch node (`Allowed Specialist`, `Privacy Gate`, `Hold for Blake 1:1 Gate`) → Respond to Webhook with standardized Outcome JSON. |

---

## Repository Structure

```text
n8nrepo/
├── README.md                                    # Overview & quick commands
├── SETUP.md                                     # applyready.app.n8n.cloud import & test checklist
├── docker-compose.yml                           # Optional local n8n container (America/Denver TZ)
├── .env.template                                # applyready.app.n8n.cloud URL, API key & channel template
├── prep/
│   └── INTERVIEW-CHEATSHEET.md                  # Why n8n, 3 STAR stories, workflow talk track, questions
├── workflows/
│   ├── 01-google-sheets-to-slack-sync.json      # Google Sheets -> Filter -> Code -> IF -> Slack -> Sheets Update
│   ├── 02-webhook-to-slack-local-demo.json      # Webhook-driven Sheet-to-Slack test workflow
│   └── 03-agentsorch-router-n8n.json            # AgentsOrch specialist router & human gate in n8n
└── scripts/
    ├── push-workflows-to-cloud.sh               # Upload workflows/*.json to applyready.app.n8n.cloud API
    ├── send-test-row.sh                         # Test payload sender to applyready.app.n8n.cloud + --dry-run
    └── validate-workflows.py                    # Structural & connection graph validator for workflows/*.json
```
