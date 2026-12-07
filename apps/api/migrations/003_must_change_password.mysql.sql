-- Lux API: cambio de contraseña obligatorio (MySQL/MariaDB).
-- users.must_change_password = 1 cuando un administrador pone una contraseña temporal (admin.php o install.php):
-- la sesión solo sirve para cambiarla (ver App::mustChangeGate). Idempotente: el migrador ignora la columna duplicada
-- (MySQL no admite ADD COLUMN IF NOT EXISTS; MariaDB sí, pero así vale para los dos).
ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0;
