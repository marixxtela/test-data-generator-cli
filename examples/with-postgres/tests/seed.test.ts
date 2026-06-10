import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';

let db: Client;

beforeAll(async () => {
  db = new Client({
    connectionString: process.env.DATABASE_URL ?? 'postgres://qa:qa@localhost:5432/qa_test',
  });
  await db.connect();
});

afterAll(async () => {
  await db.end();
});

describe('Postgres seed', () => {
  it('inserts 105 users including 5 admins', async () => {
    const { rows: counts } = await db.query<{ role: string; count: string }>(
      'SELECT role, COUNT(*)::text AS count FROM users GROUP BY role',
    );
    const byRole = Object.fromEntries(counts.map((c) => [c.role, Number(c.count)]));
    expect(byRole['admin']).toBe(5);
    expect(Object.values(byRole).reduce((a, b) => a + b, 0)).toBe(105);
  });

  it('inserts 200 products', async () => {
    const { rows } = await db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM products',
    );
    expect(Number(rows[0]!.total)).toBe(200);
  });

  it('every order total matches the sum of its items', async () => {
    const { rows } = await db.query<{
      id: string;
      total: number;
      items: Array<{ quantity: number; unitPriceCents: number }>;
    }>('SELECT id, "totalCents" AS total, items FROM orders');
    for (const row of rows) {
      const sum = row.items.reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);
      expect(row.total).toBe(sum);
    }
  });
});
