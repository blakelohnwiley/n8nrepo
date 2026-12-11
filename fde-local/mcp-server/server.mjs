#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FdeLibraryStore,
  FDE_ROOT,
  CONSULT_SKILL_ROOT,
  TEMPLATES_DIR,
  REFERENCES_DIR,
  SPECIALIST_CATALOG,
} from './library-store.mjs';

export const MCP_TOOLS = [
  {
    name: 'get_help',
    description:
      'Explain what FDE App does, its capabilities, consulting chains, frameworks (5 Levels, 3 Cs, 5 Pillars, P->P->T, KOODAR, Step Sort, ICM), and current local workspace state.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_companies',
    description: 'List all company libraries stored in the local FDE App workspace.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'create_company',
    description:
      'Create a new company library after confirming whether the user is working on their own company or a client company. Initializes .ai-ops/repository.yaml, canonical folders, and Git version history.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Display name of the company.' },
        company_id: { type: 'string', description: 'Optional slug ID for the company library.' },
        owner: {
          type: 'string',
          description: 'Workspace owner recorded in .ai-ops/repository.yaml and company metadata (defaults to "local-owner").',
        },
        ownership: {
          type: 'string',
          enum: ['own-company', 'client-company'],
          description: 'Whether this is the user’s own company or a client’s company.',
        },
        role: {
          type: 'string',
          enum: ['client-current', 'generalized-reference'],
          description: 'Repository role (defaults to client-current).',
        },
        summary: { type: 'string', description: 'Short one-line description of what the company does.' },
      },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_engagement_state',
    description:
      'Return the complete state of a company library: document inventory by category, stub vs enriched status, sources saved and waiting for intake, open questions, pain ranking status, maturity signal, due/overdue follow-ups, pending validation findings, and recommended next steps.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_context',
    description:
      'Return the bounded graph neighborhood around target documents or artifact IDs: YAML frontmatter, headings, outgoing Markdown links, incoming backlinks, YAML relationship edges, 1-hop connected neighbors, and canonical records.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        paths: {
          type: 'array',
          items: { type: 'string' },
          description: 'Document paths relative to the company library root.',
        },
        targets: {
          type: 'array',
          items: { type: 'string' },
          description: 'Document paths or YAML artifact IDs (e.g. workflow:quoting, role:sales-lead).',
        },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_documents',
    description: 'List documents in a company library, optionally filtered by folder prefix or artifact type.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        prefix: { type: 'string', description: 'Optional folder prefix (e.g. "workflows/", "projects/approved/").' },
        type: { type: 'string', description: 'Optional ai_ops.type filter (e.g. "workflow", "role", "project").' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'read_document',
    description:
      'Read a document or uploaded source from a company library. Supports historical version lookup (including reading earlier versions of a removed document), character offset/length pagination (30,000 chars per page), and 1-based line_numbers for transcript citations (#L120-L124).',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        path: { type: 'string', description: 'Document path relative to library root.' },
        version: { type: 'string', description: 'Optional version token (e.g. "v1") or batch_id (e.g. "batch-0001").' },
        offset: { type: 'number', description: 'Character offset for paged reading (default 0).' },
        length: { type: 'number', description: 'Maximum character length to return (e.g. 320000).' },
        line_numbers: {
          type: 'boolean',
          description: 'When true, prefixes each line with 1-based line numbers for transcript citations.',
        },
      },
      required: ['company_id', 'path'],
      additionalProperties: false,
    },
  },
  {
    name: 'read_documents',
    description:
      'Batch-read up to 50 documents from a company library in a single call. Each item can specify its own path, optional version (including earlier versions of removed documents), offset, length, and line_numbers.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        paths: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of document paths relative to library root.',
        },
        documents: {
          type: 'array',
          description: 'List of document read descriptors (path, optional version, offset, length, line_numbers).',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Document path relative to library root.' },
              version: { type: 'string', description: 'Optional version token or batch_id.' },
              offset: { type: 'number', description: 'Optional character offset.' },
              length: { type: 'number', description: 'Optional character length.' },
              line_numbers: { type: 'boolean', description: 'Optional 1-based line numbering flag.' },
            },
            required: ['path'],
            additionalProperties: false,
          },
        },
        offset: { type: 'number', description: 'Default character offset (default 0).' },
        length: { type: 'number', description: 'Default maximum character length.' },
        line_numbers: { type: 'boolean', description: 'Default 1-based line numbering flag.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_documents',
    description:
      'Search across all documents in a company library by keyword or regex, returning matching paths, line numbers, nearest heading anchors, citation references, and context snippets.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        query: { type: 'string', description: 'Search string or regular expression.' },
        prefix: { type: 'string', description: 'Optional path prefix filter.' },
        case_sensitive: { type: 'boolean', description: 'Case-sensitive search (default false).' },
        max_results: { type: 'number', description: 'Maximum number of matches to return (default 50).' },
      },
      required: ['company_id', 'query'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_documents',
    description:
      'Atomically save and/or move documents in a company library. Enforces optimistic concurrency (base_version), rewrites relative Markdown links and follow-up references on lifecycle moves, validates template completeness, YAML schema, disjoint Project/Scope affected surfaces, heading anchors, and line-range quotes, and records a new immutable batch version + Git commit.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        documents: {
          type: 'array',
          description: 'Documents to create or update in this batch.',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative path inside the company library.' },
              content: { type: 'string', description: 'Full document content.' },
              base_version: {
                type: 'string',
                description: 'Version read prior to editing (required when updating an existing document to prevent stale overwrites).',
              },
            },
            required: ['path', 'content'],
            additionalProperties: false,
          },
        },
        moves: {
          type: 'array',
          description: 'Lifecycle or rename moves to perform atomically in this batch, rewriting links across the library.',
          items: {
            type: 'object',
            properties: {
              from: { type: 'string', description: 'Existing relative path.' },
              to: { type: 'string', description: 'New relative path.' },
            },
            required: ['from', 'to'],
            additionalProperties: false,
          },
        },
        summary: { type: 'string', description: 'Optional commit / batch summary.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'patch_document',
    description:
      'Apply targeted string replacement(s) to an existing document in a company library without resending the full file. Enforces optimistic concurrency (base_version), rejects missing or ambiguous matches unless replace_all is true, runs full deterministic validation, and records a new version batch + Git commit.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        path: { type: 'string', description: 'Relative path inside the company library.' },
        base_version: {
          type: 'string',
          description: 'Optional version token or batch_id read prior to patching.',
        },
        old_string: { type: 'string', description: 'Exact text to find in the document.' },
        new_string: { type: 'string', description: 'Replacement text.' },
        replace_all: {
          type: 'boolean',
          description: 'When true, replaces all occurrences of old_string (default false).',
        },
        patches: {
          type: 'array',
          description: 'Optional ordered list of { old_string, new_string, replace_all } replacements.',
          items: {
            type: 'object',
            properties: {
              old_string: { type: 'string' },
              new_string: { type: 'string' },
              replace_all: { type: 'boolean' },
            },
            required: ['old_string', 'new_string'],
            additionalProperties: false,
          },
        },
        summary: { type: 'string', description: 'Optional commit / batch summary.' },
      },
      required: ['company_id', 'path'],
      additionalProperties: false,
    },
  },
  {
    name: 'remove_documents',
    description:
      'Remove one or more documents from the active working tree of a company library while preserving earlier version snapshots so historical versions can still be read with read_document(version). Reports any newly broken incoming links as pending findings.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        paths: {
          type: 'array',
          items: { type: 'string' },
          description: 'Relative document paths to remove from the working tree.',
        },
        documents: {
          type: 'array',
          description: 'Document removal descriptors with optional optimistic concurrency base_version.',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Relative path inside the company library.' },
              base_version: { type: 'string', description: 'Optional expected current version.' },
            },
            required: ['path'],
            additionalProperties: false,
          },
        },
        summary: { type: 'string', description: 'Optional commit / batch summary.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'purge_document',
    description:
      'Owner-only: permanently purge a document from the active working tree, all local version snapshots (.ai-ops/versions), and all commits in Git history. Refuses the purge when the caller is not the workspace owner recorded in .ai-ops/repository.yaml or company metadata. WARNING: Rewrites Git commit history, changing commit hashes and requiring a force-push (git push --force) if the library has a remote.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        path: { type: 'string', description: 'Relative path inside the company library to purge.' },
        caller: {
          type: 'string',
          description: 'Caller identifier. Must match the workspace owner in .ai-ops/repository.yaml or company metadata (defaults to "local-owner" when omitted).',
        },
        owner: {
          type: 'string',
          description: 'Optional alias for caller when verifying workspace ownership.',
        },
        reason: { type: 'string', description: 'Optional audit reason for purging the document.' },
      },
      required: ['company_id', 'path'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_versions',
    description: 'List saved version batches (history) for a company library or a specific document path.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        path: { type: 'string', description: 'Optional document path filter.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'start_document_uploads',
    description:
      'Ingest up to 50 local files (transcripts, SOPs, exports, reports) into a company library and mark them as saved sources waiting for Evidence Intake.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        files: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              source_path: { type: 'string', description: 'Absolute or local path on disk to ingest.' },
              filename: { type: 'string', description: 'Filename if providing inline content.' },
              target_path: { type: 'string', description: 'Destination path in library (e.g. "meetings/2026-12-10-kickoff.md").' },
              content: { type: 'string', description: 'Optional text content if not reading from source_path.' },
              base64_content: { type: 'string', description: 'Optional base64-encoded content.' },
              kind: {
                type: 'string',
                enum: ['transcript', 'meeting', 'document', 'export', 'completion-report'],
                description: 'Kind of source material.',
              },
            },
            additionalProperties: false,
          },
        },
      },
      required: ['company_id', 'files'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_follow_ups',
    description:
      'List follow-ups for a company library (proof-check, baseline-refresh, eval-plan-revisit, rollout-step, follow-up-interview), flagging due and overdue items.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        status: {
          type: 'string',
          enum: ['open', 'completed', 'skipped', 'all'],
          description: 'Filter by follow-up status (default "open").',
        },
        kind: { type: 'string', description: 'Optional follow-up kind filter.' },
        about: { type: 'string', description: 'Optional artifact path filter.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'save_follow_ups',
    description:
      'Create, update, or close follow-ups in a company library. Follow-ups are never deleted; close them as "completed" (with result_location) or "skipped" (with skip_reason).',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        follow_ups: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              kind: {
                type: 'string',
                enum: ['proof-check', 'baseline-refresh', 'eval-plan-revisit', 'rollout-step', 'follow-up-interview'],
              },
              about: { type: 'string', description: 'Path of the library document this follow-up belongs to.' },
              title: { type: 'string' },
              due_date: { type: ['string', 'null'], description: 'YYYY-MM-DD date when set.' },
              trigger: { type: ['string', 'null'], description: 'Condition trigger when no calendar date is set.' },
              owner: { type: 'string' },
              what_to_do: { type: 'string' },
              status: { type: 'string', enum: ['open', 'completed', 'skipped'] },
              resolution: { type: 'string', description: 'Where the result landed or why it was skipped.' },
            },
            required: ['title'],
            additionalProperties: true,
          },
        },
      },
      required: ['company_id', 'follow_ups'],
      additionalProperties: false,
    },
  },
  {
    name: 'lint_library',
    description:
      'Run the full deterministic FDE validator across every document in a company library (template sections, header fields, YAML schema, disjoint affected surfaces, internal links, heading anchors, #Lstart-Lend quotes, and open-questions hygiene).',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_specialists',
    description: 'List all 29 FDE App specialist subagent prompts, their canonical templates, references, and write boundaries.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_specialist_prompt',
    description:
      'Render a complete specialist subagent prompt packet with subagent preamble, interpolated variables, and canonical templates ready for subagent dispatch.',
    inputSchema: {
      type: 'object',
      properties: {
        specialist_id: { type: 'string', description: 'Specialist ID (e.g. "company-profile", "workflow-sop", "technical-scope").' },
        variables: {
          type: 'object',
          description: 'Template variables to interpolate (e.g. output_root, context_packet, profile_path).',
        },
        include_templates: { type: 'boolean', description: 'Include full canonical template text (default true).' },
      },
      required: ['specialist_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'run_doi_math',
    description:
      'Run deterministic DOI Method calculations: 30-question Maturity Level with Hard Cap Gates ("maturity"), Task Friction Score & Role Friction Tax % ("friction"), or Impact x Confidence x Ease ranking ("ice").',
    inputSchema: {
      type: 'object',
      properties: {
        calculation: {
          type: 'string',
          enum: ['maturity', 'friction', 'ice'],
          description: 'Calculation type to run.',
        },
        inputs: {
          type: 'object',
          description: 'Calculation inputs object.',
        },
      },
      required: ['calculation', 'inputs'],
      additionalProperties: false,
    },
  },
  {
    name: 'export_library',
    description: 'Export a company library (with its .git commit history) to a standalone directory and return the local Navigator launch command.',
    inputSchema: {
      type: 'object',
      properties: {
        company_id: { type: 'string', description: 'Company library ID.' },
        target_dir: { type: 'string', description: 'Optional target filesystem path for the export.' },
      },
      required: ['company_id'],
      additionalProperties: false,
    },
  },
];

export class FdeMcpServer {
  constructor(options = {}) {
    this.store = new FdeLibraryStore(options.dataDir);
  }

  callTool(name, args = {}) {
    const cleanName = String(name || '').replace(/^mcp__fde_app__/, '');
    switch (cleanName) {
      case 'get_help':
        return this.store.getHelp();
      case 'list_companies':
        return this.store.listCompanies();
      case 'create_company':
        return this.store.createCompany(args);
      case 'get_engagement_state':
        return this.store.getEngagementState(args);
      case 'get_context':
        return this.store.getContext(args);
      case 'list_documents':
        return this.store.listDocuments(args);
      case 'read_document':
        return this.store.readDocument(args);
      case 'read_documents':
        return this.store.readDocuments(args);
      case 'search_documents':
        return this.store.searchDocuments(args);
      case 'save_documents':
        return this.store.saveDocuments(args);
      case 'patch_document':
        return this.store.patchDocument(args);
      case 'remove_documents':
        return this.store.removeDocuments(args);
      case 'purge_document':
        return this.store.purgeDocument(args);
      case 'list_versions':
        return this.store.listVersions(args);
      case 'start_document_uploads':
        return this.store.startDocumentUploads(args);
      case 'list_follow_ups':
        return this.store.listFollowUps(args);
      case 'save_follow_ups':
        return this.store.saveFollowUps(args);
      case 'lint_library':
        return this.store.lintLibrary(args);
      case 'list_specialists':
        return this.store.listSpecialists();
      case 'get_specialist_prompt':
        return this.store.getSpecialistPrompt(args);
      case 'run_doi_math':
        return this.store.runDoiMath(args);
      case 'export_library':
        return this.store.exportLibrary(args);
      default:
        throw new Error(`Unknown FDE MCP tool: "${name}"`);
    }
  }

  listResources() {
    const resources = [];
    if (fs.existsSync(TEMPLATES_DIR)) {
      for (const f of fs.readdirSync(TEMPLATES_DIR).sort()) {
        resources.push({
          uri: `fde://templates/${f}`,
          name: `Template: ${f}`,
          mimeType: f.endsWith('.yaml') ? 'application/x-yaml' : 'text/markdown',
          description: `Canonical FDE App template (${f})`,
        });
      }
    }
    if (fs.existsSync(REFERENCES_DIR)) {
      for (const f of fs.readdirSync(REFERENCES_DIR).sort()) {
        const full = path.join(REFERENCES_DIR, f);
        if (fs.statSync(full).isFile()) {
          resources.push({
            uri: `fde://references/${f}`,
            name: `Reference: ${f}`,
            mimeType: 'text/markdown',
            description: `FDE App operating reference (${f})`,
          });
        }
      }
    }
    return { resources };
  }

  readResource(uri) {
    const str = String(uri || '');
    if (str.startsWith('fde://templates/')) {
      const name = path.basename(str.slice('fde://templates/'.length));
      const full = path.join(TEMPLATES_DIR, name);
      if (!fs.existsSync(full)) throw new Error(`Template not found: ${uri}`);
      return {
        contents: [
          {
            uri: str,
            mimeType: name.endsWith('.yaml') ? 'application/x-yaml' : 'text/markdown',
            text: fs.readFileSync(full, 'utf8'),
          },
        ],
      };
    }
    if (str.startsWith('fde://references/')) {
      const rel = str.slice('fde://references/'.length).replace(/\.\./g, '');
      const full = path.join(REFERENCES_DIR, rel);
      if (!fs.existsSync(full)) throw new Error(`Reference not found: ${uri}`);
      return {
        contents: [
          {
            uri: str,
            mimeType: 'text/markdown',
            text: fs.readFileSync(full, 'utf8'),
          },
        ],
      };
    }
    throw new Error(`Unsupported resource URI: ${uri}`);
  }

  listPrompts() {
    return {
      prompts: SPECIALIST_CATALOG.map((s) => ({
        name: s.id,
        description: s.description,
        arguments: [
          { name: 'output_root', description: 'Target company_id in FDE App', required: false },
          { name: 'context_packet', description: 'Bounded context packet for the specialist', required: false },
        ],
      })),
    };
  }

  getPrompt(name, args = {}) {
    const packet = this.store.getSpecialistPrompt({
      specialist_id: name,
      variables: args,
      include_templates: false,
    });
    return {
      description: packet.description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: packet.rendered_prompt,
          },
        },
      ],
    };
  }

  handleJsonRpcMessage(msg) {
    if (!msg || typeof msg !== 'object') {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const { id, method, params } = msg;

    if (id === undefined || id === null) {
      return null;
    }

    try {
      switch (method) {
        case 'initialize':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: params?.protocolVersion || '2024-11-05',
              serverDetails: {
                name: 'fde-app',
                version: '4.9.7-local',
              },
              capabilities: {
                tools: { listChanged: false },
                resources: { subscribe: false, listChanged: false },
                prompts: { listChanged: false },
              },
            },
          };

        case 'ping':
          return { jsonrpc: '2.0', id, result: {} };

        case 'tools/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              tools: MCP_TOOLS,
            },
          };

        case 'tools/call': {
          const toolName = params?.name;
          const toolArgs = params?.arguments || {};
          const output = this.callTool(toolName, toolArgs);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(output, null, 2),
                },
              ],
              structuredContent: output,
              isError: output?.ok === false && output?.refused === true,
            },
          };
        }

        case 'resources/list':
          return {
            jsonrpc: '2.0',
            id,
            result: this.listResources(),
          };

        case 'resources/read':
          return {
            jsonrpc: '2.0',
            id,
            result: this.readResource(params?.uri),
          };

        case 'prompts/list':
          return {
            jsonrpc: '2.0',
            id,
            result: this.listPrompts(),
          };

        case 'prompts/get':
          return {
            jsonrpc: '2.0',
            id,
            result: this.getPrompt(params?.name, params?.arguments || {}),
          };

        default:
          return {
            jsonrpc: '2.0',
            id,
            error: {
              code: -32601,
              message: `Method not found: ${method}`,
            },
          };
      }
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ ok: false, error: err.message || String(err) }, null, 2),
            },
          ],
          isError: true,
        },
      };
    }
  }
}

function startStdioServer(mcp) {
  let buffer = Buffer.alloc(0);
  let useContentLengthFraming = false;

  const sendResponse = (resp) => {
    if (!resp) return;
    const json = JSON.stringify(resp);
    if (useContentLengthFraming) {
      const byteLen = Buffer.byteLength(json, 'utf8');
      process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
    } else {
      process.stdout.write(`${json}\n`);
    }
  };

  process.stdin.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);

    while (buffer.length > 0) {
      const headerProbe = buffer.slice(0, 64).toString('utf8');
      if (/^Content-Length:/i.test(headerProbe)) {
        useContentLengthFraming = true;
        const sepIdx = buffer.indexOf('\r\n\r\n');
        const altSepIdx = buffer.indexOf('\n\n');
        const headerEnd = sepIdx >= 0 ? sepIdx : altSepIdx;
        const sepLen = sepIdx >= 0 ? 4 : 2;
        if (headerEnd < 0) break;

        const headerText = buffer.slice(0, headerEnd).toString('utf8');
        const lenMatch = headerText.match(/Content-Length:\s*(\d+)/i);
        if (!lenMatch) {
          buffer = buffer.slice(headerEnd + sepLen);
          continue;
        }
        const contentLen = Number(lenMatch[1]);
        const bodyStart = headerEnd + sepLen;
        if (buffer.length < bodyStart + contentLen) break;

        const bodyStr = buffer.slice(bodyStart, bodyStart + contentLen).toString('utf8');
        buffer = buffer.slice(bodyStart + contentLen);
        try {
          const msg = JSON.parse(bodyStr);
          if (Array.isArray(msg)) {
            const responses = msg.map((m) => mcp.handleJsonRpcMessage(m)).filter(Boolean);
            if (responses.length > 0) sendResponse(responses);
          } else {
            sendResponse(mcp.handleJsonRpcMessage(msg));
          }
        } catch (err) {
          sendResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } });
        }
      } else {
        const nlIdx = buffer.indexOf('\n');
        if (nlIdx < 0) break;
        const line = buffer.slice(0, nlIdx).toString('utf8').trim();
        buffer = buffer.slice(nlIdx + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (Array.isArray(msg)) {
            const responses = msg.map((m) => mcp.handleJsonRpcMessage(m)).filter(Boolean);
            if (responses.length > 0) sendResponse(responses);
          } else {
            sendResponse(mcp.handleJsonRpcMessage(msg));
          }
        } catch (err) {
          sendResponse({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } });
        }
      }
    }
  });
}

export function startHttpServer(mcp, { port = 4174, host = '127.0.0.1' } = {}) {
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Mcp-Session-Id');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          release: '4.9.7',
          edition: 'local-mcp',
          tools_count: MCP_TOOLS.length,
          data_dir: mcp.store.dataDir,
        }),
      );
      return;
    }

    if (req.method === 'GET' && (url.pathname === '/mcp' || url.pathname === '/api/tools')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          name: 'fde-app',
          version: '4.9.7-local',
          transport: 'streamable-http',
          tools: MCP_TOOLS,
        }),
      );
      return;
    }

    if (req.method === 'POST' && url.pathname.startsWith('/api/tools/')) {
      const toolName = decodeURIComponent(url.pathname.slice('/api/tools/'.length));
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const args = body ? JSON.parse(body) : {};
          const result = mcp.callTool(toolName, args);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result, null, 2));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/mcp') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const msg = JSON.parse(body);
          if (Array.isArray(msg)) {
            const responses = msg.map((m) => mcp.handleJsonRpcMessage(m)).filter(Boolean);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(responses));
          } else {
            const resp = mcp.handleJsonRpcMessage(msg);
            if (!resp) {
              res.writeHead(202);
              res.end();
            } else {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(resp));
            }
          }
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } }));
        }
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found', endpoints: ['/healthz', '/mcp', '/api/tools', '/api/tools/:name'] }));
  });

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      resolve(server);
    });
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  let dataDir = process.env.FDE_DATA_DIR;
  let httpMode = false;
  let port = Number(process.env.FDE_MCP_PORT || process.env.PORT || 4174);
  let host = process.env.FDE_MCP_HOST || '127.0.0.1';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--http') httpMode = true;
    else if (args[i] === '--port' && args[i + 1]) port = Number(args[++i]);
    else if (args[i] === '--host' && args[i + 1]) host = args[++i];
    else if (args[i] === '--data-dir' && args[i + 1]) dataDir = args[++i];
  }

  const mcp = new FdeMcpServer({ dataDir });
  if (httpMode) {
    startHttpServer(mcp, { port, host }).then(() => {
      console.error(`FDE App Local MCP Server listening on http://${host}:${port}/mcp (dataDir=${mcp.store.dataDir})`);
    });
  } else {
    startStdioServer(mcp);
  }
}
