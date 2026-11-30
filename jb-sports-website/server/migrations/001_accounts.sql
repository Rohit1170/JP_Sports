-- Customer accounts and email sign-in.
-- Times are Unix milliseconds (INTEGER): small, fast to compare and index, easy to convert.

CREATE TABLE users (
  id            INTEGER PRIMARY KEY,                 -- internal; never sent to the browser
  public_id     TEXT    NOT NULL UNIQUE,             -- random id the browser sees ("u_…")
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT    NOT NULL DEFAULT '',
  phone         TEXT    NOT NULL DEFAULT '',
  dob           TEXT    NOT NULL DEFAULT '',          -- YYYY-MM-DD
  gender        TEXT    NOT NULL DEFAULT '',
  sport         TEXT    NOT NULL DEFAULT '',          -- favourite sport (category slug)
  prefs         TEXT    NOT NULL DEFAULT '{}',        -- JSON: { sms, email, offers }
  email_verified_at INTEGER,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  last_login_at INTEGER
);

-- One-time sign-in codes. Only a keyed hash of the code is stored, never the code itself.
CREATE TABLE login_codes (
  id         INTEGER PRIMARY KEY,
  email      TEXT    NOT NULL COLLATE NOCASE,
  code_hash  TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  used_at    INTEGER,
  ip         TEXT
);
CREATE INDEX login_codes_by_email ON login_codes (email, created_at DESC);
CREATE INDEX login_codes_by_expiry ON login_codes (expires_at);

-- Signed-in browsers. The cookie holds a random token; only its SHA-256 is stored,
-- so a copy of the database can't be used to sign in as anyone.
CREATE TABLE sessions (
  token_hash   TEXT    PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  ip           TEXT,
  user_agent   TEXT
) WITHOUT ROWID;
CREATE INDEX sessions_by_user ON sessions (user_id);
CREATE INDEX sessions_by_expiry ON sessions (expires_at);
