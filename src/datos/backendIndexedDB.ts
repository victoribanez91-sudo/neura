/**
 * Backend de la PWA (iPhone y navegador): IndexedDB a través de Dexie.
 *
 *  - Cada escritura es una transacción: o entra entera o no entra.
 *  - Se pide almacenamiento persistente (`navigator.storage.persist()`) para que el sistema
 *    no borre los datos por falta de espacio.
 *  - Aviso importante que la app muestra al usuario: en iPhone, borrar el icono de la
 *    pantalla de inicio borra también estos datos. Para eso están las copias exportadas.
 */
import Dexie, { type Table } from 'dexie';
import type { Backend, EntradaCopia } from './backend';

interface FilaDocumento {
  nombre: string;
  contenido: string;
  guardado: number;
}

interface FilaCopia {
  id: string;
  creada: number;
  bytes: number;
}

interface FilaDatosCopia {
  id: string;
  datos: Uint8Array;
}

const SUFIJO_RESPALDO = '~respaldo';

class BaseNeura extends Dexie {
  documentos!: Table<FilaDocumento, string>;
  copias!: Table<FilaCopia, string>;
  datosCopias!: Table<FilaDatosCopia, string>;

  constructor(nombre: string) {
    // Durabilidad estricta: la transacción no se da por buena hasta estar en disco.
    super(nombre, { chromeTransactionDurability: 'strict' });
    this.version(1).stores({
      documentos: 'nombre',
      copias: 'id, creada',
      datosCopias: 'id',
    });
  }
}

export class BackendIndexedDB implements Backend {
  readonly tipo = 'indexeddb' as const;
  /** ¿Ha concedido el navegador almacenamiento persistente? (null = no se sabe). */
  persistente: boolean | null = null;
  private readonly bd: BaseNeura;

  constructor(nombre = 'neura') {
    this.bd = new BaseNeura(nombre);
  }

  /** Abre la base de datos y pide persistencia. Lanza si IndexedDB no está disponible. */
  async iniciar(): Promise<void> {
    await this.bd.open();
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
        this.persistente = (await navigator.storage.persisted()) || (await navigator.storage.persist());
      }
    } catch {
      this.persistente = null;
    }
  }

  async ubicacion(): Promise<string> {
    return 'Almacenamiento de la app en este dispositivo';
  }

  async leer(nombre: string): Promise<string | null> {
    const fila = await this.bd.documentos.get(nombre);
    return fila ? fila.contenido : null;
  }

  async escribir(nombre: string, contenido: string): Promise<void> {
    await this.bd.transaction('rw', this.bd.documentos, async () => {
      const anterior = await this.bd.documentos.get(nombre);
      if (anterior) {
        await this.bd.documentos.put({
          nombre: nombre + SUFIJO_RESPALDO,
          contenido: anterior.contenido,
          guardado: anterior.guardado,
        });
      }
      await this.bd.documentos.put({ nombre, contenido, guardado: Date.now() });
    });
  }

  async leerRespaldo(nombre: string): Promise<string | null> {
    const fila = await this.bd.documentos.get(nombre + SUFIJO_RESPALDO);
    return fila ? fila.contenido : null;
  }

  async listar(prefijo: string): Promise<string[]> {
    const claves = await this.bd.documentos.where('nombre').startsWith(prefijo).primaryKeys();
    return claves.filter((c) => !c.endsWith(SUFIJO_RESPALDO)).sort();
  }

  async borrar(nombre: string): Promise<void> {
    await this.bd.documentos.bulkDelete([nombre, nombre + SUFIJO_RESPALDO]);
  }

  async listarCopias(): Promise<EntradaCopia[]> {
    return this.bd.copias.toArray();
  }

  async leerCopia(id: string): Promise<Uint8Array | null> {
    const fila = await this.bd.datosCopias.get(id);
    return fila ? fila.datos : null;
  }

  async escribirCopia(id: string, datos: Uint8Array): Promise<void> {
    await this.bd.transaction('rw', this.bd.copias, this.bd.datosCopias, async () => {
      await this.bd.copias.put({ id, creada: Date.now(), bytes: datos.length });
      await this.bd.datosCopias.put({ id, datos });
    });
  }

  async borrarCopia(id: string): Promise<void> {
    await this.bd.transaction('rw', this.bd.copias, this.bd.datosCopias, async () => {
      await this.bd.copias.delete(id);
      await this.bd.datosCopias.delete(id);
    });
  }

  /** Cierra la conexión (pruebas). */
  cerrar(): void {
    this.bd.close();
  }
}
