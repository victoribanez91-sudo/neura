/**
 * Pestaña «Más»: sonido, logros, informe, copias de seguridad y ajustes.
 */
import type { CSSProperties } from 'react';
import { nav, type Ruta } from '../../app/navegacion';
import { VERSION_APP } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import { esTauri } from '../../plataforma/entorno';
import { Pantalla } from '../componentes/Pantalla';
import { Icono, type NombreIcono } from '../Icono';

interface Enlace {
  ruta: Ruta;
  icono: NombreIcono;
  titulo: string;
  texto: string;
  color: string;
}

const ENLACES: readonly Enlace[] = [
  { ruta: { p: 'sonido' }, icono: 'sonido', titulo: 'Sonido y ambientes', texto: 'Mezclador, 14 ambientes y música adaptativa', color: 'var(--acento)' },
  { ruta: { p: 'respiracion' }, icono: 'aire', titulo: 'Respiración', texto: 'Un minuto de respiración en caja 4-4-4-4', color: 'var(--flexibilidad)' },
  { ruta: { p: 'logros' }, icono: 'trofeo', titulo: 'Logros y récords', texto: 'Tus marcas personales y lo que has conseguido', color: 'var(--velocidad)' },
  { ruta: { p: 'informe' }, icono: 'calendario', titulo: 'Informe mensual', texto: 'Un resumen del mes para guardar o compartir', color: 'var(--razonamiento)' },
  { ruta: { p: 'copias' }, icono: 'escudo', titulo: 'Copias de seguridad', texto: 'Exportar, importar y restaurar tu progreso', color: 'var(--acento-2)' },
  { ruta: { p: 'ajustes' }, icono: 'ajustes', titulo: 'Ajustes', texto: 'Tema, calidad gráfica, accesibilidad y entrenamiento', color: 'var(--tinta-2)' },
  { ruta: { p: 'acerca' }, icono: 'info', titulo: 'Acerca de Neura', texto: 'Qué es, qué no es y licencias', color: 'var(--tinta-2)' },
];

/** Solo en el ejecutable de PC (y en desarrollo, para poder probarla). */
const HAY_EVALUACION = __NEURA_ESCRITORIO__ && (esTauri() || import.meta.env.DEV);
const EVALUACION: Enlace = {
  ruta: { p: 'neuro' },
  icono: 'calendario',
  titulo: 'Evaluación neuropsicológica',
  texto: 'Doce pruebas con baremos españoles, cada tres meses',
  color: 'var(--razonamiento)',
};

export function Mas() {
  const enlaces = HAY_EVALUACION ? [...ENLACES.slice(0, 3), EVALUACION, ...ENLACES.slice(3)] : ENLACES;
  return (
    <Pantalla titulo="Más" ancho="estrecha">
      <div className="rejilla" style={{ '--min': '100%' } as CSSProperties}>
        {enlaces.map((e) => (
          <button
            key={e.titulo}
            type="button"
            className="tarjeta tarjeta--pulsable acceso"
            style={{ '--area': e.color } as CSSProperties}
            onClick={() => {
              audio.efecto('navegar');
              nav.ir(e.ruta);
            }}
          >
            <span className="acceso__icono">
              <Icono nombre={e.icono} tam={1.35} />
            </span>
            <span style={{ display: 'block', minWidth: 0 }}>
              <span className="acceso__titulo" style={{ display: 'block' }}>
                {e.titulo}
              </span>
              <span className="acceso__texto" style={{ display: 'block' }}>
                {e.texto}
              </span>
            </span>
          </button>
        ))}
      </div>
      <p className="muy-tenue pequeno" style={{ textAlign: 'center' }}>
        Neura {VERSION_APP}
      </p>
    </Pantalla>
  );
}
