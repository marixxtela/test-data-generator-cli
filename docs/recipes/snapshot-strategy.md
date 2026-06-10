# Recipe: a snapshot strategy that does not rot

Snapshots are easy to take and easy to misuse. A snapshot that nobody can
explain six weeks later is worse than no snapshot at all. The rules below
are what keep them useful.

## One snapshot, one intent

Every snapshot should answer a single question. Name it accordingly:

- `before-migration-2026-05-26`
- `baseline-e2e`
- `failing-checkout-bug-1342`

If you cannot finish the sentence "this snapshot exists so we can ..." in a
single line, the snapshot is doing too much. Split it.

## Check in the manifest, not the data

The data files inside a snapshot can be large and noisy. Commit
`manifest.json` only; treat the row JSON like build output. CI rebuilds
the snapshot from a stable seed before running the tests that need it.

`.gitignore` should contain:

```
snapshots/*/*.json
!snapshots/*/manifest.json
```

The manifest is small, deterministic and answers "what changed" without
producing a 20k-line diff.

## Verify on load

`Snapshotter.load()` checks the sha256 of every data file against the
checksum stored in the manifest. A mismatch throws `SnapshotError` and
refuses to load. Do not catch and ignore that error: it is the contract
that lets you trust the data.

## Rotate, do not stockpile

Old snapshots are tempting to keep "just in case". They almost always
reflect an older schema and break the moment you try to restore them.
Either:

- Re-create a fresh snapshot from a seed run, or
- Delete the snapshot when the related work merges.

If a snapshot survives more than a release cycle without being touched,
that is a signal that nobody knows what it is for.

## Use restore as the gate, not seed

For long-running E2E suites, restoring a pre-built snapshot is much faster
than running the full seed. Run the seed once in CI, snapshot the result,
then have your test workers restore that snapshot at the start of each
shard. The seed becomes part of the build step, not the test step.
