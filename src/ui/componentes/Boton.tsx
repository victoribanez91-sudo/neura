/**
 * Botón de la interfaz: muelle al pulsar, sonido de toque y, en PC, atajo de teclado visible.
 */
import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import type { NombreEfecto } from '../../audio/efectos';
import { audio } from '../../audio/motor';
import { Icono, type NombreIcono } from '../Icono';

export interface PropsBoton extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variante?: 'secundario' | 'primario' | 'area' | 'fantasma' | 'peligro';
  tam?: 'p' | 'm' | 'g';
  icono?: NombreIcono;
  iconoFinal?: NombreIcono;
  /** Ocupa todo el ancho disponible. */
  ancho?: boolean;
  /** Tecla que lo activa (solo se enseña; la escucha la pantalla que lo usa). */
  atajo?: string;
  /** Efecto al pulsar (por defecto «toque»); `false` lo calla. */
  sonido?: NombreEfecto | false;
  children?: ReactNode;
}

export function Boton({
  variante = 'secundario',
  tam = 'm',
  icono,
  iconoFinal,
  ancho,
  atajo,
  sonido = 'toque',
  className,
  children,
  onPointerDown,
  type,
  ...resto
}: PropsBoton) {
  const soloIcono = children === undefined || children === null;
  const clases = [
    'boton',
    variante !== 'secundario' ? `boton--${variante}` : '',
    tam !== 'm' ? `boton--${tam}` : '',
    ancho ? 'boton--ancho' : '',
    soloIcono ? 'boton--icono' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <motion.button
      type={type ?? 'button'}
      className={clases}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 520, damping: 26 }}
      onPointerDown={(e) => {
        void audio.desbloquear();
        if (sonido) audio.efecto(sonido);
        onPointerDown?.(e);
      }}
      {...resto}
    >
      {icono && <Icono nombre={icono} tam={tam === 'g' ? 1.4 : tam === 'p' ? 1.05 : 1.2} />}
      {children}
      {iconoFinal && <Icono nombre={iconoFinal} tam={tam === 'g' ? 1.4 : tam === 'p' ? 1.05 : 1.2} />}
      {atajo && <span className="boton__atajo">{atajo}</span>}
    </motion.button>
  );
}
