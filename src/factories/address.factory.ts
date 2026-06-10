import { z } from 'zod';

import { defineFactory } from '../core/factory.js';

export const AddressSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().optional(),
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  postalCode: z.string().min(1),
  country: z.string().length(2),
  isDefault: z.boolean(),
});

export type Address = z.infer<typeof AddressSchema>;

export const addressFactory = defineFactory({
  name: 'address',
  schema: AddressSchema,
  build: (overrides, { faker }) => ({
    id: faker.string.uuid(),
    userId: undefined,
    line1: faker.location.streetAddress(),
    line2: undefined,
    city: faker.location.city(),
    state: faker.location.state({ abbreviated: true }),
    postalCode: faker.location.zipCode(),
    country: faker.location.countryCode('alpha-2'),
    isDefault: false,
    ...overrides,
  }),
  traits: {
    default: (a) => ({ ...a, isDefault: true }),
    apartment: (a, { faker }) => ({
      ...a,
      line2: `Apt ${faker.number.int({ min: 1, max: 9999 })}`,
    }),
    brazilian: (a) => ({ ...a, country: 'BR' }),
  },
});
