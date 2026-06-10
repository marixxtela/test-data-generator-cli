# Multi-tenant example

Two tenants, shared schema. The interesting trick is in `qa-data.config.ts`,
where the same user factory is reused with a different `tenantId` override
per task. Read the multi-tenant recipe before adapting this to your code:

- [docs/recipes/multi-tenant.md](../../docs/recipes/multi-tenant.md)

```bash
cd examples/multi-tenant
npm install
npm run seed
```

A SQLite database is created at `./tenants.sqlite`. Inspect it with the
sqlite CLI:

```bash
sqlite3 tenants.sqlite 'SELECT tenant_id, COUNT(*) FROM users GROUP BY tenant_id'
```
