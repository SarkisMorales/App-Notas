# Importantes

Cámara y galería **solo para lo importante**: documentos, tickets, recetas médicas, papeles del auto…
Así no se pierden entre las miles de fotos del carrete del iPhone.

Es una web app instalable, igual que Notas: funciona **sin internet**, es gratis y todo queda **solo en tu iPhone**.
Dirección: `https://<tu-usuario>.github.io/App-Notas/galeria/`

## Cómo se usa

1. Tocás el **botón azul** y sacás la foto (o **Video** para grabar, o **Importar** para traer fotos que ya tenés).
2. Apenas terminás aparece **"¿A dónde la mandás?"**:
   - Elegís qué tan importante es: **Muy importante** 🔴, **Importante** 🟡 o **Normal** ⚪.
   - Si querés, escribís una nota ("vence el 12/3", "DNI de Juan").
   - **Tocás la categoría y listo**: queda guardada. El aviso tiene **Sacar otra** para seguir.
   - **Después**: queda en *Sin clasificar* (arriba de todo, en naranja) para ordenarla cuando puedas.
3. La foto **no se guarda en el carrete de Fotos**: queda solo en esta app.

## Qué tiene

- **Categorías** con color e ícono: Documentos, Tickets y facturas, Trabajo, Salud, Auto, Casa, Para recordar.
  Podés crear, renombrar, ordenar y borrar (⋯ → Categorías). Si borrás una, sus fotos pasan a *Sin clasificar*.
- Dentro de cada categoría las fotos van **separadas por importancia** (lo más importante arriba) y se pueden filtrar.
- En el inicio, la fila **Muy importantes** junta lo más importante de todas las categorías. Cada tarjeta
  muestra en rojo cuántas muy importantes tiene.
- **Visor** a pantalla completa: deslizás para pasar, agrandás con dos dedos o doble toque, y un toque oculta los botones.
  Desde ahí: cambiar categoría o importancia, escribir una nota, **Compartir** (WhatsApp, Mail, *Guardar imagen* en Fotos…) o eliminar.
- **Elegir varias** (botón *Elegir* o mantener apretada una foto): mover, cambiar importancia, compartir o eliminar.
- **Buscar** por nota, categoría, importancia, mes o fecha (ej. "dni", "marzo", "12/3").
- **Papelera**: lo que borrás queda 30 días y se puede recuperar.
- **Calidad de fotos** (⋯): *Alta* (recomendada, se leen bien los papeles), *Original* o *Ahorro de espacio*.

## Copia de seguridad (importante)

Si borrás la app de la pantalla de inicio, **se borran sus fotos**. Hacé una copia cada tanto:

- ⋯ → **Hacer copia de seguridad** → *Guardar en Archivos* (mejor en iCloud Drive).
- Es un `.zip` con **una carpeta por categoría**, que también podés abrir en Archivos sin la app.
- ⋯ → **Recuperar una copia** la vuelve a cargar (no duplica lo que ya tenés). También acepta un `.zip`
  cualquiera con fotos: entran a *Sin clasificar*.

## Instalarla

Abrí la dirección en **Safari** → **Compartir** → **Agregar a pantalla de inicio**. Aparece como **Importantes**
con su propio ícono, aparte de Notas. Si la primera vez Safari muestra Notas, recargá la página.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html` | Pantallas |
| `styles.css` | Diseño |
| `app.js` | Lógica: cámara, categorías, importancia, visor, papelera, copias |
| `zip.js` | Arma y lee los `.zip` de las copias (sin librerías) |
| `sw.js` | Para que funcione sin internet |
| `manifest.webmanifest`, `icons/` | Nombre e ícono |
