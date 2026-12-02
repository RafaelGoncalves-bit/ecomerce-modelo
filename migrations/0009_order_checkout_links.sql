CREATE TABLE order_checkout_links (
  store_id TEXT NOT NULL,
  order_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  live_mode INTEGER NOT NULL CHECK (live_mode IN (0, 1)),
  checkout_url TEXT,
  expires_at INTEGER NOT NULL DEFAULT 0,
  request_id TEXT NOT NULL,
  lease_until INTEGER NOT NULL,
  PRIMARY KEY (store_id, order_id),
  FOREIGN KEY (store_id, order_id) REFERENCES orders(store_id, id) ON DELETE CASCADE
) STRICT;
