# Ep12-Hu11 · Que la demostración conserve sus datos

Escrito el 5 de diciembre de 2026. Precios y límites leídos ese día en las
páginas oficiales que se enlazan.

## El problema

La demostración (`https://dmilo21-trama.hf.space`) ya tiene dirección fija y
https, y está siempre encendida. Lo que falta es el tercer criterio: hoy la
base de datos (un PostgreSQL dentro del Space) y las imágenes viven en el disco
del Space, que **se borra en cada reinicio**. Cada arranque vuelve a sembrar la
cuenta de demostración desde cero; lo que un usuario sube se pierde.

## Las opciones, con su coste

| Opción | Coste al mes | Límites | Problema |
|---|---|---|---|
| **A. Almacenamiento persistente de Spaces** (los niveles de 20 GB a 5 USD) | — | — | La página oficial del almacenamiento de Spaces ya no lo ofrece: para conservar datos remite a los Storage Buckets. |
| **B. Neon (base) + Storage Bucket de Hugging Face (imágenes)** | **0 USD** | Neon Free: 1 GB por proyecto, 100 CU-hora al mes, se duerme tras 5 min sin uso. Bucket: dentro de los 100 GB privados de una cuenta gratuita. | La documentación de Hugging Face dice que montar volúmenes en un Space de Gradio sobre `cpu-basic` exige suscripción; este Space es de ZeroGPU y no está comprobado si lo permite (ver «Riesgo»). |
| **C. Supabase Free** (base + archivos) | 0 USD | 500 MB de base, 1 GB de archivos | El proyecto **se pausa tras una semana sin uso** y hay que reactivarlo a mano desde su panel; y sus archivos van por su propia API, lo que obliga a escribir otro `Storage`. |
| **D. Cuenta PRO de Hugging Face** | 9 USD | La que exija el Space para montar volúmenes | Solo si B falla por la suscripción. |

Fuentes: [almacenamiento de Spaces](https://huggingface.co/docs/hub/spaces-storage),
[Storage Buckets](https://huggingface.co/docs/hub/storage-buckets),
[límites de almacenamiento](https://huggingface.co/docs/hub/storage-limits),
[precios de Hugging Face](https://huggingface.co/pricing),
[planes de Neon](https://neon.com/docs/introduction/plans) (actualizada el
01/12/2026), [precios de Supabase](https://supabase.com/pricing).

## La elegida: B, gratis

- **La base, en Neon.** Es PostgreSQL de verdad: las migraciones de Alembic
  corren igual que en el equipo. `app.py` ya sabía usar una base de fuera: con
  el secreto `DATABASE_URL` puesto no levanta la suya. Dormirse a los 5 minutos
  solo retrasa la primera petición tras un rato sin uso (no medido todavía).
- **Las imágenes, en un Storage Bucket montado en `/data`.** Son archivos que
  se escriben una vez y se leen: lo que mejor lleva un almacén de objetos. Una
  base de datos encima de un almacén de objetos montado, no: por eso la base va
  a Neon y no al bucket.
- **Por qué no C:** un proyecto que se pausa solo a la semana es justo lo que
  esta historia quiere evitar.

## Lo que cambió en el código

| Archivo | Cambio |
|---|---|
| `despliegue/huggingface/app.py` | Si hay un volumen escribible en `/data`, las imágenes van a `/data/storage`; si no, al disco efímero de siempre. |
| `backend/scripts/demo.py` | Si la cuenta de demostración ya existe, **se conserva** y solo se le pone la contraseña del secreto. Antes se borraba con todo lo suyo en cada arranque, y con la base persistente eso habría borrado lo subido. `DEMO_REHACER=true` vuelve al comportamiento de antes. |
| `backend/app/core/config.py` | La URL de Neon llega como `postgresql://…`; se le pone el driver instalado (`postgresql+psycopg://`). |
| `backend/tests/test_sprint14.py` | Una prueba por cada uno de los tres cambios. |

Con el disco efímero (sin secreto ni volumen) la demo se comporta exactamente
como antes: la base llega vacía y la cuenta se crea.

## Lo que tiene que hacer el equipo (cuentas propias, gratis)

1. **Neon:** crear una cuenta en <https://neon.com>, un proyecto, y copiar la
   cadena de conexión (`postgresql://…?sslmode=require`).
2. **Hugging Face, ajustes del Space → Variables and secrets:** secreto
   `DATABASE_URL` con esa cadena, y secreto `SECRET_KEY` con una clave larga
   aleatoria (sin ella, cada reinicio cierra las sesiones abiertas).
3. **Hugging Face → <https://huggingface.co/new-bucket>:** un bucket privado,
   por ejemplo `trama-imagenes`.
4. **Ajustes del Space → Volumes:** montar ese bucket en `/data`, en lectura y
   escritura. El Space se reinicia solo.
5. Subir la versión nueva: `.\publicar-demo.ps1 -Subir -Space dmilo21/trama`.

## Cómo se comprueba (criterio 3)

1. Entrar en la demo, subir una prenda y probarle una tela.
2. Reiniciar el Space desde sus ajustes (*Restart*).
3. Volver a entrar: la prenda y la prueba siguen ahí, con sus imágenes.
4. En el registro del arranque tiene que salir «Imágenes en el volumen
   persistente /data» y «ya existía, se conserva con lo suyo».

Captura de los pasos 1 y 3 con la hora visible, y del registro.

## Riesgo

Si al montar el volumen Hugging Face responde con un error de pago (402), el
Space no admite volúmenes sin suscripción. Entonces hay dos salidas, y la
decide el equipo: la cuenta PRO (9 USD al mes, opción D), o guardar también las
imágenes en la base de Neon, que no cuesta nada pero se come su único GB y
obliga a escribir un `Storage` nuevo.

## Hecho y comprobado — 07/12/2026

Las horas van en hora de Colombia; el registro del Space las da en UTC (+5).

**Las cuentas, gratis las dos:**

- **Neon**, plan gratuito: proyecto `TRAMA`, rama `production`, base `neondb`,
  región AWS US East 1. Conexión directa, sin el *pooler*.
- **Bucket** privado `Dmilo21/trama-imagenes`, montado en `/data` en lectura y
  escritura. **El riesgo de arriba no se cumplió**: Hugging Face aceptó el
  volumen en este Space ZeroGPU sin pedir suscripción.
- **Secretos** `DATABASE_URL` y `SECRET_KEY`, puestos por el usuario en los
  ajustes del Space. No pasaron por el chat ni por el repositorio.

**La versión nueva** se subió con `publicar-demo.ps1` (commit del Space
`f91d5b6`, 23:01).

**La prueba del criterio 3:**

1. 23:10, con la cuenta de demostración: subir la prenda «Prueba de
   persistencia 07-12-2026» (id 8) y probarle el lino lavado terracota
   (prueba 18, 428 ms).
2. 23:10:39: reiniciar el Space.
3. Al volver, la prenda, su máscara y la imagen de la prueba siguen ahí (las
   tres responden 200, con 318.579, 11.422 y 53.254 bytes). La sesión también
   sigue abierta: con `SECRET_KEY` fijo, el reinicio ya no la cierra.

El registro del arranque tras el reinicio:

```
Imágenes en el volumen persistente /data.
Catálogo: 26 telas (0 nuevas).
Cuenta de demostración demo@example.com: ya existía, se conserva con lo suyo.
INFO app: Base de datos en la revisión c71dd64310ab.
```

Antes del cambio, el registro decía «server started» (el PostgreSQL de dentro
del Space) y la siembra creaba la cuenta desde cero en cada arranque.

**Lo que no se midió:** cuánto tarda la primera petición cuando Neon se ha
dormido (pasa tras 5 minutos sin uso). Y entrar con Google en la demo no está
configurado: necesita su propio cliente OAuth con la dirección del Space como
retorno, y no lo pide esta historia.
