<?php
declare(strict_types=1);

namespace Lux;

/** Correos en español, en texto y en HTML sencillo con la marca Lux. */
final class MailTemplates
{
    private static function h(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * El nombre lo escribe quien se registra, y el correo de verificación llega a la dirección indicada, que puede
     * ser de otra persona: un «nombre» como «tu cuenta caduca, entra en evil.example» convertiría a Lux en
     * remitente de phishing. Solo se saluda por el nombre si parece un nombre (letras, espacios, apóstrofos y
     * guiones; sin puntos, barras, @ ni dígitos, así que no puede formar un enlace ni un dominio).
     */
    private static function greeting(?string $name): string
    {
        $ok = $name !== null && preg_match("/^\\p{L}[\\p{L}\\p{M} '’-]{0,59}$/uD", $name) === 1;
        return $ok ? "Hola, $name:" : 'Hola:';
    }

    /** @return array{0:string,1:string,2:string} [asunto, texto, html] */
    public static function verify(?string $name, string $link): array
    {
        $hours = (int) round((int) Config::get('tokens.verify_ttl') / 3600);
        return self::compose(
            'Confirma tu correo en Lux',
            self::greeting($name),
            ['Gracias por crear tu cuenta en Lux. Para confirmar tu correo electrónico, abre este enlace:'],
            'Confirmar mi correo',
            $link,
            ["El enlace caduca en $hours horas y solo se puede usar una vez.", 'Si no has creado tu cuenta, puedes ignorar este mensaje.']
        );
    }

    /** @return array{0:string,1:string,2:string} */
    public static function reset(?string $name, string $link): array
    {
        $min = (int) round((int) Config::get('tokens.reset_ttl') / 60);
        return self::compose(
            'Restablece tu contraseña de Lux',
            self::greeting($name),
            ['Hemos recibido una solicitud para restablecer la contraseña de tu cuenta de Lux. Abre este enlace para elegir una nueva:'],
            'Elegir una nueva contraseña',
            $link,
            [
                "El enlace caduca en $min minutos y solo se puede usar una vez. Al cambiar la contraseña se cerrará la sesión en todos tus dispositivos.",
                'Si no lo has solicitado tú, puedes ignorar este mensaje: tu contraseña no cambiará.',
            ]
        );
    }

    /**
     * @param list<string> $intro
     * @param list<string> $outro
     * @return array{0:string,1:string,2:string}
     */
    private static function compose(string $subject, string $greeting, array $intro, string $button, string $link, array $outro): array
    {
        $text = $greeting . "\n\n" . implode("\n\n", $intro) . "\n\n" . $link . "\n\n" . implode("\n\n", $outro) . "\n\n— Lux\n";
        $p = static fn (string $s): string => '<p style="margin:0 0 16px;line-height:1.55">' . self::h($s) . '</p>';
        $html = '<!doctype html><html lang="es"><body style="margin:0;padding:24px;background:#f4efe6;font-family:Georgia,\'Times New Roman\',serif;color:#2b2118">'
            . '<div style="max-width:520px;margin:0 auto;background:#fffdf8;border:1px solid #e3d9c6;border-radius:12px;overflow:hidden">'
            . '<div style="background:#000;color:#e8c872;padding:18px 24px;font-size:22px;letter-spacing:.08em">&#10013; Lux</div>'
            . '<div style="padding:24px">'
            . $p($greeting)
            . implode('', array_map($p, $intro))
            . '<p style="margin:24px 0"><a href="' . self::h($link) . '" style="background:#8a5a14;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block">' . self::h($button) . '</a></p>'
            . '<p style="margin:0 0 16px;font-size:13px;color:#6b5d4a;word-break:break-all">Si el botón no funciona, copia este enlace en tu navegador:<br>' . self::h($link) . '</p>'
            . implode('', array_map(static fn (string $s): string => '<p style="margin:0 0 12px;font-size:13px;color:#6b5d4a;line-height:1.5">' . self::h($s) . '</p>', $outro))
            . '</div></div></body></html>';
        return [$subject, $text, $html];
    }
}
