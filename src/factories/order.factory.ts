import { z } from 'zod';

import { defineFactory } from '../core/factory.js';

const REF_DATE = new Date('2026-01-01T00:00:00.000Z');

export const OrderItemSchema = z.object({
  productId: z.string().uuid(),
  sku: z.string().min(4),
  quantity: z.number().int().positive(),
  unitPriceCents: z.number().int().nonnegative(),
});

export const OrderSchema = z.object({
  id: z.string().uuid(),
  number: z.string().regex(/^ORD-\d{8}$/),
  userId: z.string().uuid(),
  status: z.enum(['pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded']),
  items: z.array(OrderItemSchema).min(1),
  totalCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  placedAt: z.string().datetime(),
});

export type OrderItem = z.infer<typeof OrderItemSchema>;
export type Order = z.infer<typeof OrderSchema>;

function totalOf(items: OrderItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
}

export const orderFactory = defineFactory({
  name: 'order',
  schema: OrderSchema,
  build: (overrides, { faker, sequence }) => {
    const items: OrderItem[] = Array.from({ length: faker.number.int({ min: 1, max: 4 }) }, () => ({
      productId: faker.string.uuid(),
      sku: `SKU-${faker.string.alphanumeric({ length: 6, casing: 'upper' })}`,
      quantity: faker.number.int({ min: 1, max: 5 }),
      unitPriceCents: faker.number.int({ min: 199, max: 49_900 }),
    }));
    return {
      id: faker.string.uuid(),
      number: `ORD-${String(10_000_000 + sequence).slice(-8)}`,
      userId: faker.string.uuid(),
      status: 'pending' as const,
      items,
      totalCents: totalOf(items),
      currency: 'USD',
      placedAt: faker.date.recent({ days: 30, refDate: REF_DATE }).toISOString(),
      ...overrides,
    };
  },
  traits: {
    paid: (o) => ({ ...o, status: 'paid' as const }),
    shipped: (o) => ({ ...o, status: 'shipped' as const }),
    delivered: (o) => ({ ...o, status: 'delivered' as const }),
    cancelled: (o) => ({ ...o, status: 'cancelled' as const, totalCents: 0 }),
    refunded: (o) => ({ ...o, status: 'refunded' as const }),
    bigBasket: (o, { faker }) => {
      const items: OrderItem[] = Array.from(
        { length: faker.number.int({ min: 8, max: 15 }) },
        () => ({
          productId: faker.string.uuid(),
          sku: `SKU-${faker.string.alphanumeric({ length: 6, casing: 'upper' })}`,
          quantity: faker.number.int({ min: 1, max: 5 }),
          unitPriceCents: faker.number.int({ min: 199, max: 49_900 }),
        }),
      );
      return { ...o, items, totalCents: totalOf(items) };
    },
  },
});
