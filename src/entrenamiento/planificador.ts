/**
 * Planificador de la sesión diaria: decide qué juegos tocan hoy y explica por qué en una
 * línea. Código puro (misma entrada → mismo plan). El razonamiento completo está en
 * docs/planificador.md; en resumen:
 *
 *   respiración (opcional) → calentamiento → núcleo → cierre
 *
 *  - Calentamiento: un juego rápido y sencillo, tres niveles por debajo del habitual.
 *  - Núcleo: las áreas con más prioridad hoy. La prioridad combina cuánto margen de mejora
 *    hay en el área (frente a la media propia), cuántos días lleva sin trabajarse y si esta
 *    semana aún no ha salido dos veces. El peso de cada factor depende de la semana del
 *    ciclo (ver ciclo.ts).
 *  - Cierre: un juego de un área fuerte y conocida, un nivel por debajo, para acabar bien.
 *  - Dentro de cada área se elige el juego que lleva más tiempo sin salir, evitando repetir
 *    los de ayer.
 */
import type { EstadoApp, PasoSesion, RegistroPartida, SesionEntrenamiento } from '../datos/esquema';
import { AREAS, INFO_AREA } from '../nucleo/areas';
import { Azar, hashTexto } from '../nucleo/azar';
import { limitar } from '../nucleo/estadistica';
import { claveDia, diasEntre, inicioSemana, sumarDias } from '../nucleo/fechas';
import { nuevoId } from '../nucleo/ids';
import type { AreaId } from '../nucleo/tipos';
import { diaDePartida } from '../progreso/actividad';
import { calcularIndices } from '../progreso/indices';
import { CARGA, situacionDelPlan, type FaseCiclo } from './ciclo';

/** Lo que el planificador necesita saber de cada juego. */
export interface JuegoPlan {
  id: string;
  nombre: string;
  area: AreaId;
  /** Duración de una partida clásica (segundos). */
  duracion: number;
}

/** Juegos de respuesta breve y regla simple, buenos para entrar en calor. */
export const CALENTAMIENTO: readonly string[] = ['rayo', 'igual', 'flechas', 'semaforo', 'diana', 'intruso'];

/** Juegos de una sesión según su duración elegida (incluye calentamiento y cierre). */
export function juegosPorMinutos(minutos: number): number {
  return minutos <= 10 ? 4 : minutos <= 12 ? 5 : 6;
}

/** Segundos que se añaden por juego (cuenta atrás, resultado y transición). */
const EXTRA_POR_JUEGO = 22;

export interface PlanSesion {
  pasos: PasoSesion[];
  /** Por qué se ha elegido esta sesión, en una frase. */
  motivo: string;
  ciclo: number;
  semanaCiclo: number;
  fase: FaseCiclo;
  /** Duración estimada en minutos. */
  minutos: number;
}

interface PrioridadArea {
  area: AreaId;
  puntos: number;
  /** 0..1: cuánto margen hay frente a la media propia (0,5 = en la media). */
  debilidad: number;
  /** Días sin trabajar el área (30 si nunca). */
  dias: number;
  /** Índice del área (null si no hay datos). */
  indice: number | null;
}

export function planificarSesion(
  estado: EstadoApp,
  partidas: readonly RegistroPartida[],
  juegos: readonly JuegoPlan[],
  ahora: number,
): PlanSesion {
  const hoy = claveDia(ahora);
  const situacion = situacionDelPlan(estado.plan, hoy);
  const fase: FaseCiclo = situacion ? situacion.fase : 'base';
  const carga = CARGA[fase];
  const ajustes = estado.ajustes.entrenamiento;
  const total = Math.max(3, juegosPorMinutos(ajustes.minutos) - carga.juegosMenos);
  // El azar del plan depende solo del día y del usuario: replanificar hoy da lo mismo.
  const azar = new Azar(hashTexto(`plan|${hoy}|${estado.creado}`));

  const porId = new Map(juegos.map((j) => [j.id, j]));
  const areaDeJuego = (id: string): AreaId | undefined => porId.get(id)?.area;
  const indices = calcularIndices(partidas, areaDeJuego);

  // Historial reciente: última vez de cada juego y de cada área, y veces por área esta semana.
  const ultimaJuego = new Map<string, number>();
  const ultimaArea: Partial<Record<AreaId, number>> = {};
  const vecesSemana: Partial<Record<AreaId, number>> = {};
  const jugadosAyer = new Set<string>();
  const lunes = inicioSemana(ahora);
  const ayer = sumarDias(hoy, -1);
  for (const p of partidas) {
    const area = areaDeJuego(p.juego);
    if (!area) continue;
    if (p.fecha > (ultimaJuego.get(p.juego) ?? 0)) ultimaJuego.set(p.juego, p.fecha);
    if (p.fecha > (ultimaArea[area] ?? 0)) ultimaArea[area] = p.fecha;
    if (p.fecha >= lunes) vecesSemana[area] = (vecesSemana[area] ?? 0) + 1;
    if (diaDePartida(p) === ayer) jugadosAyer.add(p.juego);
  }
  const diasSin = (fecha: number | undefined): number => (fecha === undefined ? 30 : Math.max(0, diasEntre(fecha, ahora)));

  // Prioridad de cada área con juegos disponibles.
  const prioridades: PrioridadArea[] = AREAS.filter((a) => juegos.some((j) => j.area === a)).map((area) => {
    const indice = indices.areas[area];
    const debilidad = indice === null || indices.global === null ? 0.6 : limitar(0.5 + (indices.global - indice) / 300, 0, 1);
    const dias = diasSin(ultimaArea[area]);
    const olvido = Math.min(dias, 7) / 7;
    const falta = Math.max(0, 2 - (vecesSemana[area] ?? 0)) / 2;
    const ruido = azar.rango(0, 0.12);
    let puntos: number;
    if (fase === 'descarga') {
      // En descarga se va a lo que mejor se da: sesiones agradables.
      puntos = 0.5 * (1 - debilidad) + 0.3 * olvido + 0.2 * falta + ruido;
    } else {
      const resto = 1 - carga.pesoDebilidad;
      puntos = carga.pesoDebilidad * debilidad + resto * 0.6 * olvido + resto * 0.4 * falta + ruido;
    }
    return { area, puntos, debilidad, dias, indice };
  });
  prioridades.sort((a, b) => b.puntos - a.puntos);

  const usados = new Set<string>();
  const puntuarJuego = (j: JuegoPlan): number =>
    Math.min(diasSin(ultimaJuego.get(j.id)), 14) / 14 +
    (ultimaJuego.has(j.id) ? 0 : 0.4) -
    (jugadosAyer.has(j.id) ? 0.5 : 0) +
    azar.rango(0, 0.25);
  const mejorDe = (candidatos: readonly JuegoPlan[]): JuegoPlan | null => {
    let mejor: JuegoPlan | null = null;
    let max = -Infinity;
    for (const j of candidatos) {
      if (usados.has(j.id)) continue;
      const s = puntuarJuego(j);
      if (s > max) {
        max = s;
        mejor = j;
      }
    }
    return mejor;
  };
  const tomar = (j: JuegoPlan | null): JuegoPlan | null => {
    if (j) usados.add(j.id);
    return j;
  };

  // 1) Calentamiento.
  const deCalentar = CALENTAMIENTO.map((id) => porId.get(id)).filter((j) => j !== undefined);
  const calentamiento = tomar(mejorDe(deCalentar) ?? mejorDe(juegos));

  // 2) Núcleo: las áreas prioritarias, sin repetir área mientras haya otras.
  const nucleo: Array<{ juego: JuegoPlan; prioridad: PrioridadArea }> = [];
  const areasUsadas = new Set<AreaId>();
  if (calentamiento) areasUsadas.add(calentamiento.area);
  const cuantos = Math.max(1, total - 2);
  for (let vuelta = 0; vuelta < 2 && nucleo.length < cuantos; vuelta++) {
    for (const prioridad of prioridades) {
      if (nucleo.length >= cuantos) break;
      // En la primera vuelta, áreas nuevas; en la segunda, lo que quede.
      if (vuelta === 0 && areasUsadas.has(prioridad.area)) continue;
      const juego = tomar(mejorDe(juegos.filter((j) => j.area === prioridad.area)));
      if (!juego) continue;
      areasUsadas.add(prioridad.area);
      nucleo.push({ juego, prioridad });
    }
  }

  // 3) Cierre: un área fuerte que no haya salido y, dentro de ella, el juego más conocido.
  let cierre: JuegoPlan | null = null;
  const fuertes = prioridades
    .filter((p) => !areasUsadas.has(p.area))
    .sort((a, b) => (b.indice ?? 0) - (a.indice ?? 0));
  for (const p of fuertes) {
    const candidatos = juegos
      .filter((j) => j.area === p.area && !usados.has(j.id))
      .sort((a, b) => (estado.juegos[b.id]?.partidas ?? 0) - (estado.juegos[a.id]?.partidas ?? 0));
    if (candidatos[0]) {
      cierre = tomar(candidatos[0]);
      break;
    }
  }
  if (!cierre && nucleo.length + (calentamiento ? 1 : 0) < total) cierre = tomar(mejorDe(juegos));

  // Pasos de la sesión.
  const pasos: PasoSesion[] = [];
  if (ajustes.respiracion) pasos.push({ tipo: 'respiracion', hecho: false });
  if (calentamiento) pasos.push({ tipo: 'juego', juego: calentamiento.id, papel: 'calentamiento', ajusteNivel: -3, hecho: false });
  nucleo.forEach((n, i) => {
    pasos.push({ tipo: 'juego', juego: n.juego.id, papel: 'nucleo', ajusteNivel: carga.ajusteNivel, hecho: false });
    if (ajustes.pausaActiva && nucleo.length >= 2 && i === Math.floor((nucleo.length - 1) / 2)) {
      pasos.push({ tipo: 'pausa', hecho: false });
    }
  });
  if (cierre) pasos.push({ tipo: 'juego', juego: cierre.id, papel: 'cierre', ajusteNivel: Math.min(0, carga.ajusteNivel) - 1, hecho: false });

  let segundos = 0;
  for (const paso of pasos) {
    if (paso.tipo === 'respiracion') segundos += 60;
    else if (paso.tipo === 'pausa') segundos += 30;
    else segundos += (porId.get(paso.juego ?? '')?.duracion ?? 75) + EXTRA_POR_JUEGO;
  }

  return {
    pasos,
    motivo: redactarMotivo(fase, nucleo.map((n) => n.prioridad), indices.cobertura, partidas.length),
    ciclo: situacion?.ciclo ?? estado.plan.ciclo,
    semanaCiclo: situacion?.semana ?? 1,
    fase,
    minutos: Math.max(1, Math.round(segundos / 60)),
  };
}

/** La frase que explica la sesión de hoy. */
function redactarMotivo(fase: FaseCiclo, nucleo: readonly PrioridadArea[], cobertura: number, partidas: number): string {
  if (fase === 'descarga') {
    return 'Semana de descarga: una sesión más corta y suave para asimilar el trabajo de las tres anteriores.';
  }
  if (partidas === 0) return 'Primera sesión: un poco de cada cosa para empezar a conocerte.';
  if (cobertura < 4) return 'Todavía nos estamos conociendo: hoy tocamos áreas que aún no has probado.';
  const frase = (p: PrioridadArea, primera: boolean): string => {
    const nombre = INFO_AREA[p.area].nombre;
    if (p.dias >= 4) {
      const cuanto = p.dias >= 30 ? 'que aún no habías trabajado' : `que llevabas ${p.dias} días sin tocar`;
      return primera ? `Hoy retomamos ${nombre}, ${cuanto}` : `repasamos ${nombre}, ${cuanto}`;
    }
    if (p.debilidad > 0.55) {
      return primera ? `Hoy reforzamos ${nombre}, tu área con más margen` : `insistimos en ${nombre}, donde tienes margen`;
    }
    return primera ? `Hoy toca ${nombre}` : `seguimos con ${nombre}`;
  };
  let texto = 'Sesión equilibrada para mantener todas las áreas activas';
  if (nucleo[0]) {
    texto = frase(nucleo[0], true);
    if (nucleo[1]) {
      const segunda = frase(nucleo[1], false);
      // «y» se convierte en «e» ante palabra que empieza por «i».
      const conjuncion = /^h?i/i.test(segunda) ? 'e' : 'y';
      texto += `${texto.includes(',') ? ',' : ''} ${conjuncion} ${segunda}`;
    }
  }
  texto += '.';
  if (fase === 'pico') texto += ' Semana exigente: empezamos un punto por encima.';
  return texto;
}

/** Convierte un plan en la sesión que se guarda. */
export function crearSesion(plan: PlanSesion, ahora: number): SesionEntrenamiento {
  return {
    id: nuevoId(),
    fecha: ahora,
    dia: claveDia(ahora),
    tipo: 'diaria',
    pasos: plan.pasos.map((p) => ({ ...p })),
    motivo: plan.motivo,
    completada: false,
    ciclo: plan.ciclo,
    semanaCiclo: plan.semanaCiclo,
  };
}
