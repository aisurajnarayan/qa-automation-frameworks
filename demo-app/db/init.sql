-- Demo Shop schema + seed data. Safe to run on every start (idempotent).
-- Demo data only: every account here is fake and uses the reserved .test domain.
-- Products that tests buy have large stock so repeated runs don't sell out; USB-C Hub (7) and
-- Mechanical Keyboard (0) stay small because tests check "not enough stock" and "sold out".

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('shopper', 'admin')),
  password_hash TEXT NOT NULL,
  avatar_name   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM users) THEN ALTER SEQUENCE users_id_seq RESTART WITH 101; END IF;
END $$;

CREATE TABLE IF NOT EXISTS products (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL UNIQUE,
  price    NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  discount INTEGER NOT NULL DEFAULT 0,
  stock    INTEGER NOT NULL CHECK (stock >= 0)
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'PAID',
  subtotal        NUMERIC(10, 2) NOT NULL,
  discount        NUMERIC(10, 2) NOT NULL DEFAULT 0,
  shipping        NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total           NUMERIC(10, 2) NOT NULL,
  ship_name       TEXT NOT NULL,
  ship_address    TEXT NOT NULL,
  ship_city       TEXT NOT NULL,
  ship_country    TEXT NOT NULL,
  delivery_date   DATE,
  shipping_method TEXT NOT NULL,
  gift_wrap       BOOLEAN NOT NULL DEFAULT false,
  promo_code      TEXT,
  card_last4      TEXT NOT NULL,          -- the simulated gateway never stores a full card number
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM orders) THEN ALTER SEQUENCE orders_id_seq RESTART WITH 5001; END IF;
END $$;

CREATE TABLE IF NOT EXISTS order_items (
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  name       TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  quantity   INTEGER NOT NULL,
  line_total NUMERIC(10, 2) NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

INSERT INTO products (id, name, price, discount, stock) VALUES
  (201, 'Wireless Mouse',      24.99, 10, 5000),
  (202, 'USB-C Hub',           39.00,  0,   7),
  (203, 'Mechanical Keyboard', 89.50, 15,   0),
  (204, 'Mouse Pad',            9.99,  5, 9000),
  (205, 'HD Webcam',           59.00, 20,  500),
  (206, 'Laptop Stand',        45.00,  0, 3000)
ON CONFLICT (id) DO NOTHING;
