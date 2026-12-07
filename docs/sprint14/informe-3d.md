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

Código principal en `frontend/src/tresd/modelos.ts` (función `modelo`), `Escenario.tsx` y `Taller3D.tsx`.

## Ep8-Hu10 · Ver el estampado a escala

La ficha admite el ancho del mosaico en centímetros. La tienda puede escribirlo vía API y el usuario puede introducirlo o editarlo en Mis telas. Un valor vacío activa el aviso de escala aproximada. Cambiar de talla vuelve a calcular la longitud del tejido. La regla se dibuja sobre el delantero.

| Criterio | Comprobación |
|---|---|
| Guardar y editar la medida | Alta, edición, lectura, rechazo de cero, retirada de la medida y control de permisos en las pruebas de la API. Una fila previa a la migración conservó sus datos con medida nula. |
| Prenda a escala | La geometría utiliza centímetros. S, M y L son proporciones aproximadas del maniquí de exhibición. Queda pendiente validar las dimensiones contra un patrón físico. |
| Mismo tamaño al cambiar de talla | S, M y L dieron **10 franjas de cuadro en los 10 cm**. En las tres capturas se detectaron nueve transiciones interiores de color entre los extremos de la regla. |
| Referencia conocida | El vichy generado usa cuadros de 42 px en un mosaico de 256 px. Para este muestrario digital se asignó 1 cm por cuadro, equivalente a 6,0952 cm por mosaico. Las fotos sin calibrar conservan el aviso. |

Capturas por talla: [S](capturas/vichy-S.png), [M](capturas/vichy-M.png) y [L](capturas/vichy-L.png). La ruta de prueba fue `/3d?tela=1&prenda=camiseta` con los datos controlados de la verificación. Los identificadores varían según el catálogo.

Código en `backend/app/models/fabric.py`, `backend/app/schemas/fabric.py`, la revisión `c71dd64310ab`, los scripts `seed_telas.py` y `demo.py`, `MisTelas.tsx` y la función `superficie` de `modelos.ts`.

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
