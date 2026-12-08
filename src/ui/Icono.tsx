/**
 * Iconos propios de Neura: trazos SVG de 24×24 dibujados a mano para este proyecto (sin
 * librerías ni fuentes de iconos). Todos heredan el color del texto.
 */
import { useId, type CSSProperties } from 'react';

const TRAZOS = {
  inicio: 'M3.5 10.5 12 3.5l8.5 7M5.5 9.5V20h4.75v-5.5h3.5V20h4.75V9.5',
  juegos: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  estadisticas: 'M4 20V11M9.5 20V4M15 20v-7M20.5 20V8',
  enfoque: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12h.01',
  ajustes: 'M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h7M15 17.5h5M15 4.5v4M9 10v4M13 15.5v4',
  sonido: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11',
  silencio: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM16 9.5l5 5M21 9.5l-5 5',
  pausa: 'M8.5 5v14M15.5 5v14',
  jugar: 'M7.5 4.5v15l12-7.5z',
  cerrar: 'M6 6l12 12M18 6 6 18',
  atras: 'M14.5 5l-7 7 7 7',
  adelante: 'M9.5 5l7 7-7 7',
  abajo: 'M5 9.5l7 7 7-7',
  arriba: 'M5 14.5l7-7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7',
  fuego: 'M12 2.8c.8 3.1 5 5.1 5 9.9a5 5 0 0 1-10 0c0-2 .8-3.4 1.8-4.4.2 1.6 1 2.6 2 2.9-.3-3 .2-5.9 1.2-8.4z',
  estrella: 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3.2 2',
  trofeo: 'M7.5 4h9v5a4.5 4.5 0 0 1-9 0V4zM7.5 6H4.5v1A3 3 0 0 0 7.6 10M16.5 6h3v1a3 3 0 0 1-3.1 3M12 13.5V17M8.5 20h7M10 17h4',
  escudo: 'M12 3l7.5 2.8v5.7c0 4.4-3 7.9-7.5 9.2-4.5-1.3-7.5-4.8-7.5-9.2V5.8L12 3zM8.8 12l2.2 2.2 4.2-4.4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.8h.01',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  reiniciar: 'M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4.5v4.6h4.6',
  salir: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  rayo: 'M13 2.5 5 13.5h5.6L10 21.5l9-12h-5.6z',
  auriculares: 'M4 14.5V12a8 8 0 0 1 16 0v2.5M4 14.5h3V20H5.5A1.5 1.5 0 0 1 4 18.5v-4zM20 14.5h-3V20h1.5a1.5 1.5 0 0 0 1.5-1.5v-4z',
  luna: 'M20 14.3A8.5 8.5 0 0 1 9.7 4 8.5 8.5 0 1 0 20 14.3z',
  aire: 'M3 9h10.5a2.8 2.8 0 1 0-2.8-2.8M3 15.5h13.5a2.8 2.8 0 1 1-2.8 2.8M3 12.2h17',
  calendario: 'M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1zM4 10h16M8 3.5v4M16 3.5v4',
  exportar: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14',
  importar: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M5 20h14',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 19.5h1M19.5 14h.5',
  completa: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  tendencia: 'M4 17l5.5-5.5 3.5 3.5L20 8M14.5 8H20v5.5',
  escalones: 'M4 19h4v-4h4v-4h4V7h4',
  compartir: 'M12 3.5V15M8 7.5l4-4 4 4M7 11.5H5.5V20h13v-8.5H17',
  papelera: 'M5 7h14M9.5 7V4.5h5V7M7 7l.9 13h8.2L17 7M10 10.5v6M14 10.5v6',
  aviso: 'M12 4.2 2.8 19.8h18.4L12 4.2zM12 10v4.8M12 17.2h.01',
  diana: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.6a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2zM12 1.5V5M12 19v3.5M1.5 12H5M19 12h3.5',
  ojo: 'M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  teclado: 'M3.5 7h17a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM6 10.5h.01M9 10.5h.01M12 10.5h.01M15 10.5h.01M18 10.5h.01M7.5 14h9',
  sol: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7',
  corazon: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z',
  ondas: 'M3 12c1.5-4 3-4 4.5 0s3 4 4.5 0 3-4 4.5 0 3 4 4.5 0',
  candadoAbierto: 'M6 11h12v9H6zM8.5 11V7.5a3.5 3.5 0 0 1 6.7-1.4',
  // Áreas cognitivas
  memoria: 'M5 7.5h.01M12 4.5h.01M19 8.5h.01M8 15h.01M16 16.5h.01M5 7.5l7-3 7 4-3 8-8-1.5z',
  atencion: 'M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  velocidad: 'M4.5 17a8.5 8.5 0 1 1 15 0M12 13.5l4-5M12 14.6a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z',
  reflejos: 'M13 2.5 5 13.5h5.6L10 21.5l9-12h-5.6z',
  flexibilidad: 'M4 8h13l-3.5-3.5M20 16H7l3.5 3.5',
  razonamiento: 'M6.5 4.5h4v3a1.5 1.5 0 1 0 3 0v-3h4v4h-2.5a1.5 1.5 0 1 0 0 3H17.5v8h-4v-2.5a1.5 1.5 0 1 0-3 0v2.5h-4z',
  calculo: 'M6 4.5v5M3.5 7h5M15.5 7h5M4.2 15.2l3.6 3.6M7.8 15.2l-3.6 3.6M15.5 17h5M18 14.6h.01M18 19.4h.01',
  lenguaje: 'M4 5h16v11h-7l-4.5 3.5V16H4zM8 9h8M8 12.3h5',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export interface PropsIcono {
  nombre: NombreIcono;
  /** Tamaño en rem (por defecto 1,25). */
  tam?: number;
  /** Grosor del trazo (por defecto 1,75). */
  grosor?: number;
  /** Rellena la figura en vez de solo trazarla. */
  relleno?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Texto para lectores de pantalla; si falta, el icono es decorativo. */
  titulo?: string;
}

export function Icono({ nombre, tam = 1.25, grosor = 1.75, relleno = false, className, style, titulo }: PropsIcono) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={`${tam}rem`}
      height={`${tam}rem`}
      fill={relleno ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flex: 'none', ...style }}
      role={titulo ? 'img' : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}

/** Logotipo: una «N» trazada como una pequeña red de nodos. */
export function Logo({ tam = 2 }: { tam?: number }) {
  // Cada logotipo lleva su propio degradado: si dos compartieran identificador y el primero
  // estuviera oculto (la barra lateral en el móvil), el segundo se quedaría sin trazo.
  const degradado = 'logo-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg viewBox="0 0 64 64" width={`${tam}rem`} height={`${tam}rem`} aria-hidden="true" style={{ flex: 'none' }}>
      <defs>
        <linearGradient id={degradado} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b9cff" />
          <stop offset="0.5" stopColor="#a78bfa" />
          <stop offset="1" stopColor="#5eead4" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#0d1020" stroke={`url(#${degradado})`} strokeWidth="2.5" />
      <path d="M20 45V19l24 26V19" fill="none" stroke={`url(#${degradado})`} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="45" r="4.6" fill="#8b9cff" />
      <circle cx="20" cy="19" r="4.6" fill="#a78bfa" />
      <circle cx="44" cy="45" r="4.6" fill="#a78bfa" />
      <circle cx="44" cy="19" r="4.6" fill="#5eead4" />
    </svg>
  );
}
