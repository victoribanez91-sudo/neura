/**
 * Raíz de la interfaz: arranca los servicios, monta el fondo y la navegación, y decide qué
 * pantalla se ve.
 */
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { Suspense, lazy, useEffect, useState } from 'react';
import { ponerAlDia } from '../app/entrenamiento';
import { vigilarLogros } from '../app/logros';
import { nav, usarRuta, type Ruta } from '../app/navegacion';
import { arrancar, neura, usarAjustes, type Nucleo } from '../app/nucleo';
import { audio } from '../audio/motor';
import { juegoPorId } from '../juegos/catalogo';
import type { OpcionesPartida } from '../motor/tipos';
import { esTauri } from '../plataforma/entorno';
import { alternarPantallaCompleta } from '../plataforma/ventana';
import { AvisosDeArranque } from './Arranque';
import { Boton } from './componentes/Boton';
import { BarraNavegacion, Fondo, Tostadas } from './Estructura';
import { Logo } from './Icono';
import { Acerca } from './pantallas/Acerca';
import { Ajustes } from './pantallas/Ajustes';
import { Copias } from './pantallas/Copias';
import { Enfoque } from './pantallas/Enfoque';
import { Estadisticas } from './pantallas/Estadisticas';
import { FichaJuego } from './pantallas/FichaJuego';
import { Informe } from './pantallas/Informe';
import { Inicio } from './pantallas/Inicio';
import { Juegos, colorArea } from './pantallas/Juegos';
import { Jugar } from './pantallas/Jugar';
import { Logros } from './pantallas/Logros';
import { Mas } from './pantallas/Mas';
import { PantallaRespiracion } from './pantallas/Respiracion';
import { Sesion } from './pantallas/Sesion';
import { Sonido } from './pantallas/Sonido';

/**
 * La evaluación neuropsicológica solo existe en el ejecutable de PC. En la versión web y de
 * móvil `__NEURA_ESCRITORIO__` vale `false`, esta importación desaparece al compilar y el
 * módulo no se incluye.
 */
const ModuloNeuro = __NEURA_ESCRITORIO__ ? lazy(() => import('./evaluacion/Modulo')) : null;

export function App() {
  const [nucleo, setNucleo] = useState<Nucleo | null>(null);

  useEffect(() => {
    void arrancar().then(setNucleo);
    // El audio solo puede arrancar tras un gesto del usuario (imprescindible en iPhone).
    const desbloquear = (): void => void audio.desbloquear();
    window.addEventListener('pointerdown', desbloquear, { passive: true });
    window.addEventListener('keydown', desbloquear);
    return () => {
      window.removeEventListener('pointerdown', desbloquear);
      window.removeEventListener('keydown', desbloquear);
    };
  }, []);

  useEffect(() => {
    if (!nucleo) return;
    // La app ya está pintada: se retira la pantalla de arranque de index.html.
    const arranque = document.getElementById('arranque');
    if (arranque) {
      arranque.setAttribute('data-fuera', '');
      window.setTimeout(() => arranque.remove(), 500);
    }
    // El plan se pone al día al abrir y cada vez que la app vuelve a primer plano (puede
    // haber cambiado el día).
    if (!nucleo.errorCarga) ponerAlDia(nucleo.almacen);
    const dejarLogros = nucleo.errorCarga ? null : vigilarLogros(nucleo.almacen);
    // Al ocultarse o cerrarse la app, se escribe ya lo que estuviera pendiente.
    const guardar = (): void => {
      if (document.visibilityState === 'hidden') void nucleo.almacen.vaciar();
      else if (!nucleo.errorCarga) ponerAlDia(nucleo.almacen);
    };
    document.addEventListener('visibilitychange', guardar);
    window.addEventListener('pagehide', guardar);
    return () => {
      dejarLogros?.();
      document.removeEventListener('visibilitychange', guardar);
      window.removeEventListener('pagehide', guardar);
    };
  }, [nucleo]);

  if (!nucleo) return null;
  if (nucleo.errorCarga) return <ErrorDeDatos mensaje={nucleo.errorCarga} />;
  return <Interior />;
}

function ErrorDeDatos({ mensaje }: { mensaje: string }) {
  return (
    <>
      <Fondo />
      <div className="centro">
        <div className="centro__caja">
          <Logo tam={4} />
          <h1>No se han podido abrir tus datos</h1>
          <p className="tenue">{mensaje}</p>
          <p className="tenue pequeno">
            Cierra y vuelve a abrir Neura. Si sigue ocurriendo, actualiza la app: tus datos y sus copias de seguridad
            siguen donde estaban.
          </p>
          <Boton variante="primario" onClick={() => window.location.reload()}>
            Volver a intentarlo
          </Boton>
        </div>
      </div>
    </>
  );
}

/** Pantallas que ocupan todo (sin barra de navegación). */
function esInmersiva(ruta: Ruta): boolean {
  return ruta.p === 'jugar' || ruta.p === 'sesion' || ruta.p === 'respiracion' || ruta.p === 'neuroProtocolo';
}

function claveDeRuta(ruta: Ruta): string {
  switch (ruta.p) {
    case 'juego':
    case 'jugar':
      return `${ruta.p}:${ruta.id}`;
    case 'sesion':
      return `sesion:${ruta.tipo}`;
    default:
      return ruta.p;
  }
}

function colorDeRuta(ruta: Ruta): string | undefined {
  if (ruta.p === 'juego' || ruta.p === 'jugar') {
    const juego = juegoPorId(ruta.id);
    return juego ? colorArea(juego.area) : undefined;
  }
  return undefined;
}

function Interior() {
  const ruta = usarRuta();
  const ajustes = usarAjustes();
  const inmersiva = esInmersiva(ruta);

  // Atajos globales: Esc vuelve, F11 pantalla completa (en el .exe).
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent): void => {
      if (e.defaultPrevented) return;
      if (e.key === 'F11' && esTauri()) {
        e.preventDefault();
        void alternarPantallaCompleta();
      } else if (e.key === 'Escape' && !esInmersiva(nav.leer()) && nav.profundidad() > 1) {
        audio.efecto('atras');
        nav.volver();
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, []);

  // Ganchos para las pruebas automáticas en desarrollo.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as Record<string, unknown>;
    w.__jugar = (id: string, opciones: OpcionesPartida) => nav.ir({ p: 'jugar', id, opciones });
    w.__nav = nav;
    w.__neura = neura();
    w.__audio = audio;
  }, []);

  return (
    <MotionConfig reducedMotion={ajustes.movimiento === 'reducido' ? 'always' : ajustes.movimiento === 'completo' ? 'never' : 'user'}>
      <Fondo color={colorDeRuta(ruta)} />
      <div className={'app' + (inmersiva ? '' : ' app--con-nav')}>
        {!inmersiva && <BarraNavegacion actual={nav.pestana()} />}
        <div className="app__contenido">
          <AnimatePresence initial={false}>
            <PantallaDeRuta key={claveDeRuta(ruta)} ruta={ruta} />
          </AnimatePresence>
        </div>
      </div>
      <AvisosDeArranque />
      <Tostadas />
    </MotionConfig>
  );
}

function PantallaDeRuta({ ruta }: { ruta: Ruta }) {
  switch (ruta.p) {
    case 'inicio':
      return <Inicio />;
    case 'juegos':
      return <Juegos />;
    case 'estadisticas':
      return <Estadisticas />;
    case 'enfoque':
      return <Enfoque />;
    case 'mas':
      return <Mas />;
    case 'juego':
      return <FichaJuego id={ruta.id} />;
    case 'jugar':
      return <Jugar id={ruta.id} opciones={ruta.opciones} />;
    case 'sesion':
      return <Sesion tipo={ruta.tipo} retoId={ruta.reto} />;
    case 'respiracion':
      return <PantallaRespiracion />;
    case 'sonido':
      return <Sonido />;
    case 'ajustes':
      return <Ajustes />;
    case 'logros':
      return <Logros />;
    case 'copias':
      return <Copias />;
    case 'informe':
      return <Informe mes={ruta.mes} />;
    case 'acerca':
      return <Acerca />;
    case 'neuro':
    case 'neuroProtocolo':
    case 'neuroInforme':
      if (!ModuloNeuro) return <Mas />;
      return (
        <Suspense fallback={null}>
          <ModuloNeuro vista={ruta.p === 'neuro' ? 'inicio' : ruta.p === 'neuroProtocolo' ? 'protocolo' : 'informe'} id={ruta.p === 'neuroInforme' ? ruta.id : undefined} />
        </Suspense>
      );
  }
}
