/**
 * Número que cuenta hasta su valor con una desaceleración suave. Escribe directamente en el
 * DOM (no repinta React en cada fotograma), así que se puede usar durante una partida.
 */
import { useEffect, useRef } from 'react';
import { entero } from '../../nucleo/formato';

export interface PropsContador {
  valor: number;
  className?: string;
  /** Formato del número (por defecto, entero con separador de millares). */
  formato?: (n: number) => string;
  /** Duración máxima en ms. */
  duracion?: number;
  /** Valor del que parte la primera vez (por defecto, el propio valor: sin animación inicial). */
  desde?: number;
}

export function Contador({ valor, className, formato = entero, duracion = 700, desde }: PropsContador) {
  const ref = useRef<HTMLSpanElement>(null);
  const mostrado = useRef(desde ?? valor);
  const fmt = useRef(formato);
  fmt.current = formato;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const inicial = mostrado.current;
    if (inicial === valor) {
      el.textContent = fmt.current(valor);
      return;
    }
    const t0 = performance.now();
    const dur = Math.min(duracion, 220 + Math.abs(valor - inicial) * 0.6);
    let raf = 0;
    const paso = (t: number): void => {
      const k = Math.min(1, (t - t0) / dur);
      const s = 1 - Math.pow(1 - k, 3);
      mostrado.current = inicial + (valor - inicial) * s;
      el.textContent = fmt.current(k >= 1 ? valor : mostrado.current);
      if (k < 1) raf = requestAnimationFrame(paso);
      else mostrado.current = valor;
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, duracion]);

  return (
    <span ref={ref} className={className}>
      {formato(mostrado.current)}
    </span>
  );
}
