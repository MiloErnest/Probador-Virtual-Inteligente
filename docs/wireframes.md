# Wireframes de las pantallas principales

> Ep3-Hu1. Los esquemas de las cuatro pantallas que pide la historia
> (catálogo de telas, taller, comparación lado a lado y bocetos), en escritorio
> y en móvil. Hechos el 03/12/2026 **a partir de la aplicación ya construida**,
> no antes de programarla: los wireframes que el equipo dibujó en septiembre
> son de las pantallas del producto anterior (catálogo, probador y perfil
> corporal). Sirven para discutir la interfaz sin el color, las fotos ni el
> detalle visual.

**Cómo se hicieron.** Se copió cada pantalla tal como la pinta el navegador y
se le quitó todo lo que no es estructura. Queda en gris, sin color de fondo, y
cada imagen se ve como una caja gris (una foto de prenda, un mosaico de tela).
La letra es de palo seco y se conservan los textos reales para que se lea qué
es cada cosa. El ancho de escritorio es 1366 px y el de móvil, 390 px (un
teléfono corriente). Es la misma disposición de la aplicación, porque la
interfaz se adapta al ancho: no hay dos diseños distintos.

## 1. Catálogo de telas (`/telas`)

Cabecera con el número de telas y «Añadir mi tela»; el buscador; los filtros
por dibujo (Todas, Liso, Rayas, Cuadros, Estampado, Texturado); y la cuadrícula
de telas con su nombre, referencia, composición, ancho, gramaje y precio. En
escritorio caben cuatro telas por fila; en móvil, dos, y los filtros se
desplazan de lado.

![Wireframe del catálogo de telas, escritorio](wireframes/catalogo-escritorio.png)

![Wireframe del catálogo de telas, móvil](wireframes/catalogo-movil.png)

## 2. Taller: la prenda con las telas (`/taller/:id`)

El nombre de la prenda, si es una fotografía o sale de un boceto, y cuántas
pruebas tiene. Debajo, «Elige una tela»: todas las telas en miniatura (las del
usuario primero, marcadas como «mía»). Al pulsar una, se hace la prueba. Ocho
por fila en escritorio, tres en móvil.

![Wireframe del taller, escritorio](wireframes/taller-escritorio.png)

![Wireframe del taller, móvil](wireframes/taller-movil.png)

## 3. Comparación lado a lado (la misma pantalla, más abajo)

«Comparar»: la prenda original y cada prueba, lado a lado, con los botones
de cada una (Elegir, Anotar, Descargar, Pedir esta tela, Probármela, Repetir,
Quitar). Arriba, «Ver como tabla» y «Descargar lámina». En escritorio, cuatro
por fila; en móvil, una por pantalla, y se pasa a la siguiente deslizando
(«1 de 11 · desliza para ver la siguiente»).

![Wireframe de la comparación, escritorio](wireframes/comparacion-escritorio.png)

![Wireframe de la comparación, móvil](wireframes/comparacion-movil.png)

## 4. Bocetos (`/bocetos`)

A la izquierda, el formulario para subir un boceto (nombre, dibujo, «Generar
la prenda») y qué hace la IA y cuánto cuesta. A la derecha, cada boceto junto
a la prenda que generó, con el parecido de la silueta y sus botones (Probar
telas, Probármela, Otra variante, Borrar), y el aviso cuando la prenda se aparta del
dibujo. En móvil, todo en una columna: primero el formulario.

![Wireframe de los bocetos, escritorio](wireframes/bocetos-escritorio.png)

![Wireframe de los bocetos, móvil](wireframes/bocetos-movil.png)
