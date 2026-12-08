/**
 * Armazón común de las pantallas: cabecera con «volver», título y cuerpo desplazable, con
 * la transición de entrada y salida.
 */
import { motion } from 'framer-motion';
import type { CSSProperties, ReactNode } from 'react';
import { nav } from '../../app/navegacion';
import { audio } from '../../audio/motor';
import { Icono } from '../Icono';

export interface PropsPantalla {
  titulo?: ReactNode;
  subtitulo?: ReactNode;
  /** Muestra el botón de volver. */
  atras?: boolean;
  /** Botones a la derecha del título. */
  acciones?: ReactNode;
  ancho?: 'normal' | 'estrecha' | 'ancha';
  /** Color de contexto (un área): tiñe acentos y fondo. */
  color?: string;
  children: ReactNode;
}

export function Pantalla({ titulo, subtitulo, atras, acciones, ancho = 'normal', color, children }: PropsPantalla) {
  const estilo = color ? ({ '--area': color } as CSSProperties) : undefined;
  return (
    <motion.section
      className="pantalla"
      style={estilo}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ type: 'spring', stiffness: 360, damping: 34, opacity: { duration: 0.16 } }}
    >
      <div className={'pantalla__dentro' + (ancho === 'normal' ? '' : ` pantalla__dentro--${ancho}`)}>
        {(titulo || atras || acciones) && (
          <header className="pantalla__cabecera">
            {atras && (
              <button
                type="button"
                className="pantalla__atras"
                aria-label="Volver (Esc)"
                onClick={() => {
                  audio.efecto('atras');
                  nav.volver();
                }}
              >
                <Icono nombre="atras" tam={1.4} />
              </button>
            )}
            <div className="pantalla__titulos">
              {titulo && <h1 className="pantalla__titulo">{titulo}</h1>}
              {subtitulo && <p className="pantalla__subtitulo">{subtitulo}</p>}
            </div>
            {acciones && <div className="pantalla__acciones">{acciones}</div>}
          </header>
        )}
        {children}
      </div>
    </motion.section>
  );
}

export function Seccion({ titulo, nota, children }: { titulo?: ReactNode; nota?: ReactNode; children: ReactNode }) {
  return (
    <section className="seccion">
      {(titulo || nota) && (
        <div className="seccion__cabecera">
          {titulo && <h2 className="seccion__titulo">{titulo}</h2>}
          {nota && <span className="seccion__nota">{nota}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export interface PropsFila {
  titulo: ReactNode;
  ayuda?: ReactNode;
  /** Control a la derecha (interruptor, selector…). */
  children?: ReactNode;
  /** Si se da, toda la fila es pulsable. */
  alPulsar?: () => void;
  /** Coloca el control debajo del texto en vez de a la derecha. */
  columna?: boolean;
}

export function Fila({ titulo, ayuda, children, alPulsar, columna }: PropsFila) {
  const textos = (
    <div className="fila__textos">
      <div className="fila__titulo">{titulo}</div>
      {ayuda && <div className="fila__ayuda">{ayuda}</div>}
    </div>
  );
  if (alPulsar) {
    return (
      <button
        type="button"
        className="fila fila--pulsable"
        onClick={() => {
          audio.efecto('navegar');
          alPulsar();
        }}
      >
        {textos}
        {children ?? <Icono nombre="adelante" tam={1.1} className="muy-tenue" />}
      </button>
    );
  }
  return (
    <div className={'fila' + (columna ? ' fila--columna' : '')}>
      {textos}
      {children}
    </div>
  );
}
