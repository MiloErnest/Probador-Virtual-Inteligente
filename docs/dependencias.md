# Dependencias del proyecto (Ep2-Hu4)

> Cada dependencia con su versión, para qué está y qué riesgo tiene, y las
> alternativas que se descartaron con su motivo. Las versiones del backend están
> fijadas en `backend/requirements.txt` y `requirements-dev.txt`; las del frontend,
> en `frontend/package-lock.json` (las de abajo son las instaladas al 01/12/2026).
> Al añadir una dependencia, se anota aquí (regla 4 de `CLAUDE.md`).

## Backend (Python 3.12)

| Dependencia | Versión | Para qué | Riesgo de compatibilidad |
|---|---|---|---|
| fastapi | 0.163.2 | La API: rutas, validación y documentación en `/docs`. | Se subió desde 0.115.6 el 30/11/2026 para casar con Gradio 6.29 en la demostración publicada; FastAPI cambia de menor a menudo. Medido con las 211 pruebas. |
| starlette | 1.10.0 | La base de FastAPI. Se fija porque FastAPI ya no le pone techo. | `HTTP_422_UNPROCESSABLE_ENTITY` está obsoleto en la 1.x (16 usos, solo un aviso). |
| uvicorn[standard] | 0.34.0 | El servidor ASGI. | Bajo. |
| pydantic | 2.12.5 | Esquemas de entrada y salida. | Subida desde 2.10.4: el extra `mcp` de Gradio exige ≥2.11.10 y ≤2.12.5. |
| pydantic-settings | 2.7.0 | La configuración desde variables de entorno (`app/core/config.py`). | Bajo. |
| email-validator | 2.2.0 | La validación de `EmailStr`. | Bajo. |
| SQLAlchemy | 2.0.36 | El acceso a datos, síncrono. | Bajo. |
| psycopg[binary] | 3.2.3 | El controlador de PostgreSQL. Tiene que ser `+psycopg`, no `+psycopg2`. | Bajo. |
| alembic | 1.19.2 | Las migraciones del esquema. | Las migraciones usan `now()` y no corren en SQLite. |
| python-multipart | 0.0.20 | La subida de archivos (fotos, prendas, telas). | Bajo. |
| bcrypt | 4.2.1 | El hash de contraseñas, usado directamente. | passlib 1.7.4 falla con bcrypt ≥ 4.1: por eso no se usa passlib. |
| PyJWT | 2.13.0 | Los tokens de sesión (HS256 fijado en código). | Bajo. |
| Pillow | 12.3.0 | Abrir y validar imágenes; dibujar los mosaicos de ejemplo. | Bajo. |
| numpy | 2.5.3 | La matemática del motor textil. | Bajo. |
| opencv-python-headless | 4.14.0.94 | GrabCut, transformada de distancia y componentes conexas en el recorte de la prenda. | La rama 5 es un salto mayor y reciente: se quedó en la 4. |
| openai | 3.15.0 | Convertir un boceto en prenda, solo con `AI_PROVIDER=openai`. **Se cobra por imagen.** | La capacidad (`input_fidelity`, tamaños) es por modelo, no de la API. |
| gradio_client | 2.7.1 | Llamar a FASHN VTON 1.5 en su Space de Hugging Face (el probador). | El Space es de un tercero y puede cambiar o caerse; el error se traduce a un mensaje. Ata la versión de Gradio de la demo (6.29.0). |
| huggingface-hub | 1.33.0 | Descargar, con la revisión fijada, el analizador de personas. | Bajo. |
| onnxruntime | 1.30.0 | Ejecutar el analizador de personas (SegFormer B2, ONNX) en CPU, en 0,8 s por foto. | Los pesos del analizador son de uso NO comercial (derivan de SegFormer de NVIDIA). |
| pytest (dev) | 8.3.4 | La batería de pruebas. | Bajo. |
| httpx (dev) | 0.29.0 | Lo necesita `TestClient`. | Bajo. |
| ruff (dev) | 0.8.4 | Linter y formateador (Ep2-Hu5), configurado en `backend/ruff.toml`: línea de 100, reglas E, F, W, I, B y UP. La integración continua ejecuta `ruff check .` y `ruff format --check .`. | Bajo: una versión nueva puede añadir reglas; por eso va fijada. |

## Frontend (Node 24)

| Dependencia | Versión | Para qué | Riesgo de compatibilidad |
|---|---|---|---|
| react, react-dom | 18.3.1 | La interfaz. | Se quedó en la 18: el resto del ecosistema elegido es compatible con ella sin fricción. |
| react-router-dom | 6.30.6 | Las rutas de la aplicación (`BrowserRouter`). | Se quedó en la 6; la 7 no se ha probado con este código. |
| vite, @vitejs/plugin-react | 6.4.3, 4.7.0 | Servidor de desarrollo, reenvío de `/api` y `/media` (un solo origen) y compilación. | `vite preview` escucha en 127.0.0.1 a propósito: con `localhost`, Node elegía `[::1]` y el túnel daba 502. |
| typescript | 5.9.3 | Tipos; `npm run build` no compila si fallan. | Bajo. |
| tailwindcss, postcss, autoprefixer | 3.4.19, 8.5.28, 10.5.5 | Los estilos. | Se quedó en Tailwind 3: la 4 cambia la configuración. |
| @types/react, @types/react-dom, @types/node | 18.3.31, 18.3.7, 22.20.1 | Tipos para TypeScript. | Bajo. |
| axe-core (dev) | 4.14.0 (exacta) | La auditoría automática de accesibilidad (Ep14-Hu9): se carga en la página desde el servidor de desarrollo y se ejecuta sobre cada pantalla. No entra en la aplicación compilada. | Bajo: si una regla cambia entre versiones, cambia lo que marca, no cómo funciona la aplicación. Se fijó la 4.14.0 y no la 4.14.1, que tenía dos semanas. |
| eslint, @eslint/js (dev) | 9.39.5 (exacta) | El linter del frontend (Ep2-Hu5), en `frontend/eslint.config.js`: `npm run lint`. | Se quedó en la 9, la que usa la configuración plana que sigue el resto del ecosistema. |
| typescript-eslint (dev) | 8.72.2 (exacta) | Las reglas de ESLint para TypeScript. | Se fijó la 8.72.2 y no la 8.74, que tenía nueve días. |
| eslint-plugin-react-hooks (dev) | 7.1.1 (exacta) | Las dos reglas de los hooks de React: llamarlos siempre en el mismo orden y declarar sus dependencias. | Bajo. |
| globals (dev) | 17.14.0 (exacta) | Las variables globales del navegador, para ESLint. | Se fijó la 17.14 y no la 17.15, que tenía un día. |
| prettier (dev) | 3.10.1 (exacta) | El formateador del frontend: sin punto y coma, comillas simples, línea de 100. `npm run format` y `npm run format:check`. | Bajo: una versión nueva puede mover algún salto de línea; por eso va exacta. |

Sin librería de peticiones: se usa `fetch` nativo (ver abajo). Sin librería de
estado: basta el estado de React y un contexto para la sesión.

## Alternativas descartadas, con su motivo

| Se eligió | Se descartó | Motivo |
|---|---|---|
| PyJWT | python-jose | Mantenimiento irregular e historial de CVEs. |
| bcrypt directo | passlib | passlib 1.7.4 falla con bcrypt ≥ 4.1. |
| SQLAlchemy síncrono | `AsyncSession` | Consultas triviales; más simple de depurar y de probar. Se cambiaría solo con una medición que lo pida. |
| Alembic | `create_all` al arrancar | `create_all` no altera tablas que ya existen: un cambio de columna se ignora en silencio. |
| onnxruntime | PyTorch | PyTorch ocupa del orden de un gigabyte para hacer lo mismo. |
| opencv 4 | opencv 5 | Salto mayor y reciente. |
| FASHN VTON 1.5 | IDM-VTON, CatVTON | IDM-VTON y CatVTON son de uso no comercial, y la demo de CatVTON estaba caída; FASHN es Apache 2.0. |
| `gpt-image-2.5-sunburst` | `gpt-image-1-mini` | Era el único modelo que rechaza `input_fidelity`: todas las llamadas salían sin fidelidad sin que se notara. |
| `fetch` nativo | axios | No aporta nada que se necesite. |
| Cookie `httpOnly` para la sesión | Token en `localStorage` | Un script inyectado no puede leer la cookie (Ep5-Hu6). |
| PostgreSQL dentro del Space de la demo | SQLite | Las migraciones usan `now()` y no corren en SQLite. |
| Space de SDK Gradio | Space de Docker | Docker es de pago en Hugging Face; el de Gradio, gratuito. |
| Menú de accesibilidad propio (`src/accesibilidad/`) | UserWay y servicios parecidos | Se instalan con un script de un tercero que se descarga en cada visita, pide cuenta y recoge datos de uso; el propio hace lo mismo sin nada de fuera y funciona también instalado y sin conexión. |

## Visor de telas 3D (Sprint 14)

| Paquete | Versión fijada | Instalación | Uso y riesgos |
|---|---|---|---|
| three | 0.185.1, MIT | `npm install --save-exact three@0.185.1` en frontend | Geometría, iluminación y controles orbitales. Carga diferida. Requiere WebGL 2 y el rendimiento depende de la GPU. |
| @types/three | 0.185.4, MIT | `npm install -D --save-exact @types/three@0.185.4` | Tipos de desarrollo. Al actualizar Three.js se deben revisar las firmas de sus controles y compilar TypeScript. |
