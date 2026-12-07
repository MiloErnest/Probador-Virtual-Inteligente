from pydantic import BaseModel


class CaidaRead(BaseModel):
    vertices: list[tuple[float, float, float]]
    indices: list[int]
    uv: list[tuple[float, float]]
    coefficient: float
