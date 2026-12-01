CREATE TABLE IF NOT EXISTS iptv_location_pairing (
  token_hash TEXT PRIMARY KEY,
  receiver_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  payload TEXT
);
CREATE INDEX IF NOT EXISTS idx_iptv_location_pairing_expiry ON iptv_location_pairing(expires_at);
