ALTER TABLE products ADD COLUMN image_version TEXT NOT NULL DEFAULT 'initial';

CREATE TABLE site_images (
  slot TEXT PRIMARY KEY NOT NULL CHECK (slot IN ('hero', 'story')),
  alt TEXT NOT NULL CHECK (length(alt) BETWEEN 2 AND 150),
  image_type TEXT NOT NULL CHECK (image_type IN ('image/webp', 'image/jpeg', 'image/png')),
  image_bytes BLOB NOT NULL CHECK (length(image_bytes) BETWEEN 1 AND 512000),
  image_version TEXT NOT NULL
) STRICT;
