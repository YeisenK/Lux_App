<?php
declare(strict_types=1);

namespace Lux;

final class Log
{
    public static function error(string $msg, ?\Throwable $e = null): void
    {
        $line = '[' . gmdate('c') . '] ' . self::oneLine($msg);
        if ($e !== null) {
            $line .= ' | ' . get_class($e) . ': ' . self::oneLine($e->getMessage()) . ' en ' . basename($e->getFile()) . ':' . $e->getLine();
            if (Config::isDev()) {
                $line .= "\n" . $e->getTraceAsString();
            }
        }
        $file = Config::path((string) Config::get('log_file'));
        if ($file !== null) {
            $dir = dirname($file);
            if (!is_dir($dir)) {
                @mkdir($dir, 0750, true);
            }
            if (@file_put_contents($file, $line . "\n", FILE_APPEND | LOCK_EX) !== false) {
                return;
            }
        }
        error_log($line);
    }

    /** Escapa saltos de línea y controles (la ruta o un mensaje externo no pueden falsificar entradas del log). */
    private static function oneLine(string $s): string
    {
        $s = strtr($s, ["\r" => '\r', "\n" => '\n']);
        return preg_replace('/[\x00-\x08\x0B-\x1F\x7F]/', '?', $s) ?? $s;
    }
}
