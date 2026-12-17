CREATE TABLE IF NOT EXISTS public_feed_cache (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  next_check INTEGER NOT NULL,
  last_attempt INTEGER,
  status TEXT NOT NULL
);
