-- Lux API: roles de cuenta (user | educator | admin), solicitudes de educador y registro de auditoría (SQLite).
-- Se aplica a mano (php migrate.php o install.php). El código tolera que NO esté aplicada (todos son «user» y
-- /admin y /educator responden 503 migration_pending). Idempotente: el migrador ignora las columnas duplicadas.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN role_granted_at INTEGER NULL;
ALTER TABLE users ADD COLUMN role_granted_by INTEGER NULL;

CREATE TABLE IF NOT EXISTS educator_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  institution TEXT NOT NULL,
  level TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT NULL,
  created_at INTEGER NOT NULL,
  decided_at INTEGER NULL,
  decided_by INTEGER NULL
);
CREATE INDEX IF NOT EXISTS idx_edreq_user ON educator_requests (user_id, status);
CREATE INDEX IF NOT EXISTS idx_edreq_status ON educator_requests (status, created_at);

-- Sin claves foráneas: el registro sobrevive al borrado de las cuentas (solo guarda ids, nunca contraseñas ni datos sincronizados).
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER NULL,
  action TEXT NOT NULL,
  target_user_id INTEGER NULL,
  detail TEXT NULL,
  ip TEXT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_log (target_user_id);
