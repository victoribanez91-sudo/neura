/**
 * Lo que la app tiene que contar al abrirse, de una en una y solo cuando toca:
 *  1. La bienvenida, la primera vez.
 *  2. Cualquier incidencia con los datos (un archivo dañado que se ha recuperado, datos de
 *     una versión más nueva, un navegador que no deja guardar…). Nunca se calla.
 *  3. En el iPhone y en el navegador, el recordatorio semanal de exportar una copia.
 * Nada de esto interrumpe una partida ni una sesión en curso.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState, type CSSProperties } from 'react';
import { avisar } from '../app/avisos';
import { nav, usarRuta } from '../app/navegacion';
import { neura, usarAlmacen } from '../app/nucleo';
import type { AvisoCarga } from '../datos/almacen';
import { fechaHora } from '../nucleo/fechas';
import { esIOS, esInstalada } from '../plataforma/entorno';
import { Boton } from './componentes/Boton';
import { Dialogo } from './componentes/Dialogo';
import { Icono, Logo, type NombreIcono } from './Icono';

const PUNTOS: ReadonlyArray<{ icono: NombreIcono; color: string; titulo: string; texto: string }> = [
  {
    icono: 'reloj',
    color: 'var(--atencion)',
    titulo: 'Diez minutos al día',
    texto: 'Un entrenamiento corto y distinto cada día, que ajusta su dificultad a ti.',
  },
  {
    icono: 'tendencia',
    color: 'var(--flexibilidad)',
    titulo: 'Tu propio progreso',
    texto: 'Te comparas solo contigo. Sin promesas milagro: se mejora en lo que se practica.',
  },
  {
    icono: 'escudo',
    color: 'var(--memoria)',
    titulo: 'Todo se queda en tu dispositivo',
    texto: 'Sin cuentas ni conexión. Tu progreso se guarda solo, con copias de seguridad automáticas.',
  },
];

function Bienvenida({ alTerminar }: { alTerminar(evaluar: boolean): void }) {
  const enSafari = esIOS() && !esInstalada();
  return (
    <motion.div className="bienvenida" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
      <motion.div
        className="bienvenida__caja"
        role="dialog"
        aria-modal="true"
        aria-label="Bienvenida"
        initial={{ y: 22, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 26, delay: 0.1 }}
      >
        {/* Dos bloques: en vertical van uno bajo el otro; en ventanas anchas y bajas, lado a lado. */}
        <div className="bienvenida__bloque">
          <Logo tam={3.6} />
          <div>
            <h1 className="bienvenida__titulo">Te damos la bienvenida a Neura</h1>
            <p className="tenue" style={{ marginTop: '0.5rem', fontSize: '1.05rem' }}>
              Juegos breves para ejercitar memoria, atención, reflejos, cálculo y lenguaje.
            </p>
          </div>
        </div>
        <div className="bienvenida__bloque">
          <ul className="bienvenida__puntos">
            {PUNTOS.map((p) => (
              <li key={p.titulo} className="bienvenida__punto" style={{ '--area': p.color } as CSSProperties}>
                <span className="bienvenida__icono">
                  <Icono nombre={p.icono} tam={1.35} />
                </span>
                <div>
                  <strong>{p.titulo}</strong>
                  <span>{p.texto}</span>
                </div>
              </li>
            ))}
          </ul>
          {enSafari && (
            <p className="aviso-caja">
              <Icono nombre="info" tam={1.1} />
              <span>
                Para usarla como una app (a pantalla completa y sin conexión), toca <strong>Compartir</strong> en Safari y elige <strong>Añadir a pantalla de inicio</strong>.
              </span>
            </p>
          )}
          <div className="bienvenida__acciones">
            <Boton variante="primario" tam="g" ancho autoFocus sonido="navegar" onClick={() => alTerminar(true)}>
              Hacer la evaluación (10 min)
            </Boton>
            <Boton variante="fantasma" ancho onClick={() => alTerminar(false)}>
              Explorar por mi cuenta
            </Boton>
          </div>
          <p className="muy-tenue pequeno" style={{ textAlign: 'center' }}>
            La evaluación mide tu punto de partida en las ocho áreas. Mejor con auriculares.
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

function textoDeAviso(a: AvisoCarga): string | null {
  switch (a.tipo) {
    case 'respaldo':
      return 'Un archivo de datos estaba dañado y se ha recuperado de su respaldo automático. Como mucho se habrá perdido lo último que se estaba guardando.';
    case 'copia':
      return `Tus datos no se podían leer y se han recuperado de la copia de seguridad del ${fechaHora(a.fecha)}. Puede faltar lo que hicieras después de esa fecha.`;
    case 'irrecuperable':
      return a.documento === 'estado'
        ? 'Los ajustes guardados no se han podido leer ni recuperar. Tus niveles y récords se han reconstruido a partir del historial de partidas; los ajustes vuelven a sus valores iniciales.'
        : 'Una parte del historial de partidas no se ha podido leer ni recuperar de ninguna copia. El resto de tus datos está intacto.';
    case 'version-futura':
      return 'Estos datos se guardaron con una versión más nueva de Neura. Para no estropearlos, se muestran sin permitir cambios: actualiza Neura a la última versión para seguir entrenando.';
    default:
      return null;
  }
}

export function AvisosDeArranque() {
  const almacen = usarAlmacen();
  const { entorno } = neura();
  const ruta = usarRuta();
  const [incidenciasVistas, setIncidenciasVistas] = useState(false);
  const [recordatorioVisto, setRecordatorioVisto] = useState(false);

  // Una actualización de formato no es un problema: basta con un aviso breve.
  useEffect(() => {
    if (almacen.avisos.some((a) => a.tipo === 'migrado')) {
      avisar('Tus datos se han actualizado al formato nuevo. Antes se ha guardado una copia.', 'ok', 6000);
    }
  }, [almacen]);

  const inmersiva = ruta.p === 'jugar' || ruta.p === 'sesion' || ruta.p === 'respiracion';
  const perfil = almacen.estado.perfil;

  const incidencias: string[] = [];
  for (const a of almacen.avisos) {
    const t = textoDeAviso(a);
    if (t && !incidencias.includes(t)) incidencias.push(t);
  }
  if (entorno.aviso) incidencias.push(entorno.aviso);
  if (entorno.sinGuardado) {
    incidencias.push('Este navegador no deja guardar datos (puede que estés en una ventana privada). Puedes jugar, pero el progreso se perderá al cerrar.');
  }

  let contenido: 'bienvenida' | 'incidencias' | 'recordatorio' | null = null;
  if (!inmersiva) {
    if (incidencias.length > 0 && !incidenciasVistas) contenido = 'incidencias';
    // La bienvenida es para quien estrena la app: con partidas ya guardadas (por ejemplo,
    // tras restaurar una copia) no tiene sentido.
    else if (!perfil.bienvenidaVista && almacen.partidas.length === 0 && !almacen.soloLectura) contenido = 'bienvenida';
    else if (!recordatorioVisto && !almacen.soloLectura && almacen.debeAvisarExportacion()) contenido = 'recordatorio';
  }

  const posponer = (): void => {
    setRecordatorioVisto(true);
    void almacen.actualizar((e) => {
      e.copias.ultimoAviso = Date.now();
    });
  };

  return (
    <AnimatePresence>
      {contenido === 'bienvenida' && (
        <Bienvenida
          key="bienvenida"
          alTerminar={(evaluar) => {
            void almacen.actualizar((e) => {
              e.perfil.bienvenidaVista = true;
              e.perfil.avisoDatosVisto = true;
            });
            if (evaluar) nav.ir({ p: 'sesion', tipo: 'evaluacion' });
          }}
        />
      )}

      {contenido === 'incidencias' && (
        <Dialogo
          key="incidencias"
          titulo="Sobre tus datos"
          acciones={
            <>
              <Boton
                variante="fantasma"
                onClick={() => {
                  setIncidenciasVistas(true);
                  nav.irAPestana('mas');
                  nav.ir({ p: 'copias' });
                }}
              >
                Ver copias de seguridad
              </Boton>
              <Boton variante="primario" autoFocus onClick={() => setIncidenciasVistas(true)}>
                Entendido
              </Boton>
            </>
          }
        >
          {incidencias.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </Dialogo>
      )}

      {contenido === 'recordatorio' && (
        <Dialogo
          key="recordatorio"
          titulo="Guarda una copia fuera de la app"
          alCerrar={posponer}
          acciones={
            <>
              <Boton variante="fantasma" onClick={posponer}>
                Más tarde
              </Boton>
              <Boton
                variante="primario"
                autoFocus
                onClick={() => {
                  posponer();
                  nav.irAPestana('mas');
                  nav.ir({ p: 'copias' });
                }}
              >
                Exportar ahora
              </Boton>
            </>
          }
        >
          <p>
            {esIOS()
              ? 'En el iPhone tu progreso vive dentro de la app: si se borra el icono o los datos de Safari, se pierde.'
              : 'En el navegador tu progreso vive en los datos de este sitio: si se borran, se pierde.'}{' '}
            Hace más de una semana que no exportas una copia.
          </p>
          <p className="muy-tenue pequeno">Tarda unos segundos y te lo recordaremos, como mucho, una vez por semana.</p>
        </Dialogo>
      )}
    </AnimatePresence>
  );
}
