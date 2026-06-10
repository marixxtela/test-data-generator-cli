import { defineConfig } from 'qa-data';
import { userFactory, productFactory, orderFactory } from 'qa-data/factories';

export default defineConfig({
  database: {
    client: 'pg',
    connection: process.env.DATABASE_URL ?? 'postgres://qa:qa@localhost:5432/qa_test',
  },
  factories: [userFactory, productFactory, orderFactory],
  seeds: [
    { factory: 'user', count: 100, table: 'users' },
    { factory: 'user', count: 5, table: 'users', trait: 'admin' },
    { factory: 'product', count: 200, table: 'products' },
    { factory: 'order', count: 150, table: 'orders' },
  ],
  snapshot: {
    dir: './snapshots',
    tables: ['users', 'products', 'orders'],
  },
  defaultSeed: 42,
});
