import { createServer, type Server as NetServer } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, freePort, phpAvailable, rawRequest, sleep, startServer, uniqueEmail, type Server } from './helpers';

interface Captured {
  commands: string[];
  data: string;
}

/** Servidor SMTP de mentira (sin cifrar) que captura el diálogo, para probar el cliente SMTP hecho a mano. */
function fakeSmtp(port: number, opts: { rejectRcpt?: boolean } = {}) {
  const mails: Captured[] = [];
  const server: NetServer = createServer((sock) => {
    let cur: Captured = { commands: [], data: '' };
    let inData = false;
    let buf = '';
    let authStep = 0;
    sock.write('220 fake.smtp ESMTP\r\n');
    sock.on('data', (d) => {
      buf += d.toString('utf8');
      for (;;) {
        if (inData) {
          const end = buf.indexOf('\r\n.\r\n');
          if (end < 0) return;
          cur.data = buf.slice(0, end);
          buf = buf.slice(end + 5);
          inData = false;
          mails.push(cur);
          cur = { commands: [], data: '' };
          sock.write('250 OK queued\r\n');
          continue;
        }
        const nl = buf.indexOf('\r\n');
        if (nl < 0) return;
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 2);
        if (authStep === 1) {
          cur.commands.push('USER:' + Buffer.from(line, 'base64').toString());
          authStep = 2;
          sock.write('334 UGFzc3dvcmQ6\r\n');
        } else if (authStep === 2) {
          cur.commands.push('PASS:' + Buffer.from(line, 'base64').toString());
          authStep = 0;
          sock.write('235 Authentication successful\r\n');
        } else if (/^EHLO/i.test(line)) {
          cur.commands.push(line);
          sock.write('250-fake.smtp\r\n250-AUTH LOGIN PLAIN\r\n250 8BITMIME\r\n');
        } else if (/^AUTH LOGIN/i.test(line)) {
          authStep = 1;
          sock.write('334 VXNlcm5hbWU6\r\n');
        } else if (/^MAIL FROM/i.test(line)) {
          cur.commands.push(line);
          sock.write('250 OK\r\n');
        } else if (/^RCPT TO/i.test(line)) {
          cur.commands.push(line);
          sock.write(opts.rejectRcpt ? '550 No such user\r\n' : '250 OK\r\n');
        } else if (/^DATA/i.test(line)) {
          inData = true;
          sock.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (/^QUIT/i.test(line)) {
          sock.write('221 Bye\r\n');
          sock.end();
        } else sock.write('500 ?\r\n');
      }
    });
    sock.on('error', () => {});
  });
  return new Promise<{ mails: Captured[]; close: () => void }>((res) => server.listen(port, '127.0.0.1', () => res({ mails, close: () => server.close() })));
}

const decodeParts = (data: string) => {
  const parts: Record<string, string> = {};
  for (const m of data.matchAll(/Content-Type: (text\/\w+); charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+?)\r\n--/g)) {
    parts[m[1]!] = Buffer.from(m[2]!.replace(/\s+/g, ''), 'base64').toString('utf8');
  }
  return parts;
};

describe.skipIf(!phpAvailable())('correo SMTP (servidor simulado)', () => {
  let smtp: Awaited<ReturnType<typeof fakeSmtp>>;
  let srv: Server;
  beforeAll(async () => {
    const port = await freePort();
    smtp = await fakeSmtp(port);
    srv = await startServer({
      config: { mail: { driver: 'smtp', smtp_host: '127.0.0.1', smtp_port: port, smtp_secure: 'none', smtp_user: 'buzon@lux.test', smtp_pass: 'p4ss:wörd', from: 'no-reply@lux.test', from_name: 'Lux ✝' } },
    });
  });
  afterAll(async () => {
    smtp?.close();
    await srv?.stop();
  });

  it('el registro envía el correo de verificación con AUTH LOGIN, MAIL FROM, RCPT TO y cuerpo MIME en UTF-8', async () => {
    const email = uniqueEmail('smtp');
    await new Client(srv).register(email, 'una-clave-larga-1', 'Josefina');
    for (let i = 0; i < 100 && smtp.mails.length === 0; i++) await sleep(50);
    expect(smtp.mails).toHaveLength(1);
    const m = smtp.mails[0]!;
    expect(m.commands).toContain('USER:buzon@lux.test');
    expect(m.commands).toContain('PASS:p4ss:wörd');
    expect(m.commands).toContain('MAIL FROM:<no-reply@lux.test>');
    expect(m.commands).toContain(`RCPT TO:<${email}>`);
    expect(m.data).toMatch(/^From: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?= <no-reply@lux\.test>/m);
    expect(m.data).toContain(`To: ${email}`);
    expect(m.data).toMatch(/^Subject: Confirma tu correo en Lux$/m);
    expect(m.data).toContain('multipart/alternative');
    const parts = decodeParts(m.data + '\r\n--');
    expect(parts['text/plain']).toContain('Hola, Josefina');
    expect(parts['text/plain']).toContain(`${srv.origin}/verificar/?token=`);
    expect(parts['text/html']).toContain('<a href=');
  });

  it('los saltos de línea en el destinatario no pueden inyectar cabeceras', async () => {
    // El validador de correo ya rechaza saltos de línea; comprobamos que el registro falla con 422 y no envía nada.
    const before = smtp.mails.length;
    const r = await new Client(srv).post('/api/auth/register', { email: 'a@b.co\r\nBcc: x@y.z', password: 'una-clave-larga-1' });
    expect(r.status).toBe(422);
    await sleep(200);
    expect(smtp.mails.length).toBe(before);
  });

  it('el EHLO usa el host de app_url, no la cabecera Host del cliente', async () => {
    const before = smtp.mails.length;
    const r = await rawRequest(srv, 'POST', '/api/auth/register', { Host: 'evil.example', 'X-Lux': '1', Origin: srv.origin }, { email: uniqueEmail('ehlo'), password: 'una-clave-larga-1' });
    expect(r.status).toBe(201);
    for (let i = 0; i < 100 && smtp.mails.length === before; i++) await sleep(50);
    const m = smtp.mails[smtp.mails.length - 1]!;
    expect(m.commands).toContain('EHLO 127.0.0.1');
    expect(m.commands.join('\n')).not.toContain('evil.example');
  });

  it('un fallo del SMTP no rompe el registro (se registra en el log)', async () => {
    const port = await freePort();
    const bad = await fakeSmtp(port, { rejectRcpt: true });
    const s2 = await startServer({ config: { mail: { driver: 'smtp', smtp_host: '127.0.0.1', smtp_port: port, smtp_secure: 'none' } } });
    try {
      const r = await new Client(s2).register(uniqueEmail('fail'));
      expect(r.status).toBe(201);
      await sleep(300);
      const { readFileSync } = await import('node:fs');
      expect(readFileSync(s2.config.log_file, 'utf8')).toContain('SMTP: respuesta inesperada 550');
    } finally {
      bad.close();
      await s2.stop();
    }
  });
});
