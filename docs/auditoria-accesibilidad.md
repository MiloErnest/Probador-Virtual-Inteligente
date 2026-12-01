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
