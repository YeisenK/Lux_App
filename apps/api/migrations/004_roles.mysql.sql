-- Lux API: roles de cuenta (user | educator | admin), solicitudes de educador y registro de auditoría (MySQL/MariaDB).
-- Se aplica a mano (php migrate.php o install.php). El código tolera que NO esté aplicada (todos son «user» y
-- /admin y /educator responden 503 migration_pending). Idempotente: el migrador ignora las columnas duplicadas.
ALTER TABLE users ADD COLUMN role VARCHAR(16) NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN role_granted_at BIGINT NULL;
ALTER TABLE users ADD COLUMN role_granted_by BIGINT NULL;

CREATE TABLE IF NOT EXISTS educator_requests (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  institution VARCHAR(190) NOT NULL,
  level VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'pending',
  note TEXT NULL,
  created_at BIGINT NOT NULL,
  decided_at BIGINT NULL,
  decided_by BIGINT NULL,
  PRIMARY KEY (id),
  KEY idx_edreq_user (user_id, status),
  KEY idx_edreq_status (status, created_at),
  CONSTRAINT fk_edreq_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sin claves foráneas: el registro sobrevive al borrado de las cuentas (solo guarda ids, nunca contraseñas ni datos sincronizados).
CREATE TABLE IF NOT EXISTS audit_log (
  id BIGINT NOT NULL AUTO_INCREMENT,
  actor_id BIGINT NULL,
  action VARCHAR(40) NOT NULL,
  target_user_id BIGINT NULL,
  detail TEXT NULL,
  ip VARCHAR(64) NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (id),
  KEY idx_audit_created (created_at),
  KEY idx_audit_target (target_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
