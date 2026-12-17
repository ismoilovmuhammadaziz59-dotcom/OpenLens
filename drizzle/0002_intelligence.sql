CREATE TABLE IF NOT EXISTS intelligence (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('contract','reference','budget','line')),
  payload TEXT NOT NULL
);
