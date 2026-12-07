# TRAMA · Informe del visor 3D

Sprint 14 · Diciembre de 2026

El menú **3D** abre el visor público. La ficha del catálogo abre la tela elegida y la comparación del taller abre dos pruebas terminadas. El visor trabaja con prendas base generadas en centímetros. Las tallas son aproximadas.

## Ep8-Hu9 · Girar la prenda

En `/3d` se puede vestir una camiseta, una falda o un vestido sobre un maniquí. La pantalla carga el mosaico de la ficha y admite muestras propias cuando hay sesión. Se puede cambiar de prenda o tela, girar, inclinar, acercar y restablecer la vista. La cámara permanece quieta hasta recibir una acción.

| Criterio | Comprobación |
|---|---|
| Tres prendas sobre maniquí | En Chrome se recorrieron las tres prendas con vichy, seda y denim. |
| Mosaico repetido | Material con textura repetida en ambos ejes. Se examinó el delantero del vichy. El ajuste posterior aproxima la unión en perfiles de distinto perímetro. Falta una inspección completa de todas las costuras con muestras reales. |
| Giro, zoom y selección sin recargar | Se probaron arrastre, flechas, zoom y selectores. Se recorrieron con Tab los selectores, el lienzo y los siete botones de cámara. |
| Computador y celular | Chrome de escritorio y emulación táctil de 375 px, sin desbordamiento horizontal. Pendiente una prueba en teléfono físico. Al desactivar WebGL se mostró un aviso legible. |

Código principal en `frontend/src/tresd/modelos.ts` (función `prenda`), `maniqui.ts`, `tela.ts`, `Escenario.tsx` y `Taller3D.tsx`. Desde el 06/12/2026 la prenda cae con física sobre un maniquí de modista (ver «Física de la tela» al final).

## Ep8-Hu10 · Ver el estampado a escala

La ficha admite el ancho del mosaico en centímetros. La tienda puede escribirlo vía API y el usuario puede introducirlo o editarlo en Mis telas. Un valor vacío activa el aviso de escala aproximada. Cambiar de talla vuelve a calcular la longitud del tejido. La regla se dibuja sobre el delantero.

| Criterio | Comprobación |
|---|---|
| Guardar y editar la medida | Alta, edición, lectura, rechazo de cero, retirada de la medida y control de permisos en las pruebas de la API. Una fila previa a la migración conservó sus datos con medida nula. |
| Prenda a escala | La geometría utiliza centímetros. S, M y L son proporciones aproximadas del maniquí de exhibición. Queda pendiente validar las dimensiones contra un patrón físico. |
| Mismo tamaño al cambiar de talla | S, M y L dieron **10 franjas de cuadro en los 10 cm**. En las tres capturas se detectaron nueve transiciones interiores de color entre los extremos de la regla. |
| Referencia conocida | El vichy generado usa cuadros de 42 px en un mosaico de 256 px. Para este muestrario digital se asignó 1 cm por cuadro, equivalente a 6,0952 cm por mosaico. Las fotos sin calibrar conservan el aviso. |

Capturas por talla: [S](capturas/vichy-S.png), [M](capturas/vichy-M.png) y [L](capturas/vichy-L.png). La ruta de prueba fue `/3d?tela=1&prenda=camiseta` con los datos controlados de la verificación. Los identificadores varían según el catálogo.

Código en `backend/app/models/fabric.py`, `backend/app/schemas/fabric.py`, la revisión `c71dd64310ab`, los scripts `seed_telas.py` y `demo.py`, `MisTelas.tsx` y las funciones `Patron.tubo` (coordenadas de textura en centímetros del patrón) y `reglaCosida` de `modelos.ts`.

Con la física, la regla va cosida a la tela: sus marcas están a 1 cm medido sobre el patrón, que es la misma coordenada que usa la textura, así que abarcan siempre diez centímetros de estampado. Medida sobre la tela ya caída, la regla mide 10,0–10,1 cm en la camiseta y la falda de las tres tallas, y 9,3–10,0 cm en el vestido, donde cruza un pliegue de la falda y la tela se comprime hasta un 7 %.

## Ep8-Hu12 · Comparar dos telas

En `/3d/comparar?telas=1,2&prenda=vestido` las dos vistas comparten la misma cámara, luz y geometría. Cada una lleva el nombre de su tela. El taller prioriza las telas de pruebas marcadas como elegidas. En móvil la segunda vista aparece debajo de la primera.

| Criterio | Comprobación |
|---|---|
| Giro sincronizado | Un solo renderer y una cámara. Las dos vistas se redibujan con la misma orientación. Se probaron arrastre, teclado y toque emulado. |
| Nombre visible | Las capturas muestran los nombres sobre cada vista. |
| Acceso desde la comparación | En el taller con datos de prueba, al pulsar Enter sobre «Ver estas telas en 3D» se abrió `/3d/comparar?telas=2,3` con los dos favoritos. El selector también permitió elegir una muestra propia. Pendiente repetir con datos del despliegue. |
| Disposición móvil | A 375 px las vistas quedaron apiladas y toda la página cupo en el ancho disponible. |

Comparación en [escritorio](capturas/comparar-escritorio.png) y [móvil emulado](capturas/comparar-movil.png). Durante 40 cambios de giro programados se observaron **8,9 actualizaciones/s** en escritorio y **12,4** en emulación móvil con Chrome headless y renderizado por software. No son mediciones de la GPU de un teléfono. En reposo el visor solo vuelve a pintar al cambiar su contenido o tamaño.

Código en `frontend/src/pages/Comparar3DPage.tsx`, `frontend/src/tresd/Escenario.tsx` y el enlace de `TrialPage.tsx`.

## Ep8-Hu11 · Estimar la caída

En el visor individual, **Estimar la caída** consulta `GET /api/fabrics/{id}/drape`. El servicio comprueba quién puede ver la tela antes de consultar el cálculo. La muestra circular de 30 cm se apoya sobre un disco de 18 cm. La pantalla muestra la malla y el porcentaje de área anular que conserva su proyección. Una ficha sin gramaje devuelve un error explicativo.

| Criterio | Comprobación |
|---|---|
| Gramaje y composición | El gramaje interviene en el peso y en la rigidez estimada mediante la relación de Peirce. La longitud de flexión se supone según el material. Al fijar esa longitud, el peso se cancela en la relación entre carga y rigidez. El modelo no distingue por sí solo dos gramajes de idéntica composición y longitud supuesta. |
| Coeficiente e interpretación | Se rasteriza la proyección para calcular el área. El texto de la pantalla explica qué significa un porcentaje bajo o alto. |
| Diferencia visible y reproducible | La seda dio **35,4 %** y el denim **83,7 %**. Se comprobó que repetir la simulación tras vaciar la caché devuelve la misma malla. |
| Estimación identificada | Se indica que falta una medición de rigidez o un ensayo de laboratorio. La malla aproxima la flexión con tiras radiales y seis lóbulos. |

| Muestra | Gramaje | Mediana de 10 cálculos sin caché | Captura |
|---|---:|---:|---|
| Tafetán de seda burdeos | 90 g/m² | 9,54 ms | [Seda](capturas/caida-seda.png) |
| Denim 12 oz índigo | 400 g/m² | 9,27 ms | [Denim](capturas/caida-denim.png) |

Código en `backend/app/tresd/caida.py` (función `simular`), `app/services/tresd.py`, `app/api/routes/tresd.py` y `app/schemas/tresd.py`, bajo `backend/`. Las dimensiones se contrastaron con el [manual del Cusick Drape Tester 665](https://customercare.pptgroup.com/hubfs/290-665_A%20-%20Drape%20Tester.pdf). Las longitudes de flexión del código son supuestos, sin calibración experimental.

## Verificación e integración

- Pasaron las cinco pruebas nuevas de `backend/tests/test_tresd.py` y las siete de permisos de tienda. El cliente HTTP y SQLite funcionaron en memoria. En la prueba de alta propia se sustituyó la transformación de foto porque faltaba OpenCV. La persistencia, validación y autorización se ejecutaron realmente.
- Ruff pasó tanto el análisis como la comprobación de formato. También pasaron ESLint, el formato de Prettier, TypeScript y la compilación de Vite. El chunk 3D pesa aproximadamente 140 kB con gzip y se carga al entrar en sus rutas.
- Para la comprobación local se usaron versiones disponibles de ESLint, Prettier, FastAPI y axe distintas de algunas fijadas por el proyecto. axe-core 4.13.0 no encontró incidencias graves ni críticas en ninguna de las dos rutas, en escritorio ni a 375 px. Las pruebas de navegador usaron respuestas API controladas y mosaicos generados con el código del proyecto.
- Alembic generó el SQL de toda la cadena. Se aplicó sobre una base PostgreSQL 16 nueva, en modo monousuario, y se verificaron la revisión final y el tipo de la columna. La comparación de metadatos pasó en SQLite para la nueva revisión. La comprobación en línea `alembic check` sobre PostgreSQL queda pendiente porque el entorno bloqueó la conexión TCP local.
- Queda pendiente la suite completa con las dependencias originales. Una ejecución adicional de pruebas del taller encontró fallos en rutas previas que necesitan OpenCV. Con una copia conectada a su repositorio, corresponde repetir esas pruebas antes de fusionar.

### Dependencias y archivos compartidos

Se fijaron `three@0.185.1` y `@types/three@0.185.4`, disponibles en el entorno. Las versiones propuestas 0.187.0 no pudieron descargarse. Se actualizaron el manifiesto, el lock y `docs/dependencias.md`. Las pantallas nuevas se cargan con React.lazy. El service worker conserva su política previa para assets con hash.

La integración abarca rutas, menú, inversión de color, tipos y endpoints del frontend, el enlace del catálogo y el del taller. En backend se añadieron la columna, su migración, contratos, acceso de lectura para el cálculo, alta propia y transporte del ancho en los datos de demostración. La sustitución del mosaico de catálogo invalida su medida anterior.

### Git y despliegue

La carpeta entregada carece de historial Git. No fue posible verificar main, crear la rama sprint14-3d desde ese historial ni identificar commits por historia. Los cambios están en los archivos del proyecto. Antes de arrancar esta versión sobre una base existente se requiere aplicar la migración con `alembic upgrade head`. Para calibrar las muestras generadas de un catálogo anterior se puede volver a ejecutar el sembrado, que comprueba el mosaico antes de asignarle su ancho.

### Visto de paso

Los mosaicos de 256 px con cuadros de 42 px no contienen un número entero de cuadros. El tamaño físico documentado conserva la proporción original. El material y la unión posterior aproximan el resultado y conviene revisar esa zona con una muestra física.

## Física de la tela y maniquí de modista (06/12/2026)

La primera versión vestía el maniquí con superficies fijas: la seda y el denim tenían la misma forma y solo cambiaba el color. Ahora la prenda **cae**: se suelta sobre el maniquí y se asienta con el peso y la rigidez de su tela. Es lo que distingue una tela de otra al elegirla, y es lo que el visor no enseñaba.

**El maniquí** (`frontend/src/tresd/maniqui.ts`) es un busto de modista: cuerpo de lino con sus costuras princesa y la cinta de la cintura, cuello de madera con su remate, barra metálica, regulador de altura y trípode. Su forma son secciones horizontales (superelipses con el pecho añadido) interpoladas en altura. Las tallas S, M y L escalan el contorno de pecho a 88,9, 94,0 y 101,6 cm. Con la talla M mide 93,9 cm de pecho, 73,9 de cintura y 100,7 de cadera, medidos como lo haría una cinta métrica (sobre la envolvente convexa). La misma forma que se dibuja es la superficie contra la que choca la tela.

**La tela** (`frontend/src/tresd/tela.ts`) es una malla de partículas resuelta con XPBD en pasos pequeños (Macklin et al., 2016 y 2019): ocho subpasos por cuadro de 1/60 s, unidades del SI. Cada parámetro sale de la ficha o de una referencia:

| Qué | De dónde |
|---|---|
| Masa | El gramaje de la ficha por el área de tela que representa cada partícula. Sin gramaje, el de referencia de su material. |
| Rigidez a la flexión | Peirce, B = W·c³, con la longitud de flexión c de referencia de cada material: la misma tabla que usa el ensayo de caída del backend (`caida.py`). Seda 0,9 cm, algodón 2,0, lino 2,5, lana 1,8, denim y lona 4,0. |
| Flexión en la malla | Flexión isométrica (Bergou et al., 2006): una restricción por arista interior con pesos de cotangente, nula para cualquier tela plana. |
| Calibración | Se simula una tira de 3 cm en voladizo y se busca, por bisección, el factor que la hace doblarse con el ángulo que da la definición de Peirce de la longitud de flexión (la del ensayo ASTM D1388). Salía entre 0,47 y 0,72; desde que se resuelve en dos pasadas (07/12), entre 0,24 y 0,25. Se calcula una vez por tela (0,1–0,5 s) y se guarda. |
| Tracción y cizalla | Tejido plano 3000 N/m; tejido de punto 250 N/m, porque cede. El punto se reconoce por el nombre o la composición («punto», «jersey», «knit»). El elastano solo no basta: el denim elástico lo lleva. |
| Rozamiento | Coeficiente 0,35 contra el maniquí. |

Lo que se ve: en la comparación de una falda, la seda cae en pliegues estrechos y el denim se abre en campana ([captura](capturas/fisica-comparar-seda-denim.png)). En la camiseta, las mangas, que salen hacia fuera, caen junto al costado como en un maniquí sin brazos ([captura](capturas/fisica-camiseta-seda.png)). Vestido con estampado: [captura](capturas/fisica-vestido-floral.png). Regla sobre el lino: [captura](capturas/fisica-regla-lino.png). Medido en Node con la misma física, la falda de seda forma 10 pliegues en el bajo (±3,4 cm) y la de denim 5 (±6,7 cm). El bajo conserva sus 257 cm de perímetro.

**Controles.** «Soltar la tela otra vez», «Viento» (una brisa de 2,5 m/s, que empuja cada trozo de tela según cuánto le da de cara) y «Pausar». Los dos últimos indican su estado con `aria-pressed`. Un aviso `role="status"` dice si la tela está cayendo, en reposo, con viento o en pausa, y el lector de pantalla oye «La tela ya cayó y está en reposo». La simulación se detiene sola cuando la tela se queda quieta (menos de 0,5 mm por cuadro durante medio segundo) o a los 8 s. Desde ahí no consume nada. Con «reducir movimiento», la del sistema o la del menú de accesibilidad («Detener animaciones»), la caída se calcula sin enseñarla y aparece ya en reposo. El viento sí se ve, porque lo pide quien lo pulsa.

**Rendimiento.** En Node, por cuadro: falda 2240 partículas en 4–6 ms, camiseta 3600 en 7–10 ms, vestido 4480 en 10–12 ms. En reposo, cero.

**Lo que no hace, y por qué:**

- **La tela no choca consigo misma.** Se probó: doblaba el coste (de 10 a 22 ms por cuadro en el vestido) y no cambiaba la forma de ninguna prenda medida. Algún pliegue puede atravesar a otro. En la captura del vestido se ve una vez, a la derecha de la falda.
- **La prenda va sujeta**: las cuatro primeras filas al escote y los hombros, o a la cintura en la falda. Sin eso, el escote se estiraba de 49 a 94 cm y el vestido acababa en el suelo. En un maniquí real la prenda también se sujeta por ahí.
- **El ensayo de caída sigue siendo el del backend.** Se intentó simular el disco de Cusick con esta física: el borde libre oscilaba entre dos posiciones y el coeficiente dependía del amortiguamiento (57 a 81 % para el mismo lino). Un número que cambia con un parámetro numérico no es una medida. «Estimar la caída» sigue mostrando la malla de `caida.py`.
- **Las rigideces son de referencia por material, no medidas en cada tela.** Para medirlas hace falta el ensayo de voladizo de cada muestra. La pantalla lo dice.

Verificación: ESLint, Prettier, TypeScript y la compilación de Vite. Capturas con Edge sin ventana, emulando «reducir movimiento» para que cada captura muestre la tela ya en reposo. Las mismas comprobaciones probaron los tres controles y el ensayo de caída. Al probarlos apareció un fallo, ya corregido: con «reducir movimiento», al activar el viento, el cálculo oculto seguía sin fin, porque con viento la tela nunca se queda quieta. El backend no cambia.

## Que no se quede parada, mangas de verdad, viento con dirección y el taller (07/12/2026)

Lo que pidió el usuario al probarlo: «al decirle caer a la tela, a veces se queda pausado», «las mangas de las camisas se ven muy feo», viento en varias direcciones, y que funcione con las telas y los bocetos del taller.

**Se quedaba parada.** No era el bucle: la tela seguía moviéndose y llegaba al tope de 8 s sin asentarse. Medido en Node, la falda de denim reptaba 3 mm por cuadro a los 30 s. La causa es el orden de Gauss-Seidel: resolver las restricciones siempre en el mismo orden deja un sesgo que empuja los pliegues sin fin. Ahora cada subpaso hace dos pasadas, una de ida y otra de vuelta. Las doce combinaciones de prenda base y tela se asientan entre 2,4 y 5,6 s con los mismos pliegues. Se descartaron dos alternativas medidas: alternar el orden entre subpasos (la seda y el popelín acababan en NaN) y bajar a seis subpasos (la falda de seda pasaba de 10 a 7 pliegues). «Soltar la tela otra vez» ya no reconstruye la prenda: vuelve a su posición inicial guardada y, si estaba en pausa, la reanuda.

**Las mangas.** Eran un tubo pegado al costado. Ahora la camiseta se corta como en patronaje: un delantero y una espalda planos en forma de T, con escote distinto delante y detrás, mallados en una cuadrícula de hilo, colocados alrededor del maniquí y cosidos por hombros, costados y bajo la manga. La flexión toma como reposo el patrón plano, no la colocación. El borde de cada pieza se lleva hasta la línea de corte, así que escote y puños salen limpios. En el denim, la manga se queda abierta (36 cm del centro); en seda, popelín y punto cae junto al costado (27–31 cm) ([captura](capturas/fisica-camiseta-piezas.png)). Son 3157 partículas a 15–17 ms por cuadro en Node, y se asientan en 2,5–3,8 s.

**Viento.** El control es ahora una lista: de frente, desde la izquierda, desde la derecha, desde atrás o cambiante en remolino, con ráfagas y un poco de sustentación. El aviso de estado dice de dónde sopla ([captura con viento desde la derecha](capturas/fisica-viento-derecha.png)).

**Las prendas y bocetos del taller.** Con la sesión iniciada, la lista «Prenda» añade «Del taller» (fotos y bocetos ya generados, marcados «(boceto)») y la de telas añade «Mis telas». La máscara que se calculó al subir la prenda es su patrón: delantero y espalda salen de ella y se cosen igual que la camiseta. «Se coloca como» viene de la forma que se propuso al subirla (parte de arriba, vestido o mono, parte de abajo) y se puede cambiar. «Con la foto de la prenda» pone la foto en lugar de la tela. Tres cosas que hubo que resolver:

- **Una silueta es una proyección.** El ancho del bajo de una falda con vuelo, visto de frente, es el diámetro de la campana, no la tela que la rodea. Por debajo de la axila, ese ancho se convierte en el arco de un cuarto de elipse, y el vuelo se coloca en campana alrededor del cuerpo. Tomado como ancho de patrón, el vuelo caía pegado a las piernas en dos columnas.
- **Un figurín tiene la cintura imposible.** Ajustando la cintura del dibujo a la del maniquí, el cuerpo del vestido de noche salía el doble de ancho. Ahora la escala la da el cuerpo, y la cintura se ensancha fila a fila lo justo para rodear el maniquí.
- **Delantero y espalda solo se cosen donde quedaron juntos.** El escalón de un volante tiene el mismo nudo delante y detrás, y coserlo atravesaba el maniquí.

Medido en Node con las siete máscaras del taller del usuario, todas se asientan sin NaN. La camiseta fotografiada tarda 2,1 s, el vestido largo con mangas colgantes 3,4 s, el bolero 3,3 s, el saquito 3,1 s, el pantalón 2,4 s y el vestido de tirantes 5,1 s. El vestido de noche del boceto tarda 9,8 s, así que lo corta el tope de 8 s cuando ya casi no se mueve. Ese vestido es el caso difícil: sin colisión de la tela consigo misma, la sobrefalda acaba como una columna con pliegues en vez de una sirena abierta. Además, en un figurín de 7,9 cinturas de largo el maniquí no puede reproducir las proporciones. Se revisó también en el navegador con la sesión del usuario.

**El maniquí** tiene ahora tapas arriba y abajo para el choque: con el tubo abierto, el bajo de la camiseta temblaba 0,6 mm por cuadro en el borde inferior y nunca se daba por quieto.

Verificación: ESLint, Prettier, TypeScript y la compilación de Vite. Mediciones en Node con la misma física y capturas con Edge sin ventana. El backend no cambia.

## Las prendas creadas, tal como son, y un panel por pasos (07/12/2026, segunda parte)

Lo que dijo el usuario: las prendas base «funcionan de maravilla», pero las que se crean en el taller —sobre todo las que hizo la IA desde un boceto— no se parecían a sí mismas, y ver en 3D una prueba de tela era «súper complicado».

**Por qué no se parecían.** Coser una silueta como si fuera un patrón obliga a adivinar todo lo que la foto no dice: cuánta tela hay en un vuelo, dónde se drapea, por dónde se sujeta. Con prendas sencillas sale bien; con un vestido de noche de figurín, la simulación lo convierte en otra prenda. Una foto, en cambio, sí dice cómo es la prenda vista de frente.

**El modo «Tal como es» (`relieve.ts`), por defecto para las prendas del taller.** No simula nada: construye un relieve a partir de la silueta.

- **De frente**: la foto de la prenda, sin cambiar nada; o la imagen de una prueba de tela, que tiene el mismo encuadre; o la tela elegida, tendida a su tamaño en centímetros y multiplicada por las sombras y los pliegues de la foto, como en las pruebas de tela.
- **El volumen**: sale de la distancia al borde de la silueta. Donde la prenda toca el maniquí, lo ciñe con un centímetro de holgura; lejos de él, se redondea. Por los costados, delantero y espalda se cierran sin dejar ver el maniquí; escote y bajo quedan abiertos.
- **La escala**: el ancho del cuerpo de la prenda se ajusta al del maniquí, y el largo se limita al cuello y al suelo.

Medido en Node con las siete prendas del taller del usuario (vestido de noche, vestido largo, vestido de tirantes, camiseta, bolero, saquito y pantalón): se construyen en 72–169 ms con 11 000–23 000 vértices, y todas se parecen a su foto. Cuando se mira de lado o desde atrás, el volumen es una estimación: la foto solo enseña el frente. «Con caída simulada» sigue disponible para quien quiera ver la tela caer.

**Las pruebas de tela, con un clic.** Cada prueba terminada tiene «Verla en 3D», y la página de pruebas tiene «Ver estas telas en 3D», que compara las dos favoritas (`/3d/comparar?pruebas=58,57`). Se pone la imagen que salió en la prueba sobre la forma de su prenda. Si se cambia la prenda o la tela, se deja de ver la prueba.

**Un panel por pasos (`Controles.tsx`).** Antes eran seis listas desplegables en fila y párrafos de texto. Ahora:

1. **La prenda**: tarjetas con el dibujo de las prendas base y la foto de las del taller, marcadas «Base», «Foto» o «Boceto».
2. **La tela**: muestras con el mosaico de cada tela. Al comparar, primero se elige si se cambia la Tela 1 o la Tela 2, y las muestras en uso llevan su número.
3. **Cómo verla**: opciones en píldoras, cada una con una frase de lo que hace («Su forma sale de la foto o del boceto…»).
4. **Medir (opcional)**: la regla de 10 cm y la estimación de caída.

La vista se mueve con botones de símbolo (↺ ↻ ↑ ↓ + − ⌂) y una pista («Arrastra para girar»). El viento va en píldoras con una flecha que indica hacia dónde sopla. El visor queda fijo a la derecha mientras se elige; en el celular va primero ([escritorio](capturas/visor-3d-panel-por-pasos.jpg), [celular](capturas/visor-3d-celular.jpg)). Lo técnico (gramaje, rigidez de referencia, cómo se calcula) se pliega en «Qué estás viendo». Todas las opciones son botones de opción de verdad: se recorren con las flechas y el lector de pantalla dice cuál está elegida. Lo elegido se distingue por la forma (relleno de tinta y ✓), no por el color.

Verificación: ESLint, Prettier, TypeScript y la compilación de Vite. En el navegador se probaron el panel sin sesión, en escritorio y en celular, y, con la sesión del usuario y antes del panel nuevo, el vestido de noche con una raya y las pruebas 58 y 57 comparadas. El backend no cambia.

