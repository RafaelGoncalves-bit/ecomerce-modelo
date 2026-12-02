CREATE TABLE store_integrations (
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('mercado_pago', 'correios')),
  sealed TEXT NOT NULL,
  metadata TEXT NOT NULL CHECK (json_valid(metadata)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (store_id, provider)
) STRICT;

CREATE TABLE mercado_pago_authorizations (
  state_hash TEXT PRIMARY KEY NOT NULL,
  browser_hash TEXT NOT NULL,
  session_hash TEXT NOT NULL REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
  store_id TEXT NOT NULL UNIQUE REFERENCES stores(id) ON DELETE CASCADE,
  sealed TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  claimed INTEGER NOT NULL DEFAULT 0 CHECK (claimed IN (0, 1))
) STRICT;
