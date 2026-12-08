# Evaluación neuropsicológica

Módulo separado de los juegos, **solo en el ejecutable de PC** (Más → Evaluación
neuropsicológica). La versión web y de móvil no lo incluye: al compilarla,
`__NEURA_ESCRITORIO__` vale `false` y el empaquetador descarta el módulo entero.

> **Orientativo: versión digital, no sustituye una evaluación profesional.** Y no calcula ni
> muestra ningún CI total: un cociente intelectual solo sale de una batería completa y
> baremada, aplicada por un profesional en condiciones controladas. Estas pruebas cubren una
> parte de esas capacidades y en formato digital, así que sumarlas en un único número daría
> una cifra con apariencia de precisión que no tiene.

## Protocolo

Orden fijo, sin pausas, unos 40 minutos. Si se abandona no se guarda nada. Se recomienda
repetirlo cada tres meses (90 días): antes, la app avisa y el informe lo deja anotado.

1. **Calibración**: frecuencia real de la pantalla, regularidad de los fotogramas y retardo
   con que la app recibe una pulsación. Lo que tardan ratón, teclado y pantalla no se puede
   medir por programa: se estima, con su margen. Queda guardada con el dispositivo usado.
2. **Dígitos directos** e **inversos**: dictados con la voz de Windows, uno por segundo;
   respuesta con el teclado numérico. Dos intentos por longitud (se hacen los dos), de 2 a 9
   y de 2 a 8; se para al fallar los dos de una longitud. Puntuación: amplitud.
3. **Cubos de Corsi directo** e **inverso**: 9 cubos, uno por segundo, de 2 a 9, dos
   intentos por longitud, misma regla de parada. Puntuaciones: amplitud y total de aciertos.
4. **Letras y números**: dictado; 7 elementos de 2 a 8 caracteres, tres intentos cada uno;
   se para al fallar los tres. Puntuaciones: total de aciertos (0-21) y amplitud (0-7).
5. **Trail Making Test A** y **B**: 25 círculos, con ejemplo previo; los errores se señalan
   y el reloj sigue (reglas de Reitan). Puntuación: segundos.
6. **Tiempo de reacción simple**: diana a izquierda o derecha, intervalos de 1 a 2 s,
   20 ensayos de práctica y 100 de prueba; cuentan las respuestas entre 110 y 1000 ms.
7. **Matrices** (12), **series lógicas** (12), **rotación mental 3D** (16) y
   **razonamiento verbal** (15 analogías): sin comparación poblacional, solo contra uno mismo.

Cada prueba dictada o de secuencias empieza con un ejemplo que no puntúa. Los elementos se
generan con la semilla de cada evaluación (o salen de un banco propio), así que no se
repiten de una evaluación a otra y ninguno coincide con los juegos diarios.

## Baremos

Están en `src/evaluacion/baremos/`, con la referencia de cada tabla en el propio archivo. No
hay ningún valor inventado, interpolado ni extrapolado; lo comprueban las pruebas de
`pruebas/evaluacion/baremos.test.ts` contra valores leídos del artículo.

| Pruebas | Fuente | Cubre |
| --- | --- | --- |
| Dígitos, Corsi, Letras y números, TMT | Tamayo F, et al. Estudios normativos españoles en población adulta joven (Proyecto NEURONORMA jóvenes). *Neurología*. 2012;27(6):319-329. Tablas 1 y 3-7. | 18-49 años, 8-20 años de estudios |
| Tiempo de reacción simple | Woods DL, et al. Factors influencing the latency of simple reaction time. *Front Hum Neurosci*. 2015;9:131. Tabla 2, Experimento 1. | 18-65 años |

Cómo se obtiene el percentil: la puntuación bruta se convierte en puntuación escalar
NEURONORMA (Tabla 1), se corrige por años de estudios (Tabla 3) o por edad y estudios
(Tablas 4-7) y se lee el rango percentil de esa escalar. El «intervalo aproximado» es un
punto escalar arriba y abajo. En el tiempo de reacción se compara la media, descontado el
retardo estimado del equipo, con la media y la desviación del grupo de edad (suponiendo
distribución normal); el intervalo es el margen de ese retardo.

**Falta el baremo de mayores de 49 años** (Peña-Casanova J, et al. *Arch Clin Neuropsychol*.
2009;24(4):321-341): no es de acceso abierto y no se ha podido leer. Con 50 años o más, la
comparación de Dígitos, Corsi, Letras y números y TMT queda **desactivada**. Para añadirlo,
deja el PDF en `docs/baremos/` (ver el LEEME de esa carpeta).

Tampoco hay comparación con menos de 18 años, con menos de 8 años de estudios (la muestra
no incluía a nadie), si los dígitos se mostraron en pantalla por no haber voz en español, ni
para el tiempo de reacción si la pantalla iba irregular en la calibración.

## En qué se aparta de la administración en consulta

- Dicta una voz sintética y se responde tecleando, no de viva voz.
- El tablero de Corsi es una disposición irregular de 9 cubos del tipo clásico, pero **no**
  las medidas exactas de un tablero publicado (no se han podido verificar en fuente abierta).
- En el TMT se pulsa cada círculo en vez de trazar con lápiz, y las láminas se generan por
  programa (cuatro, fijas, que rotan entre evaluaciones); el camino no se cruza, pero los
  saltos entre círculos son más cortos que en la lámina original.
- En el tiempo de reacción, la muestra de referencia es de Nueva Zelanda y el retardo del
  equipo es una estimación: por eso va marcado como muy orientativo.

## Referencia externa

Se puede anotar un resultado oficial del WAIS (fecha, CI total e índices). Neura lo guarda
y lo enseña en el informe como dato introducido por el usuario; no calcula nada con él.

## Datos

Todo va en `estado.neuro` (perfil, evaluaciones, referencias), dentro del guardado normal:
entra en las copias de seguridad y en la exportación, y al fusionar dos dispositivos se unen
las evaluaciones. Se guardan las puntuaciones brutas; los percentiles se recalculan al
mostrarlos, con la edad y los estudios que había en cada evaluación.
