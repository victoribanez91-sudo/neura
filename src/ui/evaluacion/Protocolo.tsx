/**
 * Protocolo de la evaluación: calibración y las doce pruebas en orden fijo, sin pausas. Si se
 * abandona, no se guarda nada: una evaluación solo cuenta entera.
 */
import { AnimatePresence } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../app/avisos';
import { nav } from '../../app/navegacion';
import { neura, usarAlmacen } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import { medirFotogramas, resumirCalibracion } from '../../evaluacion/calibracion';
import { PRUEBAS, diasParaRepetir, edadEn } from '../../evaluacion/protocolo';
import { LAMINAS_TMT } from '../../evaluacion/pruebas/tmt';
import { ORDEN_PRUEBAS, type Calibracion, type EvaluacionNeuro, type IdPrueba, type ResultadoPrueba } from '../../evaluacion/tipos';
import { buscarVoz } from '../../evaluacion/voz';
import { Azar } from '../../nucleo/azar';
import { nuevoId } from '../../nucleo/ids';
import { Boton } from '../componentes/Boton';
import { Dialogo } from '../componentes/Dialogo';
import { PruebaCorsi, PruebaSpanVerbal } from './PruebasMemoria';
import { PruebaMatrices, PruebaRotacion, PruebaSeries, PruebaVerbal } from './PruebasRazonamiento';
import { PruebaReaccion, PruebaTmt } from './PruebasVelocidad';

type Paso = { tipo: 'calibracion' } | { tipo: 'instrucciones'; i: number } | { tipo: 'prueba'; i: number };

const PULSACIONES = 5;

function PasoCalibracion({ alTerminar }: { alTerminar(c: Calibracion): void }) {
  const [progreso, setProgreso] = useState(0);
  const [intervalos, setIntervalos] = useState<number[] | null>(null);
  const [retardos, setRetardos] = useState<number[]>([]);
  const [resultado, setResultado] = useState<Calibracion | null>(null);

  useEffect(() => {
    let vivo = true;
    void medirFotogramas((p) => vivo && setProgreso(p)).then((v) => vivo && setIntervalos(v));
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    if (!intervalos || resultado) return;
    const alTeclear = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      const r = performance.now() - e.timeStamp;
      setRetardos((v) => {
        const n = [...v, r];
        if (n.length >= PULSACIONES) setResultado(resumirCalibracion(intervalos, n));
        return n;
      });
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [intervalos, resultado]);

  return (
    <div className="ev-instrucciones">
      <h1>Calibración</h1>
      {!intervalos && (
        <>
          <p className="tenue">Midiendo la pantalla. No toques nada…</p>
          <div className="ev-barra">
            <span style={{ width: `${Math.round(progreso * 100)}%` }} />
          </div>
        </>
      )}
      {intervalos && !resultado && (
        <p>
          Ahora pulsa la <strong>barra espaciadora</strong> {PULSACIONES} veces, sin prisa. Llevas {retardos.length}.
        </p>
      )}
      {resultado && (
        <>
          <ul className="ev-lista">
            <li>
              Pantalla: <strong>{Math.round(resultado.hz)} Hz</strong> (un fotograma cada {resultado.periodo.toFixed(1).replace('.', ',')} ms)
            </li>
            <li>
              Retardo estimado de este equipo: <strong>{Math.round(resultado.retardoEstimado)} ms</strong>, con un margen de ±{Math.round(resultado.duda)} ms
            </li>
          </ul>
          <p className="tenue pequeno">
            El retardo se descuenta del tiempo de reacción. Solo se puede medir la parte del programa; la del ratón, el teclado y la pantalla se estima, y por eso esa
            prueba es muy orientativa.
          </p>
          {!resultado.fiable && (
            <p className="ev-aviso">
              La pantalla va irregular en este momento, así que el tiempo de reacción no se comparará. Cerrar otros programas suele arreglarlo.
            </p>
          )}
          <Boton variante="primario" tam="g" onClick={() => alTerminar(resultado)}>
            Continuar
          </Boton>
        </>
      )}
    </div>
  );
}

export function Protocolo() {
  const almacen = usarAlmacen();
  const { perfil, evaluaciones } = almacen.estado.neuro;
  const semilla = useMemo(() => Azar.semillaNueva(), []);
  const azar = useMemo(() => new Azar(semilla), [semilla]);
  const [paso, setPaso] = useState<Paso>({ tipo: 'calibracion' });
  const [salir, setSalir] = useState(false);
  const [voz, setVoz] = useState<SpeechSynthesisVoice | null | undefined>(undefined);
  const calibracion = useRef<Calibracion | null>(null);
  const resultados = useRef<Partial<Record<IdPrueba, ResultadoPrueba>>>({});
  const antesDeTiempo = useMemo(() => diasParaRepetir(evaluaciones, Date.now()) > 0, [evaluaciones]);
  const lamina = evaluaciones.length % LAMINAS_TMT;

  useEffect(() => {
    audio.ponerAmbiente('silencio', 1);
    audio.ponerMusica('ninguna');
    void buscarVoz().then(setVoz);
    // El «atrás» del sistema no saca de la evaluación: pregunta antes.
    nav.guardia = () => {
      setSalir(true);
      return true;
    };
    return () => {
      nav.guardia = null;
    };
  }, []);

  const terminar = (id: IdPrueba, r: ResultadoPrueba, i: number): void => {
    resultados.current[id] = r;
    if (i + 1 < ORDEN_PRUEBAS.length) {
      setPaso({ tipo: 'instrucciones', i: i + 1 });
      return;
    }
    const ahora = Date.now();
    const d = neura().entorno.dispositivo;
    const ev: EvaluacionNeuro = {
      id: nuevoId(),
      fecha: ahora,
      edad: edadEn(perfil.nacimiento, ahora),
      estudios: perfil.estudios,
      dispositivo: {
        id: d.id,
        tipo: d.tipo,
        nombre: d.nombre,
        detalle: `${Math.round(window.screen.width * window.devicePixelRatio)}×${Math.round(window.screen.height * window.devicePixelRatio)}`,
      },
      calibracion: calibracion.current!,
      semilla,
      antesDeTiempo,
      voz: voz?.name ?? '',
      resultados: resultados.current,
    };
    void almacen
      .actualizar((e) => {
        e.neuro.evaluaciones.push(ev);
      })
      .then(() => almacen.copiaAutomatica(true))
      .catch(() => avisar('No se ha podido guardar la evaluación.', 'mal', 6000));
    nav.guardia = null;
    nav.reemplazar({ p: 'neuroInforme', id: ev.id });
  };

  let cuerpo;
  if (voz === undefined) cuerpo = null;
  else if (paso.tipo === 'calibracion') {
    cuerpo = (
      <PasoCalibracion
        alTerminar={(c) => {
          calibracion.current = c;
          setPaso({ tipo: 'instrucciones', i: 0 });
        }}
      />
    );
  } else {
    const id = ORDEN_PRUEBAS[paso.i]!;
    const info = PRUEBAS[id];
    if (paso.tipo === 'instrucciones') {
      const dictada = id === 'digitosDirectos' || id === 'digitosInversos' || id === 'letrasNumeros';
      cuerpo = (
        <div className="ev-instrucciones">
          <p className="ev-prueba__estado">
            Prueba {paso.i + 1} de {ORDEN_PRUEBAS.length}
          </p>
          <h1>{info.nombre}</h1>
          {info.instrucciones.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {dictada && !voz && (
            <p className="ev-aviso">
              Este equipo no tiene ninguna voz en español, así que los elementos se mostrarán en pantalla y esta prueba quedará sin comparación. Se instala en Windows:
              Configuración → Hora e idioma → Voz.
            </p>
          )}
          <Boton variante="primario" tam="g" onClick={() => setPaso({ tipo: 'prueba', i: paso.i })}>
            Empezar
          </Boton>
        </div>
      );
    } else {
      const fin = (r: ResultadoPrueba): void => terminar(id, r, paso.i);
      switch (id) {
        case 'digitosDirectos':
        case 'digitosInversos':
        case 'letrasNumeros':
          cuerpo = <PruebaSpanVerbal key={id} tipo={id} azar={azar} voz={voz} alTerminar={fin} />;
          break;
        case 'corsiDirecto':
        case 'corsiInverso':
          cuerpo = <PruebaCorsi key={id} inverso={id === 'corsiInverso'} azar={azar} alTerminar={fin} />;
          break;
        case 'tmtA':
        case 'tmtB':
          cuerpo = <PruebaTmt key={id} parte={id === 'tmtA' ? 'A' : 'B'} lamina={lamina} alTerminar={fin} />;
          break;
        case 'reaccion':
          cuerpo = <PruebaReaccion azar={azar} alTerminar={fin} />;
          break;
        case 'matrices':
          cuerpo = <PruebaMatrices azar={azar} alTerminar={fin} />;
          break;
        case 'series':
          cuerpo = <PruebaSeries azar={azar} alTerminar={fin} />;
          break;
        case 'rotacion':
          cuerpo = <PruebaRotacion azar={azar} alTerminar={fin} />;
          break;
        case 'verbal':
          cuerpo = <PruebaVerbal azar={azar} alTerminar={fin} />;
          break;
      }
    }
  }

  const i = paso.tipo === 'calibracion' ? -1 : paso.i;
  return (
    <div className="ev-protocolo">
      <header className="ev-protocolo__barra">
        <span className="ev-protocolo__titulo">{i < 0 ? 'Evaluación neuropsicológica' : PRUEBAS[ORDEN_PRUEBAS[i]!].nombre}</span>
        <div className="ev-protocolo__pasos" aria-hidden="true">
          {ORDEN_PRUEBAS.map((id, n) => (
            <span key={id} data-estado={n < i ? 'hecho' : n === i ? 'ahora' : ''} />
          ))}
        </div>
        <button type="button" className="ev-protocolo__salir" onClick={() => setSalir(true)}>
          Abandonar
        </button>
      </header>
      <div className="ev-protocolo__cuerpo">{cuerpo}</div>
      <AnimatePresence>
        {salir && (
          <Dialogo
            titulo="¿Abandonar la evaluación?"
            alCerrar={() => setSalir(false)}
            acciones={
              <>
                <Boton
                  variante="peligro"
                  onClick={() => {
                    nav.guardia = null;
                    nav.volver();
                  }}
                >
                  Abandonar
                </Boton>
                <Boton variante="primario" onClick={() => setSalir(false)}>
                  Seguir
                </Boton>
              </>
            }
          >
            <p className="tenue">La evaluación solo vale entera: si la dejas ahora, no se guarda nada de lo que llevas. El reloj de la prueba en curso no se detiene.</p>
          </Dialogo>
        )}
      </AnimatePresence>
    </div>
  );
}
