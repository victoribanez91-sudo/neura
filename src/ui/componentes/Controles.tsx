/**
 * Controles pequeños: deslizador, interruptor, selector de segmentos y estrellas.
 */
import { motion } from 'framer-motion';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { audio } from '../../audio/motor';
import { Icono } from '../Icono';

// ───────────────────────────── Deslizador ─────────────────────────────

export interface PropsDeslizador {
  etiqueta: string;
  valor: number;
  alCambiar(valor: number): void;
  min?: number;
  max?: number;
  paso?: number;
  /** Texto del valor (por defecto, porcentaje). */
  texto?: (valor: number) => string;
  color?: string;
}

export function Deslizador({ etiqueta, valor, alCambiar, min = 0, max = 1, paso = 0.01, texto, color }: PropsDeslizador) {
  const id = useId();
  const lleno = ((valor - min) / (max - min)) * 100;
  const estilo = { '--lleno': `${lleno}%`, ...(color ? { '--color-deslizador': color } : {}) } as CSSProperties;
  return (
    <div className="deslizador" style={estilo}>
      <label className="deslizador__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={paso}
        value={valor}
        onChange={(e) => alCambiar(Number(e.target.value))}
        onPointerDown={() => void audio.desbloquear()}
      />
      <span className="deslizador__valor num">{texto ? texto(valor) : `${Math.round(lleno)} %`}</span>
    </div>
  );
}

// ───────────────────────────── Interruptor ─────────────────────────────

export interface PropsInterruptor {
  activo: boolean;
  alCambiar(activo: boolean): void;
  /** Nombre accesible. */
  etiqueta: string;
  desactivado?: boolean;
}

export function Interruptor({ activo, alCambiar, etiqueta, desactivado }: PropsInterruptor) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={desactivado}
      className="interruptor"
      onClick={() => {
        audio.efecto('toque');
        alCambiar(!activo);
      }}
    />
  );
}

// ───────────────────────────── Segmentos ─────────────────────────────

export interface OpcionSegmento<T extends string> {
  valor: T;
  texto: ReactNode;
}

export interface PropsSegmentos<T extends string> {
  opciones: readonly OpcionSegmento<T>[];
  valor: T;
  alCambiar(valor: T): void;
  /** Nombre accesible del grupo. */
  etiqueta: string;
}

export function Segmentos<T extends string>({ opciones, valor, alCambiar, etiqueta }: PropsSegmentos<T>) {
  const grupo = useId();
  return (
    <div className="segmentos" role="group" aria-label={etiqueta}>
      {opciones.map((o) => {
        const elegido = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            className="segmentos__opcion"
            aria-pressed={elegido}
            onClick={() => {
              if (elegido) return;
              audio.efecto('toque');
              alCambiar(o.valor);
            }}
          >
            {elegido && (
              <motion.span
                layoutId={`segmento-${grupo}`}
                className="segmentos__fondo"
                transition={{ type: 'spring', stiffness: 480, damping: 36 }}
              />
            )}
            <span className="segmentos__texto">{o.texto}</span>
          </button>
        );
      })}
    </div>
  );
}

// ───────────────────────────── Estrellas ─────────────────────────────

export function Estrellas({ valor, tam = 1, total = 3 }: { valor: number; tam?: number; total?: number }) {
  const lista = [];
  for (let i = 0; i < total; i++) {
    lista.push(
      <Icono key={i} nombre="estrella" tam={tam} relleno={i < valor} className={i < valor ? undefined : 'estrellas__vacia'} />,
    );
  }
  return (
    <span className="estrellas" role="img" aria-label={`${valor} de ${total} estrellas`}>
      {lista}
    </span>
  );
}
