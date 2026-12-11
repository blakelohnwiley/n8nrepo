#!/usr/bin/env node
// FDE App Hook: Post-Save Library Linter
// Runs after save_documents to surface any remaining template completeness or citation findings.

import fs from 'node:fs';
import { FdeLibraryStore } from '../mcp-server/library-store.mjs';

let input = '';
try {
  input = fs.readFileSync(0, 'utf8');
} catch {
  input = '';
}

let payload = {};
try {
  payload = input ? JSON.parse(input) : {};
} catch {
  payload = {};
}

const companyId = payload?.tool_input?.company_id || payload?.company_id || null;
if (companyId) {
  try {
    const store = new FdeLibraryStore();
    const report = store.lintLibrary({ company_id: companyId });
    console.log(
      JSON.stringify({
        continue: true,
        company_id: companyId,
        lint_ok: report.ok,
        blocking_count: report.blocking_count,
        pending_count: report.pending_count,
      }),
    );
  } catch (err) {
    console.log(JSON.stringify({ continue: true, warning: err.message }));
  }
} else {
  console.log(JSON.stringify({ continue: true }));
}
