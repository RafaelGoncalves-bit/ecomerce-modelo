CREATE TABLE admin_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL CHECK (length(token_hash) = 64),
  expires_at INTEGER NOT NULL CHECK (expires_at > 0)
) STRICT;

CREATE INDEX admin_sessions_expiration ON admin_sessions (expires_at);

CREATE TABLE admin_login_attempts (
  client_key TEXT NOT NULL CHECK (length(client_key) = 64),
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts > 0),
  PRIMARY KEY (client_key, window_start)
) STRICT;

CREATE INDEX admin_login_attempts_window ON admin_login_attempts (window_start);
