import type { Factory } from '../core/factory.js';

import { addressFactory } from './address.factory.js';
import { orderFactory } from './order.factory.js';
import { productFactory } from './product.factory.js';
import { userFactory } from './user.factory.js';

export { userFactory, UserSchema, type User } from './user.factory.js';
export { addressFactory, AddressSchema, type Address } from './address.factory.js';
export { productFactory, ProductSchema, type Product } from './product.factory.js';
export {
  orderFactory,
  OrderSchema,
  OrderItemSchema,
  type Order,
  type OrderItem,
} from './order.factory.js';

export const builtInFactories: ReadonlyArray<Factory<unknown>> = [
  userFactory,
  addressFactory,
  productFactory,
  orderFactory,
] as ReadonlyArray<Factory<unknown>>;
