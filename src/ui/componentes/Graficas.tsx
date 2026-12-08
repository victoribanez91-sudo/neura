/**
 * Gráficas propias (SVG): radar, línea, mapa de calor, barras divergentes y lista de medidores.
 *
 * Criterios comunes:
 *  - Marcas finas (líneas de 2 px, barras de 14 px), rejilla y ejes en gris muy discreto.
 *  - El color lo llevan las marcas; los textos van siempre en los tonos de texto.
 *  - Con dos o más series hay leyenda; solo se rotula lo imprescindible (el último valor).
 *  - Todo valor se puede leer sin depender del color ni del puntero: al pasar el puntero o
 *    con el teclado (flechas) sale el dato, y cada gráfica tiene su tabla («Ver los datos»).
 *  - Se dibujan en píxeles reales del contenedor, escalados con el tamaño de letra raíz:
 *    nítidas e igual de proporcionadas en un iPhone y en 4K.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Icono, type NombreIcono } from '../Icono';

// ───────────────────────────── Utilidades ─────────────────────────────

interface Medida {
  /** Ancho del contenedor en píxeles. */
  ancho: number;
  /** Píxeles por cada 1/16 de rem (1 en un iPhone, ≈1,6 en 4K). */
  u: number;
}

function usarMedida(): [React.RefObject<HTMLDivElement | null>, Medida] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [medida, setMedida] = useState<Medida>({ ancho: 0, u: 1 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = (): void => {
      const ancho = el.clientWidth;
      const u = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
      setMedida((m) => (Math.abs(m.ancho - ancho) < 0.5 && m.u === u ? m : { ancho, u }));
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, medida];
}

/** Marcas «redondas» para un eje: 0, 100, 200… */
export function marcasBonitas(min: number, max: number, cuantas = 4): number[] {
  if (!(max > min)) return [min];
  const bruto = (max - min) / cuantas;
  const potencia = Math.pow(10, Math.floor(Math.log10(bruto)));
  const resto = bruto / potencia;
  const paso = (resto <= 1 ? 1 : resto <= 2 ? 2 : resto <= 5 ? 5 : 10) * potencia;
  const marcas: number[] = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + paso * 1e-6; v += paso) marcas.push(Math.round(v * 1e6) / 1e6);
  return marcas;
}

interface Pista {
  x: number;
  y: number;
  contenido: ReactNode;
}

function Burbuja({ pista, ancho }: { pista: Pista | null; ancho: number }) {
  if (!pista) return null;
  // Se mantiene dentro del contenedor.
  const x = Math.min(Math.max(pista.x, 70), Math.max(70, ancho - 70));
  return (
    <div className="grafica__pista" style={{ left: x, top: pista.y }} role="status">
      {pista.contenido}
    </div>
  );
}

export interface ElementoLeyenda {
  nombre: string;
  color: string;
  /** 'linea' para series de línea; 'caja' para barras y áreas. */
  forma?: 'linea' | 'caja';
}

export function Leyenda({ elementos }: { elementos: readonly ElementoLeyenda[] }) {
  return (
    <ul className="grafica__leyenda">
      {elementos.map((e) => (
        <li key={e.nombre}>
          <span className={e.forma === 'caja' ? 'grafica__clave grafica__clave--caja' : 'grafica__clave'} style={{ background: e.color }} />
          {e.nombre}
        </li>
      ))}
    </ul>
  );
}

function TablaDatos({ cabecera, filas }: { cabecera: readonly string[]; filas: ReadonlyArray<readonly ReactNode[]> }) {
  return (
    <details className="grafica__tabla">
      <summary>Ver los datos</summary>
      <div className="grafica__tabla-caja">
        <table>
          <thead>
            <tr>
              {cabecera.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>
                {f.map((celda, j) => (
                  <td key={j}>{celda}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

// ───────────────────────────── Radar ─────────────────────────────

export interface EjeRadar {
  clave: string;
  nombre: string;
}

export interface PropsRadar {
  ejes: readonly EjeRadar[];
  /** Valores actuales (null = sin datos). */
  ahora: ReadonlyArray<number | null>;
  /** Valores de comparación (hace un mes). */
  antes: ReadonlyArray<number | null>;
  nombreAhora?: string;
  nombreAntes?: string;
  formato(v: number): string;
}

export function Radar({ ejes, ahora, antes, nombreAhora = 'Ahora', nombreAntes = 'Hace un mes', formato }: PropsRadar) {
  const [ref, { ancho, u }] = usarMedida();
  const [pista, setPista] = useState<Pista | null>(null);
  const lado = Math.min(ancho, 420 * u);
  const alto = lado * 0.86;
  const cx = ancho / 2;
  const cy = alto / 2 + 4 * u;
  const R = Math.max(10, Math.min(lado / 2 - 62 * u, alto / 2 - 30 * u));
  const n = ejes.length;
  const todos = [...ahora, ...antes].filter((v): v is number => v !== null);
  const tope = Math.max(200, Math.ceil(Math.max(0, ...todos) / 100) * 100);
  const angulo = (i: number): number => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const punto = (i: number, v: number): [number, number] => [cx + Math.cos(angulo(i)) * R * (v / tope), cy + Math.sin(angulo(i)) * R * (v / tope)];
  const poligono = (valores: ReadonlyArray<number | null>): string => valores.map((v, i) => punto(i, v ?? 0).join(',')).join(' ');
  const hayAntes = antes.some((v) => v !== null);
  const anillos = [0.25, 0.5, 0.75, 1];

  const mostrar = (i: number): void => {
    const a = ahora[i] ?? null;
    const b = antes[i] ?? null;
    const [x, y] = punto(i, a ?? 0);
    setPista({
      x,
      y,
      contenido: (
        <>
          <strong>{a === null ? 'Sin datos' : formato(a)}</strong> {ejes[i]!.nombre}
          {b !== null && (
            <div className="grafica__pista-linea">
              <span className="grafica__clave" style={{ background: 'var(--viz-gris)' }} />
              {formato(b)} {nombreAntes.toLowerCase()}
            </div>
          )}
        </>
      ),
    });
  };

  return (
    <div className="grafica" ref={ref}>
      {ancho > 0 && (
        <svg width={ancho} height={alto} role="img" aria-label={`Radar de ${n} áreas: ${nombreAhora.toLowerCase()} frente a ${nombreAntes.toLowerCase()}`}>
          {anillos.map((k) => (
            <polygon
              key={k}
              points={ejes.map((_, i) => `${cx + Math.cos(angulo(i)) * R * k},${cy + Math.sin(angulo(i)) * R * k}`).join(' ')}
              fill="none"
              stroke="var(--viz-rejilla)"
              strokeWidth={1}
            />
          ))}
          {ejes.map((e, i) => (
            <line key={e.clave} x1={cx} y1={cy} x2={cx + Math.cos(angulo(i)) * R} y2={cy + Math.sin(angulo(i)) * R} stroke="var(--viz-rejilla)" strokeWidth={1} />
          ))}
          {/* Escala: solo el tope y la mitad, sobre el eje vertical. */}
          <text x={cx + 4 * u} y={cy - R - 3 * u} fontSize={10 * u} fill="var(--tinta-3)">
            {formato(tope)}
          </text>
          <text x={cx + 4 * u} y={cy - R / 2 - 3 * u} fontSize={10 * u} fill="var(--tinta-3)">
            {formato(tope / 2)}
          </text>
          {hayAntes && <polygon points={poligono(antes)} fill="none" stroke="var(--viz-gris)" strokeWidth={2 * u} strokeLinejoin="round" />}
          <polygon points={poligono(ahora)} fill="var(--viz-1)" fillOpacity={0.12} stroke="var(--viz-1)" strokeWidth={2 * u} strokeLinejoin="round" />
          {ejes.map((e, i) => {
            const v = ahora[i] ?? null;
            const [x, y] = punto(i, v ?? 0);
            const a = angulo(i);
            const lx = cx + Math.cos(a) * (R + 12 * u);
            const ly = cy + Math.sin(a) * (R + 12 * u);
            const ancla = Math.abs(Math.cos(a)) < 0.3 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
            return (
              <g key={e.clave}>
                {v !== null && <circle cx={x} cy={y} r={4 * u} fill="var(--viz-1)" stroke="var(--viz-superficie)" strokeWidth={2 * u} />}
                <text
                  x={lx}
                  y={ly + (Math.sin(a) > 0.3 ? 10 * u : Math.sin(a) < -0.3 ? -2 * u : 4 * u)}
                  fontSize={12 * u}
                  fontWeight={600}
                  textAnchor={ancla}
                  fill={v === null ? 'var(--tinta-3)' : 'var(--tinta-2)'}
                >
                  {e.nombre}
                </text>
                {/* Zona de toque amplia, también enfocable con el teclado. */}
                <circle
                  cx={x}
                  cy={y}
                  r={16 * u}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${e.nombre}: ${v === null ? 'sin datos' : formato(v)}${antes[i] != null ? `; ${nombreAntes.toLowerCase()}, ${formato(antes[i]!)}` : ''}`}
                  onPointerEnter={() => mostrar(i)}
                  onPointerLeave={() => setPista(null)}
                  onFocus={() => mostrar(i)}
                  onBlur={() => setPista(null)}
                  style={{ outline: 'none', cursor: 'default' }}
                />
              </g>
            );
          })}
        </svg>
      )}
      <Burbuja pista={pista} ancho={ancho} />
      <Leyenda
        elementos={[
          { nombre: nombreAhora, color: 'var(--viz-1)' },
          ...(hayAntes ? [{ nombre: nombreAntes, color: 'var(--viz-gris)' }] : []),
        ]}
      />
    </div>
  );
}

// ───────────────────────────── Línea ─────────────────────────────

export interface SerieLinea {
  id: string;
  nombre: string;
  /** Color CSS (variable del sistema de gráficas). */
  color: string;
  puntos: ReadonlyArray<{ x: number; y: number }>;
  /** Serie de apoyo (tendencia): más fina, sin puntos ni rótulo. */
  apoyo?: boolean;
}

export interface PropsLinea {
  series: readonly SerieLinea[];
  formatoY(v: number): string;
  /** Texto de una posición del eje horizontal (fecha, número de partida…). */
  formatoX(x: number): string;
  /** Nombre de la columna X en la tabla. */
  nombreX: string;
  /** Alto en rem. */
  alto?: number;
  /** El eje vertical empieza en cero (por defecto se ajusta a los datos). */
  desdeCero?: boolean;
  descripcion: string;
}

export function GraficaLinea({ series, formatoY, formatoX, nombreX, alto = 13, desdeCero, descripcion }: PropsLinea) {
  const [ref, { ancho, u }] = usarMedida();
  const [activo, setActivo] = useState<number | null>(null);
  const principales = series.filter((s) => !s.apoyo);
  const H = alto * 16 * u;
  const m = { izq: 44 * u, der: 58 * u, arriba: 12 * u, abajo: 24 * u };
  const w = Math.max(10, ancho - m.izq - m.der);
  const h = Math.max(10, H - m.arriba - m.abajo);

  const xs = Array.from(new Set(series.flatMap((s) => s.puntos.map((p) => p.x)))).sort((a, b) => a - b);
  const ys = series.flatMap((s) => s.puntos.map((p) => p.y));
  const xMin = xs[0] ?? 0;
  const xMax = xs[xs.length - 1] ?? 1;
  let yMin = desdeCero ? 0 : Math.min(...ys);
  let yMax = Math.max(...ys);
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    yMin = 0;
    yMax = 1;
  }
  if (yMax - yMin < 1e-9) {
    yMax += 1;
    yMin = Math.max(0, yMin - 1);
  }
  const holgura = (yMax - yMin) * 0.12;
  const marcas = marcasBonitas(desdeCero ? 0 : yMin - holgura, yMax + holgura, 4);
  const y0 = Math.min(marcas[0]!, desdeCero ? 0 : yMin - holgura);
  const y1 = Math.max(marcas[marcas.length - 1]!, yMax + holgura);
  const px = (x: number): number => m.izq + (xMax === xMin ? w / 2 : ((x - xMin) / (xMax - xMin)) * w);
  const py = (y: number): number => m.arriba + h - ((y - y0) / (y1 - y0)) * h;
  const trazo = (s: SerieLinea): string => s.puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ');

  const alMover = (e: PointerEvent<SVGSVGElement>): void => {
    if (xs.length === 0) return;
    const caja = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - caja.left;
    let mejor = xs[0]!;
    for (const v of xs) if (Math.abs(px(v) - x) < Math.abs(px(mejor) - x)) mejor = v;
    setActivo(mejor);
  };
  const alTeclear = (e: KeyboardEvent<SVGSVGElement>): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = activo === null ? (e.key === 'ArrowRight' ? -1 : xs.length) : xs.indexOf(activo);
    const j = Math.min(xs.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)));
    setActivo(xs[j] ?? null);
  };

  let pista: Pista | null = null;
  if (activo !== null) {
    const filas = principales
      .map((s) => ({ s, p: s.puntos.find((q) => q.x === activo) }))
      .filter((f): f is { s: SerieLinea; p: { x: number; y: number } } => f.p !== undefined);
    if (filas.length > 0) {
      pista = {
        x: px(activo),
        y: Math.min(...filas.map((f) => py(f.p.y))),
        contenido: (
          <>
            <div className="grafica__pista-titulo">{formatoX(activo)}</div>
            {filas.map((f) => (
              <div key={f.s.id} className="grafica__pista-linea">
                <span className="grafica__clave" style={{ background: f.s.color }} />
                <strong>{formatoY(f.p.y)}</strong>
                {principales.length > 1 && <span>{f.s.nombre}</span>}
              </div>
            ))}
          </>
        ),
      };
    }
  }

  return (
    <div className="grafica" ref={ref}>
      {ancho > 0 && (
        <svg
          width={ancho}
          height={H}
          role="img"
          aria-label={`${descripcion}. Usa las flechas izquierda y derecha para recorrer los valores.`}
          tabIndex={0}
          onPointerMove={alMover}
          onPointerDown={alMover}
          onPointerLeave={() => setActivo(null)}
          onBlur={() => setActivo(null)}
          onKeyDown={alTeclear}
          style={{ touchAction: 'pan-y', display: 'block' }}
        >
          {marcas.map((v) => (
            <g key={v}>
              <line x1={m.izq} x2={m.izq + w} y1={py(v)} y2={py(v)} stroke="var(--viz-rejilla)" strokeWidth={1} />
              <text x={m.izq - 8 * u} y={py(v) + 3.5 * u} fontSize={10.5 * u} textAnchor="end" fill="var(--tinta-3)" className="num">
                {formatoY(v)}
              </text>
            </g>
          ))}
          <line x1={m.izq} x2={m.izq + w} y1={m.arriba + h} y2={m.arriba + h} stroke="var(--viz-eje)" strokeWidth={1} />
          {xs.length > 0 && (
            <>
              <text x={m.izq} y={H - 6 * u} fontSize={10.5 * u} fill="var(--tinta-3)">
                {formatoX(xMin)}
              </text>
              {xMax !== xMin && (
                <text x={m.izq + w} y={H - 6 * u} fontSize={10.5 * u} textAnchor="end" fill="var(--tinta-3)">
                  {formatoX(xMax)}
                </text>
              )}
            </>
          )}
          {/* Una sola serie: un lavado muy tenue bajo la línea. */}
          {principales.length === 1 && principales[0]!.puntos.length > 1 && (
            <path
              d={`${trazo(principales[0]!)} L${px(principales[0]!.puntos[principales[0]!.puntos.length - 1]!.x).toFixed(1)},${m.arriba + h} L${px(principales[0]!.puntos[0]!.x).toFixed(1)},${m.arriba + h} Z`}
              fill={principales[0]!.color}
              fillOpacity={0.1}
            />
          )}
          {series.map((s) => {
            const ultimo = s.puntos[s.puntos.length - 1];
            return (
              <g key={s.id}>
                <path d={trazo(s)} fill="none" stroke={s.color} strokeWidth={(s.apoyo ? 1.5 : 2) * u} strokeLinejoin="round" strokeLinecap="round" />
                {!s.apoyo && ultimo && (
                  <>
                    <circle cx={px(ultimo.x)} cy={py(ultimo.y)} r={4 * u} fill={s.color} stroke="var(--viz-superficie)" strokeWidth={2 * u} />
                    {/* Solo se rotula el último valor de cada serie. */}
                    <text x={px(ultimo.x) + 9 * u} y={py(ultimo.y) + 4 * u} fontSize={11.5 * u} fontWeight={700} fill="var(--tinta)">
                      {formatoY(ultimo.y)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
          {activo !== null && (
            <g pointerEvents="none">
              <line x1={px(activo)} x2={px(activo)} y1={m.arriba} y2={m.arriba + h} stroke="var(--viz-eje)" strokeWidth={1} />
              {principales.map((s) => {
                const p = s.puntos.find((q) => q.x === activo);
                return p ? <circle key={s.id} cx={px(p.x)} cy={py(p.y)} r={5 * u} fill={s.color} stroke="var(--viz-superficie)" strokeWidth={2 * u} /> : null;
              })}
            </g>
          )}
        </svg>
      )}
      <Burbuja pista={pista} ancho={ancho} />
      {series.length > 1 && <Leyenda elementos={series.map((s) => ({ nombre: s.nombre, color: s.color }))} />}
      <TablaDatos
        cabecera={[nombreX, ...principales.map((s) => s.nombre)]}
        filas={xs.map((x) => [formatoX(x), ...principales.map((s) => {
          const p = s.puntos.find((q) => q.x === x);
          return p ? formatoY(p.y) : '—';
        })])}
      />
    </div>
  );
}

// ───────────────────────────── Mapa de calor ─────────────────────────────

export interface CeldaMapa {
  dia: string;
  minutos: number;
  nivel: 0 | 1 | 2 | 3 | 4;
  futuro: boolean;
}

export interface PropsMapaCalor {
  /** Una columna por semana (de lunes a domingo). */
  columnas: ReadonlyArray<readonly CeldaMapa[]>;
  /** Texto de un día para la pista y la tabla («mié 14 ene»). */
  nombreDia(dia: string): string;
  /** Rótulo corto del mes de un día («ene»). */
  nombreMes(dia: string): string;
}

const DIAS_ROTULO = ['L', '', 'X', '', 'V', '', 'D'];

export function MapaCalor({ columnas, nombreDia, nombreMes }: PropsMapaCalor) {
  const [pista, setPista] = useState<Pista | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const mostrar = (el: HTMLElement, c: CeldaMapa): void => {
    const caja = ref.current?.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (!caja) return;
    setPista({
      x: r.left - caja.left + r.width / 2,
      y: r.top - caja.top,
      contenido: (
        <>
          <strong>{c.minutos > 0 ? `${c.minutos} min` : 'Sin actividad'}</strong> {nombreDia(c.dia)}
        </>
      ),
    });
  };
  const activos = columnas.flat().filter((c) => c.minutos > 0 && !c.futuro);
  return (
    <div className="grafica" ref={ref}>
      <div className="calor" role="img" aria-label="Mapa de calor de constancia: minutos de actividad por día" style={{ '--semanas': columnas.length } as CSSProperties}>
        <div className="calor__dias" aria-hidden="true">
          {DIAS_ROTULO.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="calor__cuerpo">
          <div className="calor__meses" aria-hidden="true">
            {columnas.map((col, i) => {
              const mes = nombreMes(col[0]!.dia);
              const previo = i > 0 ? nombreMes(columnas[i - 1]![0]!.dia) : '';
              return <span key={i}>{mes !== previo ? mes : ''}</span>;
            })}
          </div>
          <div className="calor__rejilla">
            {columnas.map((col, i) =>
              col.map((c) => (
                <span
                  key={`${id}-${i}-${c.dia}`}
                  className="calor__celda"
                  data-nivel={c.futuro ? 'futuro' : c.nivel}
                  tabIndex={c.futuro || c.minutos === 0 ? -1 : 0}
                  onPointerEnter={(e) => !c.futuro && mostrar(e.currentTarget, c)}
                  onPointerLeave={() => setPista(null)}
                  onFocus={(e) => mostrar(e.currentTarget, c)}
                  onBlur={() => setPista(null)}
                />
              )),
            )}
          </div>
        </div>
      </div>
      <Burbuja pista={pista} ancho={ref.current?.clientWidth ?? 0} />
      <div className="calor__escala" aria-hidden="true">
        Menos
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n} className="calor__celda calor__celda--muestra" data-nivel={n} />
        ))}
        Más
      </div>
      <TablaDatos
        cabecera={['Día', 'Minutos']}
        filas={activos
          .slice(-40)
          .reverse()
          .map((c) => [nombreDia(c.dia), String(c.minutos)])}
      />
    </div>
  );
}

// ───────────────────────────── Barras divergentes ─────────────────────────────

export interface FilaDivergente {
  clave: string;
  nombre: string;
  /** Valor con signo (positivo = mejor que la media). */
  valor: number;
  nota?: string;
}

export function BarrasDivergentes({ filas, formato }: { filas: readonly FilaDivergente[]; formato(v: number): string }) {
  const tope = Math.max(1, ...filas.map((f) => Math.abs(f.valor)));
  return (
    <div className="divergente" role="list">
      {filas.map((f) => {
        const ancho = (Math.abs(f.valor) / tope) * 50;
        const positivo = f.valor >= 0;
        return (
          <div key={f.clave} className="divergente__fila" role="listitem">
            <span className="divergente__nombre">
              {f.nombre}
              {f.nota && <span className="divergente__nota">{f.nota}</span>}
            </span>
            <span className="divergente__pista" aria-hidden="true">
              <span
                className="divergente__barra"
                data-signo={positivo ? 'mas' : 'menos'}
                style={positivo ? { left: '50%', width: `${ancho}%` } : { right: '50%', width: `${ancho}%` }}
              />
              <span className="divergente__eje" />
            </span>
            <span className="divergente__valor num">{formato(f.valor)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────────── Lista de medidores ─────────────────────────────

export interface FilaMedidor {
  clave: string;
  nombre: string;
  icono?: NombreIcono;
  /** Color de identidad para el icono (no para la barra). */
  color?: string;
  valor: number | null;
  /** Cambio respecto al periodo anterior (null = no comparable). */
  cambio: number | null;
}

export function ListaMedidores({
  filas,
  tope,
  formato,
  formatoCambio,
  alPulsar,
}: {
  filas: readonly FilaMedidor[];
  tope: number;
  formato(v: number): string;
  formatoCambio(v: number): string;
  alPulsar?: (clave: string) => void;
}) {
  return (
    <div className="medidores" role="list">
      {filas.map((f) => {
        const contenido = (
          <>
            <span className="medidores__icono" style={f.color ? ({ '--area': f.color } as CSSProperties) : undefined}>
              {f.icono && <Icono nombre={f.icono} tam={1.05} />}
            </span>
            <span className="medidores__nombre">{f.nombre}</span>
            <span className="medidores__pista" aria-hidden="true">
              <span className="medidores__barra" style={{ width: `${f.valor === null ? 0 : Math.max(2, Math.min(100, (f.valor / tope) * 100))}%` }} />
            </span>
            <span className="medidores__valor num">{f.valor === null ? '—' : formato(f.valor)}</span>
            <span className="medidores__cambio num" data-signo={f.cambio === null || Math.abs(f.cambio) < 0.5 ? 'igual' : f.cambio > 0 ? 'mas' : 'menos'}>
              {f.cambio !== null && Math.abs(f.cambio) >= 0.5 && (
                <>
                  <Icono nombre={f.cambio > 0 ? 'arriba' : 'abajo'} tam={0.75} grosor={2.6} />
                  {formatoCambio(f.cambio)}
                </>
              )}
            </span>
          </>
        );
        return alPulsar ? (
          <button key={f.clave} type="button" className="medidores__fila medidores__fila--boton" role="listitem" onClick={() => alPulsar(f.clave)}>
            {contenido}
          </button>
        ) : (
          <div key={f.clave} className="medidores__fila" role="listitem">
            {contenido}
          </div>
        );
      })}
    </div>
  );
}
