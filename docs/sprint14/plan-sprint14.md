# Sprint 14 — Cómo se construye

Escrito el 5 de diciembre de 2026, al día siguiente de la sustentación.

## 1. Por qué hay un Sprint 14

En la sustentación del 4 de diciembre el profesor revisó el documento y el
tablero, encontró más de veinte errores de documentación y pidió volver a
presentar con **todas las historias de usuario terminadas, el 3D incluido**.
Puso además dos reglas de redacción para todo el backlog:

- Ninguna historia lleva «gestión» ni «gestionar».
- El «quiero» empieza por una acción: «quiero girar…», «quiero diseñar…»; no
  «quiero que se haga…» ni «quiero un documento…».

Las dos reglas ya están aplicadas: 73 historias reescritas en Trello y en el
documento del proyecto (versión 10), y ninguna tarjeta abierta dice «gestión».

**Objetivo del sprint:** terminar las 33 historias que no están en Done,
llevar el 3D a la aplicación como herramienta para elegir la tela y cerrar el
documento con el proyecto completo.

**Fechas:** del lunes 7 al viernes 11 de diciembre de 2026. Si la nueva
presentación cae antes del viernes, manda el orden de prioridad de la §7.

## 2. El punto de partida

| Lista de Trello | Historias |
|---|---|
| Done (Hecho) | 121 |
| Testing | 5 |
| In Progress (en proceso) | 7 |
| To Do (por hacer) | 8 |
| Product Backlog Priorizado | 9 |
| Product Backlog | 4 |
| **Total** | **154** |

Lo que ya funciona y no se toca salvo para corregir un fallo: el catálogo de
telas, Mis telas, el taller con la prueba de telas, la comparación lado a
lado, los bocetos, el probador sobre la foto de una persona, los pedidos, la
aplicación instalable (PWA), la accesibilidad (Ep14) y la demostración
publicada en Hugging Face. Hay 266 pruebas automáticas y pasan todas.

## 3. Cómo se trabaja

- **Planning Poker** el lunes, solo para las historias que aún no tienen
  votación. Cada integrante comenta su voto en la tarjeta desde su propia
  cuenta (Ep13-Hu3).
- **Captura del tablero** al empezar (lunes) y al cerrar (viernes), con la
  fecha visible.
- **Una historia pasa a Done** cuando cada criterio de aceptación está
  comprobado y anotado en la tarjeta, con su evidencia (capturas con la hora
  del equipo, archivo, commit o medida). Lo decide el equipo, no quien la
  construye. Un criterio que no se cumple se dice tal cual en el comentario.
- **Código:** cada historia, en commits pequeños sobre `main`, con el mensaje
  en español y el identificador de la historia. El 3D va en su propia rama,
  `sprint14-3d`, porque se construye a la vez que el resto, y se fusiona en
  `main` cuando se haya revisado criterio por criterio. Repositorio:
  `MiloErnest/Probador-Virtual-Inteligente`.
- **Antes de cada subida:** `pytest`, `ruff check .`, `ruff format --check .`,
  `npm run lint`, `npm run format:check` y `npm run build`, todo en verde. Es
  lo mismo que pasa la integración continua.
- **Sin gasto que no se haya dicho antes.** Lo que cueste dinero (generar con
  OpenAI, cuota de pago) se anuncia con su coste antes de hacerlo. Lo gratuito
  va primero.
- **Ningún dato inventado.** Ni respuestas de la encuesta, ni votos, ni
  comentarios, ni capturas con otra fecha. Si algo no se pudo medir, se
  escribe que no se midió.

## 4. Las historias, por frente de trabajo

Cada historia lleva lo que hay que hacer para cumplir sus criterios y cómo se
comprueba. Los criterios completos están en su tarjeta.

### 4.1 El 3D al servicio de la tela (Ep8-Hu9 a Hu12)

Lo que pidió el profesor, y lo que el producto necesita: ver la tela sobre una
prenda que se gira, a su tamaño real, cómo cae, y dos telas a la vez. **No** es
reconstruir en 3D la prenda de la foto del usuario, ni un programa de
patronaje, ni usa IA generativa: son prendas base sobre un maniquí, vestidas
con el mosaico de la tela del catálogo.

Tecnología: **three.js** en el navegador (licencia MIT, gratis, sin instalar
nada). Las prendas y el maniquí se generan por código, sin modelos
descargados: así no hay licencias de terceros y las coordenadas de la textura
se pueden dar en centímetros. Las pantallas 3D se cargan solo cuando se
abren, para que no hagan más lenta la carga del resto.

| Historia | Qué se construye | Cómo se comprueba |
|---|---|---|
| **Ep8-Hu9** · Ver la tela en 3D sobre una prenda que puedo girar | Pantalla `/3d`: camiseta, falda y vestido sobre maniquí; selector de prenda y de tela (catálogo y, con sesión, Mis telas); girar, acercar y cambiar de tela sin recargar. Enlace «Ver en 3D» desde cada tela. | Las tres prendas con un liso, un vichy y la seda; con ratón, teclado y toque (a 375 px). Se anotan los fotogramas por segundo en el computador y en el celular. |
| **Ep8-Hu10** · El estampado del visor 3D a su tamaño real | Columna nueva en la ficha de la tela: el ancho del mosaico en centímetros (migración de Alembic). Valores para las telas de ejemplo deducidos de cómo se generó cada mosaico, no inventados. Maniquí a escala real con tallas S, M y L tomadas de una tabla de tallas publicada y citada. Botón «Mostrar regla de 10 cm». | Con el vichy, contar los cuadros que caben en la regla en las tres tallas: tiene que dar lo mismo. Si una tela no tiene tamaño, el visor lo dice. |
| **Ep8-Hu12** · Comparar dos telas en 3D lado a lado | Pantalla `/3d/comparar`: la misma prenda, la misma luz y la misma cámara, dos telas. Un solo lienzo con dos vistas (los celulares limitan los contextos 3D abiertos). Enlace «Ver estas telas en 3D» desde la comparación de pruebas. | Girar uno gira el otro, con ratón, teclado y toque; a 375 px van uno encima del otro; se entra desde una comparación real. |
| **Ep8-Hu11** · Ver cómo cae la tela según su gramaje | El ensayo de Cusick simulado: un círculo de tela sobre un disco, en el servidor (Python y numpy), con la masa del gramaje y la rigidez estimada por composición (relación de Peirce). Calcula el coeficiente de caída y lo explica en palabras. Aviso fijo: es una estimación, no una medida de laboratorio. | La seda (90 g/m²) y el denim (400 g/m²) dan coeficientes claramente distintos, anotados; el cálculo da lo mismo dos veces; una tela sin gramaje da un error claro; una tela ajena da 404. |

Las cuatro cumplen la accesibilidad ya aceptada: todo se hace también con el
teclado, el lienzo describe en palabras lo que se ve, los cambios se anuncian,
nada gira solo con «reducir movimiento», y si el navegador no tiene 3D se dice
en lugar de dejar la pantalla en blanco. El tamaño del mosaico se añade a
`docs/dependencias.md` junto con three.js.

Orden: Hu9 → Hu10 → Hu12 → Hu11. La caída es la más larga y la que más riesgo
tiene; va al final para que no bloquee las otras tres.

### 4.2 La investigación: la encuesta y lo que sale de ella (Ep1)

Es una cadena: cada historia necesita la anterior.

| Historia | Qué se hace | Cómo se comprueba |
|---|---|---|
| **Ep1-Hu2** · Diseño de la encuesta | El cuestionario ya está escrito (`docs/encuesta.md`): 19 preguntas cerradas, anónima, cada una ligada a una hipótesis. Falta el **piloto con 3 personas** (una que diseña, una modista, alguien de un taller), contestando en voz alta con un integrante al lado que no explica nada. Se corrige lo que salga y se pasa a Google Forms. | La tabla del piloto rellena: persona, perfil, minutos, dudas y cambios. |
| **Ep1-Hu3** · Distribución y recopilación | Antes de difundir: por dónde (talleres de Ocaña, tiendas de telas, estudiantes de diseño de modas), a quién, la meta de respuestas y por qué. Se difunde de martes a jueves. | El plan escrito antes de empezar, el sesgo conocido de la muestra anotado y las respuestas exportadas a CSV. |
| **Ep1-Hu4** · Análisis de resultados | Gráficas solo de las preguntas que deciden una hipótesis (B1, B2, C1, C2, D1, D2, D3, E2). Cada hipótesis, confirmada o descartada con su dato. Lo que no salió como se esperaba, anotado. | Una gráfica por hipótesis y una conclusión por hipótesis, cada una ligada a una función del producto. |
| **Ep1-Hu6** · Público objetivo | Al menos dos perfiles sacados de las respuestas (sección A de la encuesta), y a quién no va dirigido. | Cada perfil cita el dato del que sale. |
| **Ep1-Hu7** · Propuesta de solución | El problema, la solución y el beneficio, respondiendo a cada conclusión de Ep1-Hu4; el alcance por fases; por qué IA generativa solo en los bocetos y un motor determinista para la tela; y dónde entra el 3D. Los riesgos, a la vista. | Cada conclusión de Ep1-Hu4 tiene su respuesta en la propuesta. |

Hay que corregir la tarjeta de Ep1-Hu4: dice «las 3 hipótesis de Ep1-Hu1» y
son cinco (H1 a H5).

Una semana de difusión da una muestra pequeña. Se dice así en Ep1-Hu3, con el
número real de respuestas, y las conclusiones se escriben con ese tamaño.

### 4.3 El celular, Google y la publicación

| Historia | Qué se hace | Cómo se comprueba |
|---|---|---|
| **Ep3-Hu10** · Fotografiar con la cámara del celular | Ya construida: el botón «Hacer foto» en Mis telas y en el taller abre la cámara trasera, y en el computador no aparece. Falta probarla en teléfonos reales. | Capturas en un Android y en un iPhone: el botón, la cámara abierta y la foto subida con sus avisos. |
| **Ep3-Hu11** · Probar la aplicación instalada en teléfonos reales | Instalarla desde una dirección https (la demostración o un túnel temporal) en un Android y en un iPhone, y recorrer catálogo, Mis telas, taller, comparación, bocetos, probador y el 3D. | Una tabla con cada pantalla, cada teléfono y lo que pasó, con captura de cada fallo. Los fallos que impidan usarla se corrigen en el sprint. |
| **Ep5-Hu5** · Acceso con Google | El código ya está hecho y probado sin llamar a Google. Falta crear el cliente OAuth en Google Cloud (gratis), poner sus tres valores en `backend/.env` y hacer el viaje entero. | Captura de la entrada con una cuenta de Google real, sin correo de confirmación. |
| **Ep12-Hu11** · Publicar con dirección fija y https | La demostración ya tiene dirección fija y https, pero el disco se borra al reiniciar. Se comparan dos o tres formas de conservar la base y las imágenes (por ejemplo, una base PostgreSQL alojada fuera, con plan gratuito y un almacén de archivos aparte, o el almacenamiento persistente de pago de Hugging Face), con el precio y los límites comprobados ese día. Se elige una y se aplica. | Subir una prenda, reiniciar el servidor y ver que sigue ahí. El coste y los límites, escritos en la tarjeta. |

### 4.4 El probador y los bocetos, medidos con más casos

El probador usa la cuota gratuita de Hugging Face, que da unas ocho pruebas
al día. Por eso estas mediciones se reparten en varios días, y todas usan el
banco de salidas guardadas para repetir la composición sin gastar cuota. Las
fotos de personas son de integrantes del equipo o de personas que lo autoricen
por escrito, y nunca se publican.

| Historia | Qué se hace | Cómo se comprueba |
|---|---|---|
| **Ep11-Hu6** · Más posturas y más tipos de prenda | Una foto de cada caso: postura cerrada (brazos cruzados), una prenda de abajo y un vestido. | El resultado de cada una guardado y anotado, y cuántas pruebas dio la cuenta gratuita ese día. |
| **Ep11-Hu15** · Que no queden restos de la prenda que llevaba | Dos fotos de manga larga y una prenda de manga corta, en los dos modos del modelo (borrando la prenda vieja y sin borrar). | Si quedan restos, la prueba los avisa. Queda escrito, con esas medidas, cuándo conviene cada modo. |
| **Ep11-Hu16** · Encuadre para las prendas de abajo | Subir una prenda de abajo al taller. Medir primero si el modelo trabaja bien sin ver la cabeza; si sí, encuadrar de la cintura a los pies, como ya se hace con las de arriba. | La persona y la prenda medidas en píxeles antes y después, como se hizo con la parte de arriba. |
| **Ep11-Hu27** · Elegir el modelo según la prenda | El segundo modelo (Leffa) se midió el 2 de diciembre y **no** reproduce mejor los vestidos, así que el primer criterio no se cumple y el modelo no se elige por la forma. Lo que sí se construye: la prueba dice con qué modelo se hizo, y si un modelo no tiene cuota se dice y se ofrece el otro. | Una prueba que muestra su modelo, y una con la cuota agotada que ofrece el otro. En la tarjeta se escribe que el primer criterio no se cumple, y por qué. |
| **Ep11-Hu7** · Cuota suficiente para un uso real | Comparar la cuenta de pago de Hugging Face con alojar el modelo en un servidor con GPU propio o alquilado, con el precio comprobado ese día. No se contrata nada: se decide. | Una tabla con las opciones, su coste mensual y cuántas pruebas da cada una, y la decisión con su motivo. |
| **Ep12-Hu6** · Un analizador de personas con licencia comercial | Buscar analizadores de personas cuya licencia permita el uso comercial y comprobar la licencia en su fuente. Medir el elegido contra el actual con las mismas fotos. El cambio va en `partes.py`, sin tocar el resto del probador. | Las mismas fotos con los dos analizadores, lado a lado, y la licencia citada con su enlace. |
| **Ep10-Hu7** · Más tipos de boceto | Un boceto a color, un plano técnico y una prenda con botones o cuello. Cuesta dinero (unos 3.400 tokens de OpenAI por generación): se dice el coste antes. | El parecido de silueta de cada uno anotado, y la imagen de cada fallo guardada. |
| **Ep12-Hu1** · Material real de un taller | Pedir a un taller de Ocaña, con su permiso, prendas, telas y un boceto. | Cada fallo, con la imagen que lo provocó. |
| **Ep6-Hu12** · Rehacer los mosaicos que exageran la trama | Encontrar qué telas de demostración exageran el tejido (la franela sale como cestería). Primero la vía gratuita: fotografiar la tela real desde Mis telas o rehacer el mosaico por código. Solo si no basta, regenerar con IA, diciendo antes el coste. | La lista de telas afectadas, el antes y el después de cada una, y la junta medida de cada mosaico nuevo. |

### 4.5 Accesibilidad (Ep14)

| Historia | Qué se hace | Cómo se comprueba |
|---|---|---|
| **Ep14-Hu3** · Saber sin ver la pantalla cuándo termina una prueba | Ya construida: los cambios de estado se anuncian. Falta probarlo con NVDA (lector de pantalla gratuito). | Un recorrido con NVDA en la comparación, en Bocetos y en el probador, anotado frase por frase. |
| **Ep14-Hu9** · Auditoría de todas las pantallas | La auditoría automática (axe) en cada pantalla, las del 3D incluidas, y un recorrido con NVDA que sube una prenda, prueba una tela y la compara. | Sin errores críticos ni graves; cada fallo corregido o escrito como limitación; el resultado entra en el documento. |

### 4.6 Scrum y el documento (Ep13)

| Historia | Qué se hace | Cómo se comprueba |
|---|---|---|
| **Ep13-Hu10** · Acordar con el profesor el alcance del 3D y del celular | Escribir lo que el profesor dijo el 4 de diciembre (3D incluido, todas las historias) y preguntarle lo que falta: si «app móvil» basta con que sea instalable, y qué exige la universidad para el trabajo de grado. | Su respuesta, con la fecha, en el documento y en las tarjetas que cambie. |
| **Ep13-Hu5** · Acordar la estimación de cada historia | Las historias sin tres votos numéricos se vuelven a votar, y cada historia recibe un valor acordado de la escala. | La tabla de valores acordados y las capturas de las rondas repetidas. |
| **Ep13-Hu3** · Justificar cada estimación en su tarjeta | Cada integrante comenta su voto, con la razón, desde su cuenta, en las tarjetas que les faltan (Sprints 11 a 14). | Captura de cada tarjeta con los tres comentarios. |
| **Ep13-Hu9, Hu11 y Hu15** · Sprints 11, 12 y 13 con evidencia | Completar los comentarios de los integrantes que faltan en cada sprint. Los votos y las capturas ya están. | Las tarjetas de cada sprint con sus tres comentarios. |
| **Ep13-Hu7** · Un antecedente nacional académico | Buscar al menos un trabajo académico colombiano (prueba virtual, digitalización textil o moda en línea) en repositorios universitarios, abrirlo y leerlo. | Título, autores, año y enlace comprobados; en el texto, en la matriz de antecedentes y en las referencias. |
| **Ep13-Hu4** · Documento de avance | Pasa a Done cuando estén los comentarios de Ep13-Hu3 y sus tarjetas recapturadas. | Las cifras del documento comprobadas contra el repositorio y el tablero. |
| **Ep13-Hu8** · Cerrar el documento | La versión final: la sección del Sprint 14 con sus capturas, el 3D, la encuesta y su análisis, y el resumen, el abstract y las conclusiones hablando del cierre. **El equipo revisa y reescribe con sus palabras** el texto redactado como borrador. | Las cifras comprobadas el día del cierre, y la captura fechada del tablero al cerrar. |

Se propone añadir una historia para el propio sprint, como se hizo con los
anteriores: **Ep13-Hu16 · Sprint 14 estimado, comentado y con evidencia**
(«Como equipo de desarrollo quiero estimar, comentar y dejar evidencia de las
historias del Sprint 14 para que la nueva presentación quede documentada como
pide la guía del curso»).

## 5. Lo que necesita a una persona, un teléfono o una cuenta

Estas tareas no se pueden hacer desde el computador del equipo y son las que
más tardan en arrancar. Se piden el lunes.

| Qué | Para qué historias | Quién |
|---|---|---|
| 3 personas para el piloto de la encuesta | Ep1-Hu2 | |
| Difundir la encuesta (talleres, tiendas, estudiantes) | Ep1-Hu3 | |
| Un Android y un iPhone | Ep3-Hu10, Ep3-Hu11 | |
| Crear el cliente OAuth en Google Cloud | Ep5-Hu5 | |
| Fotos de personas con manga larga, postura cerrada y prenda de abajo, con autorización | Ep11-Hu6, Hu15, Hu16 | |
| Una prenda de abajo para el taller | Ep11-Hu16 | |
| Material de un taller real, con su permiso | Ep12-Hu1 | |
| Comentarios de cada integrante en sus tarjetas | Ep13-Hu3, Hu9, Hu11, Hu15 | Cada integrante |
| Hablar con el profesor | Ep13-Hu10 | |
| NVDA instalado en un computador | Ep14-Hu3, Hu9 | |

## 6. Calendario

| Día | Qué se hace |
|---|---|
| **Lunes 7** | Planning Poker de lo que falta votar y captura del tablero. Empieza el 3D (Ep8-Hu9). Piloto de la encuesta. Se crea el cliente de Google. Se piden los teléfonos, las fotos y el material del taller. Comentarios pendientes de los Sprints 11 a 13. |
| **Martes 8** | 3D: tamaño real (Ep8-Hu10). La encuesta corregida sale a difundirse. Acceso con Google de punta a punta. Recorrido en los teléfonos reales y cámara (Ep3-Hu10, Hu11). Primer día de mediciones del probador. |
| **Miércoles 9** | 3D: comparar dos telas (Ep8-Hu12). Segundo día del probador; bocetos; analizador con licencia comercial; decisión sobre la cuota. Publicación con datos que se conservan (Ep12-Hu11). Antecedente nacional. |
| **Jueves 10** | 3D: caída de la tela (Ep8-Hu11), revisión de la rama 3D y fusión en `main`. Se cierra la encuesta: CSV, análisis, perfiles y propuesta (Ep1-Hu4, Hu6, Hu7). Auditoría de accesibilidad con las pantallas 3D incluidas, y NVDA. |
| **Viernes 11** | Documento final (Ep13-Hu8), revisado y reescrito por el equipo. Captura del tablero al cierre. Revisión del sprint y retrospectiva. |

## 7. Si no da tiempo: el orden de prioridad

1. **El 3D** (Ep8-Hu9, Hu10, Hu12, y luego Hu11): es lo que pidió el profesor.
2. **La encuesta y su cadena** (Ep1-Hu2, Hu3, Hu4, Hu6, Hu7): sostiene la
   justificación del proyecto.
3. **Scrum y el documento** (Ep13): sin esto, lo construido no se puede
   evaluar.
4. **El celular, Google y la publicación** (Ep3-Hu10, Hu11, Ep5-Hu5,
   Ep12-Hu11).
5. **Accesibilidad** (Ep14-Hu3, Hu9).
6. **Las mediciones del probador y de los bocetos** (Ep11, Ep10-Hu7, Ep12-Hu1,
   Ep12-Hu6, Ep6-Hu12): dependen de la cuota diaria y de material de fuera.

Lo que no llegue a Done se queda en su lista con un comentario que dice qué
falta. No se mueve a Done una historia a medias.

## 8. Riesgos

| Riesgo | Qué se hace |
|---|---|
| La caída de la tela (Ep8-Hu11) tarda más de lo previsto | Va la última de las cuatro del 3D; las otras tres no dependen de ella. |
| Pocas respuestas a la encuesta | Se difunde desde el martes y el análisis dice el tamaño real de la muestra y su sesgo. |
| La cuota gratuita del probador se agota | Las mediciones se reparten en varios días, y la composición se repite sin cuota con las salidas guardadas. |
| No se consigue un iPhone | Se prueba en el Android y se dice en la tarjeta que falta el iPhone; la historia no pasa a Done. |
| Conservar los datos de la demostración cuesta dinero | Se dice el precio y el equipo decide antes de pagar nada. |
| El 3D hace lenta la aplicación en el celular | Las pantallas 3D se cargan solo al abrirlas, y se miden los fotogramas por segundo en el teléfono. |
