# One-time setup for the agent team

About 15 minutes. Do these in order.

## 1. Push these files

From `C:\Users\zman8\Chess`:

```bash
npm install          # creates node_modules locally; optional, for running the game yourself
git add -A
git status           # check that .env.local is NOT listed
git commit -m "Set up TypeScript project and agent workflows"
git push origin main
```

## 2. Give the agents a Claude login

You need **one** of these as a repository secret
(GitHub → repo → Settings → Secrets and variables → Actions → New repository secret):

| Secret name | Where it comes from |
|---|---|
| `ANTHROPIC_API_KEY` | An API key from console.anthropic.com (pay per use) |
| `CLAUDE_CODE_OAUTH_TOKEN` | If you have a Claude Pro/Max plan: install Claude Code and run `claude setup-token` |

## 3. Connect Microsoft Teams

1. In Teams, open the **Workflows** app (or a channel or chat → ⋯ → Workflows).
2. Choose the template **"Send webhook alerts to a channel"** (or
   **"…to a chat"** if you'd rather get direct messages).
3. Pick where the messages go, then finish. Copy the **webhook URL** it shows.
4. Add it as a repository secret named `TEAMS_WEBHOOK_URL`.

Until this secret exists the agents still run; messages are just written
to the run log instead.

## 4. Let Actions open PRs and publish the site

- Settings → Actions → General → **Workflow permissions**: choose
  **Read and write permissions** and tick **Allow GitHub Actions to create
  and approve pull requests**. Save.
- Settings → Pages → **Source: GitHub Actions**.
  The game will appear at `https://zmcdougald2004.github.io/Chess/`.

## 5. Protect `main` (recommended)

Settings → Branches → add a rule (or ruleset) for `main`:
require a pull request before merging, and require the status checks
`check` and `agent-review`. Then nothing lands without passing tests
and a review, and you still click Merge.

## 6. Start it

Actions → **Agent: Manager** → **Run workflow**. The manager creates the
pinned **🤖 Agent status** issue, opens the first task (M0.1), and starts
the writer. From then on the loop runs itself and messages you on Teams
when a PR needs your approval, when something is stuck, and once a day
with a digest.

## Day-to-day

- **Approve work:** open a PR labelled `ready-for-merge`, look it over,
  and merge. The manager plans the next task as soon as you merge.
- **Talk to the manager:** comment on the 🤖 Agent status issue, e.g.
  "Skip M3.4", "do M2 before M1.7", or "why is #12 stuck?". It replies there
  and on Teams.
- **Assign something yourself:** open an issue and add the `agent:todo` label.
- **Change the plan:** edit `ROADMAP.md`.
- **Pause everything:** Settings → Secrets and variables → Actions →
  Variables → add `AGENTS_PAUSED` = `true`. Delete it to resume.
- **Costs:** each writer run is the expensive part. The manager runs only one
  task at a time, and at most two PRs wait for you at once.
