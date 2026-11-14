"""Límite de intentos fallidos de inicio de sesión (limitación #8).

QUÉ PROTEGE
-----------
Sin límite, el formulario de acceso deja probar contraseñas sin fin contra una
cuenta. Aquí se cuentan los FALLOS en una ventana móvil, con dos claves:

- **Esta dirección contra esta cuenta** (`LOGIN_MAX_FALLOS`, 5): quien adivina
  la contraseña de alguien desde su equipo se para al quinto intento.
- **Esta dirección contra cualquier cuenta** (`LOGIN_MAX_FALLOS_POR_IP`, 20):
  quien prueba una contraseña común contra muchos correos, también.

No se bloquea la CUENTA para cualquiera: eso dejaría que un tercero impidiera
entrar a otro solo con equivocarse a propósito cinco veces con su correo.

QUÉ NO PROTEGE
--------------
Un ataque repartido entre muchas direcciones. Para eso haría falta más que un
proyecto de un solo proceso (y la contraseña larga que ya exige el registro).

POR QUÉ EN MEMORIA
------------------
Regla 11: nada de infraestructura por si acaso. Hay un proceso; un diccionario
con un candado basta. Un reinicio vacía los contadores, y eso es aceptable:
reiniciar el servidor no está en manos de quien ataca. Con varios procesos
habría que llevarlo a la base o a una caché compartida.

LO QUE NO SE DELATA
-------------------
Los fallos se cuentan igual exista o no el correo, y el 429 dice lo mismo en
los dos casos: el límite no sirve para averiguar qué cuentas existen.
"""

import threading
import time
from collections import deque
from collections.abc import Callable


class LimiteDeIntentos:
    """Cuenta fallos por clave en una ventana móvil de `ventana_s` segundos."""

    def __init__(self, ventana_s: float, reloj: Callable[[], float] = time.monotonic) -> None:
        self.ventana_s = ventana_s
        self._reloj = reloj
        self._fallos: dict[str, deque[float]] = {}
        self._candado = threading.Lock()

    def _vigentes(self, clave: str, ahora: float) -> deque[float]:
        fallos = self._fallos.get(clave)
        if fallos is None:
            return deque()
        while fallos and ahora - fallos[0] >= self.ventana_s:
            fallos.popleft()
        if not fallos:
            del self._fallos[clave]
        return fallos

    def espera(self, clave: str, maximo: int) -> int:
        """Segundos que faltan para poder volver a intentarlo; 0 si se puede ya."""
        with self._candado:
            ahora = self._reloj()
            fallos = self._vigentes(clave, ahora)
            if len(fallos) < maximo:
                return 0
            # Se libera un hueco cuando caduca el fallo que deja el total en `maximo`.
            liberacion = fallos[len(fallos) - maximo] + self.ventana_s
            return max(1, int(liberacion - ahora + 0.999))

    def fallo(self, clave: str) -> None:
        with self._candado:
            ahora = self._reloj()
            self._vigentes(clave, ahora)
            self._fallos.setdefault(clave, deque()).append(ahora)

    def olvidar(self, clave: str) -> None:
        """Tras entrar bien, los fallos de esa pareja dejan de contar."""
        with self._candado:
            self._fallos.pop(clave, None)


def clave_de_cuenta(ip: str, email: str) -> str:
    return f"cuenta:{ip}:{email.strip().lower()}"


def clave_de_ip(ip: str) -> str:
    return f"ip:{ip}"
