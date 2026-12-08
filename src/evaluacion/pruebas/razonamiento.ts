/**
 * Pruebas sin comparación poblacional: matrices, series lógicas y razonamiento verbal.
 * Código puro. Los elementos se generan con la semilla de cada evaluación (o se sacan de un
 * banco propio), con la misma escalera de dificultad siempre: así dos evaluaciones son
 * comparables entre sí sin repetir elementos. Nada de esto se usa en los juegos diarios.
 */
import type { Azar } from '../../nucleo/azar';

/* ───────────────────────────── Matrices ───────────────────────────── */

/** Una casilla: forma (0-3), cantidad (1-3), relleno (0-2) y esquina de la marca (0-3). */
export interface Casilla {
  forma: number;
  cantidad: number;
  relleno: number;
  marca: number;
}

export interface ElementoMatriz {
  /** Las ocho casillas visibles, por filas (falta la última). */
  casillas: Casilla[];
  opciones: Casilla[];
  correcta: number;
  /** Cuántos atributos cambian con regla (dificultad). */
  reglas: number;
}

type Atributo = keyof Casilla;
const ATRIBUTOS: readonly Atributo[] = ['forma', 'cantidad', 'relleno', 'marca'];
const VALORES: Record<Atributo, readonly number[]> = {
  forma: [0, 1, 2, 3],
  cantidad: [1, 2, 3],
  relleno: [0, 1, 2],
  marca: [0, 1, 2, 3],
};

const clave = (c: Casilla): string => `${c.forma}${c.cantidad}${c.relleno}${c.marca}`;

/** Atributos con regla en cada uno de los 12 elementos, de menos a más. */
const ESCALERA_MATRICES = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4] as const;

function generarMatriz(azar: Azar, reglas: number): ElementoMatriz {
  const conRegla = new Set(azar.muestra(ATRIBUTOS, reglas));
  const rejilla: Casilla[] = Array.from({ length: 9 }, () => ({ forma: 0, cantidad: 1, relleno: 0, marca: 0 }));
  for (const atributo of ATRIBUTOS) {
    const valores = azar.muestra(VALORES[atributo], 3);
    if (!conRegla.has(atributo)) {
      // Sin regla: el mismo valor en toda la matriz.
      for (const c of rejilla) c[atributo] = valores[0]!;
      continue;
    }
    // Con regla: o bien cada fila tiene los tres valores, desplazados de una fila a otra, o
    // bien el valor es propio de cada columna.
    const desplazamiento = azar.elegir([0, 1, 2]);
    for (let f = 0; f < 3; f++) {
      for (let c = 0; c < 3; c++) rejilla[f * 3 + c]![atributo] = valores[(c + f * desplazamiento) % 3]!;
    }
  }
  const respuesta = rejilla[8]!;
  const opciones = new Map<string, Casilla>([[clave(respuesta), respuesta]]);
  let seguro = 0;
  while (opciones.size < 6 && seguro++ < 500) {
    const d = { ...respuesta };
    const cambios = azar.probabilidad(0.7) ? 1 : 2;
    for (const atributo of azar.muestra(ATRIBUTOS, cambios)) d[atributo] = azar.elegirDistinto(VALORES[atributo], d[atributo]);
    opciones.set(clave(d), d);
  }
  const lista = azar.barajar(Array.from(opciones.values()));
  return { casillas: rejilla.slice(0, 8), opciones: lista, correcta: lista.indexOf(respuesta), reglas };
}

export function generarMatrices(azar: Azar): ElementoMatriz[] {
  return ESCALERA_MATRICES.map((reglas) => generarMatriz(azar, reglas));
}

/* ───────────────────────────── Series ───────────────────────────── */

export interface ElementoSerie {
  terminos: number[];
  respuesta: number;
}

type GeneradorSerie = (azar: Azar) => number[];

/** Doce tipos de serie, de menos a más difícil. Cada uno devuelve los términos y, al final, la respuesta. */
const TIPOS_SERIE: readonly GeneradorSerie[] = [
  // 1. Suma constante.
  (z) => {
    const a = z.entero(2, 12);
    const d = z.entero(3, 9);
    return Array.from({ length: 6 }, (_, i) => a + d * i);
  },
  // 2. Resta constante.
  (z) => {
    const d = z.entero(4, 9);
    const a = z.entero(60, 95);
    return Array.from({ length: 6 }, (_, i) => a - d * i);
  },
  // 3. Multiplicación constante.
  (z) => {
    const r = z.elegir([2, 3]);
    const a = z.entero(1, 4);
    return Array.from({ length: 6 }, (_, i) => a * r ** i);
  },
  // 4. Diferencias que crecen de uno en uno.
  (z) => {
    const v = [z.entero(1, 9)];
    const d = z.entero(1, 3);
    for (let i = 0; i < 6; i++) v.push(v[i]! + d + i);
    return v;
  },
  // 5. Alterna sumar y restar.
  (z) => {
    const mas = z.entero(6, 11);
    const menos = z.entero(2, 5);
    const v = [z.entero(5, 20)];
    for (let i = 0; i < 6; i++) v.push(v[i]! + (i % 2 === 0 ? mas : -menos));
    return v;
  },
  // 6. Dos series intercaladas.
  (z) => {
    const a = z.entero(2, 9);
    const b = z.entero(30, 50);
    const da = z.entero(2, 5);
    const db = z.entero(3, 6);
    return Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? a + da * (i / 2) : b - db * ((i - 1) / 2)));
  },
  // 7. Cada término es la suma de los dos anteriores.
  (z) => {
    const v = [z.entero(1, 4), z.entero(2, 6)];
    for (let i = 2; i < 7; i++) v.push(v[i - 1]! + v[i - 2]!);
    return v;
  },
  // 8. Doble más una constante.
  (z) => {
    const k = z.elegir([-1, 1, 2, 3]);
    const v = [z.entero(2, 5)];
    for (let i = 0; i < 5; i++) v.push(v[i]! * 2 + k);
    return v;
  },
  // 9. Cuadrados más una constante.
  (z) => {
    const k = z.entero(-1, 4);
    const n = z.entero(1, 3);
    return Array.from({ length: 6 }, (_, i) => (n + i) ** 2 + k);
  },
  // 10. Diferencias que se doblan.
  (z) => {
    const v = [z.entero(1, 9)];
    const d = z.elegir([1, 2, 3]);
    for (let i = 0; i < 6; i++) v.push(v[i]! + d * 2 ** i);
    return v;
  },
  // 11. Alterna multiplicar por dos y restar una constante.
  (z) => {
    const k = z.entero(2, 4);
    const v = [z.entero(5, 8)];
    for (let i = 0; i < 6; i++) v.push(i % 2 === 0 ? v[i]! * 2 : v[i]! - k);
    return v;
  },
  // 12. Productos de consecutivos más una constante (segunda diferencia constante).
  (z) => {
    const k = z.entero(0, 5);
    const n = z.entero(1, 3);
    return Array.from({ length: 6 }, (_, i) => (n + i) * (n + i + 1) + k);
  },
];

export function generarSeries(azar: Azar): ElementoSerie[] {
  return TIPOS_SERIE.map((tipo) => {
    const v = tipo(azar);
    return { terminos: v.slice(0, -1), respuesta: v[v.length - 1]! };
  });
}

/* ───────────────────────────── Razonamiento verbal ───────────────────────────── */

export interface Analogia {
  a: string;
  b: string;
  c: string;
  /** La primera opción es la correcta; se barajan al presentarlas. */
  opciones: readonly [string, string, string, string, string];
  nivel: 1 | 2 | 3;
}

/** Banco propio de analogías («A es a B como C es a…»). */
export const ANALOGIAS: readonly Analogia[] = [
  { a: 'guante', b: 'mano', c: 'calcetín', opciones: ['pie', 'pierna', 'zapato', 'lana', 'dedo'], nivel: 1 },
  { a: 'día', b: 'noche', c: 'verano', opciones: ['invierno', 'otoño', 'calor', 'sol', 'estación'], nivel: 1 },
  { a: 'pájaro', b: 'nido', c: 'abeja', opciones: ['colmena', 'miel', 'flor', 'enjambre', 'aguijón'], nivel: 1 },
  { a: 'hambre', b: 'comer', c: 'sueño', opciones: ['dormir', 'cama', 'soñar', 'noche', 'bostezar'], nivel: 1 },
  { a: 'pintor', b: 'pincel', c: 'escritor', opciones: ['pluma', 'libro', 'lector', 'novela', 'biblioteca'], nivel: 1 },
  { a: 'agua', b: 'sed', c: 'comida', opciones: ['hambre', 'plato', 'boca', 'cocina', 'sal'], nivel: 1 },
  { a: 'rueda', b: 'coche', c: 'ala', opciones: ['avión', 'pluma', 'volar', 'cielo', 'piloto'], nivel: 1 },
  { a: 'libro', b: 'leer', c: 'canción', opciones: ['escuchar', 'música', 'letra', 'voz', 'cantante'], nivel: 1 },
  { a: 'frío', b: 'nevera', c: 'calor', opciones: ['horno', 'verano', 'sudor', 'abrigo', 'termómetro'], nivel: 1 },
  { a: 'médico', b: 'hospital', c: 'profesor', opciones: ['escuela', 'alumno', 'pizarra', 'lección', 'examen'], nivel: 1 },
  { a: 'isla', b: 'mar', c: 'oasis', opciones: ['desierto', 'palmera', 'agua', 'camello', 'sombra'], nivel: 2 },
  { a: 'prólogo', b: 'libro', c: 'obertura', opciones: ['ópera', 'orquesta', 'final', 'música', 'telón'], nivel: 2 },
  { a: 'termómetro', b: 'temperatura', c: 'báscula', opciones: ['peso', 'kilo', 'balanza', 'cuerpo', 'medida'], nivel: 2 },
  { a: 'semilla', b: 'árbol', c: 'huevo', opciones: ['ave', 'nido', 'yema', 'cáscara', 'tortilla'], nivel: 2 },
  { a: 'escaso', b: 'abundante', c: 'efímero', opciones: ['duradero', 'breve', 'frágil', 'rápido', 'antiguo'], nivel: 2 },
  { a: 'remo', b: 'barca', c: 'pedal', opciones: ['bicicleta', 'pie', 'rueda', 'cadena', 'freno'], nivel: 2 },
  { a: 'arquitecto', b: 'plano', c: 'compositor', opciones: ['partitura', 'orquesta', 'melodía', 'piano', 'concierto'], nivel: 2 },
  { a: 'susurro', b: 'grito', c: 'llovizna', opciones: ['aguacero', 'nube', 'charco', 'paraguas', 'humedad'], nivel: 2 },
  { a: 'capítulo', b: 'novela', c: 'acto', opciones: ['obra de teatro', 'actor', 'escenario', 'guion', 'público'], nivel: 2 },
  { a: 'ciego', b: 'vista', c: 'sordo', opciones: ['oído', 'oreja', 'ruido', 'silencio', 'voz'], nivel: 2 },
  { a: 'hipótesis', b: 'experimento', c: 'sospecha', opciones: ['investigación', 'culpa', 'delito', 'certeza', 'castigo'], nivel: 3 },
  { a: 'cartógrafo', b: 'mapa', c: 'lexicógrafo', opciones: ['diccionario', 'idioma', 'palabra', 'gramática', 'traducción'], nivel: 3 },
  { a: 'causa', b: 'efecto', c: 'premisa', opciones: ['conclusión', 'argumento', 'duda', 'pregunta', 'ejemplo'], nivel: 3 },
  { a: 'opaco', b: 'transparente', c: 'hermético', opciones: ['permeable', 'cerrado', 'secreto', 'sólido', 'oscuro'], nivel: 3 },
  { a: 'célula', b: 'tejido', c: 'ladrillo', opciones: ['muro', 'arcilla', 'albañil', 'cemento', 'andamio'], nivel: 3 },
  { a: 'avaro', b: 'generosidad', c: 'cobarde', opciones: ['valentía', 'miedo', 'huida', 'prudencia', 'fuerza'], nivel: 3 },
  { a: 'preludio', b: 'desenlace', c: 'alba', opciones: ['ocaso', 'mañana', 'sol', 'mediodía', 'luz'], nivel: 3 },
  { a: 'mitigar', b: 'dolor', c: 'saciar', opciones: ['hambre', 'comida', 'placer', 'exceso', 'sabor'], nivel: 3 },
  { a: 'síntoma', b: 'enfermedad', c: 'humo', opciones: ['fuego', 'ceniza', 'chimenea', 'niebla', 'olor'], nivel: 3 },
  { a: 'indulgente', b: 'severo', c: 'locuaz', opciones: ['callado', 'hablador', 'elocuente', 'amable', 'tímido'], nivel: 3 },
];

export interface ElementoVerbal {
  a: string;
  b: string;
  c: string;
  opciones: string[];
  correcta: number;
}

/** Quince analogías: cinco de cada nivel, de menos a más. */
export function generarVerbal(azar: Azar): ElementoVerbal[] {
  const salida: ElementoVerbal[] = [];
  for (const nivel of [1, 2, 3] as const) {
    for (const item of azar.muestra(
      ANALOGIAS.filter((x) => x.nivel === nivel),
      5,
    )) {
      const opciones = azar.barajado(item.opciones);
      salida.push({ a: item.a, b: item.b, c: item.c, opciones, correcta: opciones.indexOf(item.opciones[0]) });
    }
  }
  return salida;
}
