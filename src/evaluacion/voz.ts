/**
 * Dictado de dígitos y letras con la voz del sistema (síntesis de voz de Windows). No hay
 * ninguna grabación: la voz la genera el propio equipo. Si no hay voz en español, las
 * pruebas dictadas se muestran en pantalla y quedan sin comparación poblacional.
 */

function voces(): SpeechSynthesisVoice[] {
  try {
    return typeof speechSynthesis === 'undefined' ? [] : speechSynthesis.getVoices();
  } catch {
    return [];
  }
}

function mejorVoz(lista: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const es = lista.filter((v) => /^es([-_]|$)/i.test(v.lang));
  return es.find((v) => /^es[-_]ES/i.test(v.lang) && v.localService) ?? es.find((v) => /^es[-_]ES/i.test(v.lang)) ?? es[0] ?? null;
}

/** Busca una voz en español (las voces pueden tardar un momento en estar disponibles). */
export function buscarVoz(esperaMs = 1500): Promise<SpeechSynthesisVoice | null> {
  return new Promise((resolver) => {
    if (typeof speechSynthesis === 'undefined') {
      resolver(null);
      return;
    }
    const ya = mejorVoz(voces());
    if (ya) {
      resolver(ya);
      return;
    }
    let hecho = false;
    const acabar = (): void => {
      if (hecho) return;
      hecho = true;
      speechSynthesis.removeEventListener('voiceschanged', acabar);
      resolver(mejorVoz(voces()));
    };
    speechSynthesis.addEventListener('voiceschanged', acabar);
    window.setTimeout(acabar, esperaMs);
  });
}

export interface Dictado {
  /** Se resuelve cuando ha terminado de sonar el último elemento. */
  fin: Promise<void>;
  cancelar(): void;
}

/**
 * Dicta las palabras de una en una, empezando cada una `intervaloMs` después de la anterior
 * (un elemento por segundo, como en la administración estándar).
 */
export function dictar(palabras: readonly string[], voz: SpeechSynthesisVoice, intervaloMs = 1000): Dictado {
  const relojes: number[] = [];
  let cancelado = false;
  let resolver: () => void = () => undefined;
  const fin = new Promise<void>((r) => (resolver = r));
  palabras.forEach((palabra, i) => {
    relojes.push(
      window.setTimeout(() => {
        if (cancelado) return;
        const u = new SpeechSynthesisUtterance(palabra);
        u.voice = voz;
        u.lang = voz.lang;
        u.rate = 1;
        u.pitch = 1;
        u.volume = 1;
        if (i === palabras.length - 1) {
          u.onend = () => resolver();
          u.onerror = () => resolver();
          // Por si el sistema no avisa del final.
          relojes.push(window.setTimeout(resolver, 2500));
        }
        speechSynthesis.speak(u);
      }, i * intervaloMs),
    );
  });
  if (palabras.length === 0) resolver();
  return {
    fin,
    cancelar() {
      cancelado = true;
      for (const r of relojes) window.clearTimeout(r);
      try {
        speechSynthesis.cancel();
      } catch {
        // Nada que cancelar.
      }
      resolver();
    },
  };
}
