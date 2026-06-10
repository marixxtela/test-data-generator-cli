# Changesets

This folder is managed by [changesets](https://github.com/changesets/changesets).

Every user-visible change should ship with a changeset. To create one:

```bash
npx changeset
```

Pick the affected packages, the bump type (`patch`, `minor`, `major`) and write
a one-line summary aimed at the consumer (not the implementer). The release
workflow opens a "Version Packages" PR that aggregates pending changesets and
publishes to npm when merged.
