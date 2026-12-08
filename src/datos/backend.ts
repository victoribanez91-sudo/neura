/**
 * Capa de almacenamiento: una misma interfaz para los tres sitios donde puede vivir el
 * progreso (carpeta NeuraData junto al .exe, IndexedDB en la PWA y memoria para pruebas).
 *
 * El resto de la app no sabe dónde se guarda: solo habla con `Almacen`, que habla con un
 * `Backend`. Para añadir sincronización en la nube en el futuro bastaría con otro Backend
 * (o con un proceso que una diarios de partidas con `fusion.ts`), sin tocar nada más.
 */

export interface EntradaCopia {
  id: string;
  /** Fecha de creación o última escritura (ms). */
  creada: number;
  bytes: number;
}

export interface Backend {
  readonly tipo: 'memoria' | 'indexeddb' | 'tauri';

  /** Dónde están los datos, en texto para enseñárselo al usuario. */
  ubicacion(): Promise<string>;

  /** Lee un documento de texto (null si no existe). */
  leer(nombre: string): Promise<string | null>;

  /**
   * Escritura atómica: o queda el contenido nuevo completo o queda el anterior; nunca un
   * archivo a medias. Además conserva la versión anterior como respaldo.
   */
  escribir(nombre: string, contenido: string): Promise<void>;

  /** Versión anterior del documento (null si no hay). */
  leerRespaldo(nombre: string): Promise<string | null>;

  /** Nombres de los documentos que empiezan por `prefijo`. */
  listar(prefijo: string): Promise<string[]>;

  borrar(nombre: string): Promise<void>;

  /** Copias de seguridad (binarias: archivos .neura). */
  listarCopias(): Promise<EntradaCopia[]>;
  leerCopia(id: string): Promise<Uint8Array | null>;
  escribirCopia(id: string, datos: Uint8Array): Promise<void>;
  borrarCopia(id: string): Promise<void>;
}

/**
 * Backend en memoria. Se usa en las pruebas y como último recurso si el navegador no deja
 * usar IndexedDB (p. ej. navegación privada): la app funciona, pero avisa de que no guarda.
 */
export class BackendMemoria implements Backend {
  readonly tipo = 'memoria' as const;
  documentos = new Map<string, string>();
  respaldos = new Map<string, string>();
  copias = new Map<string, { datos: Uint8Array; creada: number }>();
  /** Para pruebas: contador de escrituras y reloj inyectable. */
  escrituras = 0;
  reloj: () => number = Date.now;

  async ubicacion(): Promise<string> {
    return 'Memoria (no se guarda al cerrar)';
  }

  async leer(nombre: string): Promise<string | null> {
    return this.documentos.get(nombre) ?? null;
  }

  async escribir(nombre: string, contenido: string): Promise<void> {
    const anterior = this.documentos.get(nombre);
    if (anterior !== undefined) this.respaldos.set(nombre, anterior);
    this.documentos.set(nombre, contenido);
    this.escrituras++;
  }

  async leerRespaldo(nombre: string): Promise<string | null> {
    return this.respaldos.get(nombre) ?? null;
  }

  async listar(prefijo: string): Promise<string[]> {
    return Array.from(this.documentos.keys())
      .filter((n) => n.startsWith(prefijo))
      .sort();
  }

  async borrar(nombre: string): Promise<void> {
    this.documentos.delete(nombre);
    this.respaldos.delete(nombre);
  }

  async listarCopias(): Promise<EntradaCopia[]> {
    return Array.from(this.copias.entries()).map(([id, c]) => ({
      id,
      creada: c.creada,
      bytes: c.datos.length,
    }));
  }

  async leerCopia(id: string): Promise<Uint8Array | null> {
    return this.copias.get(id)?.datos ?? null;
  }

  async escribirCopia(id: string, datos: Uint8Array): Promise<void> {
    this.copias.set(id, { datos, creada: this.reloj() });
  }

  async borrarCopia(id: string): Promise<void> {
    this.copias.delete(id);
  }
}
