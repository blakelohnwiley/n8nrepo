# 20-Minute Tonight Checklist — n8n Workflow Setup

Built for tonight (**Mon Dec 7, 2026, MT**) ahead of tomorrow morning's call (**Tue Dec 8, 2026, 7:30–8:00 AM MT** / 3:30–4:00 PM CET) with **Viktoriia Dankevych** (Senior Talent Acquisition Partner, n8n).

---

## Option A — Zero-Auth Local Run in 3 Minutes (Fastest Tonight)

No Google OAuth or Slack app approval needed. Spin up n8n locally, import `workflows/02-webhook-to-slack-local-demo.json`, and fire the test script.

### 1. Start n8n locally (pick Docker or npx)

```bash
# Option 1: Docker Compose
docker compose up -d

# Option 2: Direct via npx (no Docker required)
npx n8n
```

Open **http://localhost:5678** in your browser and complete the local owner setup screen.

### 2. Import the workflows

1. In the n8n left sidebar, click **Workflows → Add Workflow**.
2. Click the **`...` menu** (top right) → **Import from File...**
3. Import all three files from `workflows/`:
   - `workflows/01-google-sheets-to-slack-sync.json` *(Production Google Sheets + Slack OAuth workflow)*
   - `workflows/02-webhook-to-slack-local-demo.json` *(Zero-Auth local webhook simulator)*
   - `workflows/03-agentsorch-router-n8n.json` *(AgentsOrch SHA-256 allowlist router in n8n)*

### 3. Execute Workflow 02 end-to-end

1. Open **`02 - Local Zero-Auth Sheet-to-Slack Sync Simulator`** in the n8n editor.
2. Click **Listen for test event** on the `Webhook: Incoming Sheet Rows` node (or click **Test workflow** at the bottom of the canvas).
3. In your terminal, send the test batch of 4 Google Sheet rows (1 urgent, 1 normal, 1 duplicate, 1 already notified):

```bash
./scripts/send-test-row.sh
```

4. Watch all 6 nodes turn green in the n8n canvas:
   - **4 incoming rows** enter `Webhook: Incoming Sheet Rows`
   - `Filter, Dedupe & Format` (Code node) drops the already-notified row (`SKIP-001`) and deduplicates the repeated `DOC-108` row using a 12-char SHA-256 fingerprint, outputting **2 clean items**
   - `Route by Priority` (IF node) sends `DV-627` (`High`) up the **true** branch to `#ops-urgent` and `DOC-108` (`Normal`) down the **false** branch to `#task-board-sync`
   - `Respond with Synced Rows` returns the enriched JSON items with `slack_notified: true` and `sync_fingerprint`

---

## Option B — Connect Real Google Sheets + Slack in `01-google-sheets-to-slack-sync.json`

If you want live OAuth credentials wired on n8n Cloud or local n8n:

1. Open **`01 - Google Sheets to Slack Sync (Idempotent Row Notifier)`**.
2. Create a Google Sheet with tab name **`Tasks`** and header columns:
   `task_id | title | owner | priority | status | slack_notified | sync_fingerprint | synced_at`
3. Add 2 test rows with `status = Ready` and `slack_notified = false`.
4. Double-click **`Read Google Sheet Rows`** → select or connect your Google Sheets account and pick your spreadsheet.
5. Double-click **`Slack: Post to #ops-urgent`** and **`Slack: Post to #task-board-sync`** → connect your Slack credential (or replace with an `HTTP Request` node posting to a Slack Incoming Webhook URL).
6. Double-click **`Mark Row Synced in Sheet`** → point to the same Google Sheet (`matchingColumns: ["task_id"]`).
7. Click **Test workflow** — verify the Slack messages arrive and `slack_notified` flips to `true` in the sheet so the next 5-minute poll skips those rows.

---

## How to Describe What You Built on Tomorrow's Call (45 Seconds)

> *"Last night I built two workflows in n8n to compare its execution model directly against the custom Python/Markdown orchestrators and Tines flows I've built. First, I built an idempotent **Google Sheets to Slack task-board sync**: a 5-minute Schedule Trigger reads rows from a `Tasks` sheet, a Filter node selects rows where `status == 'Ready'` and `slack_notified != 'true'`, a JavaScript Code node computes a SHA-256 fingerprint across `task_id + title + owner + priority` to prevent duplicate alerts, an IF node routes High/Urgent items to `#ops-urgent` and standard rows to `#task-board-sync`, and a final Google Sheets Update node writes `slack_notified = true` and the fingerprint back to the row so subsequent polls are idempotent. Second, I mapped my **AgentsOrch specialist router** into n8n using a Webhook Trigger, a SHA-256 allowlist Code node, and a 3-way Switch node that routes allowed specialist briefs automatically while holding non-allowlisted or push-gated tasks for a 1:1 human approval gate."*
