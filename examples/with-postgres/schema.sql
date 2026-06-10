DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id          uuid PRIMARY KEY,
  email       text UNIQUE NOT NULL,
  name        text NOT NULL,
  role        text NOT NULL,
  age         integer NOT NULL,
  active      boolean NOT NULL,
  "createdAt" timestamptz NOT NULL
);

CREATE TABLE products (
  id           uuid PRIMARY KEY,
  sku          text NOT NULL,
  name         text NOT NULL,
  description  text NOT NULL,
  "priceCents" integer NOT NULL,
  currency     text NOT NULL,
  stock        integer NOT NULL,
  category     text NOT NULL,
  active       boolean NOT NULL
);

CREATE TABLE orders (
  id          uuid PRIMARY KEY,
  number      text NOT NULL,
  "userId"    uuid NOT NULL,
  status      text NOT NULL,
  items       jsonb NOT NULL,
  "totalCents" integer NOT NULL,
  currency    text NOT NULL,
  "placedAt"  timestamptz NOT NULL
);

CREATE INDEX orders_user_idx ON orders ("userId");
