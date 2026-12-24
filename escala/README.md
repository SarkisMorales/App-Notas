# Escala

App de motivación para iPhone. Cada tarjeta trae **un dato real**, **un tip con nombre** que sale de ese dato y **cómo usarlo hoy**.
Ciencia, cosmos, avances, filosofía y gente que no se rindió, siempre con su fuente.
Igual que Notas, es una *web app instalable*: gratis, sin App Store y funciona sin internet.

## Pantallas

- **Hoy**: tarjetas a pantalla completa, una por vez, en un orden distinto cada día.
  Filtros por categoría, botón *Lo hice* para la acción del día, *Guardar* (o doble toque en la tarjeta),
  *Compartir* (arma una imagen vertical para historias) y *Profundizar* (explicación larga y fuente).
  Entre las tarjetas aparecen dos que cambian cada día:
  - **Un día como hoy**: algo que pasó en esta fecha (o en estos días), con su fuente.
  - **El cielo de hoy**: la fase real de la Luna (dibujada del lado correcto según tu hemisferio), cuándo verla,
    la próxima luna llena o nueva, cuánto tarda la luz del Sol en llegarte, la distancia al Sol y los días que faltan
    para el próximo solsticio o equinoccio. Se calcula en el teléfono, sin internet.
  Al final, una tarjeta de cierre con lo que hiciste hoy.
- **Escala**: zoom con el dedo desde la longitud de Planck hasta el universo observable, pasando por el ADN,
  vos, una cancha de fútbol, la Argentina, la Tierra y Andrómeda. Cada objeto se compara con vos
  («7,5 millones de veces vos»). *Recorrer todo* hace el viaje completo y se detiene en cada objeto.
  Cada objeto tiene su propio dibujo animado (los quarks del protón, la hélice del ADN, la ballena,
  la cancha con un partido, el globo terráqueo centrado en la Argentina, los planetas entre la Tierra y la Luna,
  la Voyager 1, la Vía Láctea con «Estás acá») y una regla con lo que mide. Los dibujos están a escala entre sí:
  al hacer zoom, la ballena entra en la cancha y el globo se abre justo sobre el mapa de la Argentina.
- **Semanas**: tu vida en una grilla de semanas (necesita tu fecha de nacimiento; queda solo en el iPhone).
  Abajo, *Ahora mismo*: kilómetros recorridos alrededor del Sol, latidos, amaneceres y vueltas al Sol, en vivo.
- **Diario**: una pregunta por día, tus respuestas con fecha, la racha y los últimos 7 días.
  Lo que escribís se guarda como borrador aunque cambies de pestaña. Un recuerdo de lo que respondiste hace
  un año, un mes o una semana. **Carta a tu yo del futuro**: se sella y se abre sola el día que elegiste.
  Un punto en la pestaña avisa si la racha está por cortarse o si hay una carta para abrir.
- **Guardados**: **Tu cielo** (cada *Lo hice*, respuesta y carta abierta enciende una estrella; las de una misma
  semana forman una constelación), tus números y tu colección. *Descargar mi diario* baja todo en un .txt.
- **Perspectiva** (botón arriba en Hoy): para cuando estás mal. Tres respiraciones guiadas, perspectiva cósmica
  (con los kilómetros que te llevó la Tierra mientras leías), la dicotomía del control de Epicteto y un cierre
  con una frase distinta cada vez.

## Diseño y movimiento

- Pantalla de arranque con el logo (solo al abrir la app, no al recargar).
- Cada tarjeta aparece por partes: primero la categoría, después el título palabra por palabra y al final la acción.
  En Verificado, el sello «Sí lo dijo / No lo dijo» cae como un sello de goma.
- El color de toda la app (nebulosa, pestaña activa, barra de progreso) toma el de la tarjeta que estás mirando.
- *Lo hice* festeja con chispas y una vibración corta (en iPhone con iOS 18 o más nuevo).
- La hoja de *Profundizar* se cierra arrastrándola hacia abajo, como en iOS.
- Si el texto no entra en pantallas chicas, la tarjeta se compacta sola.
- Con *Reducir movimiento* activado en el iPhone, todo aparece quieto.

## Contenido

Todo está en `contenido.js`: 72 tarjetas, 68 efemérides, 58 preguntas para el diario, 29 objetos para la escala
y 7 frases de cierre para Perspectiva.
Para sumar una tarjeta, copiá una existente y completá:

| Campo | Qué va |
| --- | --- |
| `id` | Nombre único, sin espacios |
| `c` | `ciencia`, `cosmos`, `avances`, `filosofia`, `humanos` o `verificado` |
| `t` | Título (o la frase, en Filosofía y Verificado) |
| `a` | Autor y obra (solo frases) |
| `ver` | `true` si la frase es real, `false` si es falsa (solo Verificado) |
| `f` | El dato |
| `n` | Nombre del tip, corto y fácil de recordar |
| `v` | El tip: qué hacer y por qué sirve, en una o dos frases |
| `h` | Hacelo hoy: una acción concreta, de pocos minutos |
| `d` | Profundizar |
| `p` | De dónde sale el tip: el estudio o el libro (opcional) |
| `s` | Fuente |

Las efemérides (`efemerides`) llevan `f` (mes-día, por ejemplo `"12-02"`), `a` (año), `c` (categoría, para el color),
`t`, `d` (qué pasó), `n` y `v` (el tip) y `s` (fuente). Si dos caen el mismo día, se alternan por año.

Regla de la casa: **cada dato con su fuente** y **ninguna moraleja**. El tip tiene que salir del dato y decir
qué hacer; si termina en una frase linda que no se puede usar, va de nuevo. Si algo es una metáfora y no una ley, se aclara.

Se tiene que entender **a la primera, sin saber nada del tema**:
- El título y el dato van en palabras de todos los días. Los términos técnicos, las siglas y los números finos van en Profundizar.
- El tip empieza enganchado al dato («con las tareas pasa igual…»), para que se vea por qué viene al caso.
- «Hacelo hoy» dice una sola acción, con un ejemplo si hace falta.

Cada categoría usa el color de una línea real del espectro (por ejemplo, Humanos = Hα, 656,3 nm).

## Publicarla e instalarla

Está dentro del mismo repo que Notas, así que con GitHub Pages ya activo (rama `main`) queda en
`https://<tu-usuario>.github.io/App-Notas/escala/`.
En el iPhone: abrila en **Safari** → **Compartir** → **Agregar a pantalla de inicio**.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Estructura de las pantallas |
| `estilos.css` | Diseño (oscuro, espacio profundo) |
| `contenido.js` | Todas las tarjetas, preguntas y objetos de la escala |
| `dibujos.js` | Los dibujos de cada objeto de la escala, hechos con código (sin imágenes) |
| `app.js` | Lógica: tarjetas, escala, semanas, diario, guardados, perspectiva, imagen para compartir |
| `sw.js` | Service worker: permite usarla sin internet (**subí `CACHE` en cada publicación**: si no, los teléfonos que ya la tienen no se enteran) |
| `manifest.webmanifest` | Nombre, ícono y modo pantalla completa |
| `icons/` | Íconos |

## Lo que falta para la versión de App Store

Una web app no puede tener **widgets** ni **notificaciones diarias locales** en iPhone.
Para eso hay que pasarla a SwiftUI (WidgetKit para los widgets) y publicarla con la cuenta de desarrollador de Apple.
El contenido (`contenido.js`) se reutiliza tal cual como JSON.
