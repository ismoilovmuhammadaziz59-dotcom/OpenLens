CREATE TABLE IF NOT EXISTS pilot_feedback (
  participant_key TEXT PRIMARY KEY,
  submitted_day TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('student','academic','journalist','civil','other')),
  task TEXT NOT NULL CHECK(task IN ('source','method','network')),
  completed INTEGER NOT NULL CHECK(completed IN (0,1)),
  clarity INTEGER NOT NULL CHECK(clarity BETWEEN 1 AND 5),
  understood INTEGER NOT NULL CHECK(understood IN (0,1)),
  duration TEXT NOT NULL CHECK(duration IN ('under2','2to5','5to10','over10')),
  consent_version TEXT NOT NULL CHECK(consent_version='pilot-v1')
);
