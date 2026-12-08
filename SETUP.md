# n8n Cloud Setup Checklist (`applyready.app.n8n.cloud`)

Built for tonight (**Mon Dec 7, 2026, MT**) ahead of tomorrow morning's call (**Tue Dec 8, 2026, 7:30–8:00 AM MT** / 3:30–4:00 PM CET) with **Viktoriia Dankevych** (Senior Talent Acquisition Partner, n8n).

---

## Your n8n Cloud Tenant Details

| Field | Value |
|---|---|
| **Workspace URL** | https://applyready.app.n8n.cloud |
| **Sign-in URL** | https://applyready.app.n8n.cloud/signin |
| **n8n Release** | `n8n@3.4.5` (n8n Cloud) |
| **Test Webhook (Sheet-to-Slack)** | `https://applyready.app.n8n.cloud/webhook-test/sheet-row-sync` |
| **Prod Webhook (Sheet-to-Slack)** | `https://applyready.app.n8n.cloud/webhook/sheet-row-sync` |
| **Test Webhook (AgentsOrch)** | `https://applyready.app.n8n.cloud/webhook-test/agentsorch-dispatch` |

---

## Phase 1 — Import the Workflows into `applyready.app.n8n.cloud` (2 Minutes)

### Option A: 2-Click Import in the n8n Cloud UI (Fastest)

1. Sign in at **https://applyready.app.n8n.cloud/signin**.
2. Click **Add Workflow** (or open the default blank canvas).
3. Click the **`...` menu** (top-right corner of the editor) → **Import from File...**
4. Import any (or all three) of the workflow files in `workflows/`:
   - `workflows/01-google-sheets-to-slack-sync.json` *(8 nodes — Schedule Trigger + Google Sheets Read + Filter + SHA-256 Code Dedupe + IF Priority + Slack + Google Sheets Update)*
   - `workflows/02-webhook-to-slack-local-demo.json` *(6 nodes — Zero-OAuth Webhook -> Filter/SHA-256 Dedupe -> IF Priority -> Set -> Respond to Webhook)*
   - `workflows/03-agentsorch-router-n8n.json` *(7 nodes — AgentsOrch SHA-256 allowlist router & human gate)*

### Option B: Push All 3 Workflows via CLI (`scripts/push-workflows-to-cloud.sh`)

If you generate an API key under **https://applyready.app.n8n.cloud/settings/api**:

```bash
cp .env.template .env
# Add N8N_API_KEY=<your-key> to .env
./scripts/push-workflows-to-cloud.sh
```

---

## Phase 2 — Run & Verify Live on `applyready.app.n8n.cloud` (2 Minutes)

1. Open **`02 - Local Zero-Auth Sheet-to-Slack Sync Simulator`** in `https://applyready.app.n8n.cloud`.
2. Click **Test workflow** (or **Listen for test event** on the first Webhook node).
3. Run the test script from this repo (it defaults to `https://applyready.app.n8n.cloud`):

```bash
./scripts/send-test-row.sh
```

4. Watch all 6 nodes turn green in your `applyready.app.n8n.cloud` canvas:
   - **4 incoming rows** enter `Webhook: Incoming Sheet Rows` (`DV-627`, `DOC-108` x2, `SKIP-001`)
   - `Filter, Dedupe & Format` (Code node) filters out `SKIP-001` (`slack_notified: "true"`) and deduplicates the duplicate `DOC-108` row via a 12-char SHA-256 fingerprint, outputting **2 clean items**
   - `Route by Priority` (IF node) sends `DV-627` (`High`) up the **true** branch (`#ops-urgent`) and `DOC-108` (`Normal`) down the **false** branch (`#task-board-sync`)
   - `Respond with Synced Rows` returns the enriched JSON items (`slack_notified: true`, `sync_fingerprint`)

To test the **AgentsOrch Router** workflow (`03-agentsorch-router-n8n.json`), click **Test workflow** on it in n8n Cloud and run:

```bash
./scripts/send-test-row.sh --agentsorch
```

---

## Phase 3 — Optional: Wire Live Google Sheets + Slack OAuth in Workflow 01

If you also want to connect your Google Sheet and Slack workspace in `01-google-sheets-to-slack-sync.json`:

1. Create a Google Sheet with tab name **`Tasks`** and header columns:
   `task_id | title | owner | priority | status | slack_notified | sync_fingerprint | synced_at`
2. In `https://applyready.app.n8n.cloud`, open **`01 - Google Sheets to Slack Sync (Idempotent Row Notifier)`**.
3. Double-click **`Read Google Sheet Rows`** → click **Select Credential → Create New Credential** → **Sign in with Google** (1-click OAuth on n8n Cloud).
4. Double-click the two **Slack** nodes → connect your Slack OAuth credential (or swap in an HTTP Request node with a Slack Incoming Webhook).
5. Double-click **`Mark Row Synced in Sheet`** → select the same Google Sheet (`matchingColumns: ["task_id"]`).
6. Click **Test workflow** — verify the Slack notification lands and `slack_notified` flips to `true` in the sheet.
