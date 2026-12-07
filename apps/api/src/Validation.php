<?php
declare(strict_types=1);

namespace Lux;

/** Validación de entradas en el servidor. */
final class Validation
{
    private const COMMON = [
        'password', 'password1', 'password123', '12345678', '123456789', '1234567890', '123123123', 'qwertyui',
        'qwertyuiop', 'qwerty123', 'abc12345', 'iloveyou', 'letmein1', 'contrasena', 'contraseña', 'contrasena1',
        '11111111', '00000000', 'admin123', 'welcome1', 'monkey123', 'dragon123', 'football', 'baseball',
        'passw0rd', 'p@ssw0rd', 'abcd1234', '1q2w3e4r', 'lux12345', 'luxlux12', 'biblia123', 'dios1234',
        'jesucristo', 'aaaaaaaa', 'usuario1', 'clave123', 'bienvenido',
    ];

    public static function fail(string $field, string $msg): never
    {
        throw new ApiError(422, 'validation_error', $msg, ['field' => $field]);
    }

    public static function email(mixed $v): string
    {
        if (!is_string($v)) {
            self::fail('email', 'Indica un correo electrónico.');
        }
        $e = strtolower(trim($v));
        if ($e === '' || strlen($e) > 190 || !filter_var($e, FILTER_VALIDATE_EMAIL)) {
            self::fail('email', 'El correo electrónico no es válido.');
        }
        return $e;
    }

    public static function password(mixed $v, ?string $email = null): string
    {
        $min = (int) Config::get('password.min_length', 8);
        $max = (int) Config::get('password.max_length', 128);
        if (!is_string($v) || strlen($v) < $min) {
            self::fail('password', "La contraseña debe tener al menos $min caracteres.");
        }
        if (strlen($v) > $max) {
            self::fail('password', "La contraseña no puede superar los $max caracteres.");
        }
        $low = strtolower($v);
        if (in_array($low, self::COMMON, true) || ($email !== null && $low === $email)) {
            self::fail('password', 'Esa contraseña es demasiado común. Elige otra.');
        }
        if (preg_match('/^(.)\1+$/s', $v)) {
            self::fail('password', 'Esa contraseña es demasiado simple. Elige otra.');
        }
        return $v;
    }

    public static function name(mixed $v): ?string
    {
        if ($v === null || $v === '') {
            return null;
        }
        if (!is_string($v)) {
            self::fail('name', 'El nombre no es válido.');
        }
        $n = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v) ?? '');
        if ($n === '') {
            return null;
        }
        if (strlen($n) > 120) {
            self::fail('name', 'El nombre es demasiado largo.');
        }
        return $n;
    }

    /** Token aleatorio de 64 caracteres hexadecimales. */
    public static function token(mixed $v): string
    {
        if (!is_string($v) || !preg_match('/^[a-f0-9]{64}$/', $v)) {
            throw new ApiError(400, 'invalid_token', 'El enlace no es válido o ha caducado.');
        }
        return $v;
    }

    public static function bool(mixed $v): bool
    {
        return $v === true || $v === 1 || $v === '1' || $v === 'true';
    }
}
