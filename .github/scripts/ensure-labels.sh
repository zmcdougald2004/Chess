#!/usr/bin/env bash
# Create the labels the agent workflows rely on (safe to run repeatedly).
set -euo pipefail
mk() { gh label create "$1" --color "$2" --description "$3" --force >/dev/null; }
mk "agent:todo"         "c5def5" "Queued for the writer agent (add it yourself to assign an issue)"
mk "agent:in-progress"  "1d76db" "Writer agent is working on this"
mk "agent-pr"           "5319e7" "Pull request opened by the writer agent"
mk "changes-requested"  "d93f0b" "Reviewer agent asked for changes"
mk "ready-for-merge"    "0e8a16" "Reviewer agent approved; waiting for the maintainer to merge"
mk "needs-human"        "b60205" "Agents are stuck; the maintainer needs to step in"
mk "agent-status"       "fbca04" "The manager agent's status dashboard"
echo "labels ok"
