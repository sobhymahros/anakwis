-- أنا كويس pairing backend (D1). Ciphertext only; phone numbers and device
-- secrets are stored as SHA-256 hashes.
CREATE TABLE IF NOT EXISTS patients (
  id          TEXT PRIMARY KEY,
  phone_hash  TEXT UNIQUE NOT NULL,
  secret_hash TEXT NOT NULL,
  salt        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS codes (
  code       TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  token      TEXT NOT NULL,
  used       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tokens (
  token_hash TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  revoked    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS snapshots (
  patient_id TEXT PRIMARY KEY,
  blob       TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
