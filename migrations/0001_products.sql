CREATE TABLE products (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 100),
  category TEXT NOT NULL CHECK (length(category) BETWEEN 2 AND 60),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 500),
  price_in_cents INTEGER NOT NULL CHECK (price_in_cents BETWEEN 1 AND 99999999),
  alt TEXT NOT NULL CHECK (length(alt) BETWEEN 2 AND 150),
  image_type TEXT NOT NULL CHECK (image_type IN ('image/webp', 'image/jpeg', 'image/png')),
  image_bytes BLOB NOT NULL CHECK (length(image_bytes) BETWEEN 1 AND 512000),
  created_at INTEGER NOT NULL
) STRICT;
