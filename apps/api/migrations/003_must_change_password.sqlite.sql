-- Lux API: cambio de contraseña obligatorio (SQLite).
-- users.must_change_password = 1 cuando un administrador pone una contraseña temporal (admin.php o install.php):
-- la sesión solo sirve para cambiarla (ver App::mustChangeGate). Idempotente: el migrador ignora la columna duplicada.
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;
