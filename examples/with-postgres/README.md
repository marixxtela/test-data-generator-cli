# With Postgres

End-to-end example that boots a disposable Postgres in Docker, applies a
schema, seeds it with `qa-data` and runs a Vitest assertion against the
result. Use this as the template for adding qa-data to a real project.

```bash
cd examples/with-postgres
docker compose up -d
psql "$DATABASE_URL" -f schema.sql
npm install
npm run seed
npm test
```

Tear down with `docker compose down -v` when you are done.
