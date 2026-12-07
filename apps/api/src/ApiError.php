<?php
declare(strict_types=1);

namespace Lux;

/** Error controlado de la API: se convierte en `{ error, message }` con su código HTTP. */
final class ApiError extends \RuntimeException
{
    /**
     * @param array<string,mixed> $extra
     * @param array<string,string> $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly array $extra = [],
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }
}
