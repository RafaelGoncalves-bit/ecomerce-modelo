CREATE TABLE site_content (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  body TEXT NOT NULL CHECK (json_valid(body) AND length(CAST(body AS BLOB)) <= 16384),
  version TEXT NOT NULL CHECK (length(version) = 36)
) STRICT;
