from app.repositories.fabric import FabricRepository
from app.services.exceptions import NotFoundError, ValidationError
from app.tresd.caida import simular


def estimar_caida(repo: FabricRepository, fabric_id: int, user_id: int | None) -> dict:
    tela = repo.get_visible(fabric_id, user_id)
    if tela is None:
        raise NotFoundError("Tela no encontrada.")
    try:
        return simular(tela.weight_gsm or 0, tela.composition or "", tela.name)
    except ValueError as exc:
        raise ValidationError(str(exc)) from exc
