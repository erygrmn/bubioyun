/* Veritabanı: Node'un yerleşik SQLite'ı (node:sqlite). Kurulum gerektirmez, tek dosya: server/data/oyun.db
   Tablolar barındırmaya geçerken PostgreSQL'e birebir taşınabilecek şekilde sade tutuldu. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Deneysel özellik uyarısını gizle (Node 22–23'te node:sqlite "experimental" olarak işaretli)
const emit = process.emitWarning;
process.emitWarning = (w, ...a) => (String(w).includes('SQLite') ? undefined : emit.call(process, w, ...a));
const { DatabaseSync } = require('node:sqlite');

function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;

    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY,
      name          TEXT NOT NULL,
      name_key      TEXT NOT NULL UNIQUE,          -- küçük harfli (tr) ad; benzersizlik için
      email         TEXT NOT NULL,
      email_key     TEXT NOT NULL UNIQUE,
      pw_hash       TEXT NOT NULL,                 -- scrypt$N$r$p$tuz$özet
      birth         TEXT NOT NULL,                 -- YYYY-MM-DD
      child         INTEGER NOT NULL DEFAULT 0,    -- 13 yaş altı: doğrulama kodu veliye gider
      parent_email  TEXT,
      marketing     INTEGER NOT NULL DEFAULT 0,
      status        TEXT NOT NULL DEFAULT 'pending', -- pending | active
      created_at    INTEGER NOT NULL,
      pw_changed_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verify_codes (
      user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      code_hash  TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      tries      INTEGER NOT NULL DEFAULT 0,
      sent_at    INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      used_at    INTEGER
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id          TEXT PRIMARY KEY,                -- herkese görünen kısa kimlik
      token_hash  TEXT NOT NULL UNIQUE,            -- çerezdeki belirtecin SHA-256 özeti
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at  INTEGER NOT NULL,
      last_seen   INTEGER NOT NULL,
      expires_at  INTEGER NOT NULL,
      persistent  INTEGER NOT NULL,
      user_agent  TEXT,
      ip          TEXT
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

    -- Üyenin tarayıcıdaki (localStorage) verilerinin sunucudaki kopyası. Anahtar başına bir satır.
    CREATE TABLE IF NOT EXISTS user_data (
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key        TEXT NOT NULL,
      value      TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, key)
    );

    -- Güvenlik kayıtları (giriş, şifre değişikliği, oturum kapatma...)
    CREATE TABLE IF NOT EXISTS security_log (
      id      INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      at      INTEGER NOT NULL,
      event   TEXT NOT NULL,
      detail  TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS security_log_user ON security_log(user_id, at);
  `);
  return db;
}

/* Küçük bir işlem (transaction) yardımcısı */
function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

module.exports = { open, tx };
