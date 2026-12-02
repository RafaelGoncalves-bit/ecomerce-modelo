CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL UNIQUE CHECK (length(username) BETWEEN 3 AND 64),
  email TEXT NOT NULL UNIQUE CHECK (length(email) BETWEEN 5 AND 254),
  password_hash TEXT NOT NULL CHECK (length(password_hash) = 64),
  password_salt TEXT NOT NULL CHECK (length(password_salt) = 32),
  role TEXT NOT NULL DEFAULT 'merchant' CHECK (role IN ('merchant', 'platform_admin')),
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE stores (
  id TEXT PRIMARY KEY NOT NULL,
  owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 2 AND 48),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 60),
  domain_mode TEXT NOT NULL DEFAULT 'platform' CHECK (domain_mode IN ('platform', 'custom')),
  custom_domain TEXT UNIQUE,
  custom_domain_status TEXT NOT NULL DEFAULT 'unconfigured' CHECK (custom_domain_status IN ('unconfigured', 'pending_dns', 'pending_ssl', 'active', 'error')),
  custom_hostname_id TEXT,
  custom_domain_error TEXT,
  whatsapp_number TEXT NOT NULL DEFAULT '',
  theme_primary TEXT NOT NULL DEFAULT '#963f2b' CHECK (length(theme_primary) = 7),
  theme_secondary TEXT NOT NULL DEFAULT '#26231e' CHECK (length(theme_secondary) = 7),
  theme_paper TEXT NOT NULL DEFAULT '#faf8f3' CHECK (length(theme_paper) = 7),
  theme_surface TEXT NOT NULL DEFAULT '#f0e7da' CHECK (length(theme_surface) = 7),
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE INDEX stores_owner_idx ON stores (owner_user_id);

INSERT INTO stores (
  id, owner_user_id, slug, name, domain_mode, custom_domain, custom_domain_status,
  whatsapp_number, is_default, created_at, updated_at
)
VALUES (
  'default-morada', NULL, 'morada', 'Morada', 'platform', NULL, 'unconfigured',
  '', 1, 0, 0
);

ALTER TABLE products ADD COLUMN store_id TEXT NOT NULL DEFAULT 'default-morada';
CREATE INDEX products_store_created ON products (store_id, created_at DESC, id DESC);

CREATE TABLE site_images_new (
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('hero', 'story')),
  alt TEXT NOT NULL CHECK (length(alt) BETWEEN 2 AND 150),
  image_type TEXT NOT NULL CHECK (image_type IN ('image/webp', 'image/jpeg', 'image/png')),
  image_bytes BLOB NOT NULL CHECK (length(image_bytes) BETWEEN 1 AND 512000),
  image_version TEXT NOT NULL,
  PRIMARY KEY (store_id, slot)
) STRICT;

INSERT INTO site_images_new (store_id, slot, alt, image_type, image_bytes, image_version)
SELECT 'default-morada', slot, alt, image_type, image_bytes, image_version
FROM site_images;

DROP TABLE site_images;
ALTER TABLE site_images_new RENAME TO site_images;

CREATE TABLE site_content_new (
  store_id TEXT PRIMARY KEY NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (json_valid(body) AND length(CAST(body AS BLOB)) <= 16384),
  version TEXT NOT NULL CHECK (length(version) = 36)
) STRICT;

INSERT INTO site_content_new (store_id, body, version)
SELECT 'default-morada', body, version
FROM site_content
WHERE id = 1;

DROP TABLE site_content;
ALTER TABLE site_content_new RENAME TO site_content;

DELETE FROM admin_sessions;
ALTER TABLE admin_sessions ADD COLUMN user_id TEXT;
ALTER TABLE admin_sessions ADD COLUMN active_store_id TEXT NOT NULL DEFAULT 'default-morada';
ALTER TABLE admin_sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'platform_admin' CHECK (role IN ('merchant', 'platform_admin'));
ALTER TABLE admin_sessions ADD COLUMN username TEXT NOT NULL DEFAULT 'admin';
