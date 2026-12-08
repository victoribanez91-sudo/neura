/**
 * Almacén: el único punto por el que la app lee y escribe el progreso del usuario.
 *
 * Garantías:
 *  - Guardado inmediato al terminar cada partida (sin botón de guardar).
 *  - Escrituras atómicas y en cola (nunca dos a la vez, nunca un archivo a medias).
 *  - Verificación de integridad al arrancar; si un documento está dañado se usa su
 *    respaldo y, si tampoco vale, la última copia de seguridad válida. Siempre se avisa.
 *  - El diario de partidas es la fuente de la verdad: el progreso se reconcilia con él en
 *    cada arranque, así que un cierre brusco entre dos escrituras no deja incoherencias.
 *  - Copias automáticas con rotación, restauración e importación con copia previa.
 *  - Datos de una versión futura de la app: no se tocan (modo solo lectura).
 */
import { claveDia } from '../nucleo/fechas';
import type { Backend } from './backend';
import {
  POLITICA_COPIAS,
  copiasSobrantes,
  describirCopia,
  idDiaria,
  idManual,
  idMensual,
  idSeguridad,
  type InfoCopia,
} from './copias';
import { aplicarPartida, esPartidaValida, reconstruirProgreso, unirPartidas } from './derivados';
import {
  VERSION_ESQUEMA,
  completarEstado,
  estadoInicial,
  progresoVacio,
  type EstadoApp,
  type InfoDispositivo,
  type Instantanea,
  type RegistroPartida,
} from './esquema';
import { analizarFusion, fusionar, type OpcionesFusion, type ResumenFusion } from './fusion';
import { abrirSobre, canonico, envolver, type TipoSobre } from './integridad';
import { ErrorVersionFutura, MIGRACIONES, migrar, type InstantaneaCruda, type Migracion } from './migraciones';
import { desempaquetar, empaquetar } from './paquete';

const PREFIJO_PARTIDAS = 'partidas-';
/** Los cambios de ajustes (p. ej. arrastrar un volumen) se agrupan antes de escribir. */
const ESPERA_AJUSTES_MS = 500;
/** Como mucho una copia automática cada 3 minutos dentro de una misma sesión de uso. */
const INTERVALO_COPIA_MS = 3 * 60 * 1000;
const SEMANA_MS = 7 * 86_400_000;

/** Mes en UTC: clave con la que las partidas se reparten en documentos mensuales. */
export function mesUTC(ms: number): string {
  const f = new Date(ms);
  const m = f.getUTCMonth() + 1;
  return `${f.getUTCFullYear()}-${m < 10 ? '0' : ''}${m}`;
}

/** Cosas que han pasado al cargar y que el usuario debe saber. */
export type AvisoCarga =
  | { tipo: 'nuevo' }
  | { tipo: 'respaldo'; documento: string }
  | { tipo: 'copia'; copia: string; fecha: number }
  | { tipo: 'irrecuperable'; documento: string }
  | { tipo: 'migrado'; desde: number; hasta: number }
  | { tipo: 'version-futura'; version: number };

export interface OpcionesAlmacen {
  /** Reloj inyectable (pruebas). */
  ahora?: () => number;
  /** Versión del esquema y tabla de migraciones (inyectables para probar migraciones). */
  versionEsquema?: number;
  migraciones?: Record<number, Migracion>;
}

type LecturaDoc<T> =
  | { ok: true; datos: T; version: number; origen: 'principal' | 'respaldo' }
  | { ok: false; fallo: 'ausente' | 'daniado' };

export type AnalisisImportacion =
  | {
      ok: true;
      resumen: ResumenFusion;
      instantanea: Instantanea;
      origen?: InfoDispositivo;
      /** Fecha en que se creó el archivo. */
      fecha: number;
    }
  | { ok: false; motivo: string };

export class Almacen {
  estado: EstadoApp;
  partidas: RegistroPartida[] = [];
  avisos: AvisoCarga[] = [];
  /** Verdadero si los datos son de una versión futura: no se escribe nada. */
  soloLectura = false;
  /** Sube con cada cambio; la interfaz se suscribe a esto. */
  revision = 0;

  private ids = new Set<string>();
  private cola: Promise<unknown> = Promise.resolve();
  private oyentes = new Set<() => void>();
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private estadoPendiente = false;
  private ultimaCopiaSesion = 0;
  private readonly ahora: () => number;
  private readonly versionEsquema: number;
  private readonly migraciones: Record<number, Migracion>;

  constructor(
    readonly backend: Backend,
    readonly dispositivo: InfoDispositivo,
    opciones: OpcionesAlmacen = {},
  ) {
    this.ahora = opciones.ahora ?? Date.now;
    this.versionEsquema = opciones.versionEsquema ?? VERSION_ESQUEMA;
    this.migraciones = opciones.migraciones ?? MIGRACIONES;
    this.estado = estadoInicial(this.ahora());
    this.estado.version = this.versionEsquema;
  }

  // ───────────────────────────── Suscripción ─────────────────────────────

  suscribir = (oyente: () => void): (() => void) => {
    this.oyentes.add(oyente);
    return () => {
      this.oyentes.delete(oyente);
    };
  };

  leerRevision = (): number => this.revision;

  private notificar(): void {
    this.revision++;
    for (const o of this.oyentes) o();
  }

  /** Ejecuta las operaciones de escritura de una en una, en orden. */
  private encolar<T>(tarea: () => Promise<T>): Promise<T> {
    const siguiente = this.cola.then(tarea, tarea);
    this.cola = siguiente.catch(() => undefined);
    return siguiente;
  }

  // ─────────────────────────────── Carga ────────────────────────────────

  private async leerDocumento<T>(nombre: string, tipo: TipoSobre): Promise<LecturaDoc<T>> {
    let principal: string | null = null;
    let errorLectura = false;
    try {
      principal = await this.backend.leer(nombre);
    } catch {
      errorLectura = true;
    }
    const a = await abrirSobre<T>(principal, tipo);
    if (a.ok) return { ok: true, datos: a.sobre.datos, version: a.sobre.version, origen: 'principal' };

    let respaldo: string | null = null;
    try {
      respaldo = await this.backend.leerRespaldo(nombre);
    } catch {
      // Sin respaldo.
    }
    const b = await abrirSobre<T>(respaldo, tipo);
    if (b.ok) return { ok: true, datos: b.sobre.datos, version: b.sobre.version, origen: 'respaldo' };

    const habiaAlgo =
      errorLectura ||
      (principal !== null && principal.trim() !== '') ||
      (respaldo !== null && respaldo.trim() !== '');
    return { ok: false, fallo: habiaAlgo ? 'daniado' : 'ausente' };
  }

  /** Busca la copia de seguridad válida más reciente y la devuelve ya migrada. */
  private async recuperarDeCopias(): Promise<{ id: string; fecha: number; datos: InstantaneaCruda } | null> {
    let copias;
    try {
      copias = await this.backend.listarCopias();
    } catch {
      return null;
    }
    copias.sort((x, y) => y.creada - x.creada);
    for (const c of copias) {
      try {
        const bytes = await this.backend.leerCopia(c.id);
        if (!bytes) continue;
        const r = await desempaquetar(bytes);
        if (!r.ok || r.version > this.versionEsquema) continue;
        const m = migrar(r.datos, r.version, this.versionEsquema, this.migraciones);
        return { id: c.id, fecha: r.guardado, datos: m.datos };
      } catch {
        // Copia ilegible: se prueba con la siguiente.
      }
    }
    return null;
  }

  /**
   * Carga, verifica, recupera si hace falta, migra y reconcilia. Tras esta llamada el
   * almacén está listo; `avisos` contiene lo que haya que contar al usuario.
   */
  async abrir(): Promise<void> {
    this.avisos = [];
    this.soloLectura = false;
    const ahora = this.ahora();

    const docEstado = await this.leerDocumento<Record<string, unknown>>('estado', 'estado');
    let nombres: string[] = [];
    try {
      nombres = await this.backend.listar(PREFIJO_PARTIDAS);
    } catch {
      nombres = [];
    }

    const meses: { nombre: string; version: number; partidas: Record<string, unknown>[] }[] = [];
    const mesesPerdidos: string[] = [];
    for (const nombre of nombres) {
      const doc = await this.leerDocumento<Record<string, unknown>[]>(nombre, 'partidas');
      if (doc.ok) {
        meses.push({ nombre, version: doc.version, partidas: Array.isArray(doc.datos) ? doc.datos : [] });
        if (doc.origen === 'respaldo') this.avisos.push({ tipo: 'respaldo', documento: nombre });
      } else if (doc.fallo === 'daniado') {
        mesesPerdidos.push(nombre);
      }
    }

    // ¿Datos de una versión futura? No se toca nada.
    const versiones = meses.map((m) => m.version);
    if (docEstado.ok) versiones.push(docEstado.version);
    const futura = versiones.find((v) => v > this.versionEsquema);
    if (futura !== undefined) {
      this.soloLectura = true;
      this.avisos.push({ tipo: 'version-futura', version: futura });
      this.estado = estadoInicial(ahora);
      this.partidas = [];
      this.ids.clear();
      this.notificar();
      return;
    }

    let reescribirTodo = false;
    let estadoCrudo: Record<string, unknown> | null = null;
    const listas: Record<string, unknown>[][] = [];

    // Copia previa a la migración, con los datos tal cual estaban en disco.
    const versionMin = versiones.length > 0 ? Math.min(...versiones) : this.versionEsquema;
    if (versionMin < this.versionEsquema) {
      const cruda = {
        estado: (docEstado.ok ? docEstado.datos : {}) as unknown as EstadoApp,
        partidas: meses.flatMap((m) => m.partidas) as unknown as RegistroPartida[],
      };
      const bytes = await empaquetar(cruda, this.dispositivo, versionMin, ahora);
      await this.backend.escribirCopia(idSeguridad(ahora, 'antes-de-migrar'), bytes);
      this.avisos.push({ tipo: 'migrado', desde: versionMin, hasta: this.versionEsquema });
      reescribirTodo = true;
    }

    // Cada documento se migra desde su propia versión (las migraciones tratan el estado y
    // las partidas por separado, así que un cierre a mitad de migración no rompe nada).
    if (docEstado.ok) {
      estadoCrudo = migrar(
        { estado: docEstado.datos, partidas: [] },
        docEstado.version,
        this.versionEsquema,
        this.migraciones,
      ).datos.estado;
      if (docEstado.origen === 'respaldo') {
        this.avisos.push({ tipo: 'respaldo', documento: 'estado' });
        reescribirTodo = true;
      }
    }
    for (const m of meses) {
      listas.push(
        migrar({ estado: {}, partidas: m.partidas }, m.version, this.versionEsquema, this.migraciones).datos
          .partidas,
      );
    }

    // Recuperación desde copias si falta o está dañado algo. También cuando se ha tenido que
    // usar un respaldo (que va una escritura por detrás): como las partidas son inmutables y
    // se unen por id, sumar las de la última copia válida solo puede recuperar, nunca pisar.
    const estadoPerdido = !docEstado.ok;
    const algoPerdido = estadoPerdido || mesesPerdidos.length > 0;
    const usadoRespaldo = this.avisos.some((a) => a.tipo === 'respaldo');
    const hayRastro = nombres.length > 0 || (docEstado.ok === false && docEstado.fallo === 'daniado');
    if (algoPerdido || usadoRespaldo) {
      const copia = await this.recuperarDeCopias();
      if (copia) {
        if (estadoPerdido) estadoCrudo = copia.datos.estado;
        listas.push(copia.datos.partidas);
        if (algoPerdido) this.avisos.push({ tipo: 'copia', copia: copia.id, fecha: copia.fecha });
        reescribirTodo = true;
      } else if (estadoPerdido && !hayRastro) {
        this.avisos.push({ tipo: 'nuevo' });
        reescribirTodo = true;
      } else if (algoPerdido) {
        if (estadoPerdido) this.avisos.push({ tipo: 'irrecuperable', documento: 'estado' });
        for (const m of mesesPerdidos) this.avisos.push({ tipo: 'irrecuperable', documento: m });
        reescribirTodo = true;
      }
    }

    this.estado = completarEstado(estadoCrudo ?? {}, ahora);
    this.estado.version = this.versionEsquema;
    const validas = listas.map((l) => l.filter(esPartidaValida) as unknown as RegistroPartida[]);
    this.partidas = unirPartidas(...validas);
    this.ids = new Set(this.partidas.map((p) => p.id));

    // Reconciliación: el progreso por juego debe cuadrar con el diario.
    const antes = canonico(this.estado.juegos);
    this.estado.juegos = reconstruirProgreso(this.partidas, this.estado.juegos);
    const reconciliado = canonico(this.estado.juegos) !== antes;

    if (reescribirTodo) await this.encolar(() => this.escribirTodo());
    else if (reconciliado) await this.encolar(() => this.escribirEstado());
    this.notificar();
  }

  // ───────────────────────────── Escritura ──────────────────────────────

  /** Las operaciones que cambian datos se niegan en modo solo lectura (datos de una app más nueva). */
  private exigirEscritura(): void {
    if (this.soloLectura) {
      throw new Error('Los datos son de una versión más nueva de Neura: actualiza la app para poder cambiarlos.');
    }
  }

  private async escribirEstado(): Promise<void> {
    if (this.soloLectura) return;
    this.estadoPendiente = false;
    const texto = await envolver('estado', this.versionEsquema, this.estado, this.ahora());
    await this.backend.escribir('estado', texto);
  }

  private async escribirMes(mes: string): Promise<void> {
    if (this.soloLectura) return;
    const lista = this.partidas.filter((p) => mesUTC(p.fecha) === mes);
    const texto = await envolver('partidas', this.versionEsquema, lista, this.ahora());
    await this.backend.escribir(PREFIJO_PARTIDAS + mes, texto);
  }

  /** Reescribe todos los documentos (tras recuperar, migrar, restaurar o importar). */
  private async escribirTodo(): Promise<void> {
    if (this.soloLectura) return;
    const meses = new Set(this.partidas.map((p) => mesUTC(p.fecha)));
    for (const mes of meses) await this.escribirMes(mes);
    const existentes = await this.backend.listar(PREFIJO_PARTIDAS);
    for (const nombre of existentes) {
      if (!meses.has(nombre.slice(PREFIJO_PARTIDAS.length))) await this.backend.borrar(nombre);
    }
    await this.escribirEstado();
  }

  /**
   * Guarda una partida al instante. Primero el diario (lo irrecuperable) y después el
   * estado. `mutar` permite cambiar el estado en la misma operación (p. ej. marcar el paso
   * de la sesión diaria como hecho), para que todo quede guardado junto.
   */
  guardarPartida(partida: RegistroPartida, mutar?: (estado: EstadoApp) => void): Promise<void> {
    if (this.soloLectura || this.ids.has(partida.id)) return Promise.resolve();
    this.ids.add(partida.id);
    this.partidas.push(partida);
    let prog = this.estado.juegos[partida.juego];
    if (!prog) {
      prog = progresoVacio();
      this.estado.juegos[partida.juego] = prog;
    }
    aplicarPartida(prog, partida);
    if (mutar) mutar(this.estado);
    this.estado.actualizado = this.ahora();
    this.notificar();

    const mes = mesUTC(partida.fecha);
    const guardado = this.encolar(async () => {
      await this.escribirMes(mes);
      await this.escribirEstado();
    });
    void guardado.then(() => this.copiaAutomatica()).catch(() => undefined);
    return guardado;
  }

  /**
   * Cambia el estado y lo guarda. Con `diferido`, la escritura se agrupa unos instantes
   * (pensado para controles que cambian muchas veces por segundo).
   */
  actualizar(mutar: (estado: EstadoApp) => void, diferido = false): Promise<void> {
    if (this.soloLectura) return Promise.resolve();
    mutar(this.estado);
    this.estado.actualizado = this.ahora();
    this.notificar();
    if (!diferido) {
      if (this.temporizador) {
        clearTimeout(this.temporizador);
        this.temporizador = null;
      }
      return this.encolar(() => this.escribirEstado());
    }
    this.estadoPendiente = true;
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      void this.encolar(() => this.escribirEstado()).catch(() => undefined);
    }, ESPERA_AJUSTES_MS);
    return Promise.resolve();
  }

  /** Cambia los ajustes (marca su fecha, que se usa al importar). */
  cambiarAjustes(mutar: (ajustes: EstadoApp['ajustes']) => void, diferido = true): Promise<void> {
    return this.actualizar((e) => {
      mutar(e.ajustes);
      e.ajustes.actualizado = this.ahora();
    }, diferido);
  }

  /** Escribe ya lo que estuviera esperando (al ocultarse o cerrarse la app). */
  vaciar(): Promise<void> {
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
    if (this.estadoPendiente) return this.encolar(() => this.escribirEstado());
    return this.encolar(async () => undefined);
  }

  // ───────────────────────── Copias de seguridad ─────────────────────────

  private instantanea(): Instantanea {
    return { estado: this.estado, partidas: this.partidas };
  }

  /** Bytes de un archivo .neura con todo el progreso actual. */
  empaquetarActual(): Promise<Uint8Array> {
    return empaquetar(this.instantanea(), this.dispositivo, this.versionEsquema, this.ahora());
  }

  private async rotar(): Promise<void> {
    const copias = await this.backend.listarCopias();
    for (const id of copiasSobrantes(copias, POLITICA_COPIAS[this.backend.tipo])) {
      await this.backend.borrarCopia(id);
    }
  }

  /**
   * Copia automática del día (y la mensual en PC). Se llama después de cada partida; para
   * no reescribirla sin parar, dentro de una misma sesión de uso se limita a una cada
   * 3 minutos salvo que se fuerce (p. ej. al ocultarse la app).
   */
  copiaAutomatica(forzar = false): Promise<void> {
    if (this.soloLectura) return Promise.resolve();
    const ahora = this.ahora();
    if (!forzar && ahora - this.ultimaCopiaSesion < INTERVALO_COPIA_MS) return Promise.resolve();
    if (this.partidas.length === 0 && this.estado.enfoque.length === 0) return Promise.resolve();
    this.ultimaCopiaSesion = ahora;
    return this.encolar(async () => {
      this.estado.copias.ultimaAutomatica = ahora;
      const bytes = await this.empaquetarActual();
      await this.backend.escribirCopia(idDiaria(claveDia(ahora)), bytes);
      if (POLITICA_COPIAS[this.backend.tipo].mensuales) {
        await this.backend.escribirCopia(idMensual(claveDia(ahora).slice(0, 7)), bytes);
      }
      await this.rotar();
      await this.escribirEstado();
      this.notificar();
    });
  }

  /** Copia de seguridad previa a una operación delicada (importar, restaurar, borrar). */
  private async copiaDeSeguridad(motivo: string): Promise<void> {
    const bytes = await this.empaquetarActual();
    await this.backend.escribirCopia(idSeguridad(this.ahora(), motivo), bytes);
    await this.rotar();
  }

  /** Copia manual (botón "Crear copia ahora"). */
  crearCopiaManual(): Promise<void> {
    return this.encolar(async () => {
      this.exigirEscritura();
      const bytes = await this.empaquetarActual();
      await this.backend.escribirCopia(idManual(this.ahora()), bytes);
      this.notificar();
    });
  }

  /** Lista de copias, de la más reciente a la más antigua. */
  async listarCopias(): Promise<InfoCopia[]> {
    const copias = await this.backend.listarCopias();
    return copias.map(describirCopia).sort((a, b) => b.creada - a.creada);
  }

  borrarCopia(id: string): Promise<void> {
    return this.encolar(async () => {
      await this.backend.borrarCopia(id);
      this.notificar();
    });
  }

  leerCopia(id: string): Promise<Uint8Array | null> {
    return this.backend.leerCopia(id);
  }

  /** Abre unos bytes .neura y los deja en el esquema actual. */
  private async abrirPaquete(bytes: Uint8Array): Promise<
    { ok: true; instantanea: Instantanea; origen?: InfoDispositivo; fecha: number } | { ok: false; motivo: string }
  > {
    const r = await desempaquetar(bytes);
    if (!r.ok) {
      return {
        ok: false,
        motivo:
          r.motivo === 'suma'
            ? 'El archivo está dañado: su contenido no coincide con la suma de comprobación.'
            : r.motivo === 'formato'
              ? 'El archivo no es una copia de Neura.'
              : 'No se ha podido leer el archivo.',
      };
    }
    let datos: InstantaneaCruda;
    try {
      datos = migrar(r.datos, r.version, this.versionEsquema, this.migraciones).datos;
    } catch (e) {
      if (e instanceof ErrorVersionFutura) {
        return {
          ok: false,
          motivo: 'La copia se creó con una versión más nueva de Neura. Actualiza la app para poder abrirla.',
        };
      }
      return { ok: false, motivo: 'No se ha podido actualizar el formato de la copia.' };
    }
    const estado = completarEstado(datos.estado, this.ahora());
    estado.version = this.versionEsquema;
    const partidas = unirPartidas(datos.partidas.filter(esPartidaValida) as unknown as RegistroPartida[]);
    estado.juegos = reconstruirProgreso(partidas, estado.juegos);
    return { ok: true, instantanea: { estado, partidas }, origen: r.dispositivo, fecha: r.guardado };
  }

  /** Sustituye todo el progreso por el de una instantánea (ya validada). */
  private async reemplazar(inst: Instantanea): Promise<void> {
    this.estado = inst.estado;
    this.partidas = inst.partidas;
    this.ids = new Set(this.partidas.map((p) => p.id));
    this.estado.actualizado = this.ahora();
    await this.escribirTodo();
    this.notificar();
  }

  /**
   * Restaura una copia. Antes guarda una copia de seguridad del estado actual, de modo
   * que restaurar siempre se puede deshacer.
   */
  restaurar(id: string): Promise<void> {
    return this.encolar(async () => {
      this.exigirEscritura();
      const bytes = await this.backend.leerCopia(id);
      if (!bytes) throw new Error('No se ha encontrado la copia.');
      const r = await this.abrirPaquete(bytes);
      if (!r.ok) throw new Error(r.motivo);
      await this.copiaDeSeguridad('antes-de-restaurar');
      // Las marcas de copias son de este dispositivo, no de la copia restaurada.
      r.instantanea.estado.copias = { ...this.estado.copias };
      await this.reemplazar(r.instantanea);
    });
  }

  /** Analiza un archivo .neura sin cambiar nada: dice qué se añadiría al importarlo. */
  async analizarImportacion(bytes: Uint8Array): Promise<AnalisisImportacion> {
    const r = await this.abrirPaquete(bytes);
    if (!r.ok) return r;
    return {
      ok: true,
      resumen: analizarFusion(this.instantanea(), r.instantanea),
      instantanea: r.instantanea,
      origen: r.origen,
      fecha: r.fecha,
    };
  }

  /**
   * Importa fusionando historiales (no duplica partidas ni pisa datos más nuevos). Antes
   * guarda una copia de seguridad del estado actual.
   */
  importar(importada: Instantanea, opciones: OpcionesFusion): Promise<ResumenFusion> {
    return this.encolar(async () => {
      this.exigirEscritura();
      const resumen = analizarFusion(this.instantanea(), importada);
      await this.copiaDeSeguridad('antes-de-importar');
      const fusion = fusionar(this.instantanea(), importada, opciones, this.ahora());
      await this.reemplazar(fusion);
      return resumen;
    });
  }

  /** Marca que el usuario ha exportado una copia fuera de la app. */
  marcarExportacion(): Promise<void> {
    return this.actualizar((e) => {
      e.copias.ultimaExportacion = this.ahora();
    });
  }

  /**
   * iPhone: ¿toca recordar al usuario que exporte una copia? (una vez por semana como
   * mucho, y solo si hay algo que perder).
   */
  debeAvisarExportacion(): boolean {
    if (this.backend.tipo !== 'indexeddb' || this.partidas.length === 0) return false;
    const c = this.estado.copias;
    const referencia = Math.max(c.ultimaExportacion, c.ultimoAviso, this.estado.creado);
    return this.ahora() - referencia > SEMANA_MS;
  }

  /** Borra todo el progreso (con copia de seguridad previa) y empieza de cero. */
  borrarTodo(): Promise<void> {
    return this.encolar(async () => {
      this.exigirEscritura();
      await this.copiaDeSeguridad('antes-de-borrar');
      const nuevo = estadoInicial(this.ahora());
      nuevo.version = this.versionEsquema;
      nuevo.ajustes = this.estado.ajustes;
      nuevo.perfil = { ...this.estado.perfil };
      await this.reemplazar({ estado: nuevo, partidas: [] });
    });
  }
}
