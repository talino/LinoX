from pydantic import BaseModel


class SpaceCreate(BaseModel):
    name: str
    description: str


class SpaceResponse(BaseModel):
    id: str
    name: str
    description: str
    owner_id: str