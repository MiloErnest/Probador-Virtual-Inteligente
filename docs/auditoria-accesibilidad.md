# Auditoría de accesibilidad (Ep14-Hu9) — 01/12/2026

## 1. Auditoría automática, pantalla por pantalla

Herramienta: **axe-core 4.14.0** (Deque, libre; la misma que usa por dentro la
auditoría de accesibilidad de Chrome), con las reglas de **WCAG 2.0, 2.1 y 2.2,
niveles A y AA**. Se carga en la página desde el servidor de desarrollo
(`/node_modules/axe-core/axe.min.js`) y se ejecuta `axe.run()` sobre cada
pantalla, con la cuenta de desarrollo y datos reales.

| Pantalla | Primera pasada | Corregido | Resultado final |
|---|---|---|---|
| Inicio | Contraste de los números de los pasos (2,0:1); el logotipo se anunciaba distinto de lo que se ve (2.5.3) | Números a 5,3:1; el logotipo se llama por su texto | Sin fallos |
| Telas | Lista de definiciones mal formada en las 26 fichas (`<dd>` sin `<dt>`) | Cada dato con su término | Sin fallos |
| Entrar, Crear cuenta, Verificar el correo | — | — | Sin fallos |
| Mi taller | — | — | Sin fallos |
| Una prenda (foto y boceto) | Zona de pulsación menor de 24 px en las acciones de cada prueba (2.5.8): 20 controles | Clase `accion`: 24 px de alto mínimo | Sin fallos |
| Una prenda, vista en tabla | — | — | Sin fallos |
| Bocetos, Probador, Perfil | — | — | Sin fallos |
| Menú de accesibilidad abierto | — | — | Sin fallos |

Antes de la auditoría ya se habían medido y corregido a mano los grises de
texto: `ink-40` daba 3,0:1 y la tinta al 40 % sobre negro 3,8:1 (el mínimo es
4,5:1); pasaron a `ink-60` (5,7:1) y al 60 % (7,3:1).

**Lo que una auditoría automática no ve**, comprobado a mano:

- El primer Tab llega a «Saltar al contenido», que se ve al recibir el foco, y
  con Enter el foco pasa al contenido.
- Al cambiar de pantalla el foco va al contenido nuevo; al abrir la aplicación,
  no.
- El menú del celular cerrado no se alcanza con Tab; abierto, Escape lo cierra
  y devuelve el foco al botón (a 375 px).
- El menú de accesibilidad se abre con Ctrl+U o su botón; Escape lo cierra y
  devuelve el foco; cada opción se aplica y se recuerda; a 375 px cabe y no
  tapa nada. Con «Invertido», las fotos de las telas conservan su color.
- Los avisos al lector: al lanzar una prueba de tela, la región `aria-live`
  dijo «La prueba con Tela lisa verde hierba: en marcha.» y, al terminar,
  «…: lista.». (La prueba de comprobación se borró después.)
- A 200 % de zoom (una ventana de 640 px): ninguna de las ocho pantallas con
  y sin sesión se desborda a lo ancho; solo se desplaza, dentro de su fila, el
  carrusel de telas de Inicio, a propósito.
- Los errores de Entrar y Crear cuenta quedan ligados a cada campo
  (`aria-invalid` y `aria-describedby`): al volver a un campo, el lector dice
  el error.
- Los textos alternativos dicen qué es cada imagen: «Vestido con Estampado
  floral acuarela: tela estampada, color dominante crudo con flores rosa y
  salvia».

## 2. Recorrido con NVDA (lo hace una persona)

Pendiente. NVDA es gratuito (nvaccess.org). Con él encendido (Ctrl+Alt+N) y
**sin mirar la pantalla** —se puede bajar el brillo del todo—, en la demo
(`https://dmilo21-trama.hf.space`), con la cuenta de demostración:

| # | Paso | Qué tiene que decir NVDA | ¿Lo dijo? / Nota |
|---|---|---|---|
| 1 | Abrir la dirección; Tab | «Saltar al contenido, enlace» | |
| 2 | Enter; recorrer con Tab hasta «Entrar» | El título «Inicio · Probador Virtual» y cada enlace | |
| 3 | Entrar con la cuenta | Los campos «Correo electrónico» y «Contraseña» por su nombre | |
| 4 | Ir a Mi taller → Camiseta blanca | El título de la pantalla y el nombre de la prenda | |
| 5 | Elegir una tela con Tab y Enter | La tela descrita: dibujo, color, composición | |
| 6 | Esperar sin tocar nada | «La prueba con …: en marcha» y «…: lista» | |
| 7 | Comparar → «Ver como tabla» | La tabla con sus columnas y cada tela como fila | |
| 8 | Ctrl+U; activar «Agrandar texto» | «Menú de accesibilidad», y el botón «activado» | |

Cada fallo encontrado se corrige o se escribe aquí como limitación.

## 3. Avisos de Ep14-Hu3 con NVDA — 05/12/2026

**NVDA 2026.3.2** (NV Access, descarga oficial con su huella SHA-1 y su firma
comprobadas), en copia portable, con el registro de voz encendido
(`--log-level=12`): cada frase que dice queda escrita con «Speaking». Servidor
local, cuenta del usuario, sesión abierta por él. Lo que dijo NVDA, copiado
del registro:

| Pantalla | Acción | Lo que dijo NVDA |
|---|---|---|
| Comparación (`/taller/7`) | Probar «Denim 12 oz índigo» en la camiseta 2 | «La prueba con Denim 12 oz índigo: en marcha.» y, al terminar, «La prueba con Denim 12 oz índigo: lista.» |
| Bocetos (`/bocetos`) | Subir el boceto «Falda NVDA» | «La prenda del boceto Falda NVDA: en marcha.» y «La prenda del boceto Falda NVDA: no se ha podido. Convertir un boceto en prenda necesita el motor de IA, y no está activado. […]» |
| Probador (`/probador`) | Probarme la camiseta 2 con Denim | «La prueba en tu foto: en marcha.» y «La prueba en tu foto: no se ha podido. El probador no está activado. […]» |

Bocetos y probador se probaron en una segunda copia del servidor con la IA
apagada (`backend-sin-ia` y `frontend-sin-ia` de `.claude/launch.json`, en
los puertos 8001 y 5174): en local la IA de bocetos está activada y cada
boceto se cobra. Por eso lo que se oye ahí es el FALLO, anunciado con su
motivo. El aviso de «lista» del probador se comprobó con una prueba real
(FASHN, cuota gratuita): la página escribió «La prueba en tu foto: lista.» en
su región `aria-live`, pero NVDA no lo leyó porque en ese momento el foco
estaba en otra ventana. NVDA, como cualquier lector de pantalla, solo lee los
avisos de la página que tiene el foco. Es lo esperado: quien usa NVDA está
en la página.

Una cosa que se oyó y no es un fallo de los avisos: las fotos de persona del
probador son botones que NVDA lee todos igual, «Tu foto, botón». Se distinguen
por el orden, no por el nombre.

## 4. Auditoría de todas las pantallas, con el 3D — 07/12/2026

Misma herramienta (axe-core 4.14.0) y reglas de WCAG 2.0, 2.1 y 2.2 A y AA más
buenas prácticas, en el servidor de desarrollo sin IA (puerto 5174), con la
sesión del usuario abierta en el panel del navegador:

| Pantalla | Reglas que pasan | Fallos |
|---|---|---|
| Inicio `/` | 38 | 0 |
| Telas `/telas` | 47 | 0 |
| Visor 3D `/3d` y `/3d?prenda=vestido&tela=12` | 45 | 0 |
| Comparar en 3D `/3d/comparar` | 45 | 0 |
| Mi taller `/taller` | 40 | 0 |
| Una prenda `/taller/13` | 38 | 0 |
| Bocetos `/bocetos` | 40 | 0 |
| Probador `/probador` | 46 | 0 |
| Perfil `/perfil` | 35 | 0 |

Ningún error crítico, grave, moderado ni leve. Lo único «incompleto» es el
contraste sobre el lienzo del 3D, que axe no puede medir sobre WebGL.

**Un fallo que la herramienta no ve, corregido:** las dos pantallas del 3D se
anunciaban con el título «Probador Virtual · Probador Virtual», sin nombre
propio (Ep14-Hu2 pide un título por pantalla). Ahora son «Visor de telas en 3D»
y «Comparar telas en 3D» (`layouts/MainLayout.tsx`).

**Subir una prenda con el teclado:** el campo Nombre, Tab hasta «Subir» y
Enter subieron la prenda «Camiseta NVDA», que quedó lista (se borró después).
El archivo se eligió por programa: el diálogo de archivos del sistema queda
fuera del alcance del asistente.

**El recorrido con NVDA, limitación:** se arrancó NVDA 2026.3.2 con su registro
de voz, pero el panel del navegador donde está la sesión no recibe el foco del
sistema, y NVDA leyó la ventana de la aplicación de escritorio, no la página.
El recorrido entero —subir, probar, comparar— con el lector de pantalla tiene
que hacerlo una persona, con la plantilla de la sección 2. Lo que sí quedó
oído con NVDA son los avisos de la sección 3 (05/12): una prueba de tela en
marcha y lista en la pantalla de comparación.
