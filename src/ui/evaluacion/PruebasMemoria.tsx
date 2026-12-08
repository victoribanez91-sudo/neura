/**
 * Pruebas de amplitud de la evaluación: Dígitos (directos e inversos), Letras y números y
 * Cubos de Corsi. La lógica y las reglas están en `evaluacion/pruebas/span.ts`.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Azar } from '../../nucleo/azar';
import {
  CORSI,
  DIGITOS_DIRECTOS,
  DIGITOS_INVERSOS,
  LETRAS,
  LETRAS_NUMEROS,
  NOMBRE_DIGITO,
  ProcedimientoSpan,
  TABLERO_CORSI,
  nombreCaracter,
  ordenarLetrasNumeros,
  secuenciaCubos,
  secuenciaDigitos,
  secuenciaLetrasNumeros,
} from '../../evaluacion/pruebas/span';
import type { ResultadoSpan } from '../../evaluacion/tipos';
import { dictar, type Dictado } from '../../evaluacion/voz';
import { Boton } from '../componentes/Boton';

type Fase = 'atento' | 'presentando' | 'respuesta' | 'correccion';

/* ───────────────────────── Dígitos y Letras y números ───────────────────────── */

export interface PropsVerbal {
  tipo: 'digitosDirectos' | 'digitosInversos' | 'letrasNumeros';
  azar: Azar;
  voz: SpeechSynthesisVoice | null;
  alTerminar(resultado: ResultadoSpan): void;
}

export function PruebaSpanVerbal({ tipo, azar, voz, alTerminar }: PropsVerbal) {
  const letras = tipo === 'letrasNumeros';
  const proc = useMemo(
    () => new ProcedimientoSpan(tipo === 'digitosDirectos' ? DIGITOS_DIRECTOS : tipo === 'digitosInversos' ? DIGITOS_INVERSOS : LETRAS_NUMEROS),
    [tipo],
  );
  // El primer ensayo es un ejemplo: no puntúa y enseña la respuesta correcta.
  const [ejemplo, setEjemplo] = useState(true);
  const [fase, setFase] = useState<Fase>('atento');
  const [secuencia, setSecuencia] = useState<string[]>([]);
  const [respuesta, setRespuesta] = useState<string[]>([]);
  const [visible, setVisible] = useState<string | null>(null);
  const [numero, setNumero] = useState(0);
  const dictado = useRef<Dictado | null>(null);

  const esperada = (s: readonly string[]): string[] => (letras ? ordenarLetrasNumeros(s) : tipo === 'digitosInversos' ? s.slice().reverse() : s.slice());

  // Presenta un ensayo cada vez que cambia `numero`.
  useEffect(() => {
    const actual = ejemplo ? { longitud: letras ? 3 : 2 } : proc.actual();
    if (!actual) return;
    const s = letras ? secuenciaLetrasNumeros(azar, actual.longitud) : secuenciaDigitos(azar, actual.longitud).map(String);
    setSecuencia(s);
    setRespuesta([]);
    setFase('atento');
    const relojes: number[] = [];
    relojes.push(
      window.setTimeout(() => {
        setFase('presentando');
        if (voz) {
          dictado.current = dictar(letras ? s.map(nombreCaracter) : s.map((d) => NOMBRE_DIGITO[Number(d)]!), voz);
          void dictado.current.fin.then(() => relojes.push(window.setTimeout(() => setFase('respuesta'), 350)));
        } else {
          // Sin voz en español: se muestran en pantalla, uno por segundo.
          s.forEach((c, i) => {
            relojes.push(window.setTimeout(() => setVisible(c), i * 1000));
            relojes.push(window.setTimeout(() => setVisible(null), i * 1000 + 750));
          });
          relojes.push(window.setTimeout(() => setFase('respuesta'), s.length * 1000));
        }
      }, 900),
    );
    return () => {
      for (const r of relojes) window.clearTimeout(r);
      dictado.current?.cancelar();
      setVisible(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numero]);

  const confirmar = (): void => {
    if (fase !== 'respuesta' || respuesta.length === 0) return;
    const correcto = respuesta.join('') === esperada(secuencia).join('');
    if (ejemplo) {
      setFase('correccion');
      return;
    }
    proc.registrar(secuencia.join(' '), respuesta.join(' '), correcto);
    if (proc.actual()) setNumero((n) => n + 1);
    else alTerminar({ ...proc.resultado(), modalidad: voz ? 'audio' : 'visual' });
  };

  const teclas = letras ? [...'123456789', ...LETRAS.map((l) => l.letra)] : [...'123456789'];
  const anadir = (c: string): void => {
    if (fase !== 'respuesta') return;
    setRespuesta((r) => (r.length < 10 ? [...r, c] : r));
  };

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase();
      if (e.key === 'Enter') {
        e.preventDefault();
        if (fase === 'correccion') {
          setEjemplo(false);
          setNumero((n) => n + 1);
        } else confirmar();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setRespuesta((r) => r.slice(0, -1));
      } else if (teclas.includes(k)) {
        e.preventDefault();
        anadir(k);
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  });

  const bien = respuesta.join('') === esperada(secuencia).join('');
  return (
    <div className="ev-prueba">
      <p className="ev-prueba__estado">{ejemplo ? 'Ejemplo (no puntúa)' : `Serie de ${secuencia.length}`}</p>
      <div className="ev-escucha" data-fase={fase}>
        {fase === 'atento' && <span className="tenue">Atención…</span>}
        {fase === 'presentando' && (voz ? <span className="ev-escucha__onda" aria-label="Escucha" /> : <span className="ev-escucha__signo">{visible ?? ''}</span>)}
        {(fase === 'respuesta' || fase === 'correccion') && (
          <div className="ev-respuesta" aria-live="polite">
            {respuesta.length === 0 ? <span className="muy-tenue">Escribe tu respuesta</span> : respuesta.map((c, i) => <span key={i}>{c}</span>)}
          </div>
        )}
      </div>
      {fase === 'correccion' && (
        <div className="ev-correccion">
          <p>
            {bien ? 'Correcto.' : 'No era así.'} La respuesta era <strong>{esperada(secuencia).join(' ')}</strong>.
          </p>
          <Boton
            variante="primario"
            atajo="Intro"
            onClick={() => {
              setEjemplo(false);
              setNumero((n) => n + 1);
            }}
          >
            Empezar la prueba
          </Boton>
        </div>
      )}
      {fase === 'respuesta' && (
        <>
          <div className={'ev-teclado' + (letras ? ' ev-teclado--letras' : '')}>
            {teclas.map((c) => (
              <button key={c} type="button" className="ev-tecla" onClick={() => anadir(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="ev-acciones">
            <Boton icono="atras" sonido={false} onClick={() => setRespuesta((r) => r.slice(0, -1))} disabled={respuesta.length === 0}>
              Borrar
            </Boton>
            <Boton variante="primario" atajo="Intro" sonido={false} onClick={confirmar} disabled={respuesta.length === 0}>
              Confirmar
            </Boton>
          </div>
        </>
      )}
    </div>
  );
}

/* ───────────────────────────── Cubos de Corsi ───────────────────────────── */

export interface PropsCorsi {
  inverso: boolean;
  azar: Azar;
  alTerminar(resultado: ResultadoSpan): void;
}

export function PruebaCorsi({ inverso, azar, alTerminar }: PropsCorsi) {
  const proc = useMemo(() => new ProcedimientoSpan(CORSI), []);
  const [ejemplo, setEjemplo] = useState(true);
  const [fase, setFase] = useState<Fase>('atento');
  const [secuencia, setSecuencia] = useState<number[]>([]);
  const [pulsados, setPulsados] = useState<number[]>([]);
  const [encendido, setEncendido] = useState<number | null>(null);
  const [numero, setNumero] = useState(0);

  const esperada = (s: readonly number[]): number[] => (inverso ? s.slice().reverse() : s.slice());

  useEffect(() => {
    const actual = ejemplo ? { longitud: 2 } : proc.actual();
    if (!actual) return;
    const s = secuenciaCubos(azar, actual.longitud);
    setSecuencia(s);
    setPulsados([]);
    setFase('atento');
    const relojes: number[] = [];
    relojes.push(
      window.setTimeout(() => {
        setFase('presentando');
        // Un cubo por segundo: 700 ms encendido y 300 ms apagado.
        s.forEach((c, i) => {
          relojes.push(window.setTimeout(() => setEncendido(c), i * 1000));
          relojes.push(window.setTimeout(() => setEncendido(null), i * 1000 + 700));
        });
        relojes.push(window.setTimeout(() => setFase('respuesta'), s.length * 1000));
      }, 900),
    );
    return () => {
      for (const r of relojes) window.clearTimeout(r);
      setEncendido(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numero]);

  const pulsar = (cubo: number): void => {
    if (fase !== 'respuesta' || pulsados.length >= secuencia.length) return;
    const nuevos = [...pulsados, cubo];
    setPulsados(nuevos);
    setEncendido(cubo);
    window.setTimeout(() => setEncendido((e) => (e === cubo ? null : e)), 220);
    if (nuevos.length < secuencia.length) return;
    const correcto = nuevos.join() === esperada(secuencia).join();
    window.setTimeout(() => {
      if (ejemplo) {
        setFase('correccion');
        return;
      }
      proc.registrar(secuencia.map((c) => c + 1).join(' '), nuevos.map((c) => c + 1).join(' '), correcto);
      if (proc.actual()) setNumero((n) => n + 1);
      else alTerminar(proc.resultado());
    }, 450);
  };

  const bien = pulsados.join() === esperada(secuencia).join();
  return (
    <div className="ev-prueba">
      <p className="ev-prueba__estado">
        {ejemplo ? 'Ejemplo (no puntúa)' : `Secuencia de ${secuencia.length}`}
        {fase === 'presentando' ? ' · Mira' : fase === 'respuesta' ? (inverso ? ' · Tu turno: en orden inverso' : ' · Tu turno') : ''}
      </p>
      <div className="ev-corsi">
        {TABLERO_CORSI.map((p, i) => (
          <button
            key={i}
            type="button"
            className={'ev-cubo' + (encendido === i ? ' ev-cubo--encendido' : '')}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            aria-label={`Cubo ${i + 1}`}
            disabled={fase !== 'respuesta'}
            onPointerDown={() => pulsar(i)}
          />
        ))}
      </div>
      {fase === 'correccion' && (
        <div className="ev-correccion">
          <p>{bien ? 'Correcto.' : inverso ? 'No era así: había que pulsarlos del último al primero.' : 'No era así: había que pulsarlos en el mismo orden.'}</p>
          <Boton
            variante="primario"
            onClick={() => {
              setEjemplo(false);
              setNumero((n) => n + 1);
            }}
          >
            Empezar la prueba
          </Boton>
        </div>
      )}
    </div>
  );
}
