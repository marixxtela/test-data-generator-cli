# Security policy

## Supported versions

Only the latest minor release is supported. Older versions receive
security patches at the maintainer's discretion.

## Reporting a vulnerability

Please report security issues privately rather than opening a public
issue. Send a message through GitHub Security Advisories on the
[qa-data repository](https://github.com/marixxtela/qa-data/security/advisories).
Include:

- A description of the issue and the impact you observed.
- A minimal reproduction, ideally a failing test.
- The version of qa-data you tested against and the Node version.

You should expect an acknowledgement within five business days and a fix
or mitigation plan within two weeks for confirmed issues. If you do not
hear back, please follow up through the same channel.

## What qualifies

The following are in scope:

- Code execution from a crafted config file or snapshot.
- Path traversal when writing or reading snapshots.
- Bypassing the production environment guard.
- Mass insertion that bypasses Zod validation.

The following are out of scope:

- Reports against transitive dependencies that have a published fix; open
  a regular issue or PR instead.
- Theoretical resource exhaustion when the caller controls `--count`.
- Configuration files that an attacker already has the ability to
  modify (we trust local config).

## Supply chain

Releases are published with npm provenance through the release workflow.
Verify a release with:

```bash
npm view qa-data dist.tarball
npm audit signatures
```
