# Estado del proyecto

> Documento vivo. Se actualiza al cerrar cada etapa.

**Etapa actual:** prueba virtual de telas, bocetos convertidos en prenda con IA, y el probador sobre la foto de una persona.
**Última actualización:** 2026-12-07

---

## Qué pasó el 2026-12-07 (quinta parte): la demostración conserva sus datos (Ep12-Hu11)

- **Las cuentas, gratis:** Neon (proyecto `TRAMA`, AWS US East 1, conexión
  directa) y el Storage Bucket privado `Dmilo21/trama-imagenes` montado en
  `/data`. Hugging Face lo aceptó sin suscripción: el riesgo del 402 no se dio.
  Secretos `DATABASE_URL` y `SECRET_KEY` puestos por el usuario.
- **Versión nueva en el Space** (commit del Space `f91d5b6`).
- **Comprobado con un reinicio** a las 23:10: la prenda 8 y su prueba 18 siguen
  con sus imágenes, y la sesión sigue abierta. El arranque dice «ya existía, se
  conserva con lo suyo». Detalle en `docs/sprint14/publicacion-persistente.md`.
- **Sin hacer:** entrar con Google en la demo (no tiene cliente OAuth propio) y
  medir la primera petición con Neon dormido.
- **Tablero: 154 de 154 en Done.** Documento: la versión que vale es la **v26**
  (489 páginas, en Talleres), con Ep12-Hu11 y sus tres capturas; la v25 tenía
  mal la nota de las dos capturas del navegador.

## Qué pasó el 2026-12-07 (cuarta parte): la encuesta con datos, la auditoría y el cierre del tablero

- **La encuesta tiene respuestas reales.** Se publicó el 05/12 en Google Forms
  una versión corta (15 preguntas; sin A2, B3, C3 ni la escala D2) y el 07/12
  llegaron 5 respuestas. CSV, conteo (`analizar.py`), gráficas y los tres
  documentos de Word (Ep1-Hu3 distribución, Ep1-Hu4 análisis, Ep1-Hu7
  propuesta) en `Trello-TRAMA\encuesta\`, fuera del repositorio. Resumen y
  veredicto por hipótesis en `docs/encuesta.md` §6-7: H1 en parte, H2 y H4
  descartadas (el freno es la dificultad de uso, no la copia), H3 confirmada en
  lo de la herramienta, H5 sin comprobar (la versión corta quitó D2). El
  piloto con 3 personas no quedó registrado.
- **Auditoría de todas las pantallas con el 3D** (Ep14-Hu9): axe-core 4.14.0
  sin fallos en las diez. Un fallo que axe no ve, corregido: las pantallas del
  3D no tenían título propio (`MainLayout.tsx`). El recorrido completo con
  NVDA queda como limitación: NVDA no lee el panel del navegador del
  asistente; lo tiene que hacer una persona (`docs/auditoria-accesibilidad.md` §4).
- **Tablero:** Ep1-Hu2, Hu3, Hu4 y Hu7, Ep13-Hu9, Hu11 y Hu15 y Ep14-Hu9 a
  Done, cada una con lo que no cumple escrito en su comentario. Ep12-Hu11 a
  In Progress, y más tarde a Done (quinta parte).
- **El documento se cierra con el Sprint 14** (Ep13-Hu8, `parche_v23.py`): el
  JSON del tablero pasa al corte del 07/12 (32 aceptadas en el Sprint 14, con
  su nota) y el generador gana el Sprint 14 y su captura del tablero.
  La versión que vale es la **v24** (485 páginas, en Talleres): la v23 aún
  decía que diez historias ya terminadas «permanecen en el Product Backlog»,
  y dejaba una página casi vacía antes de la Tabla 15.

## Qué pasó el 2026-12-07 (tercera parte): encuadre para las prendas de abajo, Google y el teléfono

- **Las prendas de abajo se encuadran de la cintura a los pies** (Ep11-Hu16,
  `vestir.py::_encuadre_por_categoria`, `SOBRE_LA_CINTURA = 0.15`). Hasta hoy
  iban con el cuerpo entero porque no había ninguna prenda de abajo con la que
  medirlo; el usuario subió un pantalón floral (prueba 42). Medido con la
  misma foto y la misma semilla, una sola llamada a FASHN (37,9 s): sin la
  cabeza pone el pantalón igual de bien, y lo ve con 302 px de ancho en vez de
  185 (598 de alto en vez de 368). En la cintura las dos fallan a su manera:
  con el cuerpo entero el modelo alargó la camisa; encuadrado, subió algo la
  cinturilla sobre su bajo. Medición y hoja en
  `Trello-TRAMA\diagnostico-probador\medicion_abajo.py` y `compuestas\abajo-2026-12-07\`.
- **Entrar con Google, de punta a punta** con un cliente OAuth real (ver más
  abajo, Ep5-Hu5). Las pruebas ya no leen el cliente del `.env`: el fixture
  `sin_gastar_dinero` vacía también `GOOGLE_*` (con las claves puestas,
  «sin configurar no hay botón» fallaba).
- **La página «Sin conexión» enseña su ícono** (`sw.js`, caché `probador-v2`):
  se guardaba y no se servía. Visto en un Android real (Ep3-Hu11), cuya app
  se había instalado el 14/11 desde un túnel temporal ya cerrado.

## Qué pasó el 2026-12-07 (segunda parte): un panel por pasos, y el 3D solo con prendas base

- **El panel del visor, por pasos** (`Controles.tsx`): 1 La prenda (tarjetas
  con su dibujo), 2 La tela (muestras; al comparar, se elige si se cambia la
  Tela 1 o la 2), 3 La talla, 4 Medir. La vista se mueve con botones de
  símbolo y el viento va en píldoras. En el celular el visor va primero. Lo
  técnico, plegado en «Qué estás viendo».
- **Las prendas del taller salen del 3D** (decisión del usuario): se llegó a
  verlas «tal como son» (`relieve.ts`, commit `6bdd88a`), pero ninguna
  historia lo pide —la nota de Ep8-Hu9 lo deja fuera— y no se crean más
  historias. Quedan las tres prendas base; «Mis telas» sigue. La página de
  pruebas vuelve a abrir la comparación con `?telas=` sobre la prenda base de
  su forma. Las prendas del usuario NO se borraron: siguen en su taller.
- Verificado: ESLint, Prettier, TypeScript, la compilación, y en el navegador
  con la sesión del usuario: el panel, la comparación y el enlace desde las
  pruebas de su vestido (palmeras y floral).

---

## Qué pasó el 2026-12-07: el 3D se asienta, mangas de verdad y el taller

- **La tela ya no se queda «pausada»**: era el sesgo del orden de
  Gauss-Seidel; dos pasadas (ida y vuelta) por subpaso, y todo se asienta
  en 2–6 s. «Soltar» ya no reconstruye la prenda y reanuda si estaba en pausa.
- **La camiseta se corta en piezas planas** (delantero y espalda en T,
  `piezas.ts`), cosidas por hombros, costados y bajo la manga: las mangas
  caen junto al costado o se abren según la tela.
- **Viento con dirección**: de frente, izquierda, derecha, atrás o remolino.
- **Prendas y bocetos del taller en 3D** (retirado ese mismo día, ver arriba);
  y «Mis telas» en la lista de telas, que sigue.
- Subido (6130fef).

---

## Qué pasó el 2026-12-06: el visor 3D, con física

- **El 3D de Astra (Ep8-Hu9 a Hu12) integrado** (commit `db7c849`): visor de
  camiseta, falda y vestido, comparación de dos telas, ancho del mosaico en la
  ficha (`tile_width_cm`, migración `c71dd64310ab`) y ensayo de caída
  (`GET /api/fabrics/{id}/drape`). Antes de integrarlo se marcó el estado con
  la etiqueta local `antes-de-astra-3d`.
- **La tela cae con física y el maniquí es de modista** (`frontend/src/tresd/`,
  `maniqui.ts` y `tela.ts` nuevos). La masa sale del gramaje de la ficha, y la
  rigidez de la longitud de flexión de referencia de cada material, calibrada
  con el voladizo de Peirce. En la falda, la seda forma 10 pliegues y el denim
  5. Controles: soltar otra vez, viento y pausa, accesibles. El backend no cambia.
- Sin colisión de la tela consigo misma; el ensayo de caída sigue siendo el
  del backend. Detalle, medidas y capturas en `docs/sprint14/informe-3d.md`.
- Falta: verlo en un teléfono de verdad (el coste por cuadro está medido en
  Node, no en un móvil) y subir los dos commits (`git push`).

---

## Qué pasó el 2026-12-05: Sprint 14, historias sin el 3D

Detalle y evidencia de cada una en `docs/sprint14/evidencias.md`.

- **Ep12-Hu11** — la demostración puede conservar sus datos: base en Neon
  (`DATABASE_URL`) e imágenes en un volumen en `/data`; la siembra conserva la
  cuenta. Las cuentas se crearon y se comprobó el 07/12 (quinta parte).
  `docs/sprint14/publicacion-persistente.md`.
- **Ep6-Hu12** — cinco mosaicos con la trama exagerada, atenuados sin IA
  (`scripts/suavizar_trama.py`).
- **Ep10-Hu7** — bocetos medidos con más tipos: dos planos técnicos y uno a
  color (parecido 0,923, conserva su violeta).
- **Ep11-Hu7** — decisión de cuota del probador (`docs/sprint14/cuota-probador.md`).
- **Ep11-Hu27** — la prueba dice qué modelo la vistió.
- **Ep14-Hu9** — auditoría axe de las pantallas públicas; dos títulos fuera de orden corregidos.
- **Corrección de Ep6-Hu7** — una tela LISA fotografiada salía «como un
  cuadrado gris» (lo vio el usuario con un jean, en la demo, desde el celular):
  solo se tomaba su color. Ahora lleva el grano de la ventana más plana de la
  foto (`tela_propia._lisa`); con pliegues en toda la foto, solo el color y un
  aviso. El jean de la demo hay que volver a subirlo tras publicar.
- **Prenda sobre un fondo con dibujo** — una camiseta fotografiada sobre una
  colcha salía con la colcha entera como «prenda» (cobertura 0,97) y el denim
  estampado encima. Ahora se detecta el fondo con dibujo y se recorta con
  GrabCut sembrado desde el centro y con el color de la prenda (0,59, estable).

---

## Qué pasó el 2026-12-01 y 02: accesibilidad, el celular y los pedidos

Se dejó la captura del Sprint 13 para más tarde y se siguió construyendo, por
las historias más sencillas. El 3D (Ep8-Hu9 a Hu12) se queda en To Do: lo
decidió el usuario.

- **Accesibilidad (Ep14).** Teclado, foco, «Saltar al contenido», un título por
  pantalla, contraste (nunca `ink-40`), avisos `aria-live`, telas descritas con
  palabras, la comparación en tabla, y el menú de accesibilidad propio (Ctrl+U).
  Auditado con axe-core en todas las pantallas: sin fallos A/AA
  (`docs/auditoria-accesibilidad.md`). Falta el recorrido con NVDA, que hace el
  usuario.
- **El celular.** Hacer la foto con la cámara (`BotonCamara`), compartir una
  prueba con el menú del teléfono (`BotonCompartir`, Web Share con archivo) y
  deslizar entre telas (carrusel con scroll-snap). Falta probarlo en un
  teléfono de verdad.
- **Pedir la tela que ha convencido (Ep9-Hu5).** Bajo cada prueba terminada,
  «Pedir esta tela» abre los metros y una nota; el pedido queda en la tabla
  `fabric_orders` con la referencia y el nombre de la tela COPIADOS y la prueba
  de la que sale. Si después se borra la prueba o la tela, el enlace queda vacío
  pero el pedido sigue diciendo qué se pidió. En el Perfil, «Mis pedidos de
  tela». No hay pasarela de pago ni envío a la tienda: queda registrado. Solo
  de pruebas propias (una ajena da 404) y borrar la cuenta borra los pedidos.
  Migración `b968645c0370`; `tests/test_pedidos.py`. NO se vio en el navegador
  con sesión: hay que mirarlo entrando con la cuenta.

- **Solo la tienda da de alta telas del catálogo (Ep12-Hu3).** Columna
  `users.is_admin` (migración `846dca3a97cd`) y `get_current_admin` en las
  rutas de alta, edición y subida de imágenes del catálogo: un cliente recibe
  403. Se nombra con `python -m scripts.administrador correo`; registrarse
  pidiendo `is_admin` no lo da. Cerrada así la limitación #11.
- **Enderezar la foto de un boceto en papel (Ep10-Hu8).** `app/textil/enderezar.py`:
  encuentra la hoja (por brillo y por bordes), la endereza con una homografía
  y deja el papel blanco dividiendo por su brillo, estimado por bloques; los
  bloques con el color de la tinta y no del papel se rellenan desde los
  vecinos, para que un relleno de rotulador no se borre como si fuera sombra.
  Medido con los dos bocetos del usuario puestos en tres fotos simuladas
  (madera, mesa clara, sin sombra): esquinas a menos del 0,3 % del lado y el
  papel a 255 también bajo la sombra. Se descartó, midiéndolo, distinguir el
  sombreado a lápiz por su vecindario: oscurecía poco los trazos (146 → 140) y
  dejaba gris el papel junto a la sombra. En Bocetos se ven la foto y la hoja
  enderezada lado a lado, y se elige cuál se sube ANTES de generar.
- **Linter, formateador e integración continua (Ep2-Hu5).** ruff (backend,
  `ruff.toml`) y ESLint + Prettier (frontend), versiones exactas; todo el
  código formateado una vez. `.github/workflows/pruebas.yml` ejecuta en cada
  subida a `main` lo mismo que en local: linter, formato, pytest y la
  compilación del frontend. No se ha visto correr todavía: hace falta subir.
- **Acabados por tela, sin IA (Ep8-Hu8), 02/12/2026.** Una seda brilla en
  BLANCO y una lana no. Hasta ahora una tela «satinada» ganaba un 25 % más de
  su propio color en las crestas (un burdeos más claro, que se lee como otra
  tela). Ahora el brillo se suma en luz lineal, sin color, solo en las crestas
  de los pliegues (`retexturizar._especular`). CUÁNTO brilla sale de la ficha
  (`provider.brillo_de`: raso/satén 1, tafetán 0,7, seda 0,6, el resto 0) y
  DÓNDE, del mapa de relieve del mosaico ya tendido (`_relieve`): en el
  tafetán, en lo alto de cada hilo. Cuánto brilla NO se saca del mosaico, y
  está medido: su textura fina no separa materiales (tafetán de seda 0,15,
  denim 0,18, franela 0,09; los estampados suben por sus bordes). Una tela
  mate sale idéntica, bit a bit, a como salía. Visto en cinco prendas reales
  del taller; tres pruebas en `test_motor.py`.
- **Entrar con Google (Ep5-Hu5).** Flujo de redirección web de OpenID Connect
  (`app/services/google.py`, rutas `/api/auth/google`, `/start` y `/callback`),
  con la biblioteca estándar y PyJWT: sin dependencias nuevas. Direcciones
  comprobadas en el documento de descubrimiento de Google. El `state` va en la
  dirección y en una cookie y tienen que coincidir. Una cuenta nueva se crea
  verificada y SIN contraseña (`password_hash` admite vacío, migración
  `ac15b6ffbad3`); para borrarla se escribe el correo. Una cuenta que ya
  existía sin verificar PIERDE su contraseña al entrar con Google: la puso
  quien la registró sin demostrar que el buzón era suyo. Sin
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI` el botón
  no aparece. Visto en el navegador con un cliente falso: el botón, los avisos
  y la redirección a Google con sus parámetros. **El 07/12/2026, el viaje
  completo con un cliente de verdad** (el usuario lo creó en Google Cloud y
  puso las tres variables en `backend/.env`): Google aceptó cliente y
  dirección de vuelta, y la cuenta nueva quedó verificada, sin contraseña y
  sin correo de confirmación.
  `tests/test_google.py`, 16 pruebas.
- **Docker, por fin construido (Ep2-Hu6, limitación #20).** Las dos imágenes
  se construyeron a la primera, y `docker compose --profile full up -d` levanta
  base, backend y frontend: migró una base vacía hasta la última revisión,
  sembró las 12 telas, y por el puerto 3000 respondieron la salud, una ruta
  profunda de la aplicación, un 404 en JSON bajo `/api`, las imágenes de
  `/media`, el registro, la sesión con su cookie y la defensa contra CSRF.
  Lo que hubo que cambiar es lo mismo que en desarrollo el 14/11 —un solo
  origen—: Nginx reenvía `/api` y `/media` al backend, que ya no publica el
  8000, y `VITE_API_BASE_URL` y `PUBLIC_BASE_URL` van vacíos. El backend se
  fía de `X-Forwarded-For` (`FORWARDED_ALLOW_IPS`), así que el límite de
  intentos del login cuenta por el cliente de verdad y no por Nginx. Con el
  PostgreSQL del equipo ocupando el 5432: `$env:DB_PORT = "5433"`.
  Docker Desktop no arrancaba por dos sockets rotos de septiembre en
  `%LOCALAPPDATA%`; se apartaron renombrando sus carpetas (`*.roto-2026-12-02`).
- **Leffa, medido y descartado (Ep11-Hu26).** Con las mismas entradas que la
  prueba 32 de FASHN (el vestido de noche sobre la foto del espejo) y compuesto
  con el mismo código: el cuerpo sale con su drapeado cruzado —FASHN lo deja
  liso— y la tela conserva su textura, pero la falda es una columna estrecha
  con dos perneras y la cremallera del vaquero corto de la foto. Es la máscara
  que Leffa calcula sola, pegada al cuerpo, y su API no admite otra. 19,6 s,
  una llamada de la cuota gratuita. Ep11-Hu27 (elegir modelo según la prenda)
  no procede. `Trello-TRAMA\diagnostico-probador\medicion-leffa-2026-12-02.md`.
- **Manual de usuario con sus capturas (Ep13-Hu13).** `docs/manual-de-usuario.md`,
  una sección por pantalla, con teclado y lector de pantalla, y 13 capturas en
  `docs/manual/`. Se tomaron copiando el DOM ya pintado del navegador (con la
  sesión abierta) y fotografiándolo con Edge sin ventana: no sale nada más de
  la pantalla, el correo va sustituido y las fotos de personas, difuminadas.
  Como anexo del documento, en PDF: `Trello-TRAMA\documento\anexo_manual.py`
  (Anexo A, el manual; Anexo B, la revisión bibliográfica), copiados junto al
  documento en `Materias\Ingenieria de software\Talleres\`.
- **Revisión bibliográfica (Ep1-Hu5).** `docs/revision-bibliografica.md`: cinco
  soluciones comerciales (CLO, Browzwear, Style3D, Google, FASHN), la línea de
  VITON y CP-VTON a OOTDiffusion, IDM-VTON, CatVTON y Leffa, las métricas
  (SSIM, LPIPS, FID, KID), VTBench (2025) y la DOFA. Cada fuente comprobada en
  su publicación; una cuyos autores no se pudieron comprobar se quitó.
- **Investigación preliminar (Ep1-Hu1), 03/12/2026.** `docs/investigacion-preliminar.md`:
  cómo se elige hoy la tela (muestras, espera, prenda de prueba) con fuentes,
  lo que se ve y lo que no en una imagen, cinco hipótesis con la pregunta de
  la encuesta (Ep1-Hu2) que las comprueba y lo que las tumbaría, y qué ataca
  el proyecto y qué no. No afirma datos de la encuesta: no se ha hecho.
- **Wireframes (Ep3-Hu1), 03/12/2026.** `docs/wireframes.md` y `docs/wireframes/`:
  catálogo, taller, comparación y bocetos, en escritorio (1366 px) y en móvil
  (390 px), sacados de las pantallas reales con una hoja de estilo de
  wireframe (gris, imágenes como cajas). Se dice que son posteriores a la
  construcción. Anexos C y D del documento.
- **Compartir desde el celular (Ep9-Hu10)**: probada por el usuario en su
  teléfono el 03/12/2026; pasa a Done.

266 pruebas automáticas, todas en verde.

---

## Qué pasó el 2026-11-30: la demostración publicable (Ep12-Hu11, Ep12-Hu12)

El Sprint 13 es el último (captura el miércoles 2/12). Lo que hay que entregar
es un software que el profesor pueda usar sin instalar nada, y el usuario
eligió **publicarlo gratis en Hugging Face Spaces**: una dirección https fija y
una cuenta de demostración con trabajo ya hecho.

**Todo dentro, un puerto.** Se planteó primero como Space de Docker, y al
crearlo el usuario vio que **Docker es de pago** en Hugging Face. Se rehízo como
Space de **SDK Gradio que no usa Gradio**: `despliegue/huggingface/app.py`
arranca PostgreSQL (de `packages.txt`), migra, siembra y sirve la aplicación en
el 7860. Eso obligó a **subir FastAPI de 0.115.6 a 0.163.2** (y fijar Starlette
1.10.0, httpx 0.29.0 en dev): el Space instala `gradio==6.29.0` —la que fija
nuestro `gradio_client` 2.7.1— junto a nuestros requirements, y exige Starlette
1.x. Resuelto con `pip --dry-run` y comprobado con la suite entera. Queda un
aviso inocuo: `HTTP_422_UNPROCESSABLE_ENTITY` está obsoleto en Starlette 1.x
(16 usos en las rutas).

- **PostgreSQL dentro.** Se probó SQLite primero: las migraciones
  usan `now()` como valor por defecto y no corren (medido). Con el servidor
  dentro, Alembic sigue gobernando el esquema y la capa de datos no cambia.
- **El backend sirve también el frontend compilado** (`app/core/frontend.py`),
  solo si `FRONTEND_DIST_DIR` tiene valor: en local todo sigue igual. Los
  archivos de `dist/` tal cual; cualquier otra ruta, `index.html` (BrowserRouter);
  bajo `/api/`, un 404 en JSON; GET y HEAD. 8 pruebas en
  `tests/test_frontend_compilado.py` (210 en total).
- **`scripts/demo.py`**: `exportar` copia el catálogo de la base local —con los
  mosaicos fotográficos ya pagados— a `despliegue/catalogo/` (27 MB, fuera de
  git); `sembrar` lo da de alta y crea la cuenta de demostración: correo
  verificado, las 5 prendas de ejemplo, una tela propia (de la foto del floral
  de la tienda) y 11 pruebas resueltas, una elegida con su nota. Sin fotos de
  personas. La contraseña sale de `DEMO_PASSWORD`, nunca del código. Medido en
  un esquema aparte (`demo_local`): 11 s, y repetirlo rehace la cuenta sin
  duplicar nada.
- **El disco del plan gratuito se borra al reiniciar**: cada arranque migra y
  siembra de cero. Lo que suba el profesor no se conserva, y la guía
  (`docs/guia-de-la-demo.md`, Ep13-Hu12) lo dice.
- **`publicar-demo.ps1`** compila el frontend y arma `despliegue/_space` (sin
  `.env`, sin `backend/storage`, sin `.venv`, `node_modules` ni tests; lo
  comprueba) y con `-Subir -Space usuario/nombre` lo sube con `hf upload`.

**PUBLICADA (privada) en `https://dmilo21-trama.hf.space`**, Space
`Dmilo21/trama`, hardware ZeroGPU (CPU Basic sale desactivado en la cuenta).
Tres cosas que solo aparecieron allí, una por intento, y quedaron arregladas:

1. El Space instala también `gradio[oauth,mcp]`, `spaces` y `torch`; el extra
   `mcp` obligó a subir pydantic a 2.12.5.
2. En ZeroGPU la aplicación corre como **root** y `initdb` se niega: los
   procesos de PostgreSQL van con `runuser -u postgres`.
3. ZeroGPU apaga el Space si no hay una función con `@spaces.GPU` **y** no se
   le avisa del arranque. Ese aviso lo da `spaces` desde el arranque de
   Gradio, que aquí no se usa: `app.py` declara una función que nunca se llama
   y llama a `zerogpu_startup()` antes de uvicorn (leído en el código de
   spaces 0.52.1).

Comprobado en la dirección directa: `/api/health` (base arriba, producción),
la portada y `/telas/3` devuelven la página, `/api/no-existe` un 404 en JSON,
26 telas con sus mosaicos; el registro muestra la cuenta sembrada (5 prendas,
11 pruebas en 7 s). El usuario la hizo pública y entró.

**Los bocetos, funcionando** (pedido del usuario al verla: «no me parece que no
sirvan los bocetos; el profesor quería algo perfectamente funcional»). Eligió
activar la IA con tope e incluir sus dos bocetos ya generados:

- `AI_PROVIDER=openai` solo con el secreto `OPENAI_API_KEY` en el Space, tope de
  5 al día, y solo para cuentas verificadas. En la demo eso es solo la de
  demostración: el ajuste nuevo `MAIL_LINKS_IN_LOG=false` (`CorreoDescartado`)
  hace que, sin SMTP, el enlace de verificación no quede en el registro (con
  su prueba en `test_verificar_correo.py`; 211 en total).
- La cuenta trae el vestido de noche (parecido 0,88) y la chaqueta corta, con 3
  telas probadas cada uno. La chaqueta venía en una lámina de cuatro vistas y
  daba 0,36, con el aviso de «no se parece»; recortada a la vista que se
  generó, 0,85. Se exportan con `scripts.demo exportar` (`despliegue/catalogo/bocetos/`).

**Probado en local, sin subir**: `app.py` desde `despliegue/_space`, contra el
esquema `demo_local` vaciado (configuración `demo-local`): aplica las
migraciones desde cero, importa las 26 telas desde la estructura del Space y
sirve la página; `HEAD /` da 200. Esa prueba encontró que la siembra buscaba el
catálogo en la ruta del repositorio y no en la del Space (arreglado: `app.py`
le pasa las rutas). Lo que solo se puede ver en el Space: que `packages.txt`
instale PostgreSQL y que `initdb` corra como el usuario del Space. Docker
Desktop no arranca en este equipo (WSL sin distribuciones), así que no hubo
ensayo en Linux.

---

> **25/11/2026.** Documento v8 con el Sprint 11 (fuera del repositorio, en
> `Trello-TRAMA`). En la app, solo un cambio: el probador acepta
> `?parte=top|bottom|full` (la parte del cuerpo de entrada, en vez de la que
> propone la forma; solo la primera vez) y tiene anclas `#autorizacion`,
> `#parte-del-cuerpo` y `#tus-pruebas` (con `useAncla`, como el catálogo y la
> comparación). Sirvió para las capturas de evidencia y deja enlazar directo a
> esas secciones. El Sprint 12 está en el tablero, sin estimar.

---

## Qué pasó el 2026-11-20: Sprint 11, veinte historias y el probador revisado

El usuario pidió 20 historias nuevas para el sprint, con su Planning Poker y
los comentarios de cada integrante, y «mejorar el probador» porque, aunque
está bien, quedan errores («con vestidos largos y camisetas hay pocos, y con
prendas extrañas»). El profesor ofreció llevarlo a trabajo de grado.

**Cómo se buscaron los errores: sin gastar cuota.** Se revisaron las siete
pruebas guardadas con su salida cruda (25, 30 a 34 y 36; las del 13/11 no se
habían mirado). Lo que salió, medido:

- **Prueba 31** (vestido floral sobre camiseta blanca): el modelo dejó la
  manga de la camiseta en el hombro y el analizador la llamó «vestido» o
  «brazo»; entraba en el resultado. Es la limitación #50, vista por fin.
- **Pruebas 33, 34 y 36** (camiseta ajustada sobre una ancha): junto a la
  manga, trozos del fondo que el modelo reinventa (sillas, una mesa) pasaban
  al resultado como una púa oscura, porque el relleno exigía que se
  parecieran al fondo de alrededor.
- **Las siete** llevaban el aviso «el modelo había cambiado un 6–24 % de tu
  foto fuera de la prenda»: sale siempre (regenera el fondo), y un aviso que
  sale siempre enseña a no leerlos.
- **La categoría se adivinaba por el nombre**, y las prendas se llaman como
  su archivo: un vestido largo llamado «d5ac791dd382….jpg» se proponía como
  «parte de arriba» (el modelo lo recorta a blusa y se gasta la prueba).
- Un fallo inesperado del probador, de las telas o de los bocetos se guardaba
  como «Error inesperado (TipoDeError)» y la traza se perdía.

**Lo construido (las 20 historias, lotes 22 a 25 del Planning Poker):**

| Historia | Qué | Dónde |
|---|---|---|
| Ep11-Hu17 | Restos de la prenda vieja: se detectan y se avisan | `conservar.restos_de_la_vieja` |
| Ep11-Hu18 | Lo que era prenda vieja y el modelo no pone ni prenda ni piel, fuera de la figura, es fondo de la foto | `conservar._fondo_de_la_foto` |
| Ep11-Hu19 | Categoría por la forma del recorte | `app/probador/forma.py`, `shape_category` |
| Ep11-Hu20 | Aviso antes de enviar si la categoría no encaja | `ProbadorPage` |
| Ep11-Hu21 | Lo deshecho es un dato (`discarded_fraction`), no un aviso | `vestir._aviso` |
| Ep11-Hu22 | Deslizador foto / resultado | `Comparador` en `ProbadorPage` |
| Ep11-Hu23 | Descargar pruebas con nombre legible | `/trials/{id}/download`, `/try-ons/{id}/download` |
| Ep11-Hu24 | Banco del probador sin cuota | `python -m scripts.banco_probador` |
| Ep11-Hu25 | La zona tomada del modelo, guardada y superpuesta | `zone_key`, `guardar_zona` |
| Ep9-Hu7, Hu8 | Elegir y anotar pruebas de tela | `PATCH /trials/{id}`, `?favorites=true` |
| Ep9-Hu9 | Lámina de comparación en PNG | `/trials/sheet?ids=`, `services/lamina.py` |
| Ep7-Hu5 | Renombrar prendas | `PATCH /garment-uploads/{id}` |
| Ep6-Hu13 | Buscar en el catálogo sin tildes | `/fabrics?q=` |
| Ep4-Hu4 | Borrar la cuenta y todo lo subido | `POST /users/me/delete` |
| Ep5-Hu8 | Autorización expresa de la foto (Ley 1581) | `consent`, `consent_at` |
| Ep5-Hu9 | Cabeceras de seguridad | middleware en `main.py` |
| Ep12-Hu7 | Copia de seguridad con un comando | `python -m scripts.respaldo` |
| Ep12-Hu8 | Fallos inesperados al registro con traza | `log.exception` en los tres trabajos |
| Ep13-Hu9 | El sprint estimado, comentado y con evidencia | fuera del repositorio |

Migración `be856a9dd8de`. 202 pruebas (16 nuevas en `tests/test_sprint11.py`).

**Lo que costó, y conviene no repetir:**

- **Rellenar la manga que dejó el modelo NO funciona.** Se probó (Telea sobre
  la imagen generada): debajo de esa manga no hay piel en ninguna de las dos
  imágenes, y salió un borrón color carne más visible que la manga. Se avisa
  y se propone otra variante; no se inventa.
- **El color igual no basta para decir «resto».** En la 25, un vestido azul
  sobre un short vaquero azul daba un 2,5 % de «restos». Lo que delata un
  resto es que conserva los MISMOS pliegues que la foto: correlación del
  detalle fino 0,92 en la manga de la 31, en torno a 0 en las coincidencias
  de color. Y solo en la prenda que el analizador VE: la añadida por color
  junto a ella puede ser pared (otro falso positivo en la 25).
- **La «franja gris» del hombro en la 36 no era fondo ni resto**: el modelo
  dibujó ahí un canto claro con sus propios pliegues. Sigue sin arreglo; es
  dibujo del modelo.
- **La forma separa bien, pero una falda no había con qué medirla**: la regla
  de «arriba» exige que la prenda no se ensanche hacia abajo, y una falda
  sale «sin decidir», no «de arriba».

Medido con el banco: solo la prueba 31 lleva aviso de restos (0,12 % de la
foto) y ninguna lleva ya el del fondo; la recomposición cambia como mucho un
0,3 % de los píxeles de las pruebas guardadas. Las siete se recompusieron
con `scripts.recomponer --aplicar`.

**Sin verificar en el navegador con sesión**: el clasificador de permisos no
dejó emitir un token de la cuenta de desarrollo, y en formularios no se
escriben contraseñas. Las pantallas con sesión están cubiertas por los tests
de la API y por `tsc`; la búsqueda del catálogo (pública) y las cabeceras sí
se comprobaron contra el servidor real.

---

## Qué pasó el 2026-11-14: revisión y arreglos que no cuestan nada

El usuario pidió revisar el proyecto y «mejorar todo lo que se pueda», y contó
que el profesor quiere modelado 3D y una app móvil. Antes de lo nuevo, se
cerraron cuatro limitaciones conocidas, cada una con sus pruebas:

- **#15, lo que se queda a medias al reiniciar.** Si el proceso se paraba con
  una prueba en marcha, la fila se quedaba en `processing` para siempre y la
  pantalla esperaba sin fin. Ahora, al arrancar, `trial_jobs.recuperar_al_arrancar`
  da por fallidas las pruebas de tela, las prendas de boceto y las pruebas sobre
  persona que estaban pendientes o en marcha, con un mensaje que dice que hay que
  volver a lanzarlas. No se reintentan: repetir a ciegas podría gastar dos veces.
  Con un proceso es exacto (al arrancar no hay nada en marcha). En los tests se
  desactiva (`sin_tocar_la_base_real` en `conftest.py`): el `lifespan` corre con
  `TestClient` y usa la base REAL.
- **`start-backend.ps1` moría si PostgreSQL no respondía.** Medido: con
  `$ErrorActionPreference = 'Stop'`, Windows PowerShell 5.1 convierte en error
  fatal cualquier línea en stderr de un programa, aunque vaya a `$null`. Ahora
  avisa («¿Está arrancado el servicio de PostgreSQL?») y arranca igual. Y los
  dos scripts llevan BOM: sin él, PowerShell 5.1 los leía como ANSI y todas las
  tildes de sus mensajes salían rotas.
- **#8, límite de intentos en el login.** 5 fallos desde una dirección contra
  una cuenta, o 20 contra cualquiera, en 15 minutos → 429 con `Retry-After`
  (`app/services/limite_intentos.py`, en memoria: un proceso, regla 11). No
  bloquea la cuenta para todos —eso permitiría a un tercero dejar a alguien
  fuera— y los fallos cuentan igual exista o no el correo. Verificado contra el
  servidor real.
- **#56, la foto de tela oscura salía gris.** Casilla «El fondo de la tela es
  blanco o crudo» en Mis telas, solo para estampados (`white_background` en la
  API). Medido con la foto real del floral: el fondo del mosaico pasa de 163 a
  240 sobre 255, con la junta igual (0,86 → 0,84).

186 pruebas (10 nuevas: `test_reinicio.py`, `test_limite_login.py` y tres en
`test_mis_telas.py`). La casilla se comprobó en el navegador.

### La aplicación en el celular (PWA), el mismo día

Lo que de verdad impedía usarla desde un teléfono no era la falta de PWA: el
frontend llamaba a `http://localhost:8000` y el backend devolvía las imágenes
como `http://localhost:8000/media/...`. Para el teléfono, «localhost» es el
teléfono: no cargaba nada.

- **Un solo origen.** El servidor de Vite (`dev` y `preview`) reenvía `/api` y
  `/media` al backend; `VITE_API_BASE_URL` y `PUBLIC_BASE_URL` quedan vacíos
  (rutas relativas). Con `xfwd`, el backend ve la dirección real de quien
  pide; sin eso, el límite de intentos del login metería a todos en la del
  proxy. Comprobado: una `X-Forwarded-For` falsa no la cambia. El reenvío va a
  `127.0.0.1`: Node resuelve `localhost` a IPv6 y uvicorn solo escucha en IPv4.
- **`.\start-frontend.ps1 -Red`** escucha en la red local y escribe la
  dirección para el teléfono (sin las redes virtuales de Hyper-V). Comprobado
  por la dirección de la Wi-Fi: página, manifiesto, API e imágenes, 200.
- **Instalable**: `manifest.webmanifest`, íconos con el isotipo del tafetán
  (192, 512 y «maskable» con margen para Android), `sw.js` y
  `sin-conexion.html`. El service worker solo se registra en la versión
  compilada, y NUNCA guarda `/api` ni `/media` (la sesión y las fotos de cada
  usuario); la página va siempre primero a la red. Comprobado con
  `vite preview`: cumple los requisitos de instalación de Chrome, la caché solo
  tiene la página sin conexión y un ícono, y con el servidor apagado sale esa
  página.
- Las nueve pantallas, a 375 px de ancho: ninguna se desborda.
- De paso: la descripción de `index.html` aún hablaba del probador con cámara.

**El `https` para instalarla: `.\tunel.ps1`** (mismo día). Con el permiso del
usuario se instaló `cloudflared` 2026.11.0 (Cloudflare, Apache 2.0, por winget,
hash verificado). El script compila, sirve la versión compilada en
`127.0.0.1:4173` y abre un túnel rápido de Cloudflare, gratis y sin cuenta;
escribe la dirección y al terminar cierra los dos procesos. Solo `vite preview`
admite los nombres `*.trycloudflare.com`: el servidor de desarrollo no se
expone. Comprobado por el túnel: página, manifiesto, service worker, API e
imágenes, 200; abierta en el navegador por `https`, el service worker se activa
y controla la página. El backend ve la dirección real de quien entra, no la del
túnel. Dos cosas que costaron: `vite preview` escuchaba solo en `[::1]` y el
túnel llama a `127.0.0.1` (502; ahora `host: '127.0.0.1'`), y una dirección
nueva tarda hasta un minuto en existir en DNS.

**Sin probar todavía en un teléfono físico**: todo se comprobó desde este
equipo. Mientras el túnel está abierto, la aplicación es pública para quien
tenga la dirección: registrar una cuenta no da IA de pago (hace falta verificar
el correo, y sin SMTP el enlace solo sale en el registro del servidor), pero sí
podría gastar la cuota gratuita del probador.

**3D y móvil: recomendación, sin decidir.** Pendiente de preguntarle al profesor
qué entiende por cada cosa. Lo que se le propuso al usuario: el 3D al servicio
de la TELA (material por tela con relieve y brillo sacados de su mosaico, a
escala real, en un visor three.js sobre prendas base; y como investigación, la
caída simulada tipo ensayo de Cusick con el gramaje), no del probador. Y el
móvil como PWA —la misma aplicación, instalable—, que exige publicarla con
HTTPS; Capacitor solo si piden un APK. Nada de reescribir en React Native.

---

## Qué pasó el 2026-11-12: las telas del propio taller (Ep6-Hu7 a Hu11)

El confeccionista ya puede fotografiar una tela de su taller y probarla sobre
sus prendas como cualquiera del catálogo. Sin IA generativa: no cuesta nada.

- **`app/textil/tela_propia.py`**: de una foto, el mosaico. Usa el 80% central y
  el motor que ya sacó las telas reales de la tienda (`digitalizar.py`): lisa,
  rayas (en vertical u horizontal) o estampada (los cuadros van como estampada).
  Mide la junta y avisa si la foto es pequeña (menos de 600 px), está
  desenfocada (medida de Crete et al., 2007) o tiene la luz desigual; cada aviso
  dice cómo repetir la foto. Umbrales medidos con las fotos de `scripts/muestras/`
  (tabla en el propio módulo).
- **Base de datos:** `fabrics.owner_id` (migración `003b717b36b7`). Vacío = del
  catálogo; con valor = de ese usuario y solo suyo. Las telas que había quedan
  en el catálogo.
- **API `/api/my-fabrics`**: vista previa (no guarda nada), crear, listar,
  editar y borrar. Una tela ajena responde 404 aquí, en el catálogo y al
  probarla. Borrar una tela con pruebas la RETIRA y las pruebas se conservan
  (la clave de `fabric_trials` es RESTRICT); sin pruebas se borra con sus
  archivos. La foto se guarda recodificada, sin metadatos.
- **Pantalla:** «Mis telas» en `/telas`, con un enlace «Añadir mi tela» arriba.
  «Guardar» no se activa sin haber visto el mosaico repetido 2 × 2 con su junta
  y sus avisos. Las pantallas de prueba y del probador ofrecen también las
  telas propias, marcadas «· mía».
- **Un fallo del motor que estaba desde el principio, encontrado al probarlo:**
  `hacer_repetible` dejaba una costura en el borde vertical con estampados de
  motivos sueltos (junta 7,4; los motivos salían partidos al repetir). El
  segundo corte de mínimo error no empezaba y acababa en la misma columna y
  reabría la junta del primero. Arreglado en `_corte_minimo`: el sintético baja
  a 1,10 y el floral real de 0,96 a 0,86.
- **Pruebas:** 156 (29 nuevas: 28 en `tests/test_mis_telas.py`, una por
  criterio de aceptación, y la del corte en `test_motor.py`).
- **Verificado en el navegador** con la cuenta de desarrollo: la foto real del
  floral → vista previa (junta 0,86, «la foto sirve») → guardar → probarla sobre
  la camiseta blanca de ejemplo (prueba 61, completa) → editar la composición.
  Borrar no se probó en el navegador (abre un `confirm`), sí en las pruebas.

Lo que queda abierto: el balance de blancos. Una foto subexpuesta da un mosaico
gris (el floral sale gris; el del catálogo se corrigió con su fondo blanco). Se
ve en la vista previa, pero no hay opción para corregirlo.

**Y Ep9-Hu6, repetir una prueba antigua con el motor de hoy.** `POST
/api/trials/{id}/repeat` crea OTRA prueba con la misma prenda, tela y repetición;
la antigua se conserva. Siempre con el motor gratuito, aunque la antigua fuera
con IA: repetir no puede ser un gasto que nadie pidió. En la pantalla de
comparación, cada resultado lleva su fecha, el botón «Repetir con el motor de
hoy», y la más reciente de cada tela, cuando hay varias, la marca «Más
reciente». 5 pruebas nuevas (161 en total). Verificado en el navegador con la
prueba 61: quedan las dos, la nueva primero y marcada.

**Y Ep2-Hu9, las pruebas también contra PostgreSQL.** Con `TEST_DATABASE_URL`
la suite corre contra PostgreSQL, en un esquema propio (`pruebas_automaticas`)
que se rehace con `alembic upgrade head`: comprueba de paso que las migraciones
dan el esquema de los modelos. Las 161 pasan (~195 s); `public` no se toca
(comprobado: sigue con sus 27 telas). Sin la variable, SQLite como siempre.

**Y Ep5-Hu6, la sesión más segura.** El token ya no se guarda en `localStorage`:
`login` lo deja en una cookie `httpOnly` (SameSite=Lax, ruta `/api`, `Secure`
en producción) y el frontend no lo guarda en ningún sitio. `POST
/api/auth/logout` la borra. `get_current_user` sigue siendo el único punto de
control y acepta la cabecera `Bearer` (pruebas, API) o la cookie; con la cookie,
lo que cambia algo exige además la cabecera `X-Probador`, que otra web no puede
añadir sin pasar el CORS (defensa contra CSRF). 6 pruebas nuevas (167).
Verificado en el navegador: la sesión vuelve con la cookie, el token viejo de
`localStorage` se borra solo, una prueba de tela se lanza (202) y «Salir» deja
`/auth/me` en 401. Quien tuviera sesión abierta tiene que volver a entrar una vez.

**Y Ep5-Hu7, verificar el correo al registrarse.** `users.email_verified_at`
(migración `de5d082642e2`; las cuentas que ya existían quedan verificadas, porque
se crearon sin la regla). Al registrarse se envía un enlace firmado de un solo
uso: token de tipo «verify_email», con el correo dentro, 48 h, que no sirve
para entrar (y uno de sesión no sirve para verificar). Lo abre
`/verificar-correo`, pública. Hasta verificar, la cuenta no puede generar
prendas con IA (boceto, variante o prueba con IA): 403 con lo que hay que hacer;
probar telas con el motor gratuito sigue abierto. «Enviarme otro enlace» en el
perfil, y un aviso en Bocetos. El envío: `smtplib` (sin dependencias), en
segundo plano; sin `SMTP_HOST` se escribe en el log marcado «CORREO NO
ENVIADO». 9 pruebas nuevas; `register_and_login` verifica ya cada cuenta con el
enlace del correo capturado, así que todo el flujo pasa por la API real (176).
Verificado en el navegador con una cuenta nueva: perfil «No, todavía» →
reenviar → enlace del log → «Correo confirmado»; el aviso de Bocetos aparece
sin verificar y no con la cuenta verificada. La cuenta `verificar@example.com`
quedó SIN verificar a propósito, para las capturas.

---

## Qué pasó el 2026-11-12

El usuario probó el probador y encontró dos cosas: al hombre musculoso «pareciera
que le quitáramos masa muscular» con una camiseta, y el vestido generado de un
boceto «no cumple con las medidas» al probarse. Se analizaron sus pruebas 30, 31
y 32 con la salida cruda que ya guarda cada una.

- **Los brazos, arreglado.** El modelo dibuja el brazo más fino y la camiseta
  ocupaba el hueco, encima del brazo real. Ahora el brazo de la foto conserva su
  ancho en los tramos que el modelo deja al aire, y el corte con la manga sigue el
  dobladillo que dibujó (`_brazos_al_aire` en `conservar.py`). Dos tests nuevos;
  127 en total. Las cuatro pruebas guardadas se recompusieron sin gastar cuota.
- **El vestido de noche, NO arreglado, y por qué.** El modelo lo convierte siempre
  en un palabra de honor a media pierna. Se midió con cuatro configuraciones
  (tipo de foto, guía, prenda estirada) y con un prototipo que superponía la
  prenda con su forma exacta: ninguna sirve. El boceto, además, tiene
  proporciones de figurín. Queda como limitación #54.
- **Dos hipótesis descartadas midiendo**, anotadas en CLAUDE.md (probador, 17 y
  18): deformar la imagen del modelo hasta la silueta de la foto, y la
  superposición exacta de la prenda.

Lo que no cambia: la caída holgada de la prenda sobre el torso es dibujo del
modelo. En una persona musculosa o corpulenta, la prenda sigue viéndose más
suelta de lo que le quedaría.

---

## Qué pasó el 2026-11-10

**El probador sobre personas, medido y corregido.** El usuario lo describió así:
«la prenda no se ve bien, aunque se usen fotos en alta calidad». Antes de tocar
nada se midió con ocho pruebas reales, guardando lo que devolvía el modelo
(diagnóstico y resultado en
[docs/diagnostico-probador-2026-11-10.md](docs/diagnostico-probador-2026-11-10.md)).
El problema estaba repartido, y la mayor parte no era del modelo:

- **Cómo se llamaba al modelo.** Iba en el modo que borra la prenda vieja y
  pinta en su hueco, así que una prenda más grande que la que se lleva salía
  recortada: un vestido largo sobre un pantalón corto, como minivestido, y con
  el estampado encima del móvil. Y con 30 pasos, que dejaba agujeros. Ahora va
  sin borrar y con 50 pasos (`VTO_STEPS`, `VTO_ERASE_FIRST`).
- **Nuestra composición copiaba el fondo del modelo**, que no es el de la foto:
  de ahí el «fantasma» claro junto al hombro y el ribete claro de la prenda.
  Ahora el fondo es siempre el de la foto, continuado donde lo tapaba la prenda
  vieja.
- **La ropa que el modelo se inventa** (unas mangas largas verdes bajo una
  camiseta roja de manga corta) entraba encima de los brazos. Se detecta por
  color contra la paleta de la prenda; donde tapaba piel vuelve la foto, y se
  avisa de que conviene pedir otra variante.
- **El encuadre depende de la prenda**: una «parte de arriba» se encuadra de la
  cabeza a medio muslo, y el modelo le da entre 1,5 y 1,65 veces más píxeles
  por lado en una foto de cuerpo entero.
- **Cada prueba guarda la salida cruda del modelo**, y
  `python -m scripts.recomponer` rehace la composición sin gastar cuota.
  Migración `3a17a80c22fb`.

**Lo que se descartó midiendo:** igualar la nitidez o el grano. Las fotos de
prueba no tienen grano, y una prenda estampada sale con más detalle que el
resto de la foto; la que se veía «plana» era lisa.

**Verificado:** 125 tests (ocho nuevos, uno por defecto encontrado; tres de
ellos se comprobó que fallan si se desactiva su arreglo). Dos pruebas reales
con el código nuevo: la chaqueta generada de un boceto sobre una foto de
cuerpo entero frente al espejo, y el vestido de noche generado de un boceto
por el camino de la aplicación (prueba 25 del historial). En las dos, la
prenda con su forma y su dibujo, y el móvil, las manos y la habitación como
en la foto.

**Las prendas generadas de bocetos funcionan en el probador**: era la primera
vez que se probaban sobre una persona. La imagen que se le manda al modelo es
limpia (la prenda sola sobre blanco, sin huecos).

**De paso, la cuota:** con la cuenta gratuita de Hugging Face salieron ocho
pruebas ese día (dos a 30 pasos y seis a 50), y la novena —la prueba 26, a las
21:53— falló por cuota agotada. A 50 pasos cada prueba gasta más GPU que antes.

---

## Qué pasó el 2026-10-01

**Los bocetos pasan por la IA generativa, y solo ellos.** El usuario lo pidió
así: «un boceto con un color encima, nadie lo quiere». Ahora la IA convierte el
dibujo en la fotografía de la prenda —una vez—, y las telas se prueban sobre
ella con el motor determinista, gratis.

- **Pantalla nueva `/bocetos`**: sube el dibujo, espera ~40 s, y ve el boceto y
  la prenda lado a lado con el parecido de silueta. «Otra variante» vuelve a
  pedirla; «Probar telas» la lleva a la comparación de siempre.
- **El taller solo sube fotografías.** Las prendas de boceto aparecen en él
  cuando están listas, marcadas «De boceto».
- **Se quitó el texturizado directo del dibujo** (`vestir_boceto`) y **el
  selector «IA generativa» de la pantalla de pruebas**. El acabado generativo
  sigue en el backend (`method: "ai"`), sin botón.
- **Medido con el vestido de noche del usuario**, tres generaciones reales: las
  tres con el escote, el drapeado, el cinturón, la sirena y la cola del dibujo.
  ~3.400 tokens y 38 s cada una; parecido de silueta 0,87–0,88. Sobre la
  tercera se probaron denim y un floral desde la API: 1 s cada una, sin tokens.
- **Un diagnóstico equivocado, anotado**: el recorte de la prenda salió con dos
  agujeros y se culpó al fondo gris. Con fondo azul salieron los mismos: era el
  paso que quita a la figura, que tomaba por piel las sombras de la tela cruda.
- Migración `570ce5046f74`. Los bocetos ya subidos quedan en `failed` con un
  mensaje; no se generan solos porque cuesta dinero. 117 tests.

Aparte: **el proyecto no arrancaba** porque Smart App Control de Windows
bloqueaba `postgres.exe` (182 bloqueos en el registro de eventos). El usuario
lo desactivó. Queda un defecto en `start-backend.ps1`: si la base no responde,
el script muere en la comprobación de migraciones en vez de arrancar y avisar.

Y se entregó el **manual de identidad visual** (`docs/identidad-visual/`), con
la marca «Trama» propuesta para la actividad de clase. La aplicación sigue
llamándose «Probador Virtual»: no se ha renombrado.

## Qué pasó el 2026-09-28

Dos fallos del usuario con una camiseta roja recién retexturizada.

**«502 Bad Gateway».** No era la prenda: la pasarela de Hugging Face falló dos
veces seguidas. La primera al conectar (sin gasto); la segunda al descargar el
resultado, con la imagen YA generada y la cuota gastada, y se perdía. Ahora la
conexión y la descarga se reintentan (tres veces, 2/5/10 s), la descarga la hace
el propio módulo para poder repetirla sin volver a llamar al modelo, y un 502 se
explica como fallo de Hugging Face. Repetida la prueba: completa en 40 s. Y el
archivo que devolvió el Space tenía el MISMO nombre que el perdido: el modelo es
determinista y la imagen estaba ahí.

**El modelo se inventó un cordón azul y un collar** sobre la camiseta, que no
están en la prenda enviada. `conservar.py` no puede pararlo: está pintado SOBRE
la prenda. Se intentó detectarlo por color (lo que no es ni la prenda, ni piel,
ni estaba en la foto): daba falsos positivos y se dejaba el collar. Lo que sí
funciona: cada prueba con su semilla, y un botón «Otra variante». Probado desde
la interfaz: la variante salió sin cordón ni collar, aunque con una mancha
oscura en el pecho. Cada variante es otra tirada del modelo.

## Qué pasó el 2026-09-27 (tercera parte)

El usuario puso su token de Hugging Face (cuenta gratuita, token de lectura,
verificado con `whoami`) e hizo una prueba real sobre SU foto frente al espejo:
salió bien, salvo un trozo de su camiseta negra que quedó en el hombro, bajo el
brazo que sujeta el móvil. **La #42 queda resuelta**: la aplicación entera ha
generado resultados reales, la del usuario y una repetición por la API.

Diagnóstico medido, no supuesto: el parche venía del MODELO (solo el 36% de sus
píxeles era idéntico a la foto, frente al 95% del fondo lejano). Tres cambios,
cada uno probado con las salidas reales (CLAUDE.md, probador, 7–9):

- FASHN en el modo que borra la prenda vieja antes de pintar.
- La piel ya no entra por haber cambiado: el modo de borrar redibujó la mano y
  cortó el móvil, y la regla vieja lo dejaba pasar.
- Lo que el analizador toma por fondo pero es la prenda vieja (un pliegue bajo
  el codo) se quita igual.

Repetida la prueba del usuario por la aplicación: el hombro sale con la prenda
nueva, y el móvil y la mano son los suyos. Queda una mancha oscura junto al dedo
que toca la camiseta: la dibuja el modelo DENTRO de la prenda, y desde fuera no
hay forma honrada de quitarla.

## Qué pasó el 2026-09-27 (segunda parte)

El usuario pidió un ejecutable para arrancarlo todo, y saber si las prendas
funcionan bien.

- **`Iniciar Probador.exe`** (`lanzador/`): arranca backend y frontend sin
  ventanas, espera a que respondan, abre el navegador y los apaga al cerrarse.
  Verificado las dos salidas: pulsando Enter, y matando el proceso de golpe
  (como cerrar con la X) — los puertos 8000 y 5173 quedan libres y no queda
  ningún node.exe. Compilado con el csc de .NET Framework 4, sin instalar nada.
- **Banco de 8 prendas × 3 telas repasado a mano.** Encontró un defecto que
  venía de antes: la camiseta blanca vestida de terracota salía con un ribete
  blanco deshilachado. Arreglado (CLAUDE.md, lección 18), con dos pruebas que
  fallan con el código anterior. Solo cambian el canto de la camiseta blanca
  y un trozo de fondo entre el puño y el cuerpo del jersey gris; el boceto y
  las demás prendas no se mueven ni un píxel.
- **El probador por la API**: la cuota gratuita seguía agotada (se renueva a
  las 24 h del primer uso). La #42 sigue abierta.
- **Las fichas del catálogo de las telas reales** llevaban debajo una tira de
  la foto de la estantería, ampliada: al usuario le pareció, con razón, un
  recorte mal hecho. Ahora la foto de ficha es solo la tela digitalizada
  (`_ficha` en `scripts/seed_telas_reales.py`), también en el floral, que
  enseñaba la foto con sus arrugas. Recargadas las 14 con el script, gratis.
- **Acceso directo «Probador Virtual» en el escritorio** del usuario, al
  lanzador. Es local: no está en el repositorio.

## Qué pasó el 2026-09-27

El usuario pidió revisar el proyecto entero y dejarlo funcionando, y redefinió
el probador: **no una cámara en vivo, sino un probador por imágenes**. Sube una
foto suya, elige una prenda de su taller —la que ya editó con una tela, tal
cual, sin volver a generarla— y ve cómo le queda, en cualquier postura,
conservando a la persona y sin que la IA rediseñe la prenda. Y que no fuera un
flujo aparte que duplicara el taller. Antes había dicho que no quiere seguir
pagando APIs.

### Lo que se construyó

| Pieza | Qué es |
|---|---|
| `app/probador/` | Encuadrar a la persona, vestirla con FASHN VTON 1.5 (Space gratuito de Hugging Face) y conservarla. |
| Conservación | Un analizador de personas en CPU dice qué es cada píxel; del modelo solo entra la ropa de la categoría y la piel que cambie. |
| `person_photos`, `try_ons` | Migración `32d71eca2214`. La prenda sale de una prueba de tela o de una prenda subida. |
| `/probador` | Tu foto, la prenda (con tela o tal cual, o subir una nueva con el alta del taller), la categoría, y el resultado junto al original y a la prenda enviada. |
| Enlaces | «Probármela» en cada prueba de tela y en cada prenda del taller. |
| Retirado | La cámara, su catálogo `garments`, `scripts/seed.py` y MediaPipe (el modelo de 5,6 MB salió del repositorio). |

### Lo que se midió con el modelo real

Dos pruebas reales antes de que se agotara la cuota: una persona sentada con la
camiseta de rayas azul rey del usuario, y otra frente a un espejo con la de
palmeras. Las dos veces la prenda salió con su dibujo y su color, siguiendo la
postura, en ~28 s. **Y las dos veces el modelo cambió cosas fuera de la
prenda** (6% y 2% de la foto): una ventana, un cuadro de la pared, un
cinturón. La conservación los devuelve a la foto original; verificado sobre
esas dos salidas.

### La revisión encontró, y se arregló

- **El hueco entre el brazo y el cuerpo se pintaba de tela** (el vestido negro
  del usuario): lo sellaba el cierre morfológico. Ver CLAUDE.md, lección 16.
- **Costuras en escalera y serrucho en el filo de las mangas** de las rayas:
  paneles de la veta ampliados por vecino más próximo. Lección 17.
- **Borrar una prenda dejaba huérfanas las imágenes de sus pruebas.**
- **Textos que no eran verdad**: la cuenta «no guarda ni una foto» (guarda
  prendas y pruebas), «tu cámara no sale de tu equipo», «un boceto necesita
  IA», el `.env.example` recomendando `gpt-image-1-mini`, y un README que
  documentaba endpoints `/api/try-on-sessions` que ya no existían.
- **El probador tardaba 175 s en fallar**: preguntar a huggingface.co desde
  Python tarda 168 s en esta red (IPv6 anunciado y no encaminado). Con la
  dirección directa del Space, 6 s.

## Qué pasó el 2026-09-26

El usuario pidió cuatro cosas: dar de alta las telas reales de la tienda a
partir de tres fotos; arreglar las telas que se veían mal; que el retexturizado
funcionara con cualquier prenda y no solo con algunas; y que la IA funcionara
«al 100%, sin devolver otra prenda». Y pidió investigar cómo lo resuelven los
probadores que funcionan.

### Lo que dice la investigación, y lo que decide

Ningún sistema que funcione conserva la geometría con un prompt. Los
configuradores de tela del comercio electrónico (Style3D, Imagine.io, NunoX) y
la investigación sobre retexturizado de prendas (Pattern Guided UV Recovery,
arXiv 2407.10137) NO generan la prenda: extraen máscara, sombreado y relieve, y
componen la tela de forma determinista. Los generativos que sí conservan la
forma (ZeST, IDM-VTON, CatVTON) usan condicionamiento estructural duro —
profundidad por ControlNet, codificadores de prenda— que la API de OpenAI no
ofrece. De ahí la arquitectura de esta etapa.

### Lo que se hizo

| Pieza | Qué es |
|---|---|
| Catálogo reparado | 11 telas con la foto borrada por un fallo del script de mosaicos (foto y mosaico eran el mismo archivo). Vichy fantasmales rehechos: el cierre de junta ahora mide el período y corta por el camino de mínimo error. |
| 14 telas reales | `app/textil/digitalizar.py` + `scripts/seed_telas_reales.py`: 5 rayas, 6 lisos, el floral y 2 estampados reconstruidos por IA, desde las fotos de la tienda (`scripts/muestras/`). |
| Recorte robusto | GrabCut para fotos; borde decidido con el color local; barrera de lápiz en bocetos; figura por croma. |
| Sombreado robusto | Solo con prenda pura, pliegues normalizados, textura del material viejo quitada, brillos según la tela nueva. |
| Veta | `app/textil/veta.py`: la raya corre a lo largo de las mangas. |
| Bloqueo estructural | `app/textil/bloqueo.py`: la IA ya no puede devolver otra prenda. |

Todo medido en un banco de 8 prendas × 3 telas: las tres subidas del usuario y
cinco fotos reales (camisa, camiseta blanca, cazadora de cuero, vaquero, jersey).

## Qué pasó el 2026-09-18

El usuario aportó el **Product Vision Board** del proyecto, y el producto que
describe no es el que había: no es un probador de ropa para quien se la pone,
es una **herramienta de venta para tiendas de telas**, cuyos usuarios son
diseñadores, modistas y talleres que tienen que **elegir tela para una prenda**.

Eso invierte el modelo. El catálogo pasa a ser de **telas**; las prendas las
sube el usuario. El probador con cámara se conserva como funcionalidad
adicional, pero no es el producto.

### Lo que se construyó

| Pieza | Qué es |
|---|---|
| `fabrics` | Catálogo de la tienda: referencia, composición, gramaje, ancho de rollo, precio/m, color, dibujo, mosaico. |
| `garment_uploads` | La prenda del usuario —una foto, o la generada de su boceto—, con su recorte ya calculado y guardado. |
| `fabric_trials` | Una prueba: prenda × tela → imagen. Guarda motor, duración y tokens. |
| `app/textil/` | El motor: recorte, retexturizado, la prenda generada de un boceto, y el acabado generativo. |
| 4 pantallas nuevas | Portada, catálogo de telas, taller, y comparación. |

Migración `84f6b95eefae`. **No toca nada de lo que ya había**: `garments` sigue
siendo el catálogo del probador con cámara.

---

## Lo que funciona

### El motor de telas

- [x] **Recorte automático** al subir, por relleno desde los bordes con umbral
      adaptativo, cierre morfológico y tapado de cavidades. ~200 ms.
      Funciona igual con una foto que con un boceto.
- [x] **Retexturizado de fotografía**: separa la luz del color dividiendo por el
      brillo propio de la prenda, y multiplica la tela nueva por esa razón. En
      luz lineal. ~500 ms.
- [x] **El estampado se dobla con los pliegues**, desplazando las coordenadas de
      la textura según el gradiente del modelado.
- [x] **Se conservan costuras, botones y bolsillos**, devolviendo una fracción
      del detalle fino después de borrar la trama del tejido viejo.
- [x] ~~**Retexturizado de boceto**~~ **RETIRADO el 2026-10-01** (lo sustituye
      la prenda generada con IA): separaba el dibujo en trazo y sombreado. El
      sombreado del lápiz pasa a ser la luz que multiplica la tela —los pliegues
      que se ven son los que dibujó el diseñador— y el trazo se conserva intacto
      por encima. ~500 ms. Si el dibujo no trae tono, cae al volumen inventado.
- [x] **La figura sale del recorte**: en un figurín, la cara, el pelo y los
      brazos ya no se pintan de tela.
- [x] **La IA sintetiza el MOSAICO de la tela**, no la prenda: una vez por tela,
      se guarda en el catálogo, y después lo usa el motor determinista. Es lo que
      permite tener material fotográfico Y geometría exacta a la vez.
- [x] **El mosaico generado se cierra para repetirse sin junta**, y se mide
      (tafetán 1,03, denim 0,76, vichy 1,30; 1 es perfecto).
- [x] **El fondo se modela como superficie**, no como un color: un ciclorama con
      degradado ya no entra en el recorte.
- [x] **Motor generativo de edición con OpenAI**, opt-in, con traducción de
      errores a mensajes accionables y registro de tokens. Conserva intacto todo
      lo que no es prenda; el interior lo reinterpreta y está medido seis veces.
- [x] **Aviso cuando el recorte sale dudoso**, antes de que el usuario gaste
      pruebas sobre una máscara rota.

### Backend

- [x] Catálogo de telas: listar con filtro por dibujo, ficha completa, alta,
      edición, foto de catálogo y mosaico por separado.
- [x] Prendas del usuario: subir, listar, ver, borrar. Todo filtrado por token.
- [x] Pruebas: crear (202 + sondeo), listar, filtrar por prenda, borrar.
- [x] Techo de gasto por usuario y ventana móvil de 24 h.
- [x] **186 pruebas automatizadas, en verde** (14/11/2026). Y **no pueden gastar dinero ni
      cuota**: un fixture `autouse` fuerza `AI_PROVIDER="none"` y
      `VTO_PROVIDER="none"`.
- [x] Fotos de persona: subir (enderezada, a 2048 px y sin metadatos), listar,
      borrar con todas sus pruebas.
- [x] Pruebas sobre persona: crear (202 + sondeo), listar, borrar. La prenda
      sale de una prueba de tela terminada o de una prenda subida, y siempre
      del usuario del token.

### Frontend

- [x] Portada que cuenta el producto del Vision Board.
- [x] Catálogo de telas con ficha técnica completa y filtro por dibujo.
- [x] Taller: subir la fotografía de una prenda. Los bocetos, en su pantalla.
- [x] **Bocetos** (`/bocetos`): del dibujo a la prenda con IA, lado a lado,
      con parecido de silueta y variantes. Verificado en el navegador.
- [x] Comparación lado a lado, con el original como referencia, y sondeo.
- [x] ~~**Selector de motor en la pantalla de pruebas.**~~ **RETIRADO el
      2026-10-01**: la IA generativa es solo para bocetos. Hasta entonces la IA
      estaba integrada y era **inalcanzable desde la interfaz**: el cliente
      aceptaba `method` y la pantalla nunca lo mandaba. Al elegir IA sale
      antes lo que va a pasar y lo que cuesta.
- [x] **Probador por fotos** (`/probador`), verificado en el navegador hasta la
      llamada al modelo: sube, elige, lanza, sondea y enseña el error de cuota
      traducido. En móvil, sin desbordamiento lateral. El 10/11/2026 no se
      tocó la pantalla: los avisos nuevos llegan por el mismo campo.
- [x] Build de producción verificado: 222 KB (sin MediaPipe).
- [x] Mis telas (`/telas`): una tela del taller desde una foto, con vista previa,
      junta medida, avisos y fondo blanco de referencia.

---

## Verificación hecha el 2026-09-18

**Backend.** `pytest` → 71 en verde. `alembic upgrade head` aplicado sobre la
base real, `alembic check` limpio. 12 telas sembradas.

**Frontend.** `tsc --noEmit` limpio, `npm run build` correcto. La portada carga
y pinta las telas reales de la base.

**El motor, mirando los resultados.** 5 prendas × 5 telas. El recorte tarda
~200 ms y el retexturizado ~500 ms. Se corrigieron tres defectos encontrados
así: la camiseta blanca agujereada, el contorno dentado de la chaqueta de
cuero, y el estampado troceado en moaré.

**La API de OpenAI, con llamadas reales.** Es lo único que no se puede
verificar sin gastar. Tres llamadas, y las tres dijeron algo:

| # | Qué se probó | Resultado |
|---|---|---|
| 1 | `gpt-image-1-mini` + `input_fidelity=high` | 400: el mini **no admite** ese parámetro. Gratis: se rechaza antes de generar. |
| 2 | `gpt-image-1-mini` sin fidelidad | OK en 47 s, 7.880 tokens. **No conservó el diseño.** |
| 3 | `gpt-image-1` + `input_fidelity=high` | OK en 46 s, 12.935 tokens. **Tampoco.** |

El boceto de prueba tenía cartera de botones, cinco botones, bolsillo de pecho,
cuello camisero y costuras de manga. Las dos veces volvió convertido en una
túnica lisa de cuello barco.

**El camino determinista de boceto conserva todo**, en 320 ms y gratis.

### La cuarta llamada, ya con el selector puesto

Se lanzó por el HTTP real —token firmado, `POST /api/trials` con
`method: "ai"`, sondeo hasta `completed`— sobre el **boceto del propio
usuario**, un croquis de vestido de noche, con tafetán de seda burdeos:

| | Tiempo | Coste | Resultado |
|---|---|---|---|
| IA generativa | 32 s | 3.225 tokens | Vestido fotorrealista, **con otro diseño** |
| Retexturizado | 1,7 s | gratis | Silueta exacta, **pero pinta también a la modelo** |

Dos cosas que solo se ven con un dibujo real:

1. **El reintento de `input_fidelity` funciona.** Había una prueba fallida en la
   base, de código anterior al arreglo, con el 400 del mini. Con el código de
   ahora la misma petición sale adelante.
2. **La IA vuelve a cambiar el diseño, y esta vez es más engañoso**: el croquis
   es palabra de honor, sin mangas, con drapeado cruzado en el pecho; volvió con
   cuello redondo cerrado y manga larga. La imagen es preciosa, y por eso
   engaña: no se ve que está mal si no tienes el boceto al lado. La comparación
   lado a lado deja de ser un adorno.

---

## Errores conocidos y limitaciones

| # | Descripción | Impacto | Plan |
|---|---|---|---|
| 48 | **El modelo a veces pinta cosas que no están en la prenda.** Desde el 10/11/2026, la ropa de más que no tiene los colores de la prenda (unas mangas largas verdes bajo una camiseta roja) se detecta y se quita donde tapaba piel, con aviso. Lo que sigue pasando: un collar, un cordón o un cinturón DENTRO de la prenda, o ropa inventada del mismo color que ella. | Medio | «Otra variante» vuelve a generarla con otra semilla (gasta una prueba de la cuota). |
| 42 | ~~**La generación con éxito por la aplicación entera no se ha podido ver todavía.**~~ **RESUELTO** con el token del usuario: su prueba y una repetición por la API salieron completas. Las dos pruebas reales se hicieron con un script, y la conservación se verificó sobre sus salidas; por la API y la interfaz solo se llegó al error de cuota, porque sin cuenta son dos pruebas al día y se gastaron midiendo. | Alto | Con `HF_TOKEN` (cuenta gratuita) o al día siguiente: lanzar una prueba desde `/probador` y mirarla. |
| 43 | **Cuota gratuita pequeña**: ~2 pruebas al día sin cuenta. Con cuenta gratuita, más, pero sigue siendo una cuota diaria compartida por todos los usuarios de la instalación. | Medio | Suficiente para una demostración. Para un uso real, cuenta PRO de Hugging Face o un servidor con GPU propio. |
| 44 | **La prenda sale más blanda que el resto de la foto** en fotos grandes: el modelo trabaja a 864 px de alto y la foto se conserva a su resolución. El encuadre de la persona lo reduce, no lo elimina. | Medio | Es el límite del modelo. |
| 45 | **El analizador de personas es de uso no comercial** (pesos derivados de SegFormer de NVIDIA). | Bajo | Vale para el proyecto universitario. Para venderlo, otro analizador: MediaPipe Selfie Multiclass (Apache-2.0) está medido (Ep12-Hu6, 05/12/2026, 0,967 en la ropa), pero tiene una sola clase de ropa; falta separar arriba, abajo y vestido antes de cambiarlo. |
| 46 | **La foto sale del servidor** hacia un Space público de Hugging Face. Se avisa en pantalla antes de subirla, y se guarda aquí sin metadatos. | Medio | Asumido y dicho. La alternativa es alojar el modelo. |
| 47 | **Las pruebas de tela antiguas siguen con los defectos de su momento** (el vestido negro con los bloques junto al torso). Se decidió no reescribir el historial. Como el probador usa la imagen guardada, una prueba vieja lleva sus defectos a la persona. | Bajo | Desde el 12/11/2026, «Repetir con el motor de hoy» en la comparación (Ep9-Hu6): sale ya con el motor corregido y la antigua se conserva. |
| 39 | **El aporte visible de la IA al render es pequeño.** Con el bloqueo, la prenda está garantizada, pero de la IA solo entra la textura fina donde coincide. En la prueba real sobre la camiseta coincidió en un 17% — y el modelo había vuelto a devolver la ESPALDA de la camiseta. | Medio | Es el límite de la API: sin condicionamiento estructural no hay más que tomar sin arriesgar la prenda. Un proveedor con ControlNet de profundidad (ver «Próximos pasos») lo cambiaría. |
| 40 | **Una prueba con IA sobre una foto grande tarda más de un minuto** (71 s en 2048 px). El render determinista ya se optimizó: de 13,5 s a 3,3 s en 3 MP, con el mismo resultado (diferencia máxima de 4 niveles sobre 255). | Bajo | El corte del sondeo se subió a 150 s. Casi todo el minuto es la llamada al modelo. |
| 41 | ~~**Los mosaicos IA de las telas de demostración viejas exageran la trama** (la franela sale como cestería).~~ **RESUELTO el 05/12/2026 (Ep6-Hu12), sin IA:** `scripts/suavizar_trama.py` atenúa el detalle de cinco mosaicos (popelines, franela, tafetán y lino terracota) hasta el contraste fino de las telas lisas reales; la junta no se mueve. | — | El denim (0,264) sigue con aspecto de cestería; no hay tela real con la que medirlo. |
| 37 | ~~**Los mosaicos fotográficos solo están hechos para 3 de las 12 telas**~~ **RESUELTO**: el usuario los generó todos. Y el script tenía un fallo grave, ya corregido: borraba la foto de catálogo. Texto original: (tafetán, denim y vichy). Las otras nueve siguen siendo procedurales. | Medio | `python -m scripts.telas_fotograficas --aplicar`. Son 9 llamadas, ~27.000 tokens, una sola vez. |
| 38 | **La síntesis del mosaico no siempre acierta el ligamento.** El tafetán volvió con una trama más gruesa de lo que es una seda de 90 g. | Medio | La ficha ya le da gramaje y ligamento; falta iterar el texto de `_instruccion` y medir. O fotografiar el rollo real, que sigue siendo mejor. |
| 35 | ~~**La sombra proyectada de una prenda entra en el recorte y se pinta.**~~ **RESUELTO, y no era una sombra.** Medido, el manchón tiene brillo 235 y el fondo 223: es MÁS claro. Era el degradado del ciclorama, no una sombra. | — | El fondo se modela con una superficie cuadrática ajustada al marco, de forma robusta, en vez de con un color de las esquinas. Cobertura de la camiseta 0,613 → 0,520; el boceto no se mueve. |
| 36 | ~~**En el croquis, la tela invade el escote y los hombros desnudos.**~~ **YA NO APLICA**: la tela no se pinta sobre el dibujo desde el 2026-10-01. La exclusión de figura acierta con el pelo, la cara y los brazos, pero el pecho descubierto queda dentro del recorte. | Medio | Se probó detectar la piel pálida por TONO (10–45°, saturación 0,06 frente a 0,023 del corpiño): agujereaba la falda, cuyo sombreado tiene zonas cálidas. Exigir que estuviera unida a la figura tampoco: el brazo baja pegado al vestido. Hace falta un modelo aprendido de análisis de personas, o que el usuario retoque la máscara. |
| 30 | **El camino generativo no conserva el diseño** — pero su SALIDA ya sí, por el bloqueo estructural. Medido **siete** veces, la última devolvió la espalda de la camiseta: los dos modelos, con `input_fidelity=high`, una camisa y un vestido, y las dos últimas **partiendo del retexturizado ya correcto y pidiendo solo pulir**. Rediseña igual. Es una limitación del modelo, no de la integración. | Alto | Por eso la IA es opt-in y el camino por defecto es determinista. La interfaz lo advierte. Si aparece un modelo que sí lo conserve, es cambiar `OPENAI_IMAGE_MODEL`. |
| 34 | ~~**En un croquis de moda, el recorte pinta también a la modelo.**~~ **RESUELTO.** La máscara es «todo lo que no es fondo», y en un dibujo de figurín eso incluye la cara, el pelo y los brazos, que salen del color de la tela. Se vio con el boceto del usuario. | — | Se separa por saturación: el lápiz es acromático (0,02) y la figura no (0,10+). Con salvaguarda: si lo detectado pasa del 30% del recorte es una prenda de color, no una persona, y no se quita nada. Medido: el croquis pierde un 4,3%; la fotografía de camiseta, 0,0%. |
| 31 | **El retexturizado no cambia cómo CAE la tela.** Si la foto es de un vestido fluido, una lona rígida caerá como el vestido: los pliegues son los de la foto. | Medio | Es el límite de la técnica. Simular el tejido es otro problema y bastante mayor. Se dice en la portada. |
| 32 | **Los mosaicos del catálogo son generados, no fotografías de tela real.** Son creíbles y seamless por construcción, pero no son telas de verdad. | Medio | Para el producto real, la tienda aliada fotografía sus rollos y se recorta un cuadrado limpio. Sale mejor y es gratis. |
| 33 | ~~El volumen de un boceto es inventado.~~ **RETIRADO**: la tela ya no se pinta sobre el dibujo. | — | — |
| 50 | **Sin borrar la prenda vieja pueden quedar restos de ella**: medido el 20/11/2026 en la prueba 31, la manga de una camiseta blanca bajo un vestido sin mangas. **Desde el 20/11 se detecta y se avisa** (mismo color Y mismos pliegues que la foto); no se rellena, porque debajo no hay piel en ninguna imagen. | Medio | «Otra variante»; o `VTO_ERASE_FIRST=true`, que recorta las prendas más grandes que la vieja. |
| 51 | **El encuadre por prenda solo existe para la parte de arriba.** Para la de abajo no había en el taller ninguna prenda con la que medir si el modelo trabaja bien sin ver la cabeza. Y una prenda de arriba más larga que el cuadro (un abrigo) sale cortada: se detecta y se avisa. | Bajo | Subir un pantalón o una falda y medirlo. |
| 52 | **Donde la prenda vieja era mucho más grande que la nueva, el fondo es reconstruido**, no real: continúa las franjas de alrededor y queda borroso si el hueco es grande (pruebas 33, 34, 36). Desde el 20/11/2026 ya no se cuela ahí el fondo inventado por el modelo, pero el relleno de Telea sigue emborronando fondos con textura (ladrillos, monitores). | Bajo | Un modelo de relleno aprendido (LaMa, Apache 2.0) en CPU lo mejoraría; sin medir. |
| 54 | **El modelo no reproduce prendas de forma compleja**: un vestido de noche con hombros caídos, corte sirena y cola sale como un palabra de honor en línea A a media pierna, con cualquier parámetro (medido el 12/11/2026 en cuatro configuraciones). Las camisetas y una chaqueta corta sí salen fieles. | Alto | Medir otro modelo de prueba virtual, gratuito, con el mismo vestido; `ModeloDePrueba` permite añadirlo sin tocar el resto. |
| 55 | **El modelo dibuja a la persona más delgada.** Los brazos ya conservan su ancho, pero la prenda cae holgada sobre un torso más estrecho que el real. | Medio | Depende del modelo. |
| 53 | **Las pruebas 22 y 24, anteriores al 10/11, no guardan la salida del modelo**: no se pueden recomponer, y se ven con los defectos de entonces. | Bajo | Repetirlas desde `/probador`. |
| 49 | **La prenda generada de un boceto es una interpretación, no un calco.** `images.edit` no tiene condicionamiento estructural. Medido con UN boceto (un vestido a lápiz): fiel las tres veces. Sin medir: bocetos a color, planos técnicos, prendas con botones o bolsillos. | Medio | Se enseña junto al dibujo, con el parecido de silueta y un aviso por debajo de 0,72; «Otra variante» vuelve a pedirla. El parecido solo mide el contorno. |
| 27 | **Una prenda casi del color del fondo no se puede recortar**, y no es cuestión de ajustar el umbral. Medido: fondo (217,218,212) contra tela en sombra (217,217,217). | Alto | Se detecta y se avisa. La solución es una fotografía sobre fondo que contraste. |
| 24 | ~~El probador con cámara no se ha probado con una persona real.~~ **RETIRADO**: la cámara se sustituyó por el probador por fotos. | — | — |
| 25 | ~~El probador con cámara no tiene oclusión.~~ **RETIRADO** con la cámara. En el probador por fotos, una mano delante de la prenda conserva sus píxeles originales. | — | — |
| 15 | **`BackgroundTasks` no sobrevive a un reinicio.** Lo que estaba en marcha no termina. ~~Y se quedaba en `processing` para siempre.~~ **Desde el 14/11/2026** el arranque lo da por fallido con un mensaje para volver a lanzarlo. | Bajo | Con varios procesos haría falta una cola. |
| 4 | ~~Los tests usan SQLite, no PostgreSQL.~~ **RESUELTO el 12/11/2026 (Ep2-Hu9)**: con `TEST_DATABASE_URL` corren contra PostgreSQL, en el esquema `pruebas_automaticas` construido con `alembic upgrade head`; las 161 pasan (~195 s). Por defecto sigue siendo SQLite, con las claves ajenas activadas. | — | Ver CLAUDE.md, «Ejecutar pruebas». |
| 5 | **El proyecto está dentro de OneDrive.** | Medio | Mover a `C:\dev\` o excluir `node_modules` y `.venv`. |
| 20 | ~~**Las imágenes de Docker nunca se han construido.**~~ **RESUELTO el 02/12/2026 (Ep2-Hu6)**: construidas y probadas por el puerto 3000. | — | — |
| 8 | ~~Sin límite en el login.~~ **RESUELTO el 14/11/2026**: 5 fallos por dirección y cuenta, 20 por dirección, en 15 min. Lo que sigue: el resto de la API no tiene límite, y detrás de un proxy (el nginx de Docker) todas las peticiones llegan con la dirección del proxy: habría que arrancar uvicorn con `--forwarded-allow-ips`. | Bajo | Antes de exponerla públicamente. |
| 10 | ~~**El token se guarda en `localStorage`.**~~ **RESUELTO el 12/11/2026 (Ep5-Hu6)**: la sesión del navegador va en una cookie `httpOnly`, SameSite=Lax y `Secure` en producción; «Salir» la borra desde el servidor. Lo que sigue: el JWT no se revoca (si alguien lo copió, vale hasta que caduca). | Bajo | Lista de revocación si algún día hace falta. |
| 11 | **Cualquier usuario registrado puede dar de alta y editar telas DEL CATÁLOGO** por `/api/fabrics`. No existe la figura de administrador. Las telas propias de cada taller (`/api/my-fabrics`, 12/11/2026) sí son privadas, y por el camino del catálogo no se ven ni se tocan. | Bajo | Columna `is_admin` (historia Ep12-Hu3). |
| 56 | ~~**Una foto de tela subexpuesta da un mosaico gris.**~~ **RESUELTO el 14/11/2026 para estampados**: casilla «El fondo de la tela es blanco o crudo». En una lisa sigue sin haber referencia de blanco. | Bajo | — |
| 14 | ~~**El registro no verifica que el buzón exista.**~~ **RESUELTO el 12/11/2026 (Ep5-Hu7)**, con una condición: sin `SMTP_HOST` en `backend/.env` el correo no sale, y el enlace queda en el registro del servidor. Para enviarlo de verdad hay que configurar una cuenta (Gmail con contraseña de aplicación vale). | Medio | Configurar el SMTP. Las cuentas que entran con Google (Ep5-Hu5, 02/12/2026) llegan ya verificadas. |

---

## Decisiones técnicas

### De esta etapa

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| **Un boceto pasa por la IA UNA vez, para convertirse en prenda; las telas, deterministas** (2026-10-01) | Pintar la tela sobre el dibujo; o pedirle a la IA la prenda con cada tela | Pintar sobre el dibujo era exacto y no servía a nadie. Pedir prenda Y tela a la vez ya había fallado (fila siguiente). Pidiendo solo la prenda, con el modelo de precisión, salió fiel tres de tres; y al generarla una vez, comparar telas sigue significando algo. |
| ~~El camino por defecto es determinista, también para bocetos~~ (sustituida por la anterior) | Mandar los bocetos a la IA | Se midió con llamadas reales: dos modelos, con y sin `input_fidelity=high`, y las tres veces el modelo devolvió una prenda distinta. Para un producto que promete «mira TU diseño con otra tela», eso es el resultado equivocado — y encima se cobraba por él. |
| **La IA se queda, pero como opción** | Quitarla | Sabe hacer algo que la otra vía no puede: convertir un dibujo de líneas en una imagen fotorrealista. Eso tiene valor real; lo que no tiene sentido es que sea el camino por defecto de un producto cuya promesa es la fidelidad al diseño. |
| **Retexturizado en vez de generación, para fotos** | Generar la imagen con IA | Tres razones, y la tercera es la que manda: es gratis, es cien veces más rápido, y es **determinista**. Comparar cuatro telas lado a lado solo significa algo si lo único que cambia entre las cuatro es la tela. Un modelo generativo redibuja el corte en cada llamada. |
| **Dividir el brillo entre el brillo propio de la prenda** | Multiplicar la tela por el brillo | Multiplicar mezcla forma y color: una prenda azul marino deja la tela nueva oscura, y una blanca la deja plana. Dividiendo, lo que queda es solo la forma. |
| **Multiplicar en luz lineal** | Multiplicar en sRGB | Los valores de un PNG llevan una curva encima; multiplicar sobre ellos no multiplica luz y las sombras salen más oscuras de lo que deberían. Cuesta dos funciones. |
| **Desenfoque y reescalado en coma flotante** | Usar los filtros de Pillow | Pillow trabaja en enteros de 0 a 255. Sobre una imagen no se nota; sobre un campo del que se calcula el gradiente, los escalones de 1/255 son casi toda la señal. Síntoma: el estampado troceado en moaré. **Se cometió dos veces**: la segunda al optimizar, cuantizando antes de ampliar. |
| **Derivar en pequeño y ampliar el gradiente** | Ampliar el campo y derivar | Un gradiente de un campo de frecuencia muy baja también es de frecuencia muy baja, así que ampliarlo no inventa nada. Derivar algo ya interpolado, sí. |
| **Limpiar el ruido en la DECISIÓN, no en el resultado** | Apertura morfológica sobre la máscara | La apertura arregló el contorno dentado de la chaqueta y **se comió el 7% de la camiseta blanca**: erosionar borra lo fino, y lo fino era prenda. Suavizando el mapa de distancias antes de umbralizar, los picos desaparecen y la cobertura no se mueve. |
| **Cierre morfológico + tapado de cavidades** | Solo cierre | El cierre sella la boca del túnel y deja la cavidad detrás, que sale como un agujero en mitad de la prenda. |
| **El recorte se calcula al subir y se guarda** | Calcularlo al probar | Se necesita idéntico para cada tela. Guardándolo, probar diez telas son diez multiplicaciones en vez de diez recortes. |
| **La escala del estampado se mide sobre la PRENDA** | Sobre la imagen | Con la imagen, la misma tela cambiaría de tamaño según el margen que tuviera la foto, y dos pruebas de la misma prenda dejarían de ser comparables. |
| **El mosaico se repite sin espejar** | Espejar para ocultar las uniones | Espejando, una raya se convierte en un galón en cada unión. En confección la dirección del hilo es un dato real. |
| **Dos imágenes por tela: foto y mosaico** | Una sola | La foto de catálogo lleva orillo y dobleces; repetirla sobre una camisa los mete cuarenta veces. |
| **`fabrics` aparte de `garments`** | Una tabla con un campo «tipo» | Son inventario de una tienda de telas y ropa para probarse delante del espejo. En una tabla, la mitad de las columnas estarían siempre vacías. |
| **El motor lanza su propio error** | Reutilizar `ValidationError` de servicios | Creaba un ciclo de importación que solo reventaba según el orden de carga. El ciclo era el síntoma; el problema es que una capa de abajo conocía la de arriba. |
| **Un fixture `autouse` que apaga la IA en los tests** | Confiar en no ejecutar esos tests | La suite lee el `.env` real. Con `AI_PROVIDER=openai` puesto —que es lo normal mientras se trabaja en esa parte— 71 tests × decenas de ejecuciones al día generarían imágenes facturadas. |
| **Claves ajenas activadas en SQLite** | Dejar el valor por defecto | SQLite las trae desactivadas, así que los tests no validaban ninguna restricción de integridad. Se descubrió porque borrar una prenda dejaba sus pruebas vivas solo en los tests. |
| **Un reintento, y solo uno** | Ninguno, o varios | Si la API rechaza `input_fidelity` con un 400, se reintenta sin él. Un 400 se rechaza antes de generar imagen, así que es gratis; y una lista de qué modelo admite qué caducaría con el siguiente modelo. |
| ~~`gpt-image-1-mini` por defecto~~ **SUSTITUIDA**: hoy `gpt-image-2.5-sunburst` (ver CLAUDE.md, «La IA», defecto 1) | El modelo completo | Se eligió por coste, y resultó ser el único que rechaza `input_fidelity`: todas las llamadas salían sin fidelidad sin que se notara. |
| **202 al crear una prueba** | 200 síncrono | El motor determinista tarda medio segundo y el generativo cuarenta y cinco. Con dos contratos distintos, el frontend tendría que saber qué motor va a correr antes de pedirlo. |

### Anteriores, todavía vigentes

| Decisión | Motivo |
|---|---|
| Monolito modular por capas | Con un dominio poco conocido, los límites de servicio se pondrían mal. |
| SQLAlchemy síncrono | Consultas triviales; más simple de depurar y testear. |
| `create_all` fuera del arranque | Dos fuentes de verdad para el esquema divergen en silencio. |
| `PyJWT` sobre `python-jose` | Mantenimiento irregular e historial de CVEs. |
| HS256 fijado en código | Un algoritmo configurable se puede degradar a `none`. |
| 404 en recursos ajenos | Un 403 confirma que el recurso existe. |
| ~~Token en `localStorage`~~ Cookie `httpOnly` desde el 12/11/2026 (Ep5-Hu6) | Un script inyectado no puede leerla. Ver #10. |
| `image_key` en BD, `image_url` en la API | Migrar a S3/R2 no obliga a reescribir filas. |
| Enums como `VARCHAR` sin CHECK | Añadir un valor a un ENUM nativo exige `ALTER TYPE`. |
| `bcrypt` directo | passlib 1.7.4 falla con bcrypt ≥ 4.1. |
| `fetch` nativo sobre axios | No aporta nada que necesitemos. |
| React 18, Tailwind v3 | Ecosistema compatible sin fricción. |
| Blanco y negro sin acento | El problema era el contraste bajo, no la falta de color. |

---

## Próximos pasos

**El probador sobre personas se midió y se corrigió el 10/11/2026** (ver arriba y
[docs/diagnostico-probador-2026-11-10.md](docs/diagnostico-probador-2026-11-10.md)).
Lo que queda de él, por orden:

- **Un banco fijo de fotos y prendas** con sus salidas crudas guardadas, para
  medir cada cambio de la composición sin cuota. Ya se puede: las pruebas
  guardan la salida del modelo. Hoy son tres fotos y cuatro prendas.
- **Medir de manga larga a manga corta** (limitación #50) y **una prenda de
  abajo** (#51): no había con qué.
- **Lo que el modelo inventa dentro de la prenda** (#48): sin solución aún.
- **Medir otro modelo con el vestido de noche** (limitación #54). Ya no es «solo
  si no basta»: el 12/11/2026 quedó medido que este no reproduce prendas de
  forma compleja. `ModeloDePrueba` permite añadirlo sin tocar el resto; tiene
  que ser gratuito, y el banco de salidas crudas sirve para compararlos.

0. **Medir la generación de prendas con más bocetos**: a color, planos
   técnicos, y prendas con botones, bolsillos o cuello, que es donde el modelo
   fallaba antes. Hoy está medida con un solo vestido a lápiz.
1. **Probar el probador con más fotos reales**: posturas cerradas, prendas de
   abajo y manga larga, que todavía no se han medido. La cuenta gratuita de
   Hugging Face dio ocho pruebas el 10/11/2026 y la novena falló por cuota
   agotada; con 50 pasos el tope puede ser menor que con 30.
2. **Acabados sin IA generativa, gratis**: mapas de relieve y de brillo por
   tela, calculados desde su mosaico —como los configuradores profesionales—.
   El usuario descartó pagar Fal.ai o Replicate.
3. ~~Rematar el escote en el croquis~~ (ya no aplica: ver #36).
4. **Fotografiar telas reales.** Un cuadrado limpio de cada rollo mejora el
   resultado más que cualquier ajuste del motor, y es gratis. Desde el
   12/11/2026 lo puede hacer el propio usuario desde «Mis telas».
5. **Probar con prendas, bocetos y personas reales de un taller.** Lo que hay
   está medido contra ocho prendas y dos fotos de persona.
6. **La conversión prueba→compra.** El Vision Board la pone como métrica y hoy
   no se mide nada. Un botón de «pedir esta tela» con su referencia sería el
   primer paso, y cierra el círculo del producto.
7. ~~**Acceso con Google**~~ hecho el 02/12/2026 (Ep5-Hu5) y probado de punta a punta el 07/12/2026 con un cliente OAuth real (Done).
8. **3D y móvil, cuando el profesor diga qué espera** (ver 14/11/2026). La PWA
   está hecha; falta publicarla con `https` para instalarla. Leffa se midió
   el 02/12/2026 y se descartó (ver arriba).
   Después: material 3D por tela y visor → caída simulada.
