import uuid

from sqlalchemy.orm import Session

from app.models.space import Space

from app.repositories.space_repository import (
    SpaceRepository
)

from app.schemas.space import SpaceCreate


class SpaceService:

    @staticmethod
    def create_space(
        db: Session,
        space: SpaceCreate,
        owner_id: str
    ):

        db_space = Space(
            id=str(uuid.uuid4()),
            name=space.name,
            description=space.description,
            owner_id=owner_id
        )

        return SpaceRepository.create(
            db,
            db_space
        )

    @staticmethod
    def list_spaces(
        db: Session
    ):
        return SpaceRepository.list_all(
            db
        )