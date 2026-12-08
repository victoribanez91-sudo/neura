/**
 * Pruebas de velocidad de la evaluación: Trail Making Test (A y B) y tiempo de reacción
 * simple. Los tiempos se toman con la marca de tiempo del propio evento de entrada.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Azar } from '../../nucleo/azar';
import { ENSAYOS_PRACTICA, ENSAYOS_PRUEBA, RT_MAX, planReaccion, resumirReaccion } from '../../evaluacion/pruebas/reaccion';
import { generarLamina, type ParteTmt } from '../../evaluacion/pruebas/tmt';
import type { ResultadoReaccion, ResultadoTmt } from '../../evaluacion/tipos';
import { Boton } from '../componentes/Boton';

/* ───────────────────────────── Trail Making Test ───────────────────────────── */

const ANCHO = 1000;
const ALTO = 720;

export interface PropsTmt {
  parte: ParteTmt;
  lamina: number;
  alTerminar(resultado: ResultadoTmt): void;
}

export function PruebaTmt({ parte, lamina, alTerminar }: PropsTmt) {
  const [etapa, setEtapa] = useState<'ejemplo' | 'pausa' | 'prueba'>('ejemplo');
  const puntos = useMemo(() => (etapa === 'prueba' ? generarLamina(parte, lamina, 25) : generarLamina(parte, lamina + 100, 8)), [parte, lamina, etapa]);
  const [hechos, setHechos] = useState(0);
  const [error, setError] = useState<number | null>(null);
  const inicio = useRef(0);
  const errores = useRef(0);

  useEffect(() => {
    setHechos(0);
    setError(null);
    errores.current = 0;
    inicio.current = performance.now();
  }, [etapa]);

  const pulsar = (i: number, marca: number): void => {
    if (etapa === 'pausa' || i < hechos) return;
    if (i !== hechos) {
      errores.current++;
      setError(i);
      window.setTimeout(() => setError((e) => (e === i ? null : e)), 450);
      return;
    }
    const n = hechos + 1;
    setHechos(n);
    if (n < puntos.length) return;
    if (etapa === 'ejemplo') {
      window.setTimeout(() => setEtapa('pausa'), 400);
      return;
    }
    const segundos = Math.round((marca - inicio.current) / 100) / 10;
    window.setTimeout(() => alTerminar({ tipo: 'tmt', segundos, errores: errores.current, lamina }), 400);
  };

  if (etapa === 'pausa') {
    return (
      <div className="ev-prueba">
        <div className="ev-correccion">
          <p>Ejemplo terminado. Ahora la prueba: 25 círculos. El reloj empieza en cuanto aparezcan.</p>
          <Boton variante="primario" onClick={() => setEtapa('prueba')}>
            Empezar
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div className="ev-prueba ev-prueba--ancha">
      <p className="ev-prueba__estado">{etapa === 'ejemplo' ? 'Ejemplo (no puntúa)' : parte === 'A' ? 'Une los números por orden' : 'Alterna número y letra por orden'}</p>
      <svg className="ev-tmt" viewBox={`0 0 ${ANCHO} ${ALTO}`} role="group" aria-label="Lámina">
        <polyline
          className="ev-tmt__camino"
          points={puntos
            .slice(0, hechos)
            .map((p) => `${p.x * ANCHO},${p.y * ANCHO}`)
            .join(' ')}
        />
        {puntos.map((p, i) => (
          <g
            key={p.etiqueta}
            className={'ev-tmt__punto' + (i < hechos ? ' ev-tmt__punto--hecho' : '') + (error === i ? ' ev-tmt__punto--error' : '')}
            transform={`translate(${p.x * ANCHO} ${p.y * ANCHO})`}
            onPointerDown={(e) => pulsar(i, e.timeStamp)}
          >
            <circle r={30} />
            <text dy="0.36em" textAnchor="middle">
              {p.etiqueta}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ───────────────────────────── Tiempo de reacción ───────────────────────────── */

export interface PropsReaccion {
  azar: Azar;
  alTerminar(resultado: ResultadoReaccion): void;
}

export function PruebaReaccion({ azar, alTerminar }: PropsReaccion) {
  const plan = useMemo(() => [...planReaccion(azar, ENSAYOS_PRACTICA), ...planReaccion(azar, ENSAYOS_PRUEBA)], [azar]);
  const diana = useRef<HTMLDivElement>(null);
  const [indice, setIndice] = useState(0);
  const [aviso, setAviso] = useState<string | null>('Práctica');
  const fin = useRef(alTerminar);
  fin.current = alTerminar;

  useEffect(() => {
    // Todo el bucle va fuera de React: el estímulo se enciende dentro de un fotograma y su
    // hora es la de ese fotograma.
    let vivo = true;
    let i = 0;
    let inicioEstimulo = 0; // 0 = no hay estímulo pendiente de respuesta.
    let reloj = 0;
    let fotograma = 0;
    const tiempos: number[] = [];
    let anticipaciones = 0;
    let omisiones = 0;

    const apagar = (): void => {
      if (diana.current) diana.current.style.visibility = 'hidden';
    };

    const siguiente = (): void => {
      if (!vivo) return;
      if (i >= plan.length) {
        fin.current(resumirReaccion(tiempos, anticipaciones, omisiones));
        return;
      }
      setIndice(i);
      if (i === ENSAYOS_PRACTICA) {
        setAviso('Ahora la prueba');
        reloj = window.setTimeout(() => {
          setAviso(null);
          programar();
        }, 2200);
      } else {
        if (i === 1) setAviso(null);
        programar();
      }
    };

    const programar = (): void => {
      const ensayo = plan[i]!;
      reloj = window.setTimeout(() => {
        fotograma = requestAnimationFrame((t) => {
          if (!vivo || !diana.current) return;
          diana.current.style.left = ensayo.lado < 0 ? '30%' : '70%';
          diana.current.style.visibility = 'visible';
          inicioEstimulo = t;
          reloj = window.setTimeout(() => {
            apagar();
            // Queda margen para responder hasta RT_MAX.
            reloj = window.setTimeout(() => {
              if (inicioEstimulo === 0) return;
              inicioEstimulo = 0;
              if (i >= ENSAYOS_PRACTICA) omisiones++;
              i++;
              siguiente();
            }, RT_MAX - 200);
          }, 200);
        });
      }, ensayo.espera);
    };

    const responder = (marca: number): void => {
      if (!vivo) return;
      if (inicioEstimulo === 0) {
        // Pulsó sin estímulo: se anota y se vuelve a esperar.
        if (i >= ENSAYOS_PRACTICA && i < plan.length) anticipaciones++;
        return;
      }
      const rt = marca - inicioEstimulo;
      window.clearTimeout(reloj);
      apagar();
      inicioEstimulo = 0;
      if (i >= ENSAYOS_PRACTICA) tiempos.push(rt);
      i++;
      siguiente();
    };

    const alTeclear = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      responder(e.timeStamp);
    };
    const alPulsar = (e: PointerEvent): void => responder(e.timeStamp);
    window.addEventListener('keydown', alTeclear);
    window.addEventListener('pointerdown', alPulsar);
    siguiente();
    return () => {
      vivo = false;
      window.clearTimeout(reloj);
      cancelAnimationFrame(fotograma);
      window.removeEventListener('keydown', alTeclear);
      window.removeEventListener('pointerdown', alPulsar);
    };
  }, [plan]);

  const enPrueba = indice >= ENSAYOS_PRACTICA;
  return (
    <div className="ev-reaccion">
      <span className="ev-reaccion__cruz" aria-hidden="true">
        +
      </span>
      <div ref={diana} className="ev-reaccion__diana" style={{ visibility: 'hidden' }} />
      {aviso && <p className="ev-reaccion__aviso">{aviso}</p>}
      <p className="ev-reaccion__cuenta">
        {enPrueba ? `${Math.min(indice - ENSAYOS_PRACTICA + 1, ENSAYOS_PRUEBA)} / ${ENSAYOS_PRUEBA}` : `Práctica ${Math.min(indice + 1, ENSAYOS_PRACTICA)} / ${ENSAYOS_PRACTICA}`}
      </p>
    </div>
  );
}
