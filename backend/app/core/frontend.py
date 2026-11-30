"""Servir el frontend compilado desde el mismo proceso que la API.

PARA QUÉ
--------
En desarrollo el frontend lo sirve Vite y reenvía `/api` y `/media` al backend
(`vite.config.ts`): dos servidores, un solo origen para el navegador. En la
demostración publicada (Hugging Face Spaces, un contenedor y un solo puerto)
no hay sitio para dos servidores, así que el backend sirve también los
archivos que deja `npm run build` en `frontend/dist/`.

Solo se activa con `FRONTEND_DIST_DIR` (ver `app/core/config.py`): sin esa
variable, la raíz sigue respondiendo el JSON de siempre y nada cambia en local.

LAS TRES REGLAS
---------------
1. Un archivo que existe en `dist/` se sirve tal cual (los `assets/` con hash,
   el manifiesto, los íconos, `sw.js`).
2. Cualquier otra ruta devuelve `index.html`: la aplicación usa
   `BrowserRouter`, y una dirección como `/probador` o `/telas/3` la resuelve
   el navegador, no el servidor. Sin esto, recargar la página daba 404.
3. EXCEPTO bajo `/api/`: una operación que no existe tiene que seguir siendo un
   404 en JSON. Devolver el HTML de la aplicación ahí haría que el cliente
   intentase leer JSON de una página web y fallase con un error incomprensible.

`index.html` y `sw.js` van con `Cache-Control: no-cache`: si el navegador los
guardase, seguiría pidiendo los `assets/` de la versión anterior, que ya no
existen. Los `assets/` sí se pueden guardar: su nombre cambia con su contenido.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse

#: Archivos que el navegador debe volver a pedir siempre.
SIN_CACHE = {"index.html", "sw.js", "manifest.webmanifest"}


def montar_frontend(app: FastAPI, carpeta: Path, *, prefijo_api: str = "/api") -> None:
    """Registra la ruta comodín que sirve `carpeta` (el `dist/` de Vite).

    Tiene que llamarse DESPUÉS de incluir los routers de la API y los montajes
    de `/media`: FastAPI prueba las rutas en orden, y esta lo acepta todo.
    """
    raiz = Path(carpeta).resolve()
    indice = raiz / "index.html"
    if not indice.is_file():
        raise RuntimeError(f"No hay un frontend compilado en {raiz}: falta index.html.")

    api = prefijo_api.strip("/") + "/"

    def _respuesta(archivo: Path) -> FileResponse:
        cabeceras = {"Cache-Control": "no-cache"} if archivo.name in SIN_CACHE else None
        return FileResponse(archivo, headers=cabeceras)

    # GET y HEAD: un comprobador de estado (el de la plataforma que aloja la
    # demostración, por ejemplo) puede preguntar con HEAD, y un 405 parece caída.
    @app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
    def _raiz() -> FileResponse:
        return _respuesta(indice)

    @app.api_route("/{ruta:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def _frontend(ruta: str) -> FileResponse:
        if ruta == api.rstrip("/") or ruta.startswith(api):
            raise HTTPException(status_code=404, detail="Not Found")

        candidato = (raiz / ruta).resolve()
        # `resolve()` deshace los «..»: lo que quede fuera de dist/ no se sirve.
        if candidato.is_file() and candidato.is_relative_to(raiz):
            return _respuesta(candidato)
        return _respuesta(indice)
