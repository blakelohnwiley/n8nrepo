#!/usr/bin/env node
// FDE App Hook: Session Intake & Follow-Up Check
// At session start, checks local company libraries for sources waiting for intake and due/overdue follow-ups.

import { FdeLibraryStore } from '../mcp-server/library-store.mjs';

try {
  const store = new FdeLibraryStore();
  const { companies } = store.listCompanies();
  const alerts = [];
  for (const c of companies) {
    const state = store.getEngagementState({ company_id: c.company_id });
    if (state.waiting_for_intake.length > 0 || state.due_follow_ups.length > 0) {
      alerts.push({
        company_id: c.company_id,
        name: c.name,
        waiting_for_intake: state.waiting_for_intake,
        due_follow_ups: state.due_follow_ups.map((f) => ({ id: f.id, title: f.title, due_date: f.due_date })),
      });
    }
  }
  console.log(
    JSON.stringify({
      continue: true,
      companies_count: companies.length,
      alerts,
    }),
  );
} catch (err) {
  console.log(JSON.stringify({ continue: true, error: err.message }));
}
