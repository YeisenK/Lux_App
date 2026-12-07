/** Validación de formularios de cuenta (misma regla que el servidor, para dar mejores mensajes). */
export const MIN_PASSWORD = 8;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const validEmail = (v: string): boolean => EMAIL_RE.test(v.trim()) && v.trim().length <= 254;

export function emailError(v: string): string | null {
  if (!v.trim()) return 'Escribe tu correo.';
  return validEmail(v) ? null : 'Ese correo no parece válido (por ejemplo, nombre@correo.com).';
}
export function passwordError(v: string): string | null {
  if (!v) return 'Escribe una contraseña.';
  if (v.length < MIN_PASSWORD) return `Usa al menos ${MIN_PASSWORD} caracteres (te faltan ${MIN_PASSWORD - v.length}).`;
  if (v.length > 200) return 'La contraseña es demasiado larga.';
  return null;
}

export interface Strength {
  /** 0 (vacía) a 4. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
}
const COMMON = ['12345678', '123456789', 'password', 'contraseña', 'qwertyui', 'abcd1234', '11111111', 'iloveyou', 'password1', 'contrasena'];

/** Estimación sencilla de la fuerza: longitud y variedad, con penalización por contraseñas típicas y repeticiones. */
export function passwordStrength(v: string): Strength {
  if (!v) return { score: 0, label: '' };
  if (v.length < MIN_PASSWORD) return { score: 1, label: 'Muy corta' };
  if (COMMON.includes(v.toLowerCase()) || /^(.)\1+$/.test(v)) return { score: 1, label: 'Demasiado común' };
  let pts = 0;
  if (v.length >= 10) pts++;
  if (v.length >= 14) pts++;
  const kinds = [/[a-záéíóúüñ]/, /[A-ZÁÉÍÓÚÜÑ]/, /\d/, /[^A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ]/].filter((r) => r.test(v)).length;
  if (kinds >= 2) pts++;
  if (kinds >= 3) pts++;
  if (new Set(v).size < Math.ceil(v.length / 3)) pts = Math.max(0, pts - 1);
  const score = Math.min(4, Math.max(1, pts)) as Strength['score'];
  return { score, label: ['', 'Débil', 'Aceptable', 'Buena', 'Muy buena'][score]! };
}
