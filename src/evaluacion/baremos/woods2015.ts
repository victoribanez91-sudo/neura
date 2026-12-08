/**
 * Referencia para el tiempo de reacción simple visual. DATOS REALES del artículo; no hay
 * ningún valor inventado.
 *
 * Fuente: Woods DL, Wyma JM, Yund EW, Herron TJ, Reed B. Factors influencing the latency of
 * simple reaction time. Frontiers in Human Neuroscience. 2015;9:131.
 * doi:10.3389/fnhum.2015.00131 (acceso abierto, CC BY).
 *
 * De dónde sale cada valor:
 *  - `grupos`: Tabla 2 del artículo, Experimento 1 (1469 personas de 18 a 65 años): rango de
 *    edad, número de personas, media del tiempo de reacción (ms) y desviación típica entre
 *    personas (ms) de cada grupo de edad.
 *  - `retardoEquipo`: 17,8 ms, el retardo de pantalla y ratón que los autores midieron en SU
 *    equipo (apartado «Discussion: Experiment 1»). Restándolo se obtienen los tiempos
 *    «corregidos» con los que se compara aquí.
 *
 * El artículo rotula el sexto grupo «51-58» aunque el quinto es «46-51»; aquí los 51 años se
 * asignan al quinto grupo (los grupos son de siete años: 18-24 ... 59-65).
 *
 * MUY ORIENTATIVO: la muestra es de Nueva Zelanda, el paradigma del artículo no es idéntico
 * al de esta app y el retardo de cada equipo (pantalla, ratón, teclado) no se puede medir
 * por programa: solo se estima.
 */
export const WOODS_2015 = {
  referencia: 'Woods et al. Front Hum Neurosci. 2015;9:131 (Experimento 1, Tabla 2)',
  edad: [18, 65],
  /** [edad mínima, edad máxima, n, media (ms), desviación típica (ms)]. */
  grupos: [
    [18, 24, 86, 217.9, 19.5],
    [25, 31, 115, 221.0, 22.8],
    [32, 38, 201, 224.8, 23.4],
    [39, 45, 273, 227.7, 26.6],
    [46, 51, 276, 233.6, 27.2],
    [52, 58, 272, 236.4, 27.0],
    [59, 65, 246, 239.1, 28.1],
  ] as readonly (readonly [number, number, number, number, number])[],
  /** Retardo del equipo de los autores (ms), incluido en las medias de `grupos`. */
  retardoEquipo: 17.8,
} as const;
