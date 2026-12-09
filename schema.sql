CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Secret Santa',
  host_token TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS participants (
  room_id TEXT NOT NULL,
  name TEXT NOT NULL,
  norm TEXT NOT NULL,
  giftee TEXT NOT NULL,
  revealed_at INTEGER,
  PRIMARY KEY (room_id, norm),
  FOREIGN KEY (room_id) REFERENCES rooms(id)
);
