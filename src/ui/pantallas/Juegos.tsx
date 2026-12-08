/**
 * Catálogo de juegos por familias. Todo está abierto desde el primer día.
 */
import { motion } from 'framer-motion';
import type { CSSProperties } from 'react';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import type { ProgresoJuego } from '../../datos/esquema';
import { JUEGOS, juegosDeCategoria } from '../../juegos/catalogo';
import type { JuegoCualquiera } from '../../motor/tipos';
import { CATEGORIAS, INFO_CATEGORIA } from '../../nucleo/areas';
import { haceCuanto } from '../../nucleo/fechas';
import { plural } from '../../nucleo/formato';
import type { CategoriaId } from '../../nucleo/tipos';
import { Pantalla } from '../componentes/Pantalla';
import { Icono, type NombreIcono } from '../Icono';
import { Pictograma } from '../Pictograma';

export const ICONO_CATEGORIA: Record<CategoriaId, NombreIcono> = {
  memoria: 'memoria',
  atencion: 'atencion',
  velocidad: 'velocidad',
  flexibilidad: 'flexibilidad',
  razonamiento: 'razonamiento',
  lenguaje: 'lenguaje',
};

/** Color de un área según el tema (variable CSS). */
export function colorArea(area: string): string {
  return `var(--${area})`;
}

export function TarjetaJuego({ juego, progreso }: { juego: JuegoCualquiera; progreso: ProgresoJuego | undefined }) {
  const jugado = progreso !== undefined && progreso.partidas > 0;
  return (
    <motion.button
      type="button"
      className="tarjeta tarjeta--pulsable juego-tarjeta"
      style={{ '--area': colorArea(juego.area) } as CSSProperties}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      onClick={() => {
        audio.efecto('navegar');
        nav.ir({ p: 'juego', id: juego.id });
      }}
    >
      <span className="juego-icono">
        <Pictograma juego={juego.id} />
      </span>
      <span style={{ display: 'block', minWidth: 0 }}>
        <span className="juego-tarjeta__nombre" style={{ display: 'block' }}>
          {juego.nombre}
        </span>
        <span className="juego-tarjeta__lema">{juego.lema}</span>
        <span className="juego-tarjeta__pie">
          {jugado ? (
            <>
              <strong className="num">Nivel {Math.max(1, Math.round(progreso.nivelAdaptativo))}</strong>
              <span>{plural(progreso.partidas, 'partida', 'partidas')}</span>
              <span>{haceCuanto(progreso.ultimaVez)}</span>
            </>
          ) : (
            <span>Sin estrenar</span>
          )}
        </span>
      </span>
    </motion.button>
  );
}

export function Juegos() {
  const almacen = usarAlmacen();
  return (
    <Pantalla
      titulo="Juegos"
      subtitulo={`${JUEGOS.length} ejercicios en ${CATEGORIAS.length} familias. Todo está abierto desde el primer día.`}
    >
      {CATEGORIAS.map((c) => {
        const juegos = juegosDeCategoria(c);
        if (juegos.length === 0) return null;
        return (
          <section key={c} className="seccion" style={{ '--area': colorArea(c) } as CSSProperties}>
            <div className="categoria__cabecera">
              <Icono nombre={ICONO_CATEGORIA[c]} tam={1.35} />
              <h2>{INFO_CATEGORIA[c].nombre}</h2>
              <span className="categoria__linea" />
            </div>
            <div className="rejilla" style={{ '--min': '17.5rem' } as CSSProperties}>
              {juegos.map((j) => (
                <TarjetaJuego key={j.id} juego={j} progreso={almacen.estado.juegos[j.id]} />
              ))}
            </div>
          </section>
        );
      })}
    </Pantalla>
  );
}
