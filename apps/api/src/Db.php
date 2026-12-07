<?php
declare(strict_types=1);

namespace Lux;

use PDO;
use PDOStatement;

/** Acceso a la base de datos: PDO con SQLite (desarrollo y pruebas) o MySQL/MariaDB (producción). */
final class Db
{
    private static ?PDO $pdo = null;
    private static bool $inTx = false;

    public static function driver(): string
    {
        return strtolower((string) Config::get('db.driver', 'mysql')) === 'sqlite' ? 'sqlite' : 'mysql';
    }

    public static function isSqlite(): bool
    {
        return self::driver() === 'sqlite';
    }

    public static function pdo(): PDO
    {
        if (self::$pdo !== null) {
            return self::$pdo;
        }
        $opts = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        if (self::isSqlite()) {
            $path = Config::path((string) Config::get('db.path')) ?? throw new \RuntimeException('Falta db.path para SQLite');
            $dir = dirname($path);
            if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
                throw new \RuntimeException("No se pudo crear el directorio $dir");
            }
            $pdo = new PDO('sqlite:' . $path, null, null, $opts);
            $pdo->exec('PRAGMA busy_timeout = 8000');
            $pdo->exec('PRAGMA foreign_keys = ON');
            $pdo->exec('PRAGMA journal_mode = WAL');
            $pdo->exec('PRAGMA synchronous = NORMAL');
        } else {
            $dsn = sprintf(
                'mysql:host=%s;port=%d;dbname=%s;charset=%s',
                Config::get('db.host'), (int) Config::get('db.port', 3306), Config::get('db.name'),
                (string) Config::get('db.charset', 'utf8mb4')
            );
            // Una sola sentencia por llamada: aunque algún día se colara una inyección, no se podrían apilar consultas.
            if (class_exists('Pdo\\Mysql') && defined('Pdo\\Mysql::ATTR_MULTI_STATEMENTS')) {
                $opts[constant('Pdo\\Mysql::ATTR_MULTI_STATEMENTS')] = false;
            } elseif (defined('PDO::MYSQL_ATTR_MULTI_STATEMENTS')) {
                $opts[constant('PDO::MYSQL_ATTR_MULTI_STATEMENTS')] = false;
            }
            $pdo = new PDO($dsn, (string) Config::get('db.user'), (string) Config::get('db.pass'), $opts);
            // Modo estricto explícito (no depender del de Hostinger): un valor demasiado largo o con bytes no
            // válidos en utf8mb4 da error en vez de truncarse o alterarse en silencio.
            $pdo->exec("SET SESSION sql_mode = 'STRICT_ALL_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ZERO_DATE,NO_ZERO_IN_DATE,NO_ENGINE_SUBSTITUTION'");
            $pdo->exec("SET time_zone = '+00:00'");
        }
        return self::$pdo = $pdo;
    }

    public static function reset(): void
    {
        self::$pdo = null;
        self::$inTx = false;
    }

    /** @param array<int|string,mixed> $params */
    public static function q(string $sql, array $params = []): PDOStatement
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st;
    }

    /** @param array<int|string,mixed> $params */
    public static function one(string $sql, array $params = []): ?array
    {
        $r = self::q($sql, $params)->fetch();
        return $r === false ? null : $r;
    }

    /** @param array<int|string,mixed> $params */
    public static function all(string $sql, array $params = []): array
    {
        return self::q($sql, $params)->fetchAll();
    }

    public static function begin(): void
    {
        if (self::isSqlite()) {
            self::pdo()->exec('BEGIN IMMEDIATE'); // bloqueo de escritura desde el principio
        } else {
            self::pdo()->beginTransaction();
        }
        self::$inTx = true;
    }

    public static function commit(): void
    {
        if (self::isSqlite()) {
            self::pdo()->exec('COMMIT');
        } else {
            self::pdo()->commit();
        }
        self::$inTx = false;
    }

    public static function rollback(): void
    {
        if (!self::$inTx) {
            return;
        }
        try {
            if (self::isSqlite()) {
                self::pdo()->exec('ROLLBACK');
            } else {
                self::pdo()->rollBack();
            }
        } finally {
            self::$inTx = false;
        }
    }

    /** Fila del usuario con bloqueo de escritura (SELECT ... FOR UPDATE en MySQL; en SQLite ya hay BEGIN IMMEDIATE). */
    public static function lockUser(int $userId): ?array
    {
        return self::one('SELECT * FROM users WHERE id = ?' . (self::isSqlite() ? '' : ' FOR UPDATE'), [$userId]);
    }

    /** Ejecuta $fn dentro de una transacción. */
    public static function transaction(callable $fn): mixed
    {
        self::begin();
        try {
            $r = $fn();
            self::commit();
            return $r;
        } catch (\Throwable $e) {
            self::rollback();
            throw $e;
        }
    }
}
