# n8n Forward Deployed Engineering — Workflows & Interview Prep (`n8nrepo`)

Workspace for **Blake Lohn-Wiley's** n8n Forward Deployed Engineering (FDE) interview prep and hands-on workflow library.

- **First Call:** Tuesday, Dec 8, 2026 · **7:30–8:00 AM MT** (`America/Denver`, UTC-7) / 3:30–4:00 PM CET (Berlin) on Google Meet
- **With:** **Viktoriia Dankevych**, Senior Talent Acquisition Partner (n8n — Forward Deployed Engineering)

---

## Quick Start (Tonight in <5 Minutes)

| Goal | File / Command |
|---|---|
| **Live Call Cheat Sheet** ("Why n8n", 3 STAR stories, workflow walkthrough, questions for Viktoriia) | [`prep/INTERVIEW-CHEATSHEET.md`](prep/INTERVIEW-CHEATSHEET.md) |
| **20-Minute Tonight Setup Guide** (Import + run workflows in n8n UI) | [`SETUP.md`](SETUP.md) |
| **Start n8n locally** | `docker compose up -d` *(or `npx n8n`)* → `http://localhost:5678` |
| **Validate all n8n workflow JSONs** | `python3 scripts/validate-workflows.py` |
| **Dry-run / test Sheet-to-Slack sync payload** | `./scripts/send-test-row.sh --dry-run` *(or `./scripts/send-test-row.sh` against live webhook)* |

---

## Included n8n Workflows (`workflows/`)

All workflows are valid n8n JSON exports ready to import via **Workflows → Import from File...** in n8n:

| Workflow File | Nodes | Pattern Demonstrated |
|---|---|---|
| [`workflows/01-google-sheets-to-slack-sync.json`](workflows/01-google-sheets-to-slack-sync.json) | 8 nodes | **Google Sheets → Slack Sync (Idempotent):** Schedule Trigger (5m) → Read Google Sheet (`Tasks`) → Filter (`status == Ready` & `slack_notified != true`) → Code node (SHA-256 row fingerprint & dedupe) → IF (`is_urgent`) → Slack (`#ops-urgent` vs `#task-board-sync`) → Google Sheets Update (`slack_notified = true` write-back via `$('Dedupe & Build Slack Payload').item.json.task_id`). |
| [`workflows/02-webhook-to-slack-local-demo.json`](workflows/02-webhook-to-slack-local-demo.json) | 6 nodes | **Zero-Auth Local Simulator:** Webhook Trigger (`POST /webhook-test/sheet-row-sync`) → Code node (filter, SHA-256 dedupe, Slack formatter) → IF priority router → Set nodes (urgent vs standard route) → Respond to Webhook. |
| [`workflows/03-agentsorch-router-n8n.json`](workflows/03-agentsorch-router-n8n.json) | 7 nodes | **AgentsOrch Mailbox Router in n8n:** Webhook Trigger → Code node (SHA-256 brief verification + specialist allowlist vs `Branch Push Captain` / `Tech Lead` human gate policy) → 3-way Switch node (`Allowed Specialist`, `Privacy Gate`, `Hold for Blake 1:1 Gate`) → Respond to Webhook with standardized Outcome JSON. |

---

## Repository Structure

```text
n8nrepo/
├── README.md                                    # Overview & quick commands
├── SETUP.md                                     # 20-minute tonight walkthrough
├── docker-compose.yml                           # Local n8n container (America/Denver TZ)
├── .env.template                                # Sheet ID & Slack channel env template
├── prep/
│   └── INTERVIEW-CHEATSHEET.md                  # Why n8n, 3 STAR stories, workflow talk track, questions
├── workflows/
│   ├── 01-google-sheets-to-slack-sync.json      # Google Sheets -> Filter -> Code -> IF -> Slack -> Sheets Update
│   ├── 02-webhook-to-slack-local-demo.json      # Local webhook-driven Sheet-to-Slack test workflow
│   └── 03-agentsorch-router-n8n.json            # AgentsOrch specialist router & human gate in n8n
└── scripts/
    ├── send-test-row.sh                         # Test payload sender + --dry-run simulator
    └── validate-workflows.py                    # Structural & connection graph validator for workflows/*.json
```
