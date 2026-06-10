import { z } from 'zod';

import { defineFactory } from '../core/factory.js';

export const ProductSchema = z.object({
  id: z.string().uuid(),
  sku: z.string().min(4),
  name: z.string().min(1),
  description: z.string().min(1),
  priceCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  stock: z.number().int().nonnegative(),
  category: z.enum(['electronics', 'clothing', 'home', 'sports', 'books', 'toys']),
  active: z.boolean(),
});

export type Product = z.infer<typeof ProductSchema>;

export const productFactory = defineFactory({
  name: 'product',
  schema: ProductSchema,
  build: (overrides, { faker, sequence }) => ({
    id: faker.string.uuid(),
    sku: `SKU-${String(sequence).padStart(6, '0')}-${faker.string.alphanumeric({ length: 4, casing: 'upper' })}`,
    name: faker.commerce.productName(),
    description: faker.commerce.productDescription(),
    priceCents: faker.number.int({ min: 99, max: 99_999 }),
    currency: 'USD',
    stock: faker.number.int({ min: 0, max: 500 }),
    category: faker.helpers.arrayElement([
      'electronics',
      'clothing',
      'home',
      'sports',
      'books',
      'toys',
    ] as const),
    active: true,
    ...overrides,
  }),
  traits: {
    outOfStock: (p) => ({ ...p, stock: 0 }),
    discontinued: (p) => ({ ...p, active: false, stock: 0 }),
    premium: (p, { faker }) => ({
      ...p,
      priceCents: faker.number.int({ min: 50_000, max: 500_000 }),
    }),
    free: (p) => ({ ...p, priceCents: 0 }),
  },
});
