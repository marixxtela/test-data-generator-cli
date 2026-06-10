import { z } from 'zod';

import { defineFactory } from '../core/factory.js';

const REF_DATE = new Date('2026-01-01T00:00:00.000Z');

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(['admin', 'manager', 'user', 'guest']),
  age: z.number().int().min(13).max(120),
  active: z.boolean(),
  createdAt: z.string().datetime(),
});

export type User = z.infer<typeof UserSchema>;

export const userFactory = defineFactory({
  name: 'user',
  schema: UserSchema,
  build: (overrides, { faker, sequence }) => ({
    id: faker.string.uuid(),
    email: faker.internet.email({ provider: `example-${sequence}.test` }).toLowerCase(),
    name: faker.person.fullName(),
    role: 'user' as const,
    age: faker.number.int({ min: 18, max: 80 }),
    active: true,
    createdAt: faker.date.past({ years: 2, refDate: REF_DATE }).toISOString(),
    ...overrides,
  }),
  traits: {
    admin: (u) => ({ ...u, role: 'admin' as const }),
    manager: (u) => ({ ...u, role: 'manager' as const }),
    guest: (u) => ({ ...u, role: 'guest' as const, active: false }),
    inactive: (u) => ({ ...u, active: false }),
    minor: (u, ctx) => ({ ...u, age: ctx.faker.number.int({ min: 13, max: 17 }) }),
    senior: (u, ctx) => ({ ...u, age: ctx.faker.number.int({ min: 65, max: 95 }) }),
  },
});
