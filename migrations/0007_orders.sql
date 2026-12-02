CREATE TABLE orders (
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  id TEXT NOT NULL CHECK (length(id) = 36),
  customer_name TEXT NOT NULL CHECK (length(customer_name) BETWEEN 2 AND 100),
  customer_phone TEXT NOT NULL DEFAULT '' CHECK (length(customer_phone) = 0 OR length(customer_phone) BETWEEN 8 AND 15),
  notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 500),
  items TEXT NOT NULL CHECK (json_valid(items) AND json_type(items) = 'array' AND json_array_length(items) BETWEEN 1 AND 20),
  total_in_cents INTEGER NOT NULL CHECK (total_in_cents BETWEEN 1 AND 197999998020),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid')),
  version TEXT NOT NULL CHECK (length(version) = 36),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (store_id, id)
) STRICT;

CREATE INDEX orders_store_created ON orders (store_id, created_at DESC, id DESC);
CREATE INDEX orders_store_status_created ON orders (store_id, status, created_at DESC, id DESC);
