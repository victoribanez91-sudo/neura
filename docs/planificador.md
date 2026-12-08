# El planificador de entrenamiento

Cómo decide Neura qué toca cada día, y por qué. Todo el código es puro (la misma entrada da
siempre el mismo plan) y está en `src/entrenamiento/`; las pruebas, en
`pruebas/entrenamiento/entrenamiento.test.ts`.

| Archivo | Qué hace |
| --- | --- |
| `evaluacion.ts` | Evaluación inicial y reevaluación: una prueba por área. |
| `ciclo.ts` | Ciclo de 4 semanas: en qué semana estamos y qué carga le corresponde. |
| `planificador.ts` | La sesión diaria: qué juegos, en qué orden y la frase que lo explica. |
| `sesion.ts` | Con qué opciones se juega cada paso y cómo se retoma una sesión a medias. |
| `retos.ts` | Reto de la semana y especial de fin de semana. |

Una advertencia que vale para todo el documento: los «índices» de Neura comparan a cada
persona **consigo misma** a lo largo del tiempo. No son una medida clínica ni un cociente
intelectual, y el planificador no «trata» nada: reparte la práctica con sentido común.

## 1. Evaluación inicial (10-12 minutos)

La primera vez (y siempre que se quiera repetir) se propone una evaluación: **ocho pruebas
de 60 segundos, una por área** (unos 11 minutos con las transiciones; la primera vez algo más,
por el tutorial de cada juego), en este orden, de las más ligeras a las que piden más
esfuerzo sostenido:

| Área | Juego de prueba |
| --- | --- |
| Reflejos | Rayo |
| Velocidad | ¿Igual que antes? |
| Atención | Flechas |
| Memoria | Constelación |
| Flexibilidad | Cambio de regla |
| Cálculo | Lluvia de cálculos |
| Razonamiento | Matrices |
| Lenguaje | Anagramas |

Todas las pruebas usan la **escalera adaptativa** respuesta a respuesta (ver
`docs/dificultad.md`): se empieza en un nivel bajo (el 6; Anagramas en el 7, donde empiezan
las palabras de cinco letras con vocabulario cotidiano) y en un minuto la escalera ya ha
encontrado el nivel en el que se acierta alrededor del 80 %. Ese nivel estimado es el
resultado de la prueba y da el índice del área (20 puntos por nivel, de 0 a 1000). Una prueba
con menos de cuatro respuestas no mueve el nivel: no hay base para estimarlo.

Al terminar la evaluación:

- queda guardado el nivel de partida de cada juego evaluado;
- empieza un **ciclo** de cuatro semanas (apartado 3);
- los juegos que aún no se han jugado nunca arrancan algo por debajo del nivel demostrado
  en su área (60 % del nivel del área): cada juego tiene su propia escala, así que es solo un
  punto de partida prudente que la escalera corrige en la primera partida.

No es obligatoria: se puede «explorar primero» y jugar suelto. Sin evaluación no hay ciclo
(todas las semanas se tratan como semana de base) y las sesiones diarias empiezan repartiendo
«un poco de cada cosa» hasta tener datos de al menos cuatro áreas.

La **reevaluación** al final de cada ciclo repite las mismas pruebas, pero partiendo del
nivel ya conocido de cada juego. Sirve para ver qué ha cambiado con la misma vara de medir y
abre el ciclo siguiente.

## 2. La sesión diaria (10, 12 o 15 minutos)

```
respiración (1 min, opcional) → calentamiento → núcleo → [pausa activa] → cierre → resumen
```

El número de juegos depende de la duración elegida en Ajustes: **4 juegos** en 10 minutos,
**5** en 12 y **6** en 15 (uno menos en la semana de descarga). La duración estimada cuenta
la partida de cada juego más 22 segundos de cuenta atrás, resultado y transición.

### Calentamiento

Un juego de respuesta breve y regla simple (Rayo, ¿Igual que antes?, Flechas, Semáforo, Diana
o Intruso), **tres niveles por debajo** del habitual. Su función es entrar en tarea, no medir.

### Núcleo

Aquí está la decisión importante: qué áreas se trabajan hoy. Cada área recibe una prioridad
que combina tres cosas, todas entre 0 y 1:

- **Margen de mejora** («debilidad»): lo lejos que está el índice del área por debajo de la
  media propia. Un área en la media vale 0,5; 150 puntos por debajo, 1; 150 por encima, 0.
  Un área sin datos vale 0,6 (algo de prioridad para conocerla).
- **Olvido**: días que lleva sin trabajarse, hasta un máximo de 7 (una semana o más = 1).
- **Equilibrio semanal**: cuánto le falta para haber salido dos veces esta semana.

```
prioridad = peso · margen + (1 − peso) · (0,6 · olvido + 0,4 · equilibrio) + un poco de azar
```

El `peso` del margen de mejora depende de la semana del ciclo (apartado 3): 0,3 en la semana
de base, 0,5 en la de desarrollo y 0,6 en la de exigencia. El «poco de azar» (hasta 0,12)
sale de una semilla que depende solo del día: evita que dos días seguidos sean idénticos,
pero si se vuelve a abrir la app el mismo día el plan no cambia.

Se toman las áreas de mayor prioridad sin repetir área mientras queden otras. Dentro de cada
área se elige **el juego que lleva más tiempo sin salir**, con ventaja para los que aún no se
han probado y penalización para los que se jugaron ayer.

¿Por qué no entrenar siempre lo más flojo? Porque insistir solo en lo que peor se da es la
receta para dejarlo. Por eso el margen de mejora nunca pesa más del 60 %, el resto protege
la variedad, y la sesión siempre termina con algo que se da bien.

### Pausa activa (opcional)

Si está activada en Ajustes, a mitad del núcleo hay 30 segundos para apartar la vista de la
pantalla, mover el cuello y los hombros y respirar.

### Cierre

Un juego de **un área fuerte** que no haya salido hoy y, dentro de ella, el juego más
conocido, **un nivel por debajo**. Se acaba con buena sensación a propósito.

### La frase del día

Cada sesión explica en una línea por qué es así. La frase sale de los mismos datos que han
decidido el plan, por ejemplo:

- «Hoy retomamos Memoria, que llevabas 5 días sin tocar, e insistimos en Cálculo, donde tienes
  margen.»
- «Hoy reforzamos Flexibilidad, tu área con más margen, y seguimos con Lenguaje.»
- «Semana de descarga: una sesión más corta y suave para asimilar el trabajo de las tres
  anteriores.»

### Resumen

Al terminar: juegos hechos, puntos sumados, racha de días y una frase sobre la constancia;
en la evaluación, además, el índice de cada área. Los logros que se hayan desbloqueado se
anuncian con un aviso. Sin puntuaciones «globales» inventadas.

### Si se interrumpe

Cada partida de la sesión se guarda en el mismo instante en que el paso se marca como hecho
(una sola escritura), así que cerrar la app a mitad no pierde nada: al volver **el mismo
día**, la pantalla de inicio ofrece continuar por el paso siguiente. Una sesión a medias de
otro día ya no se retoma: se planifica la de hoy.

## 3. Ciclos de cuatro semanas (3 de carga + 1 de descarga)

El entrenamiento físico usa desde hace décadas una idea sencilla: no se progresa apretando
todos los días igual, sino alternando carga y recuperación. Neura la toma prestada con
humildad (no hay un equivalente demostrado en entrenamiento cognitivo; aquí sirve sobre todo
para **dar variedad y prevenir el hartazgo**):

| Semana | Nombre | Nivel de salida del núcleo | Juegos | Peso del «margen de mejora» |
| --- | --- | --- | --- | --- |
| 1 | Base | el habitual | los de siempre | 0,3 (sesiones equilibradas) |
| 2 | Desarrollo | el habitual | los de siempre | 0,5 |
| 3 | Exigencia | **un nivel por encima** | los de siempre | 0,6 |
| 4 | Descarga | **dos niveles por debajo** | **uno menos** | 0 (se va a lo que mejor se da) |

En la semana de **descarga** además:

- las partidas no pasan del nivel habitual de cada juego (hay un techo);
- **el nivel guardado no se mueve**: una semana suave no debe hacer creer a la escalera que
  se ha empeorado.

Al cumplirse los 28 días el ciclo termina y la pantalla de inicio propone la
**reevaluación**. No bloquea nada: se puede seguir jugando y hacerla cuando se quiera.

Si pasan **más de 14 días sin entrenar**, el ciclo se reinicia por la semana 1 sin exigir
otra evaluación (volver tras un parón con la semana más dura sería un mal recibimiento).

## 4. Retos

- **Reto de la semana**: un juego, a nivel fijo **dos niveles por encima** del habitual, con
  la **misma partida toda la semana** (misma semilla), para poder repetirla hasta que salga.
  Se supera con al menos 2 estrellas. El nivel se calcula con lo que se sabía al empezar la
  semana, para que no cambie a mitad.
- **Especial de fin de semana** (sábado y domingo): tres juegos de tres áreas distintas
  seguidos en **contrarreloj** (cada acierto suma tiempo, cada fallo lo resta). El objetivo
  es aguantar un total de segundos igual a vez y media la suma de los tiempos iniciales.

Los retos son deterministas (la misma semana da el mismo reto) y no mueven el nivel
adaptativo guardado: son un extra, no parte del plan.

## 5. Qué se puede cambiar

En **Ajustes → Entrenamiento**: duración de la sesión (10, 12 o 15 min), respiración al
empezar y pausa activa. Todo lo demás (niveles libres, dificultades fijas, zen, contrarreloj,
cualquier juego en cualquier momento) está siempre disponible desde la pestaña Juegos: el
plan es una propuesta, no una obligación.
