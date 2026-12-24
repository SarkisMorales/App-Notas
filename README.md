# Notas

App de notas para iPhone, **gratis y sin suscripciones**.

Es una *web app instalable* (PWA): se instala desde Safari en la pantalla de inicio,
abre a pantalla completa como cualquier app y **funciona sin internet**.
No hace falta pagar la cuenta de desarrollador de Apple (99 USD/año) ni pasar por la App Store.

> En este mismo repo también está **Escala**, una app de motivación con ciencia, cosmos y filosofía real.
> Vive en la carpeta [`escala/`](escala/README.md) y se instala igual.

## Qué hace

**Etapa 9 — Más linda y más rápida para anotar**

- **Nota rápida escrita** arriba de la lista: escribís, tocás *Enviar* en el teclado y queda guardada sin abrir nada
  (el teclado sigue abierto para anotar otra). Elige la categoría sola por lo que escribís, igual que el dictado:
  entiende *"categoría negocio: …"*, *"importante: …"* y *"lista de compras: pan, leche"* (la arma en casillas).
  Si elegiste un chip de categoría arriba, la guarda ahí.
- **Nota nueva**: las categorías aparecen como botones debajo de la fecha; un toque la elige, sin abrir menús.
- **Viñetas automáticas**: si un renglón empieza con `- `, `• ` o `1. `, Intro sigue la lista (con el número que sigue).
  Intro en una viñeta vacía la termina.
- **Deslizar desde el borde izquierdo** de la nota para volver a la lista (en la app instalada).
- El editor tiene menos botones: **Aa, foto, casillas y ⋯**. El ⋯ abre el mismo menú que en la lista
  (fijar, cambiar categoría, archivar, recordatorio, compartir, eliminar).
- **Tarjetas nuevas**: título, dos renglones del texto (o lo que falta comprar en las listas), y abajo la categoría,
  la hora y el avance de la lista. Los títulos de grupo (HOY, AYER…) son más discretos.
- Arriba dice cuántas notas tenés ("5 notas · guardadas en tu iPhone") y la barra de abajo ya no tapa las notas con texto.

**Etapa 8 — Casillas, papelera, copia y recordatorios**

- Botón **☑** arriba en el editor: **toda la nota se convierte en casillas** (cada renglón es una).
  Tocándolo de nuevo vuelve a quedar escrita. Lo tachado baja al final y se recuerda aunque cambies de modo.
  - Intro agrega otra casilla, borrar en una casilla vacía la quita, pegar varios renglones crea varias.
  - Si los renglones tienen precios (`$12.000`, `8 mil pesos`), abajo aparece el **Total** y lo que **Falta**.
  - En la lista se ve "3 de 7 hechas" con una barrita.
  - Dictando *"lista de compras: pan, leche y huevos"* se crea una nota en casillas con ese título.
- **Papelera**: lo que borrás queda 30 días (⋯ → Papelera). Desde ahí se recupera o se borra para siempre.
- **Aviso de copia de seguridad**: si nunca hiciste una o pasaron más de 14 días, aparece un cartel para hacerla en un toque.
- **Recordarme… (Calendario)** en el ⋯ de cada nota: crea un evento con alarma para el Calendario del iPhone.
  Si en el iPhone no aparece el Calendario, el botón "Abrir en Safari" usa `recordatorio.html`.

**Etapa 7 — Título de cada nota**

- Cada nota tiene un campo **Título** arriba (en negrita) y debajo el texto de la nota.
- Al crear una nota el cursor arranca en el título; con **Intro** pasás al texto.
- En la lista se ve el título y debajo el comienzo del texto. El buscador también busca en los títulos.
- Las notas viejas sin título se siguen viendo igual (la primera línea hace de título) y no se modifican.
- El título viaja en la copia de seguridad y al compartir.

**Etapa 6 — Fotos en las notas**

- En el editor, el botón 📷 te deja **sacar una foto** en el momento o **elegir de la galería** (varias a la vez).
- Las fotos van **debajo del texto**, en cuadrícula. La ✕ quita una foto (pide confirmación).
- Tocando una foto se ve **en grande**: deslizás para pasar a la siguiente, agrandás con dos dedos o doble toque,
  y podés **Compartir / Guardar** (por ejemplo a Fotos o WhatsApp) o **Eliminar**.
- En la lista, la primera foto aparece en la tarjeta con un numerito si hay varias.
- Se guardan en **calidad intermedia** (lado mayor 1600 px), unos 200–450 KB cada una en vez de 3–5 MB,
  solo en el iPhone y aparte de las notas para que la lista siga rápida.
- **La copia de seguridad incluye las fotos** (el archivo pesa más) y al importarla vuelven con su nota.
- Compartir una nota manda el texto y sus fotos juntos.

**Etapa 5 — Diseño nuevo**

- Tema oscuro con detalles en amarillo y una onda de luz de fondo.
- Encabezado con logo, título y subtítulo, y tres botones redondos: **buscar** 🔍, **ordenar** (última modificación,
  fecha de creación o A–Z) y **más opciones** ⋯.
- Categorías como chips con **ícono** y cantidad de notas. Cada categoría puede elegir su ícono (si no, se adivina por el nombre).
- Cada nota es una tarjeta con línea de color de su categoría, etiqueta, 📌 si está fijada y un botón **⋯**
  (fijar, cambiar categoría, archivar, compartir, eliminar).
- Abajo: micrófono, contador de notas, botón amarillo para escribir y tres pestañas:
  **Notas**, **Favoritas** (las fijadas) y **Archivadas** (notas guardadas aparte).

**Etapa 4 — Escribir más cómodo**

- El **✓ de la barra del teclado** del iPhone **guarda la nota y te lleva a la lista** (también el botón *OK*).
  Te avisa "Nota guardada en «Negocio»". Si el teclado se baja porque tocaste otro botón (fijar, compartir, Aa…), no sale.
- En la **Nota rápida**, el ✓ del teclado pasa directo a *Revisar*.
- Botón **Aa** en el editor para ajustar la letra: **tamaño** (7 niveles; de entrada 26 px, bien grande), **tipo** (Normal, Clásica, Redonda, Máquina),
  **grosor** (Fina, Normal, Gruesa) y **espacio entre líneas**. Se aplica a todas las notas y se recuerda.
  No pone títulos ni subtítulos automáticos.

**Etapa 3 — Dictado inteligente**

Después de dictar y tocar *Listo*, se abre la pantalla **Revisar**, donde ves cómo se va a guardar cada nota:

| Si decís… | La app… |
| --- | --- |
| "En el **bufé** tengo que comprar luces" | Entiende *Buffet* aunque el dictado lo escriba mal (compara cómo **suena**). |
| "**Categoría negocio:** subir los precios" / "Nota para el buffet: …" / "…, categoría buffet" | Lo toma como **orden**: la guarda ahí y saca la orden del texto. |
| "**Importante:** …" / "…, **es urgente**" | La deja **fijada** arriba (y "no es urgente" no la fija). |
| "En el buffet comprar hielo **y en el negocio** pagar al proveedor" / "**Otra nota:** …" | La separa en **varias notas**, cada una con su categoría. Podés **unirlas** o **quitar** alguna. |
| "**Nueva categoría** gimnasio: pagar la cuota" / "En el gimnasio…" (si no existe) | Te ofrece **crear la categoría** ✨ (se crea recién al guardar). |

- Muestra hasta **3 sugerencias** con su nivel de seguridad: *muy seguro*, *bastante seguro*, *no muy seguro*.
- Te dice **por qué** eligió esa categoría ("dijiste «bufé», que suena como «Buffet»").
- **Aprende de vos**: si la cambiás, recuerda las palabras de esa nota y la próxima vez acierta.
- Podés **corregir el texto** antes de guardar; la sugerencia se actualiza sola.

La lógica está en `interprete.js` y funciona dentro del teléfono, sin internet ni servicios pagos.

**Etapa 2 — Categorías y nota rápida por voz**

- **Categorías con color** (vienen Negocio, Ideas, Proyectos y Personal; podés crear, renombrar o borrar).
  Se filtran tocando los chips de arriba de la lista.
- **Nota rápida por voz** (botón 🎤 abajo a la izquierda): dictás con el micrófono del teclado del iPhone,
  tocás *Listo* y la app **detecta la categoría** ("En el buffet tengo que comprar luces led" → *Buffet*)
  y te pregunta **"¿Guardar esta nota en Buffet?"** antes de guardarla. Te dice qué palabra reconoció
  y podés elegir otra categoría con un toque.
- **Palabras clave** por categoría (por ejemplo, para *Buffet*: cantina, kiosco) para que la reconozca aunque
  no digas el nombre.
- Cambiar la categoría de una nota desde el editor.
- Si creás una nota estando dentro de una categoría, queda en esa categoría.

> Si no ves el micrófono en el teclado: *Ajustes → General → Teclado → Activar Dictado*.

Más detalles de por qué se hizo así en [INVESTIGACION.md](INVESTIGACION.md).

**Etapa 1 — Lo básico**

- Crear, editar y eliminar notas (la primera línea es el título, como en Notas de Apple).
- Guardado automático mientras escribís.
- Buscador (no distingue mayúsculas ni acentos) con resaltado.
- Fijar notas arriba de todo.
- Deslizar una nota hacia la izquierda para **Fijar** o **Eliminar**, con opción de **Deshacer**.
- Notas agrupadas por fecha: Hoy, Ayer, Últimos 7 días, etc.
- Compartir una nota (WhatsApp, Mail, Mensajes…).
- Copia de seguridad: exportar / importar todas las notas en un archivo `.json`.
- Modo oscuro automático.
- Funciona sin conexión.

## Privacidad

Las notas se guardan **solo en tu iPhone** (en el almacenamiento de la app).
No se suben a ningún servidor, ni siquiera a GitHub: el repositorio solo tiene el código.

> Importante: si borrás la app de la pantalla de inicio, se borran sus notas.
> Usá **⋯ → Exportar copia de seguridad** de vez en cuando y guardá el archivo en Archivos / iCloud Drive.

## Cómo publicarla gratis

La app necesita estar en una dirección `https://` para poder instalarla.
La forma más simple y gratuita es **GitHub Pages**:

1. GitHub Pages es gratis en repositorios **públicos**. Si el repo es privado, cambialo a público en
   *Settings → General → Danger Zone → Change visibility*.
   (Tus notas no están en el repo, así que no se expone nada personal.)
2. Andá a *Settings → Pages*.
3. En **Source** elegí *Deploy from a branch*, rama `main`, carpeta `/ (root)` y tocá **Save**.
4. En uno o dos minutos la app queda en `https://<tu-usuario>.github.io/App-Notas/`.

Si preferís dejar el repo privado, podés usar **Cloudflare Pages** o **Netlify** (ambos con plan gratis):
conectás el repo, sin comando de compilación y con la carpeta raíz como salida.

## Cómo instalarla en el iPhone

1. Abrí la dirección de la app en **Safari** (tiene que ser Safari).
2. Tocá el botón **Compartir** (el cuadrado con la flecha hacia arriba).
3. Elegí **Agregar a pantalla de inicio** → **Agregar**.
4. Listo: abrila desde el ícono "Notas" de tu pantalla de inicio.

## Actualizaciones

Cuando se publiquen cambios, la app los descarga sola la próxima vez que la abras con internet
(y se aplican al abrirla una vez más). Tus notas no se tocan.

## Estructura del proyecto

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Estructura de las pantallas |
| `styles.css` | Diseño (estilo iOS, claro/oscuro) |
| `app.js` | Lógica: notas, búsqueda, guardado, copias de seguridad |
| `interprete.js` | Entiende lo que dictás: categorías, órdenes, importancia, varias notas |
| `sw.js` | Service worker: permite usarla sin internet |
| `manifest.webmanifest` | Nombre, ícono y modo pantalla completa |
| `icons/` | Íconos de la app |

Para probarla en la computadora: `python3 -m http.server` dentro de la carpeta y abrir `http://localhost:8000`.

---

# Fortines: Duelo de Torres (juego)

En la carpeta `juego/` hay un juego de cartas y torres en tiempo real, para jugar en el celular contra la computadora
o **contra un amigo, cada uno desde su celular**.
Se publica junto con las notas: queda en `https://<tu-usuario>.github.io/App-Notas/juego/`
y se instala igual (Safari → Compartir → Agregar a pantalla de inicio). Funciona sin internet.

## Cómo se juega

- Cada jugador tiene **3 torres**: 2 laterales y la del rey en el medio.
- Arrastrá una carta a tu lado de la arena (o tocá la carta y después el lugar). Cada carta cuesta **elixir**,
  que se recarga solo hasta 10. En el último minuto se carga **el doble**; en la prórroga, **el triple**.
- Si tirás una torre lateral, podés soltar tropas también en esa parte del lado rival.
- Cada torre derribada es una **corona**; la del rey vale la victoria directa (3 coronas).
- A los 3 minutos gana quien tenga más coronas. Si hay empate, sigue **1 minuto de muerte súbita**:
  la primera torre que caiga define. Si nadie tira nada, se comparan las torres más golpeadas de cada uno:
  gana quien tenga la suya con más vida.
- La torre del rey arranca dormida: se despierta si la golpeás o si cae una de sus laterales.

## Jugar con un amigo (online)

1. Uno toca **Jugar con un amigo → Crear sala**. Aparece un código (por ejemplo `PUMA-482`).
2. Toca **Mandar invitación** y se la pasa por WhatsApp. El amigo abre el link y entra directo
   (o toca **Tengo un código** y lo escribe).
3. Juegan en vivo. Cada uno ve su lado abajo, de azul. Hay mensajes rápidos con el botón 💬.
4. Al terminar se puede pedir **revancha**.

- Las amistosas no dan ni quitan trofeos, y para que sea parejo todas las cartas juegan a nivel 3.
- Si alguien se desconecta en plena batalla, gana el que quedó. El botón de pausa permite rendirse.
- Es **gratis y sin servidor propio**: los celulares se conectan directo entre sí (WebRTC).
  Para encontrarse usan el servidor público y gratuito de [PeerJS](https://peerjs.com),
  que también da un "relevo" por si la red del celular no deja la conexión directa.
- Los dos tienen que tener internet y estar conectados al mismo tiempo. Con wifi anda mejor.
- El que crea la sala hace de "árbitro": su celular corre la batalla y le manda al otro lo que pasa.

## Progreso

- Ganando sumás **trofeos** y subís de arena: *Pampa Verde* (0), *Quebrada Roja* (150) y *Glaciar Austral* (400).
  Cada arena desbloquea cartas nuevas.
- Las victorias dan **cofres** (madera, plata y oro) con oro y cartas. Se abre uno a la vez.
- Con cartas repetidas y oro **mejorás** cada carta (hasta nivel 9, +10 % de vida y daño por nivel).
- En **Cartas** armás tu mazo de 8: **mantené apretada una carta y arrastrala** a un lugar del mazo
  (o entre lugares del mazo para ordenarlo). Tocándola ves todas sus estadísticas.
- En la pantalla principal suena una canción propia, estilo chacarera. Se apaga desde ⚙️ Ajustes → Música.
- El progreso se guarda en el celular. Se puede borrar desde ⚙️ Ajustes.

## Cartas

| Carta | Elixir | Qué hace |
| --- | --- | --- |
| Escudero | 3 | Caballero resistente, pega cuerpo a cuerpo |
| Honderos | 3 | Dos tiradores a distancia, pegan a tierra y aire |
| Ratas | 2 | Tres ratas rápidas y frágiles |
| Gauchos | 5 | Tres gauchos con facón, mucho daño |
| Torreta | 3 | Cañón fijo que defiende y distrae |
| Abejas | 3 | Enjambre volador de seis |
| Chispas | 3 | Hechizo de rayos en área, tres pulsos |
| Meteorito | 4 | Hechizo de mucho daño en área, empuja |
| Carpincho | 4 | Cruza el río nadando y va directo a las torres (Quebrada Roja) |
| Búho | 4 | Volador que tira fuego en área (Quebrada Roja) |
| Hechicera | 5 | Ataque de hielo que ralentiza (Glaciar Austral) |
| Mole | 6 | Tanque gigante que solo ataca edificios; al morir explota (Glaciar Austral) |
| Pomberitos | 1 | Tres duendecitos baratos para distraer |
| Fardo | 2 | Hechizo: un fardo de pasto que rueda y aplasta a las tropas de tierra |
| Tatú | 3 | Tira petardos en área desde lejos |
| Cóndor | 3 | Volador resistente que pega a tierra y aire |
| Yaguareté | 4 | Felino de mucho daño por golpe (Quebrada Roja) |
| Granadero | 5 | Jinete que, después de galopar un trecho, pega el doble (Quebrada Roja) |
| Hormiguero | 5 | Edificio que saca dos hormigas cada 4 segundos (Quebrada Roja) |
| Relámpago | 2 | Hechizo rápido en área que aturde medio segundo (Quebrada Roja) |
| Catapulta | 4 | Edificio de muy largo alcance; no le pega a lo que tiene muy cerca (Glaciar Austral) |
| Globo | 5 | Volador que tira bombas solo a edificios; al caer explota (Glaciar Austral) |
| Mate | 2 | Hechizo: tus tropas en el área van 40 % más rápido por 6 s (Glaciar Austral) |
| Helada | 4 | Hechizo: congela todo en el área por 3 s (Glaciar Austral) |

## Estructura

| Archivo | Para qué sirve |
| --- | --- |
| `juego/index.html`, `juego/estilos.css` | Pantallas y diseño |
| `juego/js/motor.js` | Reglas de la batalla: elixir, tiempo, torres, tropas, hechizos |
| `juego/js/ia.js` | El rival (defiende, contraataca, usa hechizos) |
| `juego/js/cartas.js`, `juego/js/config.js` | Estadísticas de cartas y torres |
| `juego/js/render.js`, `dibujo.js`, `arena.js`, `efectos.js` | Dibujos, arena y efectos |
| `juego/js/app.js`, `ventanaapp.js`, `juego/sw.js` | Instalarlo como app, pasar la cuenta, guardarlo en el celular y actualizarse |
| `android/` | La app de Android: abre el juego sin navegador. Se arma con `android/armar.sh` y queda en `juego/app/fortines.apk` |
| `juego/js/audio.js` | Sonidos y música (generados por código, sin archivos) |
| `juego/js/perfil.js`, `juego/js/main.js` | Progreso, cofres, menús y controles |
| `juego/js/red.js`, `juego/js/online.js` | Partidas con amigos: salas, conexión y sincronización |
| `juego/js/vendor/peerjs.min.js` | Biblioteca PeerJS (licencia MIT) para conectar los celulares |
| `juego/sw.js` | Permite jugar sin internet |

Todo lo visual está dibujado por código: no usa imágenes ni personajes de otros juegos.
La tipografía es [Lilita One](https://fonts.google.com/specimen/Lilita+One) (licencia SIL Open Font License).

Para probarlo en la computadora: `python3 -m http.server` en la carpeta del repo y abrir `http://localhost:8000/juego/`.
