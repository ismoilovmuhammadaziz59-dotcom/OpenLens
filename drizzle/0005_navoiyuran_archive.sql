CREATE TABLE IF NOT EXISTS procurement_archive (
  snapshot TEXT NOT NULL,
  lot TEXT NOT NULL,
  period TEXT NOT NULL,
  date TEXT NOT NULL,
  amount REAL NOT NULL CHECK(amount > 0),
  supplier TEXT,
  search_text TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (snapshot, lot)
);
CREATE INDEX IF NOT EXISTS procurement_archive_period_date ON procurement_archive(snapshot, period, date DESC, lot);
