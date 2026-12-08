/**
 * Perfil de demostración (SOLO en desarrollo): genera once semanas de historial verosímil
 * para poder revisar las gráficas, los logros y el informe mensual sin esperar meses.
 *
 * Se activa abriendo la app con `?demo` en la dirección. Los datos viven en memoria: no se
 * guarda nada ni se toca el progreso real. En la versión publicada este archivo no existe
 * (solo se importa bajo `import.meta.env.DEV`).
 */
import { sonidoPorDefecto } from '../audio/seleccion';
import { BackendMemoria } from '../datos/backend';
import { reconstruirProgreso } from '../datos/derivados';
import {
  estadoInicial,
  type Evaluacion,
  type InfoDispositivo,
  type Instantanea,
  type PasoSesion,
  type RegistroPartida,
  type SesionEntrenamiento,
} from '../datos/esquema';
import { JUEGOS } from '../juegos/catalogo';
import { AREAS } from '../nucleo/areas';
import { Azar } from '../nucleo/azar';
import { limitar, redondear } from '../nucleo/estadistica';
import { MS_DIA, claveDia, esFinDeSemana, inicioDia } from '../nucleo/fechas';
import { calcularEstrellas, indiceDeNivel, puntosBase } from '../nucleo/puntuacion';
import type { AreaId, TipoEntrada } from '../nucleo/tipos';
import type { Entorno } from '../plataforma/entorno';

const DIAS_DEMO = 76;
const PC: InfoDispositivo = { id: 'demo-pc', tipo: 'pc', nombre: 'PC de demostración' };
const MOVIL: InfoDispositivo = { id: 'demo-iphone', tipo: 'iphone', nombre: 'iPhone de demostración' };

/** Juegos en los que se mide un tiempo de reacción, con su mediana de partida (ms). */
const TR_BASE: Record<string, number> = {
  rayo: 292,
  flechas: 520,
  igual: 610,
  semaforo: 430,
  tinta: 720,
  halcon: 560,
  diana: 480,
  regla: 690,
  rotacion: 1450,
};

/** Historial de demostración que termina en `ahora`. Determinista para una misma semilla. */
export function crearDemo(ahora: number = Date.now(), semilla = 20261208): Instantanea {
  const azar = new Azar(semilla);
  const hoy = inicioDia(ahora);
  const inicio = hoy - (DIAS_DEMO - 1) * MS_DIA;
  const estado = estadoInicial(inicio + 9 * 3_600_000);
  const partidas: RegistroPartida[] = [];
  let contador = 0;
  const id = (prefijo: string): string => `demo-${prefijo}-${(contador++).toString(36)}`;

  // Cada juego tiene su punto de partida, su ritmo de mejora y cuántas veces se ha jugado.
  const talento = new Map<string, { base: number; ritmo: number; jugadas: number }>();
  const fuerzaArea: Record<AreaId, number> = {
    memoria: 0.9,
    atencion: 1.1,
    velocidad: 1.25,
    reflejos: 1.3,
    flexibilidad: 0.8,
    razonamiento: 1.0,
    calculo: 0.7,
    lenguaje: 1.15,
  };
  for (const j of JUEGOS) {
    talento.set(j.id, {
      base: limitar(5.5 * fuerzaArea[j.area] + azar.rango(-1, 1.5), 2, 12),
      ritmo: azar.rango(0.18, 0.5) * (j.area === 'calculo' ? 1.5 : j.area === 'reflejos' ? 0.5 : 1),
      jugadas: 0,
    });
  }

  const jugar = (
    juego: (typeof JUEGOS)[number],
    fecha: number,
    movil: boolean,
    opciones: { modo?: RegistroPartida['modo']; sesion?: string; ajuste?: number; ambiente?: string } = {},
  ): RegistroPartida => {
    const t = talento.get(juego.id)!;
    const hora = new Date(fecha).getHours();
    // Rinde algo mejor por la mañana y algo peor de noche; la lluvia le sienta bien.
    const ambiente = opciones.ambiente ?? sonidoPorDefecto(juego).ambiente;
    const factor = (hora < 12 ? 1.05 : hora >= 21 ? 0.955 : 1) * (ambiente === 'lluvia' ? 1.03 : ambiente === 'cafeteria' ? 0.975 : 1);
    // La mejora se va frenando: mucha al principio, poca después.
    const mejora = t.ritmo * 9 * Math.log1p(t.jugadas / 5);
    const nivel = limitar((t.base + mejora) * factor + azar.gauss() * 0.9 + (opciones.ajuste ?? 0), 1, 48);
    t.jugadas++;

    const precision = limitar(0.8 + azar.gauss() * 0.045, 0.6, 0.97);
    const duracion = limitar(juego.duracion + azar.rango(-6, 4), 45, 130);
    const ensayos = Math.max(8, Math.round((duracion / 2.4) * azar.rango(0.8, 1.25)));
    const aciertos = Math.round(ensayos * precision);
    const errores = ensayos - aciertos;
    const omisiones = Math.round(errores * azar.rango(0.1, 0.4));
    const entrada: TipoEntrada = movil ? 'tactil' : juego.id === 'rayo' || azar.probabilidad(0.55) ? 'teclado' : 'raton';
    const velocidad = limitar(0.55 + azar.gauss() * 0.12 + (nivel - t.base) * 0.01, 0.15, 0.95);

    let tr: RegistroPartida['tr'] = null;
    const trEntrada: RegistroPartida['trEntrada'] = {};
    const baseTR = TR_BASE[juego.id];
    if (baseTR !== undefined) {
      const mejoraTR = 1 - 0.1 * Math.min(1, t.jugadas / 40);
      const porEntrada = entrada === 'tactil' ? 1.12 : entrada === 'raton' ? 1.05 : 1;
      const mediana = Math.round(baseTR * mejoraTR * porEntrada * (hora >= 21 ? 1.04 : 1) + azar.gauss() * baseTR * 0.035);
      tr = { media: Math.round(mediana * 1.06), mediana, desviacion: Math.round(mediana * 0.16), n: aciertos };
      trEntrada[entrada] = tr;
    }

    const modo = opciones.modo ?? 'adaptativo';
    const registro: RegistroPartida = {
      id: id('p'),
      fecha,
      desfase: new Date(fecha).getTimezoneOffset(),
      dispositivo: movil ? MOVIL : PC,
      juego: juego.id,
      modo,
      variante: 'normal',
      nivel: redondear(Math.max(1, nivel - azar.rango(0, 1.5)), 2),
      nivelFinal: redondear(nivel, 2),
      puntuacion: Math.round(aciertos * puntosBase(nivel) * (1 + velocidad * 0.5) * azar.rango(1.15, 1.6)),
      precision: redondear(precision, 4),
      estrellas: calcularEstrellas(precision, velocidad),
      indice: indiceDeNivel(nivel),
      tr,
      trEntrada,
      entrada,
      ensayos,
      aciertos,
      errores,
      omisiones,
      comisiones: errores - omisiones,
      anticipadas: azar.probabilidad(0.15) ? 1 : 0,
      pausasLargas: 0,
      rachaMax: Math.max(3, Math.round(aciertos * azar.rango(0.25, 0.6))),
      duracion: redondear(duracion, 1),
      ambiente,
      musica: sonidoPorDefecto(juego).musica,
      semilla: azar.entero(1, 0x7fffffff),
      extra: { velocidad: redondear(velocidad, 3) },
      app: 'demo',
    };
    if (modo !== 'medidor') registro.nivelSiguiente = redondear(Math.max(1, nivel - 1), 2);
    if (opciones.sesion) registro.sesion = opciones.sesion;
    partidas.push(registro);
    return registro;
  };

  const evaluar = (fecha: number, tipo: Evaluacion['tipo'], ciclo: number): void => {
    const sesionId = id('s');
    const pasos: PasoSesion[] = [];
    const areas: Evaluacion['areas'] = {};
    let t = fecha;
    let suma = 0;
    let n = 0;
    for (const area of AREAS) {
      const juego = JUEGOS.find((j) => j.area === area);
      if (!juego) continue;
      const p = jugar(juego, t, false, { modo: 'evaluacion', sesion: sesionId });
      t += 85_000;
      pasos.push({ tipo: 'juego', juego: juego.id, papel: 'prueba', hecho: true, partida: p.id });
      areas[area] = { indice: p.indice, nivel: p.nivelFinal, juego: juego.id, partida: p.id };
      suma += p.indice;
      n++;
    }
    estado.sesiones.push({
      id: sesionId,
      fecha,
      dia: claveDia(fecha),
      tipo: 'evaluacion',
      pasos,
      motivo: tipo === 'inicial' ? 'Evaluación inicial: una prueba por área para saber de dónde partes.' : 'Reevaluación de fin de ciclo.',
      completada: true,
      fin: t,
      ciclo,
      semanaCiclo: 1,
      evaluacion: tipo,
    });
    estado.evaluaciones.push({ id: id('e'), fecha, tipo, areas, global: n > 0 ? Math.round(suma / n) : 0 });
    estado.plan = { inicioCiclo: claveDia(fecha), ciclo, reevaluacionPendiente: false };
  };

  let rotacion = 0;
  for (let d = 0; d < DIAS_DEMO; d++) {
    const dia = inicio + d * MS_DIA;
    const quedan = DIAS_DEMO - 1 - d;
    // Un parón de cinco días a mitad de camino, algún día suelto libre, y dos semanas seguidas al final.
    const paron = d >= 30 && d <= 34;
    const activo = !paron && (quedan < 14 || d === 0 || azar.probabilidad(esFinDeSemana(dia) ? 0.62 : 0.86));
    if (!activo) continue;

    const movil = azar.probabilidad(0.3);
    const franja = azar.ponderado([0.3, 0.12, 0.38, 0.2]);
    const hora = franja === 0 ? azar.rango(7.2, 10.5) : franja === 1 ? azar.rango(13, 15.5) : franja === 2 ? azar.rango(17, 20.8) : azar.rango(21.1, 23.2);
    let t = dia + Math.round(hora * 3_600_000);
    // Nada puede estar fechado en el futuro: la sesión de hoy termina, como tarde, hace un rato.
    const tope = ahora - 20 * 60_000;
    if (t > tope) {
      if (tope < dia + 30 * 60_000) continue;
      t = tope;
    }
    const inicioSesion = t;

    // Evaluación inicial el primer día y reevaluación cada cuatro semanas.
    if (d === 0) {
      evaluar(t, 'inicial', 1);
      continue;
    }
    if (d === 28 || d === 57) {
      evaluar(t, 'reevaluacion', d === 28 ? 2 : 3);
      continue;
    }

    // Medidor de reflejos casi a diario.
    const rayo = JUEGOS.find((j) => j.id === 'rayo');
    if (rayo && azar.probabilidad(0.7)) {
      jugar(rayo, t - 150_000, movil, { modo: 'medidor' });
    }

    // Sesión diaria: respiración + 4-6 juegos, rotando por el catálogo.
    const sesionId = id('s');
    const ambienteDia = azar.probabilidad(0.3) ? azar.elegir(['lluvia', 'cafeteria', 'bosque']) : undefined;
    const cuantos = azar.entero(4, 6);
    const pasos: PasoSesion[] = [{ tipo: 'respiracion', hecho: true }];
    estado.enfoque.push({ id: id('f'), fecha: t, tipo: 'respiracion', minutos: 1, ambiente: 'silencio', completada: true, dispositivo: movil ? MOVIL.id : PC.id });
    t += 70_000;
    const diasDeCiclo = d < 28 ? d : d < 57 ? d - 28 : d - 57;
    const semanaCiclo = Math.min(4, Math.floor(diasDeCiclo / 7) + 1);
    for (let k = 0; k < cuantos; k++) {
      const juego = JUEGOS[(rotacion * 5 + k * 7 + azar.entero(0, 2)) % JUEGOS.length]!;
      const opciones: Parameters<typeof jugar>[3] = { sesion: sesionId, ajuste: semanaCiclo === 4 ? -1.2 : 0 };
      if (ambienteDia) opciones.ambiente = ambienteDia;
      const p = jugar(juego, t, movil, opciones);
      t += Math.round(p.duracion * 1000) + 25_000;
      pasos.push({ tipo: 'juego', juego: juego.id, papel: k === 0 ? 'calentamiento' : k === cuantos - 1 ? 'cierre' : 'nucleo', hecho: true, partida: p.id });
    }
    rotacion++;
    const sesion: SesionEntrenamiento = {
      id: sesionId,
      fecha: inicioSesion,
      dia: claveDia(dia),
      tipo: 'diaria',
      pasos,
      motivo: 'Sesión de demostración.',
      completada: true,
      fin: t,
      ciclo: d < 28 ? 1 : d < 57 ? 2 : 3,
      semanaCiclo,
    };
    estado.sesiones.push(sesion);

    // Algunas partidas sueltas y bloques de concentración.
    if (azar.probabilidad(0.25) && t + 720_000 < ahora) {
      jugar(azar.elegir(JUEGOS), t + 600_000, movil, {});
    }
    if (azar.probabilidad(0.34) && t + 3_600_000 < ahora) {
      estado.enfoque.push({
        id: id('f'),
        fecha: t + 1_800_000,
        tipo: 'enfoque',
        minutos: azar.elegir([25, 25, 50, 15]),
        ambiente: azar.elegir(['lluvia', 'flujo', 'marron', 'cafeteria']),
        completada: azar.probabilidad(0.85),
        dispositivo: PC.id,
      });
    }
  }

  partidas.sort((a, b) => a.fecha - b.fecha);
  estado.juegos = reconstruirProgreso(partidas);
  estado.perfil = { bienvenidaVista: true, avisoDatosVisto: true };
  estado.actualizado = ahora;
  return { estado, partidas };
}

/** Entorno de demostración: todo en memoria. */
export function entornoDemo(): Entorno {
  return { backend: new BackendMemoria(), dispositivo: PC, sinGuardado: false };
}
