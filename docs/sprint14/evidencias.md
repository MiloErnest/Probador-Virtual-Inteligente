# Sprint 14 — Evidencia de cada historia

Lo que se comprobó, con qué y cuándo, para copiarlo en la tarjeta de Trello.
Cada historia la pasa a Done el equipo, no quien la construyó. Lo que no se
cumple se dice tal cual.

---

## Ep13-Hu7 · Un antecedente nacional académico y verificado

**Hecho el 05/12/2026.**

| Dato | Valor comprobado |
|---|---|
| Título | Clotheme Web: Probador virtual y asesor de tallas |
| Autor | Marín Grajales, Juan Esteban |
| Directora | López Herrera, Diana Margot |
| Año | 2022 |
| Tipo | Trabajo de grado de pregrado, Ingeniería de Sistemas |
| Universidad | Universidad de Antioquia (Medellín) |
| Enlace permanente | <https://hdl.handle.net/10495/25896> |

- **Se abrió:** el registro del repositorio institucional de la Universidad de
  Antioquia, el 05/12/2026; de ahí salen todos los datos de la tabla y el
  resumen (37 páginas, PDF de 742 KB en acceso abierto).
- **Qué aporta:** confirma que en Colombia ya se construyen probadores
  virtuales como aplicación web progresiva (la misma forma que este proyecto),
  pero pensados para quien COMPRA la prenda. El nuestro es para quien la
  fabrica y tiene que elegir la tela: esa es la diferencia que justifica el
  proyecto.
- **Entra en el documento:** párrafo en «Antecedentes nacionales», fila en la
  matriz de antecedentes y referencia en APA. Aplicado al generador con
  `Trello-TRAMA/documento/parche_ep13hu7.py`. **Ya está en el documento:**
  versión v11 (05/12/2026), **445 páginas**, en `Talleres` como
  «(formato guía) v11.docx». El párrafo está en la página 23; la matriz pasa
  de 60 a 61 fuentes. Comparada con la v10 palabra por palabra, solo cambian
  esas tres cosas.
- **Ojo:** el párrafo lo redactó el asistente; el equipo puede reescribirlo
  con sus palabras.
- **Descartados:** la tesis de maestría de EAFIT sobre realidad aumentada y
  compra de ropa en línea no se pudo abrir (el repositorio bloquea el acceso
  automático), así que no entra: el criterio exige haberla leído.

---

## Ep10-Hu7 · Medir la generación con más tipos de boceto

**Bocetos generados por el usuario el 05/12/2026**, más los dos anteriores. Los
datos salen de la base de datos (`garment_uploads`: `similarity` y
`tokens_used`); la imagen, de `storage/uploads`.

| Boceto | Tipo | Detalles difíciles | Parecido de silueta | Tokens | Resultado |
|---|---|---|---|---|---|
| Vestido (01/10) | Figurín a lápiz | Drapeado cruzado, sirena, cola | **0,881** | 3.386 | Fiel |
| camiseta 2 (08/10) | Lámina técnica con 4 vistas | Cuello mao, 4 botones, canesú | **0,359** | 4.392 | Prenda fiel; el número no (ver abajo) |
| Saquito (05/12) | **Plano técnico** | **Cruzado con 8 botones, solapa**, mangas abullonadas, bolsillos | **0,791** | 3.640 | Fiel |
| Pantalones (05/12) | **Plano técnico** | **Botón de cintura**, pinzas, bolsillos | **0,753** | 2.421 | Fiel |
| vestido normal (05/12) | **Boceto a color** | Escote cruzado, cintura drapeada, falda larga con vuelo | **0,923** | 4.371 | Fiel, y conserva su violeta |

Imagen: [`evidencia/ep10-hu7-bocetos.jpg`](evidencia/ep10-hu7-bocetos.jpg),
cada dibujo junto a la prenda que generó.

- **Botones y cuello**, que es donde el modelo fallaba antes: el saquito sale
  con sus ocho botones en dos filas, la solapa y los bolsillos de vivo; el
  pantalón, con su botón, las pinzas y los bolsillos. Los tres nuevos pasan
  el umbral (0,72) sin repetir la generación.
- **El único «fallo» es de la medida, no del modelo.** La lámina de «camiseta
  2» trae cuatro vistas de dos chaquetas; la IA dibujó bien la primera, pero el
  parecido compara su silueta con las cuatro a la vez y da 0,359. Recortando la
  lámina a esa vista sube a 0,85 (medido al preparar la demostración, ver
  `scripts/demo.py`). La imagen de ese caso queda guardada en la lámina.
- **El boceto a color** da el mejor parecido de los cinco (0,923) y la prenda
  sale en su color: cuando el boceto lo tiene, se respeta
  (`boceto_a_color`).
- **Los dos criterios se cumplen:** un boceto de cada tipo con su parecido
  anotado, y la imagen del único caso por debajo del umbral, guardada.

### Qué modelos se probaron antes de quedarse con OpenAI

Está en el historial del repositorio, con fecha:

- **Gemini (Google)**, commit `05df89c`, 06/09/2026: se construyó un proveedor
  con Gemini. El propio commit anota que su nivel gratuito NO incluye
  generación de imágenes: exige activar facturación. Se retiró el 14/09
  (`9b691b1`).
- **`gpt-image-1-mini` (OpenAI, el de gama baja)**: fue el primer modelo de
  OpenAI que se usó. Es el único que rechaza `input_fidelity` (la fidelidad a
  la imagen de entrada), así que todas sus llamadas salían sin ella. Se cambió
  por el modelo de edición de precisión (`e6a8d17`, «sacar al modelo
  generativo del camino de la geometría»; detalle en `CLAUDE.md`, «Los cinco
  defectos de implementación»).

---

## Ep6-Hu12 · Rehacer los mosaicos de demostración que exageran la trama

**Hecho el 05/12/2026, sin IA y sin coste.** Script: `backend/scripts/suavizar_trama.py`.

- **Cuáles exageran** (criterio 1): se midió el contraste fino de los 26
  mosaicos del catálogo. Las telas lisas reales de la tienda, sacadas de sus
  fotos, dan 0,016–0,020; estas cinco daban mucho más:

| Tela | Contraste fino antes → después | Junta antes → después |
|---|---|---|
| Popelín de algodón blanco | 0,042 → 0,020 | 1,08 → 1,07 |
| Popelín de algodón azul francia | 0,116 → 0,030 | 1,24 → 1,25 |
| Lino lavado terracota (la misma tela que el crudo, 0,088) | 0,136 → 0,088 | 1,34 → 1,34 |
| Franela de lana gris marengo (la «cestería») | 0,120 → 0,030 | 1,51 → 1,52 |
| Tafetán de seda burdeos | 0,172 → 0,030 | 1,63 → 1,64 |

- **Se rehacen diciendo antes lo que cuesta** (criterio 2): **0 USD**. Primero
  la vía gratuita, como pide el plan: se atenúa el detalle del propio mosaico
  con un desenfoque circular, sin llamar a ningún modelo. No hizo falta
  regenerar con IA.
- **Junta de cada mosaico nuevo** (criterio 3): en la tabla; todas por debajo
  del tope de 3,0 y prácticamente iguales a las de antes.
- Imagen: [`evidencia/ep6-hu12-antes-despues.jpg`](evidencia/ep6-hu12-antes-despues.jpg).
  Salida del script: [`evidencia/ep6-hu12-salida.txt`](evidencia/ep6-hu12-salida.txt).
- Los mosaicos viejos no se borraron (sus claves están en la salida). Las
  pruebas ya hechas conservan su imagen; las nuevas usan el mosaico nuevo.
- **Pendiente:** el denim (0,264) parece cestería y no sarga, pero el denim sí
  tiene relieve visible y no hay una tela real con la que medirlo; no se tocó.
  La demo publicada necesita `python -m scripts.demo exportar` para llevarse
  los mosaicos nuevos.

---

## Ep11-Hu7 · Cuota suficiente para un uso real

**Decidido el 05/12/2026:** [`cuota-probador.md`](cuota-probador.md). Cuenta
de pago del servicio (PRO de Hugging Face, 9 USD al mes, de ~10 a ~85 pruebas
al día) cuando haga falta; alojar el modelo en Modal (~0,006 USD por prueba)
solo por encima de unas 85 pruebas diarias. Hoy no se contrata nada.

---

## Ep11-Hu27 · Elegir el modelo que viste a la persona según la prenda

| Criterio | Estado |
|---|---|
| Solo si Ep11-Hu26 demuestra que el segundo modelo es mejor con vestidos | **No se cumple.** Leffa se midió el 02/12/2026 (Ep11-Hu26) y no reproduce mejor el vestido: su máscara deja la falda como una columna pegada a las piernas, y su API no admite otra. |
| Se elige por la categoría y la forma | **No se construye**, por lo anterior: con un solo modelo útil no hay entre qué elegir. |
| La prueba dice con qué modelo se hizo | **Hecho (05/12/2026):** la ficha de cada prueba del probador muestra «Modelo: FASHN VTON 1.5», a partir de lo que ya guarda la prueba (`try_ons.provider`). |
| Si un modelo no tiene cuota, se dice y se ofrece el otro | **A medias:** se dice (mensaje de cuota agotada de `fashn.traducir_error`, que explica cuándo se renueva y cómo tener más), pero no hay otro modelo que ofrecer. |

Esta historia no debería pasar a Done tal como está escrita: se propone
reescribirla o cerrarla con esta nota.

---

## Ep14-Hu9 · Auditoría de accesibilidad de todas las pantallas

**Pantallas públicas, auditadas el 05/12/2026** con axe-core 4.14 (reglas WCAG
2.0 y 2.1 A y AA, más buenas prácticas), en el servidor de desarrollo:

| Pantalla | Antes | Después |
|---|---|---|
| Inicio `/` | 1 moderado: `heading-order` (los pasos eran h3 bajo un h1) | Sin fallos |
| Telas `/telas` | 1 moderado: `heading-order` (cada tela era h3 bajo un h1) | Sin fallos |
| Entrar `/entrar` | Sin fallos | Sin fallos |
| Registro `/registro` | Sin fallos | Sin fallos |
| Página inexistente | Sin fallos | Sin fallos |

Ningún error crítico ni grave. Los dos moderados se corrigieron (los títulos
pasan a h2).

---

## Ep12-Hu6 · Un analizador de personas con licencia de uso comercial

**Búsqueda hecha el 05/12/2026.** El analizador actual (SegFormer B2 ajustado a
ropa, `app/probador/partes.py`) tiene el código con licencia libre, pero los
**pesos** derivan de SegFormer de NVIDIA, de uso no comercial. Lo que cuenta es
la licencia de los pesos, no la del código.

| Analizador | Licencia de los pesos | Etiquetas | ¿Sirve? |
|---|---|---|---|
| SegFormer B2 clothes (el actual) | NVIDIA Source Code License, **no comercial** | 18 (arriba, falda, pantalón, vestido, brazos, piernas…) | El que hay |
| FASHN Human Parser (SegFormer B4) | NVIDIA, **no comercial** | 18 | No |
| M2FP | CC BY-NC 4.0, **no comercial** | Muchas | No |
| SCHP (ATR / LIP) | Sin licencia declarada para los pesos | 18 / 20 | No: sin licencia no se puede usar |
| Sapiens (Meta) | Licencia propia con restricciones de uso | 28 | No para un producto sin revisión legal |
| PP-HumanSeg (OpenCV) | Apache-2.0 | 2 (persona / fondo) | No: no separa la ropa |
| **MediaPipe Selfie Multiclass** (Google) | **Apache-2.0** | 6: fondo, pelo, piel del cuerpo, piel de la cara, **ropa** (una sola clase), otros | **El único candidato** |

Fuentes: [MediaPipe Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter),
[su ficha en Hugging Face](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass)
(licencia apache-2.0, 16,4 MB, mIoU 77,2 % en 918 imágenes),
[PP-HumanSeg](https://huggingface.co/opencv/human_segmentation_pphumanseg),
y el análisis de licencias de un proyecto con el mismo problema
([techneissa/lightcraft#255](https://github.com/techneissa/lightcraft/issues/255)).

- **Criterio 1 (elegir uno con licencia comercial):** MediaPipe Selfie
  Multiclass, Apache-2.0.
- **Criterio 2 (medirlo contra el actual con las mismas fotos): hecho el
  05/12/2026**, con permiso del usuario para descargarlo. MediaPipe 1.3.0 en
  un entorno aparte (no es dependencia del proyecto) y su modelo oficial
  `selfie_multiclass_256x256.tflite` (16.371.837 bytes, el tamaño de su
  ficha). Las mismas 4 fotos de persona guardadas en la base, por los dos
  analizadores. Coincidencia (IoU) de cada clase con el analizador actual:

| Clase | Media | Rango en las 4 fotos |
|---|---|---|
| Ropa (todas las prendas juntas) | **0,967** | 0,941–0,988 |
| Persona entera | 0,962 | 0,934–0,991 |
| Pelo | 0,910 | 0,893–0,933 |
| Piel del cuerpo (brazos y piernas) | 0,818 | 0,689–0,878 |
| Cara | 0,676 | 0,554–0,825 |

  Tiempo por foto en este equipo: MediaPipe 0,33–0,47 s; el actual 0,9–2,6 s.
  La cara es lo que más difiere, y no es seguro cuál de los dos acierta: no
  hay una referencia etiquetada a mano.
- **Criterio 3 (qué falta para sustituirlo sin tocar el resto del
  probador): escrito y medido.** `conservar.py` necesita saber qué es ropa de ARRIBA, de ABAJO o
  VESTIDO, y MediaPipe tiene una sola clase de ropa. Se probó partirla por la
  cadera que da su detector de postura (`pose_landmarker_lite`, Apache-2.0,
  5,8 MB): con una línea recta, «arriba» coincide 0,67–0,90 con el actual y
  «abajo» 0,40–0,65, porque la camiseta baja de la cadera y el corte se la
  lleva al pantalón. Sustituir el analizador exige otra forma de separar las
  prendas (por color o por contorno, ya dentro de la ropa), y eso es trabajo
  nuevo, no un cambio de pieza.
- **Queda así (05/12/2026):** el equipo ajustó el alcance de la historia a lo
  que se podía cerrar en el Sprint 14 sin tocar el corazón del probador:
  «encontrar y medir» un analizador con licencia comercial, y dejar escrito
  qué falta para sustituirlo. Las tres cosas están hechas, y pasó a Done. Lo
  que falta —separar parte de arriba, parte de abajo y vestido dentro de la
  ropa de MediaPipe— queda anotado en la limitación 45 de
  `PROJECT_STATUS.md`; el probador sigue con el analizador actual, de uso no
  comercial. Scripts de la medición en
  [`medicion-mediapipe/`](medicion-mediapipe/); las máscaras, con fotos de
  personas, en `backend/storage/banco/mediapipe/` (no se versiona).

---

## Corrección de Ep6-Hu7 · La tela lisa fotografiada salía «como un cuadrado gris»

**Lo vio el usuario el 05/12/2026** en la demostración, desde el celular:
fotografió un jean con «Hacer foto de la tela» y la tela salió como un
cuadrado gris azulado y plano. La causa: de una lisa solo se tomaba el
COLOR (la mediana de la foto) y se ponía sobre una trama de tafetán
sintética. El color de un denim es la mezcla de su hilo azul y su hilo crudo;
sin los dos hilos, es gris.

**Ahora** (`app/textil/tela_propia.py`, `_lisa`): se busca la ventana más plana
de la foto —un cuarto del lado, sin pliegues—, se le quita todo lo más ancho
que el hilo (la luz y las arrugas) y ese grano se suma al color de la tela.
Si la foto tiene pliegues por todas partes, se toma solo el color y se avisa
de que se extienda la tela. Sin IA y sin coste.

![Antes y ahora](evidencia/tela-lisa-con-grano.jpg)

| Foto | Antes (contraste fino) | Ahora | Junta |
|---|---|---|---|
| Tela lisa verde, foto real de la base de desarrollo | 0,019 | 0,040 | 0,94 |
| Sarga tipo jean (sintética, la de la prueba) | 0,018 | 0,067 | 0,96 |

Con la foto entera, y no con la ventana más plana, la tela verde (enrollada en
remolino) salía con el remolino estampado en cada baldosa: por eso la ventana.

Pruebas en `tests/test_sprint14.py`: el grano se ve (más del doble de contraste
fino que antes), el color medio no cambia, no abre junta; con arrugas en toda
la foto avisa y no las estampa; una foto sin grano no sale como pintura.

**En la demostración:** el jean ya subido conserva su mosaico viejo. Al publicar
la versión nueva hay que volver a subir la foto.

---

## Corrección de Ep4 · La prenda fotografiada sobre un fondo con dibujo

**Lo vio el usuario el 05/12/2026** en la demostración: fotografió una camiseta
marrón sobre una colcha de rayas y curvas con «Hacer foto de la prenda» y, al
probarle el «Denim 12 oz índigo», la tela salió estampada también sobre la
colcha. El recorte supone un fondo liso: aprende su color del borde de la foto
y rellena desde ahí. Sobre la colcha, el borde se aparta 190 del fondo
modelado (las fotos reales sobre fondo liso, 1,7–4,1), el relleno no arranca
y la «prenda» era el 97 % de la foto.

**Ahora** (`app/textil/segmentar.py`, `_recorte_sobre_fondo_con_dibujo`): si
el fondo tiene dibujo, el centro de la foto se da por prenda y el marco por
fondo, y GrabCut separa el resto por color. Se le da también el color de la
prenda —el más frecuente de la mitad central que no abunda en el marco—: sin
eso, 3 de cada 8 ejecuciones se dejaban fuera los hombros. Con eso, 10 de 10
semillas aleatorias dan el mismo recorte, en 1,7 s.

![Antes y ahora](evidencia/prenda-sobre-fondo-con-dibujo.jpg)

La foto es la del usuario, recortada de su captura de pantalla (720 px). El
«94» se sigue adivinando bajo la tela: es el sombreado de la foto, que el
motor conserva a propósito (los pliegues), y el estampado blanco también es
luz para él.

Pruebas en `tests/test_sprint14.py`: una camiseta sintética sobre rayas de
colores con blanco se recorta con IoU > 0,9, el número blanco del pecho queda
dentro, y dos recortes de la misma foto son idénticos. Las fotos sobre fondo
liso no pasan por aquí: las ocho reales siguen por el camino de siempre.

---

## Ep3-Hu10 · Fotografiar la tela y la prenda con la cámara del celular

**Aceptada el 05/12/2026, probada en Android.** El último criterio pedía un
Android y un iPhone; el equipo no tiene iPhone y decidió dejarlo en «Probado
en un teléfono Android» (cambiado en la tarjeta y en el tablero). Lo probó
Camilo en su Android, con Brave, en la demostración publicada: «Hacer foto de
la tela» en Mis telas y «Hacer foto de la prenda» en el taller abren la cámara
trasera, y la foto entra por el mismo campo que «Seleccionar archivo», con sus
avisos. Con fotos hechas así se subieron una tela (el jean) y una prenda (la
camiseta de la colcha), que destaparon los dos arreglos de arriba.

![Hacer foto en Android](evidencia/ep3-hu10-android.jpg)

---

## Ep13-Hu3 y Ep13-Hu4 · Comentarios en las tarjetas y el documento

- **Ep13-Hu3**, comprobado el 05/12/2026 por la API de Trello: las 154
  historias tienen el comentario de los tres integrantes, cada uno desde su
  cuenta, con su voto y su razón (504 comentarios en total).
- **Ep13-Hu4**: el documento con la estructura de la guía está regenerado con
  los Sprints 1 a 13 (v12, 448 páginas): cada historia con su ficha, su
  votación y su tarjeta, cada sprint con la captura del tablero fechada.

---

## Ep14-Hu3 · Saber sin ver la pantalla cuándo termina una prueba

**Probado con NVDA el 05/12/2026** en la comparación, en Bocetos y en el
probador, el criterio que faltaba. Lo que dijo NVDA, copiado de su registro de
voz, está en [`nvda-avisos.txt`](nvda-avisos.txt), y el recorrido completo en
[`../auditoria-accesibilidad.md`](../auditoria-accesibilidad.md), apartado 3.
Las tres pantallas anuncian «en marcha» al empezar; la comparación anuncia
«lista» al terminar, y Bocetos y el probador anuncian el fallo con su motivo,
porque se probaron con la IA apagada para no cobrar.
