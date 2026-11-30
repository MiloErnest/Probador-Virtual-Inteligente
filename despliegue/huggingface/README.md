---
title: TRAMA - Probador virtual de telas
emoji: 🧵
colorFrom: gray
colorTo: gray
sdk: gradio
sdk_version: 6.29.0
python_version: "3.12"
app_file: app.py
pinned: false
short_description: Prueba telas sobre tus prendas y compáralas lado a lado
---

# TRAMA · Probador virtual de telas

Proyecto universitario. Un diseñador, una modista o un taller sube la fotografía
de una prenda, le prueba telas del catálogo y las compara lado a lado, sin pedir
muestras ni gastar metraje.

**Ábrela en su propia dirección**, no dentro de esta página: el botón «⋮ →
Embed this Space» la muestra, y tiene la forma `https://<usuario>-<space>.hf.space`.
Dentro de la página de Hugging Face no se puede iniciar sesión: la aplicación no
se deja meter en un marco, a propósito.

La cuenta de demostración y lo que se puede probar están en la guía de la
demostración que acompaña al documento del proyecto.

Esta demostración se reinicia de vez en cuando (el plan gratuito borra el disco):
lo que se suba aquí no se conserva.

> Usa el SDK de Gradio solo para que el Space sea gratuito: `app.py` arranca
> PostgreSQL, prepara la base y la cuenta de demostración, y sirve la
> aplicación (FastAPI + React) en el puerto 7860.
