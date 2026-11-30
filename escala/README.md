# Escala

App de motivación para iPhone. Cada tarjeta trae **un dato real**, **lo que significa para vos** y **algo para hacer hoy**.
Ciencia, cosmos, avances, filosofía y gente que no se rindió, siempre con su fuente.
Igual que Notas, es una *web app instalable*: gratis, sin App Store y funciona sin internet.

## Pantallas

- **Hoy**: tarjetas a pantalla completa, una por vez, en un orden distinto cada día.
  Filtros por categoría, botón *Lo hice* para la acción del día, *Guardar*, *Compartir* (arma una imagen vertical
  para historias) y *Profundizar* (explicación larga y fuente).
- **Escala**: zoom con el dedo desde la longitud de Planck hasta el universo observable, pasando por el ADN,
  vos, la Tierra y Andrómeda. Botón *Recorrer todo* para hacer el viaje completo.
- **Semanas**: tu vida en una grilla de semanas (necesita tu fecha de nacimiento; queda solo en el iPhone).
- **Diario**: una pregunta por día, tus respuestas con fecha, la racha y los últimos 7 días.
  Lo que escribís se guarda como borrador aunque cambies de pestaña.
- **Guardados**: tu colección de tarjetas y tus números (guardadas, acciones hechas, respuestas).
- **Perspectiva** (botón arriba en Hoy): para cuando estás mal. Tres respiraciones guiadas, perspectiva cósmica,
  la dicotomía del control de Epicteto y un cierre.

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

Todo está en `contenido.js`: 62 tarjetas, 28 preguntas para el diario y 22 objetos para la escala.
Para sumar una tarjeta, copiá una existente y completá:

| Campo | Qué va |
| --- | --- |
| `id` | Nombre único, sin espacios |
| `c` | `ciencia`, `cosmos`, `avances`, `filosofia`, `humanos` o `verificado` |
| `t` | Título (o la frase, en Filosofía y Verificado) |
| `a` | Autor y obra (solo frases) |
| `ver` | `true` si la frase es real, `false` si es falsa (solo Verificado) |
| `f` | El dato |
| `v` | Para vos |
| `h` | Hoy: una acción concreta |
| `d` | Profundizar |
| `s` | Fuente |

Regla de la casa: **cada dato con su fuente**. Si algo es una metáfora y no una ley, se aclara.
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
| `app.js` | Lógica: tarjetas, escala, semanas, diario, guardados, perspectiva, imagen para compartir |
| `sw.js` | Service worker: permite usarla sin internet (subí `CACHE` en cada cambio importante) |
| `manifest.webmanifest` | Nombre, ícono y modo pantalla completa |
| `icons/` | Íconos |

## Lo que falta para la versión de App Store

Una web app no puede tener **widgets** ni **notificaciones diarias locales** en iPhone.
Para eso hay que pasarla a SwiftUI (WidgetKit para los widgets) y publicarla con la cuenta de desarrollador de Apple.
El contenido (`contenido.js`) se reutiliza tal cual como JSON.
