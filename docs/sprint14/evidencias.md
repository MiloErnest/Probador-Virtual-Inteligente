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
  `Trello-TRAMA/documento/parche_ep13hu7.py`; sale en la próxima versión del
  documento (Ep13-Hu8).
- **Qué falta:** el texto del párrafo es un borrador; el equipo lo reescribe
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

Imagen: [`evidencia/ep10-hu7-bocetos.jpg`](evidencia/ep10-hu7-bocetos.jpg),
cada dibujo junto a la prenda que generó.

- **Botones y cuello**, que es donde el modelo fallaba antes: el saquito sale
  con sus ocho botones en dos filas, la solapa y los bolsillos de vivo; el
  pantalón, con su botón, las pinzas y los bolsillos. Los tres nuevos que
  pasan el umbral (0,72) lo pasan sin repetir la generación.
- **El único «fallo» es de la medida, no del modelo.** La lámina de «camiseta
  2» trae cuatro vistas de dos chaquetas; la IA dibujó bien la primera, pero el
  parecido compara su silueta con las cuatro a la vez y da 0,359. Recortando la
  lámina a esa vista sube a 0,85 (medido al preparar la demostración, ver
  `scripts/demo.py`). La imagen de ese caso queda guardada en la lámina.
- **Falta un boceto a color.** Es el único tipo del criterio 1 que no se ha
  medido; hace falta generar uno.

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
