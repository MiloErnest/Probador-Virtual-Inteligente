"""Acceso a datos de usuarios.

Los repositorios solo hablan SQL/ORM. No conocen HTTP y nunca lanzan
`HTTPException`: traducir un error de datos a una respuesta HTTP es
responsabilidad de la capa de rutas.
"""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.fabric import Fabric
from app.models.fabric_order import FabricOrder
from app.models.fabric_trial import FabricTrial
from app.models.garment_upload import GarmentUpload
from app.models.person_photo import PersonPhoto
from app.models.try_on import TryOn
from app.models.user import User


class UserRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def get_by_id(self, user_id: int) -> User | None:
        return self.session.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email)
        return self.session.execute(stmt).scalar_one_or_none()

    def create(self, *, name: str, email: str, password_hash: str | None) -> User:
        user = User(name=name, email=email, password_hash=password_hash)
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user

    def save(self, user: User) -> User:
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user

    def delete_everything(self, user: User) -> list[str]:
        """Borra al usuario y todo lo suyo. Devuelve las claves de sus archivos.

        La base ya lo haría en cascada, pero no en un orden que sirva: una
        prueba de tela apunta a su tela con RESTRICT, y si la cascada llega a
        la tela propia antes que a la prueba, el borrado falla. Aquí va de las
        hojas a la raíz, y todo en una transacción: o se borra todo, o nada.
        Los archivos los borra el servicio DESPUÉS: un archivo huérfano es un
        fallo menor que una fila que apunta a un archivo que ya no existe.
        """
        claves: list[str] = []
        uid = user.id
        for fila in self.session.scalars(select(TryOn).where(TryOn.user_id == uid)):
            claves += [
                fila.output_image_key,
                fila.garment_image_key,
                fila.raw_output_key,
                fila.zone_key,
            ]
        for fila in self.session.scalars(select(PersonPhoto).where(PersonPhoto.user_id == uid)):
            claves.append(fila.image_key)
        for fila in self.session.scalars(select(FabricTrial).where(FabricTrial.user_id == uid)):
            claves.append(fila.output_image_key)
        for fila in self.session.scalars(select(GarmentUpload).where(GarmentUpload.user_id == uid)):
            claves += [fila.image_key, fila.sketch_key, fila.mask_key]
        for fila in self.session.scalars(select(Fabric).where(Fabric.owner_id == uid)):
            claves += [fila.photo_key, fila.texture_key]

        for modelo, columna in (
            # Los pedidos primero: apuntan a pruebas, prendas y telas.
            (FabricOrder, FabricOrder.user_id),
            (TryOn, TryOn.user_id),
            (PersonPhoto, PersonPhoto.user_id),
            (FabricTrial, FabricTrial.user_id),
            (GarmentUpload, GarmentUpload.user_id),
            (Fabric, Fabric.owner_id),
        ):
            self.session.execute(delete(modelo).where(columna == uid))
        self.session.delete(user)
        self.session.commit()
        return [c for c in claves if c]
