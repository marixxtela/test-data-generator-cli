# Contributing

Thank you for taking the time. The bar here is high but the process is
simple.

## Local setup

```bash
git clone https://github.com/marixxtela/qa-data.git
cd qa-data
npm install
npm test
```

The integration suite uses SQLite via `better-sqlite3` so you do not need a
running database server.

## Branching

Work on a branch off `main`. Keep the branch focused on one change; if
two ideas come up, split the PR.

## Commit style

Conventional Commits are encouraged but not strictly enforced. What is
enforced:

- One logical change per commit.
- The commit message subject reads like a sentence completion: "If
  applied, this commit will <subject>".
- No trailing "wip" commits on the PR branch when it goes up for review.

## Changesets

Every user-visible change needs a changeset. Run:

```bash
npx changeset
```

Pick the bump (`patch`, `minor`, `major`) and write a one-line summary
aimed at the consumer of the package.

## Quality gates

Run before pushing:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The CI matrix runs the same scripts on Node 18, 20 and 22 against Ubuntu
and macOS. The matrix has to be green before review.

## Coding style

- TypeScript strict mode. No `any` without an inline justification.
- Prefer `unknown` at boundaries and narrow with a Zod schema where the
  shape matters.
- Public errors extend `QaDataError`. Internal errors are fine as plain
  `Error` subclasses but they should not leak to CLI output.
- Tests live next to the thing they test for `src/**/*.test.ts` snapshots,
  and in `tests/` for unit, integration and e2e scenarios.

## Reporting bugs

Open an issue with a minimal reproduction. A failing test in a fork is the
fastest path to a fix.

## Code of Conduct

This project follows the
[Contributor Covenant](https://www.contributor-covenant.org/version/2/1/code_of_conduct/).
By participating you agree to abide by its terms.
