import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  parseYamlFrontmatter,
  extractHeadings,
  extractMarkdownLinks,
  isStubContent,
  validateDocument,
  rewriteLinksForMoves,
  stripHtmlComments,
} from './validator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const FDE_ROOT = path.resolve(__dirname, '..');
export const CONSULT_SKILL_ROOT = path.join(FDE_ROOT, 'skills', 'consult');
export const PROMPTS_DIR = path.join(CONSULT_SKILL_ROOT, 'prompts');
export const TEMPLATES_DIR = path.join(CONSULT_SKILL_ROOT, 'templates');
export const REFERENCES_DIR = path.join(CONSULT_SKILL_ROOT, 'references');
export const DEFAULT_WORKSPACE_OWNER = 'local-owner';

const CANONICAL_LIBRARY_DIRS = [
  '.ai-ops',
  '.ai-ops/versions',
  'roles',
  'tools',
  'workflows',
  'workflow-families',
  'journeys',
  'decisions',
  'policies',
  'research',
  'evidence',
  'roadmaps/draft',
  'roadmaps/approved',
  'roadmaps/active',
  'roadmaps/completed',
  'roadmaps/archive',
  'projects/approved',
  'projects/active',
  'projects/paused',
  'projects/completed',
  'projects/archive',
  'scopes/draft',
  'scopes/approved',
  'scopes/active',
  'scopes/completed',
  'scopes/archive',
  'metrics',
  'agents',
  'evals',
  'meetings',
  'uploads',
];

export const SPECIALIST_CATALOG = [
  {
    id: 'company-profile',
    prompt: 'prompts/company-profile.md',
    templates: ['templates/profile.md', 'templates/open-questions.md', 'templates/evidence-index.md'],
    references: ['references/governance-evidence-fidelity.md'],
    writeBoundary: ['profile.md', 'evidence-index.md', 'open-questions.md'],
    description: 'Draft or update the current-state company profile, primary goal, sponsor, and maturity signal.',
  },
  {
    id: 'company-stack-research',
    prompt: 'prompts/company-stack-research.md',
    templates: ['templates/research.md', 'templates/evidence.md', 'templates/evidence-index.md'],
    references: ['references/governance-evidence-fidelity.md'],
    writeBoundary: ['research/<slug>.md', 'evidence/<slug>.md', 'tools/<slug>.md', 'evidence-index.md'],
    description: 'Research the confirmed current tool stack, APIs, exports, and history retention.',
  },
  {
    id: 'company-data-architecture',
    prompt: 'prompts/company-data-architecture.md',
    templates: ['templates/data-architecture.md'],
    references: ['references/record-workflow-boundaries.md'],
    writeBoundary: ['data-architecture.md'],
    description: 'Build or update the canonical record registry, sources of truth, manual bridges, and fragmentation points.',
  },
  {
    id: 'workflow-family-mapper',
    prompt: 'prompts/workflow-family-mapper.md',
    templates: ['templates/workflow-family.md'],
    references: ['references/record-workflow-boundaries.md'],
    writeBoundary: ['workflow-families/<slug>.md'],
    description: 'Map one broad capability into responsibility-distinct member workflows and handoffs.',
  },
  {
    id: 'workflow-sop',
    prompt: 'prompts/workflow-sop.md',
    templates: ['templates/workflow.md'],
    references: ['references/record-workflow-boundaries.md'],
    writeBoundary: ['workflows/<slug>.md'],
    description: 'Write a flat executable current-state SOP and Documented vs actual comparison.',
  },
  {
    id: 'workflow-tool-research',
    prompt: 'prompts/workflow-tool-research.md',
    templates: ['templates/research.md', 'templates/evidence.md'],
    references: ['references/governance-evidence-fidelity.md'],
    writeBoundary: ['research/<slug>.md', 'evidence/<slug>.md'],
    description: 'Research official APIs, native automation, tier limits, and pricing for one workflow family.',
  },
  {
    id: 'workflow-automation',
    prompt: 'prompts/workflow-automation.md',
    templates: ['templates/workflow.md'],
    references: ['references/record-workflow-boundaries.md'],
    writeBoundary: ['workflows/<slug>.md#automation-agent-potential'],
    description: 'Sort every SOP step, exception, and handoff into remove, code, decision model, LLM, agent, or person.',
  },
  {
    id: 'role',
    prompt: 'prompts/role.md',
    templates: ['templates/role.md'],
    references: [],
    writeBoundary: ['roles/<slug>.md'],
    description: 'Document one role with responsibilities by cadence, objectives + metrics, and KOODAR breakdown.',
  },
  {
    id: 'customer-research',
    prompt: 'prompts/customer-research.md',
    templates: ['templates/research.md', 'templates/evidence.md'],
    references: ['references/governance-evidence-fidelity.md'],
    writeBoundary: ['research/<slug>.md', 'evidence/<slug>.md'],
    description: 'Research external customer and prospect behavior, reviews, and market evidence for a Journey.',
  },
  {
    id: 'journey-blueprint',
    prompt: 'prompts/journey-blueprint.md',
    templates: ['templates/customer-journey.md'],
    references: ['references/record-workflow-boundaries.md', 'references/governance-evidence-fidelity.md'],
    writeBoundary: ['journeys/<slug>.md'],
    description: 'Map a full customer or stakeholder journey across audience actions and business actions.',
  },
  {
    id: 'library-assembly',
    prompt: 'prompts/library-assembly.md',
    templates: ['templates/role.md', 'templates/tool.md'],
    references: [],
    writeBoundary: ['roles/<stub>.md', 'tools/<stub>.md'],
    description: 'Verify deliverables, create preapproved role/tool stubs, and check structural/open-questions hygiene.',
  },
  {
    id: 'roadmap',
    prompt: 'prompts/roadmap.md',
    templates: ['templates/roadmap.md'],
    references: ['references/planning-model.md'],
    writeBoundary: ['roadmaps/draft/<slug>.md'],
    description: 'Create an evidence-based Roadmap from the current operating position to a specific business goal.',
  },
  {
    id: 'project-materialization',
    prompt: 'prompts/project-materialization.md',
    templates: ['templates/project.md'],
    references: ['references/planning-model.md'],
    writeBoundary: ['projects/approved/<slug>.md', 'roadmaps/<stage>/<slug>.md'],
    description: 'Materialize one approved Roadmap candidate or commissioning Decision into a business Project file.',
  },
  {
    id: 'technical-scope',
    prompt: 'prompts/technical-scope.md',
    templates: ['templates/technical-scope.md'],
    references: ['references/planning-model.md', 'references/stack-recommendations.md'],
    writeBoundary: ['scopes/draft/<slug>.md', 'projects/<stage>/<slug>.md'],
    description: 'Turn an approved Project and chosen stack into a builder-ready Technical Scope (automation, agent, internal tool, or other).',
  },
  {
    id: 'agent-skill',
    prompt: 'prompts/agent-skill.md',
    templates: ['templates/agent-skill.md', 'templates/agent-deployment-guide.md'],
    references: [],
    writeBoundary: ['agents/<skill-name>/SKILL.md', 'agents/<skill-name>-deployment-guide.md'],
    description: 'Turn an approved agent-type Technical Scope into a portable SKILL.md package and deployment guide.',
  },
  {
    id: 'pain-prioritization',
    prompt: 'prompts/pain-prioritization.md',
    templates: ['templates/pains-and-bottlenecks.md'],
    references: [],
    writeBoundary: ['pains-and-bottlenecks.md'],
    description: 'Identify the single core-flow constraint and rank all pains with Impact x Confidence x Ease.',
  },
  {
    id: 'future-state',
    prompt: 'prompts/future-state.md',
    templates: ['templates/project.md', 'templates/metric.md'],
    references: ['references/planning-model.md'],
    writeBoundary: ['projects/<stage>/<slug>.md#future-state', 'metrics/<slug>.md'],
    description: 'Draw the proposed workflow Mermaid flowchart and straight-through / exception-loop metric targets.',
  },
  {
    id: 'value',
    prompt: 'prompts/value.md',
    templates: ['templates/project.md', 'templates/metric.md'],
    references: ['references/planning-model.md'],
    writeBoundary: ['projects/<stage>/<slug>.md#value', 'projects/<stage>/<slug>.md#proof', 'metrics/<slug>.md'],
    description: 'Calculate hours saved, capacity value at client rates, net monthly value, and post-go-live Proof checks.',
  },
  {
    id: 'eval-plan',
    prompt: 'prompts/eval-plan.md',
    templates: ['templates/technical-scope.md', 'templates/eval-cases.md'],
    references: [],
    writeBoundary: ['scopes/<stage>/<slug>.md#eval-plan', 'evals/<slug>.md', 'projects/<stage>/<slug>.md#stakeholders'],
    description: 'Design the evaluation criteria, pass bars, and held-back acceptance cases for AI steps.',
  },
  {
    id: 'rollout-plan',
    prompt: 'prompts/rollout-plan.md',
    templates: ['templates/project.md'],
    references: ['references/rollout-adoption.md'],
    writeBoundary: ['projects/<stage>/<slug>.md#rollout'],
    description: 'Write the change-management, training, adoption, and go-live Rollout section of a Project.',
  },
  {
    id: 'release-gate',
    prompt: 'prompts/release-gate.md',
    templates: ['templates/project.md'],
    references: ['references/evidence-kinds.md'],
    writeBoundary: ['projects/<stage>/<slug>.md#release-gate'],
    description: 'Define Must ship before the switch vs After the switch vs Not doing for system/process replacements.',
  },
  {
    id: 'interview-plan',
    prompt: 'prompts/interview-plan.md',
    templates: ['templates/interview-plan.md', 'templates/evidence-index.md'],
    references: [],
    writeBoundary: ['interview-plan.md', 'evidence-index.md'],
    description: 'Plan discovery interviews in sequence with per-person guides, real cases, and coverage tracking.',
  },
  {
    id: 'evidence-intake',
    prompt: 'prompts/evidence-intake.md',
    templates: ['templates/evidence-index.md', 'templates/open-questions.md'],
    references: ['references/evidence-intake.md', 'references/evidence-kinds.md'],
    writeBoundary: ['<confirmed library edits>', 'evidence-index.md', 'open-questions.md'],
    description: 'Lead evidence intake across 5 specialist checklists (current-state, decisions, questions, problems, asks).',
  },
  {
    id: 'intake-document-reader',
    prompt: 'prompts/intake-document-reader.md',
    templates: [],
    references: ['references/evidence-kinds.md'],
    writeBoundary: [],
    description: 'Read uploaded SOPs, exports, or completion reports and return a structured reading note.',
  },
  {
    id: 'intake-current-state',
    prompt: 'prompts/intake-current-state.md',
    templates: [],
    references: ['references/evidence-intake.md', 'references/evidence-kinds.md'],
    writeBoundary: [],
    description: 'Check current-state documents against new evidence and return verdicts + proposed edits.',
  },
  {
    id: 'intake-decisions',
    prompt: 'prompts/intake-decisions.md',
    templates: [],
    references: ['references/evidence-intake.md', 'references/evidence-kinds.md'],
    writeBoundary: [],
    description: 'Check directional decisions, policies, and decision rights against new evidence.',
  },
  {
    id: 'intake-questions',
    prompt: 'prompts/intake-questions.md',
    templates: [],
    references: ['references/evidence-intake.md', 'references/evidence-kinds.md'],
    writeBoundary: [],
    description: 'Check open questions across the library against new evidence.',
  },
  {
    id: 'intake-problems',
    prompt: 'prompts/intake-problems.md',
    templates: [],
    references: ['references/evidence-intake.md', 'references/evidence-kinds.md'],
    writeBoundary: [],
    description: 'Check pains-and-bottlenecks.md and profile.md top pains against new evidence.',
  },
  {
    id: 'intake-asks',
    prompt: 'prompts/intake-asks.md',
    templates: [],
    references: ['references/evidence-intake.md', 'references/evidence-kinds.md'],
    writeBoundary: [],
    description: 'Check approved/active Roadmaps, Projects, and Scopes against new asks or completion reports.',
  },
  {
    id: 'second-architect-review',
    prompt: 'prompts/second-architect-review.md',
    templates: [],
    references: [],
    writeBoundary: [],
    description: 'Two-phase independent architectural review (Phase 1 blind solution, Phase 2 candidate comparison).',
  },
  {
    id: 'citation-checker',
    prompt: 'prompts/citation-checker.md',
    templates: [],
    references: ['references/governance-evidence-fidelity.md'],
    writeBoundary: [],
    description: 'End-of-chain semantic verification that cited passages support the statements that cite them.',
  },
  {
    id: 'doi-review',
    prompt: '../../agents/doi-review/AGENT.md',
    templates: [],
    references: [],
    writeBoundary: [],
    description: 'Isolated critic agent for DOI Method phases 1-9 (scores, hard-cap gates, friction math, and roadmap gating).',
  },
];

function slugifyId(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'company';
}

export class FdeLibraryStore {
  constructor(dataDir) {
    this.dataDir = path.resolve(dataDir || process.env.FDE_DATA_DIR || path.join(FDE_ROOT, 'libraries'));
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  getCompanyDir(companyId) {
    const cleanId = String(companyId || '').trim();
    if (!cleanId || cleanId.includes('..') || cleanId.includes('/') || cleanId.includes('\\')) {
      throw new Error(`Invalid company_id: "${companyId}"`);
    }
    const dir = path.join(this.dataDir, cleanId);
    if (!fs.existsSync(dir)) {
      throw new Error(`Company library "${cleanId}" not found in ${this.dataDir}. Call list_companies or create_company first.`);
    }
    return dir;
  }

  readRepositoryYamlOwner(companyDir) {
    const repoYamlPath = path.join(companyDir, '.ai-ops', 'repository.yaml');
    if (!fs.existsSync(repoYamlPath)) return null;
    try {
      const raw = fs.readFileSync(repoYamlPath, 'utf8');
      const match = raw.match(/^\s*owner:\s*(.+?)\s*$/m);
      if (!match) return null;
      return match[1].replace(/^['"]|['"]$/g, '').trim() || null;
    } catch {
      return null;
    }
  }

  ensureWorkspaceOwner(companyDir, meta = null) {
    const resolvedMeta = meta || this.readCompanyMeta(companyDir);
    const repoYamlPath = path.join(companyDir, '.ai-ops', 'repository.yaml');
    const metaPath = path.join(companyDir, '.ai-ops', 'company.json');
    const repoOwner = this.readRepositoryYamlOwner(companyDir);
    let diskMetaOwner = null;
    if (fs.existsSync(metaPath)) {
      try {
        const diskMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (typeof diskMeta.owner === 'string' && diskMeta.owner.trim()) {
          diskMetaOwner = diskMeta.owner.trim();
        }
      } catch {
        // Ignore malformed company.json
      }
    }
    const metaOwner =
      diskMetaOwner ||
      (typeof resolvedMeta.owner === 'string' && resolvedMeta.owner.trim()
        ? resolvedMeta.owner.trim()
        : null);

    let owner = DEFAULT_WORKSPACE_OWNER;
    if (repoOwner && repoOwner !== DEFAULT_WORKSPACE_OWNER) {
      owner = repoOwner;
    } else if (metaOwner && metaOwner !== DEFAULT_WORKSPACE_OWNER) {
      owner = metaOwner;
    } else if (repoOwner) {
      owner = repoOwner;
    } else if (metaOwner) {
      owner = metaOwner;
    }

    if (!repoOwner && fs.existsSync(repoYamlPath)) {
      const raw = fs.readFileSync(repoYamlPath, 'utf8');
      const updated = raw.includes('repository:\n')
        ? raw.replace(/repository:\n(\s*id:\s*[^\n]+\n)?/, (m) => `${m}  owner: ${owner}\n`)
        : `${raw.trimEnd()}\n  owner: ${owner}\n`;
      fs.writeFileSync(repoYamlPath, updated, 'utf8');
    }

    if (!diskMetaOwner || resolvedMeta.owner !== owner) {
      resolvedMeta.owner = owner;
      this.writeCompanyMeta(companyDir, resolvedMeta);
    }

    return owner;
  }

  readCompanyMeta(companyDir) {
    const metaPath = path.join(companyDir, '.ai-ops', 'company.json');
    const repoOwner = this.readRepositoryYamlOwner(companyDir);
    if (fs.existsSync(metaPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        if (!parsed.owner) {
          parsed.owner = repoOwner || DEFAULT_WORKSPACE_OWNER;
        }
        return parsed;
      } catch {
        // Fallback below
      }
    }
    const companyId = path.basename(companyDir);
    return {
      company_id: companyId,
      name: companyId,
      owner: repoOwner || DEFAULT_WORKSPACE_OWNER,
      role: 'client-current',
      ai_ops_version: '4.9.7',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      latest_batch_id: null,
      batch_counter: 0,
      file_versions: {},
    };
  }

  writeCompanyMeta(companyDir, meta) {
    const aiOpsDir = path.join(companyDir, '.ai-ops');
    fs.mkdirSync(aiOpsDir, { recursive: true });
    fs.writeFileSync(path.join(aiOpsDir, 'company.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8');
  }

  walkLibraryFiles(companyDir) {
    const results = [];
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.DS_Store') continue;
        const full = path.join(dir, entry.name);
        const rel = path.relative(companyDir, full).replace(/\\/g, '/');
        if (rel.startsWith('.ai-ops/')) continue;
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          results.push(rel);
        }
      }
    };
    walk(companyDir);
    return results.sort();
  }

  getHelp() {
    const companies = this.listCompanies().companies;
    return {
      name: 'FDE App (Local Standalone Edition)',
      version: '4.9.7-local',
      mode: 'local-mcp',
      description:
        'FDE App documents how a company really runs from conversations, documents, and data exports; finds the single binding constraint; designs Future State workflows and Roadmaps; calculates Value in hours and dollars; and writes builder-ready Technical Scopes, Agent Skill Packages, Eval Plans, Release Gates, and Rollout Plans.',
      skills: [
        { name: 'consult', description: 'Core FDE App orchestrator and method entry point.' },
        { name: 'start', description: 'First session onboarding, company creation, and initial evidence intake.' },
        { name: 'map', description: 'Map company profile, stack research, data architecture, workflow families, SOPs, roles, journeys, and interview plans.' },
        { name: 'plan', description: 'Rank pains around the constraint, draft Roadmaps, materialize Projects, design Future State, and compute Value.' },
        { name: 'scope', description: 'Draft Technical Scopes, Agent Skill Packages, Eval Plans, Release Gates, Rollout Plans, and post-go-live Proof checks.' },
        { name: 'help', description: 'Explain capabilities and compute the highest-priority next step for a company library.' },
      ],
      chains: [
        'Company chain: company-profile -> company-stack-research -> company-data-architecture -> library-assembly -> citation-checker',
        'Evidence intake chain: evidence-intake -> (intake-document-reader + intake-current-state + intake-decisions + intake-questions + intake-problems + intake-asks) -> citation-checker',
        'Workflow chain: workflow-family-mapper -> workflow-sop -> workflow-tool-research -> workflow-automation -> library-assembly -> citation-checker',
        'Role chain: role -> library-assembly -> citation-checker',
        'Customer Journey chain: customer-research -> journey-blueprint -> library-assembly -> citation-checker',
        'Planning chain: pain-prioritization -> roadmap -> project-materialization -> future-state -> value -> rollout-plan -> release-gate',
        'Scoping chain: technical-scope -> eval-plan -> agent-skill -> library-assembly -> citation-checker',
      ],
      frameworks: [
        '5 Levels of Digital Operations (Level 1 Detailsrmation Silos -> Level 2 Connectable Cloud -> Level 3 Unified Data Layer [Tipping Point] -> Level 4 Automated Workflows -> Level 5 AI Automation)',
        'Three Cs (Consistency -> Clarity -> Capacity, plus Executive Cs: Confidence & Cashflow)',
        '5 Pillars (Talent Strategy, Workflow Optimization, Digital Architecture, Knowledge Management, AI Automation)',
        'People -> Process -> Tools (Implementation sequence at every level and pillar)',
        'KOODAR Capabilities (Know, Observe, Orient, Decide, Act, Review)',
        'Step Sort (1. Remove -> 2. Code -> 3. Decision Model -> 4. LLM -> 5. Agent -> 6. Person)',
        'ICM Folder-First Workspace Design (Folders own state and lifecycle; Git owns history)',
      ],
      specialists_count: SPECIALIST_CATALOG.length,
      local_data_dir: this.dataDir,
      companies_count: companies.length,
      companies: companies.map((c) => ({ company_id: c.company_id, name: c.name, document_count: c.document_count })),
    };
  }

  listCompanies() {
    if (!fs.existsSync(this.dataDir)) return { companies: [] };
    const entries = fs.readdirSync(this.dataDir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.'));
    const companies = entries.map((e) => {
      const dir = path.join(this.dataDir, e.name);
      const meta = this.readCompanyMeta(dir);
      const owner = this.ensureWorkspaceOwner(dir, meta);
      const files = this.walkLibraryFiles(dir);
      return {
        company_id: meta.company_id || e.name,
        name: meta.name || e.name,
        owner,
        ownership: meta.ownership || 'own-company',
        role: meta.role || 'client-current',
        summary: meta.summary || '',
        ai_ops_version: meta.ai_ops_version || '4.9.7',
        created_at: meta.created_at,
        updated_at: meta.updated_at,
        latest_batch_id: meta.latest_batch_id,
        document_count: files.length,
        has_profile: files.includes('profile.md'),
      };
    });
    return { companies };
  }

  createCompany({ name, company_id, ownership = 'own-company', owner = DEFAULT_WORKSPACE_OWNER, role = 'client-current', summary = '' }) {
    if (!name && !company_id) {
      throw new Error('create_company requires "name" (and optional "company_id").');
    }
    const slug = slugifyId(company_id || name);
    const companyDir = path.join(this.dataDir, slug);
    const repoUuid = crypto.randomUUID();
    const now = new Date().toISOString();
    const resolvedOwner = String(owner || DEFAULT_WORKSPACE_OWNER).trim() || DEFAULT_WORKSPACE_OWNER;

    for (const sub of CANONICAL_LIBRARY_DIRS) {
      fs.mkdirSync(path.join(companyDir, sub), { recursive: true });
    }

    const repoYamlPath = path.join(companyDir, '.ai-ops', 'repository.yaml');
    if (!fs.existsSync(repoYamlPath)) {
      const repoYaml = [
        'ai_ops:',
        '  type: repository',
        'repository:',
        `  id: repo:${repoUuid}`,
        `  owner: ${resolvedOwner}`,
        `  role: ${role === 'generalized-reference' ? 'generalized-reference' : 'client-current'}`,
        '  ai_ops_version: 4.9.7',
        'related_repositories: []',
        '',
      ].join('\n');
      fs.writeFileSync(repoYamlPath, repoYaml, 'utf8');
    }

    const followUpsPath = path.join(companyDir, '.ai-ops', 'follow-ups.json');
    if (!fs.existsSync(followUpsPath)) {
      fs.writeFileSync(followUpsPath, JSON.stringify({ follow_ups: [] }, null, 2) + '\n', 'utf8');
    }

    const meta = this.readCompanyMeta(companyDir);
    meta.company_id = slug;
    meta.name = name || slug;
    meta.repository_id = `repo:${repoUuid}`;
    meta.owner = resolvedOwner;
    meta.ownership = ownership;
    meta.role = role === 'generalized-reference' ? 'generalized-reference' : 'client-current';
    meta.summary = summary;
    meta.ai_ops_version = '4.9.7';
    meta.created_at = meta.created_at || now;
    meta.updated_at = now;
    this.writeCompanyMeta(companyDir, meta);

    try {
      if (!fs.existsSync(path.join(companyDir, '.git'))) {
        execFileSync('git', ['init', '-q'], { cwd: companyDir });
        execFileSync('git', ['config', 'user.name', 'FDE Local MCP Server'], { cwd: companyDir });
        execFileSync('git', ['config', 'user.email', 'fde-local@localhost'], { cwd: companyDir });
        execFileSync('git', ['add', '-A'], { cwd: companyDir });
        execFileSync('git', ['commit', '-q', '-m', `Initialize FDE company library: ${meta.name}`], { cwd: companyDir });
      }
    } catch {
      // Git init is best-effort if git is unavailable
    }

    return {
      ok: true,
      company: {
        company_id: slug,
        name: meta.name,
        repository_id: meta.repository_id,
        owner: meta.owner,
        ownership: meta.ownership,
        role: meta.role,
        summary: meta.summary,
        path: companyDir,
        created_at: meta.created_at,
      },
    };
  }

  listDocuments({ company_id, prefix = '', type = '' }) {
    const companyDir = this.getCompanyDir(company_id);
    const meta = this.readCompanyMeta(companyDir);
    const files = this.walkLibraryFiles(companyDir);
    const normPrefix = String(prefix || '').replace(/\\/g, '/').replace(/^\/+/, '');

    const documents = [];
    for (const relPath of files) {
      if (normPrefix && !relPath.startsWith(normPrefix)) continue;
      const fullPath = path.join(companyDir, relPath);
      const stat = fs.statSync(fullPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      const parsed = relPath.endsWith('.md') ? parseYamlFrontmatter(content) : { data: {}, body: content };
      const aiOps = parsed.data?.ai_ops || {};
      const docType = aiOps.type || this.inferTypeFromPath(relPath);
      if (type && docType !== type) continue;

      const headings = relPath.endsWith('.md') ? extractHeadings(content) : [];
      const h1 = headings.find((h) => h.level === 1);
      const versionDetails = meta.file_versions?.[relPath] || { version: 'v1', batch_id: meta.latest_batch_id || 'batch-0000' };

      documents.push({
        path: relPath,
        id: aiOps.id || null,
        type: docType,
        title: h1 ? h1.text : path.basename(relPath),
        version: versionDetails.version,
        batch_id: versionDetails.batch_id,
        updated_at: versionDetails.updated_at || stat.mtime.toISOString(),
        size: stat.size,
        line_count: content.split(/\r?\n/).length,
        is_stub: relPath.endsWith('.md') ? isStubContent(content) : false,
      });
    }

    return {
      company_id,
      count: documents.length,
      documents,
    };
  }

  inferTypeFromPath(relPath) {
    if (relPath === 'profile.md') return 'company-profile';
    if (relPath === 'data-architecture.md') return 'data-architecture';
    if (relPath === 'pains-and-bottlenecks.md') return 'pain-register';
    if (relPath === 'open-questions.md') return 'open-question-register';
    if (relPath === 'glossary.md') return 'glossary';
    if (relPath === 'evidence-index.md') return 'evidence-index';
    if (relPath === 'interview-plan.md') return 'interview-plan';
    const top = relPath.split('/')[0];
    const map = {
      roles: 'role',
      tools: 'tool',
      workflows: 'workflow',
      'workflow-families': 'workflow-family',
      journeys: 'journey',
      decisions: 'decision',
      policies: 'policy',
      research: 'research',
      evidence: 'evidence',
      roadmaps: 'roadmap',
      projects: 'project',
      scopes: 'technical-scope',
      metrics: 'metric',
      agents: 'agent-skill',
      evals: 'eval-cases',
      meetings: 'meeting-source',
      uploads: 'uploaded-source',
    };
    return map[top] || 'document';
  }

  readDocument({ company_id, path: relPath, version = null, offset = 0, length = null, line_numbers = false }) {
    const companyDir = this.getCompanyDir(company_id);
    const normPath = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normPath || normPath.includes('..')) {
      throw new Error(`Invalid document path: "${relPath}"`);
    }

    const meta = this.readCompanyMeta(companyDir);
    if (meta.purged_files?.[normPath]) {
      throw new Error(`Document "${normPath}" has been purged from company "${company_id}".`);
    }

    const fullPath = path.join(companyDir, normPath);
    const existsOnDisk = fs.existsSync(fullPath);
    let content = null;
    let resolvedVersion = meta.file_versions?.[normPath]?.version || 'v1';
    let resolvedBatchId = meta.file_versions?.[normPath]?.batch_id || meta.latest_batch_id || 'batch-0000';

    if (version) {
      const versionsDir = path.join(companyDir, '.ai-ops', 'versions');
      const versionFile = path.join(versionsDir, `${version}.json`);
      if (fs.existsSync(versionFile)) {
        const snap = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
        if (snap.files && Object.prototype.hasOwnProperty.call(snap.files, normPath)) {
          content = snap.files[normPath];
          resolvedVersion = snap.file_versions?.[normPath]?.version || version;
          resolvedBatchId = snap.batch_id || version;
        }
      }
      if (content === null && fs.existsSync(versionsDir)) {
        for (const vf of fs.readdirSync(versionsDir).filter((f) => f.endsWith('.json')).sort().reverse()) {
          const snap = JSON.parse(fs.readFileSync(path.join(versionsDir, vf), 'utf8'));
          if (snap.file_versions?.[normPath]?.version === version && snap.files?.[normPath] !== undefined) {
            content = snap.files[normPath];
            resolvedVersion = version;
            resolvedBatchId = snap.batch_id || vf.replace(/\.json$/, '');
            break;
          }
        }
      }
      if (content === null && existsOnDisk && version === resolvedVersion) {
        content = fs.readFileSync(fullPath, 'utf8');
      }
      if (content === null) {
        throw new Error(`Version "${version}" not found for document "${normPath}".`);
      }
    } else {
      if (!existsOnDisk) {
        throw new Error(`Document "${normPath}" does not exist in company "${company_id}".`);
      }
      content = fs.readFileSync(fullPath, 'utf8');
    }

    const parsed = normPath.endsWith('.md') ? parseYamlFrontmatter(content) : { data: {}, body: content };
    let outputText = content;
    if (line_numbers) {
      outputText = content
        .split(/\r?\n/)
        .map((line, idx) => `${idx + 1}| ${line}`)
        .join('\n');
    }

    const totalLength = outputText.length;
    const startOffset = Math.max(0, Number(offset) || 0);
    const pageLength = length !== null && length !== undefined ? Math.max(1, Number(length)) : totalLength;
    const sliced = outputText.slice(startOffset, startOffset + pageLength);
    const nextOffset = startOffset + pageLength < totalLength ? startOffset + pageLength : null;

    return {
      company_id,
      path: normPath,
      version: resolvedVersion,
      batch_id: resolvedBatchId,
      frontmatter: parsed.data || {},
      total_length: totalLength,
      offset: startOffset,
      length: sliced.length,
      next_offset: nextOffset,
      line_count: content.split(/\r?\n/).length,
      content: sliced,
    };
  }

  readDocuments({ company_id, paths = [], documents = [], line_numbers = false, offset = 0, length = null }) {
    this.getCompanyDir(company_id);
    const rawItems = [
      ...(Array.isArray(paths) ? paths : []),
      ...(Array.isArray(documents) ? documents : []),
    ];
    if (rawItems.length === 0) {
      throw new Error('read_documents requires a non-empty "paths" or "documents" array.');
    }
    if (rawItems.length > 50) {
      throw new Error('read_documents accepts at most 50 documents per call.');
    }

    const results = [];
    for (const item of rawItems) {
      const reqObj = typeof item === 'string' ? { path: item } : item || {};
      try {
        const doc = this.readDocument({
          company_id,
          path: reqObj.path,
          version: reqObj.version ?? null,
          offset: reqObj.offset ?? offset,
          length: reqObj.length ?? length,
          line_numbers: reqObj.line_numbers ?? line_numbers,
        });
        results.push({ ok: true, ...doc });
      } catch (err) {
        results.push({
          ok: false,
          company_id,
          path: String(reqObj.path || '').replace(/\\/g, '/').replace(/^\/+/, ''),
          version: reqObj.version ?? null,
          error: err.message,
        });
      }
    }

    return {
      company_id,
      count: results.length,
      documents: results,
    };
  }

  searchDocuments({ company_id, query, prefix = '', case_sensitive = false, max_results = 50 }) {
    const companyDir = this.getCompanyDir(company_id);
    const meta = this.readCompanyMeta(companyDir);
    const files = this.walkLibraryFiles(companyDir);
    const normPrefix = String(prefix || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const q = String(query || '');
    if (!q) return { company_id, query: q, matches: [] };

    let regex;
    try {
      regex = new RegExp(q, case_sensitive ? '' : 'i');
    } catch {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      regex = new RegExp(escaped, case_sensitive ? '' : 'i');
    }

    const matches = [];
    for (const relPath of files) {
      if (normPrefix && !relPath.startsWith(normPrefix)) continue;
      const fullPath = path.join(companyDir, relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split(/\r?\n/);
      let currentAnchor = null;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/);
        if (headingMatch) {
          currentAnchor = headingMatch[2]
            .trim()
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-');
        }
        if (regex.test(line)) {
          matches.push({
            path: relPath,
            version: meta.file_versions?.[relPath]?.version || 'v1',
            line_number: i + 1,
            heading_anchor: currentAnchor,
            citation_ref: currentAnchor ? `${relPath}#${currentAnchor}` : `${relPath}#L${i + 1}`,
            line: line.trim(),
            context: lines
              .slice(Math.max(0, i - 1), Math.min(lines.length, i + 2))
              .map((l, idx) => `${Math.max(0, i - 1) + idx + 1}| ${l}`)
              .join('\n'),
          });
          if (matches.length >= max_results) break;
        }
      }
      if (matches.length >= max_results) break;
    }

    return {
      company_id,
      query: q,
      count: matches.length,
      matches,
    };
  }

  saveDocuments({ company_id, documents = [], moves = [], summary = '' }) {
    const companyDir = this.getCompanyDir(company_id);
    const meta = this.readCompanyMeta(companyDir);
    const existingFiles = this.walkLibraryFiles(companyDir);

    const workingMap = new Map();
    for (const relPath of existingFiles) {
      workingMap.set(relPath, fs.readFileSync(path.join(companyDir, relPath), 'utf8'));
    }

    const blockingFindings = [];
    const pendingFindings = [];

    for (const move of moves || []) {
      const fromNorm = String(move.from || '').replace(/\\/g, '/').replace(/^\/+/, '');
      const toNorm = String(move.to || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (!fromNorm || !toNorm || fromNorm.includes('..') || toNorm.includes('..')) {
        blockingFindings.push({
          code: 'invalid_move_path',
          path: fromNorm || toNorm,
          message: `Invalid move from "${move.from}" to "${move.to}".`,
        });
        continue;
      }
      if (!workingMap.has(fromNorm)) {
        blockingFindings.push({
          code: 'move_source_missing',
          path: fromNorm,
          message: `Cannot move "${fromNorm}" because it does not exist in library "${company_id}".`,
        });
      }
    }

    for (const doc of documents || []) {
      const normPath = String(doc.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (!normPath || normPath.includes('..')) {
        blockingFindings.push({
          code: 'invalid_document_path',
          path: normPath,
          message: `Invalid document path "${doc.path}".`,
        });
        continue;
      }
      if (normPath === '.ai-ops/repository.yaml') {
        blockingFindings.push({
          code: 'repository_yaml_protected',
          path: normPath,
          message: '.ai-ops/repository.yaml is server-owned and cannot be modified.',
        });
        continue;
      }
      if (workingMap.has(normPath) && doc.base_version) {
        const currentVer = meta.file_versions?.[normPath]?.version || 'v1';
        const currentBatch = meta.file_versions?.[normPath]?.batch_id || meta.latest_batch_id;
        if (doc.base_version !== currentVer && doc.base_version !== currentBatch) {
          blockingFindings.push({
            code: 'base_version_conflict',
            path: normPath,
            expected_base_version: doc.base_version,
            actual_version: currentVer,
            message: `Stale save refused on "${normPath}": base_version "${doc.base_version}" does not match current version "${currentVer}". Read the latest document first.`,
          });
        }
      }
    }

    if (blockingFindings.length > 0) {
      return {
        ok: false,
        refused: true,
        batch_id: null,
        findings: {
          blocking: blockingFindings,
          pending: [],
        },
      };
    }

    const { updatedDocs: relinkedDocs, relinked, notRelinked } = rewriteLinksForMoves(workingMap, moves);
    for (const [p, c] of relinkedDocs.entries()) {
      workingMap.set(p, c);
    }

    const movedRecords = [];
    for (const move of moves || []) {
      const fromNorm = move.from.replace(/\\/g, '/').replace(/^\/+/, '');
      const toNorm = move.to.replace(/\\/g, '/').replace(/^\/+/, '');
      const content = workingMap.get(fromNorm);
      workingMap.delete(fromNorm);
      workingMap.set(toNorm, content);
      movedRecords.push({ from: fromNorm, to: toNorm });
    }

    const touchedPaths = new Set();
    for (const m of movedRecords) touchedPaths.add(m.to);
    for (const [p] of relinkedDocs.entries()) {
      const mapped = movedRecords.find((m) => m.from === p)?.to || p;
      touchedPaths.add(mapped);
    }

    for (const doc of documents || []) {
      const normPath = doc.path.replace(/\\/g, '/').replace(/^\/+/, '');
      workingMap.set(normPath, String(doc.content ?? ''));
      touchedPaths.add(normPath);
    }

    for (const normPath of touchedPaths) {
      const content = workingMap.get(normPath);
      if (content === undefined) continue;
      const { blocking, pending } = validateDocument({
        relPath: normPath,
        content,
        getDocumentContent: (targetPath) => workingMap.get(targetPath) ?? null,
      });
      blockingFindings.push(...blocking);
      pendingFindings.push(...pending);
    }

    if (blockingFindings.length > 0) {
      return {
        ok: false,
        refused: true,
        batch_id: null,
        findings: {
          blocking: blockingFindings,
          pending: pendingFindings,
        },
      };
    }

    const nextCounter = (Number(meta.batch_counter) || 0) + 1;
    const batchId = `batch-${String(nextCounter).padStart(4, '0')}`;
    const now = new Date().toISOString();

    for (const m of movedRecords) {
      const oldFull = path.join(companyDir, m.from);
      if (fs.existsSync(oldFull)) {
        fs.unlinkSync(oldFull);
      }
      if (meta.file_versions?.[m.from]) {
        meta.file_versions[m.to] = meta.file_versions[m.from];
        delete meta.file_versions[m.from];
      }
    }

    const savedRecords = [];
    meta.file_versions = meta.file_versions || {};

    for (const normPath of touchedPaths) {
      const content = workingMap.get(normPath);
      const fullPath = path.join(companyDir, normPath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content, 'utf8');

      const prevVerNum = Number(String(meta.file_versions[normPath]?.version || 'v0').replace(/^v/, '')) || 0;
      const newVersion = `v${prevVerNum + 1}`;
      meta.file_versions[normPath] = {
        version: newVersion,
        batch_id: batchId,
        updated_at: now,
      };
      savedRecords.push({
        path: normPath,
        version: newVersion,
        batch_id: batchId,
      });
    }

    if (movedRecords.length > 0) {
      const followUpsFile = path.join(companyDir, '.ai-ops', 'follow-ups.json');
      if (fs.existsSync(followUpsFile)) {
        try {
          const fuData = JSON.parse(fs.readFileSync(followUpsFile, 'utf8'));
          for (const item of fuData.follow_ups || []) {
            const matchMove = movedRecords.find((m) => m.from === item.about);
            if (matchMove) {
              item.about = matchMove.to;
            }
          }
          fs.writeFileSync(followUpsFile, JSON.stringify(fuData, null, 2) + '\n', 'utf8');
        } catch {
          // Ignore malformed follow-ups
        }
      }
    }

    meta.batch_counter = nextCounter;
    meta.latest_batch_id = batchId;
    meta.updated_at = now;
    this.writeCompanyMeta(companyDir, meta);

    const snapshotObj = {
      batch_id: batchId,
      timestamp: now,
      summary: summary || `Saved ${savedRecords.length} document(s), moved ${movedRecords.length} document(s)`,
      saved: savedRecords,
      moves: movedRecords,
      relinked,
      not_relinked: notRelinked,
      file_versions: JSON.parse(JSON.stringify(meta.file_versions)),
      files: Object.fromEntries(workingMap.entries()),
    };
    const versionSnapPath = path.join(companyDir, '.ai-ops', 'versions', `${batchId}.json`);
    fs.writeFileSync(versionSnapPath, JSON.stringify(snapshotObj, null, 2) + '\n', 'utf8');

    let gitCommit = null;
    try {
      if (fs.existsSync(path.join(companyDir, '.git'))) {
        execFileSync('git', ['add', '-A'], { cwd: companyDir });
        const commitMsg = summary
          ? `[${batchId}] ${summary}`
          : `[${batchId}] Save ${savedRecords.map((s) => s.path).join(', ')}`;
        execFileSync('git', ['commit', '-q', '--allow-empty', '-m', commitMsg], { cwd: companyDir });
        gitCommit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: companyDir }).toString().trim();
      }
    } catch {
      // Best-effort git commit
    }

    return {
      ok: true,
      batch_id: batchId,
      git_commit: gitCommit,
      saved: savedRecords,
      moves: movedRecords,
      relinked,
      not_relinked: notRelinked,
      findings: {
        blocking: [],
        pending: pendingFindings,
      },
    };
  }

  listVersions({ company_id, path: filterPath = null }) {
    const companyDir = this.getCompanyDir(company_id);
    const versionsDir = path.join(companyDir, '.ai-ops', 'versions');
    if (!fs.existsSync(versionsDir)) return { company_id, versions: [] };

    const normFilter = filterPath ? String(filterPath).replace(/\\/g, '/').replace(/^\/+/, '') : null;
    const files = fs
      .readdirSync(versionsDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .reverse();

    const versions = [];
    for (const file of files) {
      const snap = JSON.parse(fs.readFileSync(path.join(versionsDir, file), 'utf8'));
      if (normFilter) {
        const touched =
          (snap.saved || []).some((s) => s.path === normFilter) ||
          (snap.removed || []).some((r) => r.path === normFilter) ||
          (snap.moves || []).some((m) => m.from === normFilter || m.to === normFilter);
        if (!touched) continue;
      }
      versions.push({
        batch_id: snap.batch_id,
        timestamp: snap.timestamp,
        summary: snap.summary,
        saved: snap.saved || [],
        removed: snap.removed || [],
        moves: snap.moves || [],
        document_version: normFilter ? snap.file_versions?.[normFilter]?.version || null : undefined,
      });
    }

    return {
      company_id,
      path: normFilter,
      count: versions.length,
      versions,
    };
  }

  patchDocument({
    company_id,
    path: relPath,
    base_version = null,
    old_string = undefined,
    new_string = undefined,
    replace_all = false,
    patches = null,
    summary = '',
  }) {
    const companyDir = this.getCompanyDir(company_id);
    const normPath = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normPath || normPath.includes('..')) {
      throw new Error(`Invalid document path: "${relPath}"`);
    }
    if (normPath === '.ai-ops/repository.yaml') {
      return {
        ok: false,
        refused: true,
        batch_id: null,
        findings: {
          blocking: [
            {
              code: 'repository_yaml_protected',
              path: normPath,
              message: '.ai-ops/repository.yaml is server-owned and cannot be modified.',
            },
          ],
          pending: [],
        },
      };
    }

    const fullPath = path.join(companyDir, normPath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Document "${normPath}" does not exist in company "${company_id}".`);
    }

    const meta = this.readCompanyMeta(companyDir);
    if (base_version) {
      const currentVer = meta.file_versions?.[normPath]?.version || 'v1';
      const currentBatch = meta.file_versions?.[normPath]?.batch_id || meta.latest_batch_id;
      if (base_version !== currentVer && base_version !== currentBatch) {
        return {
          ok: false,
          refused: true,
          batch_id: null,
          findings: {
            blocking: [
              {
                code: 'base_version_conflict',
                path: normPath,
                expected_base_version: base_version,
                actual_version: currentVer,
                message: `Stale patch refused on "${normPath}": base_version "${base_version}" does not match current version "${currentVer}".`,
              },
            ],
            pending: [],
          },
        };
      }
    }

    const patchList = Array.isArray(patches) && patches.length > 0
      ? patches
      : [{ old_string, new_string, replace_all }];

    let updatedContent = fs.readFileSync(fullPath, 'utf8');
    let totalReplacements = 0;

    for (let i = 0; i < patchList.length; i++) {
      const p = patchList[i] || {};
      const targetStr = p.old_string ?? p.find ?? p.old_text;
      const replacementStr = p.new_string ?? p.replace ?? p.new_text;
      const repAll = Boolean(p.replace_all ?? replace_all);

      if (typeof targetStr !== 'string' || targetStr.length === 0 || typeof replacementStr !== 'string') {
        throw new Error(`Patch operation #${i + 1} requires a non-empty "old_string" and a string "new_string".`);
      }

      const parts = updatedContent.split(targetStr);
      const occurrences = parts.length - 1;
      if (occurrences === 0) {
        return {
          ok: false,
          refused: true,
          batch_id: null,
          findings: {
            blocking: [
              {
                code: 'patch_target_not_found',
                path: normPath,
                patch_index: i,
                message: `old_string not found in "${normPath}".`,
              },
            ],
            pending: [],
          },
        };
      }
      if (occurrences > 1 && !repAll) {
        return {
          ok: false,
          refused: true,
          batch_id: null,
          findings: {
            blocking: [
              {
                code: 'patch_ambiguous_match',
                path: normPath,
                patch_index: i,
                occurrences,
                message: `old_string matches ${occurrences} locations in "${normPath}". Provide more surrounding context or set replace_all: true.`,
              },
            ],
            pending: [],
          },
        };
      }

      if (repAll) {
        updatedContent = parts.join(replacementStr);
        totalReplacements += occurrences;
      } else {
        const idx = updatedContent.indexOf(targetStr);
        updatedContent =
          updatedContent.slice(0, idx) + replacementStr + updatedContent.slice(idx + targetStr.length);
        totalReplacements += 1;
      }
    }

    const saveRes = this.saveDocuments({
      company_id,
      documents: [
        {
          path: normPath,
          content: updatedContent,
          base_version: base_version || undefined,
        },
      ],
      summary: summary || `Patch ${normPath}`,
    });

    return {
      ...saveRes,
      path: normPath,
      replacements: totalReplacements,
    };
  }

  removeDocuments({ company_id, paths = [], documents = [], summary = '' }) {
    const companyDir = this.getCompanyDir(company_id);
    const meta = this.readCompanyMeta(companyDir);
    const existingFiles = this.walkLibraryFiles(companyDir);

    const workingMap = new Map();
    for (const relPath of existingFiles) {
      workingMap.set(relPath, fs.readFileSync(path.join(companyDir, relPath), 'utf8'));
    }

    const rawItems = [
      ...(Array.isArray(paths) ? paths : []),
      ...(Array.isArray(documents) ? documents : []),
    ];
    if (rawItems.length === 0) {
      throw new Error('remove_documents requires a non-empty "paths" or "documents" array.');
    }

    const blockingFindings = [];
    const pendingFindings = [];
    const normalizedRemovals = [];

    for (const item of rawItems) {
      const obj = typeof item === 'string' ? { path: item } : item || {};
      const normPath = String(obj.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (!normPath || normPath.includes('..')) {
        blockingFindings.push({
          code: 'invalid_document_path',
          path: normPath,
          message: `Invalid document path "${obj.path}".`,
        });
        continue;
      }
      if (normPath === '.ai-ops/repository.yaml') {
        blockingFindings.push({
          code: 'repository_yaml_protected',
          path: normPath,
          message: '.ai-ops/repository.yaml is server-owned and cannot be removed.',
        });
        continue;
      }
      if (!workingMap.has(normPath)) {
        blockingFindings.push({
          code: 'remove_target_missing',
          path: normPath,
          message: `Cannot remove "${normPath}" because it does not exist in library "${company_id}".`,
        });
        continue;
      }
      if (obj.base_version) {
        const currentVer = meta.file_versions?.[normPath]?.version || 'v1';
        const currentBatch = meta.file_versions?.[normPath]?.batch_id || meta.latest_batch_id;
        if (obj.base_version !== currentVer && obj.base_version !== currentBatch) {
          blockingFindings.push({
            code: 'base_version_conflict',
            path: normPath,
            expected_base_version: obj.base_version,
            actual_version: currentVer,
            message: `Stale remove refused on "${normPath}": base_version "${obj.base_version}" does not match current version "${currentVer}".`,
          });
          continue;
        }
      }
      normalizedRemovals.push(normPath);
    }

    if (blockingFindings.length > 0) {
      return {
        ok: false,
        refused: true,
        batch_id: null,
        findings: {
          blocking: blockingFindings,
          pending: [],
        },
      };
    }

    const uniqueRemovals = Array.from(new Set(normalizedRemovals));
    for (const normPath of uniqueRemovals) {
      workingMap.delete(normPath);
    }

    for (const [docPath, content] of workingMap.entries()) {
      const { pending } = validateDocument({
        relPath: docPath,
        content,
        getDocumentContent: (targetPath) => workingMap.get(targetPath) ?? null,
      });
      for (const p of pending) {
        if (p.code === 'unresolved_link_target' && uniqueRemovals.includes(p.target)) {
          pendingFindings.push(p);
        }
      }
    }

    const nextCounter = (Number(meta.batch_counter) || 0) + 1;
    const batchId = `batch-${String(nextCounter).padStart(4, '0')}`;
    const now = new Date().toISOString();

    meta.file_versions = meta.file_versions || {};
    meta.removed_files = meta.removed_files || {};
    const removedRecords = [];

    for (const normPath of uniqueRemovals) {
      const fullPath = path.join(companyDir, normPath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
      const prevVersion = meta.file_versions[normPath]?.version || 'v1';
      meta.removed_files[normPath] = {
        last_version: prevVersion,
        removed_in_batch: batchId,
        removed_at: now,
      };
      delete meta.file_versions[normPath];
      removedRecords.push({
        path: normPath,
        previous_version: prevVersion,
        batch_id: batchId,
      });
    }

    meta.batch_counter = nextCounter;
    meta.latest_batch_id = batchId;
    meta.updated_at = now;
    this.writeCompanyMeta(companyDir, meta);

    const snapshotObj = {
      batch_id: batchId,
      timestamp: now,
      summary: summary || `Removed ${removedRecords.length} document(s): ${uniqueRemovals.join(', ')}`,
      saved: [],
      removed: removedRecords,
      moves: [],
      relinked: [],
      not_relinked: [],
      file_versions: JSON.parse(JSON.stringify(meta.file_versions)),
      files: Object.fromEntries(workingMap.entries()),
    };
    const versionSnapPath = path.join(companyDir, '.ai-ops', 'versions', `${batchId}.json`);
    fs.writeFileSync(versionSnapPath, JSON.stringify(snapshotObj, null, 2) + '\n', 'utf8');

    let gitCommit = null;
    try {
      if (fs.existsSync(path.join(companyDir, '.git'))) {
        execFileSync('git', ['add', '-A'], { cwd: companyDir });
        const commitMsg = summary
          ? `[${batchId}] ${summary}`
          : `[${batchId}] Remove ${uniqueRemovals.join(', ')}`;
        execFileSync('git', ['commit', '-q', '--allow-empty', '-m', commitMsg], { cwd: companyDir });
        gitCommit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: companyDir }).toString().trim();
      }
    } catch {
      // Best-effort git commit
    }

    return {
      ok: true,
      batch_id: batchId,
      git_commit: gitCommit,
      removed: removedRecords,
      findings: {
        blocking: [],
        pending: pendingFindings,
      },
    };
  }

  purgeDocument({ company_id, path: relPath, reason = '', caller = undefined, owner = undefined }) {
    const companyDir = this.getCompanyDir(company_id);
    const normPath = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normPath || normPath.includes('..')) {
      throw new Error(`Invalid document path: "${relPath}"`);
    }
    if (normPath === '.ai-ops/repository.yaml') {
      throw new Error('.ai-ops/repository.yaml is server-owned and cannot be purged.');
    }

    const meta = this.readCompanyMeta(companyDir);
    const workspaceOwner = this.ensureWorkspaceOwner(companyDir, meta);
    const rawCaller =
      caller !== undefined
        ? caller
        : owner !== undefined
          ? owner
          : process.env.FDE_CALLER;
    const effectiveCaller = rawCaller === undefined ? DEFAULT_WORKSPACE_OWNER : String(rawCaller).trim();

    if (!effectiveCaller || effectiveCaller !== workspaceOwner) {
      return {
        ok: false,
        refused: true,
        company_id,
        purged_path: normPath,
        owner: workspaceOwner,
        caller: effectiveCaller || null,
        error: `Purge refused: caller "${effectiveCaller || ''}" is not the workspace owner ("${workspaceOwner}").`,
        findings: {
          blocking: [
            {
              code: 'purge_owner_required',
              path: normPath,
              owner: workspaceOwner,
              caller: effectiveCaller || null,
              message: `Only the workspace owner ("${workspaceOwner}") may purge documents from company "${company_id}".`,
            },
          ],
          pending: [],
        },
      };
    }

    const fullPath = path.join(companyDir, normPath);
    const existedInWorkingTree = fs.existsSync(fullPath);
    const versionsDir = path.join(companyDir, '.ai-ops', 'versions');
    let snapshotsScrubbed = 0;

    if (fs.existsSync(versionsDir)) {
      for (const vf of fs.readdirSync(versionsDir).filter((f) => f.endsWith('.json'))) {
        const snapPath = path.join(versionsDir, vf);
        const snap = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
        let modified = false;

        if (snap.files && Object.prototype.hasOwnProperty.call(snap.files, normPath)) {
          delete snap.files[normPath];
          modified = true;
        }
        if (snap.file_versions && Object.prototype.hasOwnProperty.call(snap.file_versions, normPath)) {
          delete snap.file_versions[normPath];
          modified = true;
        }
        if (Array.isArray(snap.saved) && snap.saved.some((s) => s.path === normPath)) {
          snap.saved = snap.saved.filter((s) => s.path !== normPath);
          modified = true;
        }
        if (Array.isArray(snap.removed) && snap.removed.some((r) => r.path === normPath)) {
          snap.removed = snap.removed.filter((r) => r.path !== normPath);
          modified = true;
        }

        if (modified) {
          snapshotsScrubbed += 1;
          fs.writeFileSync(snapPath, JSON.stringify(snap, null, 2) + '\n', 'utf8');
        }
      }
    }

    if (!existedInWorkingTree && snapshotsScrubbed === 0) {
      throw new Error(`Document "${normPath}" was not found in working tree or version history of company "${company_id}".`);
    }

    if (existedInWorkingTree) {
      fs.unlinkSync(fullPath);
    }

    const purgedAt = new Date().toISOString();
    if (meta.file_versions) delete meta.file_versions[normPath];
    if (meta.removed_files) delete meta.removed_files[normPath];
    meta.purged_files = meta.purged_files || {};
    meta.purged_files[normPath] = {
      purged_at: purgedAt,
      purged_by: effectiveCaller,
      reason: reason || null,
    };
    meta.updated_at = purgedAt;
    this.writeCompanyMeta(companyDir, meta);

    let gitHistoryRewritten = false;
    let rewrittenCommits = 0;

    if (fs.existsSync(path.join(companyDir, '.git'))) {
      const commitsBefore = execFileSync('git', ['rev-list', '--all'], {
        cwd: companyDir,
        encoding: 'utf8',
      })
        .trim()
        .split('\n')
        .filter(Boolean);

      execFileSync('git', ['add', '-A'], { cwd: companyDir });
      execFileSync('git', ['commit', '-q', '--amend', '--no-edit', '--allow-empty'], { cwd: companyDir });

      const treeFilterScript = [
        'const fs = require("node:fs");',
        'const path = require("node:path");',
        'const target = process.env.FDE_PURGE_TARGET_PATH;',
        'if (target && fs.existsSync(target)) { fs.rmSync(target, { force: true }); }',
        'const vDir = path.join(".ai-ops", "versions");',
        'if (target && fs.existsSync(vDir)) {',
        '  for (const f of fs.readdirSync(vDir).filter((x) => x.endsWith(".json"))) {',
        '    const p = path.join(vDir, f);',
        '    try {',
        '      const s = JSON.parse(fs.readFileSync(p, "utf8"));',
        '      let mod = false;',
        '      if (s.files && Object.prototype.hasOwnProperty.call(s.files, target)) { delete s.files[target]; mod = true; }',
        '      if (s.file_versions && Object.prototype.hasOwnProperty.call(s.file_versions, target)) { delete s.file_versions[target]; mod = true; }',
        '      if (Array.isArray(s.saved) && s.saved.some((x) => x.path === target)) { s.saved = s.saved.filter((x) => x.path !== target); mod = true; }',
        '      if (Array.isArray(s.removed) && s.removed.some((x) => x.path === target)) { s.removed = s.removed.filter((x) => x.path !== target); mod = true; }',
        '      if (mod) fs.writeFileSync(p, JSON.stringify(s, null, 2) + "\\n", "utf8");',
        '    } catch {}',
        '  }',
        '}',
        'const cPath = path.join(".ai-ops", "company.json");',
        'if (target && fs.existsSync(cPath)) {',
        '  try {',
        '    const m = JSON.parse(fs.readFileSync(cPath, "utf8"));',
        '    if (m.file_versions) delete m.file_versions[target];',
        '    if (m.removed_files) delete m.removed_files[target];',
        '    m.purged_files = m.purged_files || {};',
        '    m.purged_files[target] = {',
        '      purged_at: process.env.FDE_PURGE_AT,',
        '      purged_by: process.env.FDE_PURGE_BY,',
        '      reason: process.env.FDE_PURGE_REASON || null,',
        '    };',
        '    fs.writeFileSync(cPath, JSON.stringify(m, null, 2) + "\\n", "utf8");',
        '  } catch {}',
        '}',
      ].join(' ');

      execFileSync(
        'git',
        ['filter-branch', '--force', '--tree-filter', `node -e '${treeFilterScript}'`, '--', '--all'],
        {
          cwd: companyDir,
          stdio: 'ignore',
          env: {
            ...process.env,
            FILTER_BRANCH_SQUELCH_WARNING: '1',
            FDE_PURGE_TARGET_PATH: normPath,
            FDE_PURGE_AT: purgedAt,
            FDE_PURGE_BY: effectiveCaller,
            FDE_PURGE_REASON: reason || '',
          },
        },
      );

      fs.rmSync(path.join(companyDir, '.git', 'refs', 'original'), { recursive: true, force: true });
      fs.rmSync(path.join(companyDir, '.git', 'logs'), { recursive: true, force: true });
      execFileSync('git', ['reflog', 'expire', '--expire=now', '--all'], { cwd: companyDir, stdio: 'ignore' });
      execFileSync('git', ['gc', '--prune=now', '--quiet'], { cwd: companyDir, stdio: 'ignore' });

      const commitsAfter = execFileSync('git', ['rev-list', '--all'], {
        cwd: companyDir,
        encoding: 'utf8',
      })
        .trim()
        .split('\n')
        .filter(Boolean);

      rewrittenCommits = commitsAfter.filter((sha) => !commitsBefore.includes(sha)).length;
      gitHistoryRewritten = true;
    }

    return {
      ok: true,
      company_id,
      purged_path: normPath,
      owner: workspaceOwner,
      caller: effectiveCaller,
      existed_in_working_tree: existedInWorkingTree,
      snapshots_scrubbed: snapshotsScrubbed,
      git_history_rewritten: gitHistoryRewritten,
      rewritten_commits: rewrittenCommits,
      force_push_required: gitHistoryRewritten,
      warning:
        'WARNING: Git history was rewritten to remove the purged document from all commits. Commit hashes have changed and a force-push (git push --force) is required if this repository has a remote.',
    };
  }

  getContext({ company_id, paths = [], targets = [] }) {
    const companyDir = this.getCompanyDir(company_id);
    const meta = this.readCompanyMeta(companyDir);
    const allFiles = this.walkLibraryFiles(companyDir);

    const docsByPath = new Map();
    const pathById = new Map();

    for (const relPath of allFiles) {
      const content = fs.readFileSync(path.join(companyDir, relPath), 'utf8');
      const parsed = relPath.endsWith('.md') ? parseYamlFrontmatter(content) : { data: {}, body: content };
      const aiOps = parsed.data?.ai_ops || {};
      const headings = relPath.endsWith('.md') ? extractHeadings(content) : [];
      const links = relPath.endsWith('.md') ? extractMarkdownLinks(content) : [];

      const resolvedLinks = [];
      for (const link of links) {
        const [filePart, hashPart] = link.rawTarget.split('#');
        const targetRel = filePart
          ? path.posix.normalize(path.posix.join(path.posix.dirname(relPath), filePart)).replace(/^\/+/, '')
          : relPath;
        resolvedLinks.push({
          label: link.label,
          target_path: targetRel,
          anchor: hashPart || null,
          quote: link.trailingQuote || null,
          line: link.line,
        });
      }

      const yamlRefs = this.extractYamlRelationships(parsed.data);

      const details = {
        path: relPath,
        id: aiOps.id || null,
        type: aiOps.type || this.inferTypeFromPath(relPath),
        title: headings.find((h) => h.level === 1)?.text || path.basename(relPath),
        version: meta.file_versions?.[relPath]?.version || 'v1',
        frontmatter: parsed.data,
        headings,
        outgoing_links: resolvedLinks,
        yaml_references: yamlRefs,
        incoming_links: [],
        incoming_yaml_references: [],
      };
      docsByPath.set(relPath, details);
      if (details.id) pathById.set(details.id, relPath);
    }

    for (const [srcPath, details] of docsByPath.entries()) {
      for (const link of details.outgoing_links) {
        const targetDoc = docsByPath.get(link.target_path);
        if (targetDoc && link.target_path !== srcPath) {
          targetDoc.incoming_links.push({
            from_path: srcPath,
            from_id: details.id,
            label: link.label,
            anchor: link.anchor,
            line: link.line,
          });
        }
      }
      for (const refId of details.yaml_references) {
        const targetPath = pathById.get(refId);
        if (targetPath && docsByPath.has(targetPath) && targetPath !== srcPath) {
          docsByPath.get(targetPath).incoming_yaml_references.push({
            from_path: srcPath,
            from_id: details.id,
            reference_id: refId,
          });
        }
      }
    }

    const requestedList = [...(Array.isArray(paths) ? paths : []), ...(Array.isArray(targets) ? targets : [])];
    const targetPaths = new Set();
    for (const item of requestedList) {
      const norm = String(item || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (docsByPath.has(norm)) {
        targetPaths.add(norm);
      } else if (pathById.has(norm)) {
        targetPaths.add(pathById.get(norm));
      }
    }

    if (targetPaths.size === 0 && docsByPath.has('profile.md')) {
      targetPaths.add('profile.md');
    }

    const targetContexts = [];
    const neighborPaths = new Set();

    for (const tp of targetPaths) {
      const details = docsByPath.get(tp);
      if (!details) continue;
      for (const l of details.outgoing_links) neighborPaths.add(l.target_path);
      for (const l of details.incoming_links) neighborPaths.add(l.from_path);
      for (const refId of details.yaml_references) {
        if (pathById.has(refId)) neighborPaths.add(pathById.get(refId));
      }
      for (const r of details.incoming_yaml_references) neighborPaths.add(r.from_path);
      targetContexts.push(details);
    }

    for (const tp of targetPaths) neighborPaths.delete(tp);

    const neighbors = [];
    for (const np of neighborPaths) {
      const nDetails = docsByPath.get(np);
      if (nDetails) {
        neighbors.push({
          path: nDetails.path,
          id: nDetails.id,
          type: nDetails.type,
          title: nDetails.title,
          version: nDetails.version,
        });
      }
    }

    const recordsRegistry = docsByPath.get('data-architecture.md')?.frontmatter?.records || [];

    return {
      company_id,
      targets: targetContexts,
      neighbors,
      canonical_records: recordsRegistry,
    };
  }

  extractYamlRelationships(yamlData) {
    const refs = new Set();
    const walk = (val) => {
      if (!val) return;
      if (typeof val === 'string') {
        if (/^(role|tool|workflow|family|record|decision|policy|roadmap|project|technical-scope|metric|evidence|research|journey|model|archetype|variant|capability|automation-pattern|case):[A-Za-z0-9_.-]+$/.test(val.trim())) {
          refs.add(val.trim());
        }
      } else if (Array.isArray(val)) {
        for (const item of val) walk(item);
      } else if (typeof val === 'object') {
        for (const v of Object.values(val)) walk(v);
      }
    };
    walk(yamlData);
    return Array.from(refs);
  }

  getEngagementState({ company_id }) {
    const companyDir = this.getCompanyDir(company_id);
    const meta = this.readCompanyMeta(companyDir);
    const allFiles = this.walkLibraryFiles(companyDir);

    const docsMap = new Map();
    for (const relPath of allFiles) {
      docsMap.set(relPath, fs.readFileSync(path.join(companyDir, relPath), 'utf8'));
    }

    const categories = {
      core: [],
      roles: [],
      tools: [],
      workflows: [],
      workflow_families: [],
      journeys: [],
      decisions: [],
      policies: [],
      research: [],
      evidence: [],
      roadmaps: { draft: [], approved: [], active: [], completed: [], archive: [] },
      projects: { approved: [], active: [], paused: [], completed: [], archive: [] },
      scopes: { draft: [], approved: [], active: [], completed: [], archive: [] },
      metrics: [],
      agents: [],
      evals: [],
      meetings: [],
      uploads: [],
    };

    const allPendingFindings = [];
    for (const [relPath, content] of docsMap.entries()) {
      const { blocking, pending } = validateDocument({
        relPath,
        content,
        getDocumentContent: (target) => docsMap.get(target) ?? null,
      });
      allPendingFindings.push(...blocking, ...pending);

      const stub = relPath.endsWith('.md') ? isStubContent(content) : false;
      const entry = { path: relPath, version: meta.file_versions?.[relPath]?.version || 'v1', is_stub: stub };

      if (!relPath.includes('/')) {
        categories.core.push(entry);
      } else {
        const parts = relPath.split('/');
        const top = parts[0];
        const sub = parts[1];
        if (top === 'roadmaps' && categories.roadmaps[sub]) categories.roadmaps[sub].push(entry);
        else if (top === 'projects' && categories.projects[sub]) categories.projects[sub].push(entry);
        else if (top === 'scopes' && categories.scopes[sub]) categories.scopes[sub].push(entry);
        else if (top === 'workflow-families') categories.workflow_families.push(entry);
        else if (categories[top] && Array.isArray(categories[top])) categories[top].push(entry);
      }
    }

    const evidenceIndexContent = docsMap.get('evidence-index.md') || '';
    const waitingForIntake = [];
    for (const relPath of allFiles) {
      if (relPath.startsWith('meetings/') || relPath.startsWith('uploads/')) {
        if (!evidenceIndexContent.includes(relPath) && !evidenceIndexContent.includes(path.basename(relPath))) {
          waitingForIntake.push(relPath);
        }
      }
    }

    const openQuestionsContent = stripHtmlComments(docsMap.get('open-questions.md') || '');
    const openQuestions = openQuestionsContent
      .split(/\r?\n/)
      .filter((l) => /^\s*-\s+/.test(l))
      .map((l) => l.replace(/^\s*-\s+/, '').trim());

    let maturitySignal = null;
    if (docsMap.has('profile.md')) {
      const profClean = stripHtmlComments(docsMap.get('profile.md'));
      const matMatch = profClean.match(/-\s*Effective maturity:\s*(.+)/i);
      const constMatch = profClean.match(/-\s*Binding constraint:\s*(.+)/i);
      const goalMatch = profClean.match(/## Primary goal\s+([^\n#<]+)/i);
      maturitySignal = {
        effective_maturity: matMatch ? matMatch[1].trim() : 'unassessed',
        binding_constraint: constMatch ? constMatch[1].trim() : null,
        primary_goal: goalMatch ? goalMatch[1].trim() : null,
      };
    }

    const painsContent = stripHtmlComments(docsMap.get('pains-and-bottlenecks.md') || '');
    const painsRanked = /## Ranked\b/i.test(painsContent) && /\|\s*1\s*\|/.test(painsContent);

    const followUpsState = this.listFollowUps({ company_id, status: 'open' });
    const dueOrOverdueFollowUps = followUpsState.follow_ups.filter((f) => f.is_overdue || f.is_due_soon);

    const whatIsNext = this.computeWhatIsNext({
      dueOrOverdueFollowUps,
      hasProfile: docsMap.has('profile.md'),
      workflowsCount: categories.workflows.length,
      waitingForIntake,
      painsRanked,
      hasPainsDoc: docsMap.has('pains-and-bottlenecks.md'),
      roadmapsCount:
        categories.roadmaps.draft.length +
        categories.roadmaps.approved.length +
        categories.roadmaps.active.length,
      approvedProjectsCount: categories.projects.approved.length,
      activeProjectsCount: categories.projects.active.length,
      scopesCount:
        categories.scopes.draft.length +
        categories.scopes.approved.length +
        categories.scopes.active.length,
    });

    return {
      company_id,
      name: meta.name,
      role: meta.role,
      latest_batch_id: meta.latest_batch_id,
      updated_at: meta.updated_at,
      has_profile: docsMap.has('profile.md'),
      has_data_architecture: docsMap.has('data-architecture.md'),
      has_evidence_index: docsMap.has('evidence-index.md'),
      has_open_questions: docsMap.has('open-questions.md'),
      has_pains_register: docsMap.has('pains-and-bottlenecks.md'),
      pains_ranked: painsRanked,
      has_interview_plan: docsMap.has('interview-plan.md'),
      maturity_signal: maturitySignal,
      waiting_for_intake: waitingForIntake,
      open_questions_count: openQuestions.length,
      open_questions: openQuestions.slice(0, 15),
      due_follow_ups: dueOrOverdueFollowUps,
      pending_findings_count: allPendingFindings.length,
      pending_findings: allPendingFindings.slice(0, 50),
      categories,
      what_is_next: whatIsNext,
    };
  }

  computeWhatIsNext(state) {
    const steps = [];
    if (state.dueOrOverdueFollowUps.length > 0) {
      steps.push({
        priority: 1,
        stage: 'follow-ups-due',
        recommendation: `Address ${state.dueOrOverdueFollowUps.length} due/overdue follow-up(s): ${state.dueOrOverdueFollowUps.map((f) => f.title).join('; ')}.`,
      });
    }
    if (state.waitingForIntake.length > 0) {
      steps.push({
        priority: 1,
        stage: 'evidence-intake',
        recommendation: `Run evidence intake on ${state.waitingForIntake.length} saved source(s) waiting for intake: ${state.waitingForIntake.join(', ')}.`,
      });
    }
    if (!state.hasProfile) {
      steps.push({
        priority: 2,
        stage: 'company-profile',
        recommendation: 'Create the company profile (profile.md), stack research, and data architecture from initial company context or transcript.',
      });
    } else if (state.workflowsCount === 0) {
      steps.push({
        priority: 3,
        stage: 'map-workflows',
        recommendation: 'Map the core workflows (workflow-family-mapper -> workflow-sop -> workflow-tool-research -> workflow-automation) or prepare interview-plan.md.',
      });
    } else if (!state.painsRanked) {
      steps.push({
        priority: 5,
        stage: 'pain-prioritization',
        recommendation: 'Rank the pains register (pains-and-bottlenecks.md) around the single core-flow constraint.',
      });
    } else if (state.roadmapsCount === 0) {
      steps.push({
        priority: 6,
        stage: 'roadmap',
        recommendation: 'Draft a Roadmap toward the sponsor’s Primary goal from the ranked pains and current operating position.',
      });
    } else if (state.approvedProjectsCount === 0 && state.activeProjectsCount === 0) {
      steps.push({
        priority: 7,
        stage: 'project-materialization',
        recommendation: 'Materialize an approved Roadmap candidate into projects/approved/<slug>.md, then design its Future State, Value, and Rollout.',
      });
    } else if (state.scopesCount === 0) {
      steps.push({
        priority: 7,
        stage: 'technical-scope',
        recommendation: 'Write a builder-ready Technical Scope (scopes/draft/<slug>.md) and Eval Plan for the approved Project.',
      });
    } else {
      steps.push({
        priority: 8,
        stage: 'proof-check',
        recommendation: 'Run post-go-live Proof checks (3 and 6 months after go-live) and update metric Results.',
      });
    }
    return steps.slice(0, 3);
  }

  startDocumentUploads({ company_id, files = [] }) {
    const companyDir = this.getCompanyDir(company_id);
    if (!Array.isArray(files) || files.length === 0) {
      throw new Error('start_document_uploads requires a non-empty "files" array.');
    }
    if (files.length > 50) {
      throw new Error('start_document_uploads accepts at most 50 files per call.');
    }

    const docsToSave = [];
    const uploadedResults = [];

    for (const item of files) {
      const sourcePath = item.source_path ? path.resolve(item.source_path) : null;
      const fileName = item.filename || (sourcePath ? path.basename(sourcePath) : `upload-${Date.now()}.md`);
      const defaultFolder = item.kind === 'transcript' || item.kind === 'meeting' ? 'meetings' : 'uploads';
      const targetRelPath = (item.target_path || `${defaultFolder}/${fileName}`).replace(/\\/g, '/').replace(/^\/+/, '');

      let textContent = '';
      if (typeof item.content === 'string') {
        textContent = item.content;
      } else if (typeof item.base64_content === 'string') {
        textContent = Buffer.from(item.base64_content, 'base64').toString('utf8');
      } else if (sourcePath && fs.existsSync(sourcePath)) {
        textContent = fs.readFileSync(sourcePath, 'utf8');
      } else {
        throw new Error(`Upload item "${fileName}" must provide "source_path" (existing local file) or "content".`);
      }

      docsToSave.push({
        path: targetRelPath,
        content: textContent,
      });
      uploadedResults.push({
        path: targetRelPath,
        filename: fileName,
        size: Buffer.byteLength(textContent, 'utf8'),
        status: 'saved_waiting_for_intake',
      });
    }

    const saveRes = this.saveDocuments({
      company_id,
      documents: docsToSave,
      summary: `Upload ${docsToSave.length} source document(s) for intake`,
    });

    return {
      ok: saveRes.ok,
      company_id,
      batch_id: saveRes.batch_id,
      uploaded: uploadedResults,
      waiting_for_intake: uploadedResults.map((u) => u.path),
      instructions:
        'Files have been ingested directly into the local company library. Run the Evidence Intake chain (`prompts/evidence-intake.md`) on each uploaded path.',
    };
  }

  listFollowUps({ company_id, status = 'open', kind = null, about = null }) {
    const companyDir = this.getCompanyDir(company_id);
    const followUpsPath = path.join(companyDir, '.ai-ops', 'follow-ups.json');
    if (!fs.existsSync(followUpsPath)) {
      return { company_id, count: 0, follow_ups: [] };
    }
    const raw = JSON.parse(fs.readFileSync(followUpsPath, 'utf8'));
    const now = new Date();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    const list = (raw.follow_ups || [])
      .map((f) => {
        let isOverdue = false;
        let isDueSoon = false;
        if (f.status === 'open' && f.due_date && /^\d{4}-\d{2}-\d{2}/.test(f.due_date)) {
          const due = new Date(f.due_date);
          if (!Number.isNaN(due.getTime())) {
            if (due < now) isOverdue = true;
            else if (due.getTime() - now.getTime() <= sevenDaysMs) isDueSoon = true;
          }
        }
        return {
          ...f,
          is_overdue: isOverdue,
          is_due_soon: isDueSoon,
        };
      })
      .filter((f) => {
        if (status && status !== 'all' && f.status !== status) return false;
        if (kind && f.kind !== kind) return false;
        if (about && f.about !== about) return false;
        return true;
      });

    return {
      company_id,
      count: list.length,
      follow_ups: list,
    };
  }

  saveFollowUps({ company_id, follow_ups = [] }) {
    const companyDir = this.getCompanyDir(company_id);
    const followUpsPath = path.join(companyDir, '.ai-ops', 'follow-ups.json');
    const existing = fs.existsSync(followUpsPath)
      ? JSON.parse(fs.readFileSync(followUpsPath, 'utf8'))
      : { follow_ups: [] };

    const list = existing.follow_ups || [];
    const now = new Date().toISOString();
    const saved = [];

    for (const item of follow_ups) {
      if (item.delete || item.status === 'deleted') {
        throw new Error('Follow-ups are never deleted. Close a follow-up as "completed" (with result_location) or "skipped" (with skip_reason).');
      }
      const id = item.id || `fu-${slugifyId(item.kind || 'check')}-${slugifyId(item.title || item.about || String(list.length + 1))}`;
      const idx = list.findIndex((x) => x.id === id);
      const record = {
        id,
        kind: item.kind || (idx >= 0 ? list[idx].kind : 'proof-check'),
        about: item.about || (idx >= 0 ? list[idx].about : null),
        title: item.title || (idx >= 0 ? list[idx].title : 'Follow-up'),
        due_date: item.due_date !== undefined ? item.due_date : idx >= 0 ? list[idx].due_date : null,
        trigger: item.trigger !== undefined ? item.trigger : idx >= 0 ? list[idx].trigger : null,
        owner: item.owner !== undefined ? item.owner : idx >= 0 ? list[idx].owner : 'unresolved',
        what_to_do: item.what_to_do !== undefined ? item.what_to_do : idx >= 0 ? list[idx].what_to_do : '',
        status: item.status || (idx >= 0 ? list[idx].status : 'open'),
        resolution: item.resolution || item.result_location || item.skip_reason || (idx >= 0 ? list[idx].resolution : null),
        created_at: idx >= 0 ? list[idx].created_at : now,
        updated_at: now,
      };
      if (idx >= 0) {
        list[idx] = record;
      } else {
        list.push(record);
      }
      saved.push(record);
    }

    fs.writeFileSync(followUpsPath, JSON.stringify({ follow_ups: list }, null, 2) + '\n', 'utf8');
    return {
      ok: true,
      company_id,
      saved_count: saved.length,
      saved,
    };
  }

  lintLibrary({ company_id }) {
    const companyDir = this.getCompanyDir(company_id);
    const allFiles = this.walkLibraryFiles(companyDir);
    const docsMap = new Map();
    for (const relPath of allFiles) {
      docsMap.set(relPath, fs.readFileSync(path.join(companyDir, relPath), 'utf8'));
    }

    const results = [];
    let totalBlocking = 0;
    let totalPending = 0;

    for (const [relPath, content] of docsMap.entries()) {
      const { blocking, pending } = validateDocument({
        relPath,
        content,
        getDocumentContent: (target) => docsMap.get(target) ?? null,
      });
      totalBlocking += blocking.length;
      totalPending += pending.length;
      results.push({
        path: relPath,
        is_stub: relPath.endsWith('.md') ? isStubContent(content) : false,
        ok: blocking.length === 0 && pending.length === 0,
        blocking,
        pending,
      });
    }

    return {
      company_id,
      ok: totalBlocking === 0 && totalPending === 0,
      document_count: allFiles.length,
      blocking_count: totalBlocking,
      pending_count: totalPending,
      files: results,
    };
  }

  listSpecialists() {
    return {
      count: SPECIALIST_CATALOG.length,
      skill_root: CONSULT_SKILL_ROOT,
      specialists: SPECIALIST_CATALOG,
    };
  }

  getSpecialistPrompt({ specialist_id, variables = {}, include_templates = true }) {
    const spec = SPECIALIST_CATALOG.find((s) => s.id === specialist_id || s.prompt === `prompts/${specialist_id}.md`);
    if (!spec) {
      throw new Error(`Unknown specialist_id "${specialist_id}". Call list_specialists to see all ${SPECIALIST_CATALOG.length} available specialists.`);
    }
    const promptPath = path.resolve(CONSULT_SKILL_ROOT, spec.prompt);
    let promptText = fs.readFileSync(promptPath, 'utf8');

    const varsWithDefaults = {
      skill_root: CONSULT_SKILL_ROOT,
      boundary_reference: path.join(REFERENCES_DIR, 'record-workflow-boundaries.md'),
      fidelity_reference: path.join(REFERENCES_DIR, 'governance-evidence-fidelity.md'),
      evidence_reference: path.join(REFERENCES_DIR, 'evidence-kinds.md'),
      intake_reference: path.join(REFERENCES_DIR, 'evidence-intake.md'),
      rollout_reference: path.join(REFERENCES_DIR, 'rollout-adoption.md'),
      ...variables,
    };

    for (const [k, v] of Object.entries(varsWithDefaults)) {
      const valStr = typeof v === 'string' ? v : JSON.stringify(v, null, 2);
      promptText = promptText.replaceAll(`{{${k}}}`, valStr);
    }

    const templatesLoaded = {};
    if (include_templates) {
      for (const tplRel of spec.templates) {
        const tplPath = path.resolve(CONSULT_SKILL_ROOT, tplRel);
        if (fs.existsSync(tplPath)) {
          templatesLoaded[tplRel] = fs.readFileSync(tplPath, 'utf8');
        }
      }
    }

    const subagentPreamble =
      'Your prompt and this packet are complete. Do not load any FDE App skill or read its SKILL.md. Call the FDE App tools directly by name, and never print the list of all tools.';

    return {
      specialist_id: spec.id,
      description: spec.description,
      write_boundary: spec.writeBoundary,
      subagent_preamble: subagentPreamble,
      rendered_prompt: `${subagentPreamble}\n\n${promptText}`,
      templates: templatesLoaded,
    };
  }

  runDoiMath({ calculation, inputs = {} }) {
    if (calculation === 'maturity') {
      const responses = inputs.responses || {};
      const yesCount = Object.values(responses).filter((v) => v === true || String(v).toLowerCase() === 'yes').length;
      let rawLevel = 1;
      if (yesCount >= 26) rawLevel = 5;
      else if (yesCount >= 20) rawLevel = 4;
      else if (yesCount >= 13) rawLevel = 3;
      else if (yesCount >= 7) rawLevel = 2;

      const failedGates = [];
      if (responses.panel2_item0 === false || responses.panel2_item4 === false) {
        failedGates.push('Level 1 Hard Cap Gate (panel2_item0 / panel2_item4: core processes undocumented or no central storage)');
      }
      if (responses.panel3_item0 === false || responses.panel3_item3 === false || responses.panel3_item5 === false) {
        failedGates.push('Level 2 Hard Cap Gate (panel3_item0 / panel3_item3 / panel3_item5: data not cleaned or no single source of truth)');
      }
      if (responses.panel1_item0 === false || responses.panel1_item2 === false) {
        failedGates.push('Level 3 Hard Cap Gate (panel1_item0 / panel1_item2: no designated process owners or training plan)');
      }

      let cappedLevel = rawLevel;
      if (failedGates.some((g) => g.startsWith('Level 1'))) cappedLevel = Math.min(cappedLevel, 1);
      else if (failedGates.some((g) => g.startsWith('Level 2'))) cappedLevel = Math.min(cappedLevel, 2);
      else if (failedGates.some((g) => g.startsWith('Level 3'))) cappedLevel = Math.min(cappedLevel, 3);

      return {
        calculation: 'maturity',
        yes_count: yesCount,
        raw_level: rawLevel,
        effective_level: cappedLevel,
        failed_gates: failedGates,
      };
    }

    if (calculation === 'friction') {
      const tasks = Array.isArray(inputs.tasks) ? inputs.tasks : [];
      const weeklyHoursTotal = Number(inputs.weekly_role_hours) || 40;
      const freqWeights = { daily: 1.5, weekly: 1.0, monthly: 0.6, quarterly: 0.3, ad_hoc: 0.8 };

      const scoredTasks = tasks.map((t) => {
        const consistency = Number(t.consistency) || 1;
        const clarity = Number(t.clarity) || 1;
        const capacity = Number(t.capacity) || 1;
        const rawScore = consistency + clarity + capacity;
        const weight = freqWeights[String(t.frequency || 'weekly').toLowerCase()] || 1.0;
        const weightedImpact = Number((rawScore * weight).toFixed(2));
        const hoursPerWeek = Number(t.hours_per_week) || 0;
        const frictionHours = Number((hoursPerWeek * (rawScore / 15)).toFixed(2));
        return {
          name: t.name,
          consistency,
          clarity,
          capacity,
          raw_score: rawScore,
          frequency: t.frequency || 'weekly',
          weighted_impact: weightedImpact,
          hours_per_week: hoursPerWeek,
          friction_hours: frictionHours,
          severity: rawScore >= 10 ? 'high' : rawScore >= 6 ? 'moderate' : 'low',
        };
      });

      scoredTasks.sort((a, b) => b.weighted_impact - a.weighted_impact);
      const totalFrictionHours = scoredTasks.reduce((acc, t) => acc + t.friction_hours, 0);
      const frictionTaxPct = Number(((totalFrictionHours / weeklyHoursTotal) * 100).toFixed(1));

      return {
        calculation: 'friction',
        weekly_role_hours: weeklyHoursTotal,
        total_friction_hours: Number(totalFrictionHours.toFixed(2)),
        friction_tax_percent: frictionTaxPct,
        tasks: scoredTasks,
      };
    }

    if (calculation === 'ice') {
      const items = Array.isArray(inputs.items) ? inputs.items : [];
      const ranked = items.map((item) => {
        const impact = Math.min(5, Math.max(1, Number(item.impact) || 1));
        const confidence = Math.min(5, Math.max(1, Number(item.confidence) || 1));
        const ease = Math.min(5, Math.max(1, Number(item.ease) || 1));
        const score = impact * confidence * ease;
        const flags = [];
        if (ease >= 4 && impact >= 3) flags.push('quick win');
        if (item.foundation) flags.push('foundation');
        return {
          ...item,
          impact,
          confidence,
          ease,
          score,
          flags,
        };
      });
      ranked.sort((a, b) => b.score - a.score);
      return {
        calculation: 'ice',
        items: ranked,
      };
    }

    throw new Error(`Unsupported calculation "${calculation}". Use "maturity", "friction", or "ice".`);
  }

  exportLibrary({ company_id, target_dir }) {
    const companyDir = this.getCompanyDir(company_id);
    const outDir = path.resolve(target_dir || path.join(this.dataDir, `${company_id}-export`));
    fs.cpSync(companyDir, outDir, { recursive: true });
    return {
      ok: true,
      company_id,
      source_dir: companyDir,
      exported_to: outDir,
      navigator_command: `ROOT="${outDir}" node "${path.join(FDE_ROOT, 'navigator', 'server.mjs')}" --port 4173`,
    };
  }
}
