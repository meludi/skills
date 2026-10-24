## Git & Commits — local-markdown flavor

> Use this variant when `docs/agents/issue-tracker.md` is the Local Markdown flavor. Use the GitHub variant below instead when it's that flavor — insert whichever one matches, never both.

A commit message may cite its ticket and/or ADR in parentheses at the end of the subject line: `(<feature>#NN)` for a ticket at `.scratch/<feature>/issues/NN-*.md`, `(ADR-NNNN)` for an ADR, or both combined as `(<feature>#NN, ADR-NNNN)`. Feature-qualified because ticket numbers restart at `01` per feature folder — a bare number is ambiguous across folders. Optional: only when a commit traces to a ticket or ADR. Past commits are not retrofitted.

## Git & Commits — GitHub flavor

> Use this variant when `docs/agents/issue-tracker.md` is the GitHub flavor. Use the local-markdown variant above instead when it's that flavor — insert whichever one matches, never both.

A commit message may cite its issue and/or ADR in parentheses at the end of the subject line: `(#NN)` for an issue in this repo, `(<owner>/<repo>#NN)` for an issue in a different repo (same citation style as `Task:`, see `docs/agents/issue-tracker.md`), `(ADR-NNNN)` for an ADR, or combined as `(#NN, ADR-NNNN)`. GitHub's issue numbers are already unique per repo, so no feature-qualifier is needed, unlike the local-markdown flavor. Optional: only when a commit traces to an issue or ADR. Past commits are not retrofitted.
