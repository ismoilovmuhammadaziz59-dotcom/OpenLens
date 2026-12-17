CREATE TABLE IF NOT EXISTS procurement (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  agency TEXT NOT NULL,
  period TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0)
);
