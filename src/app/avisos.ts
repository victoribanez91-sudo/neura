/**
 * Avisos breves que aparecen y se van solos («Copia creada», «Ajuste guardado»…).
 */
import { useSyncExternalStore } from 'react';

export interface Aviso {
  id: number;
  texto: string;
  tono: 'normal' | 'ok' | 'mal';
}

let lista: Aviso[] = [];
let siguiente = 1;
const oyentes = new Set<() => void>();

function notificar(): void {
  for (const o of oyentes) o();
}

/** Muestra un aviso durante unos segundos. */
export function avisar(texto: string, tono: Aviso['tono'] = 'normal', ms = 3200): void {
  const aviso: Aviso = { id: siguiente++, texto, tono };
  lista = [...lista.slice(-2), aviso];
  notificar();
  setTimeout(() => {
    lista = lista.filter((a) => a.id !== aviso.id);
    notificar();
  }, ms);
}

function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function usarAvisos(): readonly Aviso[] {
  return useSyncExternalStore(suscribir, () => lista);
}
