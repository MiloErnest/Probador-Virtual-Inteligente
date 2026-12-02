"""Reglas de negocio de usuarios."""

from datetime import UTC, datetime
from urllib.parse import quote

from app.core.config import settings
from app.core.security import (
    VERIFY_EMAIL_EXPIRE_HOURS,
    InvalidTokenError,
    create_email_verification_token,
    decode_email_verification_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user import UserRepository
from app.schemas.user import UserCreate
from app.services.exceptions import (
    AuthenticationError,
    ConflictError,
    EmailNotVerifiedError,
    NotFoundError,
    ValidationError,
)


class UserService:
    def __init__(self, repository: UserRepository, storage=None) -> None:
        self.repository = repository
        self.storage = storage

    def delete_account(self, user: User, password: str = "", email: str = "") -> int:
        """Borra la cuenta y TODO lo que subió (Ep4-Hu4). Devuelve cuántos archivos.

        La Ley 1581 de 2012 reconoce el derecho a pedir la supresión de los
        datos; aquí hay fotos de personas. Se pide la contraseña: con la
        cookie de una sesión abierta y olvidada, cualquiera podría borrarlo
        todo de un clic. Una cuenta de Google no tiene contraseña: escribe su
        correo, que no protege tanto, pero tampoco se borra de un clic.
        """
        if user.has_password:
            if not verify_password(password, user.password_hash):
                raise ValidationError("La contraseña no es correcta.")
        elif email.strip().lower() != user.email:
            raise ValidationError("Escribe tu correo electrónico tal como aparece en tu perfil.")
        claves = self.repository.delete_everything(user)
        borrados = 0
        for clave in claves:
            try:
                self.storage.delete(clave)
                borrados += 1
            except FileNotFoundError:
                pass
        return borrados

    def register(self, data: UserCreate) -> User:
        email = data.email.strip().lower()

        if self.repository.get_by_email(email) is not None:
            raise ConflictError("Ya existe una cuenta con ese correo electrónico.")

        return self.repository.create(
            name=data.name.strip(),
            email=email,
            password_hash=hash_password(data.password),
        )

    def entrar_con_google(self, email: str, nombre: str) -> User:
        """La cuenta de ese correo, ya verificado por Google (Ep5-Hu5).

        Si no existe, se crea sin contraseña y verificada: no hace falta el
        correo de confirmación. Si existe, se entra en ella.

        Una cuenta que existe SIN verificar pierde su contraseña al entrar con
        Google: la puso quien la registró sin demostrar que el buzón era suyo,
        y podría ser otra persona esperando a que el dueño del correo la
        empezase a usar. El dueño de verdad acaba de demostrarlo con Google.
        """
        email = email.strip().lower()
        user = self.repository.get_by_email(email)
        if user is None:
            user = self.repository.create(
                name=nombre.strip() or email, email=email, password_hash=None
            )
        elif not user.is_active:
            raise AuthenticationError("Esta cuenta está desactivada.")
        if not user.email_verified:
            user.password_hash = None
            user.email_verified_at = datetime.now(UTC)
            user = self.repository.save(user)
        return user

    def get(self, user_id: int) -> User:
        user = self.repository.get_by_id(user_id)
        if user is None:
            raise NotFoundError(f"No existe el usuario {user_id}.")
        return user

    # --- Verificación del correo (Ep5-Hu7) ----------------------------------

    def verification_link(self, user: User) -> str:
        """El enlace del correo. Abre la aplicación web, que lo confirma con la API."""
        token = create_email_verification_token(user.id, user.email)
        return f"{settings.FRONTEND_URL.rstrip('/')}/verificar-correo?token={quote(token)}"

    @staticmethod
    def verification_hours() -> int:
        return VERIFY_EMAIL_EXPIRE_HOURS

    def verify_email(self, token: str) -> User:
        """Marca el correo como verificado. Abrir el enlace dos veces no falla.

        El enlace lleva el correo para el que se emitió: si no coincide con el
        de la cuenta, no vale.
        """
        try:
            user_id, email = decode_email_verification_token(token)
        except InvalidTokenError as exc:
            raise ValidationError(
                "El enlace no es válido o ha caducado. Pide otro desde tu perfil."
            ) from exc

        user = self.repository.get_by_id(user_id)
        if user is None or not user.is_active or user.email != email:
            raise ValidationError(
                "El enlace no es válido o ha caducado. Pide otro desde tu perfil."
            )

        if user.email_verified_at is None:
            user.email_verified_at = datetime.now(UTC)
            self.repository.save(user)
        return user


def exigir_correo_verificado(user_verified: bool) -> None:
    """La regla de Ep5-Hu7, en un solo sitio: sin correo verificado no hay IA.

    Generar con IA es lo que cuesta dinero, y una cuenta con un correo que no
    existe es la forma barata de saltarse el techo diario: basta con crear
    otra. Probar telas con el motor determinista no se bloquea: es gratis.
    """
    if not user_verified:
        raise EmailNotVerifiedError(
            "Confirma tu correo antes de generar prendas con IA: abre el enlace que te "
            "enviamos al registrarte, o pide otro desde tu perfil."
        )
