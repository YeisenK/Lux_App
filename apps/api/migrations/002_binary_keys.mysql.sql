-- Lux API: comparaciones exactas en las claves (MySQL/MariaDB). Idempotente (MODIFY deja el mismo resultado).
--
-- users.email: con utf8mb4_unicode_ci, «ｕ@x.com» (anchura completa), «ß» y «ss», o caracteres ignorables
-- comparaban IGUAL que la dirección ASCII: alias de la misma fila que esquivaban el límite de intentos por correo.
-- El correo se valida como ASCII y se guarda en minúsculas, así que basta una comparación binaria.
ALTER TABLE users MODIFY email VARCHAR(190) CHARACTER SET ascii COLLATE ascii_bin NOT NULL;

-- records.rkey: utf8mb4_bin rellena con espacios al comparar (PAD SPACE), así que «a» y «a » eran la misma
-- clave y una pisaba a la otra. VARBINARY compara byte a byte.
ALTER TABLE records MODIFY rkey VARBINARY(190) NOT NULL;
