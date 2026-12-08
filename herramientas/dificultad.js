/**
 * Genera `docs/dificultad.md` (SOLO desarrollo). Las tablas de niveles salen directamente
 * del código de cada juego (`definicion.niveles(n)` y `definicion.columnas`), así el
 * documento no puede quedarse atrás respecto a lo que la app hace de verdad.
 *
 * Uso, desde la consola del navegador con la app abierta en desarrollo:
 *   const { generar } = await import('/herramientas/dificultad.js');
 *   const texto = await generar();   // y se guarda como docs/dificultad.md
 */

const NIVELES = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

/** Texto seguro para una celda de tabla Markdown. */
const celda = (t) => String(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');

export async function generar() {
  const { JUEGOS } = await import('/src/juegos/catalogo.ts');
  const { INFO_AREA, INFO_CATEGORIA, CATEGORIAS } = await import('/src/nucleo/areas.ts');
  const { NIVEL_DE_DIFICULTAD, NOMBRE_DIFICULTAD, DIFICULTADES } = await import('/src/nucleo/tipos.ts');

  const lineas = [];
  const p = (...t) => lineas.push(...t);

  p(
    '# Dificultad y niveles',
    '',
    '> Las tablas de este documento se generan a partir del código de cada juego',
    '> (`herramientas/dificultad.js`): son exactamente los parámetros que usa la app.',
    '',
    'Todos los juegos comparten la misma escala: **50 niveles**. Todo está desbloqueado desde el',
    'primer día y cada juego se puede jugar de cuatro maneras:',
    '',
    '| Modo | Qué hace |',
    '| --- | --- |',
    '| **Adaptativo** (por defecto) | La dificultad se ajusta sola durante la partida. |',
    `| **5 dificultades fijas** | ${DIFICULTADES.map((d) => `${NOMBRE_DIFICULTAD[d]} = nivel ${NIVEL_DE_DIFICULTAD[d]}`).join(' · ')}. |`,
    '| **Selector de niveles** | Cualquiera de los 50 niveles, con su mejor puntuación y sus estrellas. |',
    '| **Variantes** | Clásico (con reloj), **zen** (sin reloj) y **contrarreloj**. |',
    '',
    '## Modo adaptativo: la escalera',
    '',
    'El objetivo es que cada persona juegue en la zona en la que acierta **entre el 75 % y el',
    '85 %** de las veces: lo bastante difícil para exigir, lo bastante fácil para no frustrar.',
    '',
    'Se usa el método «arriba-abajo ponderado» (Kaernbach, 1991): cada acierto sube un poco el',
    'nivel y cada fallo lo baja más. El equilibrio está donde lo ganado con los aciertos compensa',
    'lo perdido con los fallos:',
    '',
    '```',
    'p · subida = (1 − p) · bajada      →      bajada = subida · p / (1 − p)',
    '```',
    '',
    'Con un objetivo del 80 %, **un fallo baja cuatro veces lo que sube un acierto**. Detalles:',
    '',
    '- **Arranque rápido**: hasta el primer fallo las subidas valen el doble, para llegar antes a',
    '  la zona útil si el nivel de partida se quedó corto.',
    '- **Afinado**: a partir de la sexta inversión de sentido los pasos se reducen al 60 %, para',
    '  estabilizar la estimación.',
    '- **Paso por juego**: la subida base es de 0,4 niveles por acierto. Los juegos con pocos',
    '  ensayos por partida (secuencias, rompecabezas) usan un paso mayor, indicado en cada ficha,',
    '  para que la escalera tenga tiempo de encontrar el nivel.',
    '- **Estimación**: el nivel de una partida es la media de los niveles visitados después del',
    '  arranque. La partida siguiente empieza medio nivel por debajo, para entrar en calor.',
    '- **Juegos por bloques** (el n-back): el nivel no puede cambiar a mitad de una serie, así que',
    '  se ajusta de una partida a la siguiente: 93 % o más de aciertos, +2 niveles; 85 %, +1;',
    '  entre 72 % y 85 %, se queda; por debajo del 72 %, −1; por debajo del 58 %, −2.',
    '',
    'La escalera está probada con jugadores simulados (`pruebas/nucleo/nucleo.test.ts`): converge',
    'al nivel real del jugador y lo mantiene entre el 75 % y el 85 % de aciertos.',
    '',
    '## Nivel fijo, estrellas e índice',
    '',
    '- A **nivel fijo** (dificultades y selector) el nivel no se mueve. Cada partida da de 0 a 3',
    '  **estrellas**: 1 con el 60 % de aciertos; 2 con el 80 % y una rapidez razonable; 3 con el',
    '  90 % y respondiendo con soltura. Se guarda la mejor marca de cada nivel.',
    '- El **índice** de una partida (0-1000) son 20 puntos por «nivel efectivo»: en adaptativo, el',
    '  nivel estimado por la escalera; a nivel fijo, el nivel jugado corregido por la precisión',
    '  (con un 80 % de aciertos cuenta el nivel tal cual).',
    '- La **puntuación** de cada acierto es `(50 + 10 · nivel) × rapidez × racha`: hasta un 50 %',
    '  más por responder rápido y hasta el doble con 20 aciertos seguidos. Los fallos no restan:',
    '  cortan la racha y, en adaptativo, bajan el nivel.',
    '',
    '## Zen y contrarreloj',
    '',
    '- **Zen**: sin reloj. La partida dura un número fijo de ensayos y los plazos de respuesta son',
    '  un 60 % más largos. Para practicar con calma.',
    '- **Contrarreloj**: se empieza con poco tiempo; cada acierto suma segundos y cada fallo los',
    '  resta. La partida dura lo que aguantes.',
    '',
    'Ninguna de las dos mueve el nivel adaptativo guardado ni da estrellas: las condiciones son',
    'distintas y mezclarlas falsearía la medida.',
    '',
    '## Los 24 juegos, nivel a nivel',
    '',
    'En cada tabla aparecen los niveles 1, 5, 10… 50. Los intermedios siguen la misma progresión.',
    '',
  );

  for (const categoria of CATEGORIAS) {
    const juegos = JUEGOS.filter((j) => j.categoria === categoria);
    if (juegos.length === 0) continue;
    p(`### ${INFO_CATEGORIA[categoria].nombre}`, '');
    for (const j of juegos) {
      p(`#### ${j.numero} · ${j.nombre}`, '');
      p(`*${INFO_AREA[j.area].nombre}.* ${j.descripcion}`, '');
      p(`- **Qué entrena:** ${j.entrena}`);
      p(`- **Tarea de referencia:** ${j.base}`);
      const paso = j.pasoEscalera ? `, paso de ${String(j.pasoEscalera).replace('.', ',')} ${j.pasoEscalera === 1 ? 'nivel' : 'niveles'}` : '';
      const adaptacion = j.adaptacion === 'partida' ? 'de una partida a la siguiente (por bloques)' : `respuesta a respuesta${paso}`;
      p(`- **Adaptación:** ${adaptacion}.`);
      if (j.nivelPrueba) p(`- **Evaluación inicial:** empieza en el nivel ${j.nivelPrueba} (los demás juegos, en el 6).`);
      p(
        `- **Partida clásica:** ${j.duracion} s · **zen:** ${j.ensayosZen} ensayos · **contrarreloj:** empieza con ${j.contrarreloj.inicio} s, ` +
          `+${String(j.contrarreloj.premio).replace('.', ',')} s por acierto y −${String(j.contrarreloj.castigo).replace('.', ',')} s por fallo.`,
      );
      p('');
      p(`| Nivel | ${j.columnas.map((c) => celda(c.titulo)).join(' | ')} |`);
      p(`| ---: | ${j.columnas.map(() => '---').join(' | ')} |`);
      for (const n of NIVELES) {
        const params = j.niveles(n);
        p(`| ${n} | ${j.columnas.map((c) => celda(c.valor(params))).join(' | ')} |`);
      }
      p('');
      if (j.notaNiveles) p(j.notaNiveles, '');
    }
  }
  return lineas.join('\n') + '\n';
}
