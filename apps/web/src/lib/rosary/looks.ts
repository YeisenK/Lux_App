/**
 * Modelos de rosario para el Rosario digital: color de las cuentas, de la cadena y del metal
 * (crucifijo y medalla). Las cuentas pendientes se ven del mismo color, más tenues, para que el
 * rosario siga pareciéndose a sí mismo de principio a fin.
 */
export type RosaryLookId = 'rojo' | 'oro' | 'plata' | 'madera' | 'perla' | 'azul' | 'rosa' | 'azabache';

export interface RosaryLook {
  id: RosaryLookId;
  label: string;
  detail: string;
  /** Cuenta (relleno) */
  bead: string;
  /** Cadena */
  chain: string;
  /** Crucifijo y medalla */
  metal: string;
  /** Opacidad de las cuentas aún no rezadas */
  pendingOpacity: number;
  /** Fino contorno para cuentas oscuras sobre fondo oscuro */
  rim?: string;
}

export const ROSARY_LOOKS: readonly RosaryLook[] = [
  { id: 'rojo', label: 'Rojo granate', detail: 'Cuentas granate, cadena de plata', bead: '#c8283a', chain: '#b9bcc6', metal: '#d6d8de', pendingOpacity: 0.5 },
  { id: 'oro', label: 'Oro', detail: 'Todo dorado', bead: '#e2b866', chain: '#b89552', metal: '#e8c57a', pendingOpacity: 0.34 },
  { id: 'plata', label: 'Plata', detail: 'Cuentas y cadena de plata', bead: '#cfd2da', chain: '#9a9ea8', metal: '#e4e6ec', pendingOpacity: 0.3 },
  { id: 'madera', label: 'Madera', detail: 'Cuentas de madera, cruz de madera', bead: '#9a6238', chain: '#7a5534', metal: '#b07a4c', pendingOpacity: 0.55 },
  { id: 'perla', label: 'Perla', detail: 'Nácar y oro', bead: '#efe8dc', chain: '#c8a86a', metal: '#dcbb74', pendingOpacity: 0.3 },
  { id: 'azul', label: 'Azul mariano', detail: 'Cristal azul y plata', bead: '#3d78d8', chain: '#b9bcc6', metal: '#d6d8de', pendingOpacity: 0.5 },
  { id: 'rosa', label: 'Rosa', detail: 'Cuarzo rosa y plata', bead: '#e489a6', chain: '#b9bcc6', metal: '#d6d8de', pendingOpacity: 0.36 },
  { id: 'azabache', label: 'Azabache', detail: 'Negro y plata', bead: '#26262c', chain: '#9a9ea8', metal: '#d6d8de', pendingOpacity: 0.7, rim: 'rgba(255,255,255,0.28)' },
];

export const DEFAULT_ROSARY_LOOK: RosaryLookId = 'rojo';

export function rosaryLook(id: string | null | undefined): RosaryLook {
  return ROSARY_LOOKS.find((l) => l.id === id) ?? ROSARY_LOOKS.find((l) => l.id === DEFAULT_ROSARY_LOOK)!;
}
