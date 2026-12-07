<?php
declare(strict_types=1);

namespace Lux;

/** Aplica las migraciones `NNN_nombre.<dialecto>.sql` pendientes (idempotentes y registradas en schema_migrations). */
final class Migrator
{
    /** @return list<string> nombres de las migraciones aplicadas ahora */
    public static function run(string $dir): array
    {
        $pdo = Db::pdo();
        $dialect = Db::driver();
        $pdo->exec(
            $dialect === 'sqlite'
                ? 'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)'
                : 'CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(190) NOT NULL PRIMARY KEY, applied_at BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );
        $done = array_column(Db::all('SELECT name FROM schema_migrations'), 'name');
        $files = glob($dir . '/*.' . $dialect . '.sql') ?: [];
        sort($files);
        $applied = [];
        foreach ($files as $f) {
            $name = basename($f, '.' . $dialect . '.sql');
            if (in_array($name, $done, true)) {
                continue;
            }
            foreach (self::statements((string) file_get_contents($f)) as $sql) {
                try {
                    $pdo->exec($sql); // DDL fijo del repositorio, sin datos externos
                } catch (\PDOException $e) {
                    // Idempotencia de ADD COLUMN (ni SQLite ni MySQL tienen «IF NOT EXISTS» para columnas):
                    // si la columna ya existe, la sentencia ya estaba aplicada.
                    if (!self::isDuplicateColumn($sql, $e)) {
                        throw $e;
                    }
                }
            }
            Db::q('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', [$name, time()]);
            $applied[] = $name;
        }
        return $applied;
    }

    private static function isDuplicateColumn(string $sql, \PDOException $e): bool
    {
        if (!preg_match('/^\s*ALTER\s+TABLE\s+\S+\s+ADD\s+COLUMN\b/i', $sql)) {
            return false;
        }
        // MySQL/MariaDB: error 1060 «Duplicate column name»; SQLite: «duplicate column name».
        return (int) ($e->errorInfo[1] ?? 0) === 1060 || stripos($e->getMessage(), 'duplicate column name') !== false;
    }

    /** @return list<string> */
    private static function statements(string $sql): array
    {
        $sql = str_replace("\r\n", "\n", $sql);
        $sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;
        return array_values(array_filter(array_map('trim', explode(";\n", $sql)), static fn (string $s) => $s !== ''));
    }
}
