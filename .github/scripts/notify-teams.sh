#!/usr/bin/env bash
# Post a message to Microsoft Teams through a Workflows-app webhook.
#
# Usage: notify-teams.sh <title> <markdown-file>
# Needs TEAMS_WEBHOOK_URL in the environment. If it is empty the script
# prints the message to the job log and exits successfully, so a missing
# secret never breaks the agent loop.
set -euo pipefail

title="${1:?title required}"
body_file="${2:?markdown file required}"

if [[ ! -s "$body_file" ]]; then
  echo "notify-teams: $body_file is empty; nothing to send."
  exit 0
fi

run_url="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-}/actions/runs/${GITHUB_RUN_ID:-}"
repo_url="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-}"

payload=$(jq -n \
  --arg title "$title" \
  --rawfile body "$body_file" \
  --arg run "$run_url" \
  --arg repo "$repo_url" \
  '{
    type: "message",
    attachments: [{
      contentType: "application/vnd.microsoft.card.adaptive",
      contentUrl: null,
      content: {
        "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
        type: "AdaptiveCard",
        version: "1.4",
        msteams: { width: "Full" },
        body: [
          { type: "TextBlock", text: $title, weight: "Bolder", size: "Medium", wrap: true },
          { type: "TextBlock", text: ($body | .[0:20000]), wrap: true }
        ],
        actions: [
          { type: "Action.OpenUrl", title: "Open repo", url: $repo },
          { type: "Action.OpenUrl", title: "This run", url: $run }
        ]
      }
    }]
  }')

if [[ -z "${TEAMS_WEBHOOK_URL:-}" ]]; then
  echo "notify-teams: TEAMS_WEBHOOK_URL not set; message below was not sent."
  echo "---- $title ----"
  cat "$body_file"
  exit 0
fi

curl --fail-with-body -sS -X POST \
  -H "Content-Type: application/json" \
  --data "$payload" \
  "$TEAMS_WEBHOOK_URL"
echo
echo "notify-teams: sent."
