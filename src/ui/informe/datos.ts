/**
 * Prepara los textos y cifras del informe mensual (lo que se ve en pantalla y lo que se
 * dibuja en la imagen) a partir del resumen calculado en `progreso/estadisticas`. Código puro.
 */
import { AREAS, INFO_AREA } from '../../nucleo/areas';
import { MESES, claveMes, fechaCorta, mesLargo } from '../../nucleo/fechas';
import { conSigno, entero, milisegundos, minutosTexto, plural } from '../../nucleo/formato';
import type { InformeMensual } from '../../progreso/estadisticas';
import { logroPorId } from '../../progreso/logros';
import type { DatosPoster } from './poster';

function mayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
}

/** Días que tiene un mes 'AAAA-MM'. */
export function diasDelMes(mes: string): number {
  const [a, m] = mes.split('-').map((x) => parseInt(x, 10));
  return new Date(a ?? 1970, m ?? 1, 0).getDate();
}

export interface TextosInforme {
  poster: DatosPoster;
  /** Resumen en dos o tres frases, sin exagerar. */
  resumen: string[];
  /** El mes aún no ha terminado. */
  enCurso: boolean;
}

export function prepararInforme(informe: InformeMensual, nombreJuego: (id: string) => string, ahora: number = Date.now()): TextosInforme {
  const mes = informe.mes;
  const enCurso = mes === claveMes(ahora);
  const dias = diasDelMes(mes);
  const hasta = enCurso ? new Date(ahora).getDate() : dias;
  const nombreMes = MESES[parseInt(mes.slice(5, 7), 10) - 1] ?? '';

  const inicio = informe.indicesInicio.global;
  const fin = informe.indicesFin.global;
  const cambio = inicio !== null && fin !== null ? fin - inicio : null;

  const cifras: DatosPoster['cifras'] = [
    { nombre: 'Días activos', valor: entero(informe.diasActivos), nota: `de ${hasta}` },
    { nombre: 'Partidas', valor: entero(informe.partidas) },
    { nombre: 'Tiempo de juego', valor: minutosTexto(informe.minutosJuego) },
    { nombre: 'Enfoque', valor: minutosTexto(informe.minutosEnfoque), nota: 'y respiración' },
    { nombre: 'Sesiones', valor: entero(informe.sesiones), nota: 'completadas' },
    { nombre: 'Mejor racha', valor: plural(informe.rachaMax, 'día', 'días'), nota: 'seguidos en el mes' },
  ];
  if (informe.reaccion !== null) cifras.push({ nombre: 'Reacción', valor: milisegundos(informe.reaccion), nota: 'mediana en Rayo' });
  if (informe.records.length > 0) cifras.push({ nombre: 'Récords', valor: entero(informe.records.length), nota: 'marcas nuevas' });

  const areas: DatosPoster['areas'] = AREAS.map((a) => {
    const antes = informe.indicesInicio.areas[a];
    const despues = informe.indicesFin.areas[a];
    return {
      nombre: INFO_AREA[a].nombre,
      valor: despues,
      cambio: antes !== null && despues !== null ? despues - antes : null,
      color: INFO_AREA[a].color,
    };
  });

  const poster: DatosPoster = {
    titulo: mayuscula(mesLargo(mes)),
    periodo: `Del 1 al ${hasta} de ${nombreMes}${enCurso ? ' (mes en curso)' : ''}`,
    cifras,
    indice: {
      valor: fin === null ? '—' : entero(fin),
      nota:
        fin === null
          ? 'Aún sin datos suficientes'
          : cambio === null
            ? 'Primer mes con datos'
            : cambio === 0
              ? 'Igual que al empezar el mes'
              : `${entero(Math.abs(cambio))} ${Math.abs(cambio) === 1 ? 'punto' : 'puntos'} ${cambio > 0 ? 'más' : 'menos'} que al empezar el mes`,
      signo: cambio === null ? 'sin' : cambio > 0 ? 'mas' : cambio < 0 ? 'menos' : 'igual',
    },
    areas,
    tope: Math.max(200, ...areas.map((a) => a.valor ?? 0)),
    masJugados: informe.masJugados.map((j) => ({ nombre: nombreJuego(j.juego), valor: plural(j.partidas, 'partida', 'partidas') })),
    records: informe.records.map((r) => ({ nombre: nombreJuego(r.juego), valor: entero(r.puntuacion) })),
    logros: informe.logros.map((id) => logroPorId(id)?.nombre ?? id),
    pie: `Generado con Neura el ${fechaCorta(ahora)}`,
  };

  // Resumen en frases: hechos, sin adjetivos de más.
  const resumen: string[] = [];
  if (informe.partidas === 0 && informe.minutosEnfoque === 0) {
    resumen.push('Este mes no hay actividad registrada.');
  } else {
    resumen.push(
      `${enCurso ? 'Llevas' : 'Entrenaste'} ${plural(informe.diasActivos, 'día', 'días')} de ${hasta}` +
        (informe.rachaMax >= 3 ? `, con una racha de ${informe.rachaMax} días seguidos.` : '.'),
    );
    if (cambio !== null && cambio > 0) resumen.push(`Tu índice global ha subido ${plural(cambio, 'punto', 'puntos')}.`);
    else if (cambio !== null && cambio < 0) resumen.push(`Tu índice global ha bajado ${plural(-cambio, 'punto', 'puntos')}: es normal que oscile de un mes a otro.`);
    else if (cambio === 0) resumen.push('Tu índice global se ha mantenido.');
    const mejor = informe.cambios[0];
    if (mejor && mejor.cambio > 0) resumen.push(`Lo que más ha mejorado: ${INFO_AREA[mejor.area].nombre} (${conSigno(mejor.cambio)}).`);
  }

  return { poster, resumen, enCurso };
}
