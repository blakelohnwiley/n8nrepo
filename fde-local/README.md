# FDE App — Local Standalone MCP Server, Skills, Agents, Hooks & Navigator (`v4.9.7-local`)

Extracted and reverse-engineered from **`https://fdeapp.digitaloperationsinstitute.com/getting-started`**, **`https://fde.digitaloperationsinstitute.com/mcp`**, and **[`3rd-Brain/AI-Operations-Consultant`](https://github.com/3rd-Brain/AI-Operations-Consultant)** (`v4.9.7`, `v3.3.0`, and `v1.0.0`) using **[`NabilRFG12/Reverse-Engineer-anything`](https://github.com/NabilRFG12/Reverse-Engineer-anything)** (`rea-agents@6.0.0`).

This package provides the **entire FDE App process locally** — with **zero cloud login**, **zero WorkOS AuthKit dependency**, and **zero external npm runtime dependencies** (pure Node.js `>=18` built-ins).

---

## 1. Reverse-Engineering Provenance (`NabilRFG12/Reverse-Engineer-anything`)

| Target | REA Workflow Tool | REA Evidence ID | Root Artifact SHA-256 | Graph |
|---|---|---|---|---|
| `fdeapp.digitaloperationsinstitute.com/_next/static/chunks/` (`3i_jdur79eufw.js`, `23htki545q7vf.js`, `turbopack-35mos17pvzhq5.js`) | `analyze_javascript_application` | `ev_4504605c87646d160de6044328e01e5487541e662dea330582043b05762ae519` | `6478ebf47b64204cf8c68fe963c34176cc9a3a3d3c7ecc11409b4b0e39946325` | 28 nodes, 31 edges (`agm_146a1dd94f267ef826441eab7a093b8225b426fc629c5b6a790a357385123edf`) |
| `3rd-Brain/AI-Operations-Consultant` Local Navigator & Linter (`server.mjs`, `lint.mjs`, `public/app.js`) | `analyze_javascript_application` | `ev_0c10f899e3173f37f5e8cbfe634bcbe20022f17171e6d2baa1ce486307ebfa81` | `6a10c07c560344001345baca9c51602187ed4133819b3a3d3c7ecc11409b4b0` | 40 nodes, 51 edges (`agm_428a0c9242aa03f7cea1411a75d449d36e0118c817e96099411f49f68b509b3b`) |
| `fde-local/mcp-server/` (`server.mjs`, `library-store.mjs`, `validator.mjs`, `package.json`) | `analyze_javascript_application` | `ev_c17eb54f44305d7aa1ed8e7e03b8d043e21c7761d0456841dfe03f6edcc03b58` | `72f44f5dc4ada7ef6f50ac765e1aab390bb634497ab0ee393e8a535d8d45d52d` | 57 nodes, 72 edges (`agm_ede43c209c3e3cf3b6d3bd4e19a8bc3360ce3af02c75a3a5b8aea76d09a16d7b`) |

### Key Architecture Findings

1. **Hosted FDE App (`v4.9.7` at `e508f94`)**:
   - The `/getting-started` tour (`3i_jdur79eufw.js`) instructs users to install the `fde-app` plugin from `3rd-Brain/AI-Operations-Consultant` and authenticate the `fde-app` MCP connector against `https://fde.digitaloperationsinstitute.com/mcp` (WorkOS AuthKit `authentic-opossum-76.authkit.app` / `intense-gradient-77.authkit.app`).
   - All consulting intelligence (the 8 frameworks, session flow, approvals, question policy, and chain orchestration) lives inside the plugin's Markdown skills (`skills/consult/SKILL.md`), **28 specialist prompts** (`skills/consult/prompts/*.md`), **41 artifact templates** (`skills/consult/templates/*`), and **15 references/playbooks** (`skills/consult/references/**`).
   - The hosted MCP server (`https://fde.digitaloperationsinstitute.com/mcp`) is a document/graph/validation store exposing **13 MCP tools**: `get_help`, `list_companies`, `create_company`, `get_engagement_state`, `get_context`, `list_documents`, `read_document`, `search_documents`, `save_documents`, `list_versions`, `start_document_uploads`, `list_follow_ups`, and `save_follow_ups`.
2. **Pre-Cloud Local Editions (`v3.3.0` at `3012f30` & `v1.0.0` at `4d9496e`)**:
   - Commit `3012f30` contains the original zero-dependency local **AI-Ops Navigator web server** (`server.mjs` + `public/{index.html,app.js,style.css}`), the **template-completeness linter** (`lint.mjs`), and the **git pre-commit hook** (`hooks/pre-commit`).
   - Commit `4d9496e` contains the **DOI Method Critic Agent** (`agents/doi-review/AGENT.md`), **12 `doi-*` phase skills**, and **6 deterministic shell scripts** (`init-workspace.sh`, `update-state.sh`, `score-assessment.sh`, `calculate-friction.sh`, `check-prerequisites.sh`, `aggregate-snapshot.sh`).

---

## 2. What Is Included in `fde-local/`

```text
fde-local/
├── mcp-server/
│   ├── server.mjs               # Dual-transport Local MCP Server (stdio + Streamable HTTP/REST on :4174)
│   ├── library-store.mjs        # Local company library engine, graph builder, version store & Git commits
│   ├── validator.mjs            # Deterministic YAML/template/link/anchor/quote validator & link rewriter
│   └── package.json             # Zero-dependency Node >=18 package
├── skills/
│   ├── consult/                 # Core FDE App 4.9.7 orchestrator skill
│   │   ├── SKILL.md             # Full framework canon + orchestrator instructions (wired to local MCP)
│   │   ├── pack.yaml            # 34 canonical artifact type definitions
│   │   ├── prompts/             # All 28 FDE App v4.9.7 specialist subagent prompts
│   │   ├── templates/           # All 41 canonical Markdown + YAML templates
│   │   └── references/          # All 15 operating references & Digital Operations Playbook chapters
│   ├── start/SKILL.md           # First session & onboarding entry skill
│   ├── map/SKILL.md             # Company, workflow, role & interview mapping skill
│   ├── plan/SKILL.md            # Pain prioritization, Roadmap, Project, Future State & Value skill
│   ├── scope/SKILL.md           # Technical Scope, Agent Skill, Eval Plan, Release Gate & Rollout skill
│   ├── help/SKILL.md            # Help & "What's next" priority routing skill
│   └── doi-*/SKILL.md           # All 12 legacy DOI Method phase skills (v1.0.0)
├── agents/
│   ├── fde-*.md                 # 28 standalone specialist agent definitions (v4.9.7)
│   └── doi-review/AGENT.md      # Isolated DOI Method critic agent (v1.0.0)
├── hooks/
│   ├── hooks.json               # Claude Code / Cursor lifecycle hooks manifest
│   ├── prompt-injection-guard.mjs # Scans source material for prompt injection attempts
│   ├── post-save-lint.mjs       # Validates library structure & citations after save_documents
│   ├── session-intake-check.mjs # Checks for sources waiting for intake & due/overdue follow-ups
│   └── pre-commit               # Git pre-commit hook blocking incomplete template saves
├── navigator/
│   ├── server.mjs               # Local Navigator web app (System Map, SOP flowcharts, Editor)
│   ├── lint.mjs                 # Template-completeness CLI linter (upgraded for v4.9.7 templates)
│   └── public/                  # Interactive frontend UI (index.html, app.js, style.css)
├── scripts/
│   ├── install-local-fde.sh     # One-command local installer for Cursor, Claude Code & Codex
│   ├── score-assessment.sh      # Deterministic 30-question maturity scorer with Hard Cap Gates
│   ├── calculate-friction.sh    # Deterministic task & role friction tax calculator
│   ├── aggregate-snapshot.sh    # Role & department snapshot aggregator
│   ├── check-prerequisites.sh   # Phase gate verifier
│   ├── init-workspace.sh        # Workspace initializer
│   └── update-state.sh          # State tracker
├── connectors/
│   ├── codex-config.toml        # Codex MCP configuration
│   └── opencode.json            # OpenCode MCP configuration
└── test/
    └── mcp-server.test.mjs      # End-to-end automated test suite
```

---

## 3. All 22 Local `fde-app` MCP Tools

| # | Tool Name | Purpose |
|---|---|---|
| 1 | `get_help` | Returns FDE App capabilities, chains, frameworks, and workspace overview. |
| 2 | `list_companies` | Lists all local company libraries in `FDE_DATA_DIR`. |
| 3 | `create_company` | Initializes a new company library (`.ai-ops/repository.yaml`, canonical folders, Git repo). |
| 4 | `get_engagement_state` | Returns document inventory, stub counts, sources waiting for intake, open questions, pain ranking, maturity signal, due follow-ups, pending findings, and `what_is_next`. |
| 5 | `get_context` | Returns the 1-hop graph neighborhood (Markdown links, backlinks, YAML relationships, canonical records) around target documents. |
| 6 | `list_documents` | Lists documents in a company library (with `prefix` and `type` filters). |
| 7 | `read_document` | Reads a document with support for historical `version` (including earlier versions of a removed document), `offset`/`length` pagination, and `line_numbers: true` for `#L120-L124` citations. |
| 8 | `read_documents` | Batch-reads up to 50 documents in a single call with per-document `version`, `offset`/`length`, and `line_numbers` options. |
| 9 | `search_documents` | Keyword/regex search returning paths, line numbers, nearest heading anchors, and snippets. |
| 10 | `save_documents` | Atomic batch save & lifecycle `moves` with `base_version` concurrency check, automatic cross-library link rewriting, deterministic template/YAML/citation/quote validation, version snapshot, and Git commit. |
| 11 | `patch_document` | Applies targeted single or multi-string replacements to a document with `base_version` concurrency, ambiguity checks, full validation, version snapshot, and Git commit. |
| 12 | `remove_documents` | Removes documents from the active working tree while preserving earlier version snapshots (readable via `read_document(version)`) and reporting newly broken incoming links. |
| 13 | `purge_document` | Owner-only: scrubs a document from the active working tree, all `.ai-ops/versions` snapshots, and all Git commits (rewrites Git history, changes commit hashes, and warns that a force-push is needed). |
| 14 | `list_versions` | Lists immutable batch history (`batch-0001`, ...) for a company library or file. |
| 15 | `start_document_uploads` | Ingests up to 50 local files (transcripts, SOPs, exports) into the library and marks them as waiting for Evidence Intake. |
| 16 | `list_follow_ups` | Lists follow-ups (`proof-check`, `baseline-refresh`, `eval-plan-revisit`, `rollout-step`, `follow-up-interview`), flagging overdue/due-soon items. |
| 17 | `save_follow_ups` | Creates, updates, or closes follow-ups (`completed` or `skipped` — never deleted). |
| 18 | `lint_library` | Runs full template-completeness, YAML schema, citation, and `open-questions.md` hygiene checks across a company library. |
| 19 | `list_specialists` | Lists all 29 specialist agents/prompts with their templates, references, and write boundaries. |
| 20 | `get_specialist_prompt` | Renders a complete subagent dispatch prompt packet with interpolated variables and canonical templates. |
| 21 | `run_doi_math` | Runs deterministic calculations for `maturity` (30 questions + Hard Cap Gates), `friction` (Task Friction + Role Friction Tax %), and `ice` (Impact × Confidence × Ease). |
| 22 | `export_library` | Exports a company library with full Git history and Navigator launch command. |

---

## 4. Quick Start

### Install Locally (Cursor, Claude Code, Codex)

```bash
./fde-local/scripts/install-local-fde.sh
```

### Run the Local MCP Server

```bash
# 1. Standard MCP stdio mode (used automatically by Cursor / Claude Code / Codex)
node ./fde-local/mcp-server/server.mjs

# 2. Streamable HTTP / REST mode (replaces https://fde.digitaloperationsinstitute.com/mcp locally)
node ./fde-local/mcp-server/server.mjs --http --port 4174
```

### Launch the Local Navigator Web UI

```bash
ROOT="./fde-local/libraries/<company_id>" node ./fde-local/navigator/server.mjs --port 4173
# Open http://localhost:4173
```

### Run Tests

```bash
node --test ./fde-local/test/mcp-server.test.mjs
node --test ./fde-local/navigator/test/lint.test.mjs
```
