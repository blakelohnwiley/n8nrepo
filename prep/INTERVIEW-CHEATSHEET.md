# n8n Recruiter Screen Live Call Sheet — Viktoriia Dankevych

- **When:** Tuesday, Dec 8, 2026 · **7:30–8:00 AM MT** (`America/Denver`, UTC-7) · *(3:30–4:00 PM CET Berlin time)*
- **Where:** Google Meet
- **Interviewer:** **Viktoriia Dankevych** — Senior Talent Acquisition Partner, n8n
- **Target Team:** **Forward Deployed Engineering (FDE)**
- **The 3 n8n Rejection Traps to Beat:**
  1. No clear answer to **"Why n8n?"**
  2. Vague answers instead of structured stories (n8n grades strictly on **STAR: Situation, Task, Action, Result**)
  3. **Never having built a workflow in n8n**

---

## 1. "Why n8n?" (Tailored to Forward Deployed Engineering)

### 60-Second Spoken Version

> *"Two reasons: first, I've lived the exact problem n8n solves from the builder side, and second, Forward Deployed Engineering is the exact intersection of customer architecture and hands-on workflow building that I love.*
>
> *Over the past several months I designed and operated **AgentsOrch** — a 17-stage multi-agent orchestration system coordinating 20+ specialized agents across Claude Code, Codex, Cursor, and domain review bots, backed by a central task board and a 30-minute mailbox router. When you build that from scratch in scripts and markdown mailboxes, you end up hand-rolling deterministic state transitions, SHA-256 deduplication, allowlist gates, retry counters, and human-in-the-loop approvals. I also built a 29-workflow SOAR library in Tines, where I loved visual deterministic pipelines but felt the friction whenever I needed custom JavaScript/Python transforms, self-hosted execution, or native AI agent tool-calling.*
>
> *n8n hits the sweet spot for enterprise AI orchestration: deterministic node pipelines where you want guardrails, native Code nodes and LangChain/AI agent nodes where you need flexibility, and fair-code self-hosting so enterprise security teams can run it inside their own VPC. Joining as a Forward Deployed Engineer lets me take that architecture + security + agent-orchestration experience directly into customer environments to turn messy enterprise workflows into production systems."*

---

## 2. "Have You Used n8n?" — Your Workflow Walkthrough

### What You Built in This Repo (`blakelohnwiley/n8nrepo`)

1. **Workflow 1 (`01-google-sheets-to-slack-sync.json`) — Idempotent Google Sheets to Slack Task Sync:**
   - **Trigger:** `Schedule Trigger` (every 5 minutes) + `Google Sheets (Read)` pulling rows from the `Tasks` tab.
   - **Filter Node:** Drops rows unless `status == "Ready"` and `slack_notified != "true"`.
   - **Code Node (`Dedupe & Build Slack Payload`):** Uses Node's `crypto` module over `$input.all()` to compute a 12-char SHA-256 fingerprint (`task_id | title | owner | priority | status`), deduplicates within the batch, and builds the Slack message payload.
   - **IF Node (`Is High Priority?`):** Evaluates `{{ $json.is_urgent }}` — routes `High`/`Urgent`/`P0` rows to `#ops-urgent` and standard rows to `#task-board-sync`.
   - **Idempotent Write-Back (`Mark Row Synced in Sheet`):** Google Sheets `Update` node matches on `task_id` and writes `slack_notified = "true"`, `sync_fingerprint`, and `synced_at` back to the sheet so rows never double-fire on the next poll.
2. **Workflow 2 (`02-webhook-to-slack-local-demo.json`) — Local Webhook Test Harness:**
   - Swaps Google OAuth for a `Webhook` trigger + `Respond to Webhook` node so the exact filter/SHA-256 dedupe/IF priority routing pipeline can be integration-tested from CLI via `./scripts/send-test-row.sh`.
3. **Workflow 3 (`03-agentsorch-router-n8n.json`) — AgentsOrch Mailbox Router in n8n:**
   - Re-implements the `AgentsOrch` 30-minute router in n8n: `Webhook Trigger` → `Code` node (verifies brief SHA-256 & checks the specialist allowlist vs `NEVER_MAILBOX` gates like `Branch Push Captain` and `Tech Lead`) → 3-way `Switch` node (`Allowed Specialist` vs `Privacy Gate` vs `Hold for Blake 1:1 Gate`) → `Respond to Webhook` with the standardized Outcome JSON schema.

### Key n8n Technical Details You Can Drop Naturally

- **Item model:** Every connection passes an array of `{ json, binary, pairedItem }` items; nodes automatically iterate over each incoming item unless you process `$input.all()` once in a Code node.
- **Expressions & node references:** Used `{{ $json.is_urgent }}` for immediate upstream data and `{{ $('Dedupe & Build Slack Payload').item.json.task_id }}` (`pairedItem` lineage) after the Slack node to reference the original row ID when updating Google Sheets.
- **Production reliability:** Always pair polling workflows with idempotency keys (`sync_fingerprint` + write-back column) so retries or overlapping runs never spam Slack.

---

## 3. STAR Stories (Situation · Task · Action · Result)

Keep answers structured explicitly around **S → T → A → R** (90–120 seconds each).

### STAR Story #1 — Multi-Agent Orchestration & Guardrailed Routing (`AgentsOrch` + Task Board + Bot Routing)

- **Situation:** Across `argos-v2` and the `Argos Platform`, we had 20+ specialized AI agents and bots (Claude Code on localhost, Startup QA Bot running daily UI walks, Docs Auditor diffing help-center docs against commits, Redaction Sentinel scanning for secrets/PII, Tech Lead, and Branch Push Captain) plus a 156-row central task board. Handoffs across 5 chat rooms were manual, relays were getting misread as human approvals, duplicate runs were firing on the same task IDs, and one bot had no visibility into whether another bot's output matched the right git commit or environment scope.
- **Task:** Design and implement a deterministic orchestration layer (`AgentsOrch` + board workflow + mailbox router) that could automatically route work across local and cloud agents every 30 minutes while enforcing strict security, privacy, and human-approval gates before any irreversible action (git push, external post, or database delete).
- **Action:**
  1. Built the **17-stage orchestration pipeline** and the **AgentsOrch mailbox router** (`PENDING.md` → specialist dispatch → `reviews/<stage>-<agent>.json`), enforcing a strict JSON outcome contract (`workflow_id`, `test_id`, `run_id`, `scope`, `artifact_paths`, `findings`, `required_fixes`, `human_approval_required`).
  2. Added **SHA-256 artifact & brief verification** plus a `learn.lock` / product-prefix split (`A–M` vs `N–Z` across Claude Code and Codex) so parallel agents never double-executed the same task row.
  3. Encoded hard **policy gates**: automated routing was restricted to an explicit specialist allowlist; `Redaction Sentinel` acted as a mandatory privacy gate (a privacy `FAIL` always blocked progression); and `Branch Push Captain` required three independent checks (Tech Lead PASS, Redaction Sentinel PASS, and direct 1:1 human approval) before fast-forward pushing.
- **Result:** Cut manual cross-room relay overhead to a predictable **30-minute automated routing cycle** across **156 board tasks** and **46 demo/runbook specs**, eliminated double-run collisions across parallel coding agents, and caught sensitive path/data leaks pre-push (`Redaction Sentinel` blocked 2 unredacted onboarding branches before they ever reached GitHub).

---

### STAR Story #2 — Hybrid Local/Cloud AI Fleet Architecture (`bionic-cursor-fleet` + Multi-Model Routing)

- **Situation:** Running continuous code review, documentation auditing, and multi-agent workflows purely on frontier cloud APIs created high token burn and rate-limit bottlenecks, while heavy local open-weight models lived on a separate Windows GPU desktop rather than the MacBook where day-to-day coordination happened.
- **Task:** Architect a low-friction, reproducible hybrid fleet so the coordinator agent on macOS could seamlessly route sub-tasks to the right model tier (local open-weight models vs cloud frontier models) without breaking IDE workflows or git state.
- **Action:**
  1. Built **`bionic-cursor-fleet`**, bridging the Windows GPU host (serving `qwen3.8-27b`, `qwen3-coder-30b`, `gemma-4-12b`, and `gemma-4-e4b` via LM Studio on port `1234`) to the Mac coordinator over LM Link with health-check and side-call CLI wrappers (`ask-lmstudio.sh`, `fleet-status.sh`).
  2. Defined explicit **model routing rules by task complexity**: cheap fast checks to `gemma-4-e4b`, light prose to `gemma-4-12b`, code generation to `qwen3-coder-30b`, second-opinion reviews to `qwen3.8-27b`, and escalated to cloud frontier agents only for multi-service design, PR/CI operations, or after two local failures.
- **Result:** Shifted routine review, drafting, and pre-check passes onto zero-marginal-cost local inference while keeping git as the single source of truth and preserving cloud capacity for high-complexity architecture and deployment tasks.

---

### STAR Story #3 — Deterministic Workflow Library & Security Automation (`tines-ce-learning` / Alert Triage & Data Vault Two-Admin Gate)

- **Situation:** Security and operational alert pipelines frequently suffer from two opposite failure modes: either brittle scripts that fail silently without audit trails, or unconstrained automation that executes high-impact state changes without verification.
- **Task:** Build a reusable library of branching automation workflows with strict schema validation, HTTP enrichment, and human approval gates that could operate within tight platform constraints.
- **Action:**
  1. Designed and validated **29 complex workflow exports** (8–11 actions each) covering webhook ingestion, event normalization, threat/context HTTP enrichment, severity branching, and automated vs human-gated escalation paths.
  2. Built automated CLI test harnesses (`validate-workflow-library.sh`, `test-advanced-branches.sh`) to verify every branch path deterministically, and documented the entire system using the **Diátaxis framework** (Tutorials, How-To Guides, Reference, and Explanation) with architecture diagrams so any customer or teammate could operate it on day one.
- **Result:** Achieved **100% automated validation across all 29 workflows** and created a repeatable blueprint for taking customer automation requirements from raw webhook payloads to production-grade, documented workflows in hours instead of weeks.

---

## 4. Questions to Ask Viktoriia Dankevych (Last 5–8 Minutes)

1. **Role, Level & Team Scope:**
   - *"Since the calendar invite links to the Forward Deployed Engineering team, could you share the exact role title and level you're hiring for here, and how the FDE team is structured between pre-sales technical PoCs vs post-sales enterprise implementation?"*
2. **Location & Timezone Expectations (Denver vs Berlin):**
   - *"I'm based in Denver on Mountain Time — is this role open to US-remote from Colorado, and what does the collaboration rhythm look like with Berlin HQ vs US enterprise customers?"*
3. **Compensation Range:**
   - *"What is the target compensation band (base, variable/bonus, and equity) for this level in the US?"*
4. **Customer Profile & Technical Use Cases:**
   - *"What do the highest-priority enterprise customer deployments look like right now — are FDEs mostly helping customers build multi-agent AI workflows on n8n, migrating legacy integration estates, or deploying self-hosted n8n into regulated environments?"*
5. **Interview Process & Next Steps:**
   - *"What does the rest of the interview loop look like from here, and what do the strongest candidates usually demonstrate in the technical / workflow-building stage?"*
