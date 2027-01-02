# Rio Casting — sitio web

> Versiones anteriores (v1, v2, el wireframe de pedidos) se quitaron del sitio; siguen en el historial de git.

Landing en inglés para Rio Casting (casting de metales en Nueva York para clientes en todo el mundo). Es un sitio estático, sin build. Todas las rutas son relativas, así que funciona igual en GitHub Pages y en el dominio propio.

## Estructura

```
index.html                 Landing
assets/css/site.css        Estilos de la landing
assets/js/config.js        Datos del negocio y fuente de precios (lo único que se edita a mano)
assets/js/catalog.js       Librería de metales, kilates, colores y densidades (compartida)
assets/js/prices.js        Precios de referencia del día, con caché en el navegador (compartida)
assets/js/site.js          Interacciones de la landing
assets/brand/              Logo y símbolo en vector (fondo claro y oscuro)
assets/video/              Video del hero y su póster
assets/favicon.svg
portal/index.html          Portal de clientes (íconos y carga de scripts)
portal/portal.css          Estilos del portal y de los flujos (tablet primero)
portal/portal.js           Login, inicio, pedidos, cotizaciones y cuenta
portal/flow.js             Flujos de orden y cotización
```

Los videos fuente (pesados) viven fuera del repo, en `../_video-sources/`.

## Marca

- Logo recreado en vector desde el arte oficial (coincide ~98,5 % con la referencia): `assets/rio-logo.svg` (versión para fondo claro) y `assets/rio-logo-white.svg` (para fondo oscuro), con el nombre "RÍO CASTING INC." y "CREATION WITHOUT LIMITS"; el símbolo solo está en `assets/rio-mark.svg` / `assets/rio-mark-white.svg`. La barra del logo va en el naranja de la marca, `#FF6B0F`, en todas las versiones.
- Los textos del logo usan **Jost**, la alternativa abierta más cercana a la letra del logo (estilo Futura). Si el cliente tiene la fuente original o el logo en curvas, conviene reemplazar esos textos.
- Tipografía del sitio: **Jost** para titulares, etiquetas y marca; Geist para textos; Geist Mono para datos y precios.

## Ver en local

```bash
python3 -m http.server 4180
```

Abrir http://localhost:4180. Se necesita un servidor (no `file://`) para que carguen los precios en vivo.

## Editar datos del negocio

Todo está en `assets/js/config.js`: dirección, teléfono, email y el feed de precios.

- **Formulario:** por ahora no envía nada; al pulsar "Send request" muestra una nota con el teléfono y el email. El envío real queda para la siguiente entrega.
- **Precios en vivo (Kitco):** el Metal desk muestra las gráficas oficiales de 24 h de Kitco (oro, plata, platino, paladio), que Kitco ofrece gratis como imágenes en kitconet.com/price con la condición de enlazar a `www.kitco.com/connecting.html`. Kitco no ofrece los números como datos (no hay API pública); para eso haría falta una licencia de datos con Kitco. El sitio recarga las imágenes cada minuto.
- **Valores de referencia:** la tabla por kilate, el estimador y los precios de la biblioteca se calculan con `api.gold-api.com` (gratis, sin key, sin SLA), cada 60 s, y están rotulados como referencia. Si falla, se usan los últimos precios guardados en el navegador.

## Secciones

1. Hero: botón principal **Estimate your quote** (lleva al flujo de cotización del portal) y secundario **Today's metal prices**. Video del vertido sobre el molde de la R ("Rio casting header 3", 8 s: molde vacío → vertido → R llena), a la derecha del texto en escritorio y arriba en móvil, siempre con la R completa a la vista. Se recortaron las franjas negras laterales; sus bordes se funden con el fondo y, como cuenta una historia, se desvanece en el último segundo antes de volver a empezar. Se sirve en 1600 px (1,5 MB) o 960 px en móvil (0,5 MB), sin audio y con imagen de póster (la R llena) mientras carga. El hero queda fijo y el resto de la página sube encima como una cortina.
2. The Rio Standard (antes "Our principle"): texto grande y de peso, siempre visible (sin efecto de scroll, a pedido del cliente); al lado, la joya en línea SVG cambia de forma y de metal en un loop propio (sin etiquetas).
3. (Se eliminaron la franja de datos y la marquesina; esa info se repite más abajo.)
4. Our Advantage (antes "Capabilities"): 4 cards con íconos propios y hover (Metal Casting, CAD Design + 3D Printing, Laser Scanning & Engraving, Finishing). Cada card muestra un extracto y un enlace "See more" que abre la card completa (subtítulo, textos y "Our Capabilities") en un modal (`<dialog>`, se cierra con la X, Esc o tocando fuera).
5. Material library ("We can cast any precious & non-precious metal."): datos del Excel del cliente "Metals and Non Metals". 15 metales en dos grupos: Precious (Karat Gold, Fine Gold, Sterling Silver, Fine Silver, Palladium) y Non-precious (Silver Color, Brass, Bronze, Steel, White Metal, Aluminum, Copper, Cobalt, Thay Gold, Gunmetal). Cada ficha muestra "Fascinating facts", los kilates o la aleación, los colores y el precio spot cuando aplica. Thay Gold (con Y, es una creación del cliente) lleva la nomenclatura "CuZn (base) 1997". Los datos están en `METALS` dentro de `assets/js/catalog.js`.
6. Metal desk: gráficas en vivo de Kitco (en móvil se deslizan de lado), oro por kilate y una tarjeta de **Calculators** que abre cada calculadora en un modal: Casting weight (cera, resina o metal → metal, con su valor), Gold scrap value (valor de fundición del oro por peso y kilate), Karat alloying (cuánta aleación u oro fino agregar para bajar o subir el kilate) y Fahrenheit / Celsius (con puntos de fusión). Usan densidades aproximadas y los precios de referencia; los datos están en `MATS`, `KARAT_SCRAP`, `KARAT_ALLOY` y `MELTS` dentro de `assets/js/catalog.js`.
7. Cierre (Worldwide · Start a project): una sola sección con el globo animado de rutas desde NYC detrás, el texto de Worldwide, los datos de contacto y un formulario solo de contacto (nombre, empresa, email, teléfono y mensaje opcional). La sección "How it works" se eliminó.
8. Footer.

No incluye fotos de joyas, por decisión de producto. El hero usa el video propio del cliente; el resto de las imágenes son generativas (CSS, SVG y canvas), sin fotos de stock.

## Portal de clientes (prototipo)

El botón "Client login" del header lleva a `portal/`. Es un prototipo navegable con datos de ejemplo (no indexado, no envía ni guarda nada; las fotos y archivos que se suben se quedan en la pestaña del navegador).

- **Entrada:** primero pregunta si ya es cliente. *Already a member?* → usuario y contraseña (demo: `maria.torres` / `Demo2026`). *Not a member yet* → datos para pedir una cuenta a Río, o cotizar como invitado. El registro en línea queda para cuando el correo funcione en el dominio propio.
  En el panel azul corre un loop corto de fundición (`assets/video/pour-loop.mp4`, recortado de `_video-sources/src3.mp4`).
- **Siempre a mano:** *Back to website* y *Help* en todas las pantallas. Help es una lista fija de preguntas y respuestas (`portal/help.js`), sin chat ni IA.
- **Inicio:** dos accesos grandes, **Create an order** y **Estimate your quote**, y debajo los pedidos agrupados por estado (cada grupo abre Orders filtrado).
- **Orders:** filtro por estado; primero las que entraron primero y al final las entregadas. En el inicio, *Latest updates* abre cada orden. **Quotes** se titula *Purchase history*.
- **Flujo (orden y cotización comparten pasos):** From (Mold · Wax · CAD) → modelo → metal → pieza → cantidad → revisión → confirmación.
  - *Mold:* molde existente (buscador por nombre o número RC; la lista completa solo con "All my molds") o molde nuevo (nombre, foto o tomar foto, peso del modelo maestro opcional). Con un molde existente no se pregunta la pieza: metal → cantidad.
  - *Wax:* nombre, foto y peso de la cera. 
  - *CAD:* un paso más, **Service**: *Existing CAD* (sube su archivo STL, 3DM, OBJ o JCD, uno a la vez, arrastrándolo o desde el dispositivo, o lo escoge en *My files*, los que ya subió; hoy son ejemplos en `FILES`, `portal/flow.js`, con imágenes en `portal/samples/`) o *Request a CAD* (sube referencias y Río lo diseña), y qué necesita. Los pasos cambian según el servicio (`stepsOf()` en `portal/flow.js`):
    - *Casting:* archivo → metal → cantidad. Con *Request a CAD* también pregunta la pieza.
    - *Finish:* archivo → metal → pieza (talla) → cantidad.
    - *Wax:* solo impresión en cera: archivo → cantidad, sin metal. Con *Request a CAD* también pregunta la pieza.
    - En las dos pantallas de CAD, **Instructions** despliega los componentes del archivo (A, B, C…: nombre y descripción) cuando trae más de una pieza.
    - Sin peso ni metal (wax, o un CAD por diseñar) el precio sale "On quote".
  - *Metal:* sale de la Material library (mismos 15 metales). Kilate y color según el metal. Al lado, la calculadora de casting weight: peso de metal por pieza y su valor con el precio del día.
  - *Pieza:* Ring pide talla (US 3–13, medias tallas); el resto, una descripción.
  - *Cantidad:* por unidades o sets, con la foto de la pieza (o del set) y el valor de metal estimado al lado.
  - *Revisión:* cada ítem en una fila con el color de su metal, la imagen subida o el ícono de la pieza, y editar o quitar (quitar pide confirmación).
  - *Confirmación:* PO# (orden) o número de cotización; el pedido aparece en Orders y la cotización en Quotes. Botón para imprimir.
- **Cotizar sin cuenta:** el flujo de cotización es público. Para guardar o convertir en orden pide iniciar sesión y vuelve a la revisión.
- Los precios son de metal solamente (densidad × precio de referencia). Casting, mano de obra y acabado los confirma Río.

## Pasar al dominio propio

Cuando el dominio esté comprado y apuntado (no antes):

1. Agregar el archivo `CNAME` con el dominio y configurarlo en GitHub Pages → Custom domain, con HTTPS.
2. Agregar `<link rel="canonical">` y etiquetas Open Graph con la URL final, `robots.txt` y `sitemap.xml` (el portal sigue con `noindex`).
3. Correo: enviar las copias de pedidos y cotizaciones, el reseteo de contraseña y el formulario de contacto desde el dominio.
4. Cuentas reales: base de datos y autenticación con acceso por cliente (cada cliente ve solo sus filas). Hoy todo es de ejemplo y en memoria.
5. Revisar `assets/js/config.js` (contacto y fuente de precios) y subir las versiones `?v=` de CSS y JS.

## Por confirmar con el cliente

- Si el oro 100% reciclado y el white metal siguen vigentes.
- Material library: Platinum no está en el Excel del cliente y se quitó de la biblioteca (sigue en las gráficas de Kitco y en el estimador). Silver Color no tiene nomenclatura en el Excel.
- Las fotos reales del taller y del equipo, si se quieren agregar más adelante.

## Rendimiento

- **Hero (video):** H.264 sin audio, comprimido para web (1,5 MB escritorio / 0,5 MB móvil). Se pausa cuando el hero queda tapado o la pestaña está oculta. Con "reducir movimiento" o ahorro de datos se muestra solo el póster. El hero 3D anterior (WebGL) queda en el historial de git.
- **Globo y joya SVG:** 30 fps. La geometría se calcula una sola vez y solo se animan mientras están en pantalla.
- **Gama baja / ahorro de datos / "reducir movimiento":** las animaciones se muestran como imagen fija.
- **Scroll:** un único listener agrupado por frame. Se quitaron las animaciones CSS infinitas que repintaban y los `backdrop-filter` sobre el canvas.
- **Carga:** scripts con `defer`, fuentes recortadas a los pesos usados y versiones `?v=` en CSS/JS para invalidar caché al publicar.
