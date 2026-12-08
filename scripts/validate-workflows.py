#!/usr/bin/env python3
"""Validate all n8n workflow JSON exports in workflows/."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORKFLOWS_DIR = ROOT / "workflows"

REQUIRED_TOP_KEYS = {"name", "nodes", "connections", "settings"}
REQUIRED_NODE_KEYS = {"id", "name", "type", "typeVersion", "position", "parameters"}


def main() -> int:
    files = sorted(WORKFLOWS_DIR.glob("*.json"))
    if len(files) < 5:
        print(f"FAIL: expected at least 5 workflow JSON files, found {len(files)}", file=sys.stderr)
        return 1

    for wf_path in files:
        data = json.loads(wf_path.read_text(encoding="utf-8"))
        missing_top = REQUIRED_TOP_KEYS - set(data.keys())
        if missing_top:
            print(f"FAIL: {wf_path.name} missing top-level keys: {missing_top}", file=sys.stderr)
            return 1

        nodes = data["nodes"]
        if len(nodes) < 5:
            print(f"FAIL: {wf_path.name} has fewer than 5 nodes ({len(nodes)})", file=sys.stderr)
            return 1

        node_names = set()
        for node in nodes:
            missing_node = REQUIRED_NODE_KEYS - set(node.keys())
            if missing_node:
                print(
                    f"FAIL: {wf_path.name} node '{node.get('name')}' missing keys: {missing_node}",
                    file=sys.stderr,
                )
                return 1
            node_names.add(node["name"])

        for src_name, conn_map in data["connections"].items():
            if src_name not in node_names:
                print(f"FAIL: {wf_path.name} connection source '{src_name}' not in nodes", file=sys.stderr)
                return 1
            for conn_type, branches in conn_map.items():
                for branch in branches:
                    for edge in branch:
                        target = edge.get("node")
                        if target not in node_names:
                            print(
                                f"FAIL: {wf_path.name} ({conn_type}) connection target '{target}' not in nodes",
                                file=sys.stderr,
                            )
                            return 1

        print(f"PASS: {wf_path.name} ({len(nodes)} nodes, all connections valid)")

    print(f"\nAll {len(files)} n8n workflows validated successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
