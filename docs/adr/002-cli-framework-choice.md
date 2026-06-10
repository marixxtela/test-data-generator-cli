# ADR 002: CLI framework

Status: accepted (2026-05-15)

## Context

The CLI grew beyond a single `process.argv` parser. We need:

- Subcommands with their own options and help text.
- Async actions (the adapter connection is async).
- Sensible error messages when arguments are wrong.
- A small dependency footprint.

## Options considered

### Commander

- Tiny core, no surprises.
- Promise-aware via `parseAsync`.
- Good help-text generation, suggestion-on-error, version flag baked in.
- Closest to how the Node ecosystem expects a CLI to look.

### oclif

- Powerful but opinionated. Plugins, manifests, full project layout.
- Excellent for a multi-binary product. Overkill for a single binary.

### yargs

- Configuration-heavy. Subcommands work but the API rewards verbosity.
- Performance regression in v17 on cold start; the CLI runs hundreds of
  times in CI, so the cold start matters.

### A bespoke parser

- Considered briefly. Rejected because we would re-implement help text and
  type coercion for no benefit.

## Decision

Use Commander. Every command lives in its own file and exports a factory
that returns a configured `Command` instance. The root `cli.ts` only
composes them.

## Consequences

- The CLI starts fast. Cold start is dominated by importing Faker, not the
  CLI framework.
- Subcommand tests are pure: a factory in, a configured command out.
- If the CLI ever needs to ship multiple binaries (for example, a
  long-running `qa-data-server`), oclif becomes worth re-evaluating.
