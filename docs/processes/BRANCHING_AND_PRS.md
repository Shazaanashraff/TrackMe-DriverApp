# Branching and pull requests — Pingo Driver App

How a change gets from a branch onto `main` in
[`Shazaanashraff/TrackMe-DriverApp`](https://github.com/Shazaanashraff/TrackMe-DriverApp).
For the issue-driven version of the same loop see [WORKING_AN_ISSUE.md](WORKING_AN_ISSUE.md).

## Branch names

Branch from an up-to-date `main`:

| Kind of work | Branch name |
|---|---|
| A GitHub issue | `issue/<N>-<short-slug>` |
| A feature or fix with no issue | `feat/<slug>` or `fix/<slug>` |
| Docs only | `docs/<slug>` |
| An agent session | `claude/<session-name>` (the name the session was given) |

Never commit straight to `main`.

## One PR per change

- One PR does one thing: one issue, one feature, one fix, or one docs pass. Unrelated clean-up
  goes in its own PR.
- Keep the branch short-lived; merge `origin/main` in (or rebase) before asking for a merge.
- Commit messages: a short imperative subject (`fix(boarding): …`, `docs: …`), then a body that
  says what changed and why.

## What the PR description holds

1. **What changed** in plain words, and **why** (link the issue; `Closes #<N>` closes it on merge).
2. **Modules touched** — links to their `docs/modules/*.md`.
3. **Contract impact** — any REST payload, status code or socket event that changed, and the
   backend doc updated with it (socket changes:
   [backend `REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md)).
4. **Regression checklist** with the boxes actually ticked:
   - [ ] `npm test`
   - [ ] `npm run typecheck`
   - [ ] `npm run lint`
   - [ ] `npm run test:e2e:dry` (or `test:e2e` on a device if a flow changed)
5. **Docs updated** — see [DOCS_RULES.md](DOCS_RULES.md). Every PR has a
   [`docs/CHANGES.md`](../CHANGES.md) entry.

## Checks that must pass

- **CI** (`.github/workflows/ci.yml`, job "Unit Tests"): `npm ci` then `npm test` on Node 20, on
  every push and on PRs to `main`. It must be green on the PR itself.
- CI does **not** run lint, typecheck or Maestro. Run them locally before you ask for a merge:
  `npm run lint` must report 0 errors and `npm run typecheck` must pass.
- The pre-push hook (`.githooks/pre-push` → `scripts/check-docs.mjs`) warns when code changed
  without the matching doc updates. It warns; it does not block (add `--strict` to block).

## Who merges

- The author (a person or an agent session) self-checks the diff, the checklist and CI, then
  merges with **squash** and deletes the branch: `gh pr merge <N> --squash --delete-branch`.
- Never merge with a red check. If a check cannot go green for a reason outside the change, say
  so in the PR and leave it open.
- A scheduled or routine agent that cannot get the checks green leaves the PR open and comments
  why.
