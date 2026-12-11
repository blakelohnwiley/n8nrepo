import fs from 'node:fs';
import path from 'node:path';

const PROJECT_AFFECTED_ALLOWED = new Set(['roles', 'workflows', 'workflow_families', 'journeys']);
const PROJECT_AFFECTED_FORBIDDEN = new Set(['tools', 'records', 'policies']);

const SCOPE_AFFECTED_ALLOWED = new Set(['tools', 'records', 'policies']);
const SCOPE_AFFECTED_FORBIDDEN = new Set(['roles', 'workflows', 'workflow_families', 'journeys']);

const LIFECYCLE_FOLDER_TYPES = {
  roadmap: { prefix: 'roadmaps/', allowedFolders: ['draft', 'approved', 'active', 'completed', 'archive'] },
  project: { prefix: 'projects/', allowedFolders: ['approved', 'active', 'paused', 'completed', 'archive'] },
  'technical-scope': { prefix: 'scopes/', allowedFolders: ['draft', 'approved', 'active', 'completed', 'archive'] },
};

const FORBIDDEN_LICENSE_PATTERNS = [
  /FDE App License\.\s*See LICENSE/i,
  /licensed to\s+[A-Za-z0-9_.+-]+@/i,
];

export function stripHtmlComments(md) {
  return String(md || '').replace(/<!--[\s\S]*?-->/g, '');
}

export function slugifyHeading(text) {
  return String(text || '')
    .trim()
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

export function extractHeadings(md) {
  const clean = stripHtmlComments(md);
  const headings = [];
  for (const line of clean.split(/\r?\n/)) {
    const m = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (m) {
      headings.push({
        level: m[1].length,
        text: m[2].trim(),
        anchor: slugifyHeading(m[2]),
      });
    }
  }
  return headings;
}

export function parseYamlFrontmatter(md) {
  const text = String(md || '');
  if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) {
    return { hasFrontmatter: false, rawYaml: '', data: {}, body: text };
  }
  const endMatch = text.slice(4).match(/\r?\n---\r?\n/);
  if (!endMatch) {
    return { hasFrontmatter: false, rawYaml: '', data: {}, body: text, parseError: 'Unclosed YAML frontmatter fence' };
  }
  const rawYaml = text.slice(4, 4 + endMatch.index);
  const body = text.slice(4 + endMatch.index + endMatch[0].length);
  const data = parseSimpleYaml(rawYaml);
  return { hasFrontmatter: true, rawYaml, data, body };
}

export function parseSimpleYaml(yamlStr) {
  const result = {};
  const lines = String(yamlStr || '').split(/\r?\n/);
  const stack = [{ indent: -1, obj: result, key: null }];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = rawLine.match(/^(\s*)/)[1].length;
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];

    if (trimmed.startsWith('- ')) {
      const itemContent = trimmed.slice(2).trim();
      if (!Array.isArray(parent.targetArray)) {
        if (parent.key && parent.obj && !Array.isArray(parent.obj[parent.key])) {
          parent.obj[parent.key] = [];
        }
        parent.targetArray = parent.key ? parent.obj[parent.key] : null;
      }
      if (Array.isArray(parent.targetArray)) {
        const kvMatch = itemContent.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if (kvMatch) {
          const itemObj = { [kvMatch[1]]: parseScalarValue(kvMatch[2]) };
          parent.targetArray.push(itemObj);
          stack.push({ indent, obj: itemObj, key: kvMatch[1] });
        } else {
          parent.targetArray.push(parseScalarValue(itemContent));
        }
      }
      continue;
    }

    const kvMatch = trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kvMatch) {
      const key = kvMatch[1];
      const valStr = kvMatch[2].trim();
      const targetObj = parent.obj;
      if (!targetObj || typeof targetObj !== 'object' || Array.isArray(targetObj)) continue;

      if (valStr === '') {
        let nextNonEmpty = '';
        for (let j = i + 1; j < lines.length; j++) {
          const t = lines[j].trim();
          if (t && !t.startsWith('#')) {
            nextNonEmpty = t;
            break;
          }
        }
        if (nextNonEmpty.startsWith('- ')) {
          targetObj[key] = [];
          stack.push({ indent, obj: targetObj, key, targetArray: targetObj[key] });
        } else {
          targetObj[key] = {};
          stack.push({ indent, obj: targetObj[key], key });
        }
      } else {
        targetObj[key] = parseScalarValue(valStr);
      }
    }
  }
  return result;
}

function parseScalarValue(val) {
  const s = String(val || '').trim();
  if (s === '[]') return [];
  if (s === '{}') return {};
  if (s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

const TEMPLATE_EXPECTATIONS = {
  'profile.md': {
    requiredH2: [
      'What we do',
      'Org shape',
      'Stack',
      'Key records',
      'Workflows',
      'Primary goal',
      'Top pains',
      'Recent timeline',
      'Operating signal',
      'Pointer',
    ],
    requiredFields: ['Website', 'Industry', 'Size', 'Lifecycle', 'Geography', 'Last updated'],
  },
  'data-architecture.md': {
    requiredH2: ['Architecture', 'Sources of truth', 'Manual bridges', 'Fragmentation points'],
    requiredFields: ['Last updated'],
  },
  'pains-and-bottlenecks.md': {
    requiredH2: [],
    requiredFields: ['Last updated'],
  },
  'open-questions.md': {
    requiredH2: [],
    requiredFields: ['Last updated'],
  },
  'glossary.md': {
    requiredH2: [],
    requiredFields: ['Last updated'],
  },
  'evidence-index.md': {
    requiredH2: ['Sources', 'By process', 'Requested'],
    requiredFields: ['Last updated'],
  },
  'interview-plan.md': {
    requiredH2: ['Plan', 'Coverage', 'Guides'],
    requiredFields: ['Status', 'Interviews run by', 'Last prepared'],
  },
  'roles/': {
    requiredH2: ['Objectives + Metrics', 'Role Responsibilities', 'KOODAR Breakdown'],
    requiredH3: ['K — Know', 'O — Observe', 'O — Orient', 'D — Decide', 'A — Act', 'R — Review'],
    requiredFields: ['Department', 'Reports to', 'Last updated'],
  },
  'tools/': {
    requiredH2: ['Purpose', 'Records in this tool', 'Integrations'],
    requiredFields: ['Website', 'API docs', 'Plan / tier', 'Cloud or local', 'Last updated'],
  },
  'workflows/': {
    requiredH2: ['Jobs-to-be-done', 'SOP', 'Automation / Agent Potential'],
    requiredFields: ['Primary record', 'Accountable owner', 'Last updated'],
  },
  'workflow-families/': {
    requiredH2: [
      'Outcome',
      'Member workflows',
      'Coordination workflow',
      'Handoffs',
      'Cross-workflow automation candidates',
      'Open questions',
    ],
    requiredFields: ['Requested capability', 'Last updated'],
  },
  'journeys/': {
    requiredH2: ['Audience and outcome', 'Stages', 'Cross-stage findings and open questions'],
    requiredFields: [],
  },
  'decisions/': {
    requiredH2: ['Decision', 'Context', 'Rationale'],
    requiredFields: [],
  },
  'policies/': {
    requiredH2: ['Rule', 'Applicability and conditions', 'Rationale and evidence', 'Review'],
    requiredFields: [],
  },
  'research/': {
    requiredH2: ['Findings', 'Sources', 'Freshness and conflicts'],
    requiredFields: [],
  },
  'evidence/': {
    requiredH2: ['Source', 'Contents', 'Integrity notes'],
    requiredFields: [],
  },
  'roadmaps/': {
    requiredH2: [
      'Purpose and goal',
      'Current position and assessment',
      'Target operating condition',
      'Proposed Project path',
      'Roadmap acceptance signals',
      'Alternatives and open questions',
    ],
    requiredFields: [],
  },
  'projects/': {
    requiredH2: ['Project brief', 'Done when', 'Stakeholders', 'Scoping notes'],
    requiredFields: [],
  },
  'scopes/': {
    requiredH2: [
      'Build brief',
      'Technical specification',
      'Delivery and rollback',
      'Acceptance criteria',
      'Risks and open questions',
    ],
    requiredFields: [],
  },
  'metrics/': {
    requiredH2: ['Definition', 'Observation method', 'Interpretation', 'Decisions and open questions'],
    requiredFields: [],
  },
  'evals/': {
    requiredH2: ['Labeling guide', 'Tuning cases', 'Acceptance cases'],
    requiredFields: ['Scope', 'Labeled by'],
  },
};

export function getTemplateSpecForPath(relPath) {
  const norm = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (TEMPLATE_EXPECTATIONS[norm]) return TEMPLATE_EXPECTATIONS[norm];
  for (const [key, spec] of Object.entries(TEMPLATE_EXPECTATIONS)) {
    if (key.endsWith('/') && norm.startsWith(key) && norm.endsWith('.md')) {
      return spec;
    }
  }
  return null;
}

export function isStubContent(content) {
  const clean = stripHtmlComments(content);
  if (/\*\*Status:\*\*\s*_?Stub\b/i.test(clean)) return true;
  if (/status:\s*stub\b/i.test(clean)) return true;
  const { body } = parseYamlFrontmatter(clean);
  const nonEmptyLines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  return nonEmptyLines.length <= 3;
}

export function extractMarkdownLinks(content) {
  const clean = stripHtmlComments(content);
  const links = [];
  const lines = clean.split(/\r?\n/);
  const linkRegex = /\[([^\]]+)\]\(([^)\s]+)\)(?:\s*"([^"]+)")?/g;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    let match;
    linkRegex.lastIndex = 0;
    while ((match = linkRegex.exec(line)) !== null) {
      const label = match[1];
      const rawTarget = match[2];
      const trailingQuote = match[3] || null;
      if (/^(https?:|mailto:|tel:|data:)/i.test(rawTarget)) continue;
      links.push({
        label,
        rawTarget,
        trailingQuote,
        line: idx + 1,
      });
    }
  }
  return links;
}

export function validateDocument({ relPath, content, getDocumentContent }) {
  const blocking = [];
  const pending = [];
  const normPath = relPath.replace(/\\/g, '/').replace(/^\/+/, '');

  if (normPath === '.ai-ops/repository.yaml') {
    blocking.push({
      code: 'repository_yaml_protected',
      path: normPath,
      message: '.ai-ops/repository.yaml is owned by the server and cannot be modified by save_documents.',
    });
    return { blocking, pending };
  }

  for (const pattern of FORBIDDEN_LICENSE_PATTERNS) {
    if (pattern.test(content)) {
      blocking.push({
        code: 'forbidden_method_license_text',
        path: normPath,
        message: 'Library documents must never copy FDE App method license text or "licensed to" lines.',
      });
    }
  }

  if (!normPath.endsWith('.md')) {
    return { blocking, pending };
  }

  const parsed = parseYamlFrontmatter(content);
  if (parsed.parseError) {
    blocking.push({
      code: 'yaml_frontmatter_unclosed',
      path: normPath,
      message: parsed.parseError,
    });
    return { blocking, pending };
  }

  const yamlData = parsed.data || {};
  const aiOps = yamlData.ai_ops || {};
  const artifactType = aiOps.type || null;

  if (artifactType && LIFECYCLE_FOLDER_TYPES[artifactType]) {
    const rule = LIFECYCLE_FOLDER_TYPES[artifactType];
    if (normPath.startsWith(rule.prefix)) {
      const parts = normPath.slice(rule.prefix.length).split('/');
      if (parts.length < 2 || !rule.allowedFolders.includes(parts[0])) {
        blocking.push({
          code: 'invalid_lifecycle_folder',
          path: normPath,
          message: `${artifactType} at ${normPath} must reside inside one of: ${rule.allowedFolders.map((f) => `${rule.prefix}${f}/`).join(', ')}.`,
        });
      }
    }
    const blockKey = artifactType === 'technical-scope' ? 'technical_scope' : artifactType;
    const typeBlock = yamlData[blockKey] || {};
    if (
      Object.prototype.hasOwnProperty.call(typeBlock, 'status') ||
      Object.prototype.hasOwnProperty.call(aiOps, 'status') ||
      Object.prototype.hasOwnProperty.call(yamlData, 'status')
    ) {
      blocking.push({
        code: 'lifecycle_status_in_yaml',
        path: normPath,
        message: `Folder location owns ${artifactType} lifecycle. Do not add a status field to YAML frontmatter.`,
      });
    }
  }

  if (artifactType === 'project' && yamlData.project) {
    const proj = yamlData.project;
    if (proj.affected && typeof proj.affected === 'object') {
      for (const k of Object.keys(proj.affected)) {
        if (PROJECT_AFFECTED_FORBIDDEN.has(k)) {
          blocking.push({
            code: 'project_build_surface_forbidden',
            path: normPath,
            message: `Project YAML project.affected.${k} is forbidden. Tools, records, and enforced policies belong exclusively to Technical Scopes.`,
          });
        } else if (!PROJECT_AFFECTED_ALLOWED.has(k)) {
          pending.push({
            code: 'project_unknown_affected_key',
            path: normPath,
            message: `Unexpected key '${k}' in project.affected (expected roles, workflows, workflow_families, journeys).`,
          });
        }
      }
    }
    if (proj.roadmap === null) {
      const decs = Array.isArray(proj.decisions) ? proj.decisions : [];
      if (decs.length === 0) {
        blocking.push({
          code: 'project_null_roadmap_requires_decision',
          path: normPath,
          message: 'A Project with roadmap: null must link its commissioning Decision in project.decisions.',
        });
      }
    }
  }

  if (artifactType === 'technical-scope' && yamlData.technical_scope) {
    const scope = yamlData.technical_scope;
    if (scope.affected && typeof scope.affected === 'object') {
      for (const k of Object.keys(scope.affected)) {
        if (SCOPE_AFFECTED_FORBIDDEN.has(k)) {
          blocking.push({
            code: 'scope_business_surface_forbidden',
            path: normPath,
            message: `Technical Scope YAML technical_scope.affected.${k} is forbidden. Roles, workflows, workflow_families, and journeys live exclusively on the parent Project.`,
          });
        } else if (!SCOPE_AFFECTED_ALLOWED.has(k)) {
          pending.push({
            code: 'scope_unknown_affected_key',
            path: normPath,
            message: `Unexpected key '${k}' in technical_scope.affected (expected tools, records, policies).`,
          });
        }
      }
    }
  }

  if (normPath === 'open-questions.md') {
    const clean = stripHtmlComments(parsed.body);
    if (/^#{2,3}\s+(Answered|Archive|Resolved|Closed)\b/im.test(clean)) {
      pending.push({
        code: 'open_questions_hygiene_section',
        path: normPath,
        message: 'open-questions.md must be a flat active worklist with no Answered or Archive section.',
      });
    }
    const bullets = clean.split(/\r?\n/).filter((l) => /^\s*-\s+/.test(l));
    for (const b of bullets) {
      if (!/\bblocks\b/i.test(b) || !/\banswer lands in\b/i.test(b)) {
        pending.push({
          code: 'open_questions_hygiene_format',
          path: normPath,
          message: `Open question entry must state what it blocks and where the answer lands: "${b.slice(0, 80)}"`,
        });
      }
    }
  }

  const spec = getTemplateSpecForPath(normPath);
  if (spec && !isStubContent(content)) {
    const clean = stripHtmlComments(content);
    const headings = extractHeadings(clean);
    const h2Set = new Set(headings.filter((h) => h.level === 2).map((h) => h.text.toLowerCase()));
    const h3Set = new Set(headings.filter((h) => h.level === 3).map((h) => h.text.toLowerCase()));

    for (const reqH2 of spec.requiredH2 || []) {
      if (!h2Set.has(reqH2.toLowerCase())) {
        pending.push({
          code: 'missing_template_section',
          path: normPath,
          section: `## ${reqH2}`,
          message: `Missing required template section "## ${reqH2}" in ${normPath}.`,
        });
      }
    }
    for (const reqH3 of spec.requiredH3 || []) {
      if (!h3Set.has(reqH3.toLowerCase())) {
        pending.push({
          code: 'missing_template_subsection',
          path: normPath,
          section: `### ${reqH3}`,
          message: `Missing required template subsection "### ${reqH3}" in ${normPath}.`,
        });
      }
    }
    for (const field of spec.requiredFields || []) {
      const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const fieldRe = new RegExp(`\\*\\*${escaped}:\\*\\*\\s*\\S+`, 'i');
      if (!fieldRe.test(clean)) {
        pending.push({
          code: 'missing_template_field',
          path: normPath,
          field,
          message: `Missing or empty header field "**${field}:**" in ${normPath}.`,
        });
      }
    }
  }

  const links = extractMarkdownLinks(content);
  for (const link of links) {
    const [rawFilePart, rawHashPart] = link.rawTarget.split('#');
    const targetRelPath = rawFilePart
      ? path.posix.normalize(path.posix.join(path.posix.dirname(normPath), rawFilePart)).replace(/^\/+/, '')
      : normPath;

    const targetContent = getDocumentContent ? getDocumentContent(targetRelPath) : null;
    if (targetContent === null || targetContent === undefined) {
      pending.push({
        code: 'unresolved_link_target',
        path: normPath,
        line: link.line,
        target: targetRelPath,
        message: `Link [${link.label}](${link.rawTarget}) points to missing document "${targetRelPath}".`,
      });
      continue;
    }

    if (rawHashPart) {
      const lineRangeMatch = rawHashPart.match(/^L(\d+)(?:-L?(\d+))?$/i);
      if (lineRangeMatch) {
        const startLine = Number(lineRangeMatch[1]);
        const endLine = lineRangeMatch[2] ? Number(lineRangeMatch[2]) : startLine;
        const targetLines = String(targetContent).split(/\r?\n/);
        if (startLine < 1 || endLine < startLine || endLine > targetLines.length) {
          pending.push({
            code: 'invalid_citation_line_range',
            path: normPath,
            line: link.line,
            target: `${targetRelPath}#${rawHashPart}`,
            message: `Line range #${rawHashPart} out of bounds for ${targetRelPath} (${targetLines.length} lines).`,
          });
        } else if (link.trailingQuote) {
          const sliceText = targetLines
            .slice(startLine - 1, endLine)
            .join(' ')
            .toLowerCase()
            .replace(/\s+/g, ' ');
          const normQuote = link.trailingQuote
            .toLowerCase()
            .replace(/^\.\.\.|\.\.\.$/g, '')
            .trim()
            .replace(/\s+/g, ' ');
          if (normQuote.length >= 6 && !sliceText.includes(normQuote)) {
            pending.push({
              code: 'citation_quote_mismatch',
              path: normPath,
              line: link.line,
              target: `${targetRelPath}#${rawHashPart}`,
              message: `Quoted excerpt "${link.trailingQuote}" was not found on lines ${startLine}-${endLine} of ${targetRelPath}.`,
            });
          }
        }
      } else {
        const targetHeadings = extractHeadings(targetContent);
        const targetAnchors = new Set(targetHeadings.map((h) => h.anchor));
        const wantedAnchor = rawHashPart.toLowerCase();
        if (!targetAnchors.has(wantedAnchor)) {
          pending.push({
            code: 'unresolved_heading_anchor',
            path: normPath,
            line: link.line,
            target: `${targetRelPath}#${rawHashPart}`,
            message: `Heading anchor "#${rawHashPart}" not found in ${targetRelPath}.`,
          });
        }
      }
    }
  }

  return { blocking, pending };
}

export function rewriteLinksForMoves(allDocsMap, moves) {
  const moveMap = new Map();
  for (const m of moves || []) {
    const fromNorm = m.from.replace(/\\/g, '/').replace(/^\/+/, '');
    const toNorm = m.to.replace(/\\/g, '/').replace(/^\/+/, '');
    moveMap.set(fromNorm, toNorm);
  }
  if (moveMap.size === 0) return { updatedDocs: new Map(), relinked: [], notRelinked: [] };

  const updatedDocs = new Map();
  const relinked = [];
  const notRelinked = [];

  for (const [docPath, originalContent] of allDocsMap.entries()) {
    if (!docPath.endsWith('.md')) continue;
    let newContent = originalContent;
    let changed = false;

    newContent = newContent.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (fullMatch, label, rawTarget) => {
      if (/^(https?:|mailto:|tel:|data:|#)/i.test(rawTarget)) return fullMatch;
      const [filePart, hashPart] = rawTarget.split('#');
      if (!filePart) return fullMatch;

      const resolvedOld = path.posix
        .normalize(path.posix.join(path.posix.dirname(docPath), filePart))
        .replace(/^\/+/, '');

      if (!moveMap.has(resolvedOld)) {
        return fullMatch;
      }

      const newTargetDoc = moveMap.get(resolvedOld);
      const effectiveDocPath = moveMap.get(docPath) || docPath;
      let newRelative = path.posix.relative(path.posix.dirname(effectiveDocPath), newTargetDoc);
      if (!newRelative) newRelative = path.posix.basename(newTargetDoc);
      const rebuiltTarget = hashPart ? `${newRelative}#${hashPart}` : newRelative;
      changed = true;
      relinked.push({
        in_document: effectiveDocPath,
        from_target: rawTarget,
        to_target: rebuiltTarget,
      });
      return `[${label}](${rebuiltTarget})`;
    });

    if (changed) {
      updatedDocs.set(docPath, newContent);
    }
  }

  return { updatedDocs, relinked, notRelinked };
}
