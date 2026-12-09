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

    /** URL pública de un recurso de la web (imágenes del correo en /email/). */
    private static function asset(string $file): string
    {
        return rtrim((string) Config::get('app_url'), '/') . '/email/' . $file;
    }

    /** @return array{0:string,1:string,2:string} [asunto, texto, html] */
    public static function verify(?string $name, string $link): array
    {
        $hours = (int) round((int) Config::get('tokens.verify_ttl') / 3600);
        return self::compose([
            'subject' => 'Confirma tu correo en Lux',
            'preheader' => 'Un paso más: confirma tu correo para sincronizar Lux en todos tus dispositivos.',
            'title' => 'Confirma tu correo',
            'hero' => 'luz-del-mundo.jpg',
            'caption' => 'William Holman Hunt, «La luz del mundo» (1851-1853)',
            'greeting' => self::greeting($name),
            'intro' => ['Gracias por crear tu cuenta en Lux. Confirma tu correo para guardar tus oraciones, tu diario y tus lecturas y tenerlos en todos tus dispositivos.'],
            'button' => 'Confirmar mi correo',
            'link' => $link,
            'outro' => ["El enlace caduca en $hours horas y solo se puede usar una vez.", 'Si no has creado una cuenta en Lux, ignora este mensaje: no se activará nada.'],
        ]);
    }

    /** @return array{0:string,1:string,2:string} */
    public static function reset(?string $name, string $link): array
    {
        $min = (int) round((int) Config::get('tokens.reset_ttl') / 60);
        return self::compose([
            'subject' => 'Restablece tu contraseña de Lux',
            'preheader' => 'Elige una contraseña nueva para tu cuenta de Lux.',
            'title' => 'Restablece tu contraseña',
            'hero' => 'pentecostes.jpg',
            'caption' => 'El Greco, «Pentecostés» (c. 1600)',
            'greeting' => self::greeting($name),
            'intro' => ['Hemos recibido una solicitud para restablecer la contraseña de tu cuenta de Lux. Pulsa el botón para elegir una nueva.'],
            'button' => 'Elegir una nueva contraseña',
            'link' => $link,
            'outro' => [
                "El enlace caduca en $min minutos y solo se puede usar una vez. Al cambiar la contraseña se cerrará la sesión en todos tus dispositivos.",
                'Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambiará.',
            ],
        ]);
    }

    /** Texto libre de una persona, acortado y sin saltos para citarlo en un correo. */
    private static function quote(string $s, int $max): string
    {
        $s = trim(preg_replace('/\s+/u', ' ', $s) ?? $s);
        return mb_strlen($s) > $max ? mb_substr($s, 0, $max - 1) . '…' : $s;
    }

    /** Aviso al administrador de una solicitud nueva de acceso de educador. @return array{0:string,1:string,2:string} */
    public static function educatorRequestToAdmin(string $email, string $institution, string $level, string $reason, string $link): array
    {
        return self::compose([
            'subject' => 'Nueva solicitud de educador en Lux',
            'preheader' => 'Una cuenta pide acceso a la sección de educadores.',
            'title' => 'Nueva solicitud de educador',
            'hero' => 'luz-del-mundo.jpg',
            'caption' => 'William Holman Hunt, «La luz del mundo» (1851-1853)',
            'greeting' => 'Hola:',
            'intro' => [
                'La cuenta ' . $email . ' ha solicitado acceso a la sección de educadores.',
                'Centro: ' . self::quote($institution, 190) . '. Nivel: ' . self::quote($level, 60) . '.',
                'Motivo: ' . self::quote($reason, 400),
            ],
            'button' => 'Revisar la solicitud',
            'link' => $link,
            'outro' => ['Para aprobarla o rechazarla tendrás que confirmar con tu contraseña.'],
        ]);
    }

    /** Resultado de la solicitud, para quien la envió. @return array{0:string,1:string,2:string} */
    public static function educatorDecision(?string $name, bool $approved, ?string $note, string $link): array
    {
        $intro = $approved
            ? ['Tu solicitud de acceso a la sección de educadores ha sido aprobada. Ya puedes entrar al material para educadores con tu cuenta.']
            : ['Tu solicitud de acceso a la sección de educadores no ha sido aprobada por ahora.'];
        if ($note !== null && $note !== '') {
            $intro[] = 'Nota del administrador: ' . self::quote($note, 500);
        }
        return self::compose([
            'subject' => $approved ? 'Tu acceso de educador en Lux está aprobado' : 'Sobre tu solicitud de educador en Lux',
            'preheader' => $approved ? 'Ya tienes acceso a la sección de educadores.' : 'Resultado de tu solicitud de educador.',
            'title' => $approved ? 'Solicitud aprobada' : 'Solicitud no aprobada',
            'hero' => 'pentecostes.jpg',
            'caption' => 'El Greco, «Pentecostés» (c. 1600)',
            'greeting' => self::greeting($name),
            'intro' => $intro,
            'button' => $approved ? 'Ir a la sección de educadores' : 'Abrir Lux',
            'link' => $link,
            'outro' => $approved
                ? ['Si no esperabas este mensaje, ignóralo.']
                : ['Puedes volver a escribir al administrador si crees que ha sido un error.'],
        ]);
    }

    /**
     * Correo con el aspecto de la app: fondo negro, cuadro arriba, título serif y botón blanco en píldora.
     * Maquetado con tablas y estilos en línea (Gmail, Outlook y Apple Mail); las imágenes llevan alt y medidas, así
     * que se lee igual si el cliente las bloquea. Todo texto variable pasa por h().
     *
     * @param array{subject:string,preheader:string,title:string,hero:string,caption:string,greeting:string,intro:list<string>,button:string,link:string,outro:list<string>} $m
     * @return array{0:string,1:string,2:string}
     */
    private static function compose(array $m): array
    {
        $h = static fn (string $s): string => self::h($s);
        $text = $m['greeting'] . "\n\n" . implode("\n\n", $m['intro']) . "\n\n" . $m['button'] . ":\n" . $m['link']
            . "\n\n" . implode("\n\n", $m['outro']) . "\n\n— Lux\n";

        $sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
        $serif = "Georgia,'Times New Roman',serif";
        $p = static fn (string $s): string => '<p style="margin:0 0 16px;font-family:' . $sans . ';font-size:16px;line-height:1.6;color:#e9e6e1">' . $h($s) . '</p>';
        $small = static fn (string $s): string => '<p style="margin:0 0 10px;font-family:' . $sans . ';font-size:13px;line-height:1.55;color:#9b968e">' . $h($s) . '</p>';
        $link = $h($m['link']);

        $html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">'
            . '<title>' . $h($m['subject']) . '</title></head>'
            . '<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%">'
            // Texto de vista previa (bandeja de entrada), oculto en el cuerpo.
            . '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#000000">' . $h($m['preheader']) . '</div>'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#000000"><tr><td align="center" style="padding:32px 16px">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">'
            // Marca
            . '<tr><td style="padding:0 4px 20px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>'
            . '<td style="vertical-align:middle;padding-right:10px"><img src="' . $h(self::asset('lux-mark.png')) . '" width="24" height="24" alt="" style="display:block;border:0"></td>'
            . '<td style="vertical-align:middle;font-family:' . $serif . ';font-size:22px;color:#ffffff;letter-spacing:.02em">Lux</td>'
            . '</tr></table></td></tr>'
            // Tarjeta
            . '<tr><td style="background:#111111;border:1px solid #262626;border-radius:20px;overflow:hidden">'
            . '<img src="' . $h(self::asset($m['hero'])) . '" width="560" alt="" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:20px 20px 0 0">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:28px 32px 32px">'
            . '<h1 style="margin:0 0 20px;font-family:' . $serif . ';font-size:28px;line-height:1.2;font-weight:normal;color:#ffffff">' . $h($m['title']) . '</h1>'
            . $p($m['greeting'])
            . implode('', array_map($p, $m['intro']))
            // Botón (tabla para que Outlook respete el fondo)
            . '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0"><tr><td align="center" bgcolor="#ffffff" style="border-radius:999px">'
            . '<a href="' . $link . '" style="display:inline-block;padding:15px 30px;font-family:' . $sans . ';font-size:16px;font-weight:600;color:#000000;text-decoration:none;border-radius:999px">' . $h($m['button']) . '</a>'
            . '</td></tr></table>'
            . implode('', array_map($small, $m['outro']))
            . '<p style="margin:20px 0 0;padding-top:20px;border-top:1px solid #262626;font-family:' . $sans . ';font-size:12px;line-height:1.55;color:#7c776f">Si el botón no funciona, copia este enlace en tu navegador:<br>'
            . '<a href="' . $link . '" style="color:#d9c08a;text-decoration:underline;word-break:break-all">' . $link . '</a></p>'
            . '</td></tr></table></td></tr>'
            // Pie
            . '<tr><td style="padding:20px 8px 0;font-family:' . $sans . ';font-size:12px;line-height:1.6;color:#6f6a63;text-align:center">'
            . $h($m['caption']) . '<br>Lux · oración, liturgia y formación católica'
            . '</td></tr>'
            . '</table></td></tr></table></body></html>';
        return [$m['subject'], $text, $html];
    }
}
