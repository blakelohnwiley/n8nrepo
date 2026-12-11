---
ai_ops:
  id: role:<role-slug>
  type: role
role:
  reports_to: unresolved
  tools: []
  workflows: []
  records: []
---

# <Role Title>

<!--
Template for a role document inside the company library.
Create it when the user scopes a role.
Lives at roles/<role-slug>.md in the company library.

Two deliverable sections:
  - Role Responsibilities: the work itself, organized by cadence
  - KOODAR Breakdown: per-role documentation of all six capability areas

Tools and data named INLINE inside responsibility steps.
Workflow expansion lives in workflows/<workflow-slug>.md — linked, not duplicated.

Sibling files referenced inline:
  - workflows/<workflow-slug>.md
  - tools/<tool-slug>.md

Records have no standalone files. Name them inline using their stable IDs; their
canonical entries remain in data-architecture.md.
-->

**Department:** <department or team this role belongs to>
**Reports to:** <role title>

<!--
Add when the client gives an hourly rate for this role. prompts/value.md turns hours
saved into dollars with it and uses no rate the client did not give.

**Hourly rate:** <$ per hour>, <wage | loaded>, given by <person>, <YYYY-MM-DD>
-->
**Last updated:** YYYY-MM-DD

The goal of this role is to <one sentence: what outcome this role exists to produce>.

This person is a <one sentence: archetype — e.g. "senior individual contributor," "player-coach," "department lead">.

## Objectives + Metrics

- **<Objective>** — <what success looks like> · Metric: <how it's measured>
- **<Objective>** — <what success looks like> · Metric: <how it's measured>
- **<Objective>** — <what success looks like> · Metric: <how it's measured>

## Role Responsibilities

### Core Loop

#### Quarterly

- [ ] **<Action verb>** — <what + why> using [<tool>](../tools/<tool-slug>.md) on <record-name>

#### Monthly

- [ ] **<Action verb>** — <what + why> using [<tool>](../tools/<tool-slug>.md) on <record-name>

#### Weekly

- [ ] **<Action verb>** — <what + why> using [<tool>](../tools/<tool-slug>.md) on <record-name>

#### Daily

- [ ] **<Action verb>** — <what + why> using [<tool>](../tools/<tool-slug>.md) on <record-name>

### Triggered Tasks

- [ ] **<Action verb>** — when <trigger event> → <what + why> using [<tool>](../tools/<tool-slug>.md)

### Infinite Tasks

- [ ] **<Action verb>** — <ongoing responsibility with no cadence or trigger> using [<tool>](../tools/<tool-slug>.md)

## KOODAR Breakdown

### K — Know
- <detailsrmation sources, knowledge bases, documentation this role needs access to>
- <data restrictions or access requirements>
- <success metrics: what numbers define this role's performance>

### O — Observe
- <what this role monitors — dashboards, queues, pipelines, inboxes>
- <patterns or anomalies they watch for>
- <key indicators that signal action is needed>

### O — Orient
- <baselines and historical context they maintain>
- <how they align day-to-day work with broader business goals>
- <comparative analysis they perform — benchmarks, trends, competitive landscape>

### D — Decide
- <decisions this role makes autonomously>
- <decisions that require escalation — to whom and when>
- <compliance or ethical boundaries>

### A — Act
- <standard procedures for core responsibilities — pointers to workflows/>
- <exception handling — what happens when the standard process breaks>
- <tools and platforms used> → [<tool-slug>.md](../tools/<tool-slug>.md)

### R — Review
- <how performance is reported and to whom>
- <feedback loops — how lessons get incorporated>
- <continuous improvement mechanisms>
