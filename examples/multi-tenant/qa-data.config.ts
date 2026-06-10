import { defineConfig } from 'qa-data';
import { userFactory, productFactory } from 'qa-data/factories';

const ACME = '11111111-1111-1111-1111-111111111111';
const GLOBEX = '22222222-2222-2222-2222-222222222222';

export default defineConfig({
  database: {
    client: 'better-sqlite3',
    connection: { filename: './tenants.sqlite' },
  },
  factories: [userFactory, productFactory],
  seeds: [
    { factory: 'user', count: 50, table: 'users', overrides: { tenant_id: ACME } },
    { factory: 'user', count: 50, table: 'users', overrides: { tenant_id: GLOBEX } },
    { factory: 'user', count: 3, table: 'users', trait: 'admin', overrides: { tenant_id: ACME } },
    { factory: 'product', count: 100, table: 'products', overrides: { tenant_id: ACME } },
    { factory: 'product', count: 100, table: 'products', overrides: { tenant_id: GLOBEX } },
  ],
});
