/**
 * Pictogramas de los 24 juegos, dibujados a mano en SVG (48×48) para este proyecto.
 * Heredan el color del texto: se tiñen con el color del área del juego.
 */
import type { ReactNode } from 'react';

const T = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const S = { fill: 'currentColor', stroke: 'none' } as const;
const TENUE = 0.45;

const DIBUJOS: Record<string, ReactNode> = {
  constelacion: (
    <>
      <path d="M10 34 18 14l12 8 8-12M30 22l6 14" {...T} opacity={TENUE} />
      <circle cx="10" cy="34" r="3.4" {...S} />
      <circle cx="18" cy="14" r="3.4" {...S} />
      <circle cx="30" cy="22" r="4.2" {...S} />
      <circle cx="38" cy="10" r="3" {...S} />
      <circle cx="36" cy="36" r="3.4" {...S} />
    </>
  ),
  eco: (
    <>
      <circle cx="11" cy="24" r="4" {...S} />
      <path d="M20 16a11 11 0 0 1 0 16" {...T} />
      <path d="M27 11a18 18 0 0 1 0 26" {...T} opacity={0.7} />
      <path d="M34 6.5a24.5 24.5 0 0 1 0 35" {...T} opacity={TENUE} />
    </>
  ),
  pulso: (
    <>
      {[0, 1, 2].map((f) =>
        [0, 1, 2].map((c) =>
          f === 1 && c === 2 ? (
            <rect key={`${f}${c}`} x={7 + c * 12.5} y={7 + f * 12.5} width="9" height="9" rx="2.4" {...S} />
          ) : (
            <rect key={`${f}${c}`} x={7 + c * 12.5} y={7 + f * 12.5} width="9" height="9" rx="2.4" {...T} strokeWidth={2} opacity={TENUE} />
          ),
        ),
      )}
    </>
  ),
  cambio: (
    <>
      <rect x="5" y="10" width="17" height="28" rx="4.5" {...T} />
      <rect x="26" y="10" width="17" height="28" rx="4.5" {...T} />
      <circle cx="13.5" cy="19" r="3.2" {...S} />
      <circle cx="13.5" cy="29.5" r="3.2" {...S} />
      <circle cx="34.5" cy="19" r="3.2" {...S} />
      <rect x="31.5" y="26.5" width="6" height="6" rx="1" {...T} strokeWidth={2.2} />
    </>
  ),
  rutas: (
    <>
      <path d="M9 39V25h14V11h16" {...T} />
      <circle cx="9" cy="39" r="3.6" {...S} />
      <circle cx="39" cy="11" r="3.6" {...S} />
      <circle cx="23" cy="25" r="2.4" {...S} />
      <circle cx="37" cy="37" r="2" {...S} opacity={TENUE} />
      <circle cx="9" cy="11" r="2" {...S} opacity={TENUE} />
      <circle cx="37" cy="25" r="2" {...S} opacity={TENUE} />
    </>
  ),
  flechas: (
    <>
      <path d="M13 15 5 24l8 9" {...T} opacity={TENUE} />
      <path d="M20 14l9 10-9 10" {...T} strokeWidth={3.6} />
      <path d="M43 15l-8 9 8 9" {...T} opacity={TENUE} />
    </>
  ),
  enjambre: (
    <>
      <circle cx="13" cy="14" r="3" {...S} />
      <circle cx="13" cy="14" r="7" {...T} strokeWidth={2} />
      <circle cx="37" cy="26" r="3" {...S} />
      <circle cx="37" cy="26" r="7" {...T} strokeWidth={2} />
      <circle cx="30" cy="10" r="3" {...S} opacity={TENUE} />
      <circle cx="22" cy="27" r="3" {...S} opacity={TENUE} />
      <circle cx="10" cy="36" r="3" {...S} opacity={TENUE} />
      <circle cx="29" cy="40" r="3" {...S} opacity={TENUE} />
    </>
  ),
  intruso: (
    <>
      {[12, 24, 36].map((y) =>
        [12, 24, 36].map((x) =>
          x === 24 && y === 24 ? (
            <rect key={`${x}${y}`} x="19.6" y="19.6" width="8.8" height="8.8" rx="1.6" transform="rotate(45 24 24)" {...S} />
          ) : (
            <circle key={`${x}${y}`} cx={x} cy={y} r="3.8" {...T} strokeWidth={2} opacity={TENUE} />
          ),
        ),
      )}
    </>
  ),
  tinta: (
    <>
      <path d="M7 37 18.5 10h3L33 37M11.5 27.5h17" {...T} />
      <path d="M39 26c2.5 3.6 4 5.7 4 7.8a4 4 0 0 1-8 0c0-2.1 1.5-4.2 4-7.8z" {...S} />
    </>
  ),
  igual: (
    <>
      <rect x="4" y="11" width="15" height="26" rx="4.5" {...T} />
      <rect x="29" y="11" width="15" height="26" rx="4.5" {...T} />
      <path d="M21.6 21.6h4.8M21.6 26.6h4.8" {...T} strokeWidth={2.2} />
      <circle cx="11.5" cy="24" r="3.4" {...S} />
      <circle cx="36.5" cy="24" r="3.4" {...S} />
    </>
  ),
  semaforo: (
    <>
      <rect x="15" y="4" width="18" height="40" rx="9" {...T} />
      <circle cx="24" cy="13" r="3.6" {...T} strokeWidth={2} opacity={TENUE} />
      <circle cx="24" cy="24" r="3.6" {...T} strokeWidth={2} opacity={TENUE} />
      <circle cx="24" cy="35" r="4" {...S} />
    </>
  ),
  halcon: (
    <>
      <path d="M4 24s7-12 20-12 20 12 20 12-7 12-20 12S4 24 4 24z" {...T} />
      <circle cx="24" cy="24" r="5" {...S} />
      <circle cx="41" cy="9" r="2.6" {...S} opacity={0.7} />
      <circle cx="7" cy="40" r="2.2" {...S} opacity={TENUE} />
    </>
  ),
  rayo: <path d="M27 4 10 27h10.5L17 44l19-24H25.5z" {...S} />,
  diana: (
    <>
      <circle cx="24" cy="24" r="18" {...T} opacity={TENUE} />
      <circle cx="24" cy="24" r="10.5" {...T} />
      <circle cx="24" cy="24" r="3.6" {...S} />
    </>
  ),
  milimetro: (
    <>
      <path d="M31 7v25" {...T} strokeDasharray="0.1 5" strokeWidth={3} />
      <circle cx="17" cy="19.5" r="5.5" {...S} />
      <path d="M5 19.5h4" {...T} opacity={TENUE} />
      <path d="M6 40h36M12 40v-4M18 40v-6.5M24 40v-4M30 40v-6.5M36 40v-4" {...T} strokeWidth={2.2} opacity={0.7} />
    </>
  ),
  regla: (
    <>
      <circle cx="13" cy="15" r="6.5" {...T} />
      <rect x="28.5" y="26.5" width="13" height="13" rx="2.6" {...S} />
      <path d="M24 10h8.5a5 5 0 0 1 5 5v3.5M34 15.5l3.5 3.5 3.5-3.5" {...T} strokeWidth={2.2} opacity={0.7} />
      <path d="M24 38h-8.5a5 5 0 0 1-5-5v-3.5M7 33l3.5-3.5L14 33" {...T} strokeWidth={2.2} opacity={0.7} />
    </>
  ),
  rotacion: (
    <>
      <path d="M11 12h10v18h10v10H11z" {...S} opacity={0.9} />
      <path d="M29 8.5a14.5 14.5 0 0 1 11.5 11.8M41 12.5v8h-8" {...T} />
    </>
  ),
  lluvia: (
    <>
      <path d="M11 9v10M6 14h10" {...T} />
      <path d="M29 11.5h12M29 17h12" {...T} />
      <path d="M11 27v9" {...T} opacity={0.75} />
      <path d="M23 24v15" {...T} opacity={TENUE} />
      <path d="M36 27v9" {...T} opacity={0.75} />
      <path d="M6 43h36" {...T} strokeWidth={2.2} opacity={TENUE} />
    </>
  ),
  balanza: (
    <>
      <path d="M24 8v30M15 40h18M8 14h32" {...T} />
      <path d="M8 14 3.5 27a5.2 5.2 0 0 0 9 0z" {...T} strokeWidth={2.2} />
      <path d="M40 14l-4.5 13a5.2 5.2 0 0 0 9 0z" {...S} />
      <circle cx="24" cy="8" r="2.6" {...S} />
    </>
  ),
  torre: (
    <>
      <path d="M10 11v27M24 11v27M38 11v27M4 40h40" {...T} opacity={0.6} />
      <rect x="3.5" y="31" width="13" height="5.4" rx="2.7" {...S} />
      <rect x="5.5" y="24" width="9" height="5.4" rx="2.7" {...S} />
      <rect x="32.5" y="31" width="11" height="5.4" rx="2.7" {...S} opacity={0.7} />
    </>
  ),
  estimacion: (
    <>
      {[
        [9, 10],
        [19, 8],
        [29, 12],
        [13, 19],
        [24, 20],
        [8, 29],
        [18, 30],
        [36, 21],
        [11, 39],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.7" {...S} opacity={0.8} />
      ))}
      <path d="M28 33c2.3-2.4 4.7-2.4 7 0s4.7 2.4 7 0M28 40c2.3-2.4 4.7-2.4 7 0s4.7 2.4 7 0" {...T} />
    </>
  ),
  matrices: (
    <>
      {[0, 1, 2].map((f) =>
        [0, 1, 2].map((c) =>
          f === 2 && c === 2 ? (
            <rect key={`${f}${c}`} x={6.5 + c * 12.5} y={6.5 + f * 12.5} width="10" height="10" rx="2.6" {...T} strokeWidth={2} strokeDasharray="3 3.4" />
          ) : (
            <rect
              key={`${f}${c}`}
              x={6.5 + c * 12.5}
              y={6.5 + f * 12.5}
              width="10"
              height="10"
              rx={c === 0 ? 2.6 : c === 1 ? 5 : 1}
              {...S}
              opacity={0.45 + f * 0.25}
            />
          ),
        ),
      )}
    </>
  ),
  anagramas: (
    <>
      <rect x="4" y="16" width="14" height="16" rx="3.6" transform="rotate(-9 11 24)" {...T} />
      <rect x="17" y="14" width="14" height="16" rx="3.6" {...S} />
      <rect x="30" y="17" width="14" height="16" rx="3.6" transform="rotate(8 37 25)" {...T} />
      <path d="M8 39h32" {...T} strokeWidth={2.2} opacity={TENUE} />
    </>
  ),
  palabra: (
    <>
      <path d="M6 8.5h36v25H23l-9.5 7.5v-7.5H6z" {...T} />
      <path d="M16.5 21.5l5.2 5.2 9.8-10.4" {...T} strokeWidth={3} />
    </>
  ),
};

export function Pictograma({ juego, tam = 2.6 }: { juego: string; tam?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={`${tam}rem`} height={`${tam}rem`} aria-hidden="true" style={{ flex: 'none' }}>
      {DIBUJOS[juego] ?? <circle cx="24" cy="24" r="14" {...T} />}
    </svg>
  );
}
