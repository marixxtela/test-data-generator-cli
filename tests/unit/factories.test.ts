import { describe, expect, it } from 'vitest';

import {
  addressFactory,
  AddressSchema,
  orderFactory,
  OrderSchema,
  productFactory,
  ProductSchema,
  userFactory,
  UserSchema,
} from '../../src/factories/index.js';

describe('built-in factories', () => {
  it('user factory passes its schema', () => {
    const parsed = UserSchema.safeParse(userFactory.build());
    expect(parsed.success).toBe(true);
  });

  it('user.admin trait sets role=admin', () => {
    expect(userFactory.with('admin').build().role).toBe('admin');
  });

  it('user.minor trait keeps age between 13 and 17', () => {
    for (let i = 0; i < 20; i += 1) {
      const u = userFactory.with('minor').build();
      expect(u.age).toBeGreaterThanOrEqual(13);
      expect(u.age).toBeLessThanOrEqual(17);
    }
  });

  it('address factory passes its schema', () => {
    expect(AddressSchema.safeParse(addressFactory.build()).success).toBe(true);
  });

  it('product factory passes its schema', () => {
    expect(ProductSchema.safeParse(productFactory.build()).success).toBe(true);
  });

  it('product.outOfStock trait zeroes stock', () => {
    expect(productFactory.with('outOfStock').build().stock).toBe(0);
  });

  it('order factory passes its schema', () => {
    expect(OrderSchema.safeParse(orderFactory.build()).success).toBe(true);
  });

  it('order total matches the sum of items', () => {
    const order = orderFactory.build();
    const sum = order.items.reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);
    expect(order.totalCents).toBe(sum);
  });

  it('order.cancelled zeroes the total', () => {
    expect(orderFactory.with('cancelled').build().totalCents).toBe(0);
  });

  it.each(['paid', 'shipped', 'delivered', 'refunded', 'bigBasket'] as const)(
    'order.%s trait is a valid build',
    (trait) => {
      expect(() => orderFactory.with(trait).build()).not.toThrow();
    },
  );

  it.each(['discontinued', 'premium', 'free'] as const)(
    'product.%s trait is a valid build',
    (trait) => {
      expect(() => productFactory.with(trait).build()).not.toThrow();
    },
  );

  it.each(['default', 'apartment', 'brazilian'] as const)(
    'address.%s trait is a valid build',
    (trait) => {
      expect(() => addressFactory.with(trait).build()).not.toThrow();
    },
  );

  it.each(['manager', 'guest', 'inactive', 'senior'] as const)(
    'user.%s trait is a valid build',
    (trait) => {
      expect(() => userFactory.with(trait).build()).not.toThrow();
    },
  );
});
