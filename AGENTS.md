# Chess agent workflow

Each task has one role: writer, reviewer, or issue fixer. Use a separate
checkout for each concurrent task. Check `git status` before editing and
preserve existing work.

## Branches and verification

- Open all changes as pull requests into `main`. The maintainer approves
  and merges PRs.
- Use Java 21. Until the repository has a build script, run this from the
  repository root:

  ```bash
  out=$(mktemp -d)
  javac -d "$out" ./*.java

- Run the repository tests when available. Report the commands, results,
  and any remaining failures in the PR.

Writer
1. Create feature/<task-slug> from main.
2. Implement the requested change. Add a regression test when feasible.
3. Run verification and open a PR with the change summary and results.
4. Address blocking review findings on the same branch.

Reviewer
1. Review the exact PR head commit in a separate checkout.
2. Check correctness, regressions, and test coverage. Cite file locations
   and describe how to reproduce each finding.
3. Leave merge blockers on the PR for the writer.
4. File independently actionable follow-ups as GitHub issues. Check for
   duplicates first. Include the source PR, reproduction steps, expected
   behavior, and how to verify the fix. Apply review-follow-up.
5. Leave agent-ready for the maintainer to apply.

Issue fixer
1. Work on one issue labeled agent-ready. Check for an existing linked
   PR and claim the issue before starting.
2. Create fix/issue-<number> from main. If the issue depends on an
   unmerged PR, wait for that PR to land.
3. Reproduce the problem, implement the fix, and run verification.
4. Open a PR containing Fixes #<number> and the verification results.
   Send it through the same review workflow.