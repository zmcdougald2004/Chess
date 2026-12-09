# Chess

A chess game that runs in the browser, written in TypeScript and built
by a small team of AI agents (manager, writer, reviewer) running in
GitHub Actions.

- **Play:** https://zmcdougald2004.github.io/Chess/ (once the first deploy runs)
- **Plan:** [ROADMAP.md](ROADMAP.md)
- **How the agents work:** [AGENTS.md](AGENTS.md)
- **Setting up the agents:** [AGENT_SETUP.md](AGENT_SETUP.md)

## Run it locally

```bash
npm install
npm run dev      # open the printed localhost URL
npm run check    # typecheck + tests + build
```

## Project layout

- `src/engine/`: chess rules. Pure TypeScript, no DOM, unit-tested.
- `src/ui/`: the browser UI. Contains no chess rules; it asks the engine.
- `src/main.ts`: app entry point.
- `legacy/java/`: the original Java prototype, kept for reference only.

## How the agent team works

Three agents run in GitHub Actions, coordinated through issues and pull
requests:

1. **Manager** plans tasks from [ROADMAP.md](ROADMAP.md) and opens issues.
2. **Writer** implements one issue and opens a PR (branch `agent/issue-<n>`).
3. **Reviewer** runs `npm run check`, reviews the PR, and approves it or
   sends it back to the writer (up to 3 rounds).

Only the maintainer merges. See [AGENTS.md](AGENTS.md) for labels and rules.
