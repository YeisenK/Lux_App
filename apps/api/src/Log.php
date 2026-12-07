<?php
declare(strict_types=1);

namespace Lux;

final class Log
{
    public static function error(string $msg, ?\Throwable $e = null): void
    {
        $line = '[' . gmdate('c') . '] ' . $msg;
        if ($e !== null) {
            $line .= ' | ' . get_class($e) . ': ' . $e->getMessage() . ' en ' . basename($e->getFile()) . ':' . $e->getLine();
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
}
