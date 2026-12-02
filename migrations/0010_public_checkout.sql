CREATE TABLE store_checkout_settings (
  store_id TEXT PRIMARY KEY NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  mode TEXT NOT NULL DEFAULT 'pickup' CHECK (mode IN ('pickup', 'fixed', 'correios')),
  fixed_price_in_cents INTEGER NOT NULL DEFAULT 0 CHECK (fixed_price_in_cents BETWEEN 0 AND 9999999),
  pickup_instructions TEXT NOT NULL DEFAULT '' CHECK (length(pickup_instructions) <= 300),
  weight_grams INTEGER NOT NULL DEFAULT 450 CHECK (weight_grams BETWEEN 1 AND 30000),
  length_cm INTEGER NOT NULL DEFAULT 20 CHECK (length_cm BETWEEN 11 AND 100),
  width_cm INTEGER NOT NULL DEFAULT 15 CHECK (width_cm BETWEEN 6 AND 100),
  height_cm INTEGER NOT NULL DEFAULT 10 CHECK (height_cm BETWEEN 1 AND 100),
  max_units INTEGER NOT NULL DEFAULT 5 CHECK (max_units BETWEEN 1 AND 99),
  CHECK (length_cm + width_cm + height_cm <= 200)
) STRICT;

ALTER TABLE orders ADD COLUMN channel TEXT NOT NULL DEFAULT 'manual' CHECK (channel IN ('manual', 'online'));
ALTER TABLE orders ADD COLUMN shipping_in_cents INTEGER NOT NULL DEFAULT 0 CHECK (shipping_in_cents BETWEEN 0 AND 9999999);
ALTER TABLE orders ADD COLUMN shipping_label TEXT NOT NULL DEFAULT '' CHECK (length(shipping_label) <= 60);

CREATE TABLE public_checkout_orders (
  store_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  external_reference TEXT NOT NULL UNIQUE,
  submission_digest TEXT NOT NULL,
  customer_email TEXT NOT NULL CHECK (length(customer_email) BETWEEN 5 AND 254),
  delivery TEXT CHECK (delivery IS NULL OR json_valid(delivery)),
  payment_id TEXT UNIQUE,
  test_approved INTEGER NOT NULL DEFAULT 0 CHECK (test_approved IN (0, 1)),
  PRIMARY KEY (store_id, order_id),
  FOREIGN KEY (store_id, order_id) REFERENCES orders(store_id, id) ON DELETE CASCADE
) STRICT;

CREATE TABLE checkout_rate_limits (
  bucket TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL CHECK (hits > 0),
  PRIMARY KEY (bucket, window_start)
) STRICT;

CREATE INDEX checkout_rate_limits_window ON checkout_rate_limits(window_start);
