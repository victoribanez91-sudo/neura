/**
 * Pruebas sin comparación poblacional: matrices, series lógicas, rotación mental 3D y
 * razonamiento verbal. Todas puntúan aciertos y anotan el tiempo total.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Azar } from '../../nucleo/azar';
import { generarMatrices, generarSeries, generarVerbal, type Casilla } from '../../evaluacion/pruebas/razonamiento';
import { VISTA_BASE, generarRotaciones, giroX, giroY, multiplicar, proyectar, type Vec } from '../../evaluacion/pruebas/rotacion3d';
import type { ResultadoAciertos } from '../../evaluacion/tipos';
import { Boton } from '../componentes/Boton';

interface PropsRazonamiento {
  azar: Azar;
  alTerminar(resultado: ResultadoAciertos): void;
}

/** Lleva la cuenta de aciertos y tiempo, y avanza de elemento en elemento. */
function usarAvance(total: number, alTerminar: (r: ResultadoAciertos) => void): { indice: number; responder(correcto: boolean): void } {
  const [indice, setIndice] = useState(0);
  const aciertos = useRef(0);
  const inicio = useRef(performance.now());
  const responder = (correcto: boolean): void => {
    if (correcto) aciertos.current++;
    if (indice + 1 < total) setIndice(indice + 1);
    else alTerminar({ tipo: 'aciertos', aciertos: aciertos.current, total, segundos: Math.round((performance.now() - inicio.current) / 1000) });
  };
  return { indice, responder };
}

/** Atajos 1-9 para elegir una opción. */
function usarTeclasDeOpcion(cuantas: number, elegir: (i: number) => void): void {
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent): void => {
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= cuantas && !e.repeat) {
        e.preventDefault();
        elegir(n - 1);
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  });
}

/* ───────────────────────────── Matrices ───────────────────────────── */

function Forma({ forma, x, tam, relleno }: { forma: number; x: number; tam: number; relleno: number }) {
  const estilo = { fill: 'currentColor', fillOpacity: relleno === 0 ? 0 : relleno === 1 ? 0.38 : 1, stroke: 'currentColor', strokeWidth: 3 };
  const r = tam / 2;
  switch (forma) {
    case 0:
      return <circle cx={x} cy={50} r={r} style={estilo} />;
    case 1:
      return <rect x={x - r} y={50 - r} width={tam} height={tam} style={estilo} />;
    case 2:
      return <polygon points={`${x},${50 - r} ${x + r},${50 + r} ${x - r},${50 + r}`} style={estilo} />;
    default:
      return <polygon points={`${x},${50 - r * 1.15} ${x + r},50 ${x},${50 + r * 1.15} ${x - r},50`} style={estilo} />;
  }
}

function DibujoCasilla({ c }: { c: Casilla }) {
  const tam = c.cantidad === 1 ? 34 : c.cantidad === 2 ? 26 : 20;
  const hueco = tam + 6;
  const x0 = 50 - ((c.cantidad - 1) * hueco) / 2;
  const esquina = [
    [14, 14],
    [86, 14],
    [86, 86],
    [14, 86],
  ][c.marca]!;
  return (
    <svg viewBox="0 0 100 100" className="ev-casilla" aria-hidden="true">
      {Array.from({ length: c.cantidad }, (_, i) => (
        <Forma key={i} forma={c.forma} x={x0 + i * hueco} tam={tam} relleno={c.relleno} />
      ))}
      <circle cx={esquina[0]} cy={esquina[1]} r={5} fill="currentColor" />
    </svg>
  );
}

export function PruebaMatrices({ azar, alTerminar }: PropsRazonamiento) {
  const elementos = useMemo(() => generarMatrices(azar), [azar]);
  const { indice, responder } = usarAvance(elementos.length, alTerminar);
  const e = elementos[indice]!;
  const elegir = (i: number): void => {
    if (i < e.opciones.length) responder(i === e.correcta);
  };
  usarTeclasDeOpcion(e.opciones.length, elegir);
  return (
    <div className="ev-prueba">
      <p className="ev-prueba__estado">
        Cuadro {indice + 1} de {elementos.length}
      </p>
      <div className="ev-matriz">
        {e.casillas.map((c, i) => (
          <div key={i} className="ev-matriz__celda">
            <DibujoCasilla c={c} />
          </div>
        ))}
        <div className="ev-matriz__celda ev-matriz__celda--hueco">?</div>
      </div>
      <div className="ev-opciones ev-opciones--figuras">
        {e.opciones.map((c, i) => (
          <button key={i} type="button" className="ev-opcion" onClick={() => elegir(i)}>
            <span className="ev-opcion__num">{i + 1}</span>
            <DibujoCasilla c={c} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────────── Series ───────────────────────────── */

export function PruebaSeries({ azar, alTerminar }: PropsRazonamiento) {
  const elementos = useMemo(() => generarSeries(azar), [azar]);
  const { indice, responder } = usarAvance(elementos.length, alTerminar);
  const [texto, setTexto] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const e = elementos[indice]!;
  useEffect(() => {
    setTexto('');
    campo.current?.focus();
  }, [indice]);
  const valido = /^-?\d+$/.test(texto.trim());
  const confirmar = (): void => {
    if (valido) responder(Number(texto.trim()) === e.respuesta);
  };
  return (
    <div className="ev-prueba">
      <p className="ev-prueba__estado">
        Serie {indice + 1} de {elementos.length}
      </p>
      <div className="ev-serie">
        {e.terminos.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
        <span className="ev-serie__hueco">?</span>
      </div>
      <form
        className="ev-acciones"
        onSubmit={(ev) => {
          ev.preventDefault();
          confirmar();
        }}
      >
        <input
          ref={campo}
          className="ev-campo ev-campo--numero"
          inputMode="numeric"
          autoComplete="off"
          aria-label="El número que sigue"
          value={texto}
          onChange={(ev) => setTexto(ev.target.value.replace(/[^\d-]/g, '').slice(0, 7))}
        />
        <Boton variante="primario" type="submit" atajo="Intro" sonido={false} disabled={!valido}>
          Confirmar
        </Boton>
      </form>
    </div>
  );
}

/* ───────────────────────────── Rotación 3D ───────────────────────────── */

function Figura({ cubos, vista }: { cubos: readonly Vec[]; vista: ReturnType<typeof giroY> }) {
  const caras = useMemo(() => proyectar(cubos, vista), [cubos, vista]);
  return (
    <svg viewBox="-5 -5 10 10" className="ev-figura" aria-hidden="true">
      {caras.map((c, i) => (
        <polygon key={i} points={c.puntos.map((p) => p.join(',')).join(' ')} style={{ fill: `hsl(228 32% ${Math.round(24 + c.luz * 52)}%)` }} />
      ))}
    </svg>
  );
}

export function PruebaRotacion({ azar, alTerminar }: PropsRazonamiento) {
  const elementos = useMemo(() => generarRotaciones(azar), [azar]);
  const { indice, responder } = usarAvance(elementos.length, alTerminar);
  const e = elementos[indice]!;
  const vistaOtra = useMemo(() => multiplicar(VISTA_BASE, multiplicar(giroX(e.inclinacion), giroY(e.giro))), [e]);
  useEffect(() => {
    const alTeclear = (ev: KeyboardEvent): void => {
      if (ev.repeat) return;
      const k = ev.key.toLowerCase();
      if (k === 'm') responder(e.igual);
      else if (k === 'r') responder(!e.igual);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  });
  return (
    <div className="ev-prueba ev-prueba--ancha">
      <p className="ev-prueba__estado">
        Pareja {indice + 1} de {elementos.length}
      </p>
      <div className="ev-pareja">
        <Figura cubos={e.cubos} vista={VISTA_BASE} />
        <Figura cubos={e.otra} vista={vistaOtra} />
      </div>
      <div className="ev-acciones">
        <Boton tam="g" atajo="M" sonido={false} onClick={() => responder(e.igual)}>
          Es la misma, girada
        </Boton>
        <Boton tam="g" atajo="R" sonido={false} onClick={() => responder(!e.igual)}>
          Es su reflejo
        </Boton>
      </div>
    </div>
  );
}

/* ───────────────────────────── Verbal ───────────────────────────── */

export function PruebaVerbal({ azar, alTerminar }: PropsRazonamiento) {
  const elementos = useMemo(() => generarVerbal(azar), [azar]);
  const { indice, responder } = usarAvance(elementos.length, alTerminar);
  const e = elementos[indice]!;
  const elegir = (i: number): void => responder(i === e.correcta);
  usarTeclasDeOpcion(e.opciones.length, elegir);
  const palabra = (t: string): ReactNode => <strong>{t}</strong>;
  return (
    <div className="ev-prueba">
      <p className="ev-prueba__estado">
        Analogía {indice + 1} de {elementos.length}
      </p>
      <p className="ev-analogia">
        {palabra(e.a)} es a {palabra(e.b)} como {palabra(e.c)} es a…
      </p>
      <div className="ev-opciones">
        {e.opciones.map((o, i) => (
          <button key={o} type="button" className="ev-opcion ev-opcion--texto" onClick={() => elegir(i)}>
            <span className="ev-opcion__num">{i + 1}</span>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
