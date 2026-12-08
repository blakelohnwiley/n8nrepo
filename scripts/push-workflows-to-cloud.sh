#!/usr/bin/env bash
# Push all local workflow JSON exports to https://applyready.app.n8n.cloud via the n8n REST API.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ -f "$PROJECT_ROOT/.env" ]]; then
  # shellcheck disable=SC1091
  source "$PROJECT_ROOT/.env"
fi

N8N_BASE_URL="${N8N_BASE_URL:-https://applyready.app.n8n.cloud}"

if [[ -z "${N8N_API_KEY:-}" ]]; then
  echo "ERROR: N8N_API_KEY is not set." >&2
  echo "Create one at ${N8N_BASE_URL%/}/settings/api and export N8N_API_KEY=... (or add it to .env)," >&2
  echo "or import the files directly in the n8n UI via Workflows -> '...' -> Import from File..." >&2
  exit 1
fi

for wf in "$PROJECT_ROOT"/workflows/*.json; do
  name=$(jq -r '.name' "$wf")
  payload=$(jq '{name: .name, nodes: .nodes, connections: .connections, settings: .settings}' "$wf")
  echo "Uploading workflow: $name ..."
  resp=$(curl -sS -X POST "${N8N_BASE_URL%/}/api/v1/workflows" \
    -H "X-N8N-API-KEY: ${N8N_API_KEY}" \
    -H "Content-Type: application/json" \
    -d "$payload")
  wf_id=$(echo "$resp" | jq -r '.id // empty')
  if [[ -n "$wf_id" ]]; then
    echo "  -> Created workflow ID: ${wf_id} (${N8N_BASE_URL%/}/workflow/${wf_id})"
  else
    echo "  -> Response: $resp"
  fi
done
